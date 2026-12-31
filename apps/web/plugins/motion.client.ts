import lottie from 'lottie-web/build/player/lottie_svg';
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Exact `linear(...)` stop list used by the reference motion site (--ease-overshoot-linear).
 * Its overshoot peaks at 1.52 before settling back to 1 — this is the signature bounce curve.
 */
const OVERSHOOT_LINEAR_STOPS =
  '0, .255, .4449, .6018, .7355, .8513, .9525, 1.0413, 1.1195, 1.1881, 1.2484, 1.3011, 1.3468, 1.3862, 1.4198, 1.4479, 1.4709, 1.4892, 1.503, 1.5126, 1.5182, 1.52, 1.5189, 1.5156, 1.5101, 1.5025, 1.4929, 1.4817, 1.469, 1.4552, 1.4406, 1.4254, 1.4099, 1.3943, 1.3787, 1.3633, 1.3481, 1.3333, 1.3188, 1.3048, 1.2912, 1.278, 1.2653, 1.253, 1.2412, 1.2298, 1.2188, 1.2083, 1.1981, 1.1883, 1.1789, 1.1698, 1.1611, 1.1528, 1.1447, 1.137, 1.1296, 1.1225, 1.1156, 1.1091, 1.1028, 1.0967, 1.0909, 1.0854, 1.0801, 1.075, 1.0701, 1.0654, 1.061, 1.0567, 1.0526, 1.0488, 1.0451, 1.0415, 1.0382, 1.035, 1.032, 1.0292, 1.0265, 1.0239, 1.0215, 1.0193, 1.0172, 1.0152, 1.0134, 1.0117, 1.0101, 1.0086, 1.0073, 1.0061, 1.005, 1.004, 1.0032, 1.0024, 1.0018, 1.0012, 1.0008, 1.0004, 1.0002, 1, 1';

const OVERSHOOT_POINTS = OVERSHOOT_LINEAR_STOPS.split(',').map((s) => Number(s.trim()));

function sampleLinear(points: number[], p: number): number {
  if (p <= 0) return points[0];
  if (p >= 1) return points[points.length - 1];
  const pos = p * (points.length - 1);
  const idx = Math.floor(pos);
  const frac = pos - idx;
  return points[idx] + (points[idx + 1] - points[idx]) * frac;
}

let registered = false;

type LottieWeb = typeof import('lottie-web/build/player/lottie_svg').default;
type GsapType = typeof import('gsap').default;

declare module '#app' {
  interface NuxtApp {
    $lottie: LottieWeb;
    $gsap: GsapType;
  }
}

declare module 'vue' {
  interface ComponentCustomProperties {
    $lottie: LottieWeb;
    $gsap: GsapType;
  }
}

export default defineNuxtPlugin(() => {
  if (!registered) {
    registered = true;
    gsap.registerPlugin(CustomEase, ScrollTrigger);
    gsap.registerEase('jitterOvershoot', (p: number) => sampleLinear(OVERSHOOT_POINTS, p));
    CustomEase.create('jitterSpring', 'M0,0 C0.33,1.42 0.05,0.96 1,1');
    CustomEase.create('jitterBackOut', 'M0,0 C0.22,0.73 0.3,1.39 1,1');
    gsap.defaults({ overwrite: 'auto' });
  }

  return {
    provide: {
      lottie,
      gsap,
    },
  };
});
