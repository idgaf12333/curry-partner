import { A, B, E, T, ico, row, linkrow, go as G, lead, sect, note, empty, tags, field, pick, form, seg, chip, screen, words, dayAdd } from './ui.js';
const by = (a, b) => (a.date + a.start).localeCompare(b.date + b.start),
  DT = () => new Date(Date.now() + 28800000).toISOString().slice(0, 16),
  gone = x => x.date + 'T' + x.end <= DT();
const W = '日一二三四五六',
  readDay = x => x + '（' + W[new Date(x + 'T12:00:00Z').getUTCDay()] + '）';
export function calendarModule(u) {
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
    c = () => d().constants,
    me = () => d().me.name,
    today = () => c().today;
  const ev = id => d().events.find(z => z.id === id),
    mt = id => d().meetings.find(z => z.id === id),
    personal = id => d().calendar.find(z => z.id === id && z.type === '個人'),
    group = id => d().groups.find(z => z.id === id),
    lost = () => screen('找不到這筆行程', empty('找不到或目前無法查看。'));
  const jump = x => x.type === '個人' ? 'personal' : x.type === '交流' ? 'meeting' : 'event',
    ic = x => x.type === '個人' ? 'book' : x.type === '交流' ? 'chat' : 'groups',
    item = x => linkrow(x.name, x.date + '　' + x.start + '–' + x.end + '　·　' + (x.type === '社群' && x.status ? '社群 · ' + (x.status === '參加' ? '已報名' : x.status) : x.type || x.kind || '社群'), jump(x), x.id, ic(x));
  function calGrid(a) {
    const day = s.day || today(),
      period = s.period || day.slice(0, 7),
      begin = period + '-01',
      num = new Date(Date.parse(begin + 'T12:00:00Z')).getUTCDay(),
      [y, m] = period.split('-').map(Number),
      days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    let html = '<div class="between"><strong>' + y + ' 年 ' + m + ' 月</strong><div>' + B('上月', 'month', [-1], 'quiet smol', 'back') + B('下月', 'month', [1], 'quiet smol', 'next') + '</div></div><div class="daygrid">';
    for (const w of W) html += '<span>' + w + '</span>';
    html += '<span></span>'.repeat(num);
    for (let n = 1; n <= days; n++) {
      const ds = period + '-' + String(n).padStart(2, '0'),
        has = a.some(x => x.date === ds);
      html += '<button type="button" class="datebtn' + (ds === day ? ' sel' : '') + (has ? ' has' : '') + (ds === today() ? ' today' : '') + '" aria-label="' + E(readDay(ds) + (has ? '，有行程' : '')) + '" aria-pressed="' + (ds === day) + '"' + A('calDay', [ds]) + '>' + n + '</button>';
    }
    return html + '</div>';
  }
  const pairs = entries => '<dl class="pairs">' + entries.filter(v => v[1] !== undefined && v[1] !== null && v[1] !== '').map(([k, v]) => '<dt>' + E(k) + '</dt><dd>' + E(v) + '</dd>').join('') + '</dl>';
  function cal({
    name,
    id
  }) {
    const g = name === 'eventsFull' ? group(id) : null;
    if (name === 'eventsFull' && !g) return lost();
    const day = s.day || today(),
      cut = s.timeFilter || '全部',
      search = (s.calSearch || '').toLowerCase(),
      kind = s.calKind || '全部',
      a = (g ? d().events.filter(e => e.group === id && !e.cancelled).map(e => ({
        ...e,
        type: '社群'
      })) : d().calendar).filter(e => (g || kind === '全部' || e.type === kind || kind === '已報名' && e.type === '社群' && e.committed || kind === '社群未報名' && e.type === '社群' && !e.committed) && (!search || [e.name, e.place, ...(e.tags || [])].join(' ').toLowerCase().includes(search))).sort(by),
      items = a.filter(e => e.date === day),
      up = a.filter(e => cut === '全部' || (cut === '已結束' ? gone(e) : !gone(e)));
    return screen(g ? '社群行事曆' : '我的行程', lead(g ? g.name + '　/　社群行事曆' : '我的行程', g ? '社群一起做的事' : '把約好的時間留起來', g ? '顯示社群內已排定的活動。' : '已加入社群的活動也在這裡。「已報名」才會占用你的時間。', true) + calGrid(a) + '<div class="between">' + T('回到今天', 'calToday', [], 'calendar') + T(search || kind !== '全部' ? '已套用條件' : '篩選行程', 'calFilter', [!!g], 'filter') + '</div>' + sect(readDay(day).slice(5), g ? g.member ? G('新增活動', 'eventForm', id, 'quiet smol', 'plus') : '' : G('新增', 'personalForm', '', 'quiet smol', 'plus')) + (items.map(item).join('') || empty('這天沒有安排')) + sect('行程清單') + seg([['全部', '全部'], ['接下來', '接下來'], ['已結束', '已結束']], cut, 'whenList') + (up.map(item).join('') || empty('沒有符合的行程')) + (g ? '' : linkrow('交流紀錄', '完成活動後，記下自己的心得', 'records', '', 'book')), {
      brand: !g,
      tab: g ? 'groups' : 'calendar'
    });
  }
  function event({
    id
  }) {
    const e = ev(id);
    if (!e) return lost();
    const g = group(e.group),
      chosen = e.rsvp[me()],
      a = Object.entries(e.rsvp),
      yes = a.filter(x => x[1] === '參加').length,
      late = e.deadline < DT();
    let buttons = '';
    if (e.cancelled) buttons = note('活動已取消，不會顯示在已報名者的行事曆。', 'calendar');else if (gone(e)) {
      buttons = chosen === '參加' ? G('留下或查看交流紀錄', 'record', id, 'main wide', 'book') : note('活動已結束。', 'clock');
    } else if (g.member) {
      buttons = sect('我的回覆') + '<div class="chips">' + ['參加', '不確定', '不參加'].map(v => v === '參加' && v !== chosen && (late || yes >= e.max) ? '<button class="chip" disabled>' + E(late ? '已截止' : '已額滿') + '</button>' : chip(v, 'rsvp', [id, v], v === chosen, v === chosen ? 'check' : '')).join('') + '</div>' + (chosen === '參加' ? note('已加到你的個人行事曆。', 'calendar') : '');
    } else buttons = G('先去加入社群', 'group', e.group, 'main wide', 'groups');
    return screen('活動內容', lead((g?.name || '社群活動') + '　/　' + (e.cancelled ? '已取消' : gone(e) ? '已結束' : late ? '已截止' : yes >= e.max ? '已額滿' : '報名中'), e.name, e.owner + ' 主辦', true) + '<p class="quote">' + E(e.body) + '</p>' + tags(e.tags) + pairs([['日期', readDay(e.date)], ['時間', e.start + ' – ' + e.end], ['地點', e.place], ['活動類型', e.kind], ['報名人數', yes + ' / ' + e.max + ' 位'], ['剩餘名額', e.max - yes + ' 位'], ['報名截止', e.deadline.replace('T', ' ')]]) + buttons + sect('參加成員') + (a.some(x => x[1] === '參加') ? tags(a.filter(x => x[1] === '參加').map(v => v[0])) : empty('目前還沒有人報名')) + (e.canManage && !e.cancelled && !gone(e) ? '<div class="stack push">' + G('編輯活動', 'eventEdit', id, 'outline wide', 'pen') + B('取消活動', 'cancelEvent', [id], 'danger wide') + '</div>' : ''));
  }
  function scheduleFields(x, defdate, defStart = '16:00', defEnd = '17:00') {
    return field('name', '名稱', x?.name, 'text', {
      req: true,
      max: 75
    }) + field('date', '日期', x?.date || defdate, 'date', {
      req: true,
      min: today()
    }) + '<div class="pair-fields">' + field('start', '開始', x?.start || defStart, 'time', {
      req: true
    }) + field('end', '結束', x?.end || defEnd, 'time', {
      req: true
    }) + '</div>' + field('place', '地點或線上連結', x?.place, 'text', {
      req: true,
      max: 120
    }) + field('tags', '關聯標籤', (x?.tags || []).join('、'), 'text', {
      ph: '例如：攝影、Python'
    });
  }
  const defaultDay = () => s.day && s.day > today() ? s.day : dayAdd(today(), 1);
  function eventForm({
    name,
    id
  }) {
    const edit = name === 'eventEdit',
      e = edit ? ev(id) : null,
      g = group(e?.group || id);
    if (!g?.member || edit && !e?.canManage) return lost();
    const day = e?.date || defaultDay();
    return screen(edit ? '編輯活動' : '建立活動', lead(g.name, edit ? '調整活動' : '約大家一起來', '活動與現有行程衝突時，會先讓你確認。', true) + form('eventForm', scheduleFields(e, day) + field('body', '活動說明', e?.body, 'textarea', {
      req: true,
      max: 650
    }) + pick('kind', '活動類型', [...new Set([...(c().eventKinds || []), ...(e?.kind ? [e.kind] : [])])], e?.kind || (c().eventKinds || []).find(k => k === g.cat) || '讀書會') + field('max', '活動名額', e?.max || 4, 'number', {
      req: true,
      min: 1,
      limit: 100
    }) + field('deadline', '報名截止', e?.deadline || day + 'T12:00', 'datetime-local', {
      req: true
    }), edit ? '儲存修改' : '建立活動', 'calendar'));
  }
  function smallDetail({
    name,
    id
  }) {
    const meet = name === 'meeting',
      x = meet ? mt(id) : personal(id);
    if (!x) return lost();
    return screen(meet ? '夥伴約定' : '個人行程', lead(meet ? '一起學的時間' : '我的行程', x.name, meet ? x.who.join(' 與 ') : '個人安排', true) + pairs([['日期', readDay(x.date)], ['時間', x.start + ' – ' + x.end], ['地點', x.place]]) + tags(x.tags) + (gone(x) ? meet ? G('交流紀錄', 'record', id, 'main wide push', 'book') : note('這個行程已結束。', 'clock') : '<div class="stack push">' + G(meet ? '編輯約定' : '編輯個人行程', meet ? 'meetForm' : 'personalForm', id, 'main wide', 'pen') + B(meet ? '取消約定' : '刪除行程', 'delSchedule', [id, meet], 'danger wide') + '</div>'));
  }
  function smallForm({
    name,
    id
  }) {
    const meet = name === 'meetForm',
      x = meet ? mt(id) : id ? personal(id) : null,
      n = meet ? x ? x.who.find(v => v !== me()) : id : null;
    if (!meet && id && !x || meet && !d().invites.some(v => v.status === 'accepted' && (v.from === n || v.to === n))) return screen('約定或行程', empty('目前不能建立這個安排。', '安排夥伴約定前，需要先建立交流連結。'));
    return screen(meet ? '夥伴約定' : '個人安排', lead(meet ? '與 ' + n + ' 的約定' : '我的行程', x ? '修改時間與地點' : meet ? '約個時間一起學' : '留一個時間給自己', meet ? '這個約定會出現在雙方的行事曆。' : '只有你自己看得到。', true) + form('schedule', scheduleFields(x, defaultDay()), x ? '儲存修改' : meet ? '送出約定' : '加入行事曆', 'calendar'));
  }
  function sources() {
    const live = [...d().events.filter(x => x.rsvp[me()] === '參加' && !x.cancelled && gone(x)).map(x => ({
      ...x,
      type: '社群'
    })), ...d().meetings.filter(gone).map(x => ({
      ...x,
      type: '交流'
    }))];
    return [...live, ...d().records.filter(r => !live.some(x => x.id === r.source)).map(r => ({
      id: r.source,
      name: r.name,
      date: r.date,
      start: '',
      end: '',
      who: r.who,
      type: '交流',
      archived: true
    }))].sort((a, b) => by(b, a));
  }
  function records() {
    const v = sources(),
      sums = d().records,
      show = v.map(x => linkrow(x.name, x.date + '　·　' + (sums.find(v => v.source === x.id)?.notes?.[me()] ? '已寫心得' : '待寫心得'), 'record', x.id, 'book')).join('');
    return screen('交流紀錄', lead('我的交流簿', '一起完成的事', '只有實際參加的人能看見彼此的心得。', true) + (show || empty('目前沒有已完成的交流', '活動或約定結束後，這裡就會開放心得。')));
  }
  function record({
    id
  }) {
    const x = sources().find(x => x.id === id),
      r = d().records.find(r => r.source === id);
    if (!x) return lost();
    const attended = r?.attended?.includes(me()) || Object.hasOwn(r?.notes || {}, me());
    const peers = (r?.who || x.who || Object.keys(x.rsvp).filter(k => x.rsvp[k] === '參加')).filter(v => v !== me());
    return screen('交流紀錄', lead('一起完成的事', x.name, readDay(x.date), true) + sect('當天一起參加') + tags(peers) + (x.archived ? note('這個活動已封存，已留下的交流紀錄仍可查看。', 'book') : attended ? note('已記為一次完成的交流。', 'check') : B('我有實際參加', 'attend', [id], 'outline wide push', 'check')) + (x.archived ? r?.notes?.[me()] ? note(r.notes[me()]) : '' : form('record', field('note', '我的心得', r?.notes?.[me()] || '', 'textarea', {
      max: 650,
      req: true
    }), '儲存心得', 'pen')) + sect('夥伴的心得') + (Object.entries(r?.notes || {}).filter(([n]) => n !== me()).map(([n, v]) => '<div class="note-card"><strong>' + E(n) + '</strong><p class="quote">' + E(v) + '</p></div>').join('') || empty('還沒有其他心得')) + sect('想謝謝誰？') + peers.map(n => linkrow(n, '前往交流卡，送一枚正向徽章', 'person', n, 'rosette')).join(''));
  }
  const actions = {
    async attend(id) {
      await mut('attendance', {
        id
      });
      render();
      say('已記錄參與。');
    },
    calDay(date) {
      s.day = date;
      s.period = date.slice(0, 7);
      render();
    },
    calToday() {
      s.day = today();
      s.period = s.day.slice(0, 7);
      render();
    },
    month(dir) {
      const p = (s.period || s.day || today()).slice(0, 7),
        [y, m] = p.split('-').map(Number);
      s.day = new Date(Date.UTC(y, m - 1 + dir, 1, 12)).toISOString().slice(0, 10);
      s.period = s.day.slice(0, 7);
      render();
    },
    whenList(v) {
      s.timeFilter = v;
      render();
    },
    calFilter(onlyGroup) {
      sheet('篩選行程', form('calFilter', field('q', '搜尋名稱、地點或標籤', s.calSearch || '') + (onlyGroup ? '' : pick('kind', '行程類型', ['全部', '個人', '交流', '社群', '已報名', '社群未報名'], s.calKind || '全部')), '套用', 'filter'));
    },
    async rsvp(id, status) {
      const e = ev(id);
      if (status === '參加' && e?.rsvp[me()] !== '參加' && !(await confirm('確認報名「' + e.name + '」？', e.date + '　' + e.start + '–' + e.end + '　' + e.place, '確認報名'))) return;
      await mut('rsvp', {
        id,
        status
      });
      render();
      say('已回覆：' + status);
    },
    async cancelEvent(id) {
      if (await confirm('取消這場活動？', '活動會從所有參加者的行事曆移除。', '確認取消')) {
        await mut('eventCancel', {
          id
        });
        render();
      }
    },
    async delSchedule(id, isMeet) {
      if (await confirm(isMeet ? '取消這個約定？' : '刪除個人行程？', isMeet ? '會從兩人的行事曆中移除。' : '此行程將從你的行事曆移除。', '確認移除')) {
        await mut(isMeet ? 'meetCancel' : 'personalDel', {
          id
        });
        go('calendar');
      }
    }
  };
  const forms = {
    calFilter(b) {
      s.calSearch = b.q.trim();
      s.calKind = b.kind || '全部';
      hide();
      render();
    },
    async eventForm(b) {
      const edit = s.route.name === 'eventEdit',
        v = await mut(edit ? 'eventEdit' : 'eventNew', {
          ...b,
          ...(edit ? {
            id: s.route.id
          } : {
            group: s.route.id
          }),
          tags: words(b.tags)
        });
      s.day = b.date;
      s.period = b.date.slice(0, 7);
      go('event', v.id);
    },
    async schedule(b) {
      const meet = s.route.name === 'meetForm',
        old = meet ? mt(s.route.id) : personal(s.route.id),
        other = meet ? old ? old.who.find(x => x !== me()) : s.route.id : null;
      const v = await mut(meet ? 'meet' : old ? 'personalEdit' : 'personalNew', {
        ...b,
        tags: words(b.tags),
        ...(old ? {
          id: old.id
        } : {}),
        ...(meet ? {
          other
        } : {})
      });
      s.day = b.date;
      s.period = b.date.slice(0, 7);
      go(meet ? 'meeting' : 'personal', v.id);
    },
    async record(b) {
      await mut('record', {
        id: s.route.id,
        note: b.note
      });
      render();
      say('心得已儲存');
    }
  };
  return {
    pages: {
      myEvents: () => screen('我的活動', lead('我的交流簿', '我的活動', '我建立、參加與回覆過的社群活動。', true) + (d().events.filter(v => v.owner === me() || v.rsvp[me()]).sort(by).map(v => linkrow(v.name, v.date + '　·　' + (v.cancelled ? '已取消' : v.owner === me() ? '我建立的' : v.rsvp[me()]), 'event', v.id, 'calendar')).join('') || empty('還沒有建立或報名的活動')), {
        tab: 'me'
      }),
      calendar: cal,
      eventsFull: cal,
      event,
      eventForm,
      eventEdit: eventForm,
      meeting: smallDetail,
      personal: smallDetail,
      meetForm: smallForm,
      personalForm: smallForm,
      records,
      record
    },
    actions,
    forms
  };
}
