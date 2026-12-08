import { A, B, E, T, ico, screen, empty } from './ui.js';
import { peopleModule } from './people.js';
import { communityModule } from './community.js';
import { calendarModule } from './calendar.js';
const el = x => document.getElementById(x),
  N = ['Andrew', 'Kelly', 'Bill', 'Matt'];
const st = {
  data: null,
  route: {
    name: 'login',
    id: ''
  },
  filters: {},
  draft: {},
  modal: '',
  busy: false,
  day: '',
  profileDraft: null,
  reply: null,
  afterAuth: null
};
let actions = {},
  forms = {},
  pages = {},
  originEl,
  confirmResolve,
  seq = 0,
  timer;
let currentView;
export async function api(uri, b) {
  const r = await fetch('/api/' + uri, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...(b !== undefined ? {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(b)
    } : {})
  });
  const v = await r.json();
  if (!r.ok) throw Object.assign(new Error(v.error || '請重試。'), {
    status: r.status,
    clashes: v.clashes
  });
  return v;
}
const routeFromHash = () => {
  const [n, id] = location.hash.slice(1).replace(/^\//, '').split('/');
  try {
    return {
      name: n || 'home',
      id: decodeURIComponent(id || '')
    };
  } catch {
    return {
      name: 'home',
      id: ''
    };
  }
};
function go(n, id = '', replace = false) {
  if (!n) return;
  if (st.route.name === 'import' && n !== 'import') {
    st.courseTables = null;
    st.courses = [];
  }
  hide();
  let route = {
    name: n,
    id: String(id ?? '')
  };
  const url = '#/' + n + (route.id ? '/' + encodeURIComponent(route.id) : '');
  if (location.hash !== url) {
    const dep = (history.state?.curryDepth || 0) + (replace ? 0 : 1);
    history[replace ? 'replaceState' : 'pushState']({
      curryDepth: dep
    }, '', url);
  }
  st.route = route;
  render(true);
  if (n === 'chat' && st.data?.messages.some(m => m.from === route.id && m.to === st.data.me.name && !m.read)) mut('readChat', {
    other: route.id
  }).then(() => {
    if (st.route.name === n && st.route.id === route.id) render();
  }).catch(() => {});
}
function back() {
  if (st.modal) {
    hide();
    return;
  }
  if (history.state?.curryDepth > 0) {
    history.back();
    return;
  }
  go(st.data ? 'home' : 'login', '', true);
}
function say(s) {
  el('toast').textContent = s;
  el('toast').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => {
    el('toast').hidden = true;
  }, 3000);
}
function hide() {
  const o = el('overlay');
  if (!o.hidden) {
    o.hidden = true;
    o.innerHTML = '';
    el('head').inert = false;
    el('scroller').inert = false;
    el('nav').inert = false;
    if (originEl?.isConnected) originEl.focus({
      preventScroll: true
    });
  }
  st.modal = '';
  if (confirmResolve) {
    const resolve = confirmResolve;
    confirmResolve = null;
    resolve(false);
  }
}
function sheet(title, body, footer = '', opts = {}) {
  const o = el('overlay'),
    was = o.hidden,
    scroll = o.querySelector('.sheet-main')?.scrollTop || 0;
  if (was) originEl = document.activeElement;
  st.modal = opts.name || 'sheet';
  o.hidden = false;
  el('head').inert = true;
  el('scroller').inert = true;
  el('nav').inert = true;
  o.innerHTML = '<section class="sheet ' + (opts.grand ? 'grand' : '') + '" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><i class="handle"></i><header class="sheet-hd"><h2 id="sheet-title" tabindex="-1">' + E(title) + '</h2><button type="button" class="round" aria-label="關閉而不套用"' + A('dismiss') + '>' + ico('x') + '</button></header><div class="sheet-main">' + body + '</div>' + (footer ? '<footer class="sheet-foot">' + footer + '</footer>' : '') + '<i class="sheetbar"></i></section>';
  if (!was && opts.keep) o.querySelector('.sheet-main').scrollTop = scroll;
  if (was) el('sheet-title').focus({
    preventScroll: true
  });
}
function confirmAction(title, body, button = '確認') {
  return new Promise(r => {
    if (confirmResolve) hide();
    sheet(title, '<p class="sub push">' + E(body) + '</p>', '<div class="inline">' + B('返回', 'deny', [], 'outline') + B(button, 'affirm', [], 'main') + '</div>', {
      name: 'confirm'
    });
    confirmResolve = r;
  });
}
async function load() {
  const token = ++seq;
  const p = new URLSearchParams(Object.entries(st.filters).filter(([, v]) => v));
  const d = await api('state?' + p);
  if (token === seq) st.data = d;
  return d;
}
async function mut(type, b = {}) {
  let v;
  try {
    v = await api('action', {
      ...b,
      type
    });
  } catch (e) {
    if (!e.clashes) throw e;
    const msg = e.clashes.map(x => x.date + ' ' + x.start + '–' + x.end + ' ' + x.name).join('；');
    if (!(await confirmAction('這段時間已經有行程', msg, '仍要安排'))) throw Object.assign(Error('已保留原本的行程。'), {
      cancelled: true
    });
    v = await api('action', {
      ...b,
      type,
      override: true
    });
  }
  await load();
  return v;
}
const texts = {
    home: '探索',
    forum: '論壇',
    groups: '社群',
    calendar: '行程',
    me: '我的'
  },
  icons = {
    home: 'search',
    forum: 'forum',
    groups: 'groups',
    calendar: 'calendar',
    me: 'person'
  };
