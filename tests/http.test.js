import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { once } from 'node:events';
import { makeServer } from '../server/http.js';
import { openStore } from '../server/auth.js';
async function open(filename = ':memory:') {
  const {
    server
  } = makeServer({
    filename
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    close: async () => {
      server.close();
      await once(server, 'close');
    }
  };
}
function browser(url) {
  const c = new Map();
  return async function (method, p, v, headers = {}) {
    const r = await fetch(url + p, {
      method,
      headers: {
        ...(v ? {
          'Content-Type': 'application/json'
        } : {}),
        ...headers,
        Cookie: [...c.entries()].map(([k, v]) => k + '=' + v).join('; ')
      },
      ...(v ? {
        body: JSON.stringify(v)
      } : {})
    });
    for (const s of r.headers.getSetCookie()) {
      const [k, val] = s.split(';')[0].split('=');
      if (val) c.set(k, val);else c.delete(k);
    }
    return [r.status, await r.json()];
  };
}
test('兩個獨立瀏覽器互相邀請；SQLite 重啟後保留連結和訊息', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'curry-team-')),
    file = path.join(dir, 'state.sqlite');
  let app = await open(file);
  try {
    const a = browser(app.url),
      k = browser(app.url);
    assert.equal((await a('GET', '/api/state'))[0], 401);
    await a('POST', '/api/auth/demo', {
      name: 'Andrew'
    });
    await k('POST', '/api/auth/demo', {
      name: 'Kelly'
    });
    assert.equal((await a('GET', '/api/state?method=' + encodeURIComponent('實體') + '&at=' + encodeURIComponent('平日晚上')))[1].recs.length, 1);
    const [status, x] = await a('POST', '/api/action', {
      type: 'invite',
      other: 'Kelly',
      purpose: '技能交流',
      text: '一起交換技能？'
    });
    assert.equal(status, 200);
    assert.equal((await k('GET', '/api/state'))[1].invites[0].id, x.id);
    await k('POST', '/api/action', {
      type: 'decision',
      id: x.id,
      status: 'accepted'
    });
    await k('POST', '/api/action', {
      type: 'send',
      other: 'Andrew',
      text: '週三一起！'
    });
    assert.equal((await a('GET', '/api/state'))[1].messages[0].text, '週三一起！');
    await app.close();
    app = await open(file);
    const re = browser(app.url);
    await re('POST', '/api/auth/demo', {
      name: 'Andrew'
    });
    assert.equal((await re('GET', '/api/state'))[1].messages[0].text, '週三一起！');
  } finally {
    await app.close();
    await fs.rm(dir, {
      recursive: true,
      force: true
    });
  }
});
test('本機示範信箱分開；驗證、含空白密碼與重設後失效的舊登入', async () => {
  const app = await open();
  try {
    const a = browser(app.url),
      b = browser(app.url);
    const acct = {
      name: 'River',
      email: 'river@north.example',
      password: ' learner 1 '
    };
    const [code] = await a('POST', '/api/auth/signup', acct);
    assert.equal(code, 201);
    assert.equal((await b('GET', '/api/mailbox'))[0], 404);
    const v = (await a('GET', '/api/mailbox'))[1];
    assert.equal(v.kind, 'verify');
    assert.notEqual((await a('POST', '/api/auth/verify', {
      code: '000000'
    }))[0], 200);
    assert.equal((await a('POST', '/api/auth/verify', {
      code: v.code
    }))[0], 200);
    assert.equal((await a('GET', '/api/state'))[1].me.onboard, false);
    assert.equal((await b('POST', '/api/auth/login', acct))[1].name, 'River');
    await a('POST', '/api/auth/recover', {
      email: acct.email
    });
    const m = (await a('GET', '/api/mailbox'))[1];
    await a('POST', '/api/auth/reset', {
      code: m.code,
      password: 'replacement2'
    });
    assert.equal((await b('GET', '/api/state'))[0], 401);
    assert.equal((await b('POST', '/api/auth/login', acct))[0], 401);
    assert.equal((await b('POST', '/api/auth/login', {
      email: acct.email,
      password: 'replacement2'
    }))[0], 200);
    assert.equal((await a('POST', '/api/auth/demo', {
      name: 'Kelly'
    }, {
      Origin: 'https://external.example'
    }))[0], 403);
  } finally {
    await app.close();
  }
});
