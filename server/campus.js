import { personalCalendar as cal } from './calendar.js';
import { giveBadge, takeBadge, badgeSummary, postFeedback, postSummary, POST_SEALS } from './feedback.js';
import { notifyAction, visibleNotes } from './notifications.js';
import { ranked } from '../shared/matching.js';
import { randomUUID } from 'node:crypto';
import { BADGES, CATEGORIES, PURPOSE, NEEDS, METHODS, TIMES, TAG_CATS, POST_CATS, today } from './seed.js';
import { fail, short } from './auth.js';
const uid = () => randomUUID(),
  uniq = a => [...new Set(a)];
function txt(v, n = 180, label = '此欄位') {
  const a = short(v, n);
  if (!a) fail('請填寫' + label + '。');
  return a;
}
const clean = (v, n = 24) => uniq((Array.isArray(v) ? v : []).map(x => short(x, 45)).filter(Boolean)).slice(0, n);
const pick = (v, a, label = '選項') => a.includes(v) ? v : fail(label + '不在允許的選項中。');
const integer = (v, lo, hi) => Number.isInteger(+v) && +v >= lo && +v <= hi ? +v : fail('請輸入 ' + lo + ' 至 ' + hi + ' 的整數。');
const entity = (arr, id) => arr.find(e => e.id === id) || fail('找不到這筆資料。', 404);
const owner = (v, me) => {
  if (v !== me) fail('這個操作只有建立者可以進行。', 403);
};
const person = (s, id) => Object.hasOwn(s.profiles, id) ? s.profiles[id] : fail('找不到這位同學。', 404);
const link = (s, a, b) => s.invites.find(x => x.from === a && x.to === b || x.to === a && x.from === b);
const blocked = (s, a, b) => person(s, a).blocks.includes(b) || person(s, b).blocks.includes(a);
const conn = (s, a, b) => !blocked(s, a, b) && link(s, a, b)?.status === 'accepted';
const access = (s, a, b) => {
  if (!conn(s, a, b)) fail('必須先建立交流連結。', 403);
};
const isAdmin = (g, me) => g.owner === me || g.admins.includes(me);
const admin = (g, me) => {
  if (!isAdmin(g, me)) fail('需要社群管理權限。', 403);
};
const member = (g, me) => {
  if (!g.members.includes(me)) fail('請先加入這個社群。', 403);
};
const opt = (list, v, add) => add ? uniq([...list, v]) : list.filter(a => a !== v);
const img = v => {
  if (!v) return '';
  if (typeof v !== 'string' || v.length > 1400000 || !/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(v)) fail('請選擇 1 MB 以下的 PNG、JPEG 或 WebP 圖片。');
  return v;
};
function date(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v) || !Number.isFinite(Date.parse(v + 'T12:00:00Z')) || new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) !== v) fail('請輸入有效日期。');
  return v;
}
const clock = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fail('請輸入有效時間。');
function span(b) {
  const d = date(b.date),
    start = clock(b.start),
    end = clock(b.end);
  if (end <= start) fail('結束時間要晚於開始時間。');
  return {
    date: d,
    start,
    end
  };
}
const nowTW = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 16);
const fileData = v => {
  if (!v) return null;
  const type = String(v.type || '');
  if (!['application/pdf', 'text/plain', 'image/png', 'image/jpeg', 'image/webp'].includes(type) || typeof v.base64 !== 'string' || v.base64.length > 1398104 || !v.base64.length || !/^[A-Za-z0-9+/]+={0,2}$/.test(v.base64)) fail('請選擇 1 MB 以下的 PDF、文字或圖片。');
  return {
    name: txt(v.name, 100, '檔名'),
    type,
    base64: v.base64
  };
};
const tags = v => {
  const t = [];
  for (const e of Array.isArray(v) ? v : []) {
    if (!Array.isArray(e) || !TAG_CATS.includes(e[0])) continue;
    const s = short(e[1], 100);
    if (s && !t.some(z => z[0] === e[0] && z[1].toLowerCase() === s.toLowerCase())) t.push([e[0], s]);
    if (t.length > 200) fail('交流卡最多可放 200 個分享標籤，請分批挑選。');
  }
  return t;
};
function overlap(a, b) {
  return a.date === b.date && a.start < b.end && b.start < a.end;
}
function conflict(s, me, event, override) {
  const clashes = cal(s, me).filter(e => e.committed && e.id !== event.id && overlap(e, event));
  if (clashes.length && !override) fail('這段時間已有行程。', 409, {
    clashes: clashes.map(e => ({
      name: e.name,
      start: e.start,
      end: e.end,
      date: e.date
    }))
  });
}
function match(s, me, f = {}) {
  return ranked(Object.values(s.profiles), person(s, me), f);
}
export function projection(s, me, filters = {}) {
  const p = person(s, me),
    pub = v => {
      const {
        blocks,
        peopleSaved,
        postsSaved,
        reports,
        gifts,
        ...pub
      } = v;
      return {
        ...pub,
        ...badgeSummary(v, me),
        connections: s.invites.filter(i => i.status === 'accepted' && (i.to === v.name || i.from === v.name)).length,
        completed: s.records.filter(r => r.who.includes(v.name) && (Object.hasOwn(r.notes, v.name) || r.attended?.includes(v.name))).length
      };
    };
  const persons = Object.fromEntries(Object.values(s.profiles).filter(v => v.name === me || v.onboard && !blocked(s, me, v.name)).map(v => [v.name, pub(v)]));
  const inv = s.invites.filter(i => [i.from, i.to].includes(me) && !blocked(s, i.from, i.to));
  const groups = s.groups.map(g => {
    let joined = g.members.includes(me),
      ad = isAdmin(g, me);
    return {
      ...g,
      members: joined ? g.members : [],
      count: g.members.length,
      member: joined,
      admin: ad,
      admins: joined ? g.admins : [],
      requests: ad ? g.requests : [],
      requested: g.requests.includes(me),
      invite: ad ? g.invite : null,
      discussion: joined ? g.discussion : [],
      notices: joined ? g.notices : [],
      tasks: joined ? g.tasks : []
    };
  });
  const posts = s.posts.filter(p => !blocked(s, me, p.author)).map(p => {
    const {
      seals,
      ...fields
    } = p;
    return {
      ...fields,
      ...postSummary(p, me, n => blocked(s, me, n)),
      comments: p.comments.filter(c => !blocked(s, me, c.author))
    };
  });
  const events = s.events.filter(e => {
    const g = s.groups.find(g => g.id === e.group);
    return g && (!g.priv || g.members.includes(me));
  }).map(e => ({
    ...e,
    canManage: e.owner === me
  }));
  const messages = s.messages.filter(m => [m.from, m.to].includes(me) && conn(s, m.from, m.to));
  return {
    me: pub(p),
    private: {
      peopleSaved: p.peopleSaved,
      postsSaved: p.postsSaved,
      blocks: p.blocks
    },
    notifications: visibleNotes(s, me),
    people: persons,
    invites: inv,
    messages,
    posts,
    groups,
    events,
    meetings: s.meetings.filter(m => m.who.includes(me) && !m.cancelled),
    calendar: cal(s, me),
    records: s.records.filter(r => r.who.includes(me)),
    recs: match(s, me, filters),
    constants: {
      postSeals: POST_SEALS,
      eventKinds: ['讀書會', '語言交換', '運動活動', '興趣交流', '專案討論', '其他聚會'],
      badges: BADGES,
      categories: CATEGORIES,
      postCats: POST_CATS,
      purpose: PURPOSE,
      needs: NEEDS,
      methods: METHODS,
      times: TIMES,
      tagCats: TAG_CATS,
      today: today()
    }
  };
}
function applyCommand(s, me, b) {
  const type = b.type,
    p = person(s, me);
  let out = {};
  const other = () => {
    const n = txt(b.other, 32);
    person(s, n);
    if (me === n || blocked(s, me, n)) fail('無法對此對象操作。', 403);
    return n;
  };
  const G = () => entity(s.groups, b.id),
    E = () => entity(s.events, b.id),
    P = () => {
      const post = entity(s.posts, b.id);
      if (blocked(s, me, post.author)) fail('無法查看這則貼文。', 403);
      return post;
    };
  switch (type) {
    case 'profile':
      {
        const nick = short(b.nickname ?? p.nickname ?? p.name, 24);
        if (!/^[A-Za-z][A-Za-z0-9_-]{1,23}$/.test(nick)) fail('暱稱請用 2–24 個英文字母、數字、連字號或底線。');
        if (Object.values(s.profiles).some(v => v !== p && [v.name, v.nickname || v.name].some(n => n.toLowerCase() === nick.toLowerCase()))) fail('這個暱稱已由其他同學使用。', 409);
        const school = txt(b.school, 50, '學校'),
          dept = txt(b.dept, 50, '科系'),
          year = pick(b.year, ['大一', '大二', '大三', '大四', '碩士', '博士', '其他'], '年級');
        Object.assign(p, {
          nickname: nick,
          school,
          dept,
          year,
          bio: short(b.bio, 300),
          avatar: img(b.avatar ?? p.avatar),
          tags: tags(b.tags),
          wants: clean(b.wants),
          wantKinds: Object.fromEntries(clean(b.wants).filter(w => TAG_CATS.includes(b.wantKinds?.[w]) || b.wantKinds?.[w] === '不限').map(w => [w, b.wantKinds[w]])),
          needs: clean(b.needs),
          methods: clean(b.methods).filter(v => METHODS.includes(v)),
          times: clean(b.times).filter(v => TIMES.includes(v)),
          onboard: true
        });
        break;
      }
    case 'courseAdd':
      {
        p.tags = tags([...p.tags, ...(Array.isArray(b.courses) ? b.courses : []).map(n => ['課程', n])]);
        break;
      }
    case 'savePerson':
      {
        const n = other();
        p.peopleSaved = opt(p.peopleSaved, n, !p.peopleSaved.includes(n));
        break;
      }
    case 'gift':
      {
        const q = person(s, other());
        giveBadge(q, me, b.badge);
        break;
      }
    case 'removeBadge':
      {
        takeBadge(p, b.badge);
        break;
      }
    case 'invite':
      {
        const n = other(),
          old = link(s, me, n);
        if (old && old.status !== 'declined') fail('已有邀請或交流連結。', 409);
        if (old) s.invites = s.invites.filter(v => v !== old);
        const v = {
          id: uid(),
          from: me,
          to: n,
          purpose: pick(b.purpose, PURPOSE),
          text: txt(b.text, 300, '邀請訊息'),
          status: 'pending',
          at: Date.now()
        };
        s.invites.unshift(v);
        out.id = v.id;
        break;
      }
    case 'decision':
      {
        const v = entity(s.invites, b.id);
        if (v.to !== me || v.status !== 'pending' || blocked(s, v.to, v.from)) fail('現在不能處理這封邀請。', 403);
        v.status = pick(b.status, ['accepted', 'declined']);
        break;
      }
    case 'unlink':
      {
        const n = other();
        access(s, me, n);
        s.invites = s.invites.filter(i => i !== link(s, me, n));
        s.messages = s.messages.filter(x => !([x.from, x.to].includes(me) && [x.from, x.to].includes(n)));
        for (const m of s.meetings) if (m.who.includes(me) && m.who.includes(n) && m.date >= today()) m.cancelled = true;
        break;
      }
    case 'block':
      {
        const n = other();
        p.blocks = opt(p.blocks, n, true);
        s.invites = s.invites.filter(i => !(i.from === n && i.to === me || i.from === me && i.to === n));
        s.messages = s.messages.filter(x => !(x.from === n && x.to === me || x.from === me && x.to === n));
        p.peopleSaved = p.peopleSaved.filter(i => i !== n);
        for (const m of s.meetings) if (m.who.includes(me) && m.who.includes(n) && m.date >= today()) m.cancelled = true;
        break;
      }
    case 'unblock':
      {
        p.blocks = p.blocks.filter(x => x !== b.other);
        break;
      }
    case 'report':
      {
        const n = other();
        s.reports.push({
          id: uid(),
          by: me,
          about: n,
          reason: txt(b.reason, 300, '檢舉原因'),
          at: Date.now()
        });
        break;
      }
    case 'send':
      {
        const n = other();
        access(s, me, n);
        s.messages.push({
          id: uid(),
          from: me,
          to: n,
          text: txt(b.text, 700, '訊息'),
          at: Date.now(),
          read: false
        });
        break;
      }
    case 'readChat':
      {
        const n = other();
        access(s, me, n);
        s.messages.filter(m => m.to === me && m.from === n).forEach(m => m.read = true);
        break;
      }
    case 'postNew':
      {
        const x = {
          id: uid(),
          author: me,
          title: txt(b.title, 80, '標題'),
          body: txt(b.body, 1600, '貼文內容'),
          cat: pick(b.cat, POST_CATS),
          tags: clean(b.tags),
          need: txt(b.need, 100, '需求類型'),
          count: integer(b.count || 1, 1, 99),
          mode: pick(b.mode, ['線上', '實體', '皆可']),
          when: short(b.when, 70),
          image: img(b.image),
          status: '徵求中',
          comments: [],
          created: Date.now()
        };
        s.posts.unshift(x);
        out.id = x.id;
        break;
      }
    case 'postBadge':
      {
        postFeedback(P(), me, b);
        break;
      }
    case 'readNotifications':
      {
        const eligible = new Set(visibleNotes(s, me).map(n => n.id));
        for (const n of s.notifications || []) if (n.to === me && eligible.has(n.id) && (b.all === true || n.id === b.id)) n.read = true;
        break;
      }
    case 'postStatus':
      {
        const e = P();
        owner(e.author, me);
        e.status = pick(b.status, ['徵求中', '已額滿', '已結束']);
        break;
      }
    case 'comment':
      {
        const e = P();
        if (b.parent && !e.comments.find(c => c.id === b.parent)) fail('找不到要回覆的留言。');
        e.comments.push({
          id: uid(),
          author: me,
          text: txt(b.text, 600, '留言'),
          parent: b.parent || null,
          at: Date.now()
        });
        break;
      }
    case 'savePost':
      {
        const e = P();
        p.postsSaved = opt(p.postsSaved, e.id, !p.postsSaved.includes(e.id));
        break;
      }
    case 'groupNew':
    case 'groupEdit':
      {
        const g = type === 'groupNew' ? {
          id: uid(),
          members: [me],
          owner: me,
          admins: [],
          requests: [],
          invite: null,
          discussion: [],
          notices: [],
          tasks: [],
          icon: 'book'
        } : G();
        admin(g, me);
        const max = integer(b.max, 1, 100);
        if (max < g.members.length) fail('人數上限不能小於目前成員數。');
        Object.assign(g, {
          name: txt(b.name, 50, '社群名稱'),
          desc: txt(b.desc, 450, '簡介'),
          goal: short(b.goal, 150),
          avatar: img(b.avatar ?? g.avatar),
          related: clean(b.related),
          max,
          cat: pick(b.cat, CATEGORIES),
          priv: b.priv === true
        });
        if (type === 'groupNew') s.groups.unshift(g);
        out.id = g.id;
        break;
      }
    case 'join':
    case 'joinLink':
      {
        const g = type === 'joinLink' ? s.groups.find(g => g.invite && g.invite === b.token) : G();
        if (!g) fail('這個邀請連結無效或已更新。', 404);
        if (g.members.includes(me)) return {
          id: g.id
        };
        if (g.members.length >= g.max) fail('社群已額滿。', 409);
        if (!g.priv || type === 'joinLink') {
          g.members.push(me);
          g.requests = g.requests.filter(x => x !== me);
        } else g.requests = opt(g.requests, me, true);
        out.id = g.id;
        break;
      }
    case 'groupInvite':
      {
        const g = G();
        admin(g, me);
        g.invite = uid();
        out.token = g.invite;
        break;
      }
    case 'groupDecision':
      {
        const g = G();
        admin(g, me);
        const n = b.other;
        if (!g.requests.includes(n)) fail('不在待審清單。');
        if (b.approve) {
          if (g.members.length >= g.max) fail('社群已額滿。', 409);
          g.members = opt(g.members, n, true);
        }
        g.requests = g.requests.filter(q => q !== n);
        break;
      }
    case 'groupLeave':
    case 'groupKick':
      {
        const g = G(),
          n = type === 'groupLeave' ? me : b.other;
        if (type === 'groupKick') {
          admin(g, me);
          if (g.admins.includes(n) && g.owner !== me) fail('只有建立者可以移除管理員。', 403);
        }
        if (n === g.owner) fail('社群建立者請先轉移管理，或解散社群。');
        member(g, n);
        g.members = g.members.filter(x => x !== n);
        g.admins = g.admins.filter(x => x !== n);
        for (const e of s.events) if (e.group === g.id && e.date >= today()) delete e.rsvp[n];
        break;
      }
    case 'groupRole':
      {
        const g = G();
        owner(g.owner, me);
        if (g.owner === b.other || !g.members.includes(b.other)) fail('請選擇其他成員。');
        g.admins = opt(g.admins, b.other, !!b.admin);
        break;
      }
    case 'groupTransfer':
      {
        const g = G();
        owner(g.owner, me);
        member(g, b.other);
        if (me === b.other) fail('請選擇其他成員。');
        g.owner = b.other;
        g.admins = opt(g.admins.filter(n => n !== b.other), me, true);
        break;
      }
    case 'groupDelete':
      {
        const g = G();
        owner(g.owner, me);
        s.groups = s.groups.filter(x => x !== g);
        s.events = s.events.filter(e => e.group !== g.id);
        break;
      }
    case 'discussion':
      {
        const g = G();
        member(g, me);
        const attachment = fileData(b.file),
          text = short(b.text, 700);
        if (!text && !attachment) fail('請輸入討論內容或選擇附件。');
        g.discussion.push({
          id: uid(),
          author: me,
          text,
          file: attachment,
          at: Date.now()
        });
        break;
      }
    case 'notice':
      {
        const g = G();
        admin(g, me);
        const e = {
          id: uid(),
          author: me,
          text: txt(b.text, 700, '公告'),
          pinned: !!b.pinned
        };
        g.notices.unshift(e);
        break;
      }
    case 'pinNotice':
    case 'delNotice':
      {
        const g = G();
        admin(g, me);
        const n = entity(g.notices, b.item);
        if (type === 'delNotice') g.notices = g.notices.filter(x => x !== n);else n.pinned = !n.pinned;
        break;
      }
    case 'goal':
      {
        const g = G();
        admin(g, me);
        g.goal = txt(b.goal, 220, '共同目標');
        const before = new Map(g.tasks.map(t => [t.text, t]));
        g.tasks = clean(b.items, 25).map(text => before.get(text) || {
          id: uid(),
          text,
          done: false
        });
        break;
      }
    case 'tick':
      {
        const g = G();
        member(g, me);
        const t = entity(g.tasks, b.item);
        t.done = !t.done;
        break;
      }
    case 'eventNew':
    case 'eventEdit':
      {
        const g = type === 'eventNew' ? entity(s.groups, b.group) : entity(s.groups, E().group);
        member(g, me);
        const e = type === 'eventNew' ? {
          id: uid(),
          group: g.id,
          owner: me,
          rsvp: {
            [me]: '參加'
          },
          cancelled: false
        } : E();
        owner(e.owner, me);
        if (e.cancelled) fail('活動已取消。');
        const d = span(b),
          max = integer(b.max, 1, 100);
        if (max < Object.values(e.rsvp).filter(v => v === '參加').length) fail('名額不能小於已報名人數。');
        if (typeof b.deadline !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(b.deadline)) fail('請設定報名截止時間。');
        date(b.deadline.slice(0, 10));
        clock(b.deadline.slice(11));
        if (b.deadline > d.date + 'T' + d.start) fail('截止時間不能晚於活動開始。');
        if (d.date + 'T' + d.end <= nowTW()) fail('請選擇尚未結束的活動時間。');
        conflict(s, me, {
          ...e,
          ...d
        }, b.override === true);
        Object.assign(e, d, {
          name: txt(b.name, 75, '活動名稱'),
          body: txt(b.body, 650, '活動說明'),
          place: txt(b.place, 120, '地點或線上連結'),
          max,
          deadline: b.deadline,
          kind: txt(b.kind, 40, '活動類型'),
          tags: clean(b.tags)
        });
        if (type === 'eventNew') s.events.unshift(e);
        out.id = e.id;
        break;
      }
    case 'eventCancel':
      {
        const e = E();
        owner(e.owner, me);
        e.cancelled = true;
        break;
      }
    case 'rsvp':
      {
        const e = E();
        member(entity(s.groups, e.group), me);
        if (e.cancelled) fail('這場活動已取消。');
        const v = pick(b.status, ['參加', '不確定', '不參加']);
        if (v === '參加' && e.rsvp[me] !== '參加') {
          if (e.deadline < nowTW()) fail('已經超過報名截止。');
          if (Object.values(e.rsvp).filter(q => q === '參加').length >= e.max) fail('活動已額滿。', 409);
          conflict(s, me, e, b.override === true);
        }
        e.rsvp[me] = v;
        break;
      }
    case 'meet':
    case 'personalNew':
    case 'personalEdit':
      {
        const n = type === 'meet' ? other() : null;
        if (n) access(s, me, n);
        const existing = b.id ? type === 'meet' ? entity(s.meetings, b.id) : entity(s.personal, b.id) : null;
        if (existing) {
          if (n) {
            if (!existing.who.includes(me) || !existing.who.includes(n)) fail('無法修改此約定。', 403);
          } else owner(existing.owner, me);
        }
        const d = span(b),
          e = {
            ...d,
            id: existing?.id || uid(),
            name: txt(b.name, 80, '行程名稱'),
            place: txt(b.place, 140, '地點'),
            tags: clean(b.tags),
            owner: existing?.owner || me
          };
        if (d.date + 'T' + d.end <= nowTW()) fail('請選擇尚未結束的時間。');
        conflict(s, me, e, b.override === true);
        if (n) {
          if (!b.override && cal(s, n).some(a => a.committed && a.id !== e.id && overlap(a, e))) fail('夥伴的時段有重疊。', 409, {
            clashes: [{
              name: '對方這段時間另有安排',
              date: d.date,
              start: d.start,
              end: d.end
            }]
          });
          e.who = [me, n];
        }
        if (existing) Object.assign(existing, e);else (n ? s.meetings : s.personal).push(e);
        out.id = e.id;
        break;
      }
    case 'personalDel':
      {
        const e = entity(s.personal, b.id);
        owner(e.owner, me);
        s.personal = s.personal.filter(v => v !== e);
        break;
      }
    case 'meetCancel':
      {
        const e = entity(s.meetings, b.id);
        if (!e.who.includes(me)) fail('沒有權限。', 403);
        e.cancelled = true;
        break;
      }
    case 'attendance':
    case 'record':
      {
        const m = s.meetings.find(e => e.id === b.id && !e.cancelled),
          e = s.events.find(e => e.id === b.id && !e.cancelled);
        let who, name, day, end;
        if (m && m.who.includes(me)) {
          who = m.who;
          name = m.name;
          day = m.date;
          end = m.end;
        } else if (e && e.rsvp[me] === '參加') {
          who = Object.keys(e.rsvp).filter(n => e.rsvp[n] === '參加');
          name = e.name;
          day = e.date;
          end = e.end;
        } else fail('只有參與者能留下交流紀錄。', 403);
        if (day + 'T' + end > nowTW()) fail('活動或交流結束後才可留下紀錄。');
        let x = s.records.find(r => r.source === b.id);
        if (!x) {
          x = {
            id: uid(),
            source: b.id,
            name,
            date: day,
            who: [...who],
            notes: {}
          };
          s.records.push(x);
        }
        x.attended = opt(x.attended || [], me, true);
        if (type === 'record') x.notes[me] = txt(b.note, 650, '交流心得');
        out.id = x.id;
        break;
      }
    default:
      fail('找不到這個操作。', 404);
  }
  return out;
}
export function command(s, me, b) {
  const prior = b.type === 'rsvp' ? s.events.find(e => e.id === b.id)?.rsvp?.[me] : null;
  const out = applyCommand(s, me, b);
  if (b.type !== 'rsvp' || prior !== b.status) notifyAction(s, me, b, out);
  return out;
}
