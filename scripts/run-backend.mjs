import path from 'node:path';
import { pathToFileURL } from 'node:url';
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

export async function startBackendProcess(extraEnv = {}, onExit) {
  const env = { ...jdkEnv(extraEnv), ...localTempEnv() };
  const redis = await ensureRedis(env);
  if (env.MYSQL_PASSWORD === undefined || env.MYSQL_PASSWORD === '') {
    console.warn(
      '[api] 警告：.env 中 MYSQL_PASSWORD 为空，Spring Boot 连接 MySQL 会失败，请先填写密码。',
    );
  }
  const mvn = resolveMavenCommand(env);
  const child = spawn(commandName(mvn), ['spring-boot:run'], {
    cwd: path.join(ROOT_DIR, 'backend'),
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  child.on('exit', (code) => {
    redis.stop();
    if (onExit) onExit(code);
  });
  return child;
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isDirectRun) {
  let currentChild = null;
  const shutdown = () => {
    if (currentChild) killTree(currentChild);
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  currentChild = await startBackendProcess({}, (code) => {
    currentChild = null;
    process.exit(code || 0);
  });
}
