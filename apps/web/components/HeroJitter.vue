<template>
  <section
    class="hero"
    aria-label="站点介绍"
    :style="{
      '--hero-artboard-em': heroIntroArtboardWidthEm,
      '--hero-aspect': heroIntroLottieAspect,
    }"
  >
    <div class="hero-container">
      <div ref="tagWrapRef" class="hero-tag-wrap" data-hero-reveal="pill">
        <NuxtLink to="/about" class="hero-pill pill-tag">
          <span class="pill-tag-text">
            <b>Steph</b> · 做代码，也探索设计与动效
            <span class="fake-link">关于我</span>
          </span>
        </NuxtLink>
      </div>

      <div
        ref="stageRef"
        class="hero-stage"
        data-testid="hero-stage"
        data-hero-state="idle"
        data-hero-mode="native"
      >
        <h1 ref="titleRef" class="hero-title">
          <span class="line line-1"
            ><span v-for="(ch, i) in line1Chars" :key="'l1-' + i" class="ch">{{
              ch === ' ' ? ' ' : ch
            }}</span></span
          >
          <span class="line line-2"
            ><span v-for="(ch, i) in line2Chars" :key="'l2-' + i" class="ch">{{ ch }}</span
            ><span class="period ch">.</span></span
          >
        </h1>

        <div ref="lottieRef" class="hero-lottie" aria-hidden="true" />
      </div>

      <p ref="leadRef" class="hero-lead">{{ leadText }}</p>

      <div ref="btnWrapRef" class="hero-btn-wrap" data-hero-reveal="cta">
        <NuxtLink to="/projects" class="btn-primary hero-cta">
          <span class="btn-inner">Explore my work</span>
        </NuxtLink>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { AnimationItem } from 'lottie-web';
import {
  heroIntroArtboardWidthEm,
  heroIntroLottieAspect,
  heroIntroLottieDark,
  heroIntroLottieDurationSec,
  heroIntroLottieLastFrame,
  heroIntroLottieLight,
} from '~/assets/animations/heroIntroAsset';

const props = withDefaults(
  defineProps<{
    lead?: string;
    sub?: string;
  }>(),
  {
    lead: '',
    sub: '',
  },
);

const { settings } = useSiteSettings();
const leadText = computed(
  () => props.lead || settings.value.heroLead || '计算机专业在读，做代码，也记录具体的生活。',
);

const tagWrapRef = ref<HTMLElement | null>(null);
const stageRef = ref<HTMLElement | null>(null);
const titleRef = ref<HTMLElement | null>(null);
const leadRef = ref<HTMLElement | null>(null);
const btnWrapRef = ref<HTMLElement | null>(null);
const lottieRef = ref<HTMLElement | null>(null);

const line1Chars = 'Make ideas'.split('');
const line2Chars = 'in motion'.split('');

let tl: ReturnType<typeof import('gsap').gsap.timeline> | null = null;
let anim: AnimationItem | null = null;
let disposed = false;
let introSettled = false;
let themeObserver: MutationObserver | null = null;
let themeSwapToken = 0;
let pendingAnim: AnimationItem | null = null;

function isDarkTheme() {
  return typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark';
}

function currentLottieData() {
  return isDarkTheme() ? heroIntroLottieDark : heroIntroLottieLight;
}

function hasValidLottie(data: unknown): data is Record<string, unknown> {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  return Array.isArray(d.layers) && d.layers.length > 0 && typeof d.fr === 'number';
}

function emitIntroStart() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('hero:intro-start'));
  }
}

function clearBootClass() {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.remove('hero-boot');
  }
}

function showSurroundingStatic() {
  const { $gsap } = useNuxtApp();
  for (const el of [tagWrapRef.value, leadRef.value, btnWrapRef.value]) {
    if (el) $gsap.set(el, { opacity: 1, scale: 1, y: 0 });
  }
}

