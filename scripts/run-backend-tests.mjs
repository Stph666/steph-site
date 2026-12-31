import path from 'node:path';
import { ROOT_DIR, jdkEnv, resolveMavenCommand, localTempEnv, runCommand } from './lib/env.mjs';
import { ensureRedis } from './lib/redis.mjs';

const env = {
  ...jdkEnv(),
  ...localTempEnv(),
  RUN_DB_TESTS: 'true',
  MYSQL_DATABASE: 'steph_site_test',
};
const mvnCmd = resolveMavenCommand(env);

console.log(
  '[backend-test] 使用独立测试库 steph_site_test 运行 Spring Boot 单元测试与数据库集成测试…',
);
const redis = await ensureRedis(env);
try {
  await runCommand(mvnCmd, ['test'], {
    cwd: path.join(ROOT_DIR, 'backend'),
    env,
  });
  console.log('[backend-test] 全部测试通过 ✔');
} catch (err) {
  process.exitCode = typeof err.code === 'number' ? err.code : 1;
} finally {
  await redis.stop();
}
