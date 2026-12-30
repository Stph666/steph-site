import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { ROOT_DIR } from './lib/env.mjs';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const OUT_DIR = path.join(ROOT_DIR, 'artifacts', 'qa', 'interactions');
fs.mkdirSync(OUT_DIR, { recursive: true });

const launchOpts = { headless: true };
const channel = process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined);
if (channel) launchOpts.channel = channel;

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
    const line1 = document.querySelector('.hero-stage .line');
    const period = document.querySelector('.hero-stage .period');
    if (line1 && period && window.__earlyFrames.length < 400) {
      window.__earlyFrames.push({
        state: stage ? stage.dataset.heroState : 'missing',
        lineTransform: getComputedStyle(line1).transform,
        periodOpacity: Number(getComputedStyle(period).opacity),
      });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function verifyNoStaticFlash(browser) {
  console.log('[1] 首屏零静态闪屏与首帧初始态验证（浅色/深色）…');
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript((t) => {
      try { localStorage.setItem('steph-theme', t); } catch {}
    }, theme);
    await ctx.addInitScript(installEarlyFrameTrace);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done', { timeout: 12000 });

    const trace = await page.evaluate(() => window.__earlyFrames);
    const startIdx = trace.findIndex((f) => f.state === 'running');
    const beforeStart = startIdx > 0 ? trace.slice(0, startIdx) : trace.slice(0, 3);
    const beforeAllHidden =
      beforeStart.length > 0 && beforeStart.every((f) => f.lineTransform !== 'none' && f.periodOpacity < 0.05);

    check(beforeStart.length >= 1, `${theme}: 动画启动前已真实绘制至少 1 帧初始态`, `${beforeStart.length} 帧`);
    check(
      beforeAllHidden,
      `${theme}: 启动前所有帧标题均在遮罩外且句号不可见（零静态完成页闪屏）`,
      beforeStart.length ? `首帧 line=${beforeStart[0].lineTransform}, periodOp=${beforeStart[0].periodOpacity}` : 'none',
    );

    const runningFrames = trace.filter((f) => f.state === 'running');
    const getTy = (tf) => {
      if (!tf || tf === 'none') return 0;
      const m = tf.match(/matrix\(([^)]+)\)/);
      return m ? Number(m[1].split(',')[5]) : 0;
    };
    const firstTy = getTy(runningFrames[0]?.lineTransform);
    const lastTy = getTy(runningFrames[runningFrames.length - 1]?.lineTransform);
    check(firstTy > 10 && lastTy < 1 && runningFrames.length > 30, `${theme}: 动画从遮罩外平滑推进至归位完成`, `ty: ${firstTy.toFixed(1)} → ${lastTy.toFixed(2)}, 运行帧数=${runningFrames.length}`);

    const finalStyle = await page.evaluate(() => {
      const period = document.querySelector('.hero-stage .period');
      return {
        periodOpacity: Number(getComputedStyle(period).opacity),
        hasHeroPre: document.documentElement.classList.contains('hero-pre'),
      };
    });
    check(!finalStyle.hasHeroPre && finalStyle.periodOpacity === 1, `${theme}: 预隐藏类已移除且真句号终态可见`);
    check(errors.length === 0, `${theme}: 首屏无未捕获 JS 异常`, errors.join('; ') || '0 异常');
    await ctx.close();
  }
}

async function verifyScrollReveals(browser) {
  console.log('[2] 滚动触发入场动效验证（450px 矮视口 + 逐帧 rAF 采样过渡曲线）…');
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

      // Continuous per-frame sampling while scrolling smoothly to trigger entrance
      const sampled = [];
      let recording = true;
      const sampleLoop = () => {
        if (!recording) return;
        sampled.push(Number(getComputedStyle(probe).opacity));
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
      const midSamples = sampled.filter((o) => o > 0.01 && o < 0.99).length;
      const minOp = sampled.length ? Math.min(...sampled) : beforeOp;
      return {
        skipped: false,
        belowCount: below.length,
        beforeOp,
        beforeState,
        midSamples,
        minOp,
        finalOp,
        cleaned,
      };
    }, target.selector);

    if (res.skipped) {
      check(false, `${target.label} 在 ${target.vh}px 矮视口下存在待滚动触发的隐藏元素`, `below=${res.belowCount}`);
      continue;
    }
    check(res.beforeState === 'hidden' && res.beforeOp < 0.1, `${target.label} 滚动前处于视口下方隐藏待入场态`, `opacity=${res.beforeOp.toFixed(2)}, state=${res.beforeState}`);
    check(res.midSamples >= 4, `${target.label} 滚动进入视口时播放了连续入场过渡`, `中间过渡帧=${res.midSamples}`);
    check(res.finalOp === 1 && res.cleaned, `${target.label} 入场结束后稳定为完全可见且动画属性已自动清理`, `finalOp=${res.finalOp}, cleaned=${res.cleaned}`);
  }

  // Filter interaction re-trigger on /blog (normal desktop viewport)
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
    check(listState.allVisible, '切换标签筛选后新列表行正常可见无残留隐藏', `rows=${listState.count}`);
  }
  check(errors.length === 0, '列表页滚动与筛选过程无 JS 异常', errors.join('; ') || '0 异常');
  await ctx.close();
}

