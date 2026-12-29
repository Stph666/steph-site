import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from './lib/env.mjs';

const distDir = path.resolve(process.argv.includes('--dist')
  ? process.argv[process.argv.indexOf('--dist') + 1]
  : path.join(ROOT_DIR, 'apps', 'admin', 'dist'));
const port = Number(process.env.PORT || (process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : 4173));
const apiTarget = new URL(process.env.API_PROXY_TARGET || 'http://127.0.0.1:8080');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function proxyToBackend(req, res) {
  const isHttps = apiTarget.protocol === 'https:';
  const lib = isHttps ? https : http;
  const headers = { ...req.headers, host: apiTarget.host };
  // Act as a server-side reverse proxy: present same-origin Origin to the API so CORS does not reject proxied writes.
  if (headers.origin) headers.origin = apiTarget.origin;
  delete headers['accept-encoding'];

  const upstream = lib.request(
    {
      protocol: apiTarget.protocol,
      hostname: apiTarget.hostname,
      port: apiTarget.port || (isHttps ? 443 : 80),
      method: req.method,
      path: req.url,
      headers,
    },
    (upRes) => {
      res.writeHead(upRes.statusCode || 502, upRes.headers);
      upRes.pipe(res);
    },
  );
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 'BAD_GATEWAY', message: 'Backend unreachable' }));
  });
  req.pipe(upstream);
}

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error(`[serve-admin] 未找到 ${distDir}/index.html，请先执行 npm run build:admin`);
  process.exit(1);
}

http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

  if (urlPath.startsWith('/api/') || urlPath.startsWith('/uploads/')) {
    proxyToBackend(req, res);
    return;
  }

  if (urlPath === '/admin') {
    res.writeHead(301, { Location: '/admin/' });
    res.end();
    return;
  }
  if (!urlPath.startsWith('/admin/')) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const rel = urlPath.slice('/admin/'.length);
  const safePath = path.resolve(distDir, rel || 'index.html');
  const filePath = safePath.startsWith(distDir) && fs.existsSync(safePath) && fs.statSync(safePath).isFile()
    ? safePath
    : path.join(distDir, 'index.html');
  const ext = path.extname(filePath).toLowerCase();
  const cacheControl = ext === '.html' ? 'no-cache' : 'public, max-age=3600';
  res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': cacheControl });
  fs.createReadStream(filePath).pipe(res);
}).listen(port, '0.0.0.0', () => {
  console.log(`[serve-admin] 后台静态产物与 API 代理服务已启动: http://127.0.0.1:${port}/admin/ (API -> ${apiTarget.origin})`);
});
