import { B, E, T, V, lead, sect, note, field, pick, checks, form, screen } from './ui.js';
import { pastedTables, fileTables, detect, namesFrom } from './course-import.js';
export function academic(u, desk) {
  const {
    s,
    go,
    render,
    say
  } = u;
  function choose(tables, i = null) {
    if (!tables?.length) throw Error('沒有讀到表格。請複製包含欄名和至少一門課的範圍。');
    s.courseTables = tables;
    s.courseIndex = i ?? Math.max(0, tables.findIndex(t => detect(t)));
    const t = tables[s.courseIndex],
      found = detect(t);
    s.courses = found ? namesFrom(t, found.col, found.start) : [];
    s.courseAuto = !!found;
    s.courseStart = found?.start || 0;
    s.courseCol = found?.col ?? 0;
    render();
  }
  function page() {
    const t = s.courseTables?.[s.courseIndex ?? 0],
      n = s.courses?.length || 0;
    let a = '';
    if (t) {
      if (s.courseTables.length > 1) a += form('courseSheet', pick('index', '選擇要匯入的工作表', s.courseTables.map((v, i) => [String(i), v.name]), String(s.courseIndex)), '查看工作表', 'book');
      const size = Math.max(0, ...t.rows.slice(0, 150).map(r => r.length)),
        start = s.courseStart || 0,
        example = t.rows[start] || [];
      if (!s.courseAuto || !n) a += note('無法自動辨認課名。請選課名所在的欄；其他欄位不會儲存。');
      a += '<details class="course-map"' + (!n ? ' open' : '') + '><summary>手動指定課名欄</summary>' + form('courseColumn', pick('col', '要讀取哪一欄？', Array.from({
        length: Math.min(size, 128)
      }, (_, i) => [String(i), '第 ' + (i + 1) + ' 欄 · ' + (example[i] || t.rows.find(r => r[i])?.[i] || '空欄').slice(0, 28)]), String(s.courseCol)) + field('start', '從第幾列開始讀？（含該列）', start + 1, 'number', {
        req: true,
        min: 1,
        limit: t.rows.length
      }), '更新預覽', 'book') + '</details>';
    }
    if (n) a += sect('找到 ' + n + ' 門課') + form('courseSave', checks('courses', '只勾選已修過、願意分享的課程', s.courses, s.courses), '加入交流卡', 'check');
    return screen('匯入已修課程', lead('我的交流卡　/　修課紀錄', '把修過的課帶進來', '檔案和成績留在瀏覽器裡；只儲存你勾選的課名。', true) + '<div class="note-card"><strong>從 iNCCU 取得修課表格</strong><p class="sub">登入校務系統，開啟自己的歷年成績或修課紀錄。複製包含課名欄的表格，或使用手邊的匯出檔。</p><a href="https://i.nccu.edu.tw/" target="_blank" rel="noopener noreferrer">開啟 iNCCU 校園入口 ↗</a></div>' + sect('貼上表格') + form('coursePaste', field('table', '從校務系統或 Excel 複製的內容', '', 'textarea', {
      req: true,
      ph: '學期　科目名稱　學分 …'
    }), '預覽貼上的課程', 'book') + sect('或選擇檔案') + form('courseFile', field('file', '修課檔案', '', 'file', {
      accept: '.csv,.tsv,.txt,.xlsx,.html,.htm,.xls',
      help: '支援 XLSX、CSV、TSV、HTML 表格，含 Big5。每份最多 5 MB。'
    }), '預覽檔案', 'book') + T('載入三門範例課', 'courseSample', [], 'book') + a);
  }
  return {
    page,
    actions: {
      courseSample() {
        choose(pastedTables('學期,科目名稱\n114,資料庫管理\n114,初級會計\n114,統計學'));
      }
    },
    forms: {
      coursePaste(b) {
        choose(pastedTables(b.table));
      },
      async courseFile(b) {
        choose(await fileTables(b.file));
      },
      courseSheet(b) {
        choose(s.courseTables, +b.index);
      },
      courseColumn(b) {
        const t = s.courseTables[s.courseIndex],
          start = Number(b.start) - 1,
          col = Number(b.col);
        if (!Number.isInteger(start) || start < 0 || start >= t.rows.length) throw Error('請選擇有效的起始列。');
        s.courses = namesFrom(t, col, start);
        s.courseAuto = false;
        s.courseStart = start;
        s.courseCol = col;
        if (!s.courses.length) throw Error('這一欄沒有課名，請檢查欄與起始列。');
        render();
      },
      courseSave(b, f) {
        const a = V(f, 'courses'),
          p = desk();
        if (!a.length) throw Error('請至少勾選一門課。');
        const next = [...p.tags];
        for (const n of a) if (!next.some(([k, v]) => k === '課程' && v.normalize('NFKC').toLowerCase() === n.normalize('NFKC').toLowerCase())) next.push(['課程', n]);
        if (next.length > 200) throw Error('分享標籤最多 200 個，請少選一些課。');
        const added = next.length - p.tags.length;
        p.tags = next;
        s.courseTables = null;
        s.courses = [];
        go('tags');
        say('新加入 ' + added + ' 門課；完成合作偏好後會儲存。');
      }
    }
  };
}
