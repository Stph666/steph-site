// Reduced-motion / no-animation branch: keeps the hero and Motion Studio at
// their static final frames and lets Studio controls switch selection, curve
// and labels statically. Pure DOM + studio-config math, zero GSAP download.
import {
  type StudioEaseId,
  type StudioLayerId,
  STUDIO_LAYERS,
  buildCurvePath,
  getStudioDurationSeconds,
  getStudioEase,
  getStudioLayer,
  DEFAULT_STUDIO_DURATION,
  DEFAULT_STUDIO_EASE,
  DEFAULT_STUDIO_LAYER,
} from './studio-config.ts';

export function mountStaticHome(root: HTMLElement): () => void {
  const doc = root.ownerDocument;
  root.dataset.heroProgress = '1';
  root.dataset.heroState = 'static';

  const studio = root.querySelector<HTMLElement>('[data-studio]');
  if (!studio) return () => {};

  const curvePath = studio.querySelector<SVGPathElement>('[data-studio-curve]');
  const easeLabel = studio.querySelector<HTMLElement>('[data-studio-ease-label]');
  const durationLabel = studio.querySelector<HTMLElement>('[data-studio-duration-label]');
  const trackLabel = studio.querySelector<HTMLElement>('[data-studio-track-label]');
  const midLabel = studio.querySelector<HTMLElement>('[data-studio-mid-label]');
  const endLabel = studio.querySelector<HTMLElement>('[data-studio-end-label]');
  const valY = studio.querySelector<HTMLElement>('[data-studio-val-y]');
  const valRotate = studio.querySelector<HTMLElement>('[data-studio-val-rotate]');
  const valProgress = studio.querySelector<HTMLElement>('[data-studio-val-progress]');
  const statusEl = studio.querySelector<HTMLElement>('[data-studio-status]');
  const toggleBtn = doc.querySelector<HTMLButtonElement>('[data-studio-toggle]');
  const toggleLabel = doc.querySelector<HTMLElement>('[data-studio-toggle-label]');
  const replayBtn = doc.querySelector<HTMLButtonElement>('[data-studio-replay]');
  const layerBtns = Array.from(studio.querySelectorAll<HTMLButtonElement>('[data-studio-layer-btn]'));
  const easeBtns = Array.from(studio.querySelectorAll<HTMLButtonElement>('[data-studio-ease-btn]'));
  const durationBtns = Array.from(studio.querySelectorAll<HTMLButtonElement>('[data-studio-duration-btn]'));
  const slots = Array.from(studio.querySelectorAll<HTMLElement>('[data-stage-slot]'));

  let selectedLayerId: StudioLayerId = DEFAULT_STUDIO_LAYER;
  let easeId: StudioEaseId = DEFAULT_STUDIO_EASE;
  let durationId: string = DEFAULT_STUDIO_DURATION;

  const apply = () => {
    const layer = getStudioLayer(selectedLayerId);
    const easePreset = getStudioEase(easeId);
    const durationSec = getStudioDurationSeconds(durationId);
    const durationText =
      (studio.querySelector(`[data-studio-duration-btn="${durationId}"]`)?.textContent ?? '').trim() ||
      `${durationSec}s`;

    studio.dataset.studioLayer = selectedLayerId;
    studio.dataset.studioEasing = easeId;
    studio.dataset.studioDuration = durationId;
    studio.dataset.studioMode = 'manual';
    studio.dataset.studioPlaying = 'false';
    studio.dataset.studioProgress = '1.0000';
    studio.dataset.studioPoseY = '0.00';
    studio.dataset.studioPoseRotation = '0.00';
    studio.dataset.studioPoseScale = '1.0000';

    for (const slot of slots) {
      slot.dataset.selected = String(slot.getAttribute('data-stage-slot') === selectedLayerId);
    }
    for (const btn of layerBtns) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-studio-layer-btn') === selectedLayerId));
    }
    for (const btn of easeBtns) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-studio-ease-btn') === easeId));
    }
    for (const btn of durationBtns) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-studio-duration-btn') === durationId));
    }

    if (easeLabel) easeLabel.textContent = easePreset.label;
    if (durationLabel) durationLabel.textContent = durationText;
    if (curvePath) curvePath.setAttribute('d', buildCurvePath(easePreset.gsapEase));
    if (trackLabel) trackLabel.textContent = `${layer.tag} · Position & Scale`;
    if (midLabel) midLabel.textContent = `${(durationSec / 2).toFixed(1)}s`;
    if (endLabel) endLabel.textContent = `${durationSec}s`;
    if (valY) valY.textContent = '0.0';
    if (valRotate) valRotate.textContent = '0.0';
    if (valProgress) valProgress.textContent = '100';
    if (statusEl) statusEl.textContent = 'Settled';
    if (toggleBtn) toggleBtn.setAttribute('aria-pressed', 'false');
    if (toggleLabel) toggleLabel.textContent = '播放演示';
  };

  const onLayerClick = (event: Event) => {
    const id = (event.currentTarget as HTMLButtonElement).getAttribute('data-studio-layer-btn');
    if (!id || !STUDIO_LAYERS.some((layer) => layer.id === id)) return;
    selectedLayerId = id as StudioLayerId;
    apply();
  };
  const onEaseClick = (event: Event) => {
    const id = (event.currentTarget as HTMLButtonElement).getAttribute('data-studio-ease-btn');
    if (!id) return;
    easeId = id as StudioEaseId;
    apply();
  };
  const onDurationClick = (event: Event) => {
    const id = (event.currentTarget as HTMLButtonElement).getAttribute('data-studio-duration-btn');
    if (!id) return;
    durationId = id;
    apply();
  };
  const onTransportClick = () => apply();

  for (const btn of layerBtns) btn.addEventListener('click', onLayerClick);
  for (const btn of easeBtns) btn.addEventListener('click', onEaseClick);
  for (const btn of durationBtns) btn.addEventListener('click', onDurationClick);
  toggleBtn?.addEventListener('click', onTransportClick);
  replayBtn?.addEventListener('click', onTransportClick);

  apply();

  return () => {
    for (const btn of layerBtns) btn.removeEventListener('click', onLayerClick);
    for (const btn of easeBtns) btn.removeEventListener('click', onEaseClick);
    for (const btn of durationBtns) btn.removeEventListener('click', onDurationClick);
    toggleBtn?.removeEventListener('click', onTransportClick);
    replayBtn?.removeEventListener('click', onTransportClick);
  };
}