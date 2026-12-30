export interface HeroElementRefs {
  pill: HTMLElement | null;
  line1: HTMLElement | null;
  line2: HTMLElement | null;
  period: HTMLElement | null;
  actor: HTMLElement | null;
  stage: HTMLElement | null;
}

export interface HeroExtras {
  lead?: HTMLElement | null;
  sub?: HTMLElement | null;
  cta?: HTMLElement | null;
  secProj?: HTMLElement | null;
  secPosts?: HTMLElement | null;
  footer?: HTMLElement | null;
}

export interface HeroMetrics {
  tx: number;
  tb: number;
  size: number;
  baselineOffset: number;
  dropDistance: number;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeInQuad = (x: number) => x * x;
export const easeOutBack = (x: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Measure the landing slot from real layout coordinates, temporarily neutralizing transforms
 * synchronously before returning (never paints an intermediate frame).
 */
export function computeHeroMetrics(els: HeroElementRefs): HeroMetrics {
  const { stage, line2, period, actor } = els;
  if (!stage || !line2 || !period || !actor) {
    return { tx: 0, tb: 0, size: 27, baselineOffset: 5, dropDistance: 230 };
  }
  const size = actor.offsetWidth || 27;
  const scale = size / 27;
  const prevTransform = line2.style.transform;
  const prevOpacity = period.style.opacity;
  line2.style.transform = 'none';
  period.style.opacity = '0';
  const sr = stage.getBoundingClientRect();
  const pr = period.getBoundingClientRect();
  line2.style.transform = prevTransform;
  period.style.opacity = prevOpacity;

  return {
    tx: pr.left - sr.left + (pr.width - size) * 0.5,
    tb: pr.bottom - sr.top - 5 * scale,
    size,
    baselineOffset: 5 * scale,
    dropDistance: 230 * scale,
  };
}

function setFadeUp(el: HTMLElement | null | undefined, p: number, distance: number) {
  if (!el) return;
  el.style.opacity = String(p);
  el.style.transform = `translateY(${((1 - p) * distance).toFixed(3)}px)`;
}

/** Deterministic pure keyframe function for t in seconds (0 -> 2.25). */
export function applyHeroFrame(t: number, els: HeroElementRefs, extras: HeroExtras, m: HeroMetrics) {
  const { pill, line1, line2, period, actor } = els;
  const size = m.size;
  const tx = m.tx;
  const tb = m.tb;

  const pP = easeOutCubic(clamp01(t / 0.5));
  if (pill) {
    const ps = lerp(0.75, 1, easeOutBack(clamp01(t / 0.6)));
    pill.style.opacity = String(pP);
    pill.style.transform = `scale(${ps.toFixed(4)})`;
  }
  const l1 = easeOutCubic(clamp01((t - 0.1) / 0.62));
  if (line1) line1.style.transform = `translateY(${((1 - l1) * 112).toFixed(3)}%)`;
  const l2 = easeOutCubic(clamp01((t - 0.24) / 0.62));
  if (line2) line2.style.transform = `translateY(${((1 - l2) * 112).toFixed(3)}%)`;

  const ax = tx;
  let ay = tb - size;
  let sx = 1;
  let sy = 1;
  let ao = 1;
  let perO = 0;
  const dropStart = 0.52;
  const dropEnd = 1.18;
  if (t < dropStart) {
    ao = 0;
  } else if (t < dropEnd) {
    const p = (t - dropStart) / (dropEnd - dropStart);
    ay = lerp(tb - m.dropDistance, tb - size, easeInQuad(p));
    const st = p > 0.65 ? (p - 0.65) / 0.35 : 0;
    sy = 1 + st * 0.18;
    sx = 1 - st * 0.12;
  } else if (t < dropEnd + 0.1) {
    const p = (t - dropEnd) / 0.1;
    sx = lerp(1.12, 1.3, p);
    sy = lerp(1.0, 0.64, p);
  } else if (t < 1.56) {
    const p = (t - dropEnd - 0.1) / (1.56 - dropEnd - 0.1);
    sx = lerp(1.3, 0.96, easeOutBack(clamp01(p * 1.4)));
    sy = lerp(0.64, 1.04, easeOutBack(clamp01(p * 1.4)));
    ay = tb - size - Math.sin(p * Math.PI) * (36 * (size / 27));
  } else if (t < 1.92) {
    sx = 1;
    sy = 1;
  } else if (t < 2.1) {
    const p = (t - 1.92) / 0.18;
    const s = lerp(1, 0.05, easeOutCubic(p));
    sx = s;
    sy = s;
    ao = 1 - p;
    perO = easeOutCubic(p);
  } else {
    ao = 0;
    perO = 1;
  }

  if (actor) {
    actor.style.opacity = String(ao);
    actor.style.visibility = ao <= 0 ? 'hidden' : 'visible';
    actor.style.transform = `translate(${ax.toFixed(3)}px, ${ay.toFixed(3)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
  }
  if (period) period.style.opacity = String(perO);

  setFadeUp(extras.lead, easeOutCubic(clamp01((t - 0.72) / 0.5)), 14);
  setFadeUp(extras.sub, easeOutCubic(clamp01((t - 0.84) / 0.5)), 14);
  setFadeUp(extras.cta, easeOutCubic(clamp01((t - 0.98) / 0.5)), 14);
  if (extras.secProj) setFadeUp(extras.secProj, easeOutCubic(clamp01((t - 1.18) / 0.55)), 18);
  if (extras.secPosts) setFadeUp(extras.secPosts, easeOutCubic(clamp01((t - 1.32) / 0.55)), 18);
  if (extras.footer) extras.footer.style.opacity = String(easeOutCubic(clamp01((t - 1.32) / 0.55)));
}

export function finishHeroImmediately(els: HeroElementRefs, extras: HeroExtras, m: HeroMetrics) {
  applyHeroFrame(3, els, extras, m);
  if (els.period) els.period.style.opacity = '';
  if (extras.footer) extras.footer.style.opacity = '';
  [extras.lead, extras.sub, extras.cta, extras.secProj, extras.secPosts].forEach((el) => {
    if (el) {
      el.style.opacity = '';
      el.style.transform = '';
    }
  });
  if (els.pill) {
    els.pill.style.opacity = '';
    els.pill.style.transform = '';
  }
  if (els.line1) els.line1.style.transform = '';
  if (els.line2) els.line2.style.transform = '';
  if (els.actor) {
    els.actor.style.opacity = '0';
    els.actor.style.visibility = 'hidden';
  }
}
