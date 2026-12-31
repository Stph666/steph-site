import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from './lib/env.mjs';
import { launchBrowser } from './lib/browser.mjs';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const OUT_DIR = path.join(ROOT_DIR, 'artifacts', 'qa');
fs.mkdirSync(OUT_DIR, { recursive: true });

function assert(cond, message, failures) {
  if (!cond) failures.push(message);
  else console.log(`  ✔ ${message}`);
}

function contrastRatio(rgbA, rgbB) {
  const lum = (str) => {
    const m = str
      .match(/\d+(\.\d+)?/g)
      .slice(0, 3)
      .map((v) => Number(v) / 255);
    const [r, g, b] = m.map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const l1 = lum(rgbA);
  const l2 = lum(rgbB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function installHeroRecorder() {
  window.__heroTrace = { samples: [], doneAt: null };
  const tick = () => {
    const trace = window.__heroTrace;
    if (!trace) return;
    const stage = document.querySelector('[data-testid="hero-stage"]');
    const header = document.querySelector('.site-header');
    const h1 = document.querySelector('.hero-title');
    const lottie = document.querySelector('.hero-lottie');
    if (trace.samples.length < 900) {
      trace.samples.push({
        t: Math.round(performance.now()),
        state: stage ? stage.dataset.heroState : 'missing',
        boot: document.documentElement.classList.contains('hero-boot'),
        headerOp: header ? Number(getComputedStyle(header).opacity) : 1,
        h1Op: h1 ? Number(getComputedStyle(h1).opacity) : 1,
        lottieOp: lottie ? Number(getComputedStyle(lottie).opacity) : 0,
      });
    }
    if (stage && stage.dataset.heroState === 'done') {
      if (trace.doneAt === null) trace.doneAt = performance.now();
      if (performance.now() - trace.doneAt < 600) {
        requestAnimationFrame(tick);
      }
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function measureVisibleLottie() {
  const root = document.querySelector('.hero-lottie');
  if (!root) return { visible: 0, fill: null, svgCount: 0 };
  const paths = Array.from(root.querySelectorAll('path'));
  let visible = 0;
  const fills = [];
  for (const p of paths) {
    if (p.closest('defs, clipPath, mask, symbol, pattern')) continue;
    let node = p;
    let effOp = 1;
    let hidden = false;
    while (node && node !== root) {
      const cs = getComputedStyle(node);
      effOp *= Number(cs.opacity ?? 1);
      if (cs.display === 'none' || cs.visibility === 'hidden') hidden = true;
      node = node.parentElement;
    }
    const bb = p.getBBox();
    if (effOp > 0.9 && !hidden && bb.width > 3 && bb.height > 3) {
      visible += 1;
      if (fills.length < 20) fills.push(getComputedStyle(p).fill || p.getAttribute('fill') || '');
    }
  }
  const fillLum = (str) => {
    const m = (str || '').match(/\d+(\.\d+)?/g);
    if (!m || m.length < 3) return null;
    const [r, g, b] = m.slice(0, 3).map((v) => Number(v) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const lums = fills.map(fillLum).filter((v) => v !== null);
  const avgLum = lums.length ? lums.reduce((a, b) => a + b, 0) / lums.length : null;
  return { visible, avgLum, svgCount: root.querySelectorAll('svg').length };
}

async function measureSettle(browser, { colorScheme = 'light', outPrefix = 'light' } = {}) {
  const failures = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme,
  });
  await context.addInitScript((theme) => {
    try {
      localStorage.setItem('steph-theme', theme);
    } catch {
      /* noop */
    }
  }, colorScheme);
  await context.addInitScript(installHeroRecorder);
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done',
    { timeout: 15000 },
  );
  await page.waitForTimeout(700);
  const trace = await page.evaluate(() => window.__heroTrace.samples);

  const bootSamples = trace.filter(
    (s) =>
      s.boot ||
      (s.state === 'idle' && s.t < (trace.find((x) => x.state === 'running')?.t ?? Infinity)),
  );
  assert(
    bootSamples.length >= 1 && bootSamples.every((s) => s.headerOp < 0.05 && s.h1Op < 0.05),
    `${outPrefix}: 首屏动画就绪前顶栏与静态 h1 全程透明度为 0（无静态页闪屏）`,
    failures,
  );

  const runningCount = trace.filter((s) => s.state === 'running').length;
  assert(
    runningCount >= 20,
    `${outPrefix}: Lottie 开场动效连续运行帧数充足（${runningCount} 帧）`,
    failures,
  );

  const finalState = await page.evaluate(measureVisibleLottie);
  const meta = await page.evaluate(() => {
    const stage = document.querySelector('[data-testid="hero-stage"]');
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const lead = document.querySelector('.hero-lead');
    const pill = document.querySelector('.hero-pill');
    const cta =
      document.querySelector('.hero-cta .btn-inner') || document.querySelector('.hero-cta');
    return {
      heroMode: stage?.dataset.heroMode,
      lottieReady: stage?.dataset.lottieReady,
      lottieOp: Number(getComputedStyle(document.querySelector('.hero-lottie')).opacity),
      bootLeft: document.documentElement.classList.contains('hero-boot'),
      bodyBg,
      leadColor: lead ? getComputedStyle(lead).color : '',
      leadOp: lead ? Number(getComputedStyle(lead).opacity) : 0,
      pillOp: pill ? Number(getComputedStyle(pill).opacity) : 0,
      ctaBg: cta ? getComputedStyle(cta).backgroundColor : '',
      htmlTheme: document.documentElement.dataset.theme,
    };
  });

  assert(
    meta.heroMode === 'lottie' && meta.lottieReady === 'true' && meta.lottieOp > 0.99,
    `${outPrefix}: Lottie 定稿态已挂载且容器完全不透明`,
    failures,
  );
  assert(
    finalState.visible >= 28 && finalState.svgCount === 1,
    `${outPrefix}: Lottie 定稿字形清晰可见（可见图形 ${finalState.visible} 个，svg=${finalState.svgCount}）`,
    failures,
  );
  assert(
    finalState.avgLum !== null &&
      (colorScheme === 'dark' ? finalState.avgLum > 0.65 : finalState.avgLum < 0.15),
    `${outPrefix}: Lottie 字形配色与${colorScheme === 'dark' ? '深' : '浅'}色主题匹配（字形亮度均值 ${(finalState.avgLum ?? -1).toFixed(3)}）`,
    failures,
  );
  assert(
    !meta.bootLeft && meta.heroMode === 'lottie',
    `${outPrefix}: hero-boot 预隐藏类已移除`,
    failures,
  );
  assert(meta.htmlTheme === colorScheme, `${outPrefix}: HTML 主题属性为 ${colorScheme}`, failures);
  assert(
    meta.leadOp > 0.99 && meta.pillOp > 0.99,
    `${outPrefix}: 首屏灰胶囊与副标题入场完成后完全可见`,
    failures,
  );
  assert(
    contrastRatio(meta.leadColor, meta.bodyBg) >= 4.5,
    `${outPrefix}: 副标题文字对比度 ≥ 4.5（实测 ${contrastRatio(meta.leadColor, meta.bodyBg).toFixed(2)}）`,
    failures,
  );
  const ctaRgb = meta.ctaBg.match(/\d+(\.\d+)?/g)?.map(Number) || [];
  assert(
    ctaRgb.length >= 3 && ctaRgb[2] > ctaRgb[1] && ctaRgb[0] > ctaRgb[1],
    `${outPrefix}: 首屏主按钮为品牌紫胶囊（${meta.ctaBg}）`,
    failures,
  );
  assert(
    (await page.locator('[data-testid="hero-actor"], .hero-actor').count()) === 0,
    `${outPrefix}: 首屏无旧紫色方块元素残留`,
    failures,
  );

  const bodyText = await page.locator('body').innerText();
  assert(
    !/Motion\s*Lab|Motion\s*Studio|重新播放|\bReplay\b/i.test(bodyText),
    `${outPrefix}: 页面无 Motion Lab / Replay 残留文案`,
    failures,
  );
  assert(
    (await page.locator('a[href="/lab"]').count()) === 0,
    `${outPrefix}: 无 /lab 链接`,
    failures,
  );
  assert(
    await page.locator('#home-featured').isVisible(),
    `${outPrefix}: 精选项目区块存在且可见`,
    failures,
  );

  await page.screenshot({ path: path.join(OUT_DIR, `hero-${outPrefix}-done.png`) });
  await page.screenshot({ path: path.join(OUT_DIR, `home-${outPrefix}-full.png`), fullPage: true });
  assert(
    pageErrors.length === 0,
    `${outPrefix}: 页面运行无未捕获 JS 异常（${pageErrors.join('; ') || '0'}）`,
    failures,
  );

  await context.close();
  return failures;
}

const failures = [];
const browser = await launchBrowser();
try {
  console.log('[motion] 浅色桌面主题验证…');
  failures.push(...(await measureSettle(browser, { colorScheme: 'light', outPrefix: 'light' })));

  console.log('[motion] 深色桌面主题验证…');
  failures.push(...(await measureSettle(browser, { colorScheme: 'dark', outPrefix: 'dark' })));

  console.log('[motion] 手动切换按钮与 localStorage 记忆验证（切换不重播、无白块）…');
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p2 = await ctx.newPage();
    await p2.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await p2.evaluate(() => {
      try {
        localStorage.removeItem('steph-theme');
      } catch {}
    });
    await p2.reload({ waitUntil: 'networkidle' });
    await p2.waitForFunction(
      () => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done',
      { timeout: 10000 },
    );

    await p2.evaluate(() => {
      window.__stateLog = [];
      const stage = document.querySelector('[data-testid="hero-stage"]');
      const obs = new MutationObserver(() => window.__stateLog.push(stage.dataset.heroState));
      obs.observe(stage, { attributes: true, attributeFilter: ['data-hero-state'] });
      window.__stopStateLog = () => obs.disconnect();
    });
    await p2.click('button[aria-label="切换到深色模式"]');
    await p2.waitForTimeout(700);
    const after = await p2.evaluate(
      (fnStr) => ({
        theme: document.documentElement.dataset.theme,
        saved: localStorage.getItem('steph-theme'),
        state: document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState,
        stateLog: window.__stateLog.slice(),
        letters: eval(`(${fnStr})`)(),
      }),
      measureVisibleLottie.toString(),
    );
    assert(
      after.theme === 'dark' && after.saved === 'dark',
      '主题切换按钮可切换深色并写入 localStorage',
      failures,
    );
    assert(
      after.state === 'done' &&
        !after.stateLog.includes('running') &&
        !after.stateLog.includes('idle'),
      '深色切换不重播开场动画（状态保持 done）',
      failures,
    );
    assert(
      after.letters.visible >= 28 && after.letters.avgLum > 0.65,
      `切换后深色 Lottie 直接展示浅色字形（可见 ${after.letters.visible}）`,
      failures,
    );

    await p2.reload({ waitUntil: 'networkidle' });
    await p2.waitForFunction(
      () => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done',
      { timeout: 10000 },
    );
    const persisted = await p2.evaluate(() => document.documentElement.dataset.theme);
    assert(persisted === 'dark', '刷新页面后深色主题记忆保持', failures);

    await p2.click('button[aria-label="切换到浅色模式"]');
    await p2.waitForTimeout(700);
    const backLight = await p2.evaluate(
      (fnStr) => ({ theme: document.documentElement.dataset.theme, letters: eval(`(${fnStr})`)() }),
      measureVisibleLottie.toString(),
    );
    assert(
      backLight.theme === 'light' &&
        backLight.letters.visible >= 28 &&
        backLight.letters.avgLum < 0.15,
      '切回浅色后 Lottie 立即回到深色字形且不重播',
      failures,
    );
    await ctx.close();
  }

  console.log('[motion] prefers-reduced-motion 验证…');
  {
    const ctx = await browser.newContext({
      reducedMotion: 'reduce',
      viewport: { width: 1280, height: 800 },
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done',
      { timeout: 4000 },
    );
    const st = await page.evaluate(() => ({
      h1Op: Number(getComputedStyle(document.querySelector('.hero-stage .hero-title')).opacity),
      pOp: Number(getComputedStyle(document.querySelector('.hero-stage .period')).opacity),
      leadOp: Number(getComputedStyle(document.querySelector('.hero-lead')).opacity),
      boot: document.documentElement.classList.contains('hero-boot'),
    }));
    assert(
      st.h1Op === 1 && st.pOp === 1 && st.leadOp === 1 && !st.boot,
      '开启减弱动效时立即呈现终态（静态标题、句号、副标题直接可见）',
      failures,
    );
    await ctx.close();
  }

  console.log('[motion] 禁用 JavaScript SSR 可读性验证…');
  {
    const rawRes = await fetch(`${BASE_URL}/`);
    const rawHtml = await rawRes.text();
    const h1Match = rawHtml.match(/<h1[\s\S]*?<\/h1>/)?.[0] || '';
    const h1Text = h1Match.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    assert(
      rawRes.status === 200 && h1Text.includes('Make ideas') && h1Text.includes('in motion'),
      `无 JS 原始 SSR HTML 标题内容完整输出（${h1Text.trim()}）`,
      failures,
    );

    const ctx = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 1280, height: 800 },
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    const stageText = (await page.locator('.hero-stage').textContent()) || '';
    const normText = stageText.replace(/\s+/g, ' ');
    const box = await page.locator('.hero-stage').boundingBox();
    const h1Op = await page.$eval('.hero-stage .hero-title', (el) =>
      Number(getComputedStyle(el).opacity),
    );
    assert(
      normText.includes('Make ideas') &&
        normText.includes('in motion') &&
        Boolean(box && box.height > 40) &&
        h1Op > 0.9,
      `禁用 JS 的浏览器中标题 DOM 完整可见（height=${box?.height ?? 0}, opacity=${h1Op}）`,
      failures,
    );
    await ctx.close();
  }

  console.log('[motion] 移动端 390px 无横向溢出验证…');
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx.newPage();
    for (const route of ['/', '/blog', '/projects', '/fragments', '/about']) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForTimeout(900);
      const dims = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth,
        iw: window.innerWidth,
      }));
      assert(
        dims.sw <= dims.iw + 1,
        `移动端 ${route} 无横向溢出（scrollWidth=${dims.sw}, innerWidth=${dims.iw}）`,
        failures,
      );
    }
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page
      .waitForFunction(
        () => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'done',
        { timeout: 10000 },
      )
      .catch(() => undefined);
    await page.screenshot({ path: path.join(OUT_DIR, 'mobile-home-light.png') });
    await ctx.close();
  }

  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('steph-theme', 'light');
      } catch {}
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => document.querySelector('[data-testid="hero-stage"]')?.dataset.heroState === 'running',
      { timeout: 10000 },
    );
    await page.waitForTimeout(420);
    await page.screenshot({ path: path.join(OUT_DIR, 'hero-light-mid-intro.png') });
    await ctx.close();
    console.log('  ✔ 已抓取 Lottie 开场中间帧截图 artifacts/qa/hero-light-mid-intro.png');
  } catch (e) {
    failures.push(`开场中间帧截图抓取失败: ${e.message}`);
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
