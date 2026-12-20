// Zero-dependency static server. node tools/serve.mjs [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), port = +(process.argv[2] || process.env.PORT || 5050);
const types = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', mp4: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf', wasm: 'application/wasm' };
http.createServer((req, res) => {
  if (req.url === '/favicon.ico') return res.writeHead(302, { location: '/assets/frisbee.png' }).end();
  let p = path.normalize(path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (p !== root && !p.startsWith(root + path.sep)) return res.writeHead(403).end();
  try { if (fs.statSync(p).isDirectory()) { if (!req.url.split('?')[0].endsWith('/')) return res.writeHead(301, { location: req.url.split('?')[0] + '/' }).end(); p = path.join(p, 'index.html'); }
    const st = fs.statSync(p), head = { 'content-type': types[path.extname(p).slice(1)] || 'application/octet-stream', 'cache-control': 'no-cache', 'last-modified': st.mtime.toUTCString(), 'accept-ranges': 'bytes' };
    if (req.headers['if-modified-since'] === head['last-modified']) return res.writeHead(304).end();
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
    if (m) { const a = +m[1], b = m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1; res.writeHead(206, { ...head, 'content-range': `bytes ${a}-${b}/${st.size}`, 'content-length': b - a + 1 }); return fs.createReadStream(p, { start: a, end: b }).pipe(res); }
    res.writeHead(200, { ...head, 'content-length': st.size }); fs.createReadStream(p).pipe(res);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Sixty Worlds -> http://localhost:${port}`));
