import type { Place } from '../data/creatures';

/** Semua perbedaan tampilan antara laut siang dan malam. */
export const THEME = {
  day: {
    horizon: '#bddcf7', zenith: '#2b86de', deep: '#04558a', shallow: '#12a3bd',
    sun: ['#ffe9c6', 3.4], fill: ['#bfd8ff', 0.45], closeFill: ['#e6f0ff', 1.5], ambient: ['#d6e8ff', '#77736c', 1.15],
    exposure: 1.08, env: 1.05, lanterns: false, splash: ['#ffffff', 1], bloom: 1.05, night: 0,
    bird: ['#f4f8fc', '#35414f', '#eef3f8'],
    under: { front: ['#fff1e0', 1.5], sun: ['#dff6ff', 2.6], rim: ['#48c8ff', 1.4], hemi: ['#aee6ff', '#1c5566', 2.2], fog: '#1178b8', far: 20, snow: '#d6f4ff', line: '#e8f8ff', env: 0.35 },
  },
  night: {
    horizon: '#1b2a35', zenith: '#050b16', deep: '#021624', shallow: '#06343c',
    sun: ['#a9c4ee', 1.5], fill: ['#5a76b0', 0.3], closeFill: ['#cfe0ff', 3.2], ambient: ['#4d6c9e', '#1a1f28', 1.15],
    exposure: 1.3, env: 1.6, lanterns: true, splash: ['#7f9db0', 0.6], bloom: 0.75, night: 1,
    bird: ['#0b0f16', '#05070b', '#0b0f16'],
    under: { front: ['#d4e8f4', 1.6], sun: ['#9accda', 1.9], rim: ['#38e0b0', 2.2], hemi: ['#5a9aaa', '#0a2028', 1.6], fog: '#03141b', far: 16, snow: '#6fd8b8', line: '#8fb8c0', env: 0.5 },
  },
} as const satisfies Record<Place, unknown>;
