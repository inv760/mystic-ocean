import { CREATURES, type Bait, type Place } from '../data/creatures';
import type { MissionProgress } from '../data/missions';

export type Quality = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';

export interface SaveData {
  quality: Quality;
  vibration: boolean;
  music: number;
  sfx: number;
  boat: { x: number; z: number; heading: number };
  coins: number;
  exp: number;
  catches: Record<string, { count: number; best: number }>;
  place: Place;
  missions: Record<Place, MissionProgress>;
  /** jumlah misi selesai saat boss terakhir ditaklukkan */
  bossMark: number;
  /** kotak misi diperkecil & posisinya (piksel), bila sudah digeser */
  missionBox: { mini: boolean; x?: number; y?: number };
  /** pancing & umpan yang sudah dibeli, dan pancing yang dipakai */
  rods: string[];
  rod: string;
  baits: Bait[];
}

const KEY = 'mystic-ocean-save-v1';
const DEFAULTS: SaveData = { quality: 'MEDIUM', vibration: true, music: 0.6, sfx: 0.8, boat: { x: 0, z: 0, heading: 0 }, coins: 0, exp: 0, catches: {}, place: 'day',
  missions: { day: { level: 0, weight: 0, got: false }, night: { level: 0, weight: 0, got: false }, swamp: { level: 0, weight: 0, got: false } },
  rods: ['bambu'], rod: 'bambu', baits: ['Cacing'],
  bossMark: 0, missionBox: { mini: false },
};

/** Buang catatan makhluk yang sudah tidak ada (mis. duyung), agar hitungan koleksi tetap benar. */
function known(catches: SaveData['catches']): SaveData['catches'] {
  const ids = new Set(CREATURES.map((c) => c.id));
  return Object.fromEntries(Object.entries(catches).filter(([id]) => ids.has(id)));
}

export function loadSave(): SaveData {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SaveData>;
    return {
      ...DEFAULTS, ...raw, boat: { ...DEFAULTS.boat, ...raw.boat },
      missions: { ...DEFAULTS.missions, ...raw.missions }, catches: known(raw.catches ?? {}),
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function writeSave(patch: Partial<SaveData>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadSave(), ...patch }));
  } catch {
    // penyimpanan penuh atau diblokir: game tetap berjalan
  }
}
