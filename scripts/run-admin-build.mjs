import { ROOT_DIR, getBaseEnv, localTempEnv, runCommand } from './lib/env.mjs';

try {
  await runCommand('npm', ['run', 'build', '--workspace=@steph/admin'], {
    cwd: ROOT_DIR,
    env: { ...getBaseEnv(), ...localTempEnv() },
  });
} catch (err) {
  process.exitCode = typeof err.code === 'number' ? err.code : 1;
}
