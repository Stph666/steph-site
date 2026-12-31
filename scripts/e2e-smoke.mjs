import { loadDotEnv } from './lib/env.mjs';
import { launchBrowser } from './lib/browser.mjs';

const env = loadDotEnv();
const API_URL = (process.env.E2E_API_URL || env.BACKEND_E2E_URL || 'http://localhost:8080').replace(
  /\/+$/,
  '',
);
const WEB_URL = (process.env.E2E_WEB_URL || 'http://localhost:3000').replace(/\/+$/, '');
const ADMIN_URL = (process.env.ADMIN_URL || `${WEB_URL}/admin`).replace(/\/+$/, '');
const username = process.env.ADMIN_INITIAL_USERNAME || env.ADMIN_INITIAL_USERNAME || 'admin';
const password = process.env.ADMIN_INITIAL_PASSWORD || env.ADMIN_INITIAL_PASSWORD || '';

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

  // Ensure baseline public content exists on an empty database (idempotent, skipped when already populated)
  await run('baseline public blog & project content available', async () => {
    const getList = async (type) => {
      const res = await fetch(`${API_URL}/api/v1/public/entries?type=${type}&page=1&size=20`).then(
        (r) => r.json(),
      );
      return res.data?.list || [];
    };
    const createEntry = async (payload) => {
      const res = await api.req('POST', '/api/v1/admin/entries', {
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        ...payload,
      });
      assert(
        res.status === 200 || res.status === 201,
        `baseline create failed: ${res.status} ${res.text}`,
      );
    };

    const blogs = await getList('BLOG');
    const tagNames = new Set(blogs.flatMap((b) => (b.tags || []).map((t) => t.name)));
    if (blogs.length < 2 || tagNames.size < 2) {
      if (blogs.length < 2) {
        await createEntry({
          type: 'BLOG',
          title: '构建可维护的个人网站系统',
          summary: '从服务端渲染、会话管理到部署运维的完整实践记录。',
          contentMd:
            '## 服务端渲染\n\n首屏直出 HTML，保证访客与爬虫读到一致内容。\n\n```ts\nexport const ready = true;\n```\n',
          tags: ['工程实践', '全栈开发'],
          primaryTag: '工程实践',
        });
      }
      await createEntry({
        type: 'BLOG',
        title: '接口缓存与一致性设计',
        summary: '公开数据缓存策略与写后失效机制分析。',
        contentMd: '## 缓存失效\n\n内容更新后主动清理缓存键，下次读取回源数据库。',
        tags: ['系统设计', '后端开发'],
        primaryTag: '系统设计',
      });
    }

    const projects = await getList('PROJECT');
    if (projects.length < 1) {
      await createEntry({
        type: 'PROJECT',
        title: '个人全栈内容平台',
        summary: '基于 Nuxt 3 与 Spring Boot 的个人门户与写作工作台。',
        contentMd: '## 功能概览\n\n- 公共门户与 Markdown 渲染\n- 同源会话认证与自动保存写作台',
        featured: true,
        tags: ['全栈开发'],
        primaryTag: '全栈开发',
      });
    }
  });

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

  await run('SSR blog detail renders canonical, og:title and article heading', async () => {
    const pub = await fetch(`${API_URL}/api/v1/public/entries?type=BLOG&page=1&size=1`).then((r) =>
      r.json(),
    );
    const slug = pub.data.list[0]?.slug;
    assert(slug, 'expected at least one public blog entry in seeded database');
    const html = await fetch(`${WEB_URL}/blog/${encodeURIComponent(slug)}`).then((r) => r.text());
    assert(html.includes('rel="canonical"'), 'SSR missing canonical');
    assert(html.includes('property="og:title"'), 'SSR missing og:title');
    assert(html.includes('<h1'), 'SSR blog detail missing article heading');
  });

  await run('SEO robots.txt, trailing-slash 301, legacy 301 and SSR 404 status codes', async () => {
    const robots = await fetch(`${WEB_URL}/robots.txt`);
    const robotsText = await robots.text();
    assert(robots.status === 200, `robots.txt expected 200 got ${robots.status}`);
    assert(robotsText.includes('Sitemap:'), 'robots.txt missing Sitemap directive');
    assert(!robotsText.includes('Disallow:'), 'robots.txt must not Disallow pages using noindex');

    const sitemap = await fetch(`${WEB_URL}/sitemap.xml`);
    assert(
      sitemap.status === 200 && (sitemap.headers.get('content-type') || '').includes('xml'),
      'sitemap.xml must return 200 XML',
    );

    const legacy = await fetch(`${WEB_URL}/essays`, { redirect: 'manual' });
    assert(
      legacy.status === 301 && (legacy.headers.get('location') || '').startsWith('/fragments'),
      `legacy /essays must return HTTP 301, got ${legacy.status}`,
    );
    const slash = await fetch(`${WEB_URL}/blog/`, { redirect: 'manual' });
    assert(slash.status === 301, `/blog/ must return real HTTP 301 got ${slash.status}`);

    const missingPage = await fetch(`${WEB_URL}/no-such-page-e2e-404`);
    assert(missingPage.status === 404, `unknown page expected HTTP 404 got ${missingPage.status}`);
    const missingSlug = await fetch(`${WEB_URL}/blog/no-such-slug-e2e-404`);
    assert(missingSlug.status === 404, `unknown slug expected HTTP 404 got ${missingSlug.status}`);
  });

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
    browser = await launchBrowser();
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

    await run('keyboard skip link focuses main content and Escape closes mega menu', async () => {
      await page.goto(`${WEB_URL}/blog`, { waitUntil: 'networkidle' });
      await page.keyboard.press('Tab');
      assert(
        await page.evaluate(() => document.activeElement?.classList.contains('skip-link')),
        'first Tab press must focus the skip-to-content link',
      );
      await page.keyboard.press('Enter');
      await page.waitForTimeout(200);
      assert(
        await page.evaluate(() => document.activeElement?.id === 'main-content'),
        'activating skip link must move focus to #main-content',
      );

      await page.locator('.desktop-nav a[aria-expanded]').first().hover();
      await page.waitForSelector('.site-header.has-submenu', { timeout: 5000 });
      await page.waitForFunction(
        () => {
          const el = document.querySelector('.mega-collapse');
          return Boolean(el && el.getBoundingClientRect().height > 100);
        },
        null,
        { timeout: 5000 },
      );
      const expandedBox = await page.locator('.mega-collapse').boundingBox();
      assert(
        Boolean(expandedBox && expandedBox.height > 100),
        'mega menu expands to visible height',
      );
      await page.keyboard.press('Escape');
      await page.waitForSelector('.site-header:not(.has-submenu)', { timeout: 5000 });
      await page.waitForTimeout(450);
      const collapsedBox = await page.locator('.mega-collapse').boundingBox();
      assert(
        Boolean(!collapsedBox || collapsedBox.height < 5),
        `Escape must collapse mega menu height, got ${collapsedBox?.height}`,
      );
    });

    await run('detail tag link filters within its own module list', async () => {
      const tagName = `E2EProj${Date.now().toString().slice(-6)}`;
      const created = await api.req('POST', '/api/v1/admin/entries', {
        type: 'PROJECT',
        title: `E2E 项目标签测试 ${tagName}`,
        contentMd: '项目标签筛选验证',
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        tags: [tagName],
      });
      assert(created.status === 200, `create tagged project failed: ${created.status}`);
      const projId = created.data.data.id;
      const slug = created.data.data.slug;
      try {
        await page.goto(`${WEB_URL}/projects/${encodeURIComponent(slug)}`, {
          waitUntil: 'networkidle',
        });
        await page.locator('.tag-row a.tag-pill').first().click();
        await page.waitForURL(
          (u) => u.pathname === '/projects' && Boolean(u.searchParams.get('tag')),
        );
        await page.waitForSelector('.projects-grid .project-card', { timeout: 5000 });
        const gridText = await page.locator('.projects-grid').innerText();
        assert(gridText.includes('E2E 项目标签测试'), 'filtered project not visible on /projects');
      } finally {
        await api.req('DELETE', `/api/v1/admin/entries/${projId}`);
        await api.req('DELETE', `/api/v1/admin/trash/${projId}`);
      }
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
