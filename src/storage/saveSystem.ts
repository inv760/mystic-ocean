import type { Bait, Place } from '../data/creatures';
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
  /** tangkapan sejak boss terakhir di tiap tempat */
  bossCount: Record<Place, number>;
  /** pancing & umpan yang sudah dibeli, dan pancing yang dipakai */
  rods: string[];
  rod: string;
  baits: Bait[];
}

const KEY = 'mystic-ocean-save-v1';
const DEFAULTS: SaveData = { quality: 'MEDIUM', vibration: true, music: 0.6, sfx: 0.8, boat: { x: 0, z: 0, heading: 0 }, coins: 0, exp: 0, catches: {}, place: 'day',
  missions: { day: { level: 0, weight: 0, got: false }, night: { level: 0, weight: 0, got: false }, swamp: { level: 0, weight: 0, got: false } },
  rods: ['bambu'], rod: 'bambu', baits: ['Cacing'],
  bossCount: { day: 0, night: 0, swamp: 0 },
};

// duyung lama yang berbagi model digabung ke jenis yang tersisa, agar koleksi tidak hilang
const MERGED: Record<string, string[]> = {
  mermaid_ocean: ['ice', 'crystal', 'moonlight', 'abyss', 'deepsea', 'celestial'],
  mermaid_sakura: ['pearl', 'coral'],
  mermaid_golden: ['fire'],
  mermaid_royal: ['ancient', 'angel', 'secret'],
  mermaid_shadow: ['emerald', 'vampire', 'rainbow'],
};

function merge(catches: SaveData['catches']): SaveData['catches'] {
  const out = { ...catches };
  for (const [to, names] of Object.entries(MERGED)) {
    for (const name of names) {
      const old = out[`mermaid_${name}`];
      if (!old) continue;
      out[to] = { count: (out[to]?.count ?? 0) + old.count, best: Math.max(out[to]?.best ?? 0, old.best) };
      delete out[`mermaid_${name}`];
    }
  }
  return out;
}

export function loadSave(): SaveData {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SaveData>;
    return {
      ...DEFAULTS, ...raw, boat: { ...DEFAULTS.boat, ...raw.boat },
      missions: { ...DEFAULTS.missions, ...raw.missions }, bossCount: { ...DEFAULTS.bossCount, ...raw.bossCount }, catches: merge(raw.catches ?? {}),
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
