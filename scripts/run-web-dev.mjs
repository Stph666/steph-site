import { ROOT_DIR, getBaseEnv, localTempEnv, runCommand } from './lib/env.mjs';

const env = {
  ...getBaseEnv(),
  ...localTempEnv(),
  NUXT_API_INTERNAL:
    process.env.NUXT_API_INTERNAL || getBaseEnv().NUXT_API_INTERNAL || 'http://127.0.0.1:8080',
};

try {
  await runCommand('npm', ['run', 'dev:raw', '--workspace=@steph/web'], { cwd: ROOT_DIR, env });
} catch (err) {
  process.exitCode = typeof err.code === 'number' ? err.code : 1;
}
