import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore, fail } from './auth.js';
import { projection, command } from './campus.js';
import { NAMES } from './seed.js';
import { mailSettings, sendSchoolMail } from './mail.js';
import { dueReminders, saveReminders, visibleNotes } from './notifications.js';
const here = path.dirname(fileURLToPath(import.meta.url)),
  publicRoot = path.join(here, '../public');
const cookie = (key, value, age) => key + '=' + encodeURIComponent(value || '') + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + age;
const kSID = 'curry_session',
  kBOX = 'curry_local_mail';
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(p => p.trim().split('=')).filter(v => v.length === 2));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.csv': 'text/csv; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};
async function body(req) {
  if (String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase() !== 'application/json') fail('這個操作需要 JSON 資料。', 415);
  let size = 0;
  const chunks = [];
  for await (const s of req) {
    size += s.length;
    if (size > 1_500_000) fail('資料過大；請縮小圖片或文字。', 413);
    chunks.push(s);
  }
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch {}
  fail('資料格式錯誤。');
}
export function makeServer({
  filename,
  root = publicRoot,
  mail = mailSettings(),
  deliver = sendSchoolMail,
  now = Date.now
} = {}) {
  const live = mail.mode === 'smtp',
    store = openStore(filename || path.join(here, live ? '../data/campus-school.sqlite' : '../data/campus.sqlite'), mail);
  const limits = new Map();
  function mailLimit(email) {
    if (!live) return;
    const t = now(),
      k = String(email || '').trim().toLowerCase();
    for (const [a, b] of limits) if (b.start < t - 600000) limits.delete(a);
    const d = limits.get(k) || {
      start: t,
      i: 0
    };
    if (d.i >= 5) fail('寄送次數過多，請稍後再試。', 429);
    d.i++;
    limits.set(k, d);
  }
  async function deliverBox(v) {
    const delivery = store.takeDelivery(v);
    if (live && delivery) try {
      await deliver(mail, delivery);
    } catch (e) {
      store.discardBox(v);
      fail(e.status === 503 ? e.message : '信件未寄出，請回到登入頁重試。', 503);
    }
  }
  function tick() {
    const t = now();
    if (dueReminders(store.read(), t).length) store.change(s => saveReminders(s, t));
  }
  const scheduler = setInterval(() => {
    try {
      tick();
    } catch {
      console.error('活動提醒暫時無法寫入。');
    }
  }, 15000);
  scheduler.unref();
  const server = http.createServer(async (req, res) => {
    const answer = (status, obj, ck = []) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      if (ck.length) res.setHeader('Set-Cookie', ck);
      res.end(JSON.stringify(obj));
    };
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    try {
      const host = req.headers.host || '';
      if (!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/i.test(host)) fail('只接受本機連線。', 403);
      const url = new URL(req.url, 'http://' + host),
        method = req.method,
        c = cookies(req),
        login = store.actor(c[kSID]);
      const requireUser = () => login || fail('請先登入。', 401);
      if (url.pathname.startsWith('/api/')) {
        if (method === 'GET') {
          switch (url.pathname) {
            case '/api/status':
              return answer(200, {
                app: '嘎哩伴讀',
                mode: 'local',
                mailMode: mail.mode,
                accounts: live ? [] : NAMES,
                signedIn: login || null
              });
            case '/api/state':
              {
                const actor = requireUser();
                tick();
                return answer(200, projection(store.read(), actor, Object.fromEntries(url.searchParams)));
              }
            case '/api/notifications':
              {
                const actor = requireUser();
                tick();
                return answer(200, {
                  name: actor,
                  items: visibleNotes(store.read(), actor)
                });
              }
            case '/api/mailbox':
              {
                if (live) fail('請到你的學校信箱收取驗證碼。', 404);
                const x = store.getBox(c[kBOX]);
                return answer(200, {
                  email: x.email,
                  kind: x.kind,
                  code: x.code,
                  expires: x.expires,
                  localOnly: true
                });
              }
            default:
              fail('找不到這個頁面。', 404);
          }
        }
        if (method !== 'POST') fail('不支援這個方法。', 405);
        if (req.headers.origin && req.headers.origin !== 'http://' + host) fail('這個要求不是來自本機程式。', 403);
        const b = await body(req),
          p = url.pathname;
        const putSession = v => cookie(kSID, v, 28800),
          putBox = v => cookie(kBOX, v, 600);
        switch (p) {
          case '/api/auth/demo':
            {
              if (live) fail('校園模式不開放示範身份。', 403);
              const token = store.demo(b.name);
              if (c[kSID]) store.logout(c[kSID]);
              return answer(200, {
                name: b.name
              }, [putSession(token), cookie(kBOX, '', 0)]);
            }
          case '/api/auth/login':
            {
              const a = store.login(b);
              if (!a.session) {
                try {
                  mailLimit(b.email);
                } catch (e) {
                  store.discardBox(a.box);
                  throw e;
                }
                await deliverBox(a.box);
                return answer(200, {
                  verified: false,
                  mailMode: mail.mode
                }, [putBox(a.box)]);
              }
              if (c[kSID]) store.logout(c[kSID]);
              return answer(200, {
                verified: true,
                name: a.name
              }, [putSession(a.session), cookie(kBOX, '', 0)]);
            }
          case '/api/auth/signup':
            {
              mailLimit(b.email);
              const a = store.signup(b);
              await deliverBox(a.box);
              return answer(201, {
                mailbox: !live,
                mailMode: mail.mode
              }, [putBox(a.box)]);
            }
          case '/api/auth/recover':
            {
              mailLimit(b.email);
              const a = store.reset(b);
              await deliverBox(a.box);
              return answer(200, {
                mailbox: !live,
                mailMode: mail.mode
              }, [putBox(a.box)]);
            }
          case '/api/auth/verify':
          case '/api/auth/reset':
            {
              const kind = p.endsWith('/verify') ? 'verify' : 'reset',
                a = store.verify(c[kBOX], b.code, b.password, kind),
                cc = [cookie(kBOX, '', 0)];
              if (a.session) {
                if (c[kSID]) store.logout(c[kSID]);
                cc.push(putSession(a.session));
              }
              return answer(200, {
                verified: true,
                name: a.name
              }, cc);
            }
          case '/api/auth/logout':
            store.logout(c[kSID]);
            return answer(200, {
              ok: true
            }, [cookie(kSID, '', 0), cookie(kBOX, '', 0)]);
          case '/api/action':
            {
              const actor = requireUser();
              return answer(200, store.change(s => command(s, actor, b)));
            }
          default:
            fail('找不到這個操作。', 404);
        }
      }
      if (!['GET', 'HEAD'].includes(method)) fail('不支援這個方法。', 405);
      if (url.pathname === '/shared/matching.js') {
        const js = await readFile(path.join(here, '../shared/matching.js'));
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        return res.end(method === 'HEAD' ? undefined : js);
      }
      const wanted = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
      if (wanted.split('/').some(p => p.startsWith('.') || p.includes('\\') || p.includes('\0'))) fail('找不到這個檔案。', 404);
      const f = path.resolve(root, '.' + wanted);
      if (!f.startsWith(path.resolve(root) + path.sep)) fail('找不到這個檔案。', 404);
      const typ = types[path.extname(f)];
      if (!typ) fail('找不到這個檔案。', 404);
      let data;
      try {
        if (!(await stat(f)).isFile()) throw Error();
        data = await readFile(f);
      } catch {
        fail('找不到這個檔案。', 404);
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', typ);
      res.end(method === 'HEAD' ? undefined : data);
    } catch (e) {
      if (res.headersSent || res.writableEnded) return;
      const status = Number.isInteger(e.status) ? e.status : 500;
      if (status === 500) console.error('無法處理要求：', e.message);
      return answer(status, {
        error: status === 500 ? '暫時無法讀寫資料。' : e.message,
        ...(e.clashes ? {
          clashes: e.clashes
        } : {})
      });
    }
  });
  server.once('close', () => {
    clearInterval(scheduler);
    store.close();
  });
  return {
    server,
    store
  };
}
