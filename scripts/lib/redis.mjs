import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT_DIR } from './env.mjs';

export function isTcpOpen(host, port, timeoutMs = 700) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(Number(port), host);
  });
}

function findOnPath(names) {
  const dirs = String(process.env.PATH || '')
    .split(path.delimiter)
    .filter(Boolean);
  for (const dir of dirs) {
    for (const name of names) {
      const candidate = path.join(dir, name);
      try {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
      } catch {
        // Skip unreadable PATH entries
      }
    }
  }
  return null;
}

function locateRedisBinary(env) {
  if (env.REDIS_SERVER_PATH && fs.existsSync(env.REDIS_SERVER_PATH)) return env.REDIS_SERVER_PATH;
  return findOnPath(process.platform === 'win32' ? ['redis-server.exe'] : ['redis-server']);
}

/**
 * Starts an isolated local dev Redis instance in a dedicated project directory
 * (without loading any user-level redis.conf, disabling RDB/AOF persistence and
 * requiring REDIS_PASSWORD). Returns { spawned, child, stop() }.
 */
export async function ensureRedis(env) {
  const host = env.REDIS_HOST || '127.0.0.1';
  const port = Number(env.REDIS_PORT || 6379);
  if (await isTcpOpen(host, port)) {
    return { spawned: false, child: null, stop: async () => {} };
  }
  const bin = locateRedisBinary(env);
  if (!bin) {
    console.warn('[redis] 未找到 redis-server，后端将使用缓存/限流内存降级（不影响功能）。');
    return { spawned: false, child: null, stop: async () => {} };
  }
  const dir = path.join(ROOT_DIR, 'backend', 'data', 'redis-dev');
  fs.mkdirSync(dir, { recursive: true });
  const args = [
    '--port',
    String(port),
    '--bind',
    host,
    '--dir',
    dir,
    '--save',
    '',
    '--appendonly',
    'no',
    '--logfile',
    path.join(dir, 'redis-dev.log'),
  ];
  if (env.REDIS_PASSWORD) {
    args.push('--requirepass', env.REDIS_PASSWORD);
  }
  const child = spawn(bin, args, { stdio: 'ignore', windowsHide: true });
  const deadline = Date.now() + 10000;
  let ready = false;
  while (Date.now() < deadline) {
    if (await isTcpOpen(host, port)) {
      ready = true;
      break;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  if (!ready) {
    console.warn(
      '[redis] Redis 启动超时，后端将使用缓存/限流降级。日志见 backend/data/redis-dev/redis-dev.log',
    );
    try {
      child.kill();
    } catch {
      /* ignore */
    }
    return { spawned: false, child: null, stop: async () => {} };
  }
  return {
    spawned: true,
    child,
    stop: async () => {
      if (child && !child.killed) {
        child.kill();
      }
    },
  };
}
