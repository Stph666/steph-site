import type gsap from 'gsap';

/**
 * Global scroll-triggered entrance system (GSAP-driven with Jitter easing curves).
 *
 * Contracts preserved:
 * - Only active on `html.motion-ok`, non-reduced-motion, non-admin/preview routes.
 * - Elements below the fold start at `data-rv-state="hidden"` with inline opacity/transform set
 *   by GSAP before first paint; IntersectionObserver triggers GSAP tweens on enter.
 * - On finish, inline props are cleared and `data-rv` / `data-rv-state` are removed so hover
 *   transitions and component-scoped styles are never polluted.
 */
type RevealVariant = 'pill' | 'title' | 'rise' | 'card' | 'row' | 'media' | 'prose';

const INTERACTIVE_SELECTOR = ['.tag-pill', '.section-eyebrow', '.category-pill'].join(', ');

const CARD_SELECTOR = ['.project-card', '.about-card', '.featured-card'].join(', ');

const TITLE_SELECTOR = [
  '.page-title',
  '.section-title',
  '.about-name',
  '.hero-subpage-title',
  '.sec-main-title',
].join(', ');

const MEDIA_SELECTOR = [
  '.about-avatar-wrap',
  '.profile-card',
  '.featured-visual',
  '.markdown-body img',
].join(', ');

function classify(el: HTMLElement): RevealVariant | null {
  if (el.closest('.admin-scope, .article-body, .admin-editor-wrap')) {
    if (el.closest('.article-body') && /^(H2|H3|PRE|BLOCKQUOTE)$/.test(el.tagName)) return 'prose';
    return null;
  }
  if (el.matches('.post-row')) return 'row';
  if (el.matches(CARD_SELECTOR)) return 'card';
  if (el.matches(MEDIA_SELECTOR)) return 'media';
  if (el.matches(TITLE_SELECTOR)) return 'title';
  if (el.matches(INTERACTIVE_SELECTOR)) return 'pill';
  if (el.matches('.sec-head h2, .section-head h2, .sec-tag')) return 'title';
  return null;
}

function shouldObserve(el: HTMLElement): boolean {
  if (el.closest('.admin-scope, [data-rv-skip], .mobile-nav-panel, .site-header, .burger-panel'))
    return false;
  if (el.closest('[data-testid="hero-stage"]') || el.closest('.hero')) return false;
  if (el.closest('.mobile-nav')) return false;
  return true;
}

function collectCandidates(root: ParentNode = document): HTMLElement[] {
  const set = new Set<HTMLElement>();
  root.querySelectorAll<HTMLElement>(CARD_SELECTOR).forEach((e) => set.add(e));
  root.querySelectorAll<HTMLElement>('.post-row').forEach((e) => set.add(e));
  root.querySelectorAll<HTMLElement>(TITLE_SELECTOR).forEach((e) => set.add(e));
  root.querySelectorAll<HTMLElement>(INTERACTIVE_SELECTOR).forEach((e) => set.add(e));
  root.querySelectorAll<HTMLElement>(MEDIA_SELECTOR).forEach((e) => set.add(e));
  root
    .querySelectorAll<HTMLElement>('.prose > h2, .prose > h3, .prose > blockquote')
    .forEach((e) => {
      set.add(e as HTMLElement);
    });
  root
    .querySelectorAll<HTMLElement>(
      '.sec-head h2, .section-head h2, .sec-tag, .section-head p, .section-head .sec-more-link',
    )
    .forEach((e) => {
      (e as HTMLElement).dataset.rvForce = 'rise';
      set.add(e as HTMLElement);
    });
  return [...set];
}

