import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { ROOT_DIR } from './lib/env.mjs';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const OUT_DIR = path.join(ROOT_DIR, 'artifacts', 'qa');
fs.mkdirSync(OUT_DIR, { recursive: true });

const launchOpts = { headless: true };
const channel = process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined);
if (channel) launchOpts.channel = channel;

function assert(cond, message, failures) {
  if (!cond) failures.push(message);
  else console.log(`  ✔ ${message}`);
}

function contrastRatio(rgbA, rgbB) {
  const lum = (str) => {
    const m = str.match(/\d+(\.\d+)?/g).slice(0, 3).map((v) => Number(v) / 255);
    const [r, g, b] = m.map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const l1 = lum(rgbA);
  const l2 = lum(rgbB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function installHeroRecorder() {
  window.__heroTrace = { done: false, samples: [], state: '' };
  let start = null;
  function tick(now) {
    const trace = window.__heroTrace;
    const stage = document.querySelector('[data-testid="hero-stage"]');
    if (stage && stage.dataset.heroState === 'running' && start === null) start = now;
    if (start !== null) {
      const t = now - start;
      const actor = document.querySelector('[data-testid="hero-actor"]');
      const period = document.querySelector('.hero-stage .period');
      if (actor && period && t >= 1520 && t <= 1950) {
        const ar = actor.getBoundingClientRect();
        const pr = period.getBoundingClientRect();
        const scale = (actor.offsetWidth || 27) / 27;
        const m = new DOMMatrixReadOnly(getComputedStyle(actor).transform);
        trace.samples.push({
          t,
          dx: Math.abs((ar.left + ar.width / 2) - (pr.left + pr.width / 2)),
          db: Math.abs(ar.bottom - (pr.bottom - 5 * scale)),
          opacity: Number(getComputedStyle(actor).opacity),
          sx: m.a,
          sy: m.d,
        });
      }
      if (t > 2400) {
        trace.done = true;
        trace.state = stage ? stage.dataset.heroState : '';
        return;
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

async function measureSettle(browser, { colorScheme = 'light', outPrefix = 'light' } = {}) {
  const failures = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: 'light',
  });
  await context.addInitScript((theme) => {
    try { localStorage.setItem('steph-theme', theme); } catch {}
  }, colorScheme);
  await context.addInitScript(installHeroRecorder);
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__heroTrace && window.__heroTrace.done, { timeout: 15000 });
  const settle = await page.evaluate(() => window.__heroTrace);

  const good = settle.samples.filter((s) => s.opacity > 0.98 && Math.abs(s.sx - 1) < 0.002 && Math.abs(s.sy - 1) < 0.002);
  assert(good.length >= 4, `${outPrefix}: 1.56–1.88s 静止窗口采集到足够帧数（${good.length} 帧）`, failures);
  if (good.length) {
    const maxDx = Math.max(...good.map((s) => s.dx));
    const maxDb = Math.max(...good.map((s) => s.db));
    assert(maxDx <= 2, `${outPrefix}: 方块与句号落点水平中心偏差 ≤ 2px（实测最大 ${maxDx.toFixed(3)}px）`, failures);
    assert(maxDb <= 2, `${outPrefix}: 方块底部与句号基线偏差 ≤ 2px（实测最大 ${maxDb.toFixed(3)}px）`, failures);
  }

  await page.waitForFunction(() => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done', { timeout: 6000 });
  const finalState = await page.evaluate(() => {
    const actor = document.querySelector('[data-testid="hero-actor"]');
    const period = document.querySelector('.hero-stage .period');
    const actorStyle = getComputedStyle(actor);
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const leadColor = getComputedStyle(document.querySelector('.hero-copy .lead')).color;
    return {
      actorOpacity: Number(actorStyle.opacity),
      periodOpacity: Number(getComputedStyle(period).opacity),
      bodyBg,
      leadColor,
      purpleVar: getComputedStyle(document.documentElement).getPropertyValue('--jitter-purple').trim().toLowerCase(),
      htmlTheme: document.documentElement.dataset.theme,
    };
  });
  assert(finalState.actorOpacity === 0, `${outPrefix}: 终态紫方块完全退场 opacity=0`, failures);
  assert(finalState.periodOpacity === 1, `${outPrefix}: 终态真句号完全显现 opacity=1`, failures);
  assert(finalState.purpleVar === '#b593ff', `${outPrefix}: 紫方块色值保持 #b593ff`, failures);
  assert(finalState.htmlTheme === colorScheme, `${outPrefix}: HTML 主题属性为 ${colorScheme}`, failures);
  assert(contrastRatio(finalState.leadColor, finalState.bodyBg) >= 4.5, `${outPrefix}: 主题文字对比度 ≥ 4.5（实测 ${contrastRatio(finalState.leadColor, finalState.bodyBg).toFixed(2)}）`, failures);

  const bodyText = await page.locator('body').innerText();
  assert(!/Motion\s*Lab|Motion\s*Studio|重新播放|\bReplay\b/i.test(bodyText), `${outPrefix}: 页面无 Motion Lab / Replay 残留文案`, failures);
  assert((await page.locator('a[href="/lab"]').count()) === 0, `${outPrefix}: 无 /lab 链接`, failures);
  assert(await page.locator('#home-featured').isVisible(), `${outPrefix}: 精选项目区块存在且可见`, failures);

  await page.screenshot({ path: path.join(OUT_DIR, `hero-${outPrefix}-done.png`) });
  await page.screenshot({ path: path.join(OUT_DIR, `home-${outPrefix}-full.png`), fullPage: true });
  assert(pageErrors.length === 0, `${outPrefix}: 页面运行无未捕获 JS 异常（${pageErrors.join('; ') || '0'}）`, failures);

  await context.close();
  return failures;
}

async function captureMidSettle(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => { try { localStorage.setItem('steph-theme', 'light'); } catch {} });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => {
    const stage = document.querySelector('[data-testid="hero-stage"]');
    const actor = document.querySelector('[data-testid="hero-actor"]');
    const period = document.querySelector('.hero-stage .period');
    if (!stage || stage.dataset.heroState !== 'running') return false;
    const ar = actor.getBoundingClientRect();
    const pr = period.getBoundingClientRect();
    const scale = (actor.offsetWidth || 27) / 27;
    return Number(getComputedStyle(period).opacity) < 0.02 &&
      Math.abs(Number(getComputedStyle(actor).opacity) - 1) < 0.01 &&
      Math.abs(ar.bottom - (pr.bottom - 5 * scale)) < 1.5;
  }, { timeout: 6000, polling: 'raf' });
  await page.screenshot({ path: path.join(OUT_DIR, 'hero-light-settle-square.png') });
  await context.close();
}

const failures = [];
const browser = await chromium.launch(launchOpts);
try {
  console.log('[motion] 浅色桌面主题验证…');
  failures.push(...(await measureSettle(browser, { colorScheme: 'light', outPrefix: 'light' })));

  console.log('[motion] 深色桌面主题验证…');
  failures.push(...(await measureSettle(browser, { colorScheme: 'dark', outPrefix: 'dark' })));

  console.log('[motion] 手动切换按钮与 localStorage 记忆验证…');
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p2 = await ctx.newPage();
    await p2.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await p2.evaluate(() => { try { localStorage.removeItem('steph-theme'); } catch {} });
    await p2.reload({ waitUntil: 'domcontentloaded' });
    await p2.click('button[aria-label="切换到深色模式"]');
    const after = await p2.evaluate(() => ({ theme: document.documentElement.dataset.theme, saved: localStorage.getItem('steph-theme') }));
    assert(after.theme === 'dark' && after.saved === 'dark', '主题切换按钮可切换深色并写入 localStorage', failures);
    await p2.reload({ waitUntil: 'domcontentloaded' });
    const persisted = await p2.evaluate(() => document.documentElement.dataset.theme);
    assert(persisted === 'dark', '刷新页面后深色主题记忆保持', failures);
    await ctx.close();
  }

  console.log('[motion] prefers-reduced-motion 验证…');
  {
    const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done', { timeout: 3000 });
    const pOp = await page.$eval('.hero-stage .period', (el) => Number(getComputedStyle(el).opacity));
    assert(pOp === 1, '开启减弱动效时立即呈现终态（真句号直接可见）', failures);
    await ctx.close();
  }

  console.log('[motion] 禁用 JavaScript SSR 可读性验证…');
  {
    const rawRes = await fetch(`${BASE_URL}/`);
    const rawHtml = await rawRes.text();
    assert(rawRes.status === 200 && rawHtml.includes('Ideas') && rawHtml.includes('in motion'), '无 JS 原始 SSR HTML 标题内容完整输出', failures);

    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    const stageText = (await page.locator('.hero-stage').textContent()) || '';
    const box = await page.locator('.hero-stage').boundingBox();
    assert(stageText.includes('Ideas') && stageText.includes('motion') && Boolean(box && box.height > 40), `禁用 JS 的浏览器中标题 DOM 可见（height=${box?.height ?? 0}）`, failures);
    await ctx.close();
  }

  console.log('[motion] 移动端 390px 无横向溢出验证…');
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    for (const route of ['/', '/blog', '/projects', '/fragments', '/about']) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForTimeout(800);
      const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      assert(dims.sw <= dims.iw + 1, `移动端 ${route} 无横向溢出（scrollWidth=${dims.sw}, innerWidth=${dims.iw}）`, failures);
    }
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done', { timeout: 6000 }).catch(() => undefined);
    await page.screenshot({ path: path.join(OUT_DIR, 'mobile-home-light.png') });
    await ctx.close();
  }

  try {
    await captureMidSettle(browser);
    console.log('  ✔ 已抓取静止窗口紫方块落点截图 artifacts/qa/hero-light-settle-square.png');
  } catch (e) {
    failures.push(`静止窗口截图抓取失败: ${e.message}`);
  }
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(`\n[verify-motion] 共 ${failures.length} 项未通过：`);
  failures.forEach((f) => console.error(`  ✘ ${f}`));
  process.exit(1);
}
console.log('\n[verify-motion] 全部动效与主题验收项通过 ✔');
