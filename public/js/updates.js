import { B, T, E, row, lead, sect, empty, screen, seg, fmt } from './ui.js';
const icons = {
  '提醒': 'bell',
  '活動': 'calendar',
  '入社': 'groups',
  '報名': 'check',
  '徵伴': 'forum',
  '公告': 'pin',
  '邀請': 'mail',
  '私訊': 'chat'
};
export function updates(u) {
  const {
    s,
    go,
    mut,
    render
  } = u;
  function page() {
    const all = s.data.notifications || [],
      un = all.filter(v => !v.read),
      items = s.noteTab === 'unread' ? un : all;
    return screen('通知', lead('我的交流簿', '最近的通知', un.length ? '還有 ' + un.length + ' 則沒讀過。' : '目前都讀過了。', true) + seg([['all', '全部'], ['unread', '未讀']], s.noteTab || 'all', 'noteTab') + (un.length ? T('全部標為已讀', 'readAll', [], 'check') : '') + (items.map(n => row((n.read ? '' : '● ') + n.title, n.kind + '　·　' + fmt(n.at), 'openNote', [n.id], icons[n.kind] || 'bell')).join('') || empty('這裡還沒有通知', '新的邀請、社群消息和活動提醒會出現在這裡。')));
  }
  return {
    page,
    actions: {
      noteTab(v) {
        s.noteTab = v;
        render();
      },
      async readAll() {
        await mut('readNotifications', {
          all: true
        });
        render();
      },
      async openNote(id) {
        const x = s.data.notifications.find(n => n.id === id);
        if (!x) return;
        if (!x.read) await mut('readNotifications', {
          id
        });
        if (x.route === 'groupNotice') {
          s.lastGroup = x.target;
          s.gsection = 'notices';
          go('group', x.target);
        } else go(x.route, x.target);
      }
    }
  };
}
