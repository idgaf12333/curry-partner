import test from 'node:test';
import assert from 'node:assert/strict';
import { seed } from '../server/seed.js';
import { ranked, selected } from '../shared/matching.js';
test('試作和本機推薦採同一排序；單次篩選不改交流卡', () => {
  const s = seed().profiles,
    p = s.Andrew,
    l = f => ranked(Object.values(s), p, f).map(v => v.name);
  assert.deepEqual(l({}), ['Kelly', 'Bill', 'Matt']);
  assert.deepEqual(l({
    method: '實體'
  }), ['Kelly', 'Bill']);
  assert.deepEqual(l({
    method: '實體',
    at: '平日晚上'
  }), ['Kelly']);
  assert.deepEqual(l({
    at: '週末晚上'
  }), []);
  assert.deepEqual(l({
    q: 'ＰＹＴＨＯＮ'
  }), ['Kelly']);
  assert.deepEqual(l({
    cat: '外語',
    need: '語言交換',
    year: '大三'
  }), ['Bill']);
  assert.deepEqual(selected({
    at: '平日晚上',
    q: '',
    role: 'Andrew'
  }), [['at', '平日晚上']]);
  assert.deepEqual(p.wants, ['Python']);
  const old = p.wants;
  p.wants = ['日文'];
  assert.equal(l({})[0], 'Bill');
  p.wants = old;
  p.blocks = ['Kelly'];
  assert(!l({}).includes('Kelly'));
});
