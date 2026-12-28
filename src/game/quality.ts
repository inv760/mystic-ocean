import type { Quality } from '../storage/saveSystem';

interface Settings {
  pixelRatio: number; rings: number; segments: number; detail: number; shadow: number;
  /** post-processing: jumlah sampel anti-aliasing (0 = tanpa post) */
  post: number;
  /** ambient occlusion layar dan pantulan kapal di air (lebih berat) */
  ao: boolean; mirror: number;
}

export const QUALITY: Record<Quality, Settings> = {
  LOW: { pixelRatio: 1, rings: 70, segments: 96, detail: 2, shadow: 0, post: 0, ao: false, mirror: 0 },
  MEDIUM: { pixelRatio: 1.25, rings: 110, segments: 144, detail: 3, shadow: 1536, post: 2, ao: false, mirror: 0 },
  HIGH: { pixelRatio: 1.6, rings: 160, segments: 200, detail: 4, shadow: 2048, post: 4, ao: true, mirror: 640 },
  ULTRA: { pixelRatio: 2, rings: 220, segments: 288, detail: 5, shadow: 3072, post: 4, ao: true, mirror: 1024 },
};
