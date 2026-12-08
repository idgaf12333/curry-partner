import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { seed, plusDays, today } from '../server/seed.js';
import { ranked } from '../shared/matching.js';
import { command, projection } from '../server/campus.js';
import { dueReminders, saveReminders } from '../server/notifications.js';
import { makeServer } from '../server/http.js';
import { communityModule } from '../public/js/community.js';
import { peopleModule } from '../public/js/people.js';
import { calendarModule } from '../public/js/calendar.js';
import { fileTables, pastedTables, detect, namesFrom } from '../public/js/course-import.js';
const use = () => {
  const s = seed();
  return {
    s,
    act: (me, type, b = {}) => command(s, me, {
      type,
      ...b
    }),
    view: me => projection(s, me)
  };
};
test('課程和技能同名：篩選類別與文字要同筆，修課媒合要真的修過，雙向互補優先', () => {
  const {
      s
    } = use(),
    p = s.profiles,
    all = Object.values(p);
  p.Bill.tags.push(['課程', 'Python']);
  p.Matt.bio = '我也看 Python 筆記';
  p.Andrew.wants = ['Python'];
  p.Andrew.wantKinds = {
    Python: '課程'
  };
  const rows = ranked(all, p.Andrew, {});
  assert.match(rows.find(x => x.name === 'Bill').reasons[0], /修過/);
  assert.deepEqual(rows.find(x => x.name === 'Kelly').teaches, []);
  assert.deepEqual(ranked(all, p.Andrew, {
    cat: '課程',
    q: 'ＰＹＴＨＯＮ'
  }).map(x => x.name), ['Bill']);
  assert.deepEqual(ranked(all, p.Andrew, {
    cat: '技能',
    q: 'Python'
  }).map(x => x.name), ['Kelly']);
  p.Andrew.wantKinds.Python = '技能';
  assert.equal(ranked(all, p.Andrew, {})[0].name, 'Kelly');
  assert.equal(ranked(all, p.Andrew, {})[0].mutual, true);
  assert.equal(ranked(all, p.Andrew, {}).find(x => x.name === 'Bill').teaches.length, 0);
});
test('論壇可依確切標籤篩選，關鍵字仍能搜標題，條件可與狀態合用', () => {
  const {
    s,
    view
  } = use();
  s.posts.push({
    ...s.posts[2],
    id: 'title-only',
    title: 'Python 在河堤',
    tags: ['攝影'],
    status: '已結束'
  });
  const st = {
      data: view('Andrew'),
      route: {}
    },
    u = {
      s: st,
      render() {},
      hide() {},
      go() {},
      sheet() {}
    };
  const m = communityModule(u);
  m.forms.forumQ({
    q: 'Python'
  });
  assert.match(m.pages.forum().html, /Python 在河堤/);
  m.forms.fFilter({
    cat: '',
    status: '',
    tag: 'Ｐｙｔｈｏｎ'
  });
  assert.doesNotMatch(m.pages.forum().html, /Python 在河堤/);
  assert.match(m.pages.forum().html, /報名名單/);
  m.forms.fFilter({
    cat: '',
    tag: 'Python',
    status: '已結束'
  });
  assert.match(m.pages.forum().html, /0 則貼文/);
});
test('社群活動沒報名也上月曆但不占時段，報名後去重、撞期提醒，退出會消失', () => {
  const {
      s,
      view,
      act
    } = use(),
    event = s.events.find(e => e.id === 'river'),
    entry = () => view('Andrew').calendar.filter(e => e.id === 'river');
  assert.equal(entry().length, 0);
  act('Andrew', 'join', {
    id: 'walk'
  });
  assert.equal(entry().length, 1);
  assert.equal(entry()[0].status, '未報名');
  assert.equal(entry()[0].committed, false);
  const slot = {
    date: event.date,
    start: '15:00',
    end: '15:15',
    name: '讀日文',
    place: '圖書館',
    tags: []
  };
  const personal = act('Andrew', 'personalNew', slot);
  assert(personal.id);
  assert.throws(() => act('Andrew', 'rsvp', {
    id: 'river',
    status: '參加'
  }), e => e.status === 409);
  act('Andrew', 'rsvp', {
    id: 'river',
    status: '參加',
    override: true
  });
  assert.equal(entry().length, 1);
  assert.equal(entry()[0].committed, true);
  act('Andrew', 'rsvp', {
    id: 'river',
    status: '不確定'
  });
  assert.equal(entry()[0].committed, false);
  act('Andrew', 'groupLeave', {
    id: 'walk'
  });
  assert.equal(entry().length, 0);
});
test('成員看到正確管理員，邀請連結和待審資料仍只給管理者；學習資料限群內', () => {
  const {
    s,
    view,
    act
  } = use();
  act('Kelly', 'groupRole', {
    id: 'walk',
    other: 'Matt',
    admin: true
  });
  const g = n => view(n).groups.find(x => x.id === 'walk');
  assert(g('Bill').admins.includes('Matt'));
  assert.equal(g('Bill').admin, false);
  act('Matt', 'groupInvite', {
    id: 'walk'
  });
  assert.equal(g('Bill').invite, null);
  assert.equal(g('Andrew').admins.length, 0);
  const file = {
    name: '活動筆記.txt',
    type: 'text/plain',
    base64: Buffer.from('週三見').toString('base64')
  };
  act('Bill', 'discussion', {
    id: 'walk',
    text: '',
    file
  });
  assert.deepEqual(g('Matt').discussion.at(-1).file, file);
  assert.equal(g('Andrew').discussion.length, 0);
});
test('個人徽章依贈送者計、可自訂與自刪；每位讀者對一篇貼文只有一票，可改、可收回', () => {
  const {
      act,
      view
    } = use(),
    profile = () => view('Kelly').me,
    post = () => view('Andrew').posts.find(x => x.id === 'p1');
  for (const n of ['Bill', 'Matt', 'Matt']) act(n, 'gift', {
    other: 'Kelly',
    badge: '做事有效率'
  });
  assert.equal(profile().badgeCounts['做事有效率'], 2);
  assert(view('Bill').people.Kelly.myGifts.includes('做事有效率'));
  assert(!view('Andrew').people.Kelly.myGifts.includes('做事有效率'));
  act('Kelly', 'removeBadge', {
    badge: '做事有效率'
  });
  assert(!profile().badges.includes('做事有效率'));
  act('Andrew', 'postBadge', {
    id: 'p1',
    badge: '很有幫助'
  });
  act('Kelly', 'postBadge', {
    id: 'p1',
    badge: '很有幫助'
  });
  assert.equal(post().sealTotal, 2);
  act('Andrew', 'postBadge', {
    id: 'p1',
    badge: '解說清楚'
  });
  assert.equal(post().sealTotal, 2);
  assert.equal(post().sealCounts['很有幫助'], 1);
  act('Andrew', 'postBadge', {
    id: 'p1',
    badge: '解說清楚'
  });
  assert.equal(post().sealTotal, 1);
  assert.throws(() => act('Matt', 'postBadge', {
    id: 'p1',
    badge: '很有幫助',
    clear: true
  }), e => e.status === 403);
  act('Bill', 'postBadge', {
    id: 'p1',
    badge: '很有幫助',
    clear: true
  });
  assert.equal(post().sealTotal, 0);
});
test('通知記錄邀請、結果、私訊、收藏者貼文、入社結果、公告、活動建改取消與報名', () => {
  const {
      s,
      act,
      view
    } = use(),
    kinds = n => view(n).notifications.map(v => v.kind);
  const inv = act('Andrew', 'invite', {
    other: 'Kelly',
    purpose: '技能交流',
    text: '下課見？'
  });
  assert(kinds('Kelly').includes('邀請'));
  act('Kelly', 'decision', {
    id: inv.id,
    status: 'accepted'
  });
  assert(kinds('Andrew').includes('邀請'));
  act('Andrew', 'send', {
    other: 'Kelly',
    text: '哈囉'
  });
  assert(kinds('Kelly').includes('私訊'));
  act('Bill', 'savePerson', {
    other: 'Matt'
  });
  act('Matt', 'postNew', {
    title: '招募新企劃',
    body: '拍一支片',
    cat: '專案招募',
    need: '專案合作',
    mode: '線上',
    tags: ['拍片']
  });
  assert(kinds('Bill').includes('徵伴'));
  assert(!kinds('Andrew').includes('徵伴'));
  act('Andrew', 'join', {
    id: 'japan'
  });
  act('Bill', 'groupDecision', {
    id: 'japan',
    other: 'Andrew',
    approve: true
  });
  assert(kinds('Andrew').includes('入社'));
  act('Bill', 'notice', {
    id: 'japan',
    text: '大家週五見'
  });
  assert(kinds('Andrew').includes('公告'));
  assert(!kinds('Kelly').includes('公告'));
  const date = plusDays(today(), 7),
    ev = {
      group: 'japan',
      date,
      start: '10:00',
      end: '11:00',
      name: '早上練習',
      body: '一起看筆記',
      kind: '語言交換',
      max: 4,
      place: '教室',
      deadline: date + 'T09:55',
      tags: ['日文']
    };
  const {
    id
  } = act('Bill', 'eventNew', ev);
  act('Bill', 'eventEdit', {
    ...ev,
    id,
    name: '改在新館'
  });
  act('Andrew', 'rsvp', {
    id,
    status: '參加'
  });
  assert(kinds('Bill').includes('報名'));
  assert(kinds('Andrew').includes('報名'));
  act('Bill', 'eventCancel', {
    id
  });
  assert.equal(view('Andrew').notifications.filter(n => n.kind === '活動' && n.target === id).length, 3);
  const note = view('Andrew').notifications[0];
  act('Matt', 'readNotifications', {
    id: note.id
  });
  assert(!view('Andrew').notifications[0].read);
  act('Andrew', 'readNotifications', {
    all: true
  });
  assert(view('Andrew').notifications.every(v => v.read));
  assert(view('Bill').notifications.some(v => !v.read));
});
test('活動前 30 分鐘生成一則提醒；訂閱對象、改期、取消及已讀各自正確', () => {
  const {
      s,
      act,
      view
    } = use(),
    e = s.events.find(x => x.id === 'river'),
    start = Date.parse(e.date + 'T' + e.start + ':00+08:00');
  s.events = [e];
  assert.equal(dueReminders(s, start - 1800001).length, 0);
  assert.equal(saveReminders(s, start - 1800000), 2);
  assert(!view('Matt').notifications.length);
  const n = view('Bill').notifications[0];
  assert.equal(n.kind, '提醒');
  act('Bill', 'readNotifications', {
    id: n.id
  });
  assert.equal(saveReminders(s, start - 1000), 0);
  assert(view('Bill').notifications[0].read);
  act('Bill', 'rsvp', {
    id: e.id,
    status: '不確定'
  });
  assert(!view('Bill').notifications.some(n => n.kind === '提醒'));
  e.start = '16:00';
  e.end = '17:00';
  assert(!view('Kelly').notifications.some(n => n.kind === '提醒'));
  assert.equal(saveReminders(s, start + 2 * 3600000 - 900000), 1);
  act('Kelly', 'eventCancel', {
    id: e.id
  });
  assert(!view('Kelly').notifications.some(n => n.kind === '提醒'));
  assert.equal(dueReminders(s, start + 4 * 3600000).length, 0);
});
test('實際參與可單獨確認，心得不會重複加算；只報名或別人的心得不會算成我的次數', () => {
  const {
    act,
    view
  } = use();
  assert.equal(view('Matt').me.completed, 0);
  act('Andrew', 'attendance', {
    id: 'last-practice'
  });
  act('Andrew', 'attendance', {
    id: 'last-practice'
  });
  assert.equal(view('Andrew').me.completed, 1);
  assert.equal(view('Matt').me.completed, 0);
  act('Andrew', 'record', {
    id: 'last-practice',
    note: '接發球有進步'
  });
  assert.equal(view('Andrew').me.completed, 1);
  assert.throws(() => act('Bill', 'attendance', {
    id: 'last-practice'
  }));
  assert.throws(() => act('Kelly', 'attendance', {
    id: 'river'
  }));
});
test('Excel 多工作表、含前言的貼上資料、繁中 HTML 與沒有標題的欄位手動指定', async () => {
  const data = fs.readFileSync(new URL('../sample/transcript-sample.xlsx', import.meta.url)),
    tabs = await fileTables(new File([data], 'test.xlsx')),
    t = tabs.find(x => x.name === '歷年修課'),
    d = detect(t);
  assert.deepEqual(d, {
    start: 2,
    col: 1
  });
  assert.deepEqual(namesFrom(t, d.col, d.start), ['初級會計', '資料庫管理', '統計學']);
  const copy = fs.readFileSync(new URL('../sample/courses-paste.tsv', import.meta.url), 'utf8');
  const tt = pastedTables(copy)[0],
    h = detect(tt);
  assert.deepEqual(namesFrom(tt, h.col, h.start), ['初級會計', '統計學']);
  const ht = pastedTables('<table><tr><th>Course Name</th><th>分數</th></tr><tr><td>R &amp; D</td><td>91</td></tr></table>')[0];
  assert.deepEqual(namesFrom(ht, 0, 1), ['R & D']);
  const manual = pastedTables('114\t財務管理\t99\n114\t經濟學\t70')[0];
  assert.equal(detect(manual), null);
  assert.deepEqual(namesFrom(manual, 1, 0), ['財務管理', '經濟學']);
});
test('預設課堂信箱不受理真實地址；資料與通知重開後仍在同一個帳號', async () => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'curry-v2-test-')),
    filename = path.join(dir, 'demo.sqlite');
  let app;
  async function start() {
    app = makeServer({
      filename,
      mail: {
        mode: 'demo'
      }
    });
    app.server.listen(0, '127.0.0.1');
    await once(app.server, 'listening');
    return 'http://127.0.0.1:' + app.server.address().port;
  }
  let url = await start();
  let cookie = '';
  async function req(p, b) {
    const r = await fetch(url + '/api/' + p, {
      method: b ? 'POST' : 'GET',
      headers: {
        Cookie: cookie,
        'Content-Type': 'application/json'
      },
      ...(b ? {
        body: JSON.stringify(b)
      } : {})
    });
    if (r.headers.getSetCookie().length) cookie = r.headers.getSetCookie().map(v => v.split(';')[0]).join('; ');
    return {
      code: r.status,
      body: await r.json()
    };
  }
  try {
    assert.equal((await req('auth/signup', {
      name: 'Sky',
      email: 'sky@nccu.edu.tw',
      password: 'test12345'
    })).code, 400);
    await req('auth/demo', {
      name: 'Andrew'
    });
    let n = (await req('notifications')).body.items.find(v => v.target === 'demo-huddle');
    assert(n);
    await req('action', {
      type: 'readNotifications',
      id: n.id
    });
    await req('action', {
      type: 'postBadge',
      id: 'p1',
      badge: '很有幫助'
    });
    await new Promise(r => app.server.close(r));
    url = await start();
    const a = (await req('state')).body;
    assert.equal(a.me.name, 'Andrew');
    assert.equal(a.notifications.filter(v => v.target === 'demo-huddle').length, 1);
    assert(a.notifications.find(v => v.id === n.id).read);
    assert.equal(a.posts.find(v => v.id === 'p1').mySeal, '很有幫助');
  } finally {
    await new Promise(r => app.server.close(r));
    fs.rmSync(dir, {
      recursive: true,
      force: true
    });
  }
});
