import crypto from 'node:crypto';
import { one, query } from './db.js';
import { hashSessionToken } from './auth.js';

export async function issueOtp(target, accountType, purpose) {
  const now = Date.now();
  const recent = await one('SELECT id, created_at FROM otp_codes WHERE target = ? AND purpose = ? ORDER BY created_at DESC LIMIT 1', [target, purpose]);
  if (recent && now - Number(recent.created_at) < 60000) {
    const wait = Math.max(1, Math.ceil((60000 - (now - Number(recent.created_at))) / 1000));
    throw new Error('验证码已发送，请 ' + wait + ' 秒后再试。');
  }
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await query('DELETE FROM otp_codes WHERE target = ? AND account_type = ? AND purpose = ?', [target, accountType, purpose]);
  await query('INSERT INTO otp_codes (target, channel, account_type, purpose, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)', [target, 'phone', accountType, purpose, hashSessionToken(code), now + 5 * 60 * 1000, now]);
  return code;
}

export async function consumeOtp(target, accountType, purpose, code) {
  const row = await one('SELECT * FROM otp_codes WHERE target = ? AND account_type = ? AND purpose = ? ORDER BY created_at DESC LIMIT 1', [target, accountType, purpose]);
  if (!row) throw new Error('请先获取验证码。');
  if (Number(row.expires_at) <= Date.now()) {
    await query('DELETE FROM otp_codes WHERE id = ?', [row.id]);
    throw new Error('验证码已过期，请重新获取。');
  }
  if (Number(row.attempts) >= 5) throw new Error('验证码错误次数过多，请重新获取。');
  if (row.code_hash !== hashSessionToken(String(code || ''))) {
    await query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [row.id]);
    throw new Error('验证码不正确。');
  }
  await query('DELETE FROM otp_codes WHERE id = ?', [row.id]);
  await query('DELETE FROM otp_codes WHERE target = ?', [target]);
}
