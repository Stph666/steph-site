/**
 * Global scroll-triggered entrance system (WAAPI-driven, like reference motion sites).
 *
 * Why WAAPI instead of CSS transition classes:
 * - Scoped component CSS (e.g. `.card[data-v-x] { transition: transform, box-shadow }`)
 *   overrides shorthand `transition` from global `[data-rv]` rules and silently
 *   disables opacity/scale transitions. Web Animations run above CSS cascades so
 *   entrance animations always play cleanly without touching hover transitions.
 * - Opacity and transform-like individual properties (`translate`, `scale`) run
 *   with independent duration/easing curves (smooth opacity + spring scale/translate).
 *
 * Safety rules:
 * - Active only for `html.motion-ok`, non-reduced-motion, non-admin/preview routes.
 * - Elements above the initial fold animate on mount; below-fold elements wait for IO.
 * - Final state is completely clean: WAAPI animations cancel fill on finish and all
 *   `data-rv` markers are removed, so DOM and hover styles are never polluted.
 */
type RevealVariant = 'pill' | 'title' | 'rise' | 'card' | 'row' | 'media' | 'prose';

const INTERACTIVE_SELECTOR = [
  '.tag-pill',
  '.hero-pill',
  '.eyebrow-pill',
  '.section-eyebrow',
  '.category-pill',
].join(',');

const CARD_SELECTOR = [
  '.project-card',
  '.about-card',
  '.featured-card',
].join(',');

const TITLE_SELECTOR = [
  '.page-title',
  '.section-title',
  '.about-name',
  '.hero-subpage-title',
].join(',');

const MEDIA_SELECTOR = [
  '.about-avatar-wrap',
  '.profile-card',
  '.featured-visual',
  '.markdown-body img',
].join(',');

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
  return null;
}

function shouldObserve(el: HTMLElement): boolean {
  if (el.closest('.admin-scope, [data-rv-skip], .mobile-nav-panel')) return false;
  // Skip hero stage children: the hero timeline owns all hero text animations.
  if (el.closest('[data-testid="hero-stage"]')) return false;
  // Skip elements that only become visible via interactions (dropdowns, toasts, menus)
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
  root.querySelectorAll<HTMLElement>('.prose > h2, .prose > h3, .prose > blockquote').forEach((e) => {
    set.add(e as HTMLElement);
  });
  root.querySelectorAll<HTMLElement>('.section-head .more, .sub-page .lead, .about-lead, .about-card p, .section-sub').forEach((e) => {
    (e as HTMLElement).dataset.rvForce = 'rise';
    set.add(e as HTMLElement);
  });
  return [...set];
}

