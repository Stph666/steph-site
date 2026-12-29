// Pure TypeScript easing math (no GSAP import) so the reduced-motion static
// controller can render curves without downloading the animation runtime.
// Formulas mirror GSAP power2.out / power2.inOut / back.out(1.7) exactly.

export type StudioLayerId = 'card' | 'badge' | 'type';
export type StudioEaseId = 'out' | 'inOut' | 'spring';

export interface StudioEasePreset {
  id: StudioEaseId;
  label: string;
  gsapEase: string;
}

export const STUDIO_EASE_PRESETS: readonly StudioEasePreset[] = [
  { id: 'out', label: 'Ease out', gsapEase: 'power2.out' },
  { id: 'inOut', label: 'In & out', gsapEase: 'power2.inOut' },
  { id: 'spring', label: 'Spring', gsapEase: 'back.out(1.7)' },
];

export interface StudioDurationPreset {
  id: string;
  label: string;
  seconds: number;
}

export const STUDIO_DURATION_PRESETS: readonly StudioDurationPreset[] = [
  { id: '0.6', label: '0.6s', seconds: 0.6 },
  { id: '1', label: '1s', seconds: 1 },
  { id: '1.4', label: '1.4s', seconds: 1.4 },
];

export interface StudioLayerPose {
  x: number;
  y: number;
  rotation: number;
  scale: number;
}

export interface StudioLayerSpec {
  id: StudioLayerId;
  name: string;
  kind: string;
  tag: string;
  homeX: number;
  ease: StudioEaseId;
  duration: string;
  from: StudioLayerPose;
}

export const STUDIO_LAYERS: readonly StudioLayerSpec[] = [
  {
    id: 'card',
    name: 'Pill card',
    kind: 'Component',
    tag: 'Card',
    homeX: 0,
    ease: 'spring',
    duration: '1',
    from: { x: -18, y: -64, rotation: -14, scale: 0.68 },
  },
  {
    id: 'badge',
    name: 'Badge',
    kind: 'Shape',
    tag: 'Badge',
    homeX: -142,
    ease: 'inOut',
    duration: '1.4',
    from: { x: -36, y: -42, rotation: -120, scale: 0.35 },
  },
  {
    id: 'type',
    name: 'Move.',
    kind: 'Type',
    tag: 'Move.',
    homeX: 146,
    ease: 'out',
    duration: '0.6',
    from: { x: 28, y: 38, rotation: 6, scale: 0.86 },
  },
];

export const DEFAULT_STUDIO_LAYER: StudioLayerId = 'card';
export const DEFAULT_STUDIO_EASE: StudioEaseId = 'spring';
export const DEFAULT_STUDIO_DURATION = '1';

export function getStudioLayer(id: string): StudioLayerSpec {
  return STUDIO_LAYERS.find((layer) => layer.id === id) ?? STUDIO_LAYERS[0];
}

export function getStudioEase(id: string): StudioEasePreset {
  return STUDIO_EASE_PRESETS.find((preset) => preset.id === id) ?? STUDIO_EASE_PRESETS[0];
}

export function getStudioDurationSeconds(id: string): number {
  return (
    STUDIO_DURATION_PRESETS.find((preset) => preset.id === id)?.seconds ??
    STUDIO_DURATION_PRESETS[1].seconds
  );
}

export const CURVE_VIEW = {
  width: 204,
  height: 116,
  x0: 14,
  x1: 190,
  yTop: 18,
  yBottom: 78,
} as const;

export function curveX(t: number): number {
  return CURVE_VIEW.x0 + (CURVE_VIEW.x1 - CURVE_VIEW.x0) * t;
}

export function curveY(value: number): number {
  return (
    CURVE_VIEW.yTop +
    (1 - value) * (CURVE_VIEW.yBottom - CURVE_VIEW.yTop)
  );
}

export type EaseFunction = (t: number) => number;

const POWER2_OUT: EaseFunction = (t) => 1 - (1 - t) ** 3;
const POWER2_IN_OUT: EaseFunction = (t) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const BACK_OUT_1_7: EaseFunction = (t) => {
  const s = 1.7;
  const u = t - 1;
  return u * u * ((s + 1) * u + s) + 1;
};

const EASE_FUNCTIONS: Readonly<Record<string, EaseFunction>> = {
  'power2.out': POWER2_OUT,
  'power2.inOut': POWER2_IN_OUT,
  'back.out(1.7)': BACK_OUT_1_7,
};

export function getEaseFn(gsapEase: string): EaseFunction {
  return EASE_FUNCTIONS[gsapEase] ?? ((t: number) => t);
}

export function buildCurvePath(gsapEase: string, samples = 48): string {
  const fn = getEaseFn(gsapEase);
  const parts: string[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const x = curveX(t).toFixed(2);
    const y = curveY(fn(t)).toFixed(2);
    parts.push(`${i === 0 ? 'M' : 'L'}${x} ${y}`);
  }
  return parts.join(' ');
}

export function homeScaleForStage(stageWidth: number): number {
  if (stageWidth < 380) return 0.62;
  if (stageWidth < 520) return 0.8;
  return 1;
}

export function travelScaleForStage(stageWidth: number): number {
  return Math.min(1, Math.max(0.6, stageWidth / 560));
}
