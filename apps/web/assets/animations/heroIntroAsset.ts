import heroIntroJson from './heroIntro.json';

type LottieConfig = Parameters<typeof import('lottie-web/build/player/lottie_svg').default.loadAnimation>[0];
type LottieAnimationData = NonNullable<Extract<LottieConfig, { animationData?: object }>['animationData']>;

type JsonRecord = Record<string, any>;

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function buildDarkVariant(base: JsonRecord): LottieAnimationData {
  const clone: JsonRecord = JSON.parse(JSON.stringify(base));

  // Hide the solid white background shape layer exported by the free Lottie preset
  // so the dark page background shows through cleanly. Watermark layers are untouched.
  for (const layer of clone.layers || []) {
    if (isRecord(layer) && layer.ty === 4 && isRecord(layer.ks)) {
      layer.ks.o = { a: 0, k: 0 };
    }
  }

  // Recolor only 3-channel dark grey text fills (letters); watermark fills are 4-channel RGBA.
  function recolor(node: unknown) {
    if (Array.isArray(node)) {
      for (const item of node) recolor(item);
      return;
    }
    if (!isRecord(node)) return;
    if (node.ty === 'fl' && isRecord(node.c) && Array.isArray(node.c.k)) {
      const k = node.c.k as number[];
      if (k.length === 3 && k[0] < 0.2 && k[1] < 0.2) {
        // --ink in dark theme: #edecef
        node.c.k = [0.929, 0.925, 0.937];
      }
    }
    for (const key of Object.keys(node)) {
      if (key !== 'c') recolor(node[key]);
    }
  }
  recolor(clone.assets || []);

  return clone as unknown as LottieAnimationData;
}

function computeEndFrame(data: JsonRecord): { lastFrame: number; durationSec: number } {
  const fr = typeof data.fr === 'number' && data.fr > 0 ? data.fr : 60;
  const op = typeof data.op === 'number' ? data.op : 150;
  let maxT = 0;
  for (const layer of data.layers || []) {
    if (!isRecord(layer) || layer.ty !== 0) continue;
    const o = layer.ks?.o;
    if (!o || o.a !== 1 || !Array.isArray(o.k)) continue;
    for (const kf of o.k) {
      if (isRecord(kf) && typeof kf.t === 'number' && kf.t < op - 1) {
        if (kf.t > maxT) maxT = kf.t;
      }
    }
  }
  const lastFrame = maxT > 0 ? Math.ceil(maxT) : Math.round(op * 0.52);
  return { lastFrame, durationSec: lastFrame / fr };
}

const timing = computeEndFrame(heroIntroJson as unknown as JsonRecord);

export const heroIntroLottieLight: LottieAnimationData = heroIntroJson as unknown as LottieAnimationData;
export const heroIntroLottieDark: LottieAnimationData = buildDarkVariant(heroIntroJson as unknown as JsonRecord);

// Last animated frame and intro length in seconds (60fps Jitter Grow in preset timing).
export const heroIntroLottieLastFrame = timing.lastFrame;
export const heroIntroLottieDurationSec = timing.durationSec;
// Jitter artboard aspect ratio (width / height).
export const heroIntroLottieAspect = `${heroIntroJson.w} / ${heroIntroJson.h}`;
// Artboard width in multiples of the 132px source font size (780 / 132 = 5.909).
export const heroIntroArtboardWidthEm = (heroIntroJson.w / 132).toFixed(4);