export function useScrollReveal() {
  if (!import.meta.client) return;

  let io: IntersectionObserver | null = null;
  let mo: MutationObserver | null = null;
  let mediaQuery: MediaQueryList | null = null;
  let initialized = false;
  const route = useRoute();
  const timers = new Map<HTMLElement, number>();
  const runningAnims = new Map<HTMLElement, Animation[]>();
  const staggerIndex = new Map<string, number>();
  let flushScheduled = false;

  function enabled(): boolean {
    if (!document.documentElement.classList.contains('motion-ok')) return false;
    if (mediaQuery?.matches) return false;
    const p = route.path || '';
    if (p.startsWith('/admin') || p.startsWith('/preview')) return false;
    return true;
  }

  function clearMarkers(el: HTMLElement) {
    const t = timers.get(el);
    if (t) {
      window.clearTimeout(t);
      timers.delete(el);
    }
    const anims = runningAnims.get(el);
    if (anims) {
      anims.forEach((a) => {
        try {
          a.cancel();
        } catch {
          // already finished
        }
      });
      runningAnims.delete(el);
    }
    if (el.dataset.rv) {
      el.removeAttribute('data-rv');
      el.removeAttribute('data-rv-state');
      el.style.removeProperty('--rv-delay');
    }
  }

  function resetAll() {
    io?.disconnect();
    staggerIndex.clear();
    const tracked = document.querySelectorAll<HTMLElement>('[data-rv]');
    tracked.forEach((el) => clearMarkers(el));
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
    if (variant === 'card') return Math.min(idx, 6) * 75;
    if (variant === 'row') return Math.min(idx, 8) * 55;
    if (variant === 'pill') return Math.min(idx, 10) * 35;
    if (variant === 'prose') return 0;
    return Math.min(idx, 3) * 50;
  }

  function reveal(el: HTMLElement) {
    if (!el.isConnected || el.dataset.rvState === 'revealing') return;
    io?.unobserve(el);
    const variant = (el.dataset.rv || 'rise') as RevealVariant;
    const delay = staggerDelay(el, variant);

    // Clear pending timer (if element re-enters quickly)
    const prevTimer = timers.get(el);
    if (prevTimer) window.clearTimeout(prevTimer);

    // Ensure hidden styles are cleanly replaced before starting WAAPI
    el.dataset.rvState = 'revealing';

    const animations: Animation[] = [];
    const spring = 'cubic-bezier(0.22, 0.73, 0.3, 1.39)';
    const back = 'cubic-bezier(0.33, 1.42, 0.05, 0.96)';
    const outSmooth = 'cubic-bezier(0.25, 0.46, 0.45, 0.94)';
    const expoOut = 'cubic-bezier(0.16, 1, 0.3, 1)';

    try {
      if (variant === 'pill') {
        animations.push(
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay, easing: outSmooth, fill: 'backwards' }),
          el.animate([{ scale: '0.75' }, { scale: '1' }], { duration: 800, delay, easing: back, fill: 'backwards' }),
        );
      } else if (variant === 'card') {
        animations.push(
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay, easing: outSmooth, fill: 'backwards' }),
          el.animate(
            [{ translate: '0px 34px', scale: '0.92' }, { translate: '0px 0px', scale: '1' }],
            { duration: 860, delay, easing: spring, fill: 'backwards' },
          ),
        );
      } else if (variant === 'media') {
        animations.push(
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay, easing: outSmooth, fill: 'backwards' }),
          el.animate([{ scale: '0.88' }, { scale: '1' }], { duration: 900, delay, easing: spring, fill: 'backwards' }),
        );
      } else if (variant === 'title') {
        animations.push(
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 440, delay, easing: outSmooth, fill: 'backwards' }),
          el.animate([{ translate: '0px 22px' }, { translate: '0px 0px' }], { duration: 820, delay, easing: back, fill: 'backwards' }),
        );
      } else if (variant === 'row') {
        animations.push(
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay, easing: outSmooth, fill: 'backwards' }),
          el.animate([{ translate: '0px 18px' }, { translate: '0px 0px' }], { duration: 640, delay, easing: expoOut, fill: 'backwards' }),
        );
      } else if (variant === 'prose') {
        animations.push(
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: 0, easing: outSmooth, fill: 'backwards' }),
          el.animate([{ translate: '0px 14px' }, { translate: '0px 0px' }], { duration: 520, delay: 0, easing: expoOut, fill: 'backwards' }),
        );
      } else {
        animations.push(
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay, easing: outSmooth, fill: 'backwards' }),
          el.animate([{ translate: '0px 20px' }, { translate: '0px 0px' }], { duration: 720, delay, easing: expoOut, fill: 'backwards' }),
        );
      }
    } catch {
      // WAAPI unsupported or element detached: restore immediately
      clearMarkers(el);
      return;
    }

    runningAnims.set(el, animations);
    Promise.all(animations.map((a) => a.finished.catch(() => undefined))).then(() => {
      // Only clean if still owned by this run (not cancelled/re-triggered)
      if (runningAnims.get(el) === animations) {
        clearMarkers(el);
      }
    });
  }

  function registerElement(el: HTMLElement) {
    if (!shouldObserve(el) || !isElementVisibleInTree(el)) return;
    if (el.dataset.rv) return;
    const forced = el.dataset.rvForce as RevealVariant | undefined;
    const variant = forced || classify(el);
    if (!variant) return;

    el.dataset.rv = variant;
    el.dataset.rvState = 'hidden';

    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    // Hero-adjacent top elements already visible in the initial viewport reveal immediately
    // so nothing stays hidden above the fold on pages whose headers sit at top.
    const comfortablyInView = rect.top < vh * 0.88 && rect.bottom > 0;
    if (comfortablyInView) {
      // Force initial style commit before animating to guarantee smooth first transition
      void el.offsetHeight;
      reveal(el);
    } else {
      io?.observe(el);
      // Safety net: never leave content permanently invisible
      const t = window.setTimeout(() => {
        if (el.dataset.rvState === 'hidden' && el.isConnected) {
          // Only auto-reveal if still near or inside viewport (user may not have scrolled far)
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
      { threshold: 0.06, rootMargin: '0px 0px -7% 0px' },
    );

    mo = new MutationObserver(() => scheduleScan());
    const main = document.getElementById('main-content') || document.body;
    mo.observe(main, { childList: true, subtree: true });

    // Watch route class changes that affect enabled() plus content updates
    watch(
      () => route.path,
      () => {
        resetAll();
        window.setTimeout(scan, 60);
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
