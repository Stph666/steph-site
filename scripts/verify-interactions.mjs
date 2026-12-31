import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from './lib/env.mjs';
import { launchBrowser } from './lib/browser.mjs';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const OUT_DIR = path.join(ROOT_DIR, 'artifacts', 'qa', 'interactions');
fs.mkdirSync(OUT_DIR, { recursive: true });

const failures = [];
function check(cond, label, detail = '') {
  if (cond) console.log(`  ✔ ${label}${detail ? `（${detail}）` : ''}`);
  else {
    failures.push(`${label}${detail ? `（${detail}）` : ''}`);
    console.log(`  ✘ ${label}${detail ? `（${detail}）` : ''}`);
  }
}

function matrixScale(tf) {
  if (!tf || tf === 'none') return 1;
  const m = tf.match(/matrix\(([^)]+)\)/);
  if (!m) return NaN;
  return Number(m[1].split(',')[0]);
}

function installEarlyFrameTrace() {
  window.__earlyFrames = [];
  const tick = () => {
    const stage = document.querySelector('[data-testid="hero-stage"]');
    const h1 = document.querySelector('.hero-title');
    const header = document.querySelector('.site-header');
    const lottie = document.querySelector('.hero-lottie');
    if (stage && window.__earlyFrames.length < 700) {
      window.__earlyFrames.push({
        state: stage.dataset.heroState,
        boot: document.documentElement.classList.contains('hero-boot'),
        h1Op: h1 ? Number(getComputedStyle(h1).opacity) : 1,
        headerOp: header ? Number(getComputedStyle(header).opacity) : 1,
        lottieOp: lottie ? Number(getComputedStyle(lottie).opacity) : 0,
      });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function verifyNoStaticFlash(browser) {
  console.log('[1] 首屏零静态闪屏与 Lottie 平滑首帧验证（浅色/深色）…');
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem('steph-theme', t);
      } catch {
        /* noop */
      }
    }, theme);
    await ctx.addInitScript(installEarlyFrameTrace);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done',
      { timeout: 12000 },
    );
    await page.waitForTimeout(500);

    const trace = await page.evaluate(() => window.__earlyFrames);
    const beforeStart = trace.filter((f) => f.state === 'idle');
    check(
      beforeStart.length >= 1,
      `${theme}: 动画启动前已采集至少 1 帧真实浏览器帧`,
      `${beforeStart.length} 帧`,
    );
    check(
      beforeStart.every((f) => f.h1Op < 0.05 && f.headerOp < 0.05),
      `${theme}: 启动前所有帧静态 h1 与顶栏均隐藏（零静态完成页闪屏）`,
      beforeStart.length
        ? `首帧 h1Op=${beforeStart[0].h1Op}, headerOp=${beforeStart[0].headerOp}`
        : 'none',
    );

    const runningFrames = trace.filter((f) => f.state === 'running');
    check(
      runningFrames.length >= 25,
      `${theme}: Lottie Grow 动效连续平滑播放（非瞬间跳帧）`,
      `运行帧数=${runningFrames.length}`,
    );

    const finalStyle = await page.evaluate(() => {
      const stage = document.querySelector('[data-testid="hero-stage"]');
      return {
        heroMode: stage?.dataset.heroMode,
        lottieReady: stage?.dataset.lottieReady,
        lottieOp: Number(getComputedStyle(document.querySelector('.hero-lottie')).opacity),
        hasBoot: document.documentElement.classList.contains('hero-boot'),
        svgCount: document.querySelectorAll('.hero-lottie svg').length,
      };
    });
    check(
      !finalStyle.hasBoot &&
        finalStyle.heroMode === 'lottie' &&
        finalStyle.lottieReady === 'true' &&
        finalStyle.lottieOp === 1 &&
        finalStyle.svgCount === 1,
      `${theme}: 预隐藏类已移除，Lottie 定稿层独立完整挂载`,
      JSON.stringify(finalStyle),
    );
    check(errors.length === 0, `${theme}: 首屏无未捕获 JS 异常`, errors.join('; ') || '0 异常');
    await ctx.close();
  }
}

