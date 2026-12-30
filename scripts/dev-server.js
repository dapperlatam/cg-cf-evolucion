// Servidor local que imita Vercel (estáticos + /api). Uso: npm run dev
const http = require('http'), fs = require('fs'), path = require('path');
const PUB = path.join(__dirname, '..', 'public');
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.png':'image/png' };
http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url.startsWith('/api/')) {
    const f = path.join(__dirname, '..', 'api', url.slice(5) + '.js');
    if (fs.existsSync(f) && !path.basename(f).startsWith('_')) return require(f)(req, res);
    res.statusCode = 404; return res.end();
  }
  let p = path.join(PUB, url === '/' ? 'index.html' : url);
  if (!p.startsWith(PUB) || !fs.existsSync(p)) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', types[path.extname(p)] || 'application/octet-stream');
  fs.createReadStream(p).pipe(res);
}).listen(3000, () => console.log('http://localhost:3000  (contraseña local: ' + (process.env.DASHBOARD_PASSWORD) + ')'));
