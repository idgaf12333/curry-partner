export const E = x => String(x ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
export const unique = a => [...new Set(a.filter(Boolean))];
export const words = v => unique(String(v || '').split(/[,，、\n；;]/).map(t => t.trim()));
export const V = (f, k) => [...new FormData(f).getAll(k)].filter(x => typeof x === 'string' && x.trim());
export const ico = (id, extra = '') => '<svg class="ico ' + E(extra) + '" aria-hidden="true"><use href="assets/icons.svg#' + E(id) + '"></use></svg>';
export const A = (act, args = []) => ' data-act="' + E(act) + '" data-args="' + E(JSON.stringify(args)) + '"';
export const B = (text, act, args = [], kind = 'outline', ic = '') => '<button type="button" class="btn ' + E(kind) + '"' + A(act, args) + '>' + (ic ? ico(ic) : '') + E(text) + '</button>';
export const T = (text, act, args = [], ic = '') => '<button type="button" class="textbtn"' + A(act, args) + '>' + (ic ? ico(ic) : '') + E(text) + '</button>';
export const go = (text, page, id = '', kind = 'outline', ic = '') => B(text, 'go', [page, id], kind, ic);
export const row = (title, meta, act, args = [], ic = '') => '<button type="button" class="row"' + A(act, args) + '>' + (ic ? '<span class="glyph">' + ico(ic) + '</span>' : '') + '<span class="copy"><strong>' + E(title) + '</strong>' + (meta ? '<small>' + E(meta) + '</small>' : '') + '</span>' + ico('next') + '</button>';
export const linkrow = (title, meta, page, id = '', ic = '') => row(title, meta, 'go', [page, id], ic);
export const avatar = (p, z = 48) => '<span class="avatar" style="--z:' + Number(z) + 'px">' + (p?.avatar ? '<img alt="" src="' + E(p.avatar) + '">' : E(p?.name?.[0] || '?')) + '</span>';
export const lead = (k, title, sub = '', compact = false) => '<div class="lead' + (compact ? ' compact' : '') + '"><p class="over">' + E(k) + '</p><h1 class="hero">' + E(title) + '</h1>' + (sub ? '<p class="sub">' + E(sub) + '</p>' : '') + '</div>';
export const sect = (title, act = '') => '<div class="sec"><h2>' + E(title) + '</h2>' + act + '</div>';
export const note = (v, ic = 'book') => '<div class="tip">' + ico(ic) + '<p>' + E(v) + '</p></div>';
export const empty = (title, sub = '') => '<div class="empty"><strong>' + E(title) + '</strong>' + E(sub) + '</div>';
export const tags = v => '<div class="tagline">' + (v || []).map(t => '<span class="tag">' + E(t) + '</span>').join('') + '</div>';
export const field = (name, title, value = '', type = 'text', options = {}) => {
  let o = options,
    common = ' name="' + E(name) + '"' + (o.req ? ' required' : '') + (o.max ? ' maxlength="' + E(o.max) + '"' : '') + (o.min !== undefined ? ' min="' + E(o.min) + '"' : '') + (o.limit !== undefined ? ' max="' + E(o.limit) + '"' : '') + (o.ph ? ' placeholder="' + E(o.ph) + '"' : '') + (o.auto ? ' autocomplete="' + E(o.auto) + '"' : '') + (o.step ? ' step="' + E(o.step) + '"' : '');
  return '<label class="field"><span>' + E(title) + '</span>' + (type === 'textarea' ? '<textarea' + common + '>' + E(value) + '</textarea>' : type === 'file' ? '<input type="file"' + common + ' accept="' + E(o.accept || 'image/png,image/jpeg,image/webp') + '">' : '<input type="' + E(type) + '"' + common + ' value="' + E(value) + '">') + (o.help ? '<small>' + E(o.help) + '</small>' : '') + '</label>';
};
export const pick = (n, title, options, val = '', opts = {}) => '<label class="field"><span>' + E(title) + '</span><select name="' + E(n) + '"' + (opts.req ? ' required' : '') + '>' + options.map(q => {
  let [v, l] = Array.isArray(q) ? q : [q, q];
  return '<option value="' + E(v) + '"' + (v === val ? ' selected' : '') + '>' + E(l) + '</option>';
}).join('') + '</select></label>';
export const checks = (n, title, options, values = [], radio = false) => '<fieldset><legend>' + E(title) + '</legend><div class="choices">' + options.map(v => '<label class="choice"><input name="' + E(n) + '" type="' + (radio ? 'radio' : 'checkbox') + '" value="' + E(v) + '"' + (values.includes(v) ? ' checked' : '') + '>' + E(v) + '</label>').join('') + '</div></fieldset>';
export const form = (key, inner, label = '儲存', ic = 'check') => '<form data-form="' + E(key) + '">' + inner + '<div class="err" role="alert"></div><button class="btn main wide push" type="submit">' + ico(ic) + E(label) + '</button></form>';
export const seg = (arr, current, action) => '<div class="seg">' + arr.map(([key, label]) => '<button type="button" class="' + (current === key ? 'on' : '') + '" aria-pressed="' + (current === key) + '"' + A(action, [key]) + '>' + E(label) + '</button>').join('') + '</div>';
export const chip = (label, act, args, on = false, ic = '') => '<button type="button" class="chip' + (on ? ' selected' : '') + '" aria-pressed="' + on + '"' + A(act, args) + '>' + (ic ? ico(ic) : '') + E(label) + '</button>';
export const screen = (title, html, opts = {}) => ({
  title,
  html,
  ...opts
});
export const badgeKeys = {
  '擅長解說': 'seal-explain',
  '細心聆聽': 'seal-listen',
  '擅長報告': 'seal-present',
  '有耐心': 'seal-patient',
  '樂於分享': 'seal-share',
  '善於鼓勵': 'seal-cheer',
  '時間觀念好': 'seal-time'
};
export const badges = (v, counts = {}) => '<div class="badge-grid">' + v.map(q => '<div class="stamp">' + ico(badgeKeys[q] || 'seal-cheer') + '<span>' + E(q) + (counts[q] ? ' · ' + counts[q] : '') + '</span></div>').join('') + '</div>';
export const fmt = n => new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'Asia/Taipei',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
}).format(n);
export const dayAdd = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
export async function imgData(file) {
  if (!(file instanceof File) || !file.size) return '';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) throw Error('圖片需為 1 MB 以內的 PNG、JPEG 或 WebP。');
  return await new Promise((r, j) => {
    const f = new FileReader();
    f.onload = () => r(f.result);
    f.onerror = () => j(Error('讀不到這張圖片。'));
    f.readAsDataURL(file);
  });
}
export { readCourses } from './course-import.js';