export function useScrollReveal() {
  if (!import.meta.client) return;

  const { $gsap } = useNuxtApp() as unknown as { $gsap: typeof gsap };

  let io: IntersectionObserver | null = null;
  let mo: MutationObserver | null = null;
  let mediaQuery: MediaQueryList | null = null;
  let initialized = false;
  const route = useRoute();
  const timers = new Map<HTMLElement, number>();
  const runningTweens = new Map<HTMLElement, gsap.core.Tween[]>();
  const staggerIndex = new Map<string, number>();
  let flushScheduled = false;

  function enabled(): boolean {
    if (!document.documentElement.classList.contains('motion-ok')) return false;
    if (mediaQuery?.matches) return false;
    const p = route.path || '';
    if (p.startsWith('/admin') || p.startsWith('/preview') || p.startsWith('/login')) return false;
    return true;
  }

  function clearMarkers(el: HTMLElement) {
    const t = timers.get(el);
    if (t) {
      window.clearTimeout(t);
      timers.delete(el);
    }
    const tweens = runningTweens.get(el);
    if (tweens) {
      tweens.forEach((tw) => {
        try {
          tw.kill();
        } catch {
          /* noop */
        }
      });
      runningTweens.delete(el);
    }
    $gsap.set(el, { clearProps: 'opacity,transform,visibility' });
    el.style.removeProperty('--rv-delay');
    if (el.hasAttribute('data-rv')) {
      el.removeAttribute('data-rv');
      el.removeAttribute('data-rv-state');
    }
  }

  function resetAll() {
    io?.disconnect();
    staggerIndex.clear();
    document.querySelectorAll<HTMLElement>('[data-rv]').forEach((el) => clearMarkers(el));
  }

  function isElementVisibleInTree(el: HTMLElement): boolean {
    if (!el.isConnected) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0;
  }

  function staggerDelay(el: HTMLElement, variant: RevealVariant): number {
    const groupKey =
      variant === 'row'
        ? `row:${el.parentElement?.className || 'default'}`
        : variant === 'card'
          ? `card:${el.parentElement?.className || 'default'}`
          : variant === 'pill'
            ? `pill:${Math.round(el.getBoundingClientRect().top / 40)}`
            : `other:${Math.round(el.getBoundingClientRect().top / 140)}`;
    const idx = staggerIndex.get(groupKey) || 0;
    staggerIndex.set(groupKey, idx + 1);
    if (variant === 'card') return Math.min(idx, 6) * 0.075;
    if (variant === 'row') return Math.min(idx, 8) * 0.05;
    if (variant === 'pill') return Math.min(idx, 10) * 0.04;
    if (variant === 'prose') return 0;
    return Math.min(idx, 3) * 0.05;
  }

  function initialVars(variant: RevealVariant): gsap.TweenVars {
    switch (variant) {
      case 'pill':
        return { opacity: 0, scale: 0.78 };
      case 'card':
        return { opacity: 0, y: 40, scale: 0.94 };
      case 'media':
        return { opacity: 0, scale: 0.9 };
      case 'title':
        return { opacity: 0, y: 28 };
      case 'row':
        return { opacity: 0, y: 22 };
      case 'prose':
        return { opacity: 0, y: 14 };
      default:
        return { opacity: 0, y: 24 };
    }
  }

  function targetVars(variant: RevealVariant, delay: number, el: HTMLElement): gsap.TweenVars {
    const dur =
      variant === 'pill'
        ? 0.85
        : variant === 'card'
          ? 0.95
          : variant === 'media'
            ? 0.95
            : variant === 'row'
              ? 0.72
              : 0.82;
    const ease = variant === 'row' || variant === 'prose' ? 'expo.out' : 'jitterOvershoot';
    return {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: dur,
      delay,
      ease,
      overwrite: false,
      onComplete: () => clearMarkers(el),
    };
  }

  function reveal(el: HTMLElement) {
    if (!el.isConnected || el.dataset.rvState === 'revealing') return;
    io?.unobserve(el);
    const variant = (el.dataset.rv || 'rise') as RevealVariant;
    const delay = staggerDelay(el, variant);
    const prevTimer = timers.get(el);
    if (prevTimer) window.clearTimeout(prevTimer);

    el.dataset.rvState = 'revealing';
    try {
      const tw = $gsap.to(el, targetVars(variant, delay, el));
      runningTweens.set(el, [tw]);
    } catch {
      clearMarkers(el);
    }
  }

  function registerElement(el: HTMLElement) {
    if (!shouldObserve(el) || !isElementVisibleInTree(el)) return;
    if (el.dataset.rv) return;
    const forced = el.dataset.rvForce as RevealVariant | undefined;
    const variant = forced || classify(el);
    if (!variant) return;

    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const comfortablyInView = rect.top < vh * 0.9 && rect.bottom > 0;

    el.dataset.rv = variant;
    el.dataset.rvState = 'hidden';
    $gsap.set(el, initialVars(variant));

    if (comfortablyInView) {
      reveal(el);
    } else {
      io?.observe(el);
      const t = window.setTimeout(() => {
        if (el.dataset.rvState === 'hidden' && el.isConnected) {
          const r = el.getBoundingClientRect();
          if (r.top < vh * 1.2) reveal(el);
        }
      }, 6000);
      timers.set(el, t);
    }
  }

  function scan() {
    if (!enabled() || !io) return;
    collectCandidates(document).forEach((el) => registerElement(el));
  }

  function scheduleScan() {
    if (flushScheduled) return;
    flushScheduled = true;
    requestAnimationFrame(() => {
      flushScheduled = false;
      if (!enabled()) {
        resetAll();
        return;
      }
      scan();
    });
  }

  onMounted(() => {
    if (initialized) return;
    initialized = true;
    mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target instanceof HTMLElement) {
            reveal(entry.target);
          }
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -6% 0px' },
    );

    // Debounce bursts of DOM mutations into a single scan
    let moTimer: number | null = null;
    mo = new MutationObserver(() => {
      if (!enabled()) return;
      if (moTimer !== null) window.clearTimeout(moTimer);
      moTimer = window.setTimeout(() => scheduleScan(), 40);
    });
    const main = document.getElementById('main-content') || document.body;
    mo.observe(main, { childList: true, subtree: true });

    watch(
      () => route.path,
      () => {
        resetAll();
        window.setTimeout(scan, 80);
      },
    );

    mediaQuery.addEventListener?.('change', () => {
      if (!enabled()) resetAll();
      else scan();
    });

    scheduleScan();
  });

  onBeforeUnmount(() => {
    mo?.disconnect();
    resetAll();
    initialized = false;
  });
}
