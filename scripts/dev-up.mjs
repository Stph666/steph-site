import { spawn } from 'node:child_process';
import readline from 'node:readline';
import path from 'node:path';
import { ROOT_DIR, getBaseEnv, killTree } from './lib/env.mjs';

const env = getBaseEnv();

console.log('============================================================');
console.log('  Steph 全栈开发环境启动中（Monorepo）');
console.log('  - Spring Boot API : http://localhost:' + (env.BACKEND_PORT || 8080));
console.log('  - Nuxt 公共门户   : http://localhost:3000');
console.log('  - Vue 管理后台    : http://localhost:5173/admin/');
console.log('  按 Ctrl+C 停止全部服务');
console.log('============================================================');
if (!env.MYSQL_PASSWORD) {
  console.warn('[dev] 提醒：本地 .env 里 MYSQL_PASSWORD 为空，后端会因连不上 MySQL 退出；前端仍可启动预览界面。');
}

const children = [];
let shuttingDown = false;

function spawnTagged(label, args, tagColor, cwd = ROOT_DIR, extraEnv = {}) {
  const child = spawn(process.execPath, args, {
    cwd,
    env: { ...env, ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  children.push(child);
  const tag = `[${label}]`;
  for (const stream of [child.stdout, child.stderr]) {
    const rl = readline.createInterface({ input: stream });
    rl.on('line', (line) => {
      if (line.trim()) process.stdout.write(`${tag} ${line}\n`);
    });
  }
  child.on('exit', (code) => {
    process.stdout.write(`${tag} 进程退出 (code=${code})\n`);
    if (!shuttingDown && label === 'api') {
      console.warn('[dev] 后端进程退出。如提示密码错误或数据库连接失败，请检查 .env 的 MYSQL_PASSWORD。');
    }
  });
  return child;
}

import { createRequire } from 'node:module';

function resolveViteBin() {
  const requireFromAdmin = createRequire(path.join(ROOT_DIR, 'apps', 'admin', 'package.json'));
  try {
    return requireFromAdmin.resolve('vite/bin/vite.js');
  } catch {
    return path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  }
}

spawnTagged('api', [path.join(ROOT_DIR, 'scripts', 'run-backend.mjs')], 'api');
spawnTagged('web', [path.join(ROOT_DIR, 'scripts', 'run-web-dev.mjs')], 'web');
spawnTagged('admin', [resolveViteBin(), '--host', '0.0.0.0', '--port', '5173'], 'admin', path.join(ROOT_DIR, 'apps', 'admin'));

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const c of children) killTree(c);
  setTimeout(() => process.exit(code), 300).unref();
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
