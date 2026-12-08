export function personalCalendar(s, me) {
  const memberGroups = new Set(s.groups.filter(g => g.members.includes(me)).map(g => g.id));
  const events = s.events.filter(e => !e.cancelled && (e.rsvp[me] === '參加' || memberGroups.has(e.group))).map(e => ({
    ...e,
    type: '社群',
    status: e.rsvp[me] || '未報名',
    committed: e.rsvp[me] === '參加'
  }));
  return [...s.personal.filter(e => e.owner === me).map(e => ({
    ...e,
    type: '個人',
    committed: true
  })), ...events, ...s.meetings.filter(e => e.who.includes(me) && !e.cancelled).map(e => ({
    ...e,
    type: '交流',
    committed: true
  }))].map(({
    id,
    type,
    name,
    date,
    start,
    end,
    place,
    group,
    tags,
    owner,
    who,
    status,
    committed
  }) => ({
    id,
    type,
    name,
    date,
    start,
    end,
    place,
    group,
    tags,
    owner,
    who,
    status,
    committed
  })).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}
