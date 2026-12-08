import test from 'node:test';
import assert from 'node:assert/strict';
import { seed, plusDays, today } from '../server/seed.js';
import { command, projection } from '../server/campus.js';
function fixture() {
  const s = seed();
  return {
    s,
    do: (me, type, b = {}) => command(s, me, {
      type,
      ...b
    }),
    read: (me, f) => projection(s, me, f)
  };
}
test('邀請、私訊及已讀只有雙方能操作；解除連結會收回私訊權限', () => {
  const d = fixture(),
    {
      id
    } = d.do('Andrew', 'invite', {
      other: 'Kelly',
      purpose: '技能交流',
      text: '交換攝影跟 Python？'
    });
  assert.throws(() => d.do('Andrew', 'send', {
    other: 'Kelly',
    text: 'Hi'
  }), e => e.status === 403);
  assert.throws(() => d.do('Bill', 'decision', {
    id,
    status: 'accepted'
  }));
  d.do('Kelly', 'decision', {
    id,
    status: 'accepted'
  });
  d.do('Andrew', 'send', {
    other: 'Kelly',
    text: '河堤見！'
  });
  assert.equal(d.read('Kelly').messages[0].read, false);
  assert.deepEqual(d.read('Matt').messages, []);
  d.do('Kelly', 'readChat', {
    other: 'Andrew'
  });
  assert.equal(d.read('Andrew').messages[0].read, true);
  d.do('Kelly', 'block', {
    other: 'Andrew'
  });
  assert(!d.read('Andrew').people.Kelly);
  assert.deepEqual(d.read('Kelly').messages, []);
});
test('私密社群審核、活動衝突與共同紀錄', () => {
  const d = fixture();
  d.do('Andrew', 'join', {
    id: 'japan'
  });
  assert.equal(d.read('Andrew').groups.find(g => g.id === 'japan').member, false);
  assert.throws(() => d.do('Matt', 'groupDecision', {
    id: 'japan',
    other: 'Andrew',
    approve: true
  }));
  d.do('Bill', 'groupDecision', {
    id: 'japan',
    other: 'Andrew',
    approve: true
  });
  assert(d.read('Andrew').groups.find(g => g.id === 'japan').member);
  d.do('Andrew', 'join', {
    id: 'walk'
  });
  assert.throws(() => d.do('Andrew', 'rsvp', {
    id: 'river',
    status: '參加'
  }), e => e.status === 409 && e.clashes[0].name === '資料庫作業討論');
  d.do('Andrew', 'rsvp', {
    id: 'river',
    status: '參加',
    override: true
  });
  assert(d.read('Andrew').calendar.some(v => v.id === 'river'));
  d.do('Kelly', 'eventCancel', {
    id: 'river'
  });
  assert(!d.read('Andrew').calendar.some(v => v.id === 'river'));
  d.do('Matt', 'record', {
    id: 'last-practice',
    note: '下次先練接發球。'
  });
  assert.equal(d.read('Andrew').records.length, 1);
  assert.equal(d.read('Bill').records.length, 0);
  assert.throws(() => d.do('Bill', 'record', {
    id: 'last-practice',
    note: '測試'
  }));
});
test('回覆可以串在原留言下方；送出的徽章可以由對方移除', () => {
  const d = fixture();
  d.do('Andrew', 'comment', {
    id: 'p1',
    text: '可以一起練嗎？'
  });
  const parent = d.read('Bill').posts.find(p => p.id === 'p1').comments[0].id;
  d.do('Bill', 'comment', {
    id: 'p1',
    parent,
    text: '可以，明天午休見。'
  });
  assert.equal(d.read('Matt').posts.find(p => p.id === 'p1').comments[1].parent, parent);
  assert.throws(() => d.do('Andrew', 'postStatus', {
    id: 'p1',
    status: '已結束'
  }), e => e.status === 403);
  d.do('Bill', 'postStatus', {
    id: 'p1',
    status: '已結束'
  });
  d.do('Matt', 'gift', {
    other: 'Kelly',
    badge: '善於鼓勵'
  });
  assert(d.read('Andrew').people.Kelly.badges.includes('善於鼓勵'));
  d.do('Kelly', 'removeBadge', {
    badge: '善於鼓勵'
  });
  assert(!d.read('Andrew').people.Kelly.badges.includes('善於鼓勵'));
});