function destroyAnim(instance: AnimationItem | null) {
  if (!instance) return;
  try {
    instance.destroy();
  } catch {
    /* noop */
  }
}

function makeLottieHost(parent: HTMLElement, token: number): HTMLDivElement {
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;inset:0;';
  host.dataset.lottieHost = String(token);
  parent.appendChild(host);
  return host;
}

function destroyCurrentAnimSafely() {
  const prevAnim = anim;
  anim = null;
  // lottie-web renderer.destroy() runs `wrapper.innerText = ''` on its own container.
  // Each instance owns an isolated wrapper div, so destroying it never touches lottieEl.
  destroyAnim(prevAnim);
}

function settleImmediately() {
  const { $gsap } = useNuxtApp();
  tl?.kill();
  tl = null;
  if (pendingAnim) {
    const orphan = pendingAnim;
    pendingAnim = null;
    destroyAnim(orphan);
  }
  destroyCurrentAnimSafely();
  introSettled = true;
  if (stageRef.value) {
    delete stageRef.value.dataset.lottieReady;
    stageRef.value.dataset.heroMode = 'native';
    stageRef.value.dataset.heroState = 'done';
  }
  if (lottieRef.value) lottieRef.value.innerHTML = '';
  if (titleRef.value) {
    titleRef.value.style.opacity = '1';
    $gsap.set(titleRef.value.querySelectorAll('.ch'), { clearProps: 'all' });
  }
  showSurroundingStatic();
  clearBootClass();
}

function createLottieInstance(container: HTMLElement, data: unknown) {
  const { $lottie } = useNuxtApp();
  return $lottie.loadAnimation({
    container,
    renderer: 'svg',
    loop: false,
    autoplay: false,
    animationData: data,
    rendererSettings: {
      preserveAspectRatio: 'xMidYMid meet',
    },
  });
}

/**
 * Swaps to the current theme's Lottie asset at the settled last frame without
 * replaying the intro and without ever showing an empty container.
 */
function swapLottieThemeSettled() {
  const lottieEl = lottieRef.value;
  const stage = stageRef.value;
  if (!lottieEl || !stage || !hasValidLottie(currentLottieData())) return;

  const token = ++themeSwapToken;
  if (pendingAnim) {
    const stale = pendingAnim;
    pendingAnim = null;
    destroyAnim(stale);
  }

  // Give the new instance its own isolated wrapper div; never reuse another animation's wrapper.
  const host = makeLottieHost(lottieEl, token);

  let nextAnim: AnimationItem | null = null;
  let committed = false;

  const commit = () => {
    if (committed) return;
    if (!nextAnim || !nextAnim.isLoaded || !host.querySelector('svg')) return;
    if (token !== themeSwapToken || disposed) {
      host.remove();
      destroyAnim(nextAnim);
      if (pendingAnim === nextAnim) pendingAnim = null;
      return;
    }
    committed = true;
    if (pendingAnim === nextAnim) pendingAnim = null;

    // Render settled last frame into newHost BEFORE touching oldHost (same JS turn = zero flash).
    try {
      nextAnim.goToAndStop(heroIntroLottieLastFrame, true);
    } catch {
      /* noop */
    }

    const prevAnim = anim;
    anim = nextAnim;
    // Remove every other host from lottieEl; host itself is already attached inside lottieEl.
    for (const child of Array.from(lottieEl.childNodes)) {
      if (child !== host) lottieEl.removeChild(child);
    }
    introSettled = true;
    stage.dataset.lottieReady = 'true';
    stage.dataset.heroMode = 'lottie';
    stage.dataset.heroState = 'done';
    // Destroy prevAnim AFTER detaching its wrapper from lottieEl; prevAnim.wrapper is its own oldHost.
    destroyAnim(prevAnim);
  };

  try {
    nextAnim = createLottieInstance(host, currentLottieData());
    pendingAnim = nextAnim;
    nextAnim.addEventListener('DOMLoaded', commit);
    commit();
  } catch {
    host.remove();
    if (nextAnim) destroyAnim(nextAnim);
    if (pendingAnim === nextAnim) pendingAnim = null;
  }
}

