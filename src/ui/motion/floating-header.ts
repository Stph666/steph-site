// Floating header state, independent of GSAP so it can mount on every visit
// (including reduced-motion) without pulling in the animation runtime.

export function mountFloatingHeader(doc: Document): () => void {
  const header = doc.querySelector<HTMLElement>('[data-home-header]');
  const win = doc.defaultView;
  if (!header || !win) return () => {};

  const sentinel = doc.querySelector<HTMLElement>('.home-header-sentinel');
  if (sentinel && 'IntersectionObserver' in win) {
    const observer = new win.IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry) header.classList.toggle('is-scrolled', !entry.isIntersecting);
      },
      { rootMargin: '0px 0px 0px 0px', threshold: 0 }
    );
    observer.observe(sentinel);
    return () => {
      observer.disconnect();
      header.classList.remove('is-scrolled');
    };
  }

  const sync = () => {
    header.classList.toggle('is-scrolled', win.scrollY > 12);
  };

  win.addEventListener('scroll', sync, { passive: true });
  win.addEventListener('resize', sync, { passive: true });
  sync();

  return () => {
    win.removeEventListener('scroll', sync);
    win.removeEventListener('resize', sync);
    header.classList.remove('is-scrolled');
  };
}