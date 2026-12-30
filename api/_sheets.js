// Lectura en vivo del Google Sheet con una cuenta de servicio (solo lectura). Sin dependencias.
const crypto = require('crypto');
const { build } = require('./_build');
const SHEET_ID = process.env.SHEET_ID || '1OCL9Mjz5yYOKTD9etfZmVT6qkmReP2GltZIzAd3f12Q';
const TABS = { Fuentes: 'Fuentes', Medios: 'Medios', Paises: 'Países', Problemas: 'Problemas' };
const TTL = (+process.env.SHEET_CACHE_SECONDS || 300) * 1000; // 5 min por defecto

function credentials() {
  let j = null;
  if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) { try { j = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON); } catch { throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON no es un JSON válido'); } }
  const email = process.env.GOOGLE_CLIENT_EMAIL || (j && j.client_email), key = (process.env.GOOGLE_PRIVATE_KEY || (j && j.private_key) || '').replace(/\\n/g, '\n');
  if (!email || !key) throw new Error('not_configured');
  return { email, key };
}
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
async function token() {
  const { email, key } = credentials(), now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'RS256', typ: 'JWT' }), claim = b64({ iss: email, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const sig = crypto.createSign('RSA-SHA256').update(head + '.' + claim).sign(key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + sig }) });
  if (!r.ok) throw new Error('google_auth_' + r.status);
  return (await r.json()).access_token;
}
let cache = null;
async function liveData(force) {
  if (!force && cache && Date.now() - cache.t < TTL) return cache.v;
  const tk = await token();
  const qs = Object.values(TABS).map(n => 'ranges=' + encodeURIComponent(n)).join('&');
  const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values:batchGet?${qs}&valueRenderOption=FORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`, { headers: { Authorization: 'Bearer ' + tk } });
  if (!r.ok) throw new Error('sheets_' + r.status);
  const j = await r.json(), byName = {};
  j.valueRanges.forEach(v => { byName[v.range.split('!')[0].replace(/^'|'$/g, '')] = v.values || []; });
  const v = build(Object.fromEntries(Object.entries(TABS).map(([k, n]) => [k, byName[n] || []])));
  v.generated = new Date().toISOString().slice(0, 10); v.live = true; v.synced = new Date().toISOString();
  cache = { t: Date.now(), v }; return v;
}
module.exports = { liveData };