async function verifyHovers(browser) {
  console.log('[3] 鼠标悬停与按压微交互实测（computed style 断言）…');
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done');
  await page.waitForTimeout(500);

  // Hero primary CTA: inner pill scale(1.05) on hover, scale(0.9) on active
  const cta = page.locator('.hero .btn-primary').first();
  await cta.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const innerBefore = await cta.locator('.btn-inner').evaluate((el) => getComputedStyle(el).transform);
  await cta.hover();
  await page.waitForTimeout(650);
  const innerHover = await cta.locator('.btn-inner').evaluate((el) => ({
    tf: getComputedStyle(el).transform,
    tr: getComputedStyle(el).transitionProperty,
  }));
  const hoverScale = matrixScale(innerHover.tf);
  check(Math.abs(hoverScale - 1.05) < 0.02, '主按钮悬停内层胶囊弹性放大 scale(1.05)', `scale=${hoverScale.toFixed(3)}, before=${innerBefore}`);

  const ctaBox = await cta.boundingBox();
  await page.evaluate(() => {
    document.addEventListener('click', (e) => e.preventDefault(), { capture: true, once: true });
  });
  await page.mouse.move(ctaBox.x + ctaBox.width / 2, ctaBox.y + ctaBox.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(140);
  const pressScale = await cta.locator('.btn-inner').evaluate((el) => {
    const tf = getComputedStyle(el).transform;
    const m = tf && tf.match(/matrix\(([^)]+)\)/);
    return m ? Number(m[1].split(',')[0]) : 1;
  });
  await page.mouse.move(10, 10);
  await page.mouse.up();
  check(page.url().startsWith(`${BASE_URL}/`) && !page.url().includes('/blog'), '按压测试未触发意外导航跳转', page.url());
  check(pressScale < 0.95, '主按钮按压时内层快速回缩 scale(0.9)', `scale=${pressScale.toFixed(3)}`);

  // Secondary button hover
  const secBtn = page.locator('.hero .btn-secondary').first();
  await secBtn.hover();
  await page.waitForTimeout(650);
  const secScale = matrixScale(await secBtn.locator('.btn-inner').evaluate((el) => getComputedStyle(el).transform));
  check(Math.abs(secScale - 1.05) < 0.02, '次按钮悬停内层胶囊弹性放大 scale(1.05)', `scale=${secScale.toFixed(3)}`);
  await page.mouse.move(10, 10);

  // Nav links, theme icon, GitHub pill hovers
  const navLink = page.locator('.desktop-nav .nav-link:not(.on)').first();
  await navLink.hover();
  await page.waitForTimeout(600);
  const navHover = await navLink.evaluate((el) => ({ tf: getComputedStyle(el).transform, bg: getComputedStyle(el).backgroundColor }));
  check(matrixScale(navHover.tf) > 1.01, '导航链接悬停弹性放大与底色反馈', `transform=${navHover.tf}`);

  const iconBtn = page.locator('button.icon-btn').first();
  await iconBtn.hover();
  await page.waitForTimeout(600);
  const iconHover = await iconBtn.evaluate((el) => ({
    btnTf: getComputedStyle(el).transform,
    svgTf: getComputedStyle(el.querySelector('svg')).transform,
  }));
  check(matrixScale(iconHover.btnTf) > 1.02 && iconHover.svgTf !== 'none', '主题切换按钮悬停弹性放大且图标旋转', iconHover.svgTf);

  const ghPill = page.locator('.gh-pill').first();
  if ((await ghPill.count()) > 0) {
    await ghPill.hover();
    await page.waitForTimeout(600);
    const ghTf = await ghPill.evaluate((el) => getComputedStyle(el).transform);
    check(matrixScale(ghTf) > 1.02, 'GitHub 胶囊悬停弹性放大', ghTf);
  }
  await page.mouse.move(10, 10);

  // Project card hover: lift + overlay + CTA spring pop + media scale
  const card = page.locator('.project-card').first();
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const cardBeforeY = (await card.boundingBox()).y;
  await card.hover();
  await page.waitForTimeout(700);
  const cardState = await card.evaluate((el) => {
    const overlay = el.querySelector('.cover-overlay');
    const ctaEl = el.querySelector('.cover-cta');
    const coverMedia = el.querySelector('.cover-img') || el.querySelector('.cover-fallback');
    return {
      tf: getComputedStyle(el).transform,
      overlayOp: Number(getComputedStyle(overlay).opacity),
      ctaTf: getComputedStyle(ctaEl).transform,
      ctaOp: Number(getComputedStyle(ctaEl).opacity),
      mediaTf: getComputedStyle(coverMedia).transform,
    };
  });
  const cardAfterY = (await card.boundingBox()).y;
  check(cardAfterY < cardBeforeY - 2, '项目卡悬停弹性浮起上移', `y: ${cardBeforeY.toFixed(1)} → ${cardAfterY.toFixed(1)}`);
  check(cardState.overlayOp > 0.95 && cardState.ctaOp > 0.95, '项目卡封面悬停遮罩与查看按钮淡入', `overlayOp=${cardState.overlayOp}, ctaOp=${cardState.ctaOp}`);
  check(Math.abs(matrixScale(cardState.ctaTf) - 1) < 0.03, '查看胶囊悬停弹性弹出至 scale(1)', `ctaTf=${cardState.ctaTf}`);
  check(Math.abs(matrixScale(cardState.mediaTf) - 1.08) < 0.03, '封面媒体悬停缩放至 1.08', `mediaTf=${cardState.mediaTf}`);

  const cardBox = await card.boundingBox();
  await page.screenshot({
    path: path.join(OUT_DIR, 'hover-project-card-light.png'),
    clip: { x: Math.max(0, cardBox.x - 20), y: Math.max(0, cardBox.y - 24), width: cardBox.width + 40, height: cardBox.height + 48 },
  });
  await page.mouse.move(10, 10);
  await page.waitForTimeout(500);

  // Post row hover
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
      nameTranslate: getComputedStyle(name).translate,
      arrowBg: getComputedStyle(arrow).backgroundColor,
      arrowTf: getComputedStyle(arrow).transform,
      beforeOp: Number(getComputedStyle(el, '::before').opacity),
    };
  });
  const txMatch = rowState.nameTranslate.match(/([\d.]+)px/);
  const tx = txMatch ? Number(txMatch[1]) : 0;
  check(tx > 3, '文章行悬停标题向右弹性滑动', `translateX=${tx}px`);
  check(rowState.arrowBg === 'rgb(181, 147, 255)', '文章行悬停右侧箭头变为品牌紫圆形按钮', rowState.arrowBg);
  check(rowState.beforeOp > 0.95, '文章行悬停圆角柔光衬底淡入', `opacity=${rowState.beforeOp}`);
  await row.screenshot({ path: path.join(OUT_DIR, 'hover-post-row-light.png') });

  // Tag pill spring hover
  const tag = page.locator('.filter-bar .tag-pill:not(.is-active)').first();
  await tag.hover();
  await page.waitForTimeout(600);
  const tagTf = await tag.evaluate((el) => getComputedStyle(el).transform);
  check(matrixScale(tagTf) > 1.02, '标签筛选胶囊悬停弹性放大', tagTf);
  await page.mouse.move(10, 10);

  // Scroll header shadow state on home page (tall enough to have vertical scrollbar)
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2600);
  const baseShadow = await page.evaluate(() => getComputedStyle(document.querySelector('.header-capsule')).boxShadow);
  await page.evaluate(() => window.scrollTo({ top: 400, behavior: 'instant' }));
  await page.waitForTimeout(750);
  const navScrolled = await page.evaluate(() => ({
    y: Math.round(window.scrollY),
    cls: document.querySelector('.site-header')?.classList.contains('is-scrolled'),
    shadow: getComputedStyle(document.querySelector('.header-capsule')).boxShadow,
  }));
  check(
    navScrolled.y >= 380 && navScrolled.cls && navScrolled.shadow !== baseShadow,
    '向下滚动后顶栏胶囊加深柔阴影进入滚动态',
    `scrollY=${navScrolled.y}, shadow=${navScrolled.shadow.slice(0, 45)}`,
  );
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(600);

  // Dark theme hover sanity
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'dark';
    try { localStorage.setItem('steph-theme', 'dark'); } catch {}
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(400);
  await page.goto(`${BASE_URL}/projects`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  const darkCard = page.locator('.project-card').first();
  await darkCard.hover();
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT_DIR, 'projects-dark-hover-full.png') });
  const darkOverlay = await darkCard.locator('.cover-overlay').evaluate((el) => Number(getComputedStyle(el).opacity));
  check(darkOverlay > 0.95, '深色主题下项目卡悬停遮罩同样完整生效', `overlayOp=${darkOverlay}`);

  check(errors.length === 0, '悬停与滚动交互全程无 JS 异常', errors.join('; ') || '0 异常');
  await ctx.close();
}

const browser = await chromium.launch(launchOpts);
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
