import assert from 'node:assert/strict';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const outputDir = path.resolve('artifacts');
const framesDir = path.join(outputDir, 'motion-frames');
await mkdir(framesDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

async function startStaticDistServer(distDir) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      let pathname = decodeURIComponent(url.pathname).replace(/\\/g, '/');
      if (pathname.endsWith('/')) pathname += 'index.html';
      const candidates = [
        path.join(distDir, pathname),
        path.join(distDir, `${pathname}.html`),
        path.join(distDir, pathname, 'index.html'),
      ];
      const found = candidates.find((candidate) => {
        const resolved = path.resolve(candidate);
        return resolved.startsWith(path.resolve(distDir)) && existsSync(resolved) && statSync(resolved).isFile();
      });
      if (!found) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const info = await stat(found);
      if (!info.isFile()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(found).toLowerCase()] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      createReadStream(found).pipe(res);
    } catch (error) {
      res.writeHead(500);
      res.end(String(error));
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

let baseUrl = process.env.BASE_URL;
let localServer;
if (baseUrl) {
  baseUrl = baseUrl.replace(/\/$/, '');
} else {
  const distDir = path.resolve('dist');
  if (!existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('dist/index.html 不存在，请先运行 npm run build 再执行 test:visual。');
  }
  localServer = await startStaticDistServer(distDir);
  baseUrl = localServer.url;
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [];
const results = {};
const checkLog = [];

function pass(name) {
  checkLog.push(name);
  console.log(`  ✓ ${name}`);
}

// Chrome serializes an opaque color as rgba(r, g, b, 1) while a transition on
// that property is still settling; both forms denote the same color.
function opaqueColor(value) {
  return value.replace(/^rgba\((\d+), (\d+), (\d+), 1\)$/, 'rgb($1, $2, $3)');
}

function watch(page) {
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('request', (request) => {
    const url = request.url();
    if (/^https?:/.test(url) && new URL(url).origin !== new URL(baseUrl).origin) {
      errors.push(`Unexpected external request: ${url}`);
    }
  });
}

async function openHome(viewport, reducedMotion = 'no-preference', extra = {}) {
  const context = await browser.newContext({ viewport, reducedMotion, ...extra });
  const page = await context.newPage();
  watch(page);
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return { context, page };
}

function assertClose(actual, expected, tolerance, message) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${message} (expected ${expected}±${tolerance}, got ${actual})`
  );
}

function assertNoOverlap(a, b, message) {
  if (!a || !b || a.width === 0 || b.width === 0) return;
  const separated = a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y;
  assert.ok(separated, message);
}

async function measureLayout(page) {
  return page.evaluate(() => {
    const rectOf = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, docY: r.top + window.scrollY, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
    };
    const home = document.querySelector('[data-home-page]');
    const title = document.querySelector('.home-title');
    const line1 = document.querySelector('[data-hero-line="1"]');
    const line2 = document.querySelector('[data-hero-line="2"]');
    const period = document.querySelector('[data-hero-period]');
    const actor = document.querySelector('[data-hero-actor]');
    const pill = document.querySelector('[data-hero-pill]');
    const intro = document.querySelector('[data-hero-intro]');
    const cta = document.querySelector('[data-hero-cta]');
    const replay = document.querySelector('[data-hero-replay]');
    const header = document.querySelector('[data-home-header]');
    const headerInner = document.querySelector('.home-header-inner');
    const brand = document.querySelector('.site-header .brand');
    const nav = document.querySelector('.site-header .site-nav');
    const navLinks = [...document.querySelectorAll('.site-header .nav-link')];
    const footer = document.querySelector('.home-footer');
    const studio = document.querySelector('[data-studio-section]');
    if (!home || !title || !line1 || !line2 || !period || !actor || !pill || !intro || !cta || !replay || !header || !headerInner || !brand || !nav || !footer || !studio) {
      throw new Error('Missing required homepage elements');
    }
    const tStyle = getComputedStyle(title);
    const l1Style = getComputedStyle(line1);
    const periodStyle = getComputedStyle(period);
    const actorStyle = getComputedStyle(actor);
    const ctaStyle = getComputedStyle(cta);
    const introStyle = getComputedStyle(intro);
    const headerStyle = getComputedStyle(header);
    const headerInnerStyle = getComputedStyle(headerInner);
    const bodyStyle = getComputedStyle(document.body);
    return {
      pageTitle: document.title,
      documentWidth: document.documentElement.scrollWidth,
      bodyBackground: bodyStyle.backgroundColor,
      heroState: home.dataset.heroState,
      heroProgress: home.dataset.heroProgress,
      titleText: title.textContent?.replace(/\s+/g, ' ').trim(),
      titleFont: tStyle.fontFamily,
      titleSize: tStyle.fontSize,
      titleLineHeight: tStyle.lineHeight,
      titleSpacing: tStyle.letterSpacing,
      titleWeight: tStyle.fontWeight,
      titleColor: tStyle.color,
      pillText: pill.textContent?.replace(/\s+/g, ' ').trim(),
      introText: intro.textContent?.trim(),
      introSize: introStyle.fontSize,
      introColor: introStyle.color,
      periodOpacity: Number(periodStyle.opacity),
      periodVisibility: periodStyle.visibility,
      actorOpacity: Number(actorStyle.opacity),
      actorVisibility: actorStyle.visibility,
      ctaHref: cta.getAttribute('href'),
      ctaText: cta.textContent?.replace(/\s+/g, ' ').trim(),
      ctaHeight: cta.getBoundingClientRect().height,
      ctaRadius: ctaStyle.borderRadius,
      ctaBackground: ctaStyle.backgroundColor,
      ctaColor: ctaStyle.color,
      ctaFontSize: ctaStyle.fontSize,
      ctaTransform: ctaStyle.transform,
      ctaOutlineWidth: ctaStyle.outlineWidth,
      headerPosition: headerStyle.position,
      headerBackground: headerStyle.backgroundColor,
      headerScrolled: header.classList.contains('is-scrolled'),
      headerHeight: headerInner.getBoundingClientRect().height,
      headerRadius: headerInnerStyle.borderRadius,
      brandText: brand.textContent?.trim(),
      brandColor: getComputedStyle(brand).color,
      navLabels: navLinks.map((n) => n.textContent?.trim()),
      navHrefs: navLinks.map((n) => n.getAttribute('href')),
      replayVisible: replay.getBoundingClientRect().width > 0 && getComputedStyle(replay).display !== 'none',
      themeToggleCount: document.querySelectorAll('[data-theme-toggle]').length,
      linePitch: line2.getBoundingClientRect().top - line1.getBoundingClientRect().top,
      line2Width: line2.getBoundingClientRect().width,
      interTightLoaded: document.fonts.check('800 80px "Inter Tight Variable"'),
      interLoaded: document.fonts.check('400 16px "Inter Variable"'),
      linkCenters: [brand, ...navLinks].map((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, centerY: r.top + r.height / 2, height: r.height };
      }),
      navCenterOffset: (() => {
        const nr = nav.getBoundingClientRect();
        const hr = headerInner.getBoundingClientRect();
        return Math.abs((nr.left + nr.right) / 2 - (hr.left + hr.right) / 2);
      })(),
      navLinkRects: navLinks.map((el) => rectOf(el)),
      rects: {
        pill: rectOf(pill),
        title: rectOf(title),
        line1: rectOf(line1),
        line2: rectOf(line2),
        period: rectOf(period),
        intro: rectOf(intro),
        cta: rectOf(cta),
        header: rectOf(headerInner),
        brand: rectOf(brand),
        nav: rectOf(nav),
        footer: rectOf(footer),
        studio: rectOf(studio),
      },
    };
  });
}

const SIZES = [
  { w: 1920, h: 1080, size: '140px', lh: '133px', ls: '-4.5px', container: 1180, animated: true },
  { w: 1728, h: 1000, size: '115px', lh: '109.25px', ls: '-3.6px', container: 1180, animated: true },
  { w: 1440, h: 900, size: '80px', lh: '76px', ls: '-2.4px', container: 860, animated: true },
  { w: 1025, h: 800, size: '80px', lh: '76px', ls: '-2.4px', container: 860, animated: true },
  { w: 1024, h: 800, size: '64px', lh: '53.76px', ls: '-1.9px', container: 680, animated: false },
  { w: 768, h: 1024, size: '64px', lh: '53.76px', ls: '-1.9px', container: 680, animated: false },
  { w: 390, h: 844, size: '64px', lh: '53.76px', ls: '-1.9px', container: 400, animated: false },
  { w: 390, h: 667, size: '64px', lh: '53.76px', ls: '-1.9px', container: 400, animated: false },
  { w: 360, h: 800, size: '64px', lh: '53.76px', ls: '-1.9px', container: 400, animated: false },
  { w: 360, h: 640, size: '64px', lh: '53.76px', ls: '-1.9px', container: 400, animated: false },
  { w: 320, h: 720, size: '64px', lh: '53.76px', ls: '-1.9px', container: 304, animated: false },
];

try {
  console.log(`Verifying direction B against ${baseUrl}`);

  // 1. Multi-breakpoint typography, layout, header & CTA spec checks.
  for (const spec of SIZES) {
    const { context, page } = await openHome({ width: spec.w, height: spec.h });
    await page.waitForFunction(
      (expected) => document.querySelector('[data-home-page]')?.dataset.heroState === expected,
      spec.animated ? 'complete' : 'static',
      { timeout: 8000 }
    );
    await page.waitForTimeout(120);
    const m = await measureLayout(page);

    assert.equal(m.titleSize, spec.size, `${spec.w}px H1 font-size`);
    assert.equal(m.titleLineHeight, spec.lh, `${spec.w}px H1 line-height`);
    assert.equal(m.titleSpacing, spec.ls, `${spec.w}px H1 letter-spacing`);
    assert.equal(m.titleWeight, '800');
    assert.match(m.titleFont, /Inter Tight/);
    assert.equal(m.titleColor, 'rgb(25, 23, 28)');
    assertClose(m.linePitch, Number.parseFloat(spec.lh), 0.6, `${spec.w}px H1 line pitch (comma descender must not alter line spacing)`);

    assert.equal(m.pillText, 'Design, code & motion');
    assert.equal(m.introText, '设计、代码，以及一些正在发生的想法。');
    assert.equal(m.introSize, '16px');
    assert.equal(m.introColor, 'rgb(110, 110, 115)');
    assert.equal(m.periodOpacity, 1);
    assert.equal(m.periodVisibility, 'visible');
    assert.equal(m.actorOpacity, 0, `${spec.w}px actor hidden at rest`);
    assert.equal(m.actorVisibility, 'hidden');

    assert.equal(m.ctaHref, '/blog');
    assert.match(m.ctaText, /^Read the blog/);
    assertClose(m.ctaHeight, 60, 0.5, `${spec.w}px CTA height`);
    assert.equal(m.ctaRadius, '50px');
    assert.equal(m.ctaBackground, 'rgb(181, 147, 255)');
    assert.equal(m.ctaColor, 'rgb(25, 23, 28)');
    assert.equal(m.ctaFontSize, '20px');

    assert.equal(m.brandText, 'Steph');
    assert.deepEqual(m.navLabels, ['技术博客', '项目作品', '个人随笔']);
    assert.deepEqual(m.navHrefs, ['/blog', '/projects', '/fragments']);
    assert.equal(m.headerPosition, 'fixed');
    assert.equal(m.headerBackground, 'rgba(0, 0, 0, 0)');
    assert.equal(m.headerScrolled, false);
    assert.equal(m.headerHeight <= 66, true, `${spec.w}px header stays single-line (height=${m.headerHeight})`);
    const centers = m.linkCenters.map((c) => c.centerY);
    assert.ok(Math.max(...centers) - Math.min(...centers) < 4, `${spec.w}px brand + nav links share one line: ${centers}`);
    for (const link of m.linkCenters.slice(1)) {
      assert.ok(link.height >= 44, `${spec.w}px nav touch target height >=44 (got ${link.height})`);
    }
    const containmentTargets = [
      ['brand', m.rects.brand],
      ['nav', m.rects.nav],
      ...m.navLinkRects.map((r, i) => [`navLink${i}`, r]),
    ];
    for (const [label, r] of containmentTargets) {
      assert.ok(
        r.x >= m.rects.header.x - 1 && r.right <= m.rects.header.right + 1,
        `${spec.w}px ${label} horizontally inside header-inner (got [${r.x}, ${r.right}] vs [${m.rects.header.x}, ${m.rects.header.right}])`
      );
      assert.ok(
        r.y >= m.rects.header.y - 1 && r.bottom <= m.rects.header.bottom + 1,
        `${spec.w}px ${label} vertically inside header-inner (got [${r.y}, ${r.bottom}] vs [${m.rects.header.y}, ${m.rects.header.bottom}])`
      );
    }
    if (spec.w >= 641) {
      assert.ok(m.navCenterOffset <= 4, `${spec.w}px desktop nav centered in header (offset=${m.navCenterOffset})`);
    }
    assert.equal(m.headerRadius, '20px');

    assert.ok(m.documentWidth <= spec.w, `${spec.w}px no horizontal overflow (got ${m.documentWidth})`);
    assert.ok(m.line2Width <= spec.w - 24, `${spec.w}px H1 line 2 fits viewport`);
    assertNoOverlap(m.rects.pill, m.rects.header, `${spec.w}px pill overlaps floating header`);
    assertNoOverlap(m.rects.cta, m.rects.studio, `${spec.w}px CTA overlaps Motion Studio`);
    assert.ok(m.rects.title.y > m.rects.pill.bottom - 2, `${spec.w}px title below pill`);
    assert.ok(m.rects.intro.y >= m.rects.title.bottom - 2, `${spec.w}px intro below title`);
    assert.ok(m.rects.cta.y > m.rects.intro.bottom - 2, `${spec.w}px CTA below intro`);

    if (spec.w >= 1025) {
      assert.equal(m.rects.header.width, spec.container);
      assert.equal(m.rects.footer.width, spec.container);
    } else {
      const gutter = spec.w <= 640 ? 16 : 40;
      const expectedHeaderW = Math.min(spec.container, spec.w - gutter);
      assertClose(m.rects.header.width, expectedHeaderW, 1, `${spec.w}px header container width`);
      assert.ok(m.rects.footer.width <= spec.container);
    }

    assert.equal(m.replayVisible, spec.animated, `${spec.w}px replay visibility`);
    assert.equal(m.themeToggleCount, 0, `${spec.w}px homepage has no theme switch`);
    assert.equal(m.bodyBackground, 'rgb(255, 255, 255)');
    assert.equal(m.interTightLoaded, true);
    assert.equal(m.interLoaded, true);

    // CTA must not run an infinite loop after entrance.
    const t0 = m.ctaTransform;
    await page.waitForTimeout(450);
    assert.equal(await page.locator('.home-cta').evaluate((el) => getComputedStyle(el).transform), t0, 'CTA static after entrance');

    if (spec.w === 1440) await page.screenshot({ path: path.join(outputDir, 'home-1440.png'), fullPage: true });
    if (spec.w === 1728) await page.screenshot({ path: path.join(outputDir, 'home-1728.png'), fullPage: true });
    if (spec.w === 390) await page.screenshot({ path: path.join(outputDir, 'home-mobile-390.png'), fullPage: true });
    if (spec.w === 360) await page.screenshot({ path: path.join(outputDir, 'home-mobile-360.png'), fullPage: true });
    results[`layout_${spec.w}`] = {
      titleSize: m.titleSize,
      container: m.rects.header.width,
      heroState: m.heroState,
      headerHeight: m.headerHeight,
    };
    await context.close();
  }
  pass('11 个断点（320–1920px，含 390×667 / 360×640 短屏）的字号/行距/字距/容器、单行 Header 及 brand/nav 零溢出、CTA 规格、静态终帧');

  // 2. Dark-system / saved-theme isolation: homepage always stays white & light-schemed.
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      colorScheme: 'dark',
      reducedMotion: 'reduce',
    });
    await context.addInitScript(() => {
      try {
        localStorage.setItem('liubai-theme', 'dark');
      } catch {}
    });
    const page = await context.newPage();
    watch(page);
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    const dark = await page.evaluate(() => ({
      htmlTheme: document.documentElement.dataset.theme,
      colorScheme: getComputedStyle(document.documentElement).colorScheme,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      pageBg: getComputedStyle(document.querySelector('.home-page')).backgroundColor,
      titleColor: getComputedStyle(document.querySelector('.home-title')).color,
      brandColor: getComputedStyle(document.querySelector('.brand')).color,
    }));
    assert.equal(dark.htmlTheme, 'dark');
    assert.equal(dark.colorScheme, 'light');
    assert.equal(dark.bodyBg, 'rgb(255, 255, 255)');
    assert.equal(dark.pageBg, 'rgb(255, 255, 255)');
    assert.equal(dark.titleColor, 'rgb(25, 23, 28)');
    assert.equal(dark.brandColor, 'rgb(25, 23, 28)');
    await context.close();
    pass('系统/本地深色偏好下首页仍保持纯白浅色主题与浅色 color-scheme');
  }

  // 3. Desktop hero choreography: masked stagger, purple square substituting period, bounce, handover.
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addInitScript(() => {
      window.__heroFrames = [];
      const line1 = () => document.querySelector('[data-hero-line="1"]');
      const line2 = () => document.querySelector('[data-hero-line="2"]');
      const period = () => document.querySelector('[data-hero-period]');
      const marker = () => document.querySelector('[data-hero-marker]');
      const actor = () => document.querySelector('[data-hero-actor]');
      const home = () => document.querySelector('[data-home-page]');
      const tick = () => {
        const h = home();
        const l1 = line1();
        const l2 = line2();
        const p = period();
        const mk = marker();
        const a = actor();
        if (h && l1 && l2 && p && mk && a && window.__heroFrames.length < 800) {
          const sy = window.scrollY;
          const l1m = new DOMMatrixReadOnly(getComputedStyle(l1).transform);
          const l2m = new DOMMatrixReadOnly(getComputedStyle(l2).transform);
          const ar = a.getBoundingClientRect();
          const pr = p.getBoundingClientRect();
          const mr = mk.getBoundingClientRect();
          const l2r = l2.getBoundingClientRect();
          window.__heroFrames.push({
            t: performance.now(),
            state: h.dataset.heroState,
            progress: Number(h.dataset.heroProgress || 0),
            line1Ty: l1m.m42,
            line2Ty: l2m.m42,
            periodOpacity: Number(getComputedStyle(p).opacity),
            actorOpacity: Number(getComputedStyle(a).opacity),
            actorScaleX: l2m.a ? new DOMMatrixReadOnly(getComputedStyle(a).transform).a : 1,
            actorScaleY: new DOMMatrixReadOnly(getComputedStyle(a).transform).d,
            actorCenterDocY: ar.top + sy + ar.height / 2,
            actorBottomDocY: ar.bottom + sy,
            periodCenterDocX: pr.left + pr.width / 2,
            periodLayoutCenterX: l2r.left + p.offsetLeft + p.offsetWidth / 2,
            baselineDocY: mr.top + sy,
            actorHeight: a.offsetHeight,
          });
        }
        if (!window.__stopHeroSampling) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const page = await context.newPage();
    watch(page);
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('[data-home-page]')?.dataset.heroState === 'complete', undefined, { timeout: 10000 });
    await page.evaluate(() => {
      window.__stopHeroSampling = true;
    });
    const frames = await page.evaluate(() => window.__heroFrames);
    assert.ok(frames.length > 30, `Enough animation frames captured (${frames.length})`);

    const maxLine1Drop = Math.max(...frames.map((f) => f.line1Ty));
    assert.ok(maxLine1Drop > 64, `Line 1 starts hidden below its mask (max ty=${maxLine1Drop.toFixed(1)}px)`);
    const maxStaggerLag = Math.max(...frames.map((f) => f.line2Ty - f.line1Ty));
    assert.ok(maxStaggerLag >= 14, `Line 2 visibly lags line 1 in stagger (max lag=${maxStaggerLag.toFixed(1)}px)`);

    // Longest contiguous run where purple square is visible and real period is hidden.
    let bestRun = 0;
    let runStart = null;
    let prevT = null;
    for (const f of frames) {
      const substituting = f.actorOpacity > 0.85 && f.periodOpacity < 0.15;
      if (substituting) {
        if (runStart === null || (prevT !== null && f.t - prevT > 70)) runStart = f.t;
        bestRun = Math.max(bestRun, f.t - runStart);
      } else {
        runStart = null;
      }
      prevT = f.t;
    }
    assert.ok(bestRun >= 500, `Purple square holds the period slot continuously (got ${bestRun.toFixed(0)}ms)`);

    const finalBaseline = frames[frames.length - 1].baselineDocY;
    const actorSize = frames[0].actorHeight;
    const restingCenterRise = actorSize / 2;
    const flightFrames = frames.filter((f) => f.actorOpacity > 0.8 && f.progress > 0.2 && f.progress < 0.8);
    const maxCenterRise = Math.max(...flightFrames.map((f) => finalBaseline - f.actorCenterDocY));
    assert.ok(maxCenterRise >= restingCenterRise + 12, `Actor bounces above baseline before settling (rise=${maxCenterRise.toFixed(1)}px vs rest ${restingCenterRise.toFixed(1)}px)`);
    assert.ok(flightFrames.some((f) => f.actorScaleX > 1.12 && f.actorScaleY < 0.88), 'Actor squashes on impact');

    // Unscaled, settled landing frames must align actor center with period center and actor bottom with baseline.
    const settled = frames.filter(
      (f) => f.actorOpacity > 0.95 && Math.abs(f.actorScaleX - 1) < 0.04 && Math.abs(f.actorScaleY - 1) < 0.04 && f.progress > 0.5 && f.progress < 0.76
    );
    assert.ok(settled.length > 0, 'Has settled pre-handover frames');
    const minBottomErr = Math.min(...settled.map((f) => Math.abs(f.actorBottomDocY - finalBaseline)));
    const minCenterErr = Math.min(...settled.map((f) => Math.abs((f.actorBottomDocY - f.actorHeight) + f.actorHeight / 2 - (finalBaseline - f.actorHeight / 2))));
    assert.ok(minBottomErr <= 2, `Actor bottom lands on baseline (err=${minBottomErr.toFixed(2)}px)`);
    // Horizontal substitution: compare actor center X at settled frames via DOM query at replay pause below.

    const last = frames[frames.length - 1];
    assert.equal(last.periodOpacity, 1, 'Real period visible at end');
    assert.equal(last.actorOpacity, 0, 'Actor hidden at end');
    results.heroChoreography = {
      maxLine1Drop: Number(maxLine1Drop.toFixed(1)),
      maxStaggerLag: Number(maxStaggerLag.toFixed(1)),
      substituteMs: Math.round(bestRun),
      bounceRisePx: Number(maxCenterRise.toFixed(1)),
      baselineErrPx: Number(minBottomErr.toFixed(2)),
    };
    void minCenterErr;

    // Pixel-exact horizontal landing + final === no-JS geometry (checked on this page vs JS-disabled context).
    const animatedRects = await measureLayout(page);

    // Replay determinism + mid-landing horizontal alignment capture.
    await page.evaluate(() => {
      window.__landingXErrors = [];
      const sampleLanding = () => {
        const h = document.querySelector('[data-home-page]');
        const a = document.querySelector('[data-hero-actor]');
        const p = document.querySelector('[data-hero-period]');
        const l2 = document.querySelector('[data-hero-line="2"]');
        if (h && a && p && l2 && h.dataset.heroState === 'running') {
          const prog = Number(h.dataset.heroProgress || 0);
          const opacity = Number(getComputedStyle(a).opacity);
          const m = new DOMMatrixReadOnly(getComputedStyle(a).transform);
          if (prog > 0.5 && prog < 0.76 && opacity > 0.95 && Math.abs(m.a - 1) < 0.04 && Math.abs(m.d - 1) < 0.04) {
            const ar = a.getBoundingClientRect();
            const periodLayoutCenterX = l2.getBoundingClientRect().left + p.offsetLeft + p.offsetWidth / 2;
            window.__landingXErrors.push(Math.abs(ar.left + ar.width / 2 - periodLayoutCenterX));
          }
        }
        requestAnimationFrame(sampleLanding);
      };
      requestAnimationFrame(sampleLanding);
    });

    await page.click('[data-hero-replay]');
    assert.equal(await page.locator('[data-home-page]').getAttribute('data-hero-state'), 'running');
    assert.equal(await page.locator('[data-hero-replay]').isVisible(), false, 'Replay hidden during replay playback');
    await page.waitForTimeout(880);
    await page.screenshot({ path: path.join(outputDir, 'home-motion-1150ms.png') });
    for (let frame = 0; frame < 12; frame += 1) {
      await page.screenshot({ path: path.join(framesDir, `frame-${String(frame).padStart(2, '0')}.png`) });
      await page.waitForTimeout(60);
    }
    await page.waitForFunction(() => document.querySelector('[data-home-page]')?.dataset.heroState === 'complete');
    const xErrors = await page.evaluate(() => window.__landingXErrors);
    assert.ok(xErrors.length > 2, 'Captured landing horizontal alignment samples');
    const minXErr = Math.min(...xErrors);
    assert.ok(minXErr <= 1.5, `Actor horizontal center matches period center (min err=${minXErr.toFixed(2)}px)`);
    results.heroChoreography.landingXErrPx = Number(minXErr.toFixed(2));

    const replayedRects = await measureLayout(page);
    assertClose(replayedRects.rects.cta.docY, animatedRects.rects.cta.docY, 1, 'Replay end frame CTA document y deterministic');
    assertClose(replayedRects.rects.title.docY, animatedRects.rects.title.docY, 1, 'Replay end frame title document y deterministic');

    // CTA hover / active / focus / selectable text.
    await page.hover('.home-cta');
    await page.waitForTimeout(750);
    const hoverScale = await page.locator('.home-cta').evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a);
    assertClose(hoverScale, 1.05, 0.01, 'CTA hover scale 1.05');
    await page.evaluate(() => {
      document.querySelector('.home-cta').addEventListener('click', (e) => e.preventDefault(), { once: true });
    });
    await page.mouse.down();
    await page.waitForTimeout(150);
    const activeScale = await page.locator('.home-cta').evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a);
    assertClose(activeScale, 0.9, 0.02, 'CTA active scale 0.9');
    await page.mouse.up();
    await page.waitForTimeout(700);

    await page.mouse.click(10, 200);
    await page.evaluate(() => document.activeElement?.blur());
    for (let tab = 0; tab < 15; tab += 1) {
      await page.keyboard.press('Tab');
      const onCta = await page.evaluate(() => document.activeElement?.classList.contains('home-cta'));
      if (onCta) break;
    }
    const focusOutline = await page.locator('.home-cta').evaluate((el) => {
      const s = getComputedStyle(el);
      return { width: s.outlineWidth, style: s.outlineStyle, color: s.outlineColor };
    });
    assert.equal(focusOutline.width, '3px');
    assert.notEqual(focusOutline.style, 'none');
    assert.equal(focusOutline.color, 'rgb(122, 64, 237)');

    const selectedText = await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('.home-cta'));
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      const text = sel.toString();
      sel.removeAllRanges();
      return text;
    });
    assert.match(selectedText, /Read the blog/);

    // Floating header: transparent at top -> frosted card on scroll -> transparent again back at top (sentinel IO).
    assert.equal(await page.locator('[data-home-header]').evaluate((n) => n.classList.contains('is-scrolled')), false);
    await page.evaluate(() => window.scrollTo({ top: 520, behavior: 'instant' }));
    await page.waitForTimeout(250);
    const scrolledHeader = await page.evaluate(() => {
      const h = document.querySelector('[data-home-header]');
      const inner = document.querySelector('.home-header-inner');
      const s = getComputedStyle(inner);
      return {
        cls: h.classList.contains('is-scrolled'),
        bg: s.backgroundColor,
        border: s.borderTopColor,
        radius: s.borderRadius,
      };
    });
    assert.equal(scrolledHeader.cls, true);
    assert.equal(scrolledHeader.bg, 'rgba(255, 255, 255, 0.94)');
    assert.equal(opaqueColor(scrolledHeader.border), 'rgb(229, 228, 231)');
    assert.equal(scrolledHeader.radius, '20px');
    await page.screenshot({ path: path.join(outputDir, 'header-scrolled.png') });

    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await page.waitForTimeout(150);
    await page.click('.home-footer a[href="#top"]');
    await page.waitForFunction(() => window.scrollY < 2, undefined, { timeout: 4000 });
    await page.waitForTimeout(250);
    assert.equal(await page.locator('[data-home-header]').evaluate((n) => n.classList.contains('is-scrolled')), false, 'Header returns to transparent after Back to top');

    // Compare against no-JS static frame geometry at the exact same viewport.
    const noJsContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
    const noJsPage = await noJsContext.newPage();
    watch(noJsPage);
    await noJsPage.goto(baseUrl, { waitUntil: 'networkidle' });
    await noJsPage.evaluate(() => document.fonts.ready);
    const noJsRects = await measureLayout(noJsPage);
    for (const key of ['pill', 'title', 'intro', 'cta']) {
      assertClose(animatedRects.rects[key].y, noJsRects.rects[key].y, 1, `Animated final ${key} y matches no-JS`);
      assertClose(animatedRects.rects[key].width, noJsRects.rects[key].width, 1, `Animated final ${key} width matches no-JS`);
    }
    await noJsContext.close();

    await page.screenshot({ path: path.join(outputDir, 'home-1440.png'), fullPage: true });
    await context.close();
    pass('首屏动画编排：遮罩错峰、紫方块替代句号落点像素级对齐、挤压回弹、句号交还、Replay 确定性、CTA 交互、Header 哨兵双向切换');
  }

  // 4. Motion Studio functional, data & visual linkage.
  {
    const { context, page } = await openHome({ width: 1440, height: 900 });
    await page.waitForFunction(() => document.querySelector('[data-home-page]')?.dataset.heroState === 'complete');
    await page.locator('[data-studio-section]').scrollIntoViewIfNeeded();
    await page.evaluate(() => document.querySelector('[data-studio-section]').scrollIntoView({ behavior: 'instant', block: 'center' }));
    await page.waitForTimeout(350);

    const counts = await page.evaluate(() => ({
      studioBg: getComputedStyle(document.querySelector('.studio-section__inner')).backgroundColor,
      layerBtns: document.querySelectorAll('[data-studio-layer-btn]').length,
      easeBtns: document.querySelectorAll('[data-studio-ease-btn]').length,
      durationBtns: document.querySelectorAll('[data-studio-duration-btn]').length,
      curveD: document.querySelector('[data-studio-curve]').getAttribute('d'),
      kfs: document.querySelectorAll('[data-studio-kf]').length,
    }));
    assert.equal(counts.studioBg, 'rgb(242, 241, 243)');
    assert.equal(counts.layerBtns, 3);
    assert.equal(counts.easeBtns, 3);
    assert.equal(counts.durationBtns, 3);
    assert.ok(counts.curveD && counts.curveD.startsWith('M'));
    assert.equal(counts.kfs, 2);

    // Color discipline: yellow & orange confined to stage objects & layer object thumbnails.
    const rogueColors = await page.evaluate(() => {
      const targets = ['rgb(245, 255, 99)', 'rgb(255, 115, 0)'];
      const offenders = [];
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('[data-stage-item], [data-studio-thumb]')) continue;
        const s = getComputedStyle(el);
        const after = getComputedStyle(el, '::after');
        for (const prop of ['color', 'backgroundColor', 'borderTopColor']) {
          if (targets.includes(s[prop])) offenders.push(`${el.tagName}.${el.className} ${prop}=${s[prop]}`);
          if (targets.includes(after[prop])) offenders.push(`${el.tagName}.${el.className}::after ${prop}=${after[prop]}`);
        }
      }
      return offenders;
    });
    assert.deepEqual(rogueColors, [], `Yellow/orange must stay in stage/layer thumbnails: ${rogueColors.join(', ')}`);

    // Layer selection -> ring, slot selection, aria-pressed, label, manual playback.
    await page.click('[data-studio-layer-btn="badge"]');
    await page.waitForTimeout(260);
    const badgeState = await page.evaluate(() => ({
      layer: document.querySelector('[data-studio]').dataset.studioLayer,
      mode: document.querySelector('[data-studio]').dataset.studioMode,
      badgePressed: document.querySelector('[data-studio-layer-btn="badge"]').getAttribute('aria-pressed'),
      cardPressed: document.querySelector('[data-studio-layer-btn="card"]').getAttribute('aria-pressed'),
      badgeSlot: document.querySelector('[data-stage-slot="badge"]').dataset.selected,
      badgeRingOpacity: Number(getComputedStyle(document.querySelector('[data-studio-ring="badge"]')).opacity),
      cardRingOpacity: Number(getComputedStyle(document.querySelector('[data-studio-ring="card"]')).opacity),
      ringBorder: getComputedStyle(document.querySelector('[data-studio-ring="badge"]')).borderTopColor,
    }));
    assert.equal(badgeState.layer, 'badge');
    assert.equal(badgeState.mode, 'manual');
    assert.equal(badgeState.badgePressed, 'true');
    assert.equal(badgeState.cardPressed, 'false');
    assert.equal(badgeState.badgeSlot, 'true');
    assert.ok(badgeState.badgeRingOpacity > 0.9, `Selected ring visible (${badgeState.badgeRingOpacity})`);
    assert.ok(badgeState.cardRingOpacity < 0.1, `Unselected ring hidden (${badgeState.cardRingOpacity})`);
    assert.equal(badgeState.ringBorder, 'rgb(122, 64, 237)');
    await page.screenshot({ path: path.join(outputDir, 'studio-badge.png') });

    // Curve switching changes SVG curve & label and animates actual motion.
    const dBefore = await page.locator('[data-studio-curve]').getAttribute('d');
    await page.click('[data-studio-ease-btn="inOut"]');
    const dInOut = await page.locator('[data-studio-curve]').getAttribute('d');
    await page.click('[data-studio-ease-btn="out"]');
    const dOut = await page.locator('[data-studio-curve]').getAttribute('d');
    assert.equal(await page.locator('[data-studio]').getAttribute('data-studio-easing'), 'out');
    assert.notEqual(dInOut, dBefore, 'Curve path updates when easing changes');
    assert.notEqual(dOut, dInOut, 'Distinct easings render distinct curve paths');

    // Pause via toggle, then switch layer/ease -> restarts manual clip; verify playhead/fill/dot/readouts move in sync.
    await page.click('[data-studio-duration-btn="1.4"]');
    const d1 = await page.locator('[data-studio]').getAttribute('data-studio-duration');
    assert.equal(d1, '1.4');
    assert.match(await page.locator('[data-studio-duration-label]').innerText(), /1\.4/);
    assert.match(await page.locator('[data-studio-end-label]').innerText(), /1\.4/);

    await page.click('[data-studio-ease-btn="inOut"]');
    const trajectory = [];
    for (let i = 0; i < 5; i += 1) {
      trajectory.push(
        await page.evaluate(() => {
          const root = document.querySelector('[data-studio]');
          const playhead = document.querySelector('[data-studio-playhead]');
          const dot = document.querySelector('[data-studio-curve-dot]');
          const m = new DOMMatrixReadOnly(getComputedStyle(playhead).transform);
          return {
            p: Number(root.dataset.studioProgress),
            y: Number(root.dataset.studioPoseY),
            playing: root.dataset.studioPlaying,
            playheadX: m.e,
            fillWidth: Number.parseFloat(document.querySelector('[data-studio-track-fill]').style.width),
            dotCx: Number(dot.getAttribute('cx')),
            valY: Number(document.querySelector('[data-studio-val-y]').textContent),
            valProgress: Number(document.querySelector('[data-studio-val-progress]').textContent),
          };
        })
      );
      await page.waitForTimeout(110);
    }
    assert.ok(trajectory[4].p > trajectory[0].p + 0.1, `Progress advances while playing (${trajectory.map((s) => s.p).join(', ')})`);
    assert.ok(trajectory[4].playheadX > trajectory[0].playheadX + 10, 'Playhead moves along track');
    assert.ok(trajectory[4].fillWidth > trajectory[0].fillWidth + 5, 'Track fill grows');
    assert.ok(trajectory[4].dotCx > trajectory[0].dotCx + 5, 'Curve progress dot moves along curve');
    for (const s of trajectory) {
      assertClose(s.fillWidth / 100, s.p, 0.025, 'Track fill width proportional to clock progress');
      assertClose(s.valProgress, Math.round(s.p * 100), 1.5, 'Inspector progress readout matches clock');
    }
    assert.ok(Math.abs(trajectory[0].y - trajectory[4].y) > 2, `Object Y pose animates (${trajectory[0].y} -> ${trajectory[4].y})`);

    // Causal linkage A: ring rotation/scale linear matrix matches item; center offset vector invariant; others rest.
    await page.click('[data-studio-layer-btn="type"]');
    await page.click('[data-studio-duration-btn="1"]');
    await page.waitForTimeout(220);
    const ringSamples = [];
    for (let i = 0; i < 8; i += 1) {
      ringSamples.push(
        await page.evaluate(() => {
          const out = {};
          for (const id of ['card', 'badge', 'type']) {
            const item = document.querySelector(`[data-stage-item="${id}"]`);
            const ring = document.querySelector(`[data-studio-ring="${id}"]`);
            const im = new DOMMatrixReadOnly(getComputedStyle(item).transform);
            const rm = new DOMMatrixReadOnly(getComputedStyle(ring).transform);
            const ir = item.getBoundingClientRect();
            const rr = ring.getBoundingClientRect();
            out[id] = {
              linI: [im.a, im.b, im.c, im.d],
              linR: [rm.a, rm.b, rm.c, rm.d],
              fullI: [im.a, im.b, im.c, im.d, im.e, im.f],
              centerDelta: [
                rr.left + rr.width / 2 - (ir.left + ir.width / 2),
                rr.top + rr.height / 2 - (ir.top + ir.height / 2),
              ],
              ringOpacity: Number(getComputedStyle(ring).opacity),
              selected: document.querySelector(`[data-stage-slot="${id}"]`).dataset.selected === 'true',
            };
          }
          return out;
        })
      );
      await page.waitForTimeout(85);
    }
    const motionStrength = Math.max(
      ...ringSamples.map((s) => Math.hypot(s.type.linI[1], s.type.linI[2], s.type.linI[3] - 1))
    );
    assert.ok(motionStrength > 0.01, `Ring linkage sampled during active motion (strength=${motionStrength.toFixed(4)})`);
    for (const sample of ringSamples) {
      const sel = sample.type;
      assert.ok(sel.selected && sel.ringOpacity > 0.95, 'Selected type ring is visible');
      for (let k = 0; k < 4; k += 1) {
        assertClose(sel.linR[k], sel.linI[k], 0.002, `Ring rotation/scale matrix component ${k} matches item`);
      }
      for (const other of ['card', 'badge']) {
        const o = sample[other];
        assert.ok(!o.selected && o.ringOpacity < 0.05, `Unselected ${other} ring hidden`);
        const ident = [1, 0, 0, 1, 0, 0];
        for (let k = 0; k < 6; k += 1) {
          assertClose(o.fullI[k], ident[k], 0.01, `Unselected ${other} stays at identity home transform`);
        }
      }
    }
    const refOffset = ringSamples[0].type.centerDelta;
    for (const s of ringSamples) {
      const shift = Math.hypot(s.type.centerDelta[0] - refOffset[0], s.type.centerDelta[1] - refOffset[1]);
      assert.ok(shift < 1, `Ring stays concentric with moving item (center offset drift ${shift.toFixed(2)}px)`);
    }

    // Causal linkage B: playhead/trackWidth == clock p, keyframes light at thresholds, dot cx == curveX(p).
    await page.click('[data-studio-duration-btn="1"]');
    let midFlightUnlitSeen = 0;
    for (let i = 0; i < 10; i += 1) {
      const s = await page.evaluate(() => {
        const root = document.querySelector('[data-studio]');
        const bar = document.querySelector('[data-studio-track-bar]');
        const playhead = document.querySelector('[data-studio-playhead]');
        const dot = document.querySelector('[data-studio-curve-dot]');
        const m = new DOMMatrixReadOnly(getComputedStyle(playhead).transform);
        const kf0 = document.querySelector('[data-studio-kf="0"]');
        const kf1 = document.querySelector('[data-studio-kf="1"]');
        return {
          p: Number(root.dataset.studioProgress),
          trackW: bar.getBoundingClientRect().width,
          playheadX: m.e,
          kf0Lit: kf0.classList.contains('is-lit'),
          kf0Active: kf0.dataset.active === 'true',
          kf1Lit: kf1.classList.contains('is-lit'),
          kf1Active: kf1.dataset.active === 'true',
          dotCx: Number(dot.getAttribute('cx')),
        };
      });
      const ratioDiff = Math.abs(s.playheadX / s.trackW - s.p);
      assert.ok(ratioDiff / Math.max(s.p, 0.08) < 0.03 || ratioDiff < 0.015, `Playhead/trackWidth matches clock p (p=${s.p})`);
      assert.equal(s.kf0Lit, true, 'Start keyframe (0%) lit');
      assert.equal(s.kf0Active, s.kf0Lit, 'kf0 data-active matches is-lit');
      assert.equal(s.kf1Lit, s.p >= 0.999, `End keyframe (100%) lit iff p >= 0.999 (p=${s.p})`);
      assert.equal(s.kf1Active, s.kf1Lit, 'kf1 data-active matches is-lit');
      if (s.p > 0.15 && s.p < 0.9 && !s.kf1Lit) midFlightUnlitSeen += 1;
      assertClose(s.dotCx, 14 + 176 * s.p, 0.25, 'Curve dot cx equals curveX(p)');
      await page.waitForTimeout(90);
    }
    assert.ok(midFlightUnlitSeen >= 3, `Observed end keyframe unlit during mid-flight (${midFlightUnlitSeen} samples)`);

    // Causal linkage C: motion curve, curve dot Y, and easing preset share one math source (Ease out vs Spring overshoot).
    const sampleFlight = async (easeId) => {
      await page.click('[data-studio-layer-btn="card"]');
      await page.click('[data-studio-duration-btn="1"]');
      await page.click(`[data-studio-ease-btn="${easeId === 'out' ? 'inOut' : 'out'}"]`);
      await page.evaluate((id) => {
        window.__flight = [];
        window.__flightDone = false;
        window.__armed = false;
        document.querySelector(`[data-studio-ease-btn="${id}"]`).addEventListener('click', () => {
          window.__flight = [];
          window.__armed = true;
        });
        const loop = () => {
          if (window.__armed) {
            const root = document.querySelector('[data-studio]');
            const dot = document.querySelector('[data-studio-curve-dot]');
            const p = Number(root.dataset.studioProgress);
            window.__flight.push({
              p,
              y: Number(root.dataset.studioPoseY),
              r: Number(root.dataset.studioPoseRotation),
              dotCy: Number(dot.getAttribute('cy')),
            });
            if (p >= 0.999) {
              window.__flightDone = true;
              return;
            }
          }
          requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      }, easeId);
      await page.click(`[data-studio-ease-btn="${easeId}"]`);
      await page.waitForFunction(() => window.__flightDone === true, undefined, { timeout: 5000 });
      return page.evaluate(() => window.__flight);
    };
    const interpAt = (samples, targetP) => {
      const sorted = [...samples].sort((a, b) => a.p - b.p);
      for (let i = 1; i < sorted.length; i += 1) {
        if (sorted[i].p >= targetP) {
          const a = sorted[i - 1];
          const b = sorted[i];
          const t = b.p === a.p ? 0 : (targetP - a.p) / (b.p - a.p);
          return a.y + (b.y - a.y) * t;
        }
      }
      return sorted[sorted.length - 1].y;
    };
    const outFlight = await sampleFlight('out');
    const springFlight = await sampleFlight('spring');
    assert.ok(outFlight.length >= 25 && springFlight.length >= 25, 'Captured dense flight trajectories');
    const stageW = await page.locator('[data-studio-stage]').evaluate((el) => el.clientWidth || 600);
    const ts = Math.min(1, Math.max(0.6, stageW / 560));
    const easeOut = (p) => 1 - Math.pow(1 - p, 3); // GSAP power2.out
    const easeSpring = (p) => { const t = p - 1; return t * t * (2.7 * t + 1.7) + 1; }; // back.out(1.7)
    const maxDeviations = (samples, fn) => {
      let yErr = 0, rErr = 0, dotErr = 0;
      for (const s of samples) {
        const factor = 1 - fn(s.p);
        yErr = Math.max(yErr, Math.abs(s.y - (-64 * ts * factor)));
        rErr = Math.max(rErr, Math.abs(s.r - (-14 * factor)));
        dotErr = Math.max(dotErr, Math.abs(s.dotCy - (18 + (1 - fn(s.p)) * 60)));
      }
      return { yErr, rErr, dotErr };
    };
    const outDev = maxDeviations(outFlight, easeOut);
    const springDev = maxDeviations(springFlight, easeSpring);
    assert.ok(outDev.yErr < 0.08 && outDev.rErr < 0.05 && outDev.dotErr < 0.35,
      `Ease out object, ring and curve dot share exact power2.out(p): yErr=${outDev.yErr.toFixed(4)}, rErr=${outDev.rErr.toFixed(4)}, dotErr=${outDev.dotErr.toFixed(4)}`);
    assert.ok(springDev.yErr < 0.08 && springDev.rErr < 0.05 && springDev.dotErr < 0.35,
      `Spring object, ring and curve dot share exact back.out(1.7)(p): yErr=${springDev.yErr.toFixed(4)}, rErr=${springDev.rErr.toFixed(4)}, dotErr=${springDev.dotErr.toFixed(4)}`);
    const outMaxY = Math.max(...outFlight.map((s) => s.y));
    const outMinDotCy = Math.min(...outFlight.map((s) => s.dotCy));
    const springMaxY = Math.max(...springFlight.map((s) => s.y));
    const springMaxRot = Math.max(...springFlight.map((s) => s.r));
    const springMinDotCy = Math.min(...springFlight.map((s) => s.dotCy));
    assert.ok(outMaxY <= 0.05, `Ease out approaches home monotonically without overshoot (max y=${outMaxY})`);
    assert.ok(outMinDotCy >= 17.8, `Ease out curve dot never crosses top guide y=18 (min cy=${outMinDotCy})`);
    assert.ok(springMaxY > 4, `Spring overshoots past home Y (max y=${springMaxY.toFixed(2)} > 4)`);
    assert.ok(springMaxRot > 0.8, `Spring overshoots past home rotation (max rot=${springMaxRot.toFixed(2)}deg > 0.8)`);
    assert.ok(springMinDotCy < 15, `Spring curve dot overshoots above top guide y=18 (min cy=${springMinDotCy.toFixed(2)})`);
    const outY50 = interpAt(outFlight, 0.5);
    const springY50 = interpAt(springFlight, 0.5);
    assert.ok(Math.abs(springY50 - outY50) > 10, `Different curves produce different displacement at identical p=0.50 (out=${outY50.toFixed(2)} vs spring=${springY50.toFixed(2)})`);

    // Causal linkage D: offscreen auto-pause (clock freezes) and in-viewport auto-resume.
    if ((await page.locator('[data-studio]').getAttribute('data-studio-playing')) !== 'true') {
      await page.click('[data-studio-toggle]');
      await page.waitForTimeout(120);
    }
    assert.equal(await page.locator('[data-studio]').getAttribute('data-studio-playing'), 'true', 'Auto loop playing before offscreen test');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(320);
    const offProbe = () =>
      page.evaluate(() => {
        const root = document.querySelector('[data-studio]');
        const sec = document.querySelector('[data-studio-section]').getBoundingClientRect();
        const visible = Math.max(0, Math.min(sec.bottom, window.innerHeight) - Math.max(sec.top, 0));
        return {
          playing: root.dataset.studioPlaying,
          p: root.dataset.studioProgress,
          ratio: visible / sec.height,
        };
      });
    const off1 = await offProbe();
    await page.waitForTimeout(320);
    const off2 = await offProbe();
    assert.ok(off1.ratio < 0.24, `Studio section out of viewport at scroll top (visible ratio=${off1.ratio.toFixed(3)})`);
    assert.equal(off1.playing, 'false', 'Offscreen studio auto-pauses');
    assert.equal(off2.playing, 'false');
    assert.equal(off2.p, off1.p, 'Offscreen clock stays frozen');
    await page.evaluate(() => document.querySelector('[data-studio-section]').scrollIntoView({ behavior: 'instant', block: 'center' }));
    await page.waitForTimeout(320);
    assert.equal(await page.locator('[data-studio]').getAttribute('data-studio-playing'), 'true', 'Studio auto-resumes after returning into viewport');

    // Pause freezes progress; resume continues; studio replay restarts from 0.
    await page.click('[data-studio-toggle]');
    await page.waitForTimeout(60);
    const pPaused1 = await page.locator('[data-studio]').getAttribute('data-studio-progress');
    assert.equal(await page.locator('[data-studio]').getAttribute('data-studio-playing'), 'false');
    await page.waitForTimeout(240);
    const pPaused2 = await page.locator('[data-studio]').getAttribute('data-studio-progress');
    assert.equal(pPaused1, pPaused2, 'Paused studio clock does not advance');

    await page.click('[data-studio-replay]');
    const pAfterReplay = Number(await page.locator('[data-studio]').getAttribute('data-studio-progress'));
    assert.ok(pAfterReplay < 0.35, `Studio replay restarts near 0 (got ${pAfterReplay})`);
    await page.waitForTimeout(300);
    assert.ok(Number(await page.locator('[data-studio]').getAttribute('data-studio-progress')) > pAfterReplay);

    await page.screenshot({ path: path.join(outputDir, 'studio-desktop.png'), fullPage: true });
    results.studioDesktop = { badgeState, trajectory: trajectory.map((s) => ({ p: s.p, y: s.y, playheadX: Number(s.playheadX.toFixed(1)) })) };
    await context.close();
    pass('Motion Studio：图层/选中环矩阵与同心联动、曲线/时长/读数同步、播放头比例≤3%误差、关键帧阈值、Spring 过冲对比、离屏自动暂停/回视口恢复、暂停/重播、黄橙仅限舞台');
  }

  // 5. Mobile studio touch ergonomics + single-line header at 390px.
  {
    const { context, page } = await openHome({ width: 390, height: 844 });
    await page.waitForFunction(() => document.querySelector('[data-home-page]')?.dataset.heroState === 'static');
    await page.evaluate(() => document.querySelector('[data-studio-section]').scrollIntoView({ behavior: 'instant', block: 'start' }));
    await page.waitForTimeout(200);
    const touch = await page.evaluate(() => {
      const sels = ['[data-studio-layer-btn]', '[data-studio-ease-btn]', '[data-studio-duration-btn]', '[data-studio-toggle]', '[data-studio-replay]'];
      const boxes = sels.flatMap((sel) => [...document.querySelectorAll(sel)].map((el) => {
        const r = el.getBoundingClientRect();
        return { sel, w: r.width, h: r.height, left: r.left, right: r.right };
      }));
      return boxes;
    });
    for (const b of touch) {
      assert.ok(b.h >= 43.5, `${b.sel} touch height >=44 (got ${b.h})`);
      assert.ok(b.right <= 391 && b.left >= -1, `${b.sel} stays within viewport`);
    }
    await page.click('[data-studio-layer-btn="type"]');
    await page.waitForTimeout(150);
    assert.equal(await page.locator('[data-studio]').getAttribute('data-studio-layer'), 'type');
    await page.screenshot({ path: path.join(outputDir, 'studio-mobile-390.png'), fullPage: true });
    await context.close();
    pass('390px 移动端：图层/曲线/时长/播放控制触控目标 ≥44px 且不溢出，触控切换生效');
  }

  // 6. Reduced motion: hero + studio static final frames and no motion even after control clicks.
  {
    const { context, page } = await openHome({ width: 1440, height: 900 }, 'reduce');
    const m = await measureLayout(page);
    assert.equal(m.heroState, 'static');
    assert.equal(m.replayVisible, false);
    assert.equal(m.periodOpacity, 1);
    assert.equal(m.actorOpacity, 0);
    assert.equal(await page.locator('[data-hero-line="1"]').evaluate((el) => getComputedStyle(el).transform), 'none');
    assert.equal(await page.locator('.home-cta').evaluate((el) => getComputedStyle(el).transform), 'none');

    await page.evaluate(() => document.querySelector('[data-studio-section]').scrollIntoView({ behavior: 'instant', block: 'center' }));
    await page.waitForTimeout(300);
    await page.click('[data-studio-layer-btn="type"]');
    await page.click('[data-studio-ease-btn="spring"]');
    await page.click('[data-studio-replay]');
    await page.waitForTimeout(300);
    const studioReduce = await page.evaluate(() => {
      const root = document.querySelector('[data-studio]');
      return {
        playing: root.dataset.studioPlaying,
        p: root.dataset.studioProgress,
        layer: root.dataset.studioLayer,
        easing: root.dataset.studioEasing,
        y: root.dataset.studioPoseY,
      };
    });
    assert.equal(studioReduce.playing, 'false');
    assert.equal(studioReduce.p, '1.0000');
    assert.equal(studioReduce.layer, 'type', 'Layer selection still works statically under reduced motion');
    assert.equal(studioReduce.easing, 'spring');
    assert.equal(studioReduce.y, '0.00');
    await context.close();
    pass('prefers-reduced-motion: 首屏与 Studio 均保持静态终帧，交互只静态切换选择不触发运动');
  }

  // 7. No-JavaScript static completeness.
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, javaScriptEnabled: false });
    const page = await context.newPage();
    watch(page);
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    const noJs = await page.evaluate(() => {
      const vis = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0.9 && r.width > 0 && r.height > 0;
      };
      const actor = document.querySelector('[data-hero-actor]');
      return {
        line1: vis('[data-hero-line="1"]'),
        line2: vis('[data-hero-line="2"]'),
        period: vis('[data-hero-period]'),
        pill: vis('.home-pill'),
        intro: vis('.home-intro'),
        cta: vis('.home-cta'),
        studio: vis('[data-studio-section]'),
        replay: vis('[data-hero-replay]'),
        actorOpacity: Number(getComputedStyle(actor).opacity),
        width: document.documentElement.scrollWidth,
      };
    });
    assert.ok(noJs.line1 && noJs.line2 && noJs.period && noJs.pill && noJs.intro && noJs.cta && noJs.studio, `${viewport.width}px no-JS content visible`);
    assert.equal(noJs.replay, false);
    assert.equal(noJs.actorOpacity, 0);
    assert.ok(noJs.width <= viewport.width);
    if (viewport.width === 1440) await page.screenshot({ path: path.join(outputDir, 'no-js-1440.png'), fullPage: true });
    await context.close();
  }
  pass('无 JavaScript：1440px 与 390px 完整静态可读，句号在位、紫方块与 Replay 隐藏');

  // 8. Content module regression (/blog, /projects, /fragments keep their own chrome).
  {
    const moduleRoutes = [
      { path: '/blog', title: /技术博客/ },
      { path: '/projects', title: /项目作品/ },
      { path: '/fragments', title: /个人随笔/ },
    ];
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      watch(page);
      for (const route of moduleRoutes) {
        const resp = await page.goto(new URL(route.path, baseUrl).href, { waitUntil: 'networkidle' });
        assert.equal(resp?.status(), 200, `${route.path} HTTP 200 at ${viewport.width}px`);
        assert.match(await page.title(), route.title, `${route.path} title`);
        assert.equal(await page.locator('[data-home-page]').count(), 0, `${route.path} not home page`);
        assert.equal(await page.locator('[data-theme-toggle]').count(), 1, `${route.path} keeps theme toggle`);
        assert.match(await page.locator('.site-nav').innerText(), /个人随笔/, `${route.path} nav has 个人随笔`);
        assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= viewport.width, `${route.path} no horizontal overflow at ${viewport.width}px`);
      }
      await context.close();
    }
    pass('/blog、/projects、/fragments 在 1440px 与 390px 下均 HTTP 200 且零回归（标题、导航、主题开关、无横向溢出）');
  }

  assert.deepEqual(errors, [], `Browser errors:\n${errors.join('\n')}`);
  await writeFile(
    path.join(outputDir, 'verify-direction-b.json'),
    JSON.stringify({ baseUrl, passed: checkLog.length, checks: checkLog, results, errors }, null, 2),
    'utf8'
  );
  console.log(`\nALL PASSED (${checkLog.length} suites) — screenshots & report in ${outputDir}`);
} finally {
  await browser.close();
  await localServer?.close();
}
