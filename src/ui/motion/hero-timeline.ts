import { gsap } from 'gsap';
import { mountMotionStudio } from './studio-timeline.ts';

const HERO_DURATION = 1.95;

function mountHeroAnimation(root: HTMLElement): () => void {
  const replay = root.querySelector<HTMLButtonElement>('[data-hero-replay]');
  const line1 = root.querySelector<HTMLElement>('[data-hero-line="1"]');
  const line2 = root.querySelector<HTMLElement>('[data-hero-line="2"]');
  const period = root.querySelector<HTMLElement>('[data-hero-period]');
  const marker = root.querySelector<HTMLElement>('[data-hero-marker]');
  const actor = root.querySelector<HTMLElement>('[data-hero-actor]');
  const pill = root.querySelector<HTMLElement>('[data-hero-pill]');
  const intro = root.querySelector<HTMLElement>('[data-hero-intro]');
  const cta = root.querySelector<HTMLElement>('[data-hero-cta]');
  const win = root.ownerDocument.defaultView;

  if (!replay || !line1 || !line2 || !period || !marker || !actor || !pill || !intro || !cta || !win) {
    return () => {};
  }

  let timeline: gsap.core.Timeline | undefined;
  let playFrame = 0;
  let wasPlaying = false;
  const actorHome = { x: 0, y: 0, drop: 60, bounce: 18 };

  // Local layout offsets (relative to position:relative line2) are unaffected by GSAP
  // transforms on line2, so the actor always lands on the true period box and baseline.
  const measureActorHome = () => {
    const fontSize = Number.parseFloat(win.getComputedStyle(line2).fontSize) || 80;
    const actorSize = actor.offsetWidth || fontSize * 0.205;

    actorHome.x = period.offsetLeft + period.offsetWidth * 0.5 - actorSize * 0.5;
    actorHome.y = marker.offsetTop - actorSize;
    actorHome.drop = fontSize * 1.05;
    actorHome.bounce = fontSize * 0.28;
  };

  const hideReplay = () => {
    replay.classList.remove('is-visible');
    replay.hidden = true;
    replay.disabled = true;
  };

  const showReplay = () => {
    if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    replay.hidden = false;
    replay.disabled = false;
    requestAnimationFrame(() => replay.classList.add('is-visible'));
  };

  const setStaticFinal = (state: 'static' | 'complete') => {
    timeline?.pause();
    const targets = [line1, line2, period, pill, intro, cta, actor];
    // Suspend CSS transitions while stripping inline GSAP styles so the handoff to the
    // stylesheet state is immediate and hover transitions start from a clean identity.
    for (const el of targets) el.style.transition = 'none';
    gsap.set(targets, { clearProps: 'transform,opacity,visibility' });
    void line1.offsetWidth;
    for (const el of targets) el.style.transition = '';
    gsap.set(actor, { autoAlpha: 0 });
    root.dataset.heroProgress = '1';
    root.dataset.heroState = state;
    if (state === 'complete') showReplay();
    else hideReplay();
  };

  const buildTimeline = () => {
    timeline?.kill();
    measureActorHome();

    // Explicit initial states set synchronously before first paint frame to avoid FOUC.
    gsap.set(line1, { yPercent: 116, rotation: 5, transformOrigin: '0% 100%' });
    gsap.set(line2, { yPercent: 116, rotation: 4, transformOrigin: '0% 100%' });
    gsap.set(period, { autoAlpha: 0, scale: 0.4, transformOrigin: '50% 85%' });
    gsap.set(actor, {
      x: actorHome.x,
      y: actorHome.y - actorHome.drop,
      rotation: -75,
      scaleX: 0.6,
      scaleY: 0.6,
      autoAlpha: 0,
    });
    gsap.set(pill, { autoAlpha: 0, y: 10, scale: 0.94 });
    gsap.set(intro, { autoAlpha: 0, y: 12 });
    gsap.set(cta, { autoAlpha: 0, scale: 0.45, transformOrigin: '50% 50%' });

    timeline = gsap.timeline({
      paused: true,
      repeat: 0,
      onStart: () => {
        root.dataset.heroState = 'running';
        hideReplay();
      },
      onUpdate: function (this: gsap.core.Timeline) {
        root.dataset.heroProgress = this.progress().toFixed(3);
      },
      onComplete: () => {
        setStaticFinal('complete');
      },
    });

    timeline
      .to(
        line1,
        { yPercent: 0, rotation: 0, duration: 0.9, ease: 'power3.out' },
        0
      )
      .to(
        line2,
        { yPercent: 0, rotation: 0, duration: 0.9, ease: 'power3.out' },
        0.13
      )
      // Purple square actor drops into the period slot while line 2 is nearly settled.
      .to(actor, { autoAlpha: 1, duration: 0.1, ease: 'none' }, 0.45)
      .to(
        actor,
        {
          y: () => actorHome.y,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          duration: 0.36,
          ease: 'power2.in',
        },
        0.45
      )
      // Squash on contact with the baseline.
      .to(actor, { scaleX: 1.32, scaleY: 0.7, duration: 0.09, ease: 'power2.out' }, 0.81)
      // Bounce.
      .to(
        actor,
        {
          y: () => actorHome.y - actorHome.bounce,
          scaleX: 0.86,
          scaleY: 1.14,
          rotation: 12,
          duration: 0.2,
          ease: 'power1.out',
        },
        0.9
      )
      // Fall back & settle.
      .to(
        actor,
        {
          y: () => actorHome.y,
          scaleX: 1.12,
          scaleY: 0.88,
          rotation: 0,
          duration: 0.18,
          ease: 'power1.in',
        },
        1.1
      )
      .to(actor, { scaleX: 1, scaleY: 1, duration: 0.12, ease: 'power2.out' }, 1.28)
      // Hand over to the real typographic period and exit cleanly.
      .to(
        actor,
        { scale: 0, autoAlpha: 0, rotation: 40, duration: 0.26, ease: 'back.in(1.5)' },
        1.48
      )
      .to(
        period,
        { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' },
        1.52
      )
      // Surrounding UI — calm, staggered, single pass.
      .to(
        pill,
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.55, ease: 'power2.out' },
        0.38
      )
      .to(intro, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 0.68)
      .to(
        cta,
        { autoAlpha: 1, scale: 1, duration: 0.72, ease: 'back.out(1.7)' },
        0.82
      )
      .to({}, { duration: 0.01 }, HERO_DURATION - 0.01);
  };

  const onReplay = () => {
    if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    buildTimeline();
    root.dataset.heroState = 'running';
    root.dataset.heroProgress = '0';
    timeline?.play(0);
  };

  const onVisibilityChange = () => {
    if (!timeline) return;
    if (root.ownerDocument.hidden) {
      wasPlaying = timeline.isActive();
      timeline.pause();
    } else if (wasPlaying) {
      timeline.resume();
      wasPlaying = false;
    }
  };

  replay.addEventListener('click', onReplay);
  root.ownerDocument.addEventListener('visibilitychange', onVisibilityChange);

  // Mobile (<=1024px) and reduced-motion visitors get the clean static final frame.
  // Desktop motion only starts on >1024px with no-preference.
  const media = gsap.matchMedia();
  media.add('(max-width: 1024px), (prefers-reduced-motion: reduce)', () => {
    setStaticFinal('static');
    return () => {
      timeline?.kill();
      timeline = undefined;
    };
  });

  media.add('(min-width: 1025px) and (prefers-reduced-motion: no-preference)', () => {
    buildTimeline();
    root.dataset.heroState = 'running';
    root.dataset.heroProgress = '0';
    playFrame = requestAnimationFrame(() => timeline?.play(0));
    void win.document.fonts?.ready.then(() => {
      if (timeline?.isActive()) measureActorHome();
    });
    return () => {
      cancelAnimationFrame(playFrame);
      timeline?.kill();
      timeline = undefined;
      setStaticFinal('static');
    };
  });

  return () => {
    cancelAnimationFrame(playFrame);
    replay.removeEventListener('click', onReplay);
    root.ownerDocument.removeEventListener('visibilitychange', onVisibilityChange);
    media.revert();
    timeline?.kill();
    timeline = undefined;
    setStaticFinal('static');
  };
}

// Hero + Motion Studio motion branch. The floating header is mounted separately
// (floating-header.ts) so reduced-motion visits never load GSAP.
export function mountHomeMotion(root: HTMLElement): () => void {
  const cleanupHero = mountHeroAnimation(root);
  const studioEl = root.querySelector<HTMLElement>('[data-studio]');
  const cleanupStudio = studioEl ? mountMotionStudio(studioEl) : () => {};

  return () => {
    cleanupStudio();
    cleanupHero();
  };
}
