import { A, B, E, T, ico, row, linkrow, go as G, lead, sect, note, empty, tags, field, pick, checks, form, seg, chip, screen, fmt, words, unique, imgData } from './ui.js';
export function communityModule(u) {
  const {
      s,
      go,
      render,
      mut,
      sheet,
      hide,
      say,
      confirm
    } = u,
    d = () => s.data,
    me = () => d().me.name,
    c = () => d().constants,
    group = id => d().groups.find(v => v.id === id),
    post = id => d().posts.find(v => v.id === id);
  const lost = () => screen('找不到這筆資料', empty('這筆資料已移除或你尚未取得權限。'));
  const find = (key, val, placeholder) => '<form class="searchbox" data-form="' + key + '">' + ico('search') + '<input aria-label="' + E(placeholder) + '" name="q" type="search" value="' + E(val) + '" placeholder="' + E(placeholder) + '"><button>搜尋</button></form>';
  const display = n => d().people[n]?.nickname || n;
  const norm = v => String(v || '').normalize('NFKC').trim().toLowerCase(),
    sealIcons = {
      '解說清楚': 'seal-explain',
      '很有幫助': 'seal-share',
      '想跟著試試': 'seal-cheer'
    };
  const statues = ['徵求中', '已額滿', '已結束'];
  const pr = p => linkrow(p.title, p.status + '　·　' + p.cat + '　·　' + display(p.author) + '　·　' + p.comments.length + ' 則留言 · ' + (p.sealTotal || 0) + ' 枚徽章', 'post', p.id, 'forum'),
    gr = g => linkrow(g.name, (g.priv ? '需審核' : '公開') + '　·　' + g.cat + '　·　' + g.count + '/' + g.max + ' 位', 'group', g.id, g.icon || 'groups');
  function forum() {
    const q = (s.forumQ || '').toLowerCase(),
      arr = d().posts.filter(p => (!s.fcat || p.cat === s.fcat) && (!s.fstatus || s.fstatus === p.status) && (!s.ftag || p.tags.some(t => norm(t) === norm(s.ftag))) && (!q || [p.title, p.body, p.author, p.need, ...p.tags].join(' ').toLowerCase().includes(q)));
    return screen('論壇', lead('校園佈告欄', '最近誰在找伴？', '把要一起做的事寫下來，讓同學找到你。', true) + find('forumQ', s.forumQ, '搜尋貼文、課名或標籤') + '<div class="between">' + T(s.fcat || s.fstatus || s.ftag ? '篩選 · ' + [s.fcat, s.fstatus, s.ftag].filter(Boolean).join('／') : '全部貼文', 'fFilter', [], 'filter') + G('寫徵伴', 'postNew', '', 'quiet smol', 'pen') + '</div>' + sect(arr.length + ' 則貼文') + (arr.map(pr).join('') || empty('沒有符合的貼文', '換個關鍵字，或清除分類條件。')), {
      brand: true,
      tab: 'forum'
    });
  }
  function comments(p) {
    let out = '',
      seen = new Set();
    const children = id => p.comments.filter(v => (v.parent || null) === id);
    function show(v, depth) {
      if (seen.has(v.id)) return;
      seen.add(v.id);
      out += '<div class="msg' + (depth ? ' thread' : '') + '"><p class="mini">' + E(display(v.author)) + '　' + E(fmt(v.at)) + '</p><p class="quote">' + E(v.text) + '</p>' + T('回覆 ' + v.author, 'replyTo', [p.id, v.id], 'chat') + '</div>';
      for (const z of children(v.id)) show(z, depth + 1);
    }
    for (const v of children(null)) show(v, 0);
    for (const v of p.comments) if (!seen.has(v.id)) show(v, 0);
    return out || empty('還沒有留言', '可以先留個問題或打聲招呼。');
  }
  function sealPanel(p) {
    const mine = p.author === me(),
      all = c().postSeals || [];
    return sect('貼文徽章 · ' + (p.sealTotal || 0)) + '<p class="mini">' + (mine ? '點有數量的徽章可以整理這篇貼文收到的回饋。' : '選一枚送給這篇貼文；再點一次可以收回。') + '</p><div class="post-seals">' + all.map(n => '<button type="button" class="stamp" aria-pressed="' + (p.mySeal === n) + '"' + (mine && !p.sealCounts?.[n] ? ' disabled' : '') + A('postSeal', [p.id, n, mine]) + '>' + ico(sealIcons[n]) + '<span>' + E(n) + '</span><small>' + Number(p.sealCounts?.[n] || 0) + ' 枚</small></button>').join('') + '</div>';
  }
  function connectPost(p) {
    if (p.author === me()) return '';
    const inv = d().invites.find(i => i.from === p.author || i.to === p.author);
    return !inv || inv.status === 'declined' ? G('邀請 ' + p.author + ' 交流', 'invite', p.author, 'outline smol', 'mail') : inv.status === 'accepted' ? G('私訊 ' + p.author, 'chat', p.author, 'outline smol', 'chat') : G('查看交流邀請', 'request', inv.id, 'outline smol', 'mail');
  }
  function postPage({
    id
  }) {
    const p = post(id);
    if (!p) return lost();
    const saved = d().private.postsSaved.includes(id),
      reply = p.comments.find(v => s.reply?.post === id && v.id === s.reply.id);
    return screen('徵伴貼文', lead(p.cat + '　/　' + p.status, p.title, display(p.author) + '　·　' + fmt(p.created), true) + '<div class="chips">' + p.tags.map(t => B('# ' + t, 'forumTag', [t], 'quiet smol')).join('') + '</div><p class="quote">' + E(p.body) + '</p>' + (p.image ? '<img class="photo" src="' + E(p.image) + '" alt="作者在貼文附上的圖片">' : '') + '<dl class="pairs"><dt>想找到</dt><dd>' + E(p.need) + ' · ' + p.count + ' 位</dd><dt>交流方式</dt><dd>' + E(p.mode) + '</dd><dt>時間</dt><dd>' + E(p.when || '可再討論') + '</dd></dl><div class="inline wrap">' + B(saved ? '已收藏' : '收藏貼文', 'saveForum', [id], 'outline smol', 'save') + (p.author === me() ? B('變更招募狀態', 'postStatus', [id], 'outline smol', 'pen') : G('看 ' + p.author + ' 的交流卡', 'person', p.author, 'outline smol', 'person')) + connectPost(p) + '</div>' + sealPanel(p) + sect('留言　' + p.comments.length) + comments(p) + (reply ? note('正在回覆 ' + reply.author + ' 的留言', 'chat') + T('改為一般留言', 'replyClear') : '') + form('comment', field('text', reply ? '給 ' + reply.author + ' 的回覆' : '我的留言', '', 'textarea', {
      req: true,
      max: 600
    }), '送出留言', 'arrow'));
  }
  function postNew() {
    return screen('公開徵伴', lead('校園佈告欄', '寫一張徵伴單', '讓對方知道你想學什麼、需要幾位夥伴。', true) + form('postNew', field('title', '標題', '', 'text', {
      req: true,
      max: 80
    }) + pick('cat', '貼文分類', c().postCats) + field('body', '說明', '', 'textarea', {
      req: true,
      max: 1600
    }) + field('tags', '關聯標籤', '', 'text', {
      ph: '如：Python、資料整理'
    }) + field('need', '這次需要什麼？', '', 'text', {
      req: true,
      max: 100
    }) + field('count', '需要人數', 1, 'number', {
      req: true,
      min: 1,
      limit: 99
    }) + pick('mode', '交流方式', ['線上', '實體', '皆可'], '皆可') + field('when', '方便的時間', '', 'text', {
      max: 70
    }) + field('image', '附上一張圖片（選填）', '', 'file', {
      help: 'PNG、JPEG 或 WebP，1 MB 內。'
    }), '刊登徵伴', 'pen'));
  }
  function groups({
    name
  }) {
    const mine = name === 'mygroups' || s.gtab === 'mine',
      q = (s.groupQ || '').toLowerCase();
    const a = d().groups.filter(g => (!mine || g.member) && (!s.gcat || g.cat === s.gcat) && (!q || [g.name, g.desc, ...g.related].join(' ').toLowerCase().includes(q)));
    return screen(mine ? '我的社群' : '社群', lead('校園社群', '一起做一件事', '找到固定見面的同學，也能自己發起一個社群。', true) + seg([['all', '探索社群'], ['mine', '我的社群']], mine ? 'mine' : 'all', 'gTab') + find('groupQ', s.groupQ, '搜尋社群或標籤') + '<div class="between">' + T(s.gcat || '所有分類', 'gFilter', [], 'filter') + G('建立社群', 'groupNew', '', 'quiet smol', 'plus') + '</div>' + sect(a.length + ' 個社群') + (a.map(gr).join('') || empty('沒有符合的社群', '試著調整分類，或建立自己的社群。')), {
      brand: name !== 'mygroups',
      tab: name === 'mygroups' ? 'me' : 'groups'
    });
  }
  const tabs = [['overview', '介紹'], ['discuss', '討論'], ['notices', '公告'], ['tasks', '目標'], ['events', '活動'], ['members', '成員']];
  function groupPage({
    id
  }) {
    const g = group(id);
    if (!g) return lost();
    if (s.lastGroup !== id) {
      s.lastGroup = id;
      s.gsection = 'overview';
    }
    const key = g.member ? s.gsection || 'overview' : 'overview';
    let body = '';
    if (key === 'overview') {
      body = '<p class="quote">' + E(g.desc) + '</p>' + tags(g.related) + (g.goal ? sect('共同目標') + note(g.goal, 'flag') : '');
      if (g.member) {
        body += sect('近期公告') + (g.notices.find(n => n.pinned) ? note(g.notices.find(n => n.pinned).text, 'pin') : empty('暫無置頂公告')) + linkrow('社群活動與行事曆', '查看社群接下來的安排', 'eventsFull', id, 'calendar');
        if (g.admin) body += G('編輯社群', 'groupEdit', id, 'outline wide push', 'pen');
        body += g.owner === me() ? T('解散社群', 'groupDelete', [id]) : T('退出社群', 'groupLeave', [id]);
      } else body += '<div class="push">' + (g.requested ? note('已送出申請，等管理員回覆。', 'mail') : g.count >= g.max ? note('這個社群目前已滿。', 'groups') : B(g.priv ? '申請加入' : '加入社群', 'joinGroup', [id], 'main wide', 'groups')) + '</div>';
    }
    if (key === 'discuss') body = g.discussion.map(x => '<div class="msg"><p class="mini">' + E(display(x.author)) + '　' + E(fmt(x.at)) + '</p><p class="bubble">' + E(x.text) + '</p>' + (x.file ? '<a class="material-link" download="' + E(x.file.name) + '" href="data:' + E(x.file.type) + ';base64,' + E(x.file.base64) + '">' + ico('book') + ' ' + E(x.file.name) + '</a>' : '') + '</div>').join('') || empty('這裡還沒有討論', '把第一個問題留在這裡。');
    if (key === 'discuss') body += form('discuss', field('text', '群內訊息', '', 'textarea', {
      max: 700
    }) + field('material', '分享學習資料（選填）', '', 'file', {
      accept: 'application/pdf,text/plain,image/png,image/jpeg,image/webp',
      help: 'PDF、文字或圖片，最多 1 MB；僅社群成員可下載。'
    }), '傳送到社群', 'arrow');
    if (key === 'notices') {
      body = [...g.notices].sort((a, b) => Number(b.pinned) - Number(a.pinned)).map(n => '<article class="note-card"><p class="over">' + (n.pinned ? '置頂 · ' : '') + E(n.author) + '</p><p class="quote">' + E(n.text) + '</p>' + (g.admin ? '<div class="inline">' + T(n.pinned ? '解除置頂' : '置頂', 'noticeAct', [id, n.id, 'pinNotice'], 'pin') + T('刪除', 'noticeAct', [id, n.id, 'delNotice'], 'x') + '</div>' : '') + '</article>').join('') || empty('尚無公告');
      if (g.admin) body += form('notice', field('text', '新增公告', '', 'textarea', {
        req: true,
        max: 700
      }) + checks('pinned', '顯示方式', ['置頂公告']), '發布公告', 'flag');
    }
    if (key === 'tasks') {
      body = sect('共同目標') + note(g.goal || '還沒設定目標。', 'flag') + sect('待辦　' + g.tasks.filter(t => t.done).length + ' / ' + g.tasks.length) + (g.tasks.map(t => '<button class="row" aria-pressed="' + t.done + '"' + A('tick', [id, t.id]) + '>' + ico(t.done ? 'check' : 'book') + '<span class="copy">' + E(t.text) + '</span><small>' + (t.done ? '已完成' : '待完成') + '</small></button>').join('') || empty('目前沒有待辦'));
      if (g.admin) body += B('編輯目標與待辦', 'goalEdit', [id], 'outline wide push', 'pen');
    }
    if (key === 'events') {
      const a = d().events.filter(e => e.group === id).sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start));
      body = G('社群行事曆', 'eventsFull', id, 'outline wide', 'calendar') + a.map(e => linkrow(e.name, (e.cancelled ? '已取消　·　' : '') + e.date + '　' + e.start, 'event', e.id, 'calendar')).join('') + G('建立社群活動', 'eventForm', id, 'main wide push', 'plus');
    }
    if (key === 'members') {
      body = sect('成員　' + g.count + ' / ' + g.max) + g.members.map(n => row(display(n), g.owner === n ? '建立者' : g.admins.includes(n) ? '管理員' : '成員', 'memberMenu', [id, n], 'person')).join('');
      if (g.admin) {
        body += sect('待審申請') + (g.requests.map(n => '<div class="between"><strong>' + E(n) + '</strong><div>' + T('核准', 'groupDecision', [id, n, true], 'check') + T('婉拒', 'groupDecision', [id, n, false], 'x') + '</div></div>').join('') || empty('目前沒有待審申請')) + B('管理邀請連結', 'groupLink', [id], 'outline wide push', 'link');
      }
    }
    return screen('社群交流', lead(g.cat + '　／　' + (g.priv ? '需審核' : '公開'), g.name, g.owner + ' 建立　·　' + g.count + '/' + g.max + ' 位成員', true) + (g.avatar ? '<img class="photo" alt="社群圖片" src="' + E(g.avatar) + '">' : '') + (g.member ? seg(tabs, key, 'groupSection') : '') + body, {
      tab: 'groups'
    });
  }
  function groupForm({
    name,
    id
  }) {
    const g = name === 'groupEdit' ? group(id) : null;
    if (name === 'groupEdit' && !g?.admin) return lost();
    return screen(g ? '編輯社群' : '建立社群', lead('社群資料', g ? '調整社群資料' : '開一個新的社群', '把這次想一起做的事說清楚。', true) + form('groupForm', field('name', '社群名稱', g?.name, 'text', {
      req: true,
      max: 50
    }) + field('desc', '簡介', g?.desc, 'textarea', {
      req: true,
      max: 450
    }) + field('goal', '共同目標', g?.goal, 'text', {
      max: 150
    }) + pick('cat', '社群分類', c().categories, g?.cat) + field('related', '關聯標籤', (g?.related || []).join('、')) + field('max', '成員上限', g?.max || 4, 'number', {
      req: true,
      min: g?.count || 1,
      limit: 100
    }) + pick('priv', '加入方式', [['open', '公開，直接加入'], ['private', '私人，需審核']], g?.priv ? 'private' : 'open') + field('avatarFile', '社群圖片（選填）', '', 'file'), g ? '儲存修改' : '建立社群', 'check'));
  }
  const linkUrl = token => location.origin + location.pathname + '#/joinLink/' + encodeURIComponent(token);
  function groupLink(id) {
    const g = group(id);
    if (!g?.admin) return;
    sheet('邀請同學加入', note('持有有效連結的同學可直接加入，仍受人數上限限制。', 'link') + (g.invite ? field('link', '可複製的邀請網址', linkUrl(g.invite)) + B('複製連結', 'copyJoin', [id], 'main wide', 'link') : '') + B(g.invite ? '作廢舊連結並重新產生' : '產生邀請連結', 'genJoin', [id], 'outline wide push', 'link'));
  }
  const actions = {
    forumTag(t) {
      s.ftag = t;
      s.fcat = '';
      s.fstatus = '';
      s.forumQ = '';
      go('forum');
    },
    async postSeal(id, badge, clear) {
      if (clear && !(await confirm('移除「' + badge + '」？', '只移除這篇貼文收到的這種徽章。', '移除'))) return;
      await mut('postBadge', {
        id,
        badge,
        clear
      });
      render();
    },
    fFilter() {
      sheet('篩選貼文', form('fFilter', pick('cat', '分類', [['', '全部分類'], ...c().postCats], s.fcat) + pick('status', '招募狀態', [['', '全部狀態'], ...statues], s.fstatus) + pick('tag', '只看這個標籤', [['', '全部標籤'], ...unique(d().posts.flatMap(p => p.tags)).sort((a, b) => a.localeCompare(b, 'zh-Hant'))], s.ftag || ''), '套用', 'filter'));
    },
    async saveForum(id) {
      await mut('savePost', {
        id
      });
      render();
    },
    postStatus(id) {
      const p = post(id);
      sheet('變更招募狀態', form('postStatus', pick('status', '目前狀態', statues, p.status), '儲存狀態'));
    },
    replyTo(id, item) {
      s.reply = {
        post: id,
        id: item
      };
      render();
      document.querySelector('[data-form="comment"] textarea')?.focus();
    },
    replyClear() {
      s.reply = null;
      render();
    },
    gTab(k) {
      s.gtab = k;
      go(k === 'mine' ? 'mygroups' : 'groups');
    },
    gFilter() {
      sheet('社群分類', form('gFilter', pick('cat', '分類', [['', '所有分類'], ...c().categories], s.gcat), '套用', 'filter'));
    },
    groupSection(k) {
      s.gsection = k;
      render();
    },
    async joinGroup(id) {
      await mut('join', {
        id
      });
      render();
      say(group(id).member ? '已加入社群' : '申請已送出');
    },
    async groupDecision(id, n, approve) {
      await mut('groupDecision', {
        id,
        other: n,
        approve
      });
      render();
      say(approve ? '已核准申請' : '已婉拒申請');
    },
    async groupLeave(id) {
      if (await confirm('退出社群？', '群內討論、以後的活動報名將無法保留。', '退出')) {
        await mut('groupLeave', {
          id
        });
        go('groups');
      }
    },
    async groupDelete(id) {
      if (await confirm('解散這個社群？', '成員、討論與所屬活動會一併移除。', '解散社群')) {
        await mut('groupDelete', {
          id
        });
        go('groups');
      }
    },
    async noticeAct(id, item, type) {
      if (type === 'delNotice' && !(await confirm('刪除公告？', '刪除後無法復原。', '刪除'))) return;
      await mut(type, {
        id,
        item
      });
      render();
    },
    async tick(id, item) {
      await mut('tick', {
        id,
        item
      });
      render();
    },
    goalEdit(id) {
      const g = group(id);
      sheet('編輯共同目標', form('goal', field('goal', '共同目標', g.goal, 'text', {
        req: true,
        max: 220
      }) + field('items', '一行一個待辦', g.tasks.map(t => t.text).join('\n'), 'textarea', {
        max: 1400
      }), '儲存目標'));
    },
    memberMenu(id, n) {
      const g = group(id),
        owner = g.owner === me(),
        other = n !== me();
      sheet(n + ' 的成員資料', '<div class="stack">' + G(n === me() ? '我的交流簿' : '查看交流卡', n === me() ? 'me' : 'person', n, 'outline wide', 'person') + (owner && other ? B(g.admins.includes(n) ? '取消管理員' : '設為管理員', 'adminOp', [id, n, 'groupRole', !g.admins.includes(n)], 'outline wide', 'flag') + B('轉移建立者給 ' + n, 'adminOp', [id, n, 'groupTransfer'], 'outline wide', 'swap') : '') + (g.admin && other && n !== g.owner && (owner || !g.admins.includes(n)) ? B('移出社群', 'adminOp', [id, n, 'groupKick'], 'danger wide') : '') + '</div>');
    },
    async adminOp(id, n, type, v) {
      if (!(await confirm('確認變更 ' + n + ' 的成員權限？', '此變更會立即套用至這個社群。', '確認變更'))) return;
      await mut(type, {
        id,
        other: n,
        admin: v
      });
      render();
    },
    groupLink,
    async genJoin(id) {
      if (group(id).invite && !(await confirm('更換邀請連結？', '舊連結將無法用來加入。', '更換連結'))) return;
      await mut('groupInvite', {
        id
      });
      groupLink(id);
    },
    async copyJoin(id) {
      const value = linkUrl(group(id).invite);
      try {
        await navigator.clipboard.writeText(value);
        say('已複製邀請連結');
      } catch {
        const input = document.querySelector('[name="link"]');
        input?.focus();
        input?.select();
        say('網址已選取，請複製。');
      }
    },
    async joinToken(token) {
      const v = await mut('joinLink', {
        token
      });
      go('group', v.id);
      say('已開啟社群');
    }
  };
  const forms = {
    forumQ(b) {
      s.forumQ = b.q.trim();
      render();
    },
    fFilter(b) {
      s.fcat = b.cat;
      s.fstatus = b.status;
      s.ftag = b.tag || '';
      hide();
      render();
    },
    async postNew(b, f) {
      const v = await mut('postNew', {
        ...b,
        tags: words(b.tags),
        image: await imgData(f.elements.image.files[0])
      });
      go('post', v.id);
    },
    async postStatus(b) {
      await mut('postStatus', {
        id: s.route.id,
        status: b.status
      });
      hide();
      render();
    },
    async comment(b) {
      const id = s.route.id;
      await mut('comment', {
        id,
        text: b.text,
        parent: s.reply?.post === id ? s.reply.id : null
      });
      s.reply = null;
      render();
    },
    groupQ(b) {
      s.groupQ = b.q.trim();
      render();
    },
    gFilter(b) {
      s.gcat = b.cat;
      hide();
      render();
    },
    async groupForm(b, f) {
      const id = s.route.name === 'groupEdit' ? s.route.id : null,
        pic = await imgData(f.elements.avatarFile.files[0]);
      const v = await mut(id ? 'groupEdit' : 'groupNew', {
        id,
        ...b,
        priv: b.priv === 'private',
        related: words(b.related),
        ...(pic ? {
          avatar: pic
        } : {})
      });
      s.lastGroup = '';
      go('group', v.id);
    },
    async discuss(b) {
      const f = b.material;
      let file = null;
      if (f?.size) {
        if (f.size > 1048576) throw Error('檔案上限為 1 MB。');
        const bytes = new Uint8Array(await f.arrayBuffer());
        let bin = '';
        for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
        file = {
          name: f.name,
          type: f.type,
          base64: btoa(bin)
        };
      }
      await mut('discussion', {
        id: s.route.id,
        text: b.text,
        file
      });
      render();
    },
    async notice(b) {
      await mut('notice', {
        id: s.route.id,
        text: b.text,
        pinned: !!b.pinned
      });
      render();
    },
    async goal(b) {
      await mut('goal', {
        id: s.route.id,
        goal: b.goal,
        items: b.items.split(/\r?\n/).map(x => x.trim()).filter(Boolean)
      });
      hide();
      render();
    }
  };
  return {
    pages: {
      forum,
      myPosts: () => screen('我發布的貼文', lead('我的交流簿', '我發布的貼文', '從這裡更新招募狀態。', true) + (d().posts.filter(p => p.author === me()).map(pr).join('') || empty('還沒有發布貼文')) + G('寫一張徵伴單', 'postNew', '', 'main wide push', 'pen'), {
        tab: 'me'
      }),
      post: postPage,
      postNew,
      groups,
      mygroups: groups,
      group: groupPage,
      groupNew: groupForm,
      groupEdit: groupForm,
      joinLink: ({
        id
      }) => screen('社群邀請', lead('社群邀請', '一起加入社群', '按下按鈕後，會確認邀請是否有效及是否有名額。') + B('接受邀請並加入', 'joinToken', [id], 'main wide', 'groups'))
    },
    actions,
    forms
  };
}