function onThemeAttributeChanged() {
  if (disposed) return;
  if (introSettled) {
    swapLottieThemeSettled();
    return;
  }
  // Theme flipped mid-intro: finish cleanly in the new theme instead of leaving mismatched ink.
  tl?.kill();
  tl = null;
  showSurroundingStatic();
  swapLottieThemeSettled();
}

function playLottieIntro(): Promise<boolean> {
  const { $gsap } = useNuxtApp();
  const stage = stageRef.value;
  const lottieEl = lottieRef.value;
  const title = titleRef.value;
  const tag = tagWrapRef.value;
  const lead = leadRef.value;
  const btn = btnWrapRef.value;

  return new Promise((resolve) => {
    if (
      !stage ||
      !lottieEl ||
      !title ||
      !tag ||
      !lead ||
      !btn ||
      !hasValidLottie(currentLottieData())
    ) {
      resolve(false);
      return;
    }

    // Hide semantic <h1> synchronously before Lottie frame 0 is ready (works on SPA visits too).
    title.style.opacity = '0';
    for (const child of Array.from(lottieEl.childNodes)) lottieEl.removeChild(child);
    const host = makeLottieHost(lottieEl, ++themeSwapToken);

    try {
      const currentAnim = createLottieInstance(host, currentLottieData());
      anim = currentAnim;
      let started = false;

      const startPlayback = () => {
        if (started || disposed) return;
        started = true;
        try {
          currentAnim.goToAndStop(0, true);
        } catch {
          /* noop */
        }

        // Emit before removing html.hero-boot so AppHeader can set its initial GSAP frame
        // in the exact same task (zero flash of static header or static h1).
        emitIntroStart();

        stage.dataset.lottieReady = 'true';
        stage.dataset.heroMode = 'lottie';
        stage.dataset.heroState = 'running';

        const targetFrame = Math.max(
          1,
          Math.min(heroIntroLottieLastFrame, currentAnim.totalFrames - 1),
        );
        const durationSec = heroIntroLottieDurationSec;
        const playhead = { frame: 0 };

        tl = $gsap.timeline({
          defaults: { overwrite: false },
          onComplete: () => {
            if (disposed) return;
            try {
              currentAnim.goToAndStop(heroIntroLottieLastFrame, true);
            } catch {
              /* noop */
            }
            introSettled = true;
            stage.dataset.heroState = 'done';
          },
        });

        tl.to(
          playhead,
          {
            frame: targetFrame,
            duration: durationSec,
            ease: 'none',
            onUpdate: () => {
              try {
                currentAnim.goToAndStop(playhead.frame, true);
              } catch {
                /* noop */
              }
            },
          },
          0,
        );

        tl.fromTo(
          tag,
          { scale: 0.8, opacity: 0, y: 12 },
          {
            scale: 1,
            opacity: 1,
            y: 0,
            duration: 0.85,
            ease: 'jitterOvershoot',
            immediateRender: true,
          },
          0.2,
        );
        tl.fromTo(
          lead,
          { scale: 0.95, opacity: 0, y: 14 },
          {
            scale: 1,
            opacity: 1,
            y: 0,
            duration: 0.85,
            ease: 'jitterOvershoot',
            immediateRender: true,
          },
          0.42,
        );
        tl.fromTo(
          btn,
          { scale: 0.72, opacity: 0, y: 20 },
          {
            scale: 1,
            opacity: 1,
            y: 0,
            duration: 0.9,
            ease: 'jitterOvershoot',
            immediateRender: true,
          },
          0.62,
        );

        clearBootClass();
        resolve(true);
      };

      const safetyTimer = window.setTimeout(() => {
        if (started || disposed) return;
        if (currentAnim.isLoaded) {
          startPlayback();
        } else {
          host.remove();
          destroyAnim(currentAnim);
          if (anim === currentAnim) anim = null;
          title.style.opacity = '';
          delete stage.dataset.lottieReady;
          resolve(false);
        }
      }, 1800);

      currentAnim.addEventListener('DOMLoaded', () => {
        window.clearTimeout(safetyTimer);
        startPlayback();
      });
      if (currentAnim.isLoaded && host.querySelector('svg')) {
        window.clearTimeout(safetyTimer);
        startPlayback();
      }
    } catch {
      host.remove();
      destroyCurrentAnimSafely();
      title.style.opacity = '';
      delete stage.dataset.lottieReady;
      resolve(false);
    }
  });
}

