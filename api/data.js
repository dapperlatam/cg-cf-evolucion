const fs = require('fs');
const path = require('path');
const { readToken } = require('./_auth');
const { liveData } = require('./_sheets');

module.exports = async (req, res) => {
  const s = readToken(req);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (!s) { res.statusCode = 401; return res.end(JSON.stringify({ error: 'unauthorized' })); }
  let data;
  try { data = await liveData(/[?&]fresh=1/.test(req.url || '')); }
  catch (e) { // sin credenciales o Google no responde: usa la copia incluida en data/data.json
    if (e.message !== 'not_configured') console.error('sheets:', e.message);
    data = { ...JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'data.json'), 'utf-8')), live: false };
  }
  res.end(JSON.stringify({ user: s.n, ...data }));
};
