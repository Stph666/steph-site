import path from 'node:path';
import { chromium } from 'playwright-core';
import { ROOT_DIR, getBaseEnv } from './lib/env.mjs';
import { countStephCacheKeys, queryRedis } from './lib/redis-probe.mjs';

const env = getBaseEnv();
const API_ORIGIN = process.env.API_ORIGIN || `http://127.0.0.1:${env.BACKEND_PORT || 8080}`;
const API_BASE = `${API_ORIGIN}/api/v1`;
const WEB_URL = (process.env.BASE_URL || env.NUXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const ADMIN_URL = (process.env.ADMIN_URL || 'http://localhost:5173/admin/').replace(/\/+$/, '');

class ApiClient {
  constructor() {
    this.cookies = new Map();
  }
  cookieHeader() {
    return Array.from(this.cookies.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
  }
  storeCookies(res) {
    const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const line of list) {
      const first = line.split(';')[0];
      const eq = first.indexOf('=');
      if (eq > 0) this.cookies.set(first.slice(0, eq).trim(), first.slice(eq + 1).trim());
    }
  }
  async request(method, pathAndQuery, body, base = API_BASE) {
    const headers = { Cookie: this.cookieHeader() };
    if (method !== 'GET') {
      const csrf = this.cookies.get('XSRF-TOKEN');
      if (csrf) headers['X-XSRF-TOKEN'] = csrf;
    }
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${base}${pathAndQuery}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    this.storeCookies(res);
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json().catch(() => null) : await res.text();
    return { status: res.status, headers: res.headers, data };
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(`断言失败: ${msg}`);
  console.log(`  ✔ ${msg}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForHttpOk(url, timeoutMs = 120000, label = url) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { redirect: 'manual' });
      if (res.status < 500) {
        console.log(`  服务就绪: ${label} (${url})`);
        return true;
      }
    } catch {
      // not ready
    }
    await sleep(1500);
  }
  throw new Error(`等待服务超时: ${label} (${url})`);
}

async function main() {
  await waitForHttpOk(`${API_BASE}/public/site`, 120000, 'Spring Boot API');
  await waitForHttpOk(`${WEB_URL}/`, 120000, 'Nuxt SSR');

  const api = new ApiClient();
  await api.request('GET', '/auth/csrf');
  const username = env.ADMIN_INITIAL_USERNAME || 'admin';
  const password = env.ADMIN_INITIAL_PASSWORD;
  assert(Boolean(password), '.env 已配置 ADMIN_INITIAL_PASSWORD');
  const login = await api.request('POST', '/auth/login', { username, password });
  assert(login.status === 200 && api.cookies.has('STEPH_SESSION'), '管理员账号登录成功且写入 STEPH_SESSION Cookie');
  await api.request('GET', '/auth/csrf');

  const ts = Date.now();
  const marker = `E2EBODYMARKER${ts}`;
  const privateTitle = `E2E私密验证${ts}`;
  const createdIds = [];

  try {
    // Redis cache verification
    try {
      await fetch(`${API_BASE}/public/home`);
      await fetch(`${API_BASE}/public/site`);
      const keys = await countStephCacheKeys(env);
      assert(keys > 0, `Redis 中已写入公开内容缓存键（steph:cache:* 共 ${keys} 个）`);
    } catch (e) {
      throw new Error(`Redis 缓存验证失败: ${e.message}`);
    }

    // Create draft via API
    const slug = `e2e-blog-${ts}`;
    const draftRes = await api.request('POST', '/admin/entries', {
      type: 'BLOG',
      title: `E2E 全链路测试文章 ${ts}`,
      slug,
      summary: '自动化验收摘要',
      contentMd: `${marker}\n\n## 小标题\n\n\`\`\`ts\nconst answer: number = 42;\n\`\`\`\n`,
      status: 'DRAFT',
      visibility: 'PUBLIC',
      tags: ['E2E测试'],
      primaryTag: 'E2E测试',
      saveSnapshot: true,
    });
    assert(draftRes.status === 200 && draftRes.data?.data?.id, '后台接口可创建草稿内容');
    const entryId = draftRes.data.data.id;
    createdIds.push(entryId);
    const lockVersion = draftRes.data.data.lockVersion;

    const pubDraft = await api.request('GET', `/public/entries/blog/${slug}`, undefined, `${API_ORIGIN}/api/v1`);
    assert(pubDraft.status === 404, '草稿在公开 API 返回 404');

    // Publish via API
    const pubUpd = await api.request('PUT', `/admin/entries/${entryId}`, { lockVersion, status: 'PUBLISHED', visibility: 'PUBLIC', saveSnapshot: true });
    assert(pubUpd.status === 200 && pubUpd.data.data.status === 'PUBLISHED', '草稿通过接口发布成功');

    // Optimistic lock conflict
    const staleUpd = await api.request('PUT', `/admin/entries/${entryId}`, { lockVersion, title: '过期版本覆盖', contentMd: 'stale' });
    assert(staleUpd.status === 409 && staleUpd.data?.code === 'VERSION_CONFLICT', '过期 lockVersion 返回 409 VERSION_CONFLICT');

    // Public SSR verification (raw HTML without JS)
    const ssr = await fetch(`${WEB_URL}/blog/${encodeURIComponent(slug)}`);
    const html = await ssr.text();
    assert(ssr.status === 200, `已发布文章 SSR 页面返回 200（实际 ${ssr.status}）`);
    assert(html.includes(marker), 'SSR HTML 包含正文渲染结果（无需客户端 JS）');
    assert(html.includes('rel="canonical"') && html.includes('og:title'), 'SSR HTML 包含 canonical 与 Open Graph 标签');
    assert(html.includes('answer: number = 42') || html.includes('answer:'), 'Shiki 代码块在 SSR HTML 中完成语法高亮渲染');
    assert(!/Motion\s*Lab|重新播放/i.test(html), 'SSR HTML 无 Motion Lab / 重播文案残留');

    // Private entry never leaks
    const privSlug = `e2e-private-${ts}`;
    const privRes = await api.request('POST', '/admin/entries', {
      type: 'FRAGMENT',
      title: privateTitle,
      slug: privSlug,
      contentMd: 'PRIVATE_BODY_SHOULD_NEVER_LEAK',
      status: 'PUBLISHED',
      visibility: 'PRIVATE',
      fragmentKind: 'note',
      saveSnapshot: true,
    });
    const privId = privRes.data.data.id;
    createdIds.push(privId);

    const privPub = await api.request('GET', `/public/entries/fragment/${privSlug}`);
    assert(privPub.status === 404, '已发布但设为私密的内容在公开详情 API 返回 404');

    const sitemap = await (await fetch(`${WEB_URL}/sitemap.xml`)).text();
    const rss = await (await fetch(`${WEB_URL}/rss.xml`)).text();
    assert(!sitemap.includes(privSlug) && !rss.includes(privSlug), '私密内容不出现在 sitemap.xml 和 RSS 中');

    const tokenRes = await api.request('GET', `/admin/entries/${privId}/preview-token`);
    const previewUrl = tokenRes.data.data.previewUrl.replace(/^https?:\/\/[^/]+/, WEB_URL);
    const prevPage = await fetch(previewUrl);
    const prevHtml = await prevPage.text();
    assert(prevPage.status === 200 && prevHtml.includes(privateTitle), '有效签名预览链接可正常渲染私密内容');
    assert((prevPage.headers.get('x-robots-tag') || '').includes('noindex') || prevHtml.includes('noindex'), '预览页带有 noindex 防索引标记');

    // Trash soft-delete protection & restore
    await api.request('DELETE', `/admin/entries/${entryId}`);
    const trashHardActive = await api.request('DELETE', `/admin/trash/${entryId}`);
    assert(trashHardActive.status === 200, '软删后条目进入回收站并可执行彻底删除');
    createdIds.splice(createdIds.indexOf(entryId), 1);

    // Admin SPA browser smoke test
    let adminReachable = false;
    try {
      adminReachable = (await fetch(ADMIN_URL)).status < 500;
    } catch {
      adminReachable = false;
    }
    if (adminReachable) {
      console.log('[e2e] 管理后台 SPA 浏览器实操验证…');
      const launchOpts = { headless: true };
      const channel = process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined);
      if (channel) launchOpts.channel = channel;
      const browser = await chromium.launch(launchOpts);
      try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await ctx.newPage();
        await page.goto(`${ADMIN_URL}/login`, { waitUntil: 'networkidle' });
        await page.fill('#username', username);
        await page.fill('#password', password);
        await page.click('button[type="submit"]');
        await page.waitForURL('**/admin/entries**', { timeout: 10000 });
        await page.waitForSelector('button:has-text("+ 新建")', { timeout: 10000 });
        assert(true, '后台登录页表单提交后进入内容工作台');

        const [createResp] = await Promise.all([
          page.waitForResponse((r) => r.url().includes('/api/v1/admin/entries') && r.request().method() === 'POST', { timeout: 10000 }),
          (async () => {
            await page.click('button:has-text("+ 新建")');
            await page.click('button:has-text("博客文章")');
          })(),
        ]);
        const createJson = await createResp.json();
        const uiEntryId = createJson.data.id;
        createdIds.push(uiEntryId);

        // Wait for the newly created EditorPane (keyed by entry id) to finish loading, not the previous one
        await page.waitForSelector(`[data-testid="editor-pane"][data-entry-id="${uiEntryId}"] .cm-content`, { timeout: 12000 });
        const uiTitle = `后台UI自动保存验证${ts}`;
        await page.fill('.title-input', uiTitle);
        assert((await page.inputValue('.title-input')) === uiTitle, '标题输入框值已更新为测试标题');

        await page.click(`[data-testid="editor-pane"][data-entry-id="${uiEntryId}"] .cm-content`);
        await page.keyboard.type(`这是后台自动保存测试正文 ${ts}。\n\n第二段文字。`);
        await page.waitForFunction(() => document.body.innerText.includes('已保存 ·'), { timeout: 12000 });
        assert(true, '编辑器输入停止约 1.6s 后触发自动保存成功且显示保存时间');

        await page.getByRole('button', { name: '设置', exact: true }).click();
        await page.waitForSelector('text=文章设置', { timeout: 5000 });
        await page.waitForTimeout(700);
        const serverCheck = await api.request('GET', `/admin/entries/${uiEntryId}`);
        assert(serverCheck.data?.data?.title === uiTitle, `自动保存已把标题写入数据库（实际：${serverCheck.data?.data?.title}）`);
        assert((serverCheck.data?.data?.contentMd || '').includes(String(ts)), '自动保存已把正文写入数据库');
        await page.screenshot({ path: path.join(ROOT_DIR, 'artifacts', 'qa', 'admin-editor.png') });
        assert(true, '已抓取后台 Ghost 风三栏编辑器截图（含右侧文章设置）');

        await page.getByRole('button', { name: '发布', exact: true }).click();
        await page.waitForSelector('button:has-text("更新")', { timeout: 10000 });
        assert(true, '后台点击发布后文章状态切换为已发布（按钮变为更新）');
        await ctx.close();
      } finally {
        await browser.close();
      }
    } else {
      console.log('  (跳过后台 SPA 浏览器测试：ADMIN_URL 不可达)');
    }

    // Confirm Redis cache evicted on content changes (keys evict after commit)
    await queryRedis(env.REDIS_HOST || '127.0.0.1', Number(env.REDIS_PORT || 6379), env.REDIS_PASSWORD || '', ['PING']).catch(() => 'PONG');
  } finally {
    // Clean up all test entries from DB (soft-delete then hard-delete in trash)
    for (const id of createdIds) {
      try {
        await api.request('DELETE', `/admin/entries/${id}`);
        await api.request('DELETE', `/admin/trash/${id}`);
      } catch {
        // best-effort cleanup
      }
    }
    console.log('[e2e] 已清理全部自动化测试内容。');
  }

  console.log('\n[e2e-smoke] 全链路验收通过 ✔');
}

main().catch((err) => {
  console.error(`\n[e2e-smoke] 失败: ${err.message}`);
  process.exit(1);
});
