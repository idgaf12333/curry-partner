import { randomUUID } from 'node:crypto';
const base = s => s.notifications ??= [];
const timeOf = (d, h) => Date.parse(d + 'T' + h + ':00+08:00');
const blocked = (s, a, b) => !!(s.profiles[a]?.blocks?.includes(b) || s.profiles[b]?.blocks?.includes(a));
function add(s, to, kind, title, route, target = '', extra = {}, at = Date.now()) {
  if (!s.profiles[to] || extra.actor && blocked(s, to, extra.actor)) return;
  base(s).unshift({
    id: randomUUID(),
    to,
    kind,
    title,
    route,
    target,
    at,
    read: false,
    ...extra
  });
}
export function notifyAction(s, actor, b, out) {
  const g = s.groups.find(v => v.id === b.id),
    inv = s.invites.find(x => x.id === (out.id || b.id)),
    e = s.events.find(x => x.id === (out.id || b.id));
  const send = (to, kind, title, route, target, meta = {}) => add(s, to, kind, title, route, target, {
    actor,
    ...meta
  });
  const groupSend = (g, kind, title, route, target) => g?.members.filter(n => n !== actor).forEach(n => send(n, kind, title, route, target, {
    group: g.id
  }));
  switch (b.type) {
    case 'invite':
      if (inv) send(inv.to, '邀請', actor + ' 寄來交流邀請', 'request', inv.id);
      break;
    case 'decision':
      if (inv) send(inv.from, '邀請', actor + (b.status === 'accepted' ? ' 接受了你的交流邀請' : ' 婉拒了這次邀請'), 'request', inv.id);
      break;
    case 'send':
      send(b.other, '私訊', actor + ' 傳來新私訊', 'chat', actor);
      break;
    case 'postNew':
      for (const p of Object.values(s.profiles)) if (p.name !== actor && p.peopleSaved.includes(actor)) send(p.name, '徵伴', actor + ' 發布了「' + s.posts.find(v => v.id === out.id).title + '」', 'post', out.id);
      break;
    case 'groupDecision':
      send(b.other, '入社', g.name + (b.approve ? ' 已核准你的申請' : ' 已婉拒你的申請'), 'group', g.id);
      break;
    case 'notice':
      groupSend(g, '公告', g.name + ' 有新公告：' + b.text.trim().slice(0, 42), 'groupNotice', g.id);
      break;
    case 'eventNew':
    case 'eventEdit':
    case 'eventCancel':
      if (e) groupSend(s.groups.find(v => v.id === e.group), '活動', e.name + {
        eventNew: ' 開放報名',
        eventEdit: ' 已更新活動資訊',
        eventCancel: ' 已取消'
      }[b.type], 'event', e.id);
      break;
    case 'rsvp':
      if (e) {
        send(actor, '報名', '你已將「' + e.name + '」回覆為' + b.status, 'event', e.id, {
          group: e.group
        });
        if (e.owner !== actor) send(e.owner, '報名', actor + ' 將「' + e.name + '」回覆為' + b.status, 'event', e.id, {
          group: e.group
        });
      }
      break;
  }
}
export function dueReminders(s, now = Date.now()) {
  const old = new Set((s.notifications || []).map(n => n.reminderKey).filter(Boolean)),
    next = [];
  function collect(e, route, names) {
    if (e.cancelled) return;
    const start = timeOf(e.date, e.start),
      end = timeOf(e.date, e.end);
    if (!Number.isFinite(start) || now < start - 30 * 60000 || now >= end) return;
    for (const to of names) {
      const key = [route, e.id, e.date, e.start, to].join('|');
      if (old.has(key) || !s.profiles[to]) continue;
      old.add(key);
      next.push({
        to,
        title: e.name + (now < start ? ' 快開始了' : ' 正在進行') + '（' + e.start + '）',
        route,
        target: e.id,
        reminderKey: key,
        group: e.group || null
      });
    }
  }
  for (const e of s.events) collect(e, 'event', Object.keys(e.rsvp).filter(n => e.rsvp[n] === '參加'));
  for (const e of s.meetings) collect(e, 'meeting', e.who);
  return next;
}
export function saveReminders(s, now = Date.now()) {
  const a = dueReminders(s, now);
  for (const n of a) add(s, n.to, '提醒', n.title, n.route, n.target, {
    reminderKey: n.reminderKey,
    group: n.group
  }, now);
  return a.length;
}
export function visibleNotes(s, me) {
  return (s.notifications || []).filter(n => {
    if (n.to !== me || n.actor && blocked(s, me, n.actor)) return false;
    if (n.group && !s.groups.some(g => g.id === n.group && g.members.includes(me))) return false;
    if (n.route === 'group' && !s.groups.some(g => g.id === n.target)) return false;
    if (n.route === 'request' && !s.invites.some(v => v.id === n.target)) return false;
    if (n.route === 'chat' && !s.invites.some(v => v.status === 'accepted' && [v.to, v.from].includes(me) && [v.to, v.from].includes(n.target))) return false;
    if (n.route === 'event') {
      const e = s.events.find(e => e.id === n.target);
      if (!e) return false;
      if (n.reminderKey) return !e.cancelled && e.rsvp[me] === '參加' && n.reminderKey === ['event', e.id, e.date, e.start, me].join('|');
    }
    if (n.route === 'meeting') {
      const e = s.meetings.find(e => e.id === n.target && e.who.includes(me) && !e.cancelled);
      if (!e) return false;
      if (n.reminderKey) return n.reminderKey === ['meeting', e.id, e.date, e.start, me].join('|');
    }
    return true;
  }).map(({
    id,
    kind,
    title,
    route,
    target,
    at,
    read
  }) => ({
    id,
    kind,
    title,
    route,
    target,
    at,
    read
  }));
}
