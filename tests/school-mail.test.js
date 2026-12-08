import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import { once } from 'node:events';
import { spawnSync } from 'node:child_process';
import { makeServer } from '../server/http.js';
import { mailSettings, schoolAddress } from '../server/mail.js';
const sampleSettings = {
  CURRY_MAIL_MODE: 'smtp',
  CURRY_SCHOOL_DOMAINS: 'campus.test',
  SMTP_HOST: 'localhost',
  SMTP_TLS: 'implicit',
  SMTP_PORT: '465',
  SMTP_FROM: 'sender@campus.test'
};
async function appWith(cfg, deliver) {
  const a = makeServer({
    filename: ':memory:',
    mail: cfg,
    deliver
  });
  a.server.listen(0, '127.0.0.1');
  await once(a.server, 'listening');
  return {
    api: 'http://127.0.0.1:' + a.server.address().port + '/api/',
    close: () => new Promise(r => a.server.close(r))
  };
}
function windowAt(base) {
  const jar = new Map();
  return async (route, body) => {
    const res = await fetch(base + route, {
      method: body ? 'POST' : 'GET',
      headers: {
        Cookie: [...jar].map(x => x.join('=')).join('; '),
        'Content-Type': 'application/json'
      },
      ...(body ? {
        body: JSON.stringify(body)
      } : {})
    });
    for (const c of res.headers.getSetCookie()) {
      const [k, v] = c.split(';')[0].split('=');
      if (v) jar.set(k, v);else jar.delete(k);
    }
    return {
      code: res.status,
      body: await res.json()
    };
  };
}
test('只接受配置的學校與子網域，寄送失敗不顯示示範碼，可從登入重寄', async () => {
  const cfg = mailSettings(sampleSettings);
  assert.equal(schoolAddress('alice@g.campus.test', cfg), 'alice@g.campus.test');
  assert.throws(() => schoolAddress('alice@other.test', cfg));
  assert.throws(() => mailSettings({
    ...sampleSettings,
    CURRY_SCHOOL_DOMAINS: 'edu.tw'
  }));
  let sent = [],
    down = true;
  const a = await appWith(cfg, async (_cfg, item) => {
    if (down) throw Error('unavailable');
    sent.push(item);
  });
  try {
    const browser = windowAt(a.api),
      second = windowAt(a.api),
      user = {
        name: 'Sky',
        email: 'sky@campus.test',
        password: 'school-pass-1'
      };
    assert.equal((await browser('status')).body.accounts.length, 0);
    assert.equal((await browser('auth/demo', {
      name: 'Andrew'
    })).code, 403);
    assert.equal((await browser('auth/signup', user)).code, 503);
    assert.equal((await browser('mailbox')).code, 404);
    down = false;
    const retry = await browser('auth/login', user);
    assert.equal(retry.body.verified, false);
    assert.equal(sent.length, 1);
    const code = sent[0].code;
    assert.equal((await second('auth/verify', {
      code
    })).code, 404);
    assert.equal((await browser('auth/verify', {
      code
    })).code, 200);
    assert.equal((await browser('state')).body.me.name, 'Sky');
    assert.equal((await browser('state')).body.people.Kelly, undefined);
    await second('auth/recover', {
      email: user.email
    });
    assert.equal(sent[1].kind, 'reset');
    assert.equal((await second('mailbox')).code, 404);
    assert.equal((await second('auth/reset', {
      code: sent[1].code,
      password: 'school-pass-2'
    })).code, 200);
    assert.equal((await browser('state')).code, 401);
    assert.equal((await browser('auth/login', {
      ...user,
      password: 'school-pass-2'
    })).code, 200);
    const before = sent.length;
    await second('auth/recover', {
      email: 'nobody@campus.test'
    });
    assert.equal(sent.length, before);
  } finally {
    await a.close();
  }
});
test('實際使用 TLS 與 SMTP 寄出註冊、重設兩封信（僅寄給本機測試收件站）', async t => {
  const curl = process.platform === 'win32' ? 'curl.exe' : 'curl';
  if (spawnSync('openssl', ['version']).status !== 0 || !/smtps/i.test(spawnSync(curl, ['--version'], {
    encoding: 'utf8'
  }).stdout || '')) {
    t.skip('本測試需要 OpenSSL 及含 SMTP 的 curl；其他帳號測試照常執行。');
    return;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'curry-tls-')),
    key = path.join(dir, 'dev.key'),
    cert = path.join(dir, 'dev.crt');
  let relay, app;
  try {
    const generated = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1']);
    assert.equal(generated.status, 0);
    const mail = [];
    relay = tls.createServer({
      key: fs.readFileSync(key),
      cert: fs.readFileSync(cert)
    }, socket => {
      socket.setEncoding('utf8');
      socket.on('error', () => {});
      socket.write('220 localhost ESMTP test\r\n');
      let buf = '',
        data = false,
        body = [],
        rcpt = '';
      socket.on('data', chunk => {
        buf += chunk;
        for (;;) {
          const i = buf.indexOf('\r\n');
          if (i < 0) break;
          const line = buf.slice(0, i);
          buf = buf.slice(i + 2);
          if (data) {
            if (line !== '.') {
              body.push(line);
              continue;
            }
            const str = body.join('\r\n'),
              raw = str.split('\r\n\r\n').slice(1).join('');
            mail.push({
              rcpt,
              text: Buffer.from(raw, 'base64').toString('utf8'),
              secure: socket.encrypted
            });
            body = [];
            data = false;
            socket.write('250 2.0.0 Stored\r\n');
          } else if (/^EHLO|^HELO/.test(line)) socket.write('250-localhost\r\n250 SIZE 200000\r\n');else if (/^MAIL FROM:/i.test(line)) socket.write('250 OK\r\n');else if (/^RCPT TO:/i.test(line)) {
            rcpt = line;
            socket.write('250 OK\r\n');
          } else if (line === 'DATA') {
            data = true;
            socket.write('354 End with dot\r\n');
          } else if (line === 'QUIT') {
            socket.end('221 bye\r\n');
          } else socket.write('250 OK\r\n');
        }
      });
    });
    relay.listen(0, '127.0.0.1');
    await once(relay, 'listening');
    const cfg = mailSettings({
      ...sampleSettings,
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: String(relay.address().port),
      SMTP_CA_FILE: cert
    });
    app = await appWith(cfg);
    const client = windowAt(app.api),
      user = {
        name: 'Robin',
        email: 'robin@campus.test',
        password: 'class-local-1'
      };
    const signup = await client('auth/signup', user);
    assert.equal(signup.code, 201, JSON.stringify(signup.body));
    assert.equal(signup.body.mailbox, false);
    assert.equal(mail.length, 1);
    assert(mail[0].secure);
    assert.match(mail[0].rcpt, /robin@campus\.test/);
    assert.match(mail[0].text, /驗證學校信箱/);
    const code = mail[0].text.match(/\d{6}/)[0];
    assert.equal((await client('auth/verify', {
      code
    })).code, 200);
    await client('auth/recover', {
      email: user.email
    });
    assert.equal(mail.length, 2);
    assert.match(mail[1].text, /重設密碼/);
    assert.equal((await client('auth/reset', {
      code: mail[1].text.match(/\d{6}/)[0],
      password: 'class-local-2'
    })).code, 200);
    assert.equal((await client('auth/login', {
      ...user,
      password: 'class-local-2'
    })).code, 200);
  } finally {
    if (app) await app.close();
    if (relay?.listening) await new Promise(r => relay.close(r));
    fs.rmSync(dir, {
      recursive: true,
      force: true
    });
  }
});
