<template>
  <section class="hero page-shell" aria-label="站点介绍">
    <div class="hero-left">
      <div ref="pillRef" class="hero-pill">
        <i aria-hidden="true" />Design, code &amp; motion
      </div>
      <div ref="stageRef" class="hero-stage" data-testid="hero-stage" data-hero-state="idle">
        <span class="mask"><span ref="line1Ref" class="line">Ideas</span></span>
        <span class="mask"><span ref="line2Ref" class="line">in motion<span ref="periodRef" class="period">.</span></span></span>
        <span ref="actorRef" class="hero-actor" data-testid="hero-actor" aria-hidden="true" />
      </div>
    </div>

    <div class="hero-copy">
      <p ref="leadRef" class="lead">{{ lead }}</p>
      <p ref="subRef" class="sub">{{ sub }}</p>
      <div ref="ctaRef" class="cta-row">
        <NuxtLink to="/blog" class="btn-primary">Read the blog →</NuxtLink>
        <NuxtLink to="/projects" class="btn-secondary">精选项目</NuxtLink>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import {
  applyHeroFrame,
  computeHeroMetrics,
  finishHeroImmediately,
  type HeroElementRefs,
  type HeroExtras,
} from '~/composables/useHeroTimeline';

const props = withDefaults(
  defineProps<{
    lead?: string;
    sub?: string;
    belowSections?: {
      secProj?: HTMLElement | null;
      secPosts?: HTMLElement | null;
      footer?: HTMLElement | null;
    } | null;
  }>(),
  {
    lead: '计算机专业在读，做代码，也记录具体的生活。',
    sub: '这里是我的技术博客、项目作品与日常随笔。把做过的东西讲清楚，也给自己留一块安静写字的地方。',
    belowSections: null,
  },
);

const pillRef = ref<HTMLElement | null>(null);
const stageRef = ref<HTMLElement | null>(null);
const line1Ref = ref<HTMLElement | null>(null);
const line2Ref = ref<HTMLElement | null>(null);
const periodRef = ref<HTMLElement | null>(null);
const actorRef = ref<HTMLElement | null>(null);
const leadRef = ref<HTMLElement | null>(null);
const subRef = ref<HTMLElement | null>(null);
const ctaRef = ref<HTMLElement | null>(null);

interface HeroTimelineHandle {
  to(target: object, vars: Record<string, unknown>, position?: number | string): HeroTimelineHandle;
  play(): void;
  kill(): void;
}

let timeline: HeroTimelineHandle | null = null;
let resizeObserver: ResizeObserver | null = null;
let motionMedia: MediaQueryList | null = null;

function refs(): HeroElementRefs {
  return {
    pill: pillRef.value,
    line1: line1Ref.value,
    line2: line2Ref.value,
    period: periodRef.value,
    actor: actorRef.value,
    stage: stageRef.value,
  };
}

function extras(): HeroExtras {
  return {
    lead: leadRef.value,
    sub: subRef.value,
    cta: ctaRef.value,
    secProj: props.belowSections?.secProj ?? null,
    secPosts: props.belowSections?.secPosts ?? null,
    footer: props.belowSections?.footer ?? null,
  };
}

onMounted(() => {
  motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
  const r = refs();
  const ex = extras();
  let metrics = computeHeroMetrics(r);

  // Below-fold elements belong to parent page: grab fallback IDs if refs not passed
  if (!ex.secProj) ex.secProj = document.getElementById('home-featured');
  if (!ex.secPosts) ex.secPosts = document.getElementById('home-latest');

  const setDone = () => {
    finishHeroImmediately(r, ex, metrics);
    if (stageRef.value) stageRef.value.dataset.heroState = 'done';
  };

  if (motionMedia.matches) {
    setDone();
    return;
  }

  // Immediately set initial frame after hydration (SSR HTML was clean final state for no-JS)
  applyHeroFrame(0, r, ex, metrics);
  if (stageRef.value) stageRef.value.dataset.heroState = 'running';

  let cancelled = false;
  const start = async () => {
    try {
      if (document.fonts) {
        await Promise.race([
          Promise.all([
            document.fonts.load('800 96px "Inter Tight Variable"'),
            document.fonts.ready,
          ]),
          new Promise((resolve) => setTimeout(resolve, 600)),
        ]);
      }
    } catch {
      // Font loading best-effort; proceed with current metrics
    }
    if (cancelled || !stageRef.value) return;
    metrics = computeHeroMetrics(r);
    const state = { t: 0 };
    const { gsap } = await import('gsap');
    if (cancelled || !stageRef.value) return;
    timeline = gsap.timeline({
      defaults: { ease: 'none' },
      onComplete: () => {
        finishHeroImmediately(r, ex, metrics);
        if (stageRef.value) stageRef.value.dataset.heroState = 'done';
      },
    });
    timeline.to(
      state,
      {
        t: 2.22,
        duration: 2.22,
        ease: 'none',
        onUpdate: () => applyHeroFrame(state.t, refs(), ex, metrics),
      },
      0,
    );
    timeline.play();

    resizeObserver = new ResizeObserver(() => {
      if (stageRef.value?.dataset.heroState === 'running') {
        metrics = computeHeroMetrics(refs());
      }
    });
    resizeObserver.observe(stageRef.value);
  };

  void start();

  onBeforeUnmount(() => {
    cancelled = true;
    timeline?.kill();
    resizeObserver?.disconnect();
  });
});
</script>

<style scoped>
.hero {
  display: grid;
  grid-template-columns: 1.08fr 0.92fr;
  gap: 44px;
  align-items: center;
  padding-top: 58px;
  padding-bottom: 46px;
}
.hero-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--surface-strong);
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  padding: 7px 14px;
  border-radius: 999px;
  margin-bottom: 26px;
}
.hero-pill i {
  width: 6px;
  height: 6px;
  background: #7a40ed;
  border-radius: 50%;
}
.hero-stage {
  position: relative;
  display: inline-block;
}
.mask {
  overflow: hidden;
  display: block;
  padding-bottom: 8px;
  margin-bottom: -4px;
}
.line {
  display: block;
  font-family: 'Inter Tight Variable', 'Inter Tight', sans-serif;
  font-size: 96px;
  line-height: 0.96;
  letter-spacing: -0.055em;
  font-weight: 800;
  white-space: nowrap;
  color: var(--ink);
  will-change: transform;
}
.period {
  color: var(--ink);
}
.hero-actor {
  position: absolute;
  left: 0;
  top: 0;
  width: 27px;
  height: 27px;
  background: var(--jitter-purple);
  border-radius: 5px;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform-origin: 50% 100%;
  z-index: 3;
}
.hero-copy .lead {
  font-size: 20px;
  line-height: 1.55;
  color: var(--ink);
  margin: 0 0 12px;
  font-weight: 700;
  letter-spacing: -0.015em;
}
.hero-copy .sub {
  font-size: 14.5px;
  line-height: 1.8;
  color: var(--muted);
  margin: 0 0 28px;
  max-width: 430px;
}
.cta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

@media (max-width: 980px) {
  .hero {
    grid-template-columns: 1fr;
    gap: 28px;
    padding-top: 40px;
  }
}
@media (max-width: 520px) {
  .line {
    font-size: clamp(52px, 15.5vw, 76px);
  }
  .hero-actor {
    width: 22px;
    height: 22px;
  }
  .hero-pill {
    margin-bottom: 20px;
  }
}
</style>
