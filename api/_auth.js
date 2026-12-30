const crypto = require('crypto');
const COOKIE = 'dapper_session';
const MAX_AGE = 60 * 60 * 12; // 12 horas

function secret() {
  return process.env.SESSION_SECRET || process.env.DASHBOARD_PASSWORD || '';
}
function b64(s) { return Buffer.from(s).toString('base64url'); }
function sign(p) { return crypto.createHmac('sha256', secret()).update(p).digest('base64url'); }

function makeToken(name) {
  const payload = b64(JSON.stringify({ n: name, e: Date.now() + MAX_AGE * 1000 }));
  return payload + '.' + sign(payload);
}
function readToken(req) {
  const m = (req.headers.cookie || '').match(new RegExp('(?:^|; )' + COOKIE + '=([^;]+)'));
  if (!m || !secret()) return null;
  const [payload, sig] = m[1].split('.');
  if (!payload || !sig) return null;
  const good = sign(payload);
  const a = Buffer.from(sig), b = Buffer.from(good);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return d.e > Date.now() ? d : null;
  } catch { return null; }
}
function cookie(value, maxAge) {
  const secure = process.env.NODE_ENV === 'development' ? '' : '; Secure';
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
function passwordOk(input) {
  const real = process.env.DASHBOARD_PASSWORD || '';
  if (!real) return false;
  const a = crypto.createHash('sha256').update(String(input)).digest();
  const b = crypto.createHash('sha256').update(real).digest();
  return crypto.timingSafeEqual(a, b);
}
module.exports = { makeToken, readToken, cookie, passwordOk, MAX_AGE };