async function verifyScrollReveals(browser) {
  console.log('[2] 滚动触发入场动效验证（矮视口 + 逐帧采样过渡曲线）…');
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 450 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  for (const target of [
    { path: '/blog', selector: '.post-row', label: '博客文章行', vh: 450 },
    { path: '/projects', selector: '.project-card', label: '项目卡片', vh: 260 },
  ]) {
    await page.setViewportSize({ width: 1440, height: target.vh });
    await page.goto(`${BASE_URL}${target.path}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1300);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);

    const res = await page.evaluate(async (sel) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const els = [...document.querySelectorAll(sel)];
      const below = els.filter((el) => el.dataset.rvState === 'hidden');
      if (!below.length) return { skipped: true, belowCount: 0 };
      const probe = below[0];
      const beforeOp = Number(getComputedStyle(probe).opacity);
      const beforeState = probe.dataset.rvState || '';

      const readTy = () => {
        const m = (getComputedStyle(probe).transform || '').match(/matrix\(([^)]+)\)/);
        return m ? Number(m[1].split(',')[5]) : 0;
      };
      const sampled = [];
      let recording = true;
      const sampleLoop = () => {
        if (!recording) return;
        sampled.push({ o: Number(getComputedStyle(probe).opacity), ty: readTy() });
        requestAnimationFrame(sampleLoop);
      };
      requestAnimationFrame(sampleLoop);

      const startY = window.scrollY;
      for (let i = 1; i <= 50; i++) {
        window.scrollTo({ top: startY + i * 22, behavior: 'instant' });
        await sleep(40);
      }
      await sleep(1500);
      recording = false;
      const finalOp = Number(getComputedStyle(probe).opacity);
      const cleaned = !probe.hasAttribute('data-rv');
      const midSamples = sampled.filter(
        (s) => s.o > 0.01 && (s.o < 0.99 || Math.abs(s.ty) > 0.5),
      ).length;
      return {
        skipped: false,
        belowCount: below.length,
        beforeOp,
        beforeState,
        midSamples,
        finalOp,
        cleaned,
      };
    }, target.selector);

    if (res.skipped) {
      check(
        false,
        `${target.label} 在 ${target.vh}px 矮视口下存在待滚动触发的隐藏元素`,
        `below=${res.belowCount}`,
      );
      continue;
    }
    check(
      res.beforeState === 'hidden' && res.beforeOp < 0.1,
      `${target.label} 滚动前处于视口下方隐藏待入场态`,
      `opacity=${res.beforeOp.toFixed(2)}, state=${res.beforeState}`,
    );
    check(
      res.midSamples >= 4,
      `${target.label} 滚动进入视口时播放了连续入场过渡`,
      `中间过渡帧=${res.midSamples}`,
    );
    check(
      res.finalOp === 1 && res.cleaned,
      `${target.label} 入场结束后稳定为完全可见且动画属性已自动清理`,
      `finalOp=${res.finalOp}, cleaned=${res.cleaned}`,
    );
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE_URL}/blog`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const tagBtn = page.locator('.filter-bar .tag-pill:not(.is-active)').first();
  if ((await tagBtn.count()) > 0) {
    await tagBtn.click();
    await page.waitForTimeout(2500);
    const listState = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.post-row')];
      return {
        count: rows.length,
        allVisible: rows.every((r) => Number(getComputedStyle(r).opacity) === 1),
      };
    });
    check(
      listState.allVisible,
      '切换标签筛选后新列表行正常可见无残留隐藏',
      `rows=${listState.count}`,
    );
  }
  check(errors.length === 0, '列表页滚动与筛选过程无 JS 异常', errors.join('; ') || '0 异常');
  await ctx.close();
}

