import { existsSync, mkdirSync, renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import net from 'node:net';
const root = fileURLToPath(new URL('../', import.meta.url)),
  src = path.join(root, 'data'),
  config = path.join(root, '.env');
if (existsSync(config)) process.loadEnvFile(config);
if (!process.argv.includes('--backup-first') || process.env.CURRY_MAIL_MODE === 'smtp') {
  console.error('此指令只用來重設課堂示範資料。');
  process.exit(1);
}
const port = Number(process.env.PORT || 4173);
const running = await new Promise(r => {
  const s = net.connect({
      port,
      host: '127.0.0.1'
    }),
    done = v => {
      s.destroy();
      r(v);
    };
  s.setTimeout(1200, () => done(true));
  s.once('connect', () => done(true));
  s.once('error', e => done(e.code !== 'ECONNREFUSED'));
});
if (running) {
  console.error('請先關閉服務，再執行備份與重設。');
  process.exit(1);
}
const files = ['campus.sqlite', 'campus.sqlite-wal', 'campus.sqlite-shm', 'campus.sqlite-journal'].filter(n => existsSync(path.join(src, n)));
if (!files.length) {
  console.log('還沒有需要重設的課堂資料。');
} else {
  const dst = path.join(root, 'demo-backups', new Date().toISOString().replace(/[:.]/g, '-'));
  mkdirSync(dst, {
    recursive: true
  });
  for (const n of files) renameSync(path.join(src, n), path.join(dst, n));
  console.log('示範資料已移至 ' + dst + '。重新啟動即可。');
}