function playNativeIntro() {
  const { $gsap } = useNuxtApp();
  const stage = stageRef.value;
  const title = titleRef.value;
  const tag = tagWrapRef.value;
  const lead = leadRef.value;
  const btn = btnWrapRef.value;
  if (!stage || !title || !tag || !lead || !btn) return;

  const line1Ch = Array.from(title.querySelectorAll<HTMLElement>('.line-1 .ch'));
  const line2Ch = Array.from(title.querySelectorAll<HTMLElement>('.line-2 .ch'));

  title.style.opacity = '1';
  line1Ch.forEach((el) => {
    el.style.transformOrigin = '50% 70%';
  });
  line2Ch.forEach((el) => {
    el.style.transformOrigin = '50% 70%';
  });
  $gsap.set([...line1Ch, ...line2Ch], { opacity: 0, scale: 0.2 });
  $gsap.set([tag, lead, btn], { opacity: 0 });

  emitIntroStart();

  tl = $gsap.timeline({
    defaults: { overwrite: false },
    onComplete: () => {
      if (stage) stage.dataset.heroState = 'done';
      introSettled = true;
      $gsap.set([...line1Ch, ...line2Ch], { clearProps: 'transform,opacity' });
    },
  });

  tl.to(
    line1Ch,
    {
      opacity: 1,
      scale: 1,
      duration: 0.75,
      ease: 'jitterOvershoot',
      stagger: { each: 0.028, from: 'start' },
    },
    0.06,
  );
  tl.to(
    line2Ch,
    {
      opacity: 1,
      scale: 1,
      duration: 0.75,
      ease: 'jitterOvershoot',
      stagger: { each: 0.028, from: 'start' },
    },
    0.32,
  );

  tl.fromTo(
    tag,
    { scale: 0.8, opacity: 0, y: 12 },
    { scale: 1, opacity: 1, y: 0, duration: 0.85, ease: 'jitterOvershoot' },
    0.2,
  );
  tl.fromTo(
    lead,
    { scale: 0.95, opacity: 0, y: 14 },
    { scale: 1, opacity: 1, y: 0, duration: 0.85, ease: 'jitterOvershoot' },
    0.42,
  );
  tl.fromTo(
    btn,
    { scale: 0.72, opacity: 0, y: 20 },
    { scale: 1, opacity: 1, y: 0, duration: 0.9, ease: 'jitterOvershoot' },
    0.62,
  );

  stage.dataset.heroMode = 'native';
  stage.dataset.heroState = 'running';
  clearBootClass();
}

onMounted(() => {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  themeObserver = new MutationObserver(onThemeAttributeChanged);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  if (prefersReduced) {
    settleImmediately();
    return;
  }

  if (hasValidLottie(currentLottieData())) {
    playLottieIntro().then((ok) => {
      if (!ok && !disposed) playNativeIntro();
    });
    return;
  }
  playNativeIntro();
});

onBeforeUnmount(() => {
  disposed = true;
  themeObserver?.disconnect();
  themeObserver = null;
  tl?.kill();
  tl = null;
  destroyCurrentAnimSafely();
  if (pendingAnim) {
    destroyAnim(pendingAnim);
    pendingAnim = null;
  }
  clearBootClass();
});
</script>

