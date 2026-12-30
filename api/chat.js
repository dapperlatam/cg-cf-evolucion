// Marcador de posición: aquí se conectará el LLM más adelante.
const { readToken } = require('./_auth');
module.exports = (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (!readToken(req)) { res.statusCode = 401; return res.end('{}'); }
  res.statusCode = 501;
  res.end(JSON.stringify({ error: 'not_connected' }));
};
