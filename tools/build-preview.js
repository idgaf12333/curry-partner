import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seed } from '../server/seed.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  dir = path.join(root, 'design/filter-src');
const get = n => fs.readFileSync(path.join(dir, n), 'utf8'),
  compact = s => s.replace(/^export /gm, '');
const {
  base,
  colors,
  ink,
  wash
} = JSON.parse(get('drawings.json'));
const j = JSON.stringify,
  prefix = 'const DATA=' + j(seed().profiles) + '; const BASE=' + j(base) + '; const C=' + j(colors) + ';\n';
const main = prefix + compact(fs.readFileSync(path.join(root, 'shared/matching.js'), 'utf8')) + '\n' + compact(get('flow.js')) + '\n' + compact(get('draw.js')) + ';const COMPANION=' + j(Buffer.from(get('companion.html')).toString('base64')) + ';const WASH=' + j(wash) + ';\nconst INK=' + j(ink) + ';\n' + compact(get('client.js'));
const html = get('shell.html').replace('<!--SCRIPT-->', () => '<script>' + main.replace(/<\/script/gi, '<\\/script') + '</script>');
fs.writeFileSync(path.join(root, 'design/filter-preview.html'), html);
console.log('已重建 design/filter-preview.html');
