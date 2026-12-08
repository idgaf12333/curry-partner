import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { once } from 'node:events';
import { makeServer } from '../server/http.js';
import { peopleModule } from '../public/js/people.js';
import { communityModule } from '../public/js/community.js';
import { calendarModule } from '../public/js/calendar.js';
globalThis.document = {
  addEventListener() {},
  querySelector: () => null
};
const NativeData = globalThis.FormData;
globalThis.FormData = class extends NativeData {
  constructor(fields) {
    super();
    for (const [k, v] of Object.entries(fields || {})) for (const value of [].concat(v)) this.append(k, value);
  }
};
async function service() {
  const {
    server
  } = makeServer({
    filename: ':memory:',
    mail: {
      mode: 'demo'
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: 'http://127.0.0.1:' + server.address().port + '/api/',
    stop: () => new Promise(r => server.close(r))
  };
}
async function app(base, name) {
  const cookies = new Map(),
    s = {
      filters: {},
      route: {
        name: 'home',
        id: ''
      },
      mailMode: 'demo',
      draft: {}
    },
    answers = [];
  let modal = '';
  async function api(path, b) {
    const r = await fetch(base + path, {
      method: b ? 'POST' : 'GET',
      headers: {
        Cookie: [...cookies].map(x => x.join('=')).join('; '),
        'Content-Type': 'application/json'
      },
      ...(b ? {
        body: JSON.stringify(b)
      } : {})
    });
    for (const c of r.headers.getSetCookie()) {
      const [k, v] = c.split(';')[0].split('=');
      if (v) cookies.set(k, v);else cookies.delete(k);
    }
    const result = await r.json();
    if (!r.ok) throw Object.assign(Error(result.error), result, {
      status: r.status
    });
    return result;
  }
  const go = (n, id = '') => s.route = {
      name: n,
      id
    },
    load = async () => s.data = await api('state?' + new URLSearchParams(s.filters)),
    u = {
      s,
      go,
      load,
      api,
      say() {},
      back() {},
      render() {},
      hide() {
        modal = '';
      },
      sheet(t, b, f = '') {
        modal = t + ' ' + b + f;
      },
      confirm: async () => answers.shift() ?? true,
      mut: async (type, b = {}) => {
        let v;
        try {
          v = await api('action', {
            type,
            ...b
          });
        } catch (e) {
          if (!e.clashes || !(await u.confirm())) throw e;
          v = await api('action', {
            type,
            ...b,
            override: true
          });
        }
        await load();
        return v;
      }
    };
  const mods = [peopleModule, communityModule, calendarModule].map(f => f(u)),
    actions = Object.assign({}, ...mods.map(m => m.actions)),
    forms = Object.assign({}, ...mods.map(m => m.forms)),
    pages = Object.assign({}, ...mods.map(m => m.pages));
  await api('auth/demo', {
    name
  });
  await load();
  return {
    s,
    load,
    go,
    answers,
    actions,
    forms,
    page(name, id = '') {
      go(name, id);
      return pages[name]({
        name,
        id
      }).html;
    },
    sheet: () => modal
  };
}
test('實際 HTTP 連兩個帳號：匯入 XLSX 勾選一門，持久化、個人改名、按分類尋找與不洩漏成績', async () => {
  const svc = await service();
  try {
    const a = await app(svc.url, 'Andrew'),
      b = await app(svc.url, 'Bill');
    a.actions.editIdentity();
    await a.forms.identity({
      nickname: 'Drew',
      school: '政治大學',
      dept: '資管系',
      year: '大三',
      bio: '週末練習'
    });
    a.page('import');
    const f = new File([fs.readFileSync(new URL('../sample/transcript-sample.xlsx', import.meta.url))], 'sample.xlsx');
    await a.forms.courseFile({
      file: f
    });
    assert.match(a.page('import'), /找到 3 門課/);
    a.forms.courseSave({}, {
      courses: ['統計學']
    });
    a.page('pref');
    await a.forms.pref({
      custom: '交換考古題'
    }, {
      need: ['技能學習'],
      method: ['實體'],
      time: ['平日晚上']
    });
    await b.load();
    assert.equal(b.s.data.people.Andrew.nickname, 'Drew');
    assert(b.s.data.people.Andrew.tags.some(t => t[0] === '課程' && t[1] === '統計學'));
    assert(!b.s.data.people.Andrew.tags.some(t => t[1] === '初級會計'));
    assert.doesNotMatch(JSON.stringify(b.s.data.people.Andrew), /科目中文名稱|114下|學分總計/);
    b.actions.openFilter();
    b.actions.filterField('need');
    assert.match(b.sheet(), /交換考古題/);
    b.actions.advancedPick('cat', '課程');
    b.s.draft.q = '統計學';
    await b.actions.applyFilter();
    assert.match(b.page('matches'), /Drew/);
    b.s.filters = {
      cat: '技能',
      q: '統計學'
    };
    assert.match(b.page('matches'), /沒有符合條件的夥伴/);
  } finally {
    await svc.stop();
  }
});
test('實際 HTTP 與畫面：由貼文徽章、通知走到私訊；行事曆兩次確認、回覆與社群角色可見', async () => {
  const svc = await service();
  try {
    const a = await app(svc.url, 'Andrew'),
      k = await app(svc.url, 'Kelly');
    a.page('post', 'p3');
    await a.actions.postSeal('p3', '解說清楚', false);
    await k.load();
    assert.match(k.page('post', 'p3'), /貼文徽章 · 1/);
    a.page('invite', 'Kelly');
    await a.forms.invite({
      purpose: '技能交流',
      text: '週末一起學？'
    });
    const inv = a.s.route.id;
    await k.load();
    assert.match(k.page('notifications'), /Andrew 寄來交流邀請/);
    await k.actions.openNote(k.s.data.notifications.find(n => n.kind === '邀請').id);
    assert.equal(k.s.route.id, inv);
    await k.actions.decide(inv, 'accepted');
    k.page('chat', 'Andrew');
    await k.forms.send({
      text: '可以，河堤見。'
    });
    await a.load();
    await a.actions.openNote(a.s.data.notifications.find(n => n.kind === '私訊').id);
    assert.match(a.page('chat', 'Kelly'), /河堤見/);
    await a.actions.joinGroup('walk');
    assert.match(a.page('calendar'), /未報名/);
    a.answers.push(false);
    await a.actions.rsvp('river', '參加');
    assert.equal(a.s.data.calendar.find(e => e.id === 'river').committed, false);
    a.answers.push(true, true);
    await a.actions.rsvp('river', '參加');
    assert.match(a.page('calendar'), /已報名/);
    await k.load();
    assert.match(k.page('notifications'), /Andrew 將「景美溪，邊走邊拍」回覆為參加/);
    await k.actions.adminOp('walk', 'Matt', 'groupRole', true);
    await a.load();
    a.page('group', 'walk');
    a.actions.groupSection('members');
    assert.match(a.page('group', 'walk'), /Matt<[\s\S]{0,100}管理員/);
  } finally {
    await svc.stop();
  }
});
