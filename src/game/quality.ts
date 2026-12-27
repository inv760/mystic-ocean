import type { Quality } from '../storage/saveSystem';

export const QUALITY: Record<Quality, { pixelRatio: number; rings: number; segments: number; detail: number; shadow: number }> = {
  LOW: { pixelRatio: 1, rings: 70, segments: 96, detail: 2, shadow: 0 },
  MEDIUM: { pixelRatio: 1.25, rings: 110, segments: 144, detail: 3, shadow: 1024 },
  HIGH: { pixelRatio: 1.6, rings: 160, segments: 200, detail: 4, shadow: 1024 },
  ULTRA: { pixelRatio: 2, rings: 220, segments: 288, detail: 5, shadow: 2048 },
};
