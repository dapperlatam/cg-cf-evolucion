const { cookie } = require('./_auth');
module.exports = (req, res) => {
  res.setHeader('Set-Cookie', cookie('', 0));
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ ok: true }));
};
