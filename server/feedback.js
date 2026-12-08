import { fail, short } from './auth.js';
export const POST_SEALS = ['解說清楚', '很有幫助', '想跟著試試'];
const safeLabel = s => {
  const v = short(s, 21);
  if (!/^[\p{L}\p{N}][\p{L}\p{N}\p{Zs}・·]{0,15}$/u.test(v) || ['constructor', '__proto__', 'prototype'].includes(v.toLowerCase())) fail('徽章名稱請用 1–16 個中文、英文字母或數字。');
  return v;
};
export function userGifts(profile) {
  return profile.gifts ??= Object.fromEntries(profile.badges.map(n => [n, ['*']]));
}
export function giveBadge(p, from, label) {
  const key = safeLabel(label),
    g = userGifts(p);
  if (!Object.hasOwn(g, key) && p.badges.length >= 100) fail('這張交流卡最多顯示 100 種徽章。');
  if (!Object.hasOwn(g, key)) Object.defineProperty(g, key, {
    value: [],
    enumerable: true,
    writable: true,
    configurable: true
  });
  if (!g[key].includes(from)) g[key].push(from);
  if (!p.badges.includes(key)) p.badges.push(key);
}
export function takeBadge(p, label) {
  const g = userGifts(p);
  delete g[label];
  p.badges = p.badges.filter(v => v !== label);
}
export function badgeSummary(p, viewer) {
  const g = p.gifts || Object.fromEntries(p.badges.map(n => [n, ['*']]));
  return {
    badgeCounts: Object.fromEntries(p.badges.map(n => [n, g[n]?.length || 0])),
    myGifts: p.badges.filter(n => g[n]?.includes(viewer))
  };
}
export function postFeedback(post, me, b) {
  const all = post.seals ??= {};
  if (b.clear) {
    if (post.author !== me) fail('只能整理自己貼文的徽章。', 403);
    for (const [n, k] of Object.entries(all)) if (k === b.badge) delete all[n];
    return;
  }
  if (post.author === me) fail('這是你自己的貼文。');
  if (!POST_SEALS.includes(b.badge)) fail('請選擇一枚貼文徽章。');
  if (all[me] === b.badge) delete all[me];else all[me] = b.badge;
}
export function postSummary(post, me, hidden) {
  const visible = Object.entries(post.seals || {}).filter(([n]) => !hidden(n)),
    counts = Object.fromEntries(POST_SEALS.map(k => [k, visible.filter(x => x[1] === k).length]));
  return {
    sealCounts: counts,
    sealTotal: visible.length,
    mySeal: post.seals?.[me] || ''
  };
}
