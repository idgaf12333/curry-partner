import { A, B, E, T, V, ico, row, linkrow, go as G, avatar, lead, sect, note, empty, tags, field, pick, checks, form, seg, chip, screen, badgeKeys, badges, fmt, words, unique, imgData, readCourses } from './ui.js';
import { academic } from './academic.js';
import { updates } from './updates.js';
import { ranked, selected, EMPTY } from '../../shared/matching.js';
const YEARS = ['大一', '大二', '大三', '大四', '碩士', '博士', '其他'];
const FIELDS = {
  method: '合作方式',
  at: '方便時段',
  cat: '標籤類別',
  q: '關鍵字',
  need: '交流需求',
  school: '學校',
  dept: '科系',
  year: '年級'
};
const filtVal = (k, v, d) => k === 'cat' ? d.constants.tagCats : k === 'need' ? unique([...d.constants.needs, ...Object.values(d.people).flatMap(p => p.needs)]) : k === 'school' || k === 'dept' ? unique(Object.values(d.people).map(p => p[k])) : k === 'year' ? YEARS : [];
const pretty = p => p.school + ' · ' + p.dept.replace('資訊管理學系', '資管系').replace('日本語文學系', '日文系').replace('廣播電視學系', '廣電系') + ' · ' + p.year;
const tagNames = p => p.tags.map(v => v[1]);
const tagCat = (k, v) => ({
  cat: k,
  name: v
});
export function peopleModule(u) {
  const {
      s,
      go,
      back,
      render,
      mut,
      api,
      sheet,
      hide,
      say,
      confirm,
      afterAuth
    } = u,
    d = () => s.data,
    me = () => d().me,
    C = () => d().constants;
  const ln = n => d().invites.find(i => i.from === n || i.to === n),
    list = f => ranked(Object.values(d().people), me(), f || {}),
    desk = () => s.profileDraft ??= JSON.parse(JSON.stringify(me())),
    priv = () => d().private;
  let mailCode = '';
  const imports = academic(u, desk),
    notes = updates(u),
    actualMail = () => s.mailMode === 'smtp',
    mailInfo = () => actualMail() ? note('請到你的學校信箱（含垃圾郵件匣）查看六位數代碼。有效時間 10 分鐘。', 'mail') : B('查看本機示範信箱', 'mailbox', [], 'outline wide', 'mail');
  const display = n => d()?.people?.[n]?.nickname || n;
  const btnView = name => G('看 ' + display(name) + ' 的交流卡', 'person', name, 'main wide', 'person');
  const pd = p => '<span class="serif bigname">' + E(p.nickname || p.name) + '</span>' + avatar(p, 57);
  const headRight = (txt, a, args) => T(txt, a, args);
  const partnerRow = p => row(p.nickname || p.name, tagNames(p).slice(0, 2).join('、') + '　·　' + pretty(p), 'go', ['person', p.name], 'person');
  function firstAge() {
    return screen('校園登入', '<div class="lead"><p class="over">校園交流簿</p><h1 class="hero">回到你的學伴桌</h1><p class="sub">用學校信箱登入，接著上次的交流。</p></div>' + form('login', field('email', '學校信箱', '', 'email', {
      req: true,
      ph: actualMail() ? '學號@學校網域' : 'andrew@nccu.example',
      auto: 'username'
    }) + field('password', '密碼', '', 'password', {
      req: true,
      auto: 'current-password'
    }) + '<div style="text-align:right">' + T('忘記密碼？', 'go', ['recover']) + '</div>', '登入', 'arrow') + '<div class="actions">' + T('第一次來？ 建立校園帳號', 'go', ['signup']) + '</div><hr class="line">' + (actualMail() ? '' : row('用 Andrew 試走一次', '直接體驗，不需要輸入個人資料。', 'demoStart', [], 'book')), {
      brand: true
    });
  }
  const pubPage = (title, body) => screen(title, body, {});
  function idPage() {
    let p = desk();
    return screen('基本資料', lead('你的交流簿　/　1 of 3', '先認識你', '這些資料會出現在你的交流卡。') + '<div class="personhead inline">' + avatar(p, 54) + '<span class="serif">' + E(p.nickname || p.name) + '</span></div>' + form('identity', field('nickname', '顯示暱稱', p.nickname || p.name, 'text', {
      req: true,
      max: 24,
      help: '使用英文暱稱；登入信箱維持不變。'
    }) + field('school', '學校', p.school, 'text', {
      req: true,
      max: 48
    }) + field('dept', '科系', p.dept, 'text', {
      req: true,
      max: 48
    }) + pick('year', '年級', [['', '請選擇年級'], ...YEARS], p.year, {
      req: true
    }) + field('bio', '自我介紹', p.bio, 'textarea', {
      max: 300
    }) + field('photo', '更換頭像', '', 'file', {
      help: '可略過；PNG、JPEG 或 WebP，1 MB 內。'
    }), '下一步：我的交流卡', 'arrow'));
  }
  function tagsPage() {
    const p = desk();
    let all = unique(['攝影', '街拍構圖', ...tagNames(p)]);
    return screen('我的交流卡', lead('你的交流簿　/　2 of 3', '我會，也想學', '分開記下能分享的事與想學的事。') + sect('我可以分享') + (p.tags.length ? p.tags.map(([c, n], j) => row(n, c, 'editTag', [j], 'pen')).join('') : empty('先加一個想分享的技能')) + T('新增分類標籤', 'editTag', [-1], 'plus') + '<hr class="line">' + sect('我想學習') + '<div class="chips">' + unique(['Python', '日文', ...p.wants]).map(w => chip(w, 'wantToggle', [w], p.wants.includes(w), p.wants.includes(w) ? 'check' : '')).join('') + '</div>' + T('新增想學項目', 'newWant', [], 'plus') + (p.wants.length ? '<div class="want-kinds">' + p.wants.map(w => T(w + ' · ' + (p.wantKinds?.[w] || '自動辨認'), 'wantClass', [w], 'pen')).join('') + '</div>' : '') + '<hr class="line">' + linkrow('已修課程', '貼上 iNCCU 修課表格或開啟試算表，先預覽再勾選', 'import', '', 'book') + '<div class="push">' + G('下一步：合作偏好', 'pref', '', 'main wide', 'arrow') + '</div>');
  }
  function prefPage() {
    const p = desk();
    return screen('合作偏好', lead('你的交流簿　/　3 of 3', '怎麼一起學？', '夥伴會看見你偏好的方式和時段。') + form('pref', checks('need', '我這次想要', unique([...C().needs, ...p.needs]), p.needs) + field('custom', '其他需求', '', 'text', {
      ph: '有多項請用頓號分開'
    }) + checks('method', '合作方式', C().methods, p.methods) + checks('time', '我方便的時段', C().times, p.times), '看看適合的夥伴', 'search'));
  }
  function moreMatch(m) {
    const p = d().people[m.name];
    return '<article class="match-more"><div class="between"><strong>' + E(display(p.name)) + '</strong>' + avatar(p, 34) + '</div><p class="mini">' + E(pretty(p)) + '</p>' + tags(tagNames(p).slice(0, 3)) + '<p class="mini">想學 ' + E(p.wants.join('、') || '尚未填寫') + '</p><p class="sub">' + E(m.reasons[0]) + '</p><div class="actions">' + G('查看交流卡', 'person', p.name, 'quiet smol', 'person') + inviteShortcut(p.name) + '</div></article>';
  }
  function matchbody() {
    const res = list(s.filters),
      fl = selected(s.filters),
      first = res[0],
      p = first ? d().people[first.name] : null;
    return screen('推薦結果', '<div class="match-top"><p class="over">探索　/　依你的交流卡推薦</p><h1 class="hero">適合你的夥伴</h1><div class="between"><span class="context inline">' + ico('swap') + E('我會' + (tagNames(me())[0] || '分享') + '，想學 ' + (me().wants[0] || '新技能')) + '</span>' + T('編輯交流卡', 'editCard') + '</div></div><div class="between filter-count"><strong>' + res.length + ' 位夥伴</strong><button class="btn ' + (fl.length ? 'quiet' : 'outline') + '"' + A('openFilter') + '>' + ico('filter') + '篩選' + (fl.length ? ' <span class="marker">' + fl.length + '</span>' : '') + '</button></div>' + (fl.length ? '<div class="tagline">' + fl.map(([k, v]) => '<button class="chip" aria-label="移除「' + E(v) + '」"' + A('popFilter', [k]) + '>' + E(v) + ico('x') + '</button>').join('') + '</div>' : '') + (p ? '<article class="match-body"><span class="over"><em>01</em>' + E(first.mutual ? '雙向技能互補' : first.teaches.length ? '能分享你想學的事' : first.times.length ? '有共同空檔' : '其他推薦') + '</span><div class="between match-name">' + pd(p) + '</div><span class="mini">' + E(pretty(p)) + '</span><dl class="pairs"><dt>可以分享</dt><dd>' + E(tagNames(p).slice(0, 2).join('、')) + '</dd><dt>想學習</dt><dd>' + E(p.wants.join('、') || '還沒填寫') + '</dd></dl><div class="reason"><p>為什麼推薦 ' + E(p.nickname || p.name) + '？</p>' + first.reasons.slice(0, 2).map(v => '<p>' + E(v) + '</p>').join('') + '</div>' + btnView(p.name) + '<div class="actions">' + inviteShortcut(p.name) + '</div></article>' + (res.length > 1 ? '<div class="compact-links push">' + res.slice(1).map(moreMatch).join('') + '</div>' : '') : '<div class="push">' + empty('沒有符合條件的夥伴', '試著移除一個條件。你的交流卡會照原樣保留。') + B('清除全部條件', 'clearFilter', [], 'outline wide') + '</div>'), {
      tab: 'home',
      back: false
    });
  }
  function filterSheet(more = false, k = '') {
    const f = s.draft,
      num = () => list(f).length;
    let body;
    if (k) {
      const opt = filtVal(k, '', d());
      sheet(FIELDS[k], '<div class="chips push">' + ['', ...opt].map(v => chip(v || '不限', 'advancedPick', [k, v], (f[k] || '') === v, (f[k] || '') === v ? 'check' : '')).join('') + '</div>', B('返回更多條件', 'moreFilter', [], 'outline wide'), {
        name: 'filterField'
      });
      return;
    }
    let footer = '<p class="fnum">目前符合 ' + num() + ' 位</p><div class="inline">' + B(more ? '返回' : '重設', more ? 'filterBack' : 'filterReset', [], 'outline') + '<button class="btn main" data-counter' + A('applyFilter') + '>顯示 ' + num() + ' 位夥伴</button></div>';
    if (more) {
      body = field('filterQ', '關鍵字', f.q, 'search', {
        ph: '輸入課名、技能或興趣'
      }) + ['cat', 'need', 'school', 'dept', 'year'].map(key => row(FIELDS[key], f[key] || '不限', 'filterField', [key])).join('');
    } else {
      const opts = (key, title, values) => '<h3>' + title + '</h3><div class="filter-choices">' + ['', ...values].map(v => chip(v || '不限', 'filterSet', [key, v], (f[key] || '') === v, (f[key] || '') === v ? 'check' : '')).join('') + '</div>';
      body = '<p class="sub">只調整這次的推薦名單。</p><hr class="line">' + opts('method', '合作方式', ['實體', '線上']) + opts('at', '方便時段', C().times) + '<hr class="line">' + row('更多條件', '課程、技能、需求、學校與科系等', 'moreFilter');
    }
    sheet(more ? '更多條件' : '篩選夥伴', body, footer, {
      name: more ? 'filterMore' : 'filter',
      grand: true,
      keep: true
    });
  }
  const topics = {
    '課程': ['課程', '課程交流'],
    '技能': ['技能', '課程交流'],
    '語言': ['外語', '語言交流'],
    '興趣': ['興趣', '興趣交流'],
    '專案': ['專案合作', '專案招募']
  };
  const topicbar = () => '<div class="topicbar" aria-label="依主題探索">' + ['全部', ...Object.keys(topics)].map(k => chip(k, 'topic', [k], (s.topic || '全部') === k)).join('') + '</div>';
  function inviteShortcut(n) {
    const x = ln(n);
    if (!x || x.status === 'declined') return G('發送邀請', 'invite', n, 'main', 'mail');
    if (x.status === 'accepted') return B('傳送私訊', 'openChat', [n], 'main', 'chat');
    return G('查看邀請', x.to === me().name ? 'request' : 'sent', x.id, 'quiet', 'mail');
  }
  function home() {
    const a = me(),
      m = list({}),
      p = m[0] && d().people[m[0].name];
    return screen('探索', '<div class="topdog"><div>' + lead('探索　／　校園交流簿', '找一位學伴', '這次想學 ' + (a.wants.join('、') || '什麼') + '。', true) + '</div><img src="assets/postdog.png" alt="校園郵犬拿著信出發"></div><form data-form="search" class="searchbox">' + ico('search') + '<input name="q" placeholder="搜尋人物、技能或徵伴" aria-label="搜尋人物、技能或徵伴"><button>搜尋</button></form>' + topicbar() + sect('推薦給你', T('查看與篩選', 'go', ['matches'], 'filter')) + (p ? '<div class="note-card"><div class="between"><span class="serif">' + E(p.nickname || p.name) + '</span>' + avatar(p, 45) + '</div><p class="mini">' + E(pretty(p)) + '</p>' + tags(tagNames(p).slice(0, 3)) + '<p class="mini">想學 ' + E(p.wants.join('、') || '還沒填寫') + '</p><p class="sub">' + E(m[0].reasons[0]) + '</p><div class="actions">' + G('查看交流卡', 'person', p.name, 'quiet', 'person') + inviteShortcut(p.name) + '</div></div>' : empty('還沒有可推薦的夥伴')) + sect('最近的公開徵伴', T('論壇', 'go', ['forum'], 'next')) + d().posts.filter(p => p.status === '徵求中').slice(0, 3).map(p => linkrow(p.title, p.author + ' · ' + p.cat, 'post', p.id)).join(''), {
      brand: true,
      tab: 'home'
    });
  }
  function findPage() {
    const q = s.sq || '',
      f = s.searchResult || 'all',
      topic = topics[s.topic],
      ps = list({
        q,
        ...(topic && !['專案合作', '興趣'].includes(topic[0]) ? {
          cat: topic[0]
        } : {})
      }).filter(m => {
        const p = d().people[m.name];
        return !topic || (topic[0] === '興趣' ? p.tags.some(([k, v]) => ['興趣', '運動'].includes(k) && (!q || v.normalize('NFKC').toLowerCase().includes(q.normalize('NFKC').toLowerCase()))) : p.tags.some(([k]) => k === topic[0]) || p.needs.includes(topic[0]));
      }),
      needle = q.trim().toLowerCase(),
      posts = d().posts.filter(p => (!topic || p.cat === topic[1]) && [p.title, p.body, p.need, p.cat, ...p.tags].join(' ').toLowerCase().includes(needle));
    return screen('搜尋', lead('探索', '搜尋交流簿', '同時找夥伴與公開徵伴。', true) + '<form class="searchbox" data-form="search">' + ico('search') + '<input name="q" aria-label="搜尋" value="' + E(q) + '"><button>搜尋</button></form>' + topicbar() + seg([['all', '全部'], ['people', '人物'], ['posts', '徵伴貼文']], f, 'searchTab') + (f !== 'posts' ? sect('人物（' + ps.length + '）') + (ps.map(x => partnerRow(d().people[x.name])).join('') || empty('沒有找到人物')) : '') + (f !== 'people' ? sect('公開徵伴（' + posts.length + '）') + (posts.map(x => linkrow(x.title, x.author + ' · ' + x.cat, 'post', x.id)).join('') || empty('沒有找到徵伴貼文')) : ''), {
      tab: 'home'
    });
  }
  function person({
    id
  }) {
    const p = d().people[id];
    if (!p) return screen('夥伴資料', empty('這張交流卡目前無法查看。'));
    if (p.name === me().name) return mine();
    const rel = ln(id),
      save = priv().peopleSaved.includes(id);
    const primary = !rel || rel.status === 'declined' ? G('發送交流邀請', 'invite', id, 'main wide', 'mail') : rel.status === 'accepted' ? G('開始私訊', 'chat', id, 'main wide', 'chat') : G(rel.to === id ? '已送出，等待回覆' : '回覆 ' + id + ' 的邀請', rel.to === id ? 'sent' : 'request', rel.id, 'quiet wide', 'mail');
    return screen('夥伴的交流卡', lead('校園交流簿', '認識 ' + display(id), '', true) + '<div class="between personhead">' + pd(p) + '</div><p class="mini">' + E(pretty(p)) + '</p><p class="quote push">' + E(p.bio) + '</p>' + sect('能分享') + tags(tagNames(p)) + sect('想學習') + tags(p.wants) + sect('交流需求') + tags(p.needs) + '<dl class="pairs"><dt>合作方式</dt><dd>' + E(p.methods.join('、')) + '</dd><dt>方便時段</dt><dd>' + E(p.times.join('、')) + '</dd></dl>' + primary + sect('夥伴送的徽章', T('送一枚徽章', 'giveSheet', [id], 'rosette')) + (p.badges.length ? badges(p.badges, p.badgeCounts) : empty('還沒有收到徽章')) + T(save ? '取消收藏' : '收藏這位夥伴', 'savePerson', [id], 'save') + '<p class="mini">' + p.connections + ' 位交流夥伴 · ' + p.completed + ' 次已完成交流</p>', {
      right: T('更多', 'safety', [id])
    });
  }
  function mine() {
    const p = me();
    return screen('我的交流簿', lead('我的　／　交流卡', p.nickname || p.name, '', true) + '<div class="between">' + avatar(p, 66) + T('編輯資料', 'editIdentity', [], 'pen') + '</div><p class="mini push">' + E(pretty(p)) + '</p><p class="quote">' + E(p.bio) + '</p>' + tags(tagNames(p)) + sect('我的交流紀錄') + '<div class="note-card"><b>' + p.connections + ' 位交流夥伴　·　' + p.completed + ' 次已完成</b></div>' + linkrow('已完成交流', '參加過的活動、約定與心得', 'records', '', 'book') + row('我的徽章', p.badges.length + ' 種 · ' + Object.values(p.badgeCounts || {}).reduce((a, b) => a + b, 0) + ' 枚正向回饋', 'myBadges', [], 'rosette') + linkrow('收藏', '收藏的人物與徵伴貼文', 'saved', '', 'save') + linkrow('通知', '邀請、社群消息與活動提醒', 'notifications', '', 'bell') + linkrow('訊息與交流連結', '收到的邀請、寄出的邀請與私訊', 'inbox', '', 'mail') + linkrow('我發布的貼文', '管理自己的徵伴與招募狀態', 'myPosts', '', 'pen') + linkrow('我的活動', '查看我建立或報名的活動', 'myEvents', '', 'calendar') + linkrow('我的社群', '查看參與的社群', 'mygroups', '', 'groups') + row('封鎖名單', priv().blocks.length + ' 位', 'blocked', [], 'lock') + T('登出目前帳號', 'logout'), {
      tab: 'me',
      brand: true
    });
  }
  function inbox() {
    const key = s.inTab || 'received',
      i = d().invites,
      n = me().name;
    let data = key === 'received' ? i.filter(v => v.to === n) : key === 'sent' ? i.filter(v => v.from === n) : i.filter(v => v.status === 'accepted').sort((a, b) => last(b) - last(a));
    function last(v) {
      let peer = v.to === n ? v.from : v.to;
      return Math.max(v.at, ...d().messages.filter(m => m.from === peer || m.to === peer).map(m => m.at));
    }
    const content = data.map(v => {
      let peer = v.to === n ? v.from : v.to,
        all = d().messages.filter(m => m.to === peer || m.from === peer),
        un = all.filter(m => m.to === n && !m.read).length,
        tag = v.status === 'accepted' ? '已連結' : v.status === 'declined' ? '已婉拒' : '等待回覆';
      if (key === 'links') return row(display(peer), v.purpose + '　·　' + (un ? un + ' 則未讀 · ' : '') + (all.at(-1)?.text || '開始第一段對話'), 'openChat', [peer], 'chat');
      return linkrow(display(peer) + '　·　' + tag, v.purpose + '　' + fmt(v.at), v.status === 'accepted' ? 'connected' : v.to === n ? 'request' : 'sent', v.id, 'mail');
    }).join('');
    return screen('訊息與邀請', lead('交流信箱', '訊息與邀請', '接受邀請之後，就能私訊和約時間。', true) + seg([['received', '收到的'], ['sent', '寄出的'], ['links', '連結與私訊']], key, 'inTab') + (content || empty('這裡暫時是空的', key === 'links' ? '先接受一封交流邀請。' : '找到想一起學的同學，就能寄出邀請。')), {
      right: T('更新', 'refresh')
    });
  }
  function invite({
    id
  }) {
    return screen('交流邀請', lead('寄給　' + id, '先寫一封邀請', '說說你想一起學什麼，讓對方好回覆。') + form('invite', pick('purpose', '交流目的', C().purpose, '技能交流') + field('text', '我的邀請', '嗨，我想跟你交換技能，這週有空一起學嗎？', 'textarea', {
      req: true,
      max: 300
    }), '送出邀請', 'mail'));
  }
  function invitation({
    id
  }) {
    const v = d().invites.find(a => a.id === id);
    if (!v) return screen('交流邀請', empty('找不到這封邀請。'));
    let self = v.from === me().name,
      peer = self ? v.to : v.from;
    if (v.status === 'accepted') return screen('已建立連結', lead('交流信箱', '已和 ' + peer + ' 建立連結', '你們現在可以交換訊息，也可以一起約個時間。') + B('開始私訊', 'openChat', [peer], 'main wide', 'chat') + G('約個時間', 'meetForm', peer, 'outline wide push', 'calendar'));
    if (v.status === 'declined') return screen('邀請結果', lead('交流信箱', '這封邀請已婉拒', '本次沒有建立連結。') + G('返回收件匣', 'inbox', '', 'outline wide'));
    return screen('交流邀請', empty('正在等候回覆。'));
  }
  function inviteState(r) {
    const v = d().invites.find(a => a.id === r.id);
    if (!v || v.status !== 'pending') return invitation(r);
    const self = v.from === me().name,
      peer = self ? v.to : v.from;
    return screen(self ? '邀請已送出' : '收到交流邀請', (self ? '<img class="dogreturn" src="assets/returndog.png" alt="送出邀請後，校園郵犬揮手回程">' : '') + lead('交流信箱　／　' + v.purpose, self ? '邀請已送出' : peer + ' 想和你交流', self ? '你的信已交給 ' + peer + '，等待回覆。' : '接受之後，你們就能私訊。') + '<div class="note-card"><p class="over">來自 ' + E(v.from) + '</p><p class="quote">' + E(v.text) + '</p></div><div class="stack push">' + (self ? G('回到探索', 'home', '', 'main wide') + (!actualMail() && ['Andrew', 'Kelly', 'Bill', 'Matt'].includes(peer) ? B('示範：切到 ' + peer + ' 收件匣', 'asReceiver', [peer], 'outline wide', 'mail') : '') : B('接受邀請', 'decide', [v.id, 'accepted'], 'main wide', 'check') + B('婉拒', 'decide', [v.id, 'declined'], 'outline wide') + G('看 ' + peer + ' 的交流卡', 'person', peer, 'quiet wide')) + '</div>');
  }
  function chat({
    id
  }) {
    if (ln(id)?.status !== 'accepted') return screen('私訊', empty('要先建立交流連結。'));
    const msgs = d().messages.filter(m => m.to === id || m.from === id);
    return screen(display(id), lead('夥伴私訊', display(id), '', true) + T('約個時間', 'go', ['meetForm', id], 'calendar') + T('查看交流卡', 'go', ['person', id], 'person') + (msgs.map(m => '<div class="msg ' + (m.from === me().name ? 'mine' : '') + '"><small>' + E(display(m.from)) + ' · ' + E(fmt(m.at)) + (m.from === me().name && m.read ? ' · 已讀' : '') + '</small><div class="bubble">' + E(m.text) + '</div></div>').join('') || empty('第一句想說什麼？')) + form('send', field('text', '傳送訊息', '', 'textarea', {
      req: true,
      max: 700,
      ph: '例如：週三下課後，在圖書館見？'
    }), '送出訊息', 'arrow'), {
      right: T('更多', 'safety', [id])
    });
  }
  const pages = {
    login: firstAge,
    signup: () => pubPage('建立校園帳號', lead('校園帳號', '建立校園帳號', actualMail() ? '用學校信箱驗證，再取一個英文暱稱。' : '課堂模式請使用像 alex@demo.example 的示範信箱。') + form('signup', field('name', '英文暱稱', '', 'text', {
      req: true,
      max: 24
    }) + field('email', '學校信箱', '', 'email', {
      req: true
    }) + field('password', '密碼', '', 'password', {
      req: true,
      ph: '至少 8 個字元',
      auto: 'new-password'
    }) + field('repeat', '再次輸入密碼', '', 'password', {
      req: true,
      auto: 'new-password'
    }), '取得驗證碼', 'mail')),
    recover: () => pubPage('忘記密碼', lead('帳號協助', '找回帳號', actualMail() ? '輸入註冊時使用的學校信箱。' : '輸入註冊時使用的 .example 示範信箱。') + form('recover', field('email', '學校信箱', '', 'email', {
      req: true
    }), '寄送重設碼', 'mail')),
    verify: () => pubPage('驗證信箱', lead('新同學　／　校園驗證', '到信箱收個信', actualMail() ? '驗證碼已寄到你填寫的學校信箱。' : '課堂模式的驗證碼在本機示範信箱。') + mailInfo() + form('verify', field('code', '六位數驗證碼', mailCode, 'text', {
      req: true,
      max: 6
    }), '驗證並繼續', 'check')),
    newpass: () => pubPage('設定新密碼', lead('帳號協助', '換一組新密碼', '重設後請用新密碼登入。') + mailInfo() + form('reset', field('code', '重設碼', mailCode, 'text', {
      req: true,
      max: 6
    }) + field('password', '新密碼', '', 'password', {
      req: true,
      ph: '至少 8 個字元'
    }), '儲存新密碼', 'lock')),
    identity: idPage,
    tags: tagsPage,
    pref: prefPage,
    import: imports.page,
    notifications: notes.page,
    home,
    matches: matchbody,
    search: findPage,
    person,
    me: mine,
    inbox,
    invite,
    sent: inviteState,
    request: inviteState,
    connected: inviteState,
    chat,
    saved: () => screen('我的收藏', lead('我的', '收藏的交流卡與徵伴') + sect('人物') + (priv().peopleSaved.filter(n => d().people[n]).map(n => partnerRow(d().people[n])).join('') || empty('還沒有收藏人物')) + sect('貼文') + (d().posts.filter(p => priv().postsSaved.includes(p.id)).map(p => linkrow(p.title, p.author, 'post', p.id)).join('') || empty('還沒有收藏貼文')), {
      tab: 'me'
    })
  };
  const actions = {
    ...notes.actions,
    topic(k) {
      s.topic = k;
      s.sq = '';
      s.searchResult = 'all';
      go('search');
    },
    demoStart: () => u.loginAs('Andrew', true),
    asReceiver: async n => {
      s.inTab = 'received';
      await u.loginAs(n, false, 'inbox');
    },
    editCard() {
      s.profileDraft = JSON.parse(JSON.stringify(me()));
      go('tags');
    },
    editIdentity() {
      s.profileDraft = JSON.parse(JSON.stringify(me()));
      go('identity');
    },
    editTag(j) {
      const p = desk(),
        old = p.tags[j] || ['技能', ''];
      s.tagEdit = j;
      sheet(j < 0 ? '新增分享標籤' : '編輯標籤', form('tagEdit', pick('cat', '分類', C().tagCats, old[0]) + field('name', '名稱', old[1], 'text', {
        req: true,
        max: 36
      }), '儲存標籤') + (j >= 0 ? T('移除標籤', 'deleteTag', [j], 'x') : ''));
    },
    deleteTag(j) {
      desk().tags.splice(j, 1);
      hide();
      render();
    },
    wantToggle(n) {
      let p = desk();
      p.wants = p.wants.includes(n) ? p.wants.filter(x => x !== n) : [...p.wants, n];
      render();
    },
    newWant() {
      sheet('新增想學項目', form('wantAdd', field('name', '想學的課程或技能', '', 'text', {
        req: true,
        max: 36
      }) + pick('cat', '希望對方具備的類別', ['不限', ...C().tagCats], '技能'), '加入想學'));
    },
    wantClass(w) {
      s.editWant = w;
      sheet('設定「' + w + '」的類別', form('wantClass', pick('cat', '媒合時要看對方哪一欄？', ['不限', ...C().tagCats], desk().wantKinds?.[w] || '不限'), '儲存類別'));
    },
    courseSample: imports.actions.courseSample,
    async mailbox() {
      const m = await api('mailbox');
      sheet('本機示範信箱', '<p class="mini push">' + E(m.email) + '</p><p class="sub">這封信的' + (m.kind === 'reset' ? '重設碼' : '驗證碼') + '是：</p><p class="serif push">' + E(m.code) + '</p>', B('帶入驗證碼', 'useCode', [m.code], 'main wide'));
    },
    useCode(code) {
      mailCode = code;
      hide();
      const input = document.querySelector('input[name=code]');
      if (input) input.value = code;
    },
    openFilter() {
      s.draft = {
        ...EMPTY,
        ...s.filters
      };
      filterSheet();
    },
    filterBack() {
      filterSheet();
    },
    moreFilter() {
      filterSheet(true);
    },
    filterField(k) {
      filterSheet(false, k);
    },
    advancedPick(k, v) {
      s.draft[k] = v;
      filterSheet(true);
    },
    filterSet(k, v) {
      s.draft[k] = v;
      filterSheet();
    },
    filterReset() {
      s.draft = {
        ...EMPTY
      };
      filterSheet();
    },
    async popFilter(k) {
      delete s.filters[k];
      await u.load();
      render();
    },
    async clearFilter() {
      s.filters = {};
      await u.load();
      render();
    },
    async applyFilter() {
      s.filters = {
        ...s.draft
      };
      await u.load();
      hide();
      render(true);
    },
    searchTab(v) {
      s.searchResult = v;
      render();
    },
    async savePerson(id) {
      await mut('savePerson', {
        other: id
      });
      render();
    },
    giveSheet(id) {
      const p = d().people[id];
      sheet('送 ' + id + ' 一枚徽章', '<p class="sub">用一個具體的優點，記下這次交流。</p><div class="badge-grid">' + C().badges.map(n => '<button class="stamp"' + (p.myGifts?.includes(n) ? ' disabled' : '') + A('gift', [id, n]) + '>' + ico(badgeKeys[n]) + E(n) + (p.myGifts?.includes(n) ? '<small>你已送過</small>' : '') + '</button>').join('') + '</div>' + form('customGift', field('label', '或寫一個具體優點', '', 'text', {
        req: true,
        max: 16,
        ph: '例如：幽默風趣、做事有效率'
      }), '送出自訂徽章', 'rosette'));
      s.giftTo = id;
    },
    async gift(id, badge) {
      await mut('gift', {
        other: id,
        badge
      });
      hide();
      render();
      say('已送出「' + badge + '」');
    },
    myBadges() {
      sheet('我的徽章', '<p class="sub">點一枚徽章可選擇從自己的交流卡移除。</p><div class="badge-grid">' + me().badges.map(n => '<button class="stamp"' + A('removeBadge', [n]) + '>' + ico(badgeKeys[n] || 'seal-cheer') + E(n) + ' × ' + (me().badgeCounts?.[n] || 1) + '</button>').join('') + '</div>');
    },
    async removeBadge(badge) {
      if (!(await confirm('移除「' + badge + '」？', '這枚徽章會從你的交流卡移除。', '移除'))) return;
      await mut('removeBadge', {
        badge
      });
      render();
    },
    safety(id) {
      sheet('與 ' + id + ' 的交流', '<div class="stack push">' + (ln(id)?.status === 'accepted' ? B('解除交流連結', 'unlink', [id], 'outline wide', 'link') : '') + B('封鎖 ' + id, 'block', [id], 'outline wide', 'lock') + B('檢舉問題', 'reportOpen', [id], 'outline wide', 'flag') + '</div>');
    },
    async unlink(id) {
      if (!(await confirm('解除和 ' + id + ' 的連結？', '解除後不能再查看或傳送這段私訊。', '解除連結'))) return;
      await mut('unlink', {
        other: id
      });
      go('inbox');
    },
    async block(id) {
      if (!(await confirm('封鎖 ' + id + '？', '會解除連結並隱藏這位同學，之後可到「我的」解除封鎖。', '封鎖'))) return;
      await mut('block', {
        other: id
      });
      go('home');
    },
    reportOpen(id) {
      s.reporting = id;
      sheet('檢舉問題', form('report', field('reason', '原因', '', 'textarea', {
        req: true,
        max: 300
      }), '送出檢舉', 'flag'));
    },
    blocked() {
      sheet('封鎖名單', priv().blocks.map(n => row(n, '點選解除封鎖', 'unblock', [n], 'lock')).join('') || empty('沒有封鎖的同學'));
    },
    async unblock(id) {
      await mut('unblock', {
        other: id
      });
      actions.blocked();
    },
    inTab(v) {
      s.inTab = v;
      render();
    },
    async decide(id, status) {
      if (status === 'declined' && !(await confirm('婉拒這封邀請？', '這次不會建立交流連結。', '婉拒'))) return;
      await mut('decision', {
        id,
        status
      });
      go('request', id, true);
    },
    async openChat(n) {
      await mut('readChat', {
        other: n
      });
      go('chat', n);
    }
  };
  document.addEventListener('input', ev => {
    if (ev.target.name === 'filterQ' && s.modal === 'filterMore') {
      s.draft.q = ev.target.value.trim();
      let n = list(s.draft).length;
      document.querySelector('[data-counter]').textContent = '顯示 ' + n + ' 位夥伴';
      document.querySelector('.fnum').textContent = '目前符合 ' + n + ' 位';
    }
  });
  const forms = {
    ...imports.forms,
    async login(b) {
      const v = await api('auth/login', b);
      mailCode = '';
      if (v.verified === false) {
        go('verify');
        return;
      }
      await afterAuth();
    },
    async signup(b) {
      if (b.password !== b.repeat) throw Error('兩次密碼不同。');
      await api('auth/signup', b);
      mailCode = '';
      go('verify');
    },
    async recover(b) {
      await api('auth/recover', b);
      mailCode = '';
      go('newpass');
    },
    async verify(b) {
      await api('auth/verify', b);
      mailCode = '';
      await afterAuth();
    },
    async reset(b) {
      await api('auth/reset', b);
      mailCode = '';
      go('login', '', true);
      say('密碼已更新');
    },
    async identity(b) {
      const p = desk();
      Object.assign(p, {
        nickname: b.nickname || p.nickname || p.name,
        school: b.school,
        dept: b.dept,
        year: b.year,
        bio: b.bio
      });
      const im = await imgData(b.photo);
      if (im) p.avatar = im;
      go('tags');
    },
    tagEdit(b) {
      const p = desk(),
        nt = [b.cat, b.name.trim()];
      if (!nt[1]) throw Error('請輸入標籤名稱。');
      if (s.tagEdit < 0) p.tags.push(nt);else p.tags[s.tagEdit] = nt;
      hide();
      render();
    },
    wantAdd(b) {
      const p = desk(),
        w = b.name.trim();
      p.wants = unique([...p.wants, w]);
      (p.wantKinds ??= {})[w] = b.cat || '不限';
      hide();
      render();
    },
    wantClass(b) {
      (desk().wantKinds ??= {})[s.editWant] = b.cat;
      hide();
      render();
    },
    async pref(b, f) {
      const p = desk();
      p.needs = unique([...V(f, 'need'), ...words(b.custom)]);
      p.methods = V(f, 'method');
      p.times = V(f, 'time');
      if (!p.tags.length || !p.wants.length) throw Error('請返回交流卡，各填一項能分享及想學的內容。');
      await mut('profile', p);
      s.profileDraft = null;
      const target = s.afterAuth;
      s.afterAuth = null;
      if (target) go(target.name, target.id, true);else go('matches', '', true);
    },
    search(b) {
      if (s.route.name === 'home') s.topic = '全部';
      s.sq = b.q || '';
      s.searchResult = 'all';
      go('search');
    },
    async invite(b) {
      const x = await mut('invite', {
        ...b,
        other: s.route.id
      });
      go('sent', x.id, true);
    },
    async send(b) {
      await mut('send', {
        ...b,
        other: s.route.id
      });
      render();
      document.querySelector('#scroller')?.scrollTo({
        top: 999999
      });
    },
    async customGift(b) {
      await actions.gift(s.giftTo, b.label);
    },
    async report(b) {
      await mut('report', {
        ...b,
        other: s.reporting
      });
      hide();
      say('已在本機登記檢舉');
    }
  };
  return {
    pages,
    actions,
    forms
  };
}
