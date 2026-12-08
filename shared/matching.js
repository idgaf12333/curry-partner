// Pure functions used by the live app and the offline filter study.
export const EMPTY = Object.freeze({
  method: '',
  at: '',
  q: '',
  cat: '',
  need: '',
  school: '',
  dept: '',
  year: ''
});
export const selected = f => Object.keys(EMPTY).filter(k => f?.[k]).map(k => [k, f[k]]);
export const normalize = s => String(s ?? '').normalize('NFKC').trim().toLowerCase().replace(/[\s、]/g, '');
const has = (value, query) => normalize(value).includes(normalize(query));
const same = (a, b) => normalize(a) === normalize(b);
const schoolSubject = (p, w, people) => (p.wantKinds && Object.hasOwn(p.wantKinds, w) && p.wantKinds[w]) || (people.some(x => x.tags.some(([cat, v]) => cat === '課程' && same(v, w))) ? '課程' : '不限');
function offers(learner, teacher, people) {
  return learner.wants.flatMap(w => {
    const cat = schoolSubject(learner, w, people);
    const entry = teacher.tags.find(([k, v]) => (cat === '不限' || k === cat) && (k === '課程' ? same(w, v) : same(w, v) || Math.min(normalize(w).length, normalize(v).length) >= 2 && (has(w, v) || has(v, w))));
    return entry ? [{
      w,
      k: entry[0]
    }] : [];
  });
}
export function ranked(people, me, filters = {}) {
  const fs = filters || {},
    result = [];
  for (const p of people) {
    if (p.name === me.name || p.onboard === false || me.blocks?.includes(p.name) || p.blocks?.includes(me.name)) continue;
    if (['school', 'dept', 'year'].some(k => fs[k] && p[k] !== fs[k]) || [['method', 'methods'], ['at', 'times'], ['need', 'needs']].some(([k, list]) => fs[k] && !p[list].includes(fs[k]) && !(k === 'at' && p.times.includes('時間彈性')))) continue;
    const typed = p.tags.filter(([cat]) => cat === fs.cat);
    if (fs.cat && !typed.length) continue;
    const fields = fs.cat ? typed.map(t => t[1]) : [p.name, p.nickname, p.school, p.dept, p.bio, ...p.tags.map(t => t[1]), ...p.wants, ...p.needs];
    if (normalize(fs.q) && !fields.some(x => has(x, fs.q))) continue;
    const give = offers(me, p, people),
      take = offers(p, me, people),
      teaches = give.map(x => x.w),
      learns = take.map(x => x.w),
      mutual = !!(give.length && take.length);
    const interests = x => x.tags.filter(([k]) => k === '興趣' || k === '運動').map(t => t[1]);
    const shared = interests(me).filter(x => interests(p).some(y => same(x, y)));
    const times = me.times.includes('時間彈性') ? p.times : p.times.includes('時間彈性') ? me.times : me.times.filter(t => p.times.includes(t)),
      methods = me.methods.filter(t => p.methods.includes(t)),
      goals = me.needs.filter(t => p.needs.includes(t));
    const score = (give.length ? 70 : 0) + (mutual ? 40 : take.length ? 9 : 0) + Math.min(15, shared.length * 8) + Math.min(6, times.length * 2) + Math.min(4, methods.length) + Math.min(6, goals.length * 3);
    const reasons = [];
    if (give.length) reasons.push(give[0].k === '課程' ? (p.nickname || p.name) + ' 修過你想了解的「' + give[0].w + '」。' : '你想學 ' + teaches[0] + '，' + (p.nickname || p.name) + ' 剛好會。');
    if (learns.length) reasons.push((p.nickname || p.name) + ' 想學' + learns[0] + '，正是你能分享的。');
    if (shared.length) reasons.push('你們都喜歡' + shared[0] + '。');
    if (times.length) reasons.push('你們' + times[0] + '都有空。');
    if (goals.length) reasons.push('你們都選了「' + goals[0] + '」。');
    if (!reasons.length) reasons.push('看看 ' + (p.nickname || p.name) + ' 的交流卡，認識不同領域的同學。');
    result.push({
      name: p.name,
      score,
      reasons,
      mutual,
      teaches,
      learns,
      shared,
      times
    });
  }
  return result.sort((a, b) => Number(b.mutual) - Number(a.mutual) || b.score - a.score || a.name.localeCompare(b.name));
}
