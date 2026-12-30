import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  ROOT_DIR,
  commandName,
  jdkEnv,
  killTree,
  localTempEnv,
  resolveMavenCommand,
} from './lib/env.mjs';
import { ensureRedis } from './lib/redis.mjs';

const LOG_DIR = path.join(ROOT_DIR, '.cache', 'dev-logs');
fs.mkdirSync(LOG_DIR, { recursive: true });

const running = new Set();
let shuttingDown = false;
let redisInfo = null;

function writePidFile() {
  fs.writeFileSync(
    path.join(LOG_DIR, 'dev.pid'),
    JSON.stringify([process.pid, ...[...running].map((c) => c.pid)]),
    'utf8',
  );
}

function spawnProc(name, command, args, env, cwd = ROOT_DIR, useShell = false) {
  const out = fs.createWriteStream(path.join(LOG_DIR, `${name}.log`), { flags: 'a' });
  const child = spawn(command, args, {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    shell: useShell,
  });
  child.stdout.pipe(out);
  child.stderr.pipe(out);
  child.stdout.on('data', (d) => process.stdout.write(`[${name}] ${d}`));
  child.stderr.on('data', (d) => process.stdout.write(`[${name}] ${d}`));
  child.on('error', (err) => {
    console.error(`[${name}] 启动失败：${err.message}`);
  });
  running.add(child);
  writePidFile();
  child.on('exit', (code) => {
    running.delete(child);
    writePidFile();
    if (!shuttingDown) {
      console.error(
        `[${name}] ${name === 'web' ? '前端' : '后端'}进程意外退出（code=${code}），正在清理其余开发进程。请查看上方日志。`,
      );
      shutdown(code || 1);
    }
  });
  return child;
}

async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of [...running]) killTree(child);
  if (redisInfo?.spawned) await redisInfo.stop();
  fs.rmSync(path.join(LOG_DIR, 'dev.pid'), { force: true });
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

const baseEnv = { ...jdkEnv(), ...localTempEnv() };
const env = {
  ...baseEnv,
  NUXT_API_INTERNAL:
    baseEnv.NUXT_API_INTERNAL || `http://127.0.0.1:${baseEnv.BACKEND_PORT || 8080}`,
};
redisInfo = await ensureRedis(env);
if (redisInfo.spawned)
  console.log(`[dev] 已在隔离目录启动本地 Redis（端口 ${env.REDIS_PORT || 6379}）`);
if (env.MYSQL_PASSWORD === undefined || env.MYSQL_PASSWORD === '') {
  console.warn(
    '[api] 警告：.env 中 MYSQL_PASSWORD 为空，Spring Boot 连接 MySQL 会失败，请先填写密码。',
  );
}

const mvn = resolveMavenCommand(env);
spawnProc(
  'api',
  commandName(mvn),
  ['spring-boot:run'],
  env,
  path.join(ROOT_DIR, 'backend'),
  process.platform === 'win32',
);

const webPort = String(env.WEB_PORT || 3000);
// Nuxt 3 的 CLI 包名在不同版本可能是 @nuxt/cli 或 nuxi（可执行文件均为 bin/nuxi.mjs）。
const nuxiCandidates = [
  path.join(ROOT_DIR, 'node_modules', '@nuxt', 'cli', 'bin', 'nuxi.mjs'),
  path.join(ROOT_DIR, 'node_modules', 'nuxi', 'bin', 'nuxi.mjs'),
  path.join(ROOT_DIR, 'apps', 'web', 'node_modules', '@nuxt', 'cli', 'bin', 'nuxi.mjs'),
  path.join(ROOT_DIR, 'apps', 'web', 'node_modules', 'nuxi', 'bin', 'nuxi.mjs'),
];
const nuxiBin = nuxiCandidates.find((candidate) => fs.existsSync(candidate));

if (nuxiBin) {
  spawnProc(
    'web',
    process.execPath,
    [nuxiBin, 'dev', '--host', '0.0.0.0', '--port', webPort],
    env,
    path.join(ROOT_DIR, 'apps', 'web'),
  );
} else {
  spawnProc(
    'web',
    commandName('npm'),
    ['run', 'dev:raw', '--workspace=@steph/web'],
    env,
    ROOT_DIR,
    process.platform === 'win32',
  );
}

console.log('正在启动统一全栈开发环境：');
console.log(
  `  公共门户与写作台 : http://localhost:${webPort}/  （工作台入口 /admin，登录 /login）`,
);
console.log(`  后端 API         : http://localhost:${env.BACKEND_PORT || 8080}/api/v1/public/site`);
console.log(`  日志目录         : ${LOG_DIR} （Ctrl+C 停止全部服务）`);