function roles() {
  document.body.classList.toggle('school-mode', st.mailMode === 'smtp');
  if (st.mailMode === 'smtp') {
    el('roles').innerHTML = '';
    return;
  }
  el('roles').innerHTML = N.map(n => '<button class="role" aria-pressed="' + (st.data?.me.name === n) + '"' + A('role', [n]) + '>' + n + (st.data?.me.name === n ? ico('check') : '') + '</button>').join('');
  el('mobile-role').textContent = st.data ? st.data.me.name + ' · 換身份' : '切換示範身份';
}
function render(reset = false) {
  const a = st.route.name;
  const pub = ['login', 'signup', 'recover', 'verify', 'newpass'];
  if (!st.data && !pub.includes(a)) {
    if (a === 'joinLink') st.afterAuth = {
      ...st.route
    };
    st.route = {
      name: 'login',
      id: ''
    };
  }
  if (st.data && !st.data.me.onboard && !['identity', 'tags', 'pref', 'import', 'login'].includes(st.route.name)) st.route = {
    name: 'identity',
    id: ''
  };
  const fn = pages[st.route.name];
  let v;
  try {
    v = fn ? fn(st.route) : screen('找不到頁面', empty('這個頁面不存在。') + B('回到探索', 'go', ['home'], 'main wide'));
  } catch (e) {
    console.error(e);
    v = screen('無法顯示', empty('目前無法開啟這個頁面。', '這筆資料可能已移除或沒有存取權。') + B('返回', 'back', [], 'outline wide'));
  }
  currentView = v;
  const hd = el('head');
  const unread = st.data ? st.data.invites.filter(i => i.to === st.data.me.name && i.status === 'pending').length + st.data.messages.filter(m => m.to === st.data.me.name && !m.read).length : 0;
  const notifications = st.data?.notifications?.filter(n => !n.read).length || 0;
  hd.innerHTML = (v.brand ? '<button class="brand"' + A('go', [st.data ? 'home' : 'login']) + '>' + ico('logo') + '嘎哩伴讀</button>' : (v.back === false ? '<span class="round">' + ico('logo') + '</span>' : '<button class="back" aria-label="返回"' + A(v.backAct || 'back') + '>' + ico('back') + '</button>') + '<span class="center">' + E(v.title) + '</span>') + '<div class="right">' + (v.right || (v.brand && st.data ? '<button class="round" id="notice-bell" aria-label="通知"' + A('go', ['notifications']) + '>' + ico('bell') + (notifications ? '<b class="badge-dot">' + notifications + '</b>' : '') + '</button><button class="round" aria-label="訊息與邀請' + (unread ? '，' + unread + ' 則未讀' : '') + '"' + A('go', ['inbox']) + '>' + ico('mail') + (unread ? '<b class="badge-dot">' + unread + '</b>' : '') + '</button>' : '<span class="head-filler"></span>')) + '</div>';
  el('page').innerHTML = v.html;
  el('nav').innerHTML = v.tab && st.data ? Object.entries(texts).map(([k, label]) => '<button class="tab"' + (k === v.tab ? ' aria-current="page"' : '') + A('go', [k]) + '><span>' + ico(icons[k]) + '</span><span>' + label + '</span></button>').join('') : '';
  if (reset) {
    el('scroller').scrollTop = 0;
    el('scroller').focus({
      preventScroll: true
    });
  }
  roles();
  document.title = v.title + '｜嘎哩伴讀';
}
function fresh() {
  st.filters = {};
  st.draft = {};
  st.profileDraft = null;
  st.reply = null;
  st.forumQ = '';
  st.fcat = '';
  st.fstatus = '';
  st.ftag = '';
  st.noteTab = 'all';
  st.courseTables = null;
  st.gcat = '';
  st.groupQ = '';
  st.lastGroup = '';
  st.calKind = '全部';
  st.gtab = 'all';
  st.inTab = 'received';
  st.gsection = 'overview';
  st.searchResult = 'all';
  st.topic = '全部';
  st.sq = '';
  st.day = '';
  st.period = '';
  st.timeFilter = '全部';
  st.calSearch = '';
  st.courses = [];
  st.joinToken = '';
}
async function loginAs(n, first = false, land = null) {
  await api('auth/demo', {
    name: n
  });
  const resume = st.afterAuth;
  fresh();
  st.afterAuth = null;
  await load();
  if (land) {
    go(land, '', true);
    return;
  }
  if (resume) {
    go(resume.name, resume.id, true);
    return;
  }
  go(first ? 'identity' : 'home', '', true);
}
async function afterAuth() {
  const resume = st.afterAuth;
  fresh();
  await load();
  if (st.data.me.onboard && resume) {
    st.afterAuth = null;
    go(resume.name, resume.id, true);
  } else go(st.data.me.onboard ? 'home' : 'identity', '', true);
}
function roleSheet() {
  sheet('切換示範身份', '<div class="stack push">' + N.map(n => B(n, 'role', [n], 'outline wide', 'person')).join('') + '</div>');
}
const u = {
  s: st,
  go,
  back,
  api,
  load,
  mut,
  render,
  say,
  sheet,
  hide,
  confirm: confirmAction,
  afterAuth,
  loginAs
};
for (const mod of [peopleModule, communityModule, calendarModule]) {
  const m = mod(u);
  Object.assign(pages, m.pages);
  Object.assign(actions, m.actions);
  Object.assign(forms, m.forms);
}
Object.assign(actions, {
  go,
  back,
  dismiss: hide,
  role: loginAs,
  roles: roleSheet,
  affirm() {
    const f = confirmResolve;
    confirmResolve = null;
    hide();
    f?.(true);
  },
  deny: hide,
  async logout() {
    await api('auth/logout', {});
    st.data = null;
    fresh();
    go('login', '', true);
  },
  async refresh() {
    await load();
    render();
    say('已更新');
  }
});
function handleErr(e, f) {
  if (e.cancelled) {
    say(e.message);
    return;
  }
  if (f && f.isConnected && f.querySelector('.err')) {
    const z = f.querySelector('.err');
    z.textContent = e.message;
    z.scrollIntoView({
      block: 'nearest'
    });
  } else say(e.message || '無法執行，請再試一次。');
}
async function dispatch(act, args = [], f = null) {
  const fn = (f ? forms : actions)[act];
  if (!fn) return;
  if (['affirm', 'deny', 'dismiss'].includes(act)) {
    await fn(...args);
    return;
  }
  if (st.busy && st.modal === 'confirm') return;
  try {
    if (f) {
      if (f.dataset.sending) return;
      f.dataset.sending = '1';
    }
    await fn(...args);
  } catch (e) {
    handleErr(e, f);
  } finally {
    if (f) delete f.dataset.sending;
  }
}
document.addEventListener('click', ev => {
  const b = ev.target.closest?.('[data-act]');
  if (b) {
    ev.preventDefault();
    dispatch(b.dataset.act, JSON.parse(b.dataset.args || '[]'));
  } else if (ev.target === el('overlay')) hide();
});
document.addEventListener('submit', ev => {
  const f = ev.target;
  if (!f.dataset.form) return;
  ev.preventDefault();
  const val = Object.fromEntries(new FormData(f));
  dispatch(f.dataset.form, [val, f], f);
});
el('mobile-role').addEventListener('click', roleSheet);
document.addEventListener('keydown', e => {
  if (st.modal && e.key === 'Escape') {
    e.preventDefault();
    hide();
  }
  if (st.modal && e.key === 'Tab') {
    let a = [...el('overlay').querySelectorAll('button:not(:disabled),input:not(:disabled),textarea,select,[tabindex="0"]')];
    if (e.shiftKey && document.activeElement === a[0]) {
      e.preventDefault();
      a.at(-1)?.focus();
    } else if (!e.shiftKey && document.activeElement === a.at(-1)) {
      e.preventDefault();
      a[0]?.focus();
    }
  }
});
window.addEventListener('popstate', () => {
  hide();
  st.route = routeFromHash();
  render(true);
});
(async () => {
  try {
    const info = await api('status');
    st.mailMode = info.mailMode;
    if (info.signedIn) await load();
    st.route = routeFromHash();
    if (!location.hash && st.data) st.route = {
      name: 'home',
      id: ''
    };
    render();
  } catch (e) {
    el('page').innerHTML = empty('請從本機服務開啟', '先雙擊 start-demo.cmd，再開 http://127.0.0.1:4173。');
  }
})();
let checking = false;
async function poll() {
  if (checking || !st.data || document.hidden) return;
  checking = true;
  const who = st.data.me.name,
    route = st.route.name,
    id = st.route.id;
  try {
    const list = await api('notifications');
    if (st.data?.me.name !== who || list.name !== who) return;
    const before = st.data.notifications || [],
      changed = JSON.stringify(before) !== JSON.stringify(list.items);
    if (changed) {
      st.data.notifications = list.items;
      const unread = list.items.filter(x => !x.read).length,
        bell = el('notice-bell');
      if (bell) {
        bell.innerHTML = ico('bell') + (unread ? '<b class="badge-dot">' + unread + '</b>' : '');
        bell.setAttribute('aria-label', '通知，' + unread + ' 則未讀');
      }
      const reminder = list.items.find(x => x.kind === '提醒' && !x.read && !before.some(z => z.id === x.id));
      if (reminder) say(reminder.title);
    }
    if (st.modal || document.activeElement?.matches?.('input,textarea,select') || [...el('page').querySelectorAll('textarea,input:not([type=hidden])')].some(t => t.value !== t.defaultValue) || !['inbox', 'chat', 'home', 'groups', 'calendar', 'notifications'].includes(route)) return;
    const was = JSON.stringify(st.data);
    await load();
    if (st.route.name !== route || st.route.id !== id || st.data?.me.name !== who) return;
    if (was !== JSON.stringify(st.data) || changed) {
      if (route === 'chat' && st.data.messages.some(m => m.from === id && m.to === who && !m.read)) await mut('readChat', {
        other: id
      });
      render();
    }
  } catch {} finally {
    checking = false;
  }
}
setInterval(poll, 5000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) poll();
});
