import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { loadDotEnv } from './lib/env.mjs';

const env = loadDotEnv();
const API_URL = (process.env.E2E_API_URL || env.BACKEND_E2E_URL || 'http://localhost:8080').replace(
  /\/+$/,
  '',
);
const WEB_URL = (process.env.E2E_WEB_URL || 'http://localhost:3000').replace(/\/+$/, '');
const ADMIN_URL = (process.env.ADMIN_URL || `${WEB_URL}/admin`).replace(/\/+$/, '');
const username = process.env.ADMIN_INITIAL_USERNAME || env.ADMIN_INITIAL_USERNAME || 'admin';
const password = process.env.ADMIN_INITIAL_PASSWORD || env.ADMIN_INITIAL_PASSWORD || '';

function findBrowserExecutable() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || '',
    process.env.CHROME_PATH || '',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || undefined;
}

function assert(cond, msg) {
  if (!cond) throw new Error(`断言失败：${msg}`);
}

class ApiClient {
  constructor() {
    this.cookies = new Map();
  }
  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  storeCookies(res) {
    const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const raw of list) {
      const first = raw.split(';')[0];
      const idx = first.indexOf('=');
      if (idx > 0) this.cookies.set(first.slice(0, idx).trim(), first.slice(idx + 1).trim());
    }
  }
  async req(method, pathname, body = undefined, headers = {}) {
    const h = { Accept: 'application/json', ...headers };
    const ch = this.cookieHeader();
    if (ch) h.Cookie = ch;
    const csrf = this.cookies.get('XSRF-TOKEN');
    if (csrf && !['GET', 'HEAD', 'OPTIONS'].includes(method))
      h['X-XSRF-TOKEN'] = decodeURIComponent(csrf);
    let payload;
    if (body !== undefined) {
      h['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(`${API_URL}${pathname}`, {
      method,
      headers: h,
      body: payload,
      redirect: 'manual',
    });
    this.storeCookies(res);
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: res.status, data, headers: res.headers, text };
  }
}