async function verifyHovers(browser) {
  console.log('[3] 导航 mega menu、悬停与按压微交互实测（computed style 断言）…');
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done',
    { timeout: 10000 },
  );
  await page.waitForTimeout(600);

  // Mega menu hover + sliding indicator + close on leave
  const megaTrigger = page.locator('.desktop-nav .nav-link[aria-haspopup="true"]').first();
  await megaTrigger.hover();
  await page.waitForTimeout(750);
  const megaState = await page.evaluate(() => {
    const panel = document.querySelector('[data-testid="nav-mega-menu"]');
    const expandedLinks = Array.from(
      document.querySelectorAll('.desktop-nav .nav-link[aria-expanded="true"]'),
    ).length;
    const ind = document.querySelector('.nav-indicator');
    const cards = Array.from(document.querySelectorAll('.mega-card'));
    const cardTitles = cards.map((c) => {
      const t = c.querySelector('.mega-title, h3, strong');
      return t ? t.getBoundingClientRect().height : 0;
    });
    const indRect = ind ? ind.getBoundingClientRect() : null;
    return {
      exists: Boolean(panel),
      height: panel ? Math.round(panel.getBoundingClientRect().height) : 0,
      expandedLinks,
      indicatorW: indRect ? Math.round(indRect.width) : 0,
      cardCount: cards.length,
      maxTitleH: cardTitles.length ? Math.max(...cardTitles) : 0,
    };
  });
  check(
    megaState.exists && megaState.height > 120 && megaState.expandedLinks >= 1,
    '悬停导航项展开 mega menu 下拉面板并标记 aria-expanded',
    `h=${megaState.height}, expanded=${megaState.expandedLinks}`,
  );
  check(
    megaState.indicatorW > 30,
    '导航项悬停显示滑动胶囊指示器 .nav-indicator',
    `indicatorW=${megaState.indicatorW}`,
  );
  check(
    megaState.cardCount >= 3 && megaState.maxTitleH < 32,
    'mega menu 方向卡片标题全部单行不折行',
    `cards=${megaState.cardCount}, maxTitleH=${megaState.maxTitleH.toFixed(1)}`,
  );
  await page.screenshot({ path: path.join(OUT_DIR, 'mega-menu-open.png') });

  await page.mouse.move(12, 760);
  await page.waitForTimeout(850);
  const megaClosed = await page.evaluate(() => {
    const panel = document.querySelector('[data-testid="nav-mega-menu"]');
    const collapse = document.querySelector('.mega-collapse');
    const collapseH = collapse ? collapse.getBoundingClientRect().height : 0;
    return !panel || collapseH < 6;
  });
  check(megaClosed, '鼠标移出导航后 mega menu 平滑收起', megaClosed ? 'closed' : 'still open');

  // Hero primary CTA: inner pill scale(1.05) on hover, scale(0.9) on active
  const cta = page.locator('.hero .btn-primary').first();
  await cta.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  const innerBefore = await cta
    .locator('.btn-inner')
    .evaluate((el) => getComputedStyle(el).transform);
  await cta.hover();
  await page.waitForTimeout(650);
  const innerHover = await cta
    .locator('.btn-inner')
    .evaluate((el) => getComputedStyle(el).transform);
  const hoverScale = matrixScale(innerHover);
  check(
    Math.abs(hoverScale - 1.05) < 0.02,
    '主按钮悬停内层胶囊弹性放大 scale(1.05)',
    `scale=${hoverScale.toFixed(3)}, before=${innerBefore}`,
  );

  const ctaBox = await cta.boundingBox();
  await page.evaluate(() => {
    document.addEventListener('click', (e) => e.preventDefault(), { capture: true, once: true });
  });
  await page.mouse.move(ctaBox.x + ctaBox.width / 2, ctaBox.y + ctaBox.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(140);
  const pressScale = matrixScale(
    await cta.locator('.btn-inner').evaluate((el) => getComputedStyle(el).transform),
  );
  await page.mouse.move(10, 10);
  await page.mouse.up();
  check(
    page.url().startsWith(`${BASE_URL}/`) && !page.url().includes('/projects'),
    '按压测试未触发意外导航跳转',
    page.url(),
  );
  check(pressScale < 0.95, '主按钮按压时内层快速回缩 scale(0.9)', `scale=${pressScale.toFixed(3)}`);

  // Theme icon & GitHub pill hovers
  const iconBtn = page.locator('.site-header .theme-btn').first();
  await iconBtn.hover();
  await page.waitForTimeout(600);
  const iconHover = await iconBtn.evaluate((el) => ({
    btnTf: getComputedStyle(el).transform,
    svgTf: getComputedStyle(el.querySelector('svg')).transform,
  }));
  check(
    matrixScale(iconHover.btnTf) > 1.02 && iconHover.svgTf !== 'none',
    '主题切换按钮悬停弹性放大且图标旋转',
    iconHover.svgTf,
  );

  const ghPill = page.locator('.site-header .gh-pill').first();
  if ((await ghPill.count()) > 0) {
    await ghPill.hover();
    await page.waitForTimeout(600);
    const ghTf = await ghPill.evaluate((el) => getComputedStyle(el).transform);
    check(matrixScale(ghTf) > 1.02, 'GitHub 胶囊悬停弹性放大', ghTf);
  }
  await page.mouse.move(10, 10);

  // Project card hover: lift + overlay + CTA pop + media scale
  const card = page.locator('.project-card').first();
  await card.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForFunction(
    () => {
      const c = document.querySelector('.project-card');
      return c && !c.hasAttribute('data-rv');
    },
    { timeout: 6000 },
  );
  await page.waitForTimeout(300);
  const readCardTy = () =>
    card.evaluate((el) => {
      const m = (getComputedStyle(el).transform || '').match(/matrix\(([^)]+)\)/);
      return m ? Number(m[1].split(',')[5]) : 0;
    });
  const cardBeforeTy = await readCardTy();
  await card.hover();
  await page.waitForTimeout(700);
  const cardState = await card.evaluate((el) => {
    const overlay = el.querySelector('.cover-overlay');
    const ctaEl = el.querySelector('.cover-cta');
    const coverMedia = el.querySelector('.cover-img') || el.querySelector('.cover-fallback');
    return {
      overlayOp: overlay ? Number(getComputedStyle(overlay).opacity) : 0,
      ctaOp: ctaEl ? Number(getComputedStyle(ctaEl).opacity) : 0,
      mediaTf: coverMedia ? getComputedStyle(coverMedia).transform : 'none',
    };
  });
  const cardAfterTy = await readCardTy();
  check(
    cardAfterTy < cardBeforeTy - 2,
    '项目卡悬停弹性浮起上移（自身 transform 位移）',
    `ty: ${cardBeforeTy.toFixed(1)} → ${cardAfterTy.toFixed(1)}`,
  );
  check(
    cardState.overlayOp > 0.95 && cardState.ctaOp > 0.95,
    '项目卡封面悬停遮罩与查看按钮淡入',
    `overlayOp=${cardState.overlayOp}, ctaOp=${cardState.ctaOp}`,
  );
  check(
    matrixScale(cardState.mediaTf) > 1.01,
    '封面媒体悬停微缩放',
    `mediaTf=${cardState.mediaTf}`,
  );

  const cardBox = await card.boundingBox();
  await page.screenshot({
    path: path.join(OUT_DIR, 'hover-project-card-light.png'),
    clip: {
      x: Math.max(0, cardBox.x - 20),
      y: Math.max(0, cardBox.y - 24),
      width: Math.min(1420, cardBox.width + 40),
      height: Math.min(880, cardBox.height + 48),
    },
  });
  await page.mouse.move(10, 10);
  await page.waitForTimeout(500);

  // Post row hover on /blog
  await page.goto(`${BASE_URL}/blog`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1400);
  const row = page.locator('.post-row').first();
  await row.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await row.hover();
  await page.waitForTimeout(650);
  const rowState = await row.evaluate((el) => {
    const name = el.querySelector('.p-name');
    const arrow = el.querySelector('.p-arrow');
    return {
      nameTranslate: name ? getComputedStyle(name).translate : 'none',
      arrowBg: arrow ? getComputedStyle(arrow).backgroundColor : '',
      arrowTf: arrow ? getComputedStyle(arrow).transform : 'none',
      beforeOp: Number(getComputedStyle(el, '::before').opacity),
    };
  });
  const txMatch = rowState.nameTranslate.match(/([\d.]+)px/);
  const tx = txMatch ? Number(txMatch[1]) : 0;
  check(tx > 3, '文章行悬停标题向右弹性滑动', `translateX=${tx}px`);
  check(
    rowState.arrowBg === 'rgb(181, 147, 255)' && matrixScale(rowState.arrowTf) > 1.05,
    '文章行悬停右侧箭头变为品牌紫圆形并放大',
    `${rowState.arrowBg}, ${rowState.arrowTf}`,
  );
  check(rowState.beforeOp > 0.95, '文章行悬停圆角柔光衬底淡入', `opacity=${rowState.beforeOp}`);
  await row.screenshot({ path: path.join(OUT_DIR, 'hover-post-row-light.png') });

  const tag = page.locator('.filter-bar .tag-pill:not(.is-active)').first();
  if ((await tag.count()) > 0) {
    await tag.hover();
    await page.waitForTimeout(600);
    const tagTf = await tag.evaluate((el) => getComputedStyle(el).transform);
    check(matrixScale(tagTf) > 1.02, '标签筛选胶囊悬停弹性放大', tagTf);
    await page.mouse.move(10, 10);
  }

  // Scroll minimize -> floating capsule -> restore on scroll up
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done',
    { timeout: 10000 },
  );
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.scrollTo({ top: 420, behavior: 'instant' }));
  await page.waitForTimeout(750);
  const minimizedState = await page.evaluate(() => {
    const header = document.querySelector('.site-header');
    const mini = document.querySelector('.mini-float');
    return {
      minimized: header?.classList.contains('is-minimized'),
      miniShow: mini?.classList.contains('show'),
      miniOp: mini ? Number(getComputedStyle(mini).opacity) : 0,
    };
  });
  check(
    minimizedState.minimized && minimizedState.miniShow && minimizedState.miniOp > 0.9,
    '向下滚动后顶栏折叠并浮现右上角悬浮快捷胶囊',
    JSON.stringify(minimizedState),
  );

  await page.evaluate(() => window.scrollTo({ top: 40, behavior: 'instant' }));
  await page.waitForTimeout(800);
  const restoredState = await page.evaluate(() => ({
    minimized: document.querySelector('.site-header')?.classList.contains('is-minimized'),
    miniOp: Number(getComputedStyle(document.querySelector('.mini-float')).opacity),
  }));
  check(
    !restoredState.minimized && restoredState.miniOp < 0.1,
    '回到顶部后恢复完整顶栏并隐藏悬浮胶囊',
    JSON.stringify(restoredState),
  );

  // Dark theme card hover on /projects
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'dark';
    try {
      localStorage.setItem('steph-theme', 'dark');
    } catch {
      /* noop */
    }
  });
  await page.goto(`${BASE_URL}/projects`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  const darkCard = page.locator('.project-card').first();
  await darkCard.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await darkCard.hover();
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT_DIR, 'projects-dark-hover-full.png') });
  const darkOverlay = await darkCard
    .locator('.cover-overlay')
    .evaluate((el) => Number(getComputedStyle(el).opacity));
  check(darkOverlay > 0.95, '深色主题下项目卡悬停遮罩同样完整生效', `overlayOp=${darkOverlay}`);

  check(errors.length === 0, '悬停与滚动交互全程无 JS 异常', errors.join('; ') || '0 异常');
  await ctx.close();
}

const browser = await launchBrowser();
try {
  await verifyNoStaticFlash(browser);
  await verifyScrollReveals(browser);
  await verifyHovers(browser);
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(`\n[verify-interactions] ${failures.length} 项未通过：`);
  for (const f of failures) console.error(`  ✘ ${f}`);
  process.exit(1);
}
console.log('\n[verify-interactions] 全部首屏无闪屏、滚动入场、悬停微交互验收项通过 ✔');
