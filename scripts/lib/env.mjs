import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export function loadDotEnv(filePath = path.join(ROOT_DIR, '.env')) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

export function getBaseEnv(overrides = {}) {
  return {
    ...process.env,
    ...loadDotEnv(),
    ...overrides,
  };
}

export function ensureProjectTempDir() {
  const dir = path.join(ROOT_DIR, '.cache', 'tmp');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function localTempEnv() {
  const env = {};
  if (process.platform === 'win32') {
    const tmp = ensureProjectTempDir();
    env.TMP = tmp;
    env.TEMP = tmp;
  }
  return env;
}

export function commandName(cmd) {
  if (process.platform !== 'win32') return cmd;
  if (cmd.endsWith('.cmd') || cmd.endsWith('.exe')) return cmd;
  if (cmd === 'npm' || cmd === 'npx' || cmd === 'mvn') return `${cmd}.cmd`;
  return cmd;
}

export function resolveMavenCommand(env = getBaseEnv()) {
  const home = env.MAVEN_HOME || env.M2_HOME || '';
  if (home) {
    const bin = path.join(home, 'bin', process.platform === 'win32' ? 'mvn.cmd' : 'mvn');
    if (fs.existsSync(bin)) return bin;
  }
  return 'mvn';
}

export function runCommand(cmd, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(commandName(cmd), args, {
      stdio: 'inherit',
      cwd: options.cwd || ROOT_DIR,
      env: options.env || getBaseEnv(),
      windowsHide: false,
      shell: process.platform === 'win32',
    });
    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (code === 0) resolve(0);
      else
        reject(
          Object.assign(new Error(`${cmd} exited with code ${code} (${signal || ''})`), {
            code: typeof code === 'number' ? code : 1,
          }),
        );
    });
  });
}

export function runSync(cmd, args, options = {}) {
  return spawnSync(commandName(cmd), args, {
    cwd: options.cwd || ROOT_DIR,
    env: options.env || getBaseEnv(),
    encoding: 'utf8',
    ...options,
  });
}

export function jdkEnv(overrides = {}) {
  const base = getBaseEnv(overrides);
  const javaHome = base.JAVA21_HOME || base.JAVA_HOME || '';
  const pathSep = process.platform === 'win32' ? ';' : ':';
  const env = { ...base };
  if (javaHome && fs.existsSync(path.join(javaHome, 'bin'))) {
    env.JAVA_HOME = javaHome;
    env.PATH = `${path.join(javaHome, 'bin')}${pathSep}${base.PATH || ''}`;
  }
  env.MAVEN_OPTS =
    `${base.MAVEN_OPTS || ''} -Dfile.encoding=UTF-8 -Dsun.stdout.encoding=UTF-8 -Dsun.stderr.encoding=UTF-8`.trim();
  return env;
}

/** Kills the child process and its entire descendant tree (Maven -> JVM / npm -> nuxi). */
export function killTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        child.kill('SIGTERM');
      }
    }
  } catch {
    try {
      child.kill('SIGKILL');
    } catch {
      /* already exited */
    }
  }
}