<style scoped>
.hero {
  --hero-font: clamp(38px, 13.4vw, 54px);
  position: relative;
  padding: 132px 16px 56px;
  overflow-x: clip;
}
.hero-container {
  width: 100%;
  max-width: 1360px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

@media (min-width: 700px) {
  .hero {
    --hero-font: clamp(62px, 8.8vw, 96px);
    padding: 150px 24px 64px;
  }
}
@media (min-width: 1025px) {
  .hero {
    --hero-font: clamp(96px, 8.8vw, 132px);
    padding: 166px 0 76px;
  }
}
@media (min-width: 1729px) {
  .hero {
    --hero-font: clamp(128px, 8.2vw, 156px);
    padding: 182px 0 88px;
  }
}

.hero-tag-wrap {
  display: flex;
  justify-content: center;
  margin-bottom: 26px;
  transform-origin: center center;
}
@media (min-width: 1025px) {
  .hero-tag-wrap {
    margin-bottom: 32px;
  }
}
.hero-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  border-radius: 40px;
  padding: 8px 20px;
  font-size: 13.5px;
  line-height: 1.25;
  font-weight: 500;
  letter-spacing: -0.01em;
  color: var(--ink);
  text-decoration: none;
  z-index: 1;
  transition:
    transform 0.6s var(--ease-overshoot),
    color 0.3s ease;
}
.hero-pill b {
  font-weight: 700;
}
.hero-pill::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background-color: var(--surface-strong);
  z-index: -1;
  transition: background-color 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
.hero-pill:hover {
  transform: scale(1.05);
}
.hero-pill:hover::before {
  background-color: var(--accent-soft);
}
@media (min-width: 1025px) {
  .hero-pill {
    font-size: 15px;
    padding: 9px 22px;
  }
}
.fake-link {
  color: #7a40ed;
  margin-left: 12px;
  font-weight: 600;
  display: inline-block;
}
html[data-theme='dark'] .fake-link {
  color: #b593ff;
}

.hero-stage {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
}

.hero-title {
  margin: 0;
  font-family:
    'Inter Tight Variable',
    Inter,
    -apple-system,
    sans-serif;
  font-weight: 800;
  font-size: var(--hero-font);
  line-height: 0.98;
  letter-spacing: -0.03em;
  color: var(--ink);
  text-align: center;
  white-space: nowrap;
}
.line {
  display: block;
  white-space: nowrap;
}
.ch {
  display: inline-block;
  transform-origin: 50% 70%;
  will-change: transform, opacity;
}
.period {
  display: inline-block;
  transform-origin: 50% 70%;
}

.hero-lottie {
  position: absolute;
  left: 50%;
  top: 50%;
  width: calc(var(--hero-font) * var(--hero-artboard-em, 5.909));
  aspect-ratio: var(--hero-aspect, 780 / 300);
  height: auto;
  transform: translate(-50%, -50%);
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  z-index: 2;
}
.hero-lottie :deep(svg) {
  width: 100% !important;
  height: 100% !important;
  display: block;
}
.hero-stage[data-lottie-ready='true'] .hero-lottie {
  opacity: 1;
  visibility: visible;
}
.hero-stage[data-lottie-ready='true'] .hero-title {
  opacity: 0.00001 !important;
}

.hero-lead {
  margin: 22px auto 0;
  max-width: 620px;
  font-size: 16px;
  line-height: 1.6;
  font-weight: 400;
  color: var(--muted);
  text-wrap: balance;
}
@media (min-width: 1025px) {
  .hero-lead {
    margin-top: 26px;
    font-size: 19px;
  }
}

.hero-btn-wrap {
  display: flex;
  justify-content: center;
  margin-top: 30px;
  transform-origin: center center;
}
@media (min-width: 1025px) {
  .hero-btn-wrap {
    margin-top: 36px;
  }
}
.hero-cta > .btn-inner {
  font-family: 'Inter Tight Variable', Inter, sans-serif;
  letter-spacing: -0.01em;
}
</style>
