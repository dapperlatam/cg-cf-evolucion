const fs = require('fs');
const path = require('path');
const { readToken } = require('./_auth');

module.exports = (req, res) => {
  const s = readToken(req);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (!s) { res.statusCode = 401; return res.end(JSON.stringify({ error: 'unauthorized' })); }
  const data = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'data.json'), 'utf-8'));
  res.end(JSON.stringify({ user: s.n, ...data }));
};