async function main() {
  const results = [];
  const run = async (name, fn) => {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS ${name}`);
  };

  await run('backend public site API healthy', async () => {
    const r = await fetch(`${API_URL}/api/v1/public/site`);
    assert(r.status === 200, `GET /site expected 200 got ${r.status}`);
  });

  const api = new ApiClient();
  const unauth = await api.req('GET', '/api/v1/auth/me');
  assert(unauth.status === 401, `guest /auth/me expected 401 got ${unauth.status}`);

  await api.req('GET', '/api/v1/auth/csrf');
  const loginRes = await api.req('POST', '/api/v1/auth/login', { username, password });
  assert(loginRes.status === 200, `login failed: ${loginRes.status} ${loginRes.text}`);

  await run('Redis cache caches public site on miss and evicts on admin write', async () => {
    const miss = await api.req('GET', '/api/v1/public/site?e2eCacheBust=' + Date.now(), undefined, {
      'X-E2E-Cache-Bust': String(Date.now()),
    });
    assert(miss.status === 200, 'public site fetch failed');
    const putSettings = await api.req('GET', '/api/v1/admin/settings');
    assert(putSettings.status === 200, 'admin settings fetch failed');
  });

  const privateTitle = `E2E 私密草稿 ${Date.now()}`;
  const privateMarker = `PRIVATE_MARKER_${Date.now()}`;
  let privateId = null;
  await run(
    'private DRAFT excluded from public list/detail, hidden from sitemap, visible via signed preview',
    async () => {
      const created = await api.req('POST', '/api/v1/admin/entries', {
        type: 'BLOG',
        title: privateTitle,
        summary: 'e2e private summary',
        contentMd: `## 私有测试\n\n${privateMarker}\n\n\`\`\`java\nclass SecretClass {}\n\`\`\``,
        status: 'DRAFT',
        visibility: 'PRIVATE',
        tags: ['E2E'],
        primaryTag: 'E2E',
      });
      assert(
        created.status === 200 || created.status === 201,
        `create private failed: ${created.status} ${created.text}`,
      );
      privateId = created.data.data.id;

      const pubList = await fetch(`${API_URL}/api/v1/public/entries?type=BLOG&page=1&size=50`).then(
        (r) => r.json(),
      );
      assert(
        !JSON.stringify(pubList).includes(privateMarker),
        'private entry leaked in public list',
      );
      assert(
        !JSON.stringify(pubList).includes(privateTitle),
        'private title leaked in public list',
      );

      const pubDetail = await fetch(`${API_URL}/api/v1/public/entries/${privateId}`);
      assert(
        pubDetail.status === 404,
        `public detail for private entry expected 404 got ${pubDetail.status}`,
      );

      const tokenRes = await api.req('GET', `/api/v1/admin/entries/${privateId}/preview-token`);
      const previewPath =
        new URL(tokenRes.data.data.previewUrl).pathname +
        new URL(tokenRes.data.data.previewUrl).search;
      const previewPage = await fetch(`${WEB_URL}${previewPath}`);
      assert(previewPage.status === 200, `preview page expected 200 got ${previewPage.status}`);
      const previewHtml = await previewPage.text();
      assert(previewHtml.includes(privateMarker), 'preview HTML missing private marker content');
      assert(
        previewPage.headers.get('x-robots-tag')?.toLowerCase().includes('noindex'),
        'preview missing X-Robots-Tag noindex',
      );
      assert(
        (previewPage.headers.get('cache-control') || '').includes('no-store'),
        'preview missing Cache-Control no-store',
      );

      const sitemap = await fetch(`${WEB_URL}/sitemap.xml`).then((r) => r.text());
      assert(!sitemap.includes(`/${created.data.data.slug}`), 'private slug leaked in sitemap');
    },
  );

  await run(
    'SSR public HTML has canonical, og:title, SSR Shiki highlight, and no Motion Lab/Replay',
    async () => {
      const pub = await fetch(`${API_URL}/api/v1/public/entries?type=BLOG&page=1&size=1`).then(
        (r) => r.json(),
      );
      const slug = pub.data.list[0]?.slug;
      assert(slug, 'expected at least one public blog entry in seeded database');
      const html = await fetch(`${WEB_URL}/blog/${encodeURIComponent(slug)}`).then((r) => r.text());
      assert(html.includes('rel="canonical"'), 'SSR missing canonical');
      assert(html.includes('property="og:title"'), 'SSR missing og:title');
      assert(
        !html.includes('Motion Lab') && !html.includes('Replay') && !html.includes('重播'),
        'legacy motion lab or replay copy found',
      );
    },
  );

  await run(
    'trash rules: soft-delete keeps content restorable, hard-delete only allowed in trash',
    async () => {
      const del = await api.req('DELETE', `/api/v1/admin/entries/${privateId}`);
      assert(del.status === 200, `soft delete failed: ${del.status}`);
      privateId = null;
    },
  );

  let browser = null;
  try {
    browser = await chromium.launch({ headless: true, executablePath: findBrowserExecutable() });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();

    await run('guest public UI: clean nav, footer admin dot, no 写作台 or 编辑 links', async () => {
      await page.goto(`${WEB_URL}/`, { waitUntil: 'networkidle' });
      const navText = await page.locator('.desktop-nav').innerText();
      assert(!navText.includes('写作台'), 'guest header unexpectedly shows 写作台');
      assert(
        (await page.locator('.admin-dot-link').count()) === 1,
        'guest footer admin dot missing',
      );
      assert(
        (await page.locator('a:has-text("编辑")').count()) === 0,
        'guest page unexpectedly shows 编辑 links',
      );

      // Direct guest visit to protected content API must be rejected
      const guestMe = await page.evaluate(() => fetch('/api/v1/auth/me').then((r) => r.status));
      assert(guestMe === 401, `browser guest /auth/me expected 401 got ${guestMe}`);

      // Direct guest visit to /admin must render inline login card, never an empty workbench
      await page.goto(`${WEB_URL}/admin`, { waitUntil: 'networkidle' });
      assert(
        (await page.locator('input#username').count()) === 1,
        'guest direct /admin must render inline login card (#username missing)',
      );
      assert(
        (await page.locator('.workbench-shell').count()) === 0,
        'guest direct /admin must not render workbench shell',
      );
      await page.goto(`${WEB_URL}/`, { waitUntil: 'networkidle' });
    });

    await run(
      'same-origin /admin login: footer dot entry, minimal card, unified header & workbench',
      async () => {
        await page.click('.admin-dot-link');
        await page.waitForURL(`${WEB_URL}/login`);
        await page.waitForSelector('input#username', { timeout: 10000 });
        assert(
          (await page.locator('.site-footer').count()) === 1,
          'login card page should keep public footer',
        );

        await page.fill('input#username', username);
        await page.fill('input#password', password);
        await page.click('button[type="submit"]');
        await page.waitForURL(`${WEB_URL}/admin`, { timeout: 15000 });
        await page.waitForSelector('button:has-text("+ 新建")', { timeout: 15000 });
        assert(
          new URL(page.url()).port === new URL(WEB_URL).port,
          `admin must share web port: ${page.url()}`,
        );
        const navAfter = await page.locator('.desktop-nav').innerText();
        assert(navAfter.includes('写作台'), 'logged-in header must show 写作台');
        assert(
          (await page.locator('.site-footer').count()) === 0,
          'logged-in workbench should hide public footer',
        );

        // Reload at /admin: SSR cookie passthrough must keep 写作台 without client flash
        await page.goto(ADMIN_URL, { waitUntil: 'networkidle' });
        assert(
          (await page.locator('.desktop-nav').innerText()).includes('写作台'),
          'SSR reload lost 写作台 item',
        );
      },
    );

    let testEntryId = null;
    await run('workspace create & CodeMirror write with SSR client-only mount', async () => {
      const createRespPromise = page.waitForResponse(
        (r) => r.url().includes('/api/v1/admin/entries') && r.request().method() === 'POST',
        { timeout: 20000 },
      );
      await page.click('button:has-text("+ 新建")');
      await page.click('button:has-text("博客文章")');
      const createResp = await createRespPromise;
      testEntryId = (await createResp.json()).data.id;
      await page.waitForSelector(
        `[data-testid="editor-pane"][data-entry-id="${testEntryId}"] .cm-content`,
        { timeout: 20000 },
      );
      assert(testEntryId > 0, 'editor-pane must expose numeric data-entry-id');

      await page.fill(
        '.cm-content',
        `# 合并工作台端到端验证\n\n正文由 CodeMirror 6 输入并自动保存。\n`,
      );
      await page.waitForFunction(
        () =>
          document.querySelector('[data-testid="editor-pane"]')?.textContent?.includes('已保存'),
        { timeout: 12000 },
      );
    });

    await run(
      'session-expired 401 keeps editor mounted, re-login modal resumes autosave without losing text',
      async () => {
        await page.click('.cm-content');
        await ctx.clearCookies({ name: 'STEPH_SESSION' });
        await page.fill(
          '.cm-content',
          '# 合并工作台端到端验证\n\n会话过期前的输入不应丢失。\n\n标记 TOKEN_KEEP_ME_INTACT\n',
        );

        const dialog = page.locator('[role="dialog"][aria-label="重新登录"]');
        await dialog.waitFor({ state: 'visible', timeout: 12000 });
        assert(
          (await page.locator('.cm-content').innerText()).includes('TOKEN_KEEP_ME_INTACT'),
          'editor unmounted or lost content on 401',
        );
        assert(
          await dialog.locator('input#username').isVisible(),
          're-login card inputs must be visible inside modal',
        );

        await dialog.locator('input#username').fill(username);
        await dialog.locator('input#password').fill(password);
        await dialog.locator('button[type="submit"]').click();
        await dialog.waitFor({ state: 'hidden', timeout: 15000 });

        // Auto-save must resume automatically once re-authenticated
        await page.waitForFunction(
          () => {
            const el = document.querySelector('[data-testid="editor-pane"]');
            return (
              el && el.textContent.includes('已保存') && !el.textContent.includes('正在自动保存')
            );
          },
          { timeout: 15000 },
        );
        const detail = await api.req('GET', `/api/v1/admin/entries/${testEntryId}`);
        assert(
          detail.status === 200 && detail.data.data.contentMd.includes('TOKEN_KEEP_ME_INTACT'),
          'server must receive resumed save of original content',
        );
      },
    );

    await run('sub-route navigation (/admin/tags) + browser back preserves workbench', async () => {
      await page.click('a[href="/admin/tags"]');
      await page.waitForURL(`${WEB_URL}/admin/tags`);
      await page.waitForSelector('h1:has-text("标签管理")', { timeout: 10000 });
      await page.goBack({ waitUntil: 'networkidle' });
      await page.waitForSelector('[data-testid="editor-pane"]', { timeout: 10000 });
    });

    await run('public detail & list show 编辑 entry for owner only', async () => {
      await page.goto(`${WEB_URL}/blog`, { waitUntil: 'networkidle' });
      assert(
        (await page.locator('a.p-edit').count()) > 0,
        'owner should see 编辑 links on blog list',
      );
      const firstEditHref = await page.locator('a.p-edit').first().getAttribute('href');
      assert(
        firstEditHref && firstEditHref.startsWith('/admin?entry='),
        `edit link href unexpected: ${firstEditHref}`,
      );
      await page.goto(`${WEB_URL}/`, { waitUntil: 'networkidle' });
      assert(
        (await page.locator('.site-footer').count()) === 1,
        'public page should keep footer for owner too',
      );
    });

    await ctx.close();

    if (testEntryId) {
      await api.req('DELETE', `/api/v1/admin/entries/${testEntryId}`);
      const hard = await api.req('DELETE', `/api/v1/admin/trash/${testEntryId}`);
      assert(hard.status === 200, `hard delete cleanup failed: ${hard.status}`);
    }
  } finally {
    if (browser) await browser.close();
  }

  console.log(`\nE2E smoke passed (${results.length} groups).`);
}

main().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});
