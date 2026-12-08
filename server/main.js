import { makeServer } from './http.js';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const config = fileURLToPath(new URL('../.env', import.meta.url));
if (fs.existsSync(config)) process.loadEnvFile(config);
const n = Number(process.env.PORT || 4173);
if (!Number.isInteger(n) || n < 1 || n > 65535) {
  console.error('PORT 必須是 1 至 65535 的整數。');
  process.exit(2);
}
const {
  server
} = makeServer();
server.once('error', e => {
  console.error(e.code === 'EADDRINUSE' ? '這個連接埠正在使用中。請先關掉先前的程式或設定其他 PORT。' : e.message);
  process.exitCode = 1;
});
server.listen(n, '127.0.0.1', () => console.log('嘎哩伴讀：請用瀏覽器開啟 http://127.0.0.1:' + n + '  （Ctrl+C 停止）'));
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => server.close(() => process.exit(0)));
