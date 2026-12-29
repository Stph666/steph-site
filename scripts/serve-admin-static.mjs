import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from './lib/env.mjs';

const distDir = path.resolve(process.argv.includes('--dist')
  ? process.argv[process.argv.indexOf('--dist') + 1]
  : path.join(ROOT_DIR, 'apps', 'admin', 'dist'));
const port = Number(process.env.PORT || (process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : 4173));

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error(`[serve-admin] 未找到 ${distDir}/index.html，请先执行 npm run build:admin`);
  process.exit(1);
}

http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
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
  let filePath = safePath.startsWith(distDir) && fs.existsSync(safePath) && fs.statSync(safePath).isFile()
    ? safePath
    : path.join(distDir, 'index.html');
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}).listen(port, '0.0.0.0', () => {
  console.log(`[serve-admin] 后台静态产物服务已启动: http://127.0.0.1:${port}/admin/`);
});
