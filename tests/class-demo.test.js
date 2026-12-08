import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { once } from 'node:events';
import { makeServer } from '../server/http.js';
import { seed, plusDays, today } from '../server/seed.js';
import { projection, command } from '../server/campus.js';
import { peopleModule } from '../public/js/people.js';
import { communityModule } from '../public/js/community.js';
import { calendarModule } from '../public/js/calendar.js';
import { readCourses } from '../public/js/ui.js';
const icons = fs.readFileSync(new URL('../public/assets/icons.svg', import.meta.url), 'utf8');
globalThis.document = {
  addEventListener() {},
  querySelector: () => null
};
const dec = s => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
function desk() {
  const raw = seed(),
    s = {
      filters: {},
      route: {
        name: 'home',
        id: ''
      },
      draft: {}
    };
  let who = 'Andrew',
    alerts = [],
    shown = '';
  const u = {
    s,
    load: async () => {
      s.data = projection(raw, who, s.filters);
    },
    say(v) {
      alerts.push(v);
    },
    sheet(t, body, ft = '') {
      s.modal = t;
      shown = body + ft;
    },
    hide() {
      s.modal = '';
      shown = '';
    },
    confirm: async () => true,
    render() {},
    go(name, id = '') {
      s.route = {
        name,
        id
      };
    },
    back() {},
    async mut(type, b) {
      const out = command(raw, who, {
        type,
        ...b
      });
      await u.load();
      return out;
    }
  };
  const mods = [peopleModule, communityModule, calendarModule].map(x => x(u));
  const pages = Object.assign({}, ...mods.map(m => m.pages)),
    actions = Object.assign({
      go: u.go,
      back: u.back,
      refresh() {},
      dismiss() {},
      logout() {},
      role() {}
    }, ...mods.map(m => m.actions)),
    forms = Object.assign({}, ...mods.map(m => m.forms));
  const person = async n => {
    who = n;
    s.profileDraft = null;
    s.filters = {};
    await u.load();
  };
  const page = (name, id = '') => {
    u.go(name, id);
    const html = pages[name]({
      name,
      id
    }).html;
    assert(html.length > 30, name);
    for (const icon of html.matchAll(/assets\/icons.svg#([\w-]+)/g)) assert(icons.includes('id="' + icon[1] + '"'), icon[1]);
    for (const act of html.matchAll(/data-act="([^"]+)" data-args="([^"]*)"/g)) {
      assert.equal(typeof actions[act[1]], 'function', name + ' -> ' + act[1]);
      if (act[1] === 'go') assert(pages[JSON.parse(dec(act[2]))[0]], name + ' -> ' + dec(act[2]));
    }
    for (const fi of html.matchAll(/data-form="([^"]+)"/g)) assert(forms[fi[1]], fi[1]);
    return html;
  };
  return {
    s,
    u,
    raw,
    person,
    page,
    actions,
    forms,
    shown: () => shown
  };
}
test('從實際畫面路由試走：篩選、下一步、邀請雙方、已讀、徽章與紀錄', async () => {
  const {
    s,
    u,
    person,
    page,
    actions,
    forms,
    shown
  } = desk();
  await person('Andrew');
  assert.match(page('home'), /postdog/);
  actions.topic('專案');
  assert.match(page('search'), /Matt/);
  actions.topic('全部');
  assert.match(page('matches'), /看 Kelly 的交流卡/);
  actions.openFilter();
  actions.filterSet('method', '實體');
  actions.filterSet('at', '平日晚上');
  assert.match(shown(), /顯示 1 位夥伴/);
  await actions.applyFilter();
  assert.match(page('matches'), /1 位/);
  assert.deepEqual(s.data.me.wants, ['Python']);
  assert.match(page('person', 'Kelly'), /發送交流邀請|送出交流邀請|邀請/);
  page('invite', 'Kelly');
  await forms.invite({
    purpose: '技能交流',
    text: '一起交換攝影和 Python？'
  });
  const id = s.route.id;
  assert.match(page('sent', id), /returndog/);
  await person('Kelly');
  assert.match(page('inbox'), /Andrew/);
  assert.doesNotMatch(page('request', id), /returndog/);
  await actions.decide(id, 'accepted');
  assert.match(page('connected', id), /已和 Andrew 建立連結/);
  page('chat', 'Andrew');
  await forms.send({
    text: '下課一起試試看！'
  });
  await person('Andrew');
  await actions.openChat('Kelly');
  assert.match(page('chat', 'Kelly'), /下課一起試試看/);
  assert.equal(s.data.messages[0].read, true);
  await actions.gift('Kelly', '有耐心');
  await person('Kelly');
  assert(s.data.me.badges.includes('有耐心'));
  await actions.removeBadge('有耐心');
  assert(!s.data.me.badges.includes('有耐心'));
  await person('Andrew');
  page('record', 'last-practice');
  await forms.record({
    note: '記住先交換站位。'
  });
  assert.equal(s.data.me.completed, 1);
  await person('Matt');
  assert.equal(s.data.me.completed, 0);
  assert.match(page('record', 'last-practice'), /記住先交換站位/);
  await person('Bill');
  assert.doesNotMatch(page('record', 'last-practice'), /記住先交換站位/);
});
test('社群核准、兩層留言、保留待辦進度及報名衝突', async () => {
  const {
    s,
    u,
    person,
    page,
    actions,
    forms
  } = desk();
  await person('Andrew');
  page('group', 'japan');
  await actions.joinGroup('japan');
  assert.match(page('group', 'japan'), /已送出申請/);
  await person('Bill');
  page('group', 'japan');
  actions.groupSection('members');
  assert.match(page('group', 'japan'), /核准/);
  await actions.groupDecision('japan', 'Andrew', true);
  await person('Andrew');
  assert.match(page('group', 'japan'), /成員/);
  page('post', 'p1');
  await forms.comment({
    text: '可以參加嗎？'
  });
  const parent = s.data.posts.find(p => p.id === 'p1').comments[0].id;
  await person('Bill');
  page('post', 'p1');
  actions.replyTo('p1', parent);
  await forms.comment({
    text: '可以，午休見。'
  });
  assert.match(page('post', 'p1'), /class="msg thread"/);
  await person('Andrew');
  page('group', 'sport');
  await actions.tick('sport', 'sport-t0');
  await forms.goal({
    goal: '一起打球',
    items: '選定本週主題\n記錄比分'
  });
  assert(s.data.groups.find(g => g.id === 'sport').tasks[0].done);
  await actions.joinGroup('walk');
  assert.match(page('event', 'river'), /景美溪/);
  await assert.rejects(() => actions.rsvp('river', '參加'), e => e.status === 409 && e.clashes[0].name === '資料庫作業討論');
  assert.equal(s.data.calendar.find(z => z.id === 'river')?.committed, false);
  await u.mut('rsvp', {
    id: 'river',
    status: '參加',
    override: true
  });
  assert(s.data.calendar.some(z => z.id === 'river'));
  const event = s.data.events.find(z => z.id === 'river');
  actions.calDay(event.date);
  assert.match(page('calendar'), /景美溪/);
  assert.match(page('eventsFull', 'walk'), /景美溪/);
});
test('四個身份的五個分頁、表單、圖示與導覽都有目的地，匯入支援引號和換行', async () => {
  const {
    person,
    page
  } = desk();
  for (const n of ['Andrew', 'Kelly', 'Bill', 'Matt']) {
    await person(n);
    for (const k of ['home', 'matches', 'forum', 'groups', 'calendar', 'me', 'saved', 'records', 'inbox', 'identity', 'tags', 'pref', 'import', 'search', 'postNew', 'groupNew', 'personalForm', 'mygroups', 'myPosts', 'myEvents', 'login', 'signup', 'recover', 'verify', 'newpass']) page(k);
    page('group', 'walk');
    page('event', 'river');
    page('post', 'p1');
  }
  assert.deepEqual(readCourses('\ufeff學期,課程名稱\r\n115,"資料庫,專題"\r\n115,初會\r\n116,初會'), ['資料庫,專題', '初會']);
  assert.throws(() => readCourses('成績\n90'));
});
test('伺服器送出完整 ES 模組與美術檔，各從手機入口的相對路徑可達', async () => {
  const {
    server
  } = makeServer({
    filename: ':memory:'
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const pending = ['/'],
      seen = new Set();
    while (pending.length) {
      const path = pending.pop();
      if (seen.has(path)) continue;
      seen.add(path);
      const r = await fetch(base + path);
      assert.equal(r.status, 200, path);
      const src = await r.text();
      if (path === '/') {
        assert.match(src, /js\/main.js/);
        pending.push('/js/main.js', '/style.css', '/assets/icons.svg', '/assets/postdog.png', '/assets/returndog.png');
      }
      if (path.endsWith('.js')) {
        assert.match(r.headers.get('Content-Type'), /javascript/);
        for (const i of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) pending.push(new URL(i[1], base + path).pathname);
      }
    }
    assert(seen.has('/shared/matching.js'));
    assert(seen.has('/js/calendar.js'));
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
