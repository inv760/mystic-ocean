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
}

const KEY = 'mystic-ocean-save-v1';
const DEFAULTS: SaveData = { quality: 'MEDIUM', vibration: true, music: 0.6, sfx: 0.8, boat: { x: 0, z: 0, heading: 0 }, coins: 0, exp: 0, catches: {} };

export function loadSave(): SaveData {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SaveData>;
    return { ...DEFAULTS, ...raw, boat: { ...DEFAULTS.boat, ...raw.boat } };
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
