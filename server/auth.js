import crypto from 'node:crypto';
import { schoolAddress } from './mail.js';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { seed, NAMES, blankProfile } from './seed.js';
export const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
export function fail(message, status = 400, extra = {}) {
  throw Object.assign(new Error(message), {
    status,
    ...extra
  });
}
export const short = (s, n = 180) => typeof s === 'string' ? s.trim().slice(0, n) : '';
const token = () => crypto.randomBytes(24).toString('hex');
function hashPass(pass, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(pass, salt, 32).toString('hex');
}
function matchPass(p, h) {
  const [s, k] = h.split(':');
  return crypto.timingSafeEqual(Buffer.from(k, 'hex'), Buffer.from(hashPass(p, s).split(':')[1], 'hex'));
}
function passRule(p) {
  if (typeof p !== 'string' || p.length < 8 || p.length > 128) fail('密碼長度需為 8–128 個字元。');
  return p;
}
export function openStore(filename, mail = {
  mode: 'demo'
}) {
  const strict = mail.mode === 'smtp',
    outbox = new Map(),
    emailCheck = value => schoolAddress(value, mail);
  if (filename !== ':memory:') fs.mkdirSync(path.dirname(filename), {
    recursive: true
  });
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS accounts(name TEXT PRIMARY KEY COLLATE NOCASE,email TEXT UNIQUE COLLATE NOCASE NOT NULL,pw TEXT NOT NULL,verified INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,name TEXT NOT NULL,expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS boxes(id TEXT PRIMARY KEY,email TEXT NOT NULL,kind TEXT NOT NULL,code TEXT NOT NULL,expires INTEGER NOT NULL,tries INTEGER NOT NULL DEFAULT 0); CREATE TABLE IF NOT EXISTS campus(id INTEGER PRIMARY KEY CHECK(id=1),doc TEXT NOT NULL);');
  const q = (sql, ...a) => db.prepare(sql).get(...a),
    run = (sql, ...a) => db.prepare(sql).run(...a);
  const tx = fn => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const v = fn();
      db.exec('COMMIT');
      return v;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  };
  if (!q('SELECT id FROM campus WHERE id=1')) tx(() => {
    run('INSERT INTO campus VALUES(1,?)', JSON.stringify(strict ? {
      ...seed(),
      profiles: {},
      groups: [],
      posts: [],
      events: [],
      meetings: [],
      personal: [],
      records: [],
      reports: [],
      invites: [],
      messages: []
    } : seed()));
    for (const name of strict ? [] : NAMES) run('INSERT INTO accounts VALUES(?,?,?,1)', name, name.toLowerCase() + '@nccu.example', hashPass('CampusDemo1!'));
  });
  const read = () => JSON.parse(q('SELECT doc FROM campus WHERE id=1').doc);
  const change = fn => tx(() => {
    const s = read(),
      v = fn(s);
    run('UPDATE campus SET doc=? WHERE id=1', JSON.stringify(s));
    return v;
  });
  function session(name) {
    const val = token(),
      now = Date.now();
    run('DELETE FROM sessions WHERE expires<=?', now);
    run('INSERT INTO sessions VALUES(?,?,?)', sha(val), name, now + 8 * 3600000);
    return val;
  }
  const actor = val => val ? q('SELECT name FROM sessions WHERE hash=? AND expires>?', sha(val), Date.now())?.name : null;
  const box = (email, kind) => {
    const v = token(),
      code = String(crypto.randomInt(100000, 1000000));
    run('DELETE FROM boxes WHERE expires<=? OR (email=? AND kind=?)', Date.now(), email, kind);
    run('INSERT INTO boxes VALUES(?,?,?,?,?,0)', sha(v), email, kind, strict ? sha(sha(v) + ':' + code) : code, Date.now() + 600000);
    if (strict) {
      for (const [k, x] of outbox) if (x.expires < Date.now()) outbox.delete(k);
      outbox.set(v, {
        email,
        kind,
        code,
        expires: Date.now() + 600000
      });
    }
    return v;
  };
  function signup({
    email,
    password,
    name
  }) {
    email = emailCheck(email);
    passRule(password);
    name = short(name, 32);
    if (!/^[a-zA-Z][a-zA-Z0-9_-]{1,23}$/.test(name) || ['prototype', ...Object.getOwnPropertyNames(Object.prototype).map(n => n.toLowerCase())].includes(name.toLowerCase())) fail('請用 2–24 位英文字母、數字或底線作暱稱，開頭為英文字母。');
    return tx(() => {
      if (q('SELECT name FROM accounts WHERE name=? OR email=?', name, email)) fail('這個暱稱或信箱已使用。', 409);
      run('INSERT INTO accounts VALUES(?,?,?,0)', name, email, hashPass(password));
      return {
        box: box(email, 'verify')
      };
    });
  }
  function reset({
    email
  }) {
    email = emailCheck(email);
    return {
      box: q('SELECT name FROM accounts WHERE email=? AND verified=1', email) ? box(email, 'reset') : token()
    };
  }
  function getBox(v) {
    const b = q('SELECT * FROM boxes WHERE id=? AND expires>? AND tries<6', sha(v || ''), Date.now());
    if (!b) fail('驗證碼已失效，請重新取得。', 404);
    return b;
  }
  function verify(v, code, newPass, kind) {
    const b = getBox(v);
    if (b.kind !== kind) fail('信件用途不符。', 400);
    if (!/^\d{6}$/.test(String(code)) || (strict ? sha(b.id + ':' + code) : String(code)) !== b.code) {
      run('UPDATE boxes SET tries=tries+1 WHERE id=?', b.id);
      fail('驗證碼不正確，請再核對信件。');
    }
    return tx(() => {
      const acc = q('SELECT name FROM accounts WHERE email=?', b.email);
      if (kind === 'reset') {
        run('UPDATE accounts SET pw=? WHERE email=?', hashPass(passRule(newPass)), b.email);
        run('DELETE FROM sessions WHERE name=?', acc.name);
      } else {
        run('UPDATE accounts SET verified=1 WHERE email=?', b.email);
        const s = read();
        if (!Object.hasOwn(s.profiles, acc.name)) s.profiles[acc.name] = blankProfile(acc.name);
        run('UPDATE campus SET doc=? WHERE id=1', JSON.stringify(s));
      }
      run('DELETE FROM boxes WHERE id=?', b.id);
      return {
        name: acc.name,
        session: kind === 'verify' ? session(acc.name) : null
      };
    });
  }
  function login({
    email,
    password
  }) {
    email = emailCheck(email);
    const p = typeof password === 'string' && password.length <= 128 ? password : '',
      ac = q('SELECT * FROM accounts WHERE email=?', email);
    if (!ac || !matchPass(p, ac.pw)) fail('信箱或密碼不正確。', 401);
    if (!ac.verified) return {
      verified: false,
      box: box(email, 'verify')
    };
    return {
      session: session(ac.name),
      name: ac.name
    };
  }
  return {
    db,
    read,
    change,
    actor,
    takeDelivery(v) {
      const data = outbox.get(v);
      outbox.delete(v);
      return data;
    },
    discardBox(v) {
      outbox.delete(v);
      run('DELETE FROM boxes WHERE id=?', sha(v));
    },
    signup,
    reset,
    getBox,
    verify,
    login,
    session,
    demo(name) {
      if (!NAMES.includes(name)) fail('請選擇四位示範同學之一。');
      return session(name);
    },
    logout(v) {
      run('DELETE FROM sessions WHERE hash=?', sha(v || ''));
    },
    close: () => db.close()
  };
}
