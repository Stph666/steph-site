import { gsap } from 'gsap';
import {
  type StudioEaseId,
  type StudioLayerId,
  type StudioLayerSpec,
  STUDIO_LAYERS,
  buildCurvePath,
  curveX,
  curveY,
  getEaseFn,
  getStudioDurationSeconds,
  getStudioEase,
  getStudioLayer,
  homeScaleForStage,
  travelScaleForStage,
  DEFAULT_STUDIO_DURATION,
  DEFAULT_STUDIO_EASE,
  DEFAULT_STUDIO_LAYER,
} from './studio-config.ts';

const AUTO_HOLD_SECONDS = 0.55;

export function mountMotionStudio(root: HTMLElement): () => void {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  if (!win) return () => {};

  const stage = root.querySelector<HTMLElement>('[data-studio-stage]');
  const trackBar = root.querySelector<HTMLElement>('[data-studio-track-bar]');
  const trackFill = root.querySelector<HTMLElement>('[data-studio-track-fill]');
  const playhead = root.querySelector<HTMLElement>('[data-studio-playhead]');
  const curvePath = root.querySelector<SVGPathElement>('[data-studio-curve]');
  const curveDot = root.querySelector<SVGCircleElement>('[data-studio-curve-dot]');
  const easeLabel = root.querySelector<HTMLElement>('[data-studio-ease-label]');
  const durationLabel = root.querySelector<HTMLElement>('[data-studio-duration-label]');
  const valY = root.querySelector<HTMLElement>('[data-studio-val-y]');
  const valRotate = root.querySelector<HTMLElement>('[data-studio-val-rotate]');
  const valProgress = root.querySelector<HTMLElement>('[data-studio-val-progress]');
  const kf0 = root.querySelector<HTMLElement>('[data-studio-kf="0"]');
  const kf1 = root.querySelector<HTMLElement>('[data-studio-kf="1"]');
  const trackLabel = root.querySelector<HTMLElement>('[data-studio-track-label]');
  const midLabel = root.querySelector<HTMLElement>('[data-studio-mid-label]');
  const endLabel = root.querySelector<HTMLElement>('[data-studio-end-label]');
  const statusEl = root.querySelector<HTMLElement>('[data-studio-status]');
  const section = root.closest<HTMLElement>('[data-studio-section]') ?? root;

  const toggleBtn = doc.querySelector<HTMLButtonElement>('[data-studio-toggle]');
  const toggleLabel = doc.querySelector<HTMLElement>('[data-studio-toggle-label]');
  const replayBtn = doc.querySelector<HTMLButtonElement>('[data-studio-replay]');

  if (
    !stage ||
    !trackBar ||
    !trackFill ||
    !playhead ||
    !curvePath ||
    !curveDot ||
    !easeLabel ||
    !durationLabel ||
    !valY ||
    !valRotate ||
    !valProgress ||
    !kf0 ||
    !kf1 ||
    !trackLabel ||
    !midLabel ||
    !endLabel ||
    !statusEl ||
    !toggleBtn ||
    !toggleLabel ||
    !replayBtn
  ) {
    return () => {};
  }

  const layerIds: StudioLayerId[] = ['card', 'badge', 'type'];
  const slots = new Map<string, HTMLElement>();
  const items = new Map<string, HTMLElement>();
  const rings = new Map<string, HTMLElement>();
  const thumbs = new Map<string, HTMLElement>();

  for (const id of layerIds) {
    const slot = root.querySelector<HTMLElement>(`[data-stage-slot="${id}"]`);
    const item = root.querySelector<HTMLElement>(`[data-stage-item="${id}"]`);
    const ring = root.querySelector<HTMLElement>(`[data-studio-ring="${id}"]`);
    const thumb = root.querySelector<HTMLElement>(`[data-studio-thumb="${id}"]`);
    if (slot) slots.set(id, slot);
    if (item) items.set(id, item);
    if (ring) rings.set(id, ring);
    if (thumb) thumbs.set(id, thumb);
  }

  const layerBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-studio-layer-btn]'));
  const easeBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-studio-ease-btn]'));
  const durationBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-studio-duration-btn]'));

  const motionQuery = win.matchMedia('(prefers-reduced-motion: reduce)');

  let selectedLayerId: StudioLayerId = DEFAULT_STUDIO_LAYER;
  let easeId: StudioEaseId = DEFAULT_STUDIO_EASE;
  let durationId: string = DEFAULT_STUDIO_DURATION;
  let mode: 'auto' | 'manual' = 'auto';
  let wantsPlay = false;
  let playing = false;
  let inViewport = false;
  let userPaused = false;
  let autoStarted = false;
  let autoIndex = Math.max(0, STUDIO_LAYERS.findIndex((l) => l.id === DEFAULT_STUDIO_LAYER));
  let destroyed = false;

  const clock = { p: 1 };

  // Cached layout widths: reading clientWidth every frame alongside per-frame
  // style/text writes forces a reflow each tick. ResizeObserver keeps these fresh.
  let stageW = 0;
  let trackW = 0;
  const measureWidths = () => {
    stageW = stage.clientWidth || 600;
    trackW = trackBar.clientWidth || 1;
  };

  const setText = (el: HTMLElement | null, text: string) => {
    if (el && el.textContent !== text) el.textContent = text;
  };

  const canPlayNow = () => wantsPlay && inViewport && !doc.hidden && !motionQuery.matches;

  const setKeyframe = (el: HTMLElement | null, lit: boolean) => {
    if (!el) return;
    el.classList.toggle('is-lit', lit);
    el.dataset.active = String(lit);
  };

  const applySelectionUI = () => {
    const layer = getStudioLayer(selectedLayerId);
    const easePreset = getStudioEase(easeId);
    const durationSec = getStudioDurationSeconds(durationId);
    const durationText =
      (root.querySelector(`[data-studio-duration-btn="${durationId}"]`)?.textContent ?? '').trim() ||
      `${durationSec}s`;

    root.dataset.studioLayer = selectedLayerId;
    root.dataset.studioEasing = easeId;
    root.dataset.studioDuration = durationId;
    root.dataset.studioMode = mode;

    for (const [id, slot] of slots) {
      slot.dataset.selected = String(id === selectedLayerId);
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

    easeLabel.textContent = easePreset.label;
    durationLabel.textContent = durationText;
    curvePath.setAttribute('d', buildCurvePath(easePreset.gsapEase));
    trackLabel.textContent = `${layer.tag} · Position & Scale`;
    midLabel.textContent = `${(durationSec / 2).toFixed(1)}s`;
    endLabel.textContent = `${durationSec}s`;
  };

  const render = () => {
    if (destroyed) return;
    const layer = getStudioLayer(selectedLayerId);
    const easeFn = getEaseFn(getStudioEase(easeId).gsapEase);
    const durationSec = getStudioDurationSeconds(durationId);
    const stageWidth = stageW || 600;

    const homeScaleText = homeScaleForStage(stageWidth).toFixed(2);
    if (stage.style.getPropertyValue('--home-scale') !== homeScaleText) {
      stage.style.setProperty('--home-scale', homeScaleText);
    }
    const travelScale = travelScaleForStage(stageWidth);

    const p = Math.min(1, Math.max(0, clock.p));
    const e = easeFn(p);
    const factor = 1 - e;

    const x = layer.from.x * travelScale * factor;
    const y = layer.from.y * travelScale * factor;
    const rotation = layer.from.rotation * factor;
    const scale = layer.from.scale + (1 - layer.from.scale) * e;

    const item = items.get(selectedLayerId);
    const ring = rings.get(selectedLayerId);
    const thumb = thumbs.get(selectedLayerId);
    if (item) gsap.set(item, { x, y, rotation, scale });
    if (ring) gsap.set(ring, { x, y, rotation, scale });
    if (thumb) gsap.set(thumb, { rotation: rotation * 0.5, scale: 1 + (scale - 1) * 0.4 });

    curveDot.setAttribute('cx', curveX(p).toFixed(2));
    curveDot.setAttribute('cy', curveY(e).toFixed(2));

    const trackWidth = trackW || 1;
    gsap.set(playhead, { x: p * trackWidth });
    trackFill.style.width = `${(p * 100).toFixed(2)}%`;

    setKeyframe(kf0, p >= 0);
    setKeyframe(kf1, p >= 0.999);

    setText(valY, y.toFixed(1));
    setText(valRotate, rotation.toFixed(1));
    setText(valProgress, String(Math.round(p * 100)));
    setText(
      statusEl,
      playing
        ? `${(p * durationSec).toFixed(2)}s / ${durationSec}s`
        : p >= 0.999
          ? 'Settled'
          : 'Paused'
    );

    root.dataset.studioProgress = p.toFixed(4);
    root.dataset.studioPoseY = y.toFixed(2);
    root.dataset.studioPoseRotation = rotation.toFixed(2);
    root.dataset.studioPoseScale = scale.toFixed(4);
  };

  const resetIdlePoses = (exceptId: string) => {
    for (const id of layerIds) {
      if (id === exceptId) continue;
      const item = items.get(id);
      const ring = rings.get(id);
      const thumb = thumbs.get(id);
      if (item) gsap.set(item, { x: 0, y: 0, rotation: 0, scale: 1 });
      if (ring) gsap.set(ring, { x: 0, y: 0, rotation: 0, scale: 1 });
      if (thumb) gsap.set(thumb, { rotation: 0, scale: 1 });
    }
  };

  const clipTl = gsap.timeline({
    paused: true,
    onUpdate: render,
    onComplete: () => {
      if (destroyed) return;
      clock.p = 1;
      render();
      if (mode === 'auto' && wantsPlay) {
        nextCall = gsap.delayedCall(AUTO_HOLD_SECONDS, advanceAutoStep);
        if (!canPlayNow()) nextCall.pause();
      } else {
        wantsPlay = false;
        syncPlayback();
      }
    },
  });

  let nextCall: gsap.core.Tween | undefined;

  function syncPlayback() {
    if (destroyed) return;
    playing = canPlayNow();

    root.dataset.studioPlaying = String(playing);
    toggleBtn.setAttribute('aria-pressed', String(playing));
    toggleLabel.textContent = playing ? '暂停演示' : '播放演示';

    if (playing) {
      if (nextCall) {
        nextCall.resume();
      } else if (clock.p >= 0.999) {
        if (mode === 'auto') {
          advanceAutoStep();
          return;
        }
        clock.p = 0;
        clipTl.restart();
      } else {
        clipTl.play();
      }
    } else {
      clipTl.pause();
      nextCall?.pause();
    }
    render();
  }

  function startClip() {
    if (destroyed) return;
    nextCall?.kill();
    nextCall = undefined;
    clipTl.pause(0);
    clipTl.clear();

    resetIdlePoses(selectedLayerId);
    clock.p = 0;

    const durationSec = getStudioDurationSeconds(durationId);
    clipTl.to(clock, { p: 1, duration: durationSec, ease: 'none' }, 0);
    syncPlayback();
    render();
  }

  function advanceAutoStep() {
    nextCall?.kill();
    nextCall = undefined;
    autoIndex = (autoIndex + 1) % STUDIO_LAYERS.length;
    const layer: StudioLayerSpec = STUDIO_LAYERS[autoIndex];
    selectedLayerId = layer.id;
    easeId = layer.ease;
    durationId = layer.duration;
    applySelectionUI();
    startClip();
  }

  function applyAutoPresetAtCurrentIndex() {
    const layer = STUDIO_LAYERS[autoIndex] ?? STUDIO_LAYERS[0];
    selectedLayerId = layer.id;
    easeId = layer.ease;
    durationId = layer.duration;
    applySelectionUI();
  }

  const renderStaticFinal = () => {
    wantsPlay = false;
    playing = false;
    nextCall?.kill();
    nextCall = undefined;
    clipTl.pause(0);
    clipTl.clear();
    for (const id of layerIds) {
      const item = items.get(id);
      const ring = rings.get(id);
      const thumb = thumbs.get(id);
      if (item) gsap.set(item, { x: 0, y: 0, rotation: 0, scale: 1 });
      if (ring) gsap.set(ring, { x: 0, y: 0, rotation: 0, scale: 1 });
      if (thumb) gsap.set(thumb, { rotation: 0, scale: 1 });
    }
    applySelectionUI();
    clock.p = 1;
    root.dataset.studioPlaying = 'false';
    toggleBtn.setAttribute('aria-pressed', 'false');
    toggleLabel.textContent = '播放演示';
    render();
  };

  const onLayerClick = (event: Event) => {
    const btn = (event.currentTarget as HTMLButtonElement | null);
    const id = btn?.getAttribute('data-studio-layer-btn');
    if (!id || !slots.has(id)) return;
    selectedLayerId = id as StudioLayerId;
    autoIndex = Math.max(0, STUDIO_LAYERS.findIndex((l) => l.id === selectedLayerId));
    mode = 'manual';
    if (motionQuery.matches) {
      renderStaticFinal();
      return;
    }
    userPaused = false;
    wantsPlay = true;
    applySelectionUI();
    startClip();
  };

  const onEaseClick = (event: Event) => {
    const btn = event.currentTarget as HTMLButtonElement | null;
    const id = btn?.getAttribute('data-studio-ease-btn');
    if (!id) return;
    easeId = id as StudioEaseId;
    mode = 'manual';
    if (motionQuery.matches) {
      renderStaticFinal();
      return;
    }
    userPaused = false;
    wantsPlay = true;
    applySelectionUI();
    startClip();
  };

  const onDurationClick = (event: Event) => {
    const btn = event.currentTarget as HTMLButtonElement | null;
    const id = btn?.getAttribute('data-studio-duration-btn');
    if (!id) return;
    durationId = id;
    mode = 'manual';
    if (motionQuery.matches) {
      renderStaticFinal();
      return;
    }
    userPaused = false;
    wantsPlay = true;
    applySelectionUI();
    startClip();
  };

  const onToggleClick = () => {
    if (motionQuery.matches) {
      renderStaticFinal();
      return;
    }
    if (playing) {
      userPaused = true;
      wantsPlay = false;
      syncPlayback();
      return;
    }
    userPaused = false;
    wantsPlay = true;
    mode = 'auto';
    if (clock.p >= 0.999 || clipTl.progress() === 0) {
      applyAutoPresetAtCurrentIndex();
      startClip();
    } else {
      applySelectionUI();
      syncPlayback();
    }
  };

  const onReplayClick = () => {
    if (motionQuery.matches) {
      renderStaticFinal();
      return;
    }
    wantsPlay = true;
    if (mode === 'auto') {
      autoIndex = 0;
      applyAutoPresetAtCurrentIndex();
    }
    startClip();
  };

  const onVisibilityChange = () => {
    syncPlayback();
  };

  const onMotionChange = () => {
    if (motionQuery.matches) {
      userPaused = false;
      renderStaticFinal();
    } else if (inViewport) {
      autoStarted = true;
      wantsPlay = true;
      startClip();
    }
  };

  for (const btn of layerBtns) btn.addEventListener('click', onLayerClick);
  for (const btn of easeBtns) btn.addEventListener('click', onEaseClick);
  for (const btn of durationBtns) btn.addEventListener('click', onDurationClick);
  toggleBtn.addEventListener('click', onToggleClick);
  replayBtn.addEventListener('click', onReplayClick);
  doc.addEventListener('visibilitychange', onVisibilityChange);
  motionQuery.addEventListener('change', onMotionChange);

  let observer: IntersectionObserver | undefined;
  if ('IntersectionObserver' in win) {
    observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const nextIn = entry.isIntersecting;
        const wasIn = inViewport;
        inViewport = nextIn;

        if (nextIn && !wasIn && !motionQuery.matches && !userPaused) {
          wantsPlay = true;
          if (!autoStarted) {
            autoStarted = true;
            mode = 'auto';
            applyAutoPresetAtCurrentIndex();
            startClip();
            return;
          }
          if (mode === 'auto' && clock.p >= 0.999 && !nextCall) {
            startClip();
            return;
          }
        }
        syncPlayback();
      },
      { threshold: 0.25 }
    );
    observer.observe(section);
  } else {
    inViewport = true;
    if (!motionQuery.matches) {
      autoStarted = true;
      wantsPlay = true;
      startClip();
    }
  }

  let resizeObserver: ResizeObserver | undefined;
  const onResize = () => {
    measureWidths();
    render();
  };
  if ('ResizeObserver' in win) {
    resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(stage);
    resizeObserver.observe(trackBar);
  } else {
    win.addEventListener('resize', onResize, { passive: true });
  }

  // Initial coherent frame (rest pose + playhead at end). Playhead uses left:0 + x.
  playhead.style.left = '0px';
  measureWidths();
  renderStaticFinal();

  return () => {
    destroyed = true;
    for (const btn of layerBtns) btn.removeEventListener('click', onLayerClick);
    for (const btn of easeBtns) btn.removeEventListener('click', onEaseClick);
    for (const btn of durationBtns) btn.removeEventListener('click', onDurationClick);
    toggleBtn.removeEventListener('click', onToggleClick);
    replayBtn.removeEventListener('click', onReplayClick);
    doc.removeEventListener('visibilitychange', onVisibilityChange);
    motionQuery.removeEventListener('change', onMotionChange);
    win.removeEventListener('resize', onResize);
    observer?.disconnect();
    resizeObserver?.disconnect();

    nextCall?.kill();
    clipTl.kill();

    gsap.set([...items.values(), ...rings.values(), ...thumbs.values(), playhead], {
      clearProps: 'transform',
    });
    playhead.style.left = '100%';
    trackFill.style.width = '100%';
    setKeyframe(kf0, true);
    setKeyframe(kf1, true);
    stage.style.removeProperty('--home-scale');
  };
}
