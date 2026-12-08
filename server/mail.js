import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
const msg = (text, status = 400) => Object.assign(new Error(text), {
  status
});
const domain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const address = /^[a-z0-9][a-z0-9._+-]{0,63}@(?:[a-z0-9-]+\.)+[a-z0-9-]+$/i;
export function mailSettings(env = process.env) {
  const mode = (env.CURRY_MAIL_MODE || 'demo').trim();
  if (!['demo', 'smtp'].includes(mode)) throw Error('CURRY_MAIL_MODE 請設為 demo 或 smtp。');
  if (mode === 'demo') return {
    mode
  };
  const host = (env.SMTP_HOST || '').trim(),
    port = Number(env.SMTP_PORT || 587),
    from = (env.SMTP_FROM || '').trim(),
    domains = (env.CURRY_SCHOOL_DOMAINS || '').toLowerCase().split(',').map(v => v.trim()).filter(Boolean);
  if (!/^(?:localhost|[a-z0-9.-]+)$/i.test(host) || !Number.isInteger(port) || port < 1 || port > 65535 || !address.test(from) || !domains.length || domains.some(d => !domain.test(d) || /^(edu|edu\.tw)$/.test(d) || d.endsWith('.example'))) throw Error('真實寄信模式需要有效的 SMTP_HOST、SMTP_PORT、SMTP_FROM 與 CURRY_SCHOOL_DOMAINS（校方網域）。');
  const tls = (env.SMTP_TLS || (port === 465 ? 'implicit' : 'starttls')).trim();
  if (!['implicit', 'starttls'].includes(tls)) throw Error('SMTP_TLS 只接受 implicit 或 starttls。');
  if (!!env.SMTP_USER !== !!env.SMTP_PASS) throw Error('SMTP_USER 與 SMTP_PASS 需同時填寫。');
  return {
    mode,
    host,
    port,
    from,
    domains,
    tls,
    user: env.SMTP_USER || '',
    password: env.SMTP_PASS || '',
    ca: env.SMTP_CA_FILE || ''
  };
}
export function schoolAddress(email, config) {
  const value = String(email ?? '').trim().toLowerCase(),
    d = value.split('@')[1];
  if (value.length > 120 || !address.test(value)) throw msg('請輸入有效的學校信箱。');
  if (config.mode === 'demo') {
    if (!d.endsWith('.example')) throw msg('這台目前使用課堂信箱，請用 @demo.example 測試；真實學校信箱需要開啟校園寄信模式。');
  } else if (!config.domains.some(x => d === x || d.endsWith('.' + x))) throw msg('請使用這些學校網域的信箱：' + config.domains.join('、') + '。');
  return value;
}
const quote = value => {
  value = String(value);
  if (/[\r\n\0]/.test(value)) throw Error('寄件設定不能包含換行。');
  return '"' + value.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
};
export async function sendSchoolMail(config, {
  email,
  code,
  kind
}) {
  const recipient = schoolAddress(email, config);
  if (config.mode !== 'smtp' || !/^\d{6}$/.test(code)) throw Error('信件設定不正確。');
  const subject = kind === 'reset' ? '重設密碼' : '驗證學校信箱',
    text = '嘎哩伴讀｜' + subject + '\n\n你的六位數驗證碼：' + code + '\n有效時間 10 分鐘。如果不是你操作，請忽略這封信。';
  const payload = ['From: ' + config.from, 'To: ' + recipient, 'Date: ' + new Date().toUTCString(), 'Message-ID: <' + randomUUID() + '@' + config.from.split('@')[1] + '>', 'Subject: =?UTF-8?B?' + Buffer.from('嘎哩伴讀｜' + subject).toString('base64') + '?=', 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', ...Buffer.from(text).toString('base64').match(/.{1,76}/g), ''].join('\r\n');
  const dir = await mkdtemp(path.join(tmpdir(), 'curry-mail-'));
  try {
    const file = path.join(dir, 'outgoing.eml');
    await writeFile(file, payload, {
      mode: 0o600
    });
    const scheme = config.tls === 'implicit' ? 'smtps' : 'smtp';
    const args = ['silent', 'ssl-reqd', 'connect-timeout = 6', 'max-time = 18', 'proto = "=smtp,smtps"', 'url = ' + quote(scheme + '://' + config.host + ':' + config.port), 'mail-from = ' + quote(config.from), 'mail-rcpt = ' + quote(recipient), 'upload-file = ' + quote(file)];
    if (config.user) args.push('user = ' + quote(config.user + ':' + config.password));
    if (config.ca) args.push('cacert = ' + quote(config.ca));
    await new Promise((ok, no) => {
      const proc = spawn(process.platform === 'win32' ? 'curl.exe' : 'curl', ['--disable', '--config', '-'], {
        stdio: ['pipe', 'ignore', 'ignore'],
        windowsHide: true
      });
      proc.stdin.on('error', () => {});
      proc.on('error', () => no(msg('無法啟動 curl 寄信工具。請檢查電腦的 curl 是否支援 SMTP。', 503)));
      proc.on('close', n => n === 0 ? ok() : no(msg('信件未寄出。請檢查寄件設定與網路，再回登入頁重新取得驗證碼。', 503)));
      proc.stdin.end(args.join('\n') + '\n');
    });
  } finally {
    await rm(dir, {
      recursive: true,
      force: true
    });
  }
}
