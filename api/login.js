const { makeToken, cookie, passwordOk, MAX_AGE } = require('./_auth');

async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  for await (const c of req) raw += c;
  try { return JSON.parse(raw); } catch { return {}; }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
  const { name, password } = await body(req);
  const clean = String(name || '').trim().slice(0, 60);
  if (!clean || !passwordOk(password || '')) {
    await new Promise(r => setTimeout(r, 600)); // frena intentos repetidos
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ ok: false }));
  }
  res.setHeader('Set-Cookie', cookie(makeToken(clean), MAX_AGE));
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ ok: true, name: clean }));
};
