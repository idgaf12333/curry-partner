export const NAMES = ['Andrew', 'Kelly', 'Bill', 'Matt'];
export const BADGES = ['擅長解說', '細心聆聽', '擅長報告', '有耐心', '樂於分享', '善於鼓勵', '時間觀念好'];
export const CATEGORIES = ['課程學習', '技能交流', '語言交換', '興趣交流', '專案合作', '運動活動'];
export const POST_CATS = ['課程交流', '興趣交流', '語言交流', '專案招募'];
export const PURPOSE = ['課程學習', '技能交流', '興趣交流', '專案合作', '活動邀約', '其他'];
export const NEEDS = ['觀念解說', '考試準備', '筆記交流', '找讀書夥伴', '找分組組員', '技能學習', '興趣交流', '語言交換', '活動夥伴', '專案合作'];
export const METHODS = ['一對一', '小組', '線上', '實體'];
export const TIMES = ['平日白天', '平日晚上', '週末白天', '週末晚上', '時間彈性'];
export const TAG_CATS = ['課程', '技能', '興趣', '外語', '運動'];
export const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
export function plusDays(d, n) {
  return new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
}
export function blankProfile(name) {
  return {
    name,
    school: '政治大學',
    dept: '',
    year: '',
    bio: '',
    avatar: '',
    tags: [],
    wants: [],
    wantKinds: {},
    needs: [],
    methods: [],
    times: [],
    badges: [],
    onboard: false,
    peopleSaved: [],
    postsSaved: [],
    reports: [],
    blocks: []
  };
}
export function seed() {
  const day = today(),
    date = plusDays(day, 4);
  const P = {};
  function prof(name, dept, bio, fields) {
    P[name] = {
      ...blankProfile(name),
      dept,
      bio,
      year: '大三',
      onboard: true,
      ...fields
    };
  }
  prof('Andrew', '資訊管理學系', '有空會帶相機到河堤走走。這學期想把散步時拍的照片整理好。', {
    tags: [['技能', '攝影'], ['興趣', '街拍構圖'], ['課程', '資料庫管理']],
    wants: ['Python'],
    wantKinds: {
      Python: '技能'
    },
    needs: ['技能學習'],
    methods: ['一對一', '實體'],
    times: ['平日晚上', '週末白天'],
    badges: ['有耐心', '樂於分享']
  });
  prof('Kelly', '資訊管理學系', '平常用 Python 整理社團報名表。買了相機，卻總是只敢用自動模式。', {
    tags: [['技能', 'Python'], ['技能', '資料整理'], ['課程', '初級會計']],
    wants: ['攝影', '街拍構圖'],
    wantKinds: {
      '攝影': '技能',
      '街拍構圖': '興趣'
    },
    needs: ['技能學習'],
    methods: ['一對一', '線上', '實體'],
    times: ['平日晚上', '週末白天'],
    badges: ['擅長解說', '細心聆聽', '擅長報告']
  });
  prof('Bill', '日本語文學系', '午休喜歡找同學練習日文。正在把旅行時遇到的對話記成小抄。', {
    tags: [['外語', '日文'], ['外語', '日文口說'], ['興趣', '旅行']],
    wants: ['日常對話'],
    wantKinds: {
      '日常對話': '外語'
    },
    needs: ['語言交換'],
    methods: ['一對一', '實體'],
    times: ['平日白天', '週末白天'],
    badges: ['細心聆聽']
  });
  prof('Matt', '廣播電視學系', '最近在剪一支校園短片，想找人一起做聲音和畫面。', {
    tags: [['技能', '影片剪輯'], ['技能', '分鏡'], ['興趣', '電影']],
    wants: ['配樂'],
    wantKinds: {
      '配樂': '技能'
    },
    needs: ['專案合作'],
    methods: ['小組', '線上'],
    times: ['平日晚上'],
    badges: ['擅長報告']
  });
  const group = (id, name, cat, owner, members, priv, icon, desc) => ({
    id,
    name,
    cat,
    owner,
    members,
    admins: [],
    requests: [],
    priv,
    icon,
    desc,
    max: 4,
    related: [cat],
    goal: '一起完成一次校園練習',
    avatar: '',
    invite: null,
    discussion: [],
    notices: [{
      id: 'notice-' + id,
      author: owner,
      text: '第一次來可以先在這裡打聲招呼。',
      pinned: true
    }],
    tasks: ['選定本週主題', '完成一次練習', '分享一個心得'].map((text, i) => ({
      id: id + '-t' + i,
      text,
      done: false
    }))
  });
  const close = new Date(Date.now() + 8 * 3600000 + 20 * 60000);
  if (close.getUTCHours() === 23 && close.getUTCMinutes() === 59) close.setUTCMinutes(62);
  const stop = new Date(close);
  stop.setUTCMinutes(Math.min(59, close.getUTCMinutes() + 15));
  if (stop <= close) stop.setUTCMinutes(close.getUTCMinutes() + 1);
  const closeDay = close.toISOString().slice(0, 10),
    clock = d => d.toISOString().slice(11, 16);
  const groups = [group('walk', '校園攝影散步社', '興趣交流', 'Kelly', ['Kelly', 'Bill', 'Matt'], false, 'camera', '沿著景美溪走一段，每次帶回一張想分享的照片。'), group('japan', '午間日文交換', '語言交換', 'Bill', ['Bill', 'Matt'], true, 'talk', '每週挑一個生活情境，午休一起開口說。'), group('sport', '週末羽球局', '運動活動', 'Andrew', ['Andrew', 'Matt'], false, 'racket', '週末早上約在球場練雙打。')];
  const posts = [['p1', 'Bill', '午休一起練日文口說', '語言交流', '日文', '下課後想找人練五分鐘的旅行對話。'], ['p2', 'Matt', '徵一位剪期末短片的夥伴', '專案招募', '影片剪輯', '期末想合作完成一支校園短片，可以交換分鏡。'], ['p3', 'Kelly', '報名名單怎麼用 Python 整理？', '課程交流', 'Python', '我有一個整理範例可以分享，也想找攝影夥伴。']].map(([id, author, title, cat, tag, body]) => ({
    id,
    author,
    title,
    cat,
    tags: [tag],
    body,
    need: '找一位夥伴',
    count: 1,
    mode: '實體',
    when: '平日午休',
    image: '',
    status: '徵求中',
    comments: [],
    created: Date.now()
  }));
  return {
    profiles: P,
    groups,
    posts,
    invites: [],
    messages: [],
    events: [{
      id: 'demo-huddle',
      group: 'sport',
      owner: 'Andrew',
      name: '球場邊的行前集合',
      body: '看一下分組，集合後一起進球場。',
      date: closeDay,
      start: clock(close),
      end: clock(stop),
      place: '體育館門口',
      max: 4,
      deadline: closeDay + 'T' + clock(close),
      kind: '運動活動',
      tags: ['羽球'],
      rsvp: {
        Andrew: '參加'
      },
      cancelled: false
    }, {
      id: 'river',
      group: 'walk',
      owner: 'Kelly',
      name: '景美溪，邊走邊拍',
      body: '帶相機或手機，在河堤找三種不同的構圖。',
      date,
      start: '14:00',
      end: '15:30',
      place: '景美溪河堤入口',
      max: 4,
      deadline: plusDays(date, -1) + 'T18:00',
      kind: '興趣交流',
      tags: ['攝影'],
      rsvp: {
        Kelly: '參加',
        Bill: '參加'
      },
      cancelled: false
    }, {
      id: 'last-practice',
      group: 'sport',
      owner: 'Andrew',
      name: '上次的雙打練習',
      body: '在球場練習接發球和輪轉。',
      date: plusDays(day, -2),
      start: '09:00',
      end: '10:30',
      place: '體育館羽球場',
      max: 4,
      deadline: plusDays(day, -3) + 'T20:00',
      kind: '運動活動',
      tags: ['羽球'],
      rsvp: {
        Andrew: '參加',
        Matt: '參加'
      },
      cancelled: false
    }],
    meetings: [],
    personal: [{
      id: 'study',
      owner: 'Andrew',
      name: '資料庫作業討論',
      date,
      start: '13:30',
      end: '14:30',
      place: '商學院 201',
      tags: ['資料庫']
    }],
    records: [],
    reports: [],
    meta: {
      date: day
    }
  };
}
