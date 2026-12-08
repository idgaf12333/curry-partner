import { parseSheetXML } from './sheet-xml.js';
// All transcript parsing happens in the browser. Only checked course titles are sent to the app.
const tidy = v => String(v ?? '').replace(/^\uFEFF/, '').trim();
const key = v => tidy(v).normalize('NFKC').replace(/[\s_/()（）:：-]/g, '').toLowerCase();
const HEAD = new Set(['課程名稱', '課程中文名稱', '課程名稱中文', '中文課程名稱', '科目名稱', '科目中文名稱', '科目名稱中文', '中文科目名稱', '課名', '科目', '課程', '修課科目', '開課科目名稱', 'coursename', 'coursetitle', 'subjectname', 'subjecttitle', 'coursenamechinese', 'coursetitlechinese']);
const header = v => HEAD.has(key(v)) || /^(?:科目|課程)(?:中文)?名稱(?:coursename|coursetitle)$/.test(key(v));
const isData = v => {
  const s = tidy(v);
  return !!s && s.length <= 100 && !header(s) && !/^(?:共計|小計|總計|合計|平均|學期平均|排名|總學分|累計|第.{1,4}頁)(?:$|[\s：:\d])/.test(s) && !/^[-=]+$/.test(s);
};
export function rowsOf(text) {
  text = tidy(text);
  const clues = text.split(/\r?\n/).slice(0, 25);
  const sep = clues.some(x => x.includes('\t')) ? '\t' : clues.some(x => x.includes(',')) ? ',' : clues.some(x => x.includes(';')) ? ';' : ',';
  const rows = [];
  let row = [],
    word = '',
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        word += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && c === sep) {
      row.push(tidy(word));
      word = '';
    } else if (!quoted && (c === '\r' || c === '\n')) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(tidy(word));
      if (row.some(Boolean)) rows.push(row);
      word = '';
      row = [];
    } else word += c;
  }
  if (quoted) throw Error('表格中的雙引號沒有配對。');
  row.push(tidy(word));
  if (row.some(Boolean)) rows.push(row);
  return rows;
}
export function detect(table) {
  for (let i = 0; i < Math.min(table.rows.length, 150); i++) {
    const col = table.rows[i].findIndex(header);
    if (col >= 0) return {
      start: i + 1,
      col
    };
  }
  return null;
}
export function namesFrom(table, col, start) {
  const out = [],
    seen = new Set();
  for (const r of table.rows.slice(start)) {
    const n = tidy(r[col]);
    if (!isData(n) || seen.has(key(n))) continue;
    out.push(n);
    seen.add(key(n));
  }
  return out;
}
export function readCourses(text) {
  const t = {
      rows: rowsOf(text)
    },
    det = detect(t);
  if (!det) throw Error('找不到課程名稱欄。');
  const names = namesFrom(t, det.col, det.start);
  if (!names.length) throw Error('這份表格沒有課名。');
  return names;
}
function unescapeHtml(s) {
  const named = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' '
  };
  return s.replace(/&(#[0-9]+|#x[0-9a-f]+|amp|lt|gt|quot|apos|nbsp);/gi, (m, x) => {
    const n = x[0] === '#' ? x[1].toLowerCase() === 'x' ? parseInt(x.slice(2), 16) : Number(x.slice(1)) : null;
    return n !== null ? n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '' : named[x.toLowerCase()] || '';
  });
}
function htmlTables(html) {
  const src = html.replace(/<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script\s*>|<style\b[\s\S]*?<\/style\s*>/gi, '');
  return Array.from(src.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table\s*>/gi), ([, table], i) => ({
    name: '表格 ' + (i + 1),
    rows: Array.from(table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi), ([, tr]) => Array.from(tr.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi), ([, v]) => tidy(unescapeHtml(v.replace(/<[^>]*>/g, ' ')))))
  })).filter(t => t.rows.length);
}
function decode(a) {
  if (a[0] === 255 && a[1] === 254) return new TextDecoder('utf-16le').decode(a);
  if (a[0] === 254 && a[1] === 255) return new TextDecoder('utf-16be').decode(a);
  try {
    return new TextDecoder('utf-8', {
      fatal: true
    }).decode(a);
  } catch {
    return new TextDecoder('big5').decode(a);
  }
}
export function pastedTables(text) {
  if (String(text).length > 2e6) throw Error('請分學期匯入，每次最多 2 MB 文字。');
  return /<table[\s>]/i.test(text) ? htmlTables(text) : [{
    name: '修課表格',
    rows: rowsOf(text)
  }];
}
async function xlsx(u) {
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength),
    U16 = p => v.getUint16(p, true),
    U32 = p => v.getUint32(p, true),
    dec = new TextDecoder();
  let end = u.length - 22;
  for (; end >= Math.max(0, u.length - 65557) && U32(end) !== 0x06054b50; end--);
  if (end < 0 || U32(end) !== 0x06054b50) throw Error('不是完整的 XLSX 檔。');
  const count = U16(end + 10);
  if (count > 3000) throw Error('活頁簿過大，請改貼修課表格。');
  let p = U32(end + 16),
    total = 0;
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (U32(p) !== 0x02014b50) throw Error('活頁簿目錄無法讀取。');
    const len = U16(p + 28),
      name = dec.decode(u.subarray(p + 46, p + 46 + len)),
      size = U32(p + 24);
    entries.set(name, {
      pos: U32(p + 42),
      packed: U32(p + 20),
      size,
      method: U16(p + 10),
      flag: U16(p + 8)
    });
    p += 46 + len + U16(p + 30) + U16(p + 32);
  }
  async function part(name) {
    const e = entries.get(name);
    if (!e) return null;
    total += e.size;
    if (e.size > 12e6 || total > 32e6 || e.flag & 1 || ![0, 8].includes(e.method)) throw Error('檔案加密、太大或使用不支援的壓縮格式。');
    const loc = e.pos;
    if (U32(loc) !== 0x04034b50) throw Error('無法讀取活頁簿內容。');
    const off = loc + 30 + U16(loc + 26) + U16(loc + 28);
    let data = u.subarray(off, off + e.packed);
    if (data.length !== e.packed) throw Error('檔案不完整。');
    if (e.method === 8) {
      if (typeof DecompressionStream === 'undefined') throw Error('此瀏覽器不能讀 XLSX，請改貼表格或選 CSV。');
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),
        chunks = [];
      let used = 0;
      for (;;) {
        const r = await stream.read();
        if (r.done) break;
        used += r.value.length;
        if (used > e.size || used > 12e6) {
          await stream.cancel();
          throw Error('活頁簿資料超過限制。');
        }
        chunks.push(r.value);
      }
      data = new Uint8Array(await new Blob(chunks).arrayBuffer());
    }
    if (data.length !== e.size) throw Error('活頁簿資料不完整。');
    const str = dec.decode(data);
    if (/<!DOCTYPE|<!ENTITY/i.test(str)) throw Error('不支援此 XML 內容。');
    return parseSheetXML(str);
  }
  const all = (x, name) => x ? Array.from(x.getElementsByTagNameNS('*', name)) : [],
    strings = all(await part('xl/sharedStrings.xml'), 'si').map(el => all(el, 't').map(t => t.textContent).join(''));
  const book = await part('xl/workbook.xml'),
    rels = all(await part('xl/_rels/workbook.xml.rels'), 'Relationship'),
    sheets = [];
  for (const sheet of all(book, 'sheet')) {
    const id = sheet.getAttribute('r:id') || sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'),
      rel = rels.find(x => x.getAttribute('Id') === id && x.getAttribute('TargetMode') !== 'External');
    if (!rel) continue;
    const file = new URL(rel.getAttribute('Target'), 'https://workbook.invalid/xl/').pathname.slice(1);
    if (!file.startsWith('xl/worksheets/')) continue;
    const xml = await part(file),
      rows = [];
    for (const row of all(xml, 'row')) {
      const cells = [];
      for (const c of all(row, 'c')) {
        const prefix = (c.getAttribute('r') || '').match(/^[A-Z]+/i)?.[0] || '';
        let col = 0;
        for (const l of prefix.toUpperCase()) col = col * 26 + l.charCodeAt(0) - 64;
        col = col ? col - 1 : cells.length;
        if (col > 255) continue;
        const type = c.getAttribute('t'),
          val = all(c, 'v')[0]?.textContent || '';
        cells[col] = type === 's' ? strings[Number(val)] || '' : type === 'inlineStr' ? all(c, 't').map(x => x.textContent).join('') : val;
      }
      if (cells.some(Boolean)) rows.push(cells);
      if (rows.length > 12000) throw Error('單張表過長，請分學期匯入。');
    }
    if (rows.length) sheets.push({
      name: sheet.getAttribute('name') || '工作表',
      rows
    });
  }
  return sheets;
}
export async function fileTables(file) {
  if (!file?.size || file.size > 5 * 1024 * 1024) throw Error('請選擇 5 MB 內的修課檔。');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return xlsx(bytes);
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw Error('這是舊版二進位 XLS。請另存 XLSX，或選取有課名的表格，複製並貼上。');
  if (bytes[0] === 0x25 && bytes[1] === 0x50) throw Error('PDF 請複製含課名的表格再貼上，或改用試算表。');
  return pastedTables(decode(bytes));
}
