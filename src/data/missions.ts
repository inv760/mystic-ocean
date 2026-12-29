// Misi per tempat: tangkap satu jenis tertentu DAN capai total berat.
import { CREATURES, type Place } from './creatures';

export interface MissionProgress { level: number; weight: number; got: boolean }

const TARGETS: Record<Place, string[]> = {
  day: ['mas_lentera', 'buntal_emas', 'koi_naga', 'ikan_terbang', 'peri_ubur', 'penyu_kembar',
    'udang_naga', 'mermaid_ocean', 'sisik_gading', 'mermaid_sakura', 'naga_merak', 'mermaid_golden'],
  night: ['arwah_tulang', 'ikan_kaki', 'siput_kosmik', 'rahang_neon', 'belut_abyss', 'siren_abyss',
    'mermaid_shadow', 'leviathan_muda', 'leviathan_merah', 'leviathan_zamrud', 'orca_palung', 'mermaid_royal'],
  swamp: ['mas_mata_empat', 'rongga_lumut', 'mata_merah', 'seribu_mata', 'sayap_prisma', 'pari_permata', 'biawak_naga',
    'rahang_karang', 'siren_lumut', 'lipan_laut', 'naga_tanduk', 'naga_neon', 'mulut_duri'],
};
const GOALS: Record<Place, number[]> = { // kg
  day: [15, 40, 100, 180, 280, 400, 550, 750, 950, 1200, 1500, 1800],
  night: [50, 150, 400, 700, 1100, 1600, 2200, 3000, 4000, 5000, 6500, 8000],
  swamp: [10, 30, 60, 100, 160, 260, 450, 700, 900, 1200, 1600, 2200, 3000],
};

export function mission(place: Place, level: number) {
  const n = TARGETS[place].length;
  const i = level % n;
  return {
    target: CREATURES.find((c) => c.id === TARGETS[place][i])!,
    goal: Math.round(GOALS[place][i] * (1 + Math.floor(level / n) * 0.5)),
    reward: 150 + level * 100,
  };
}

/** Catat satu tangkapan. done: misi selesai dan berganti ke berikutnya. */
export function advance(place: Place, p: MissionProgress, id: string, weight: number) {
  const m = mission(place, p.level);
  const next = { level: p.level, weight: Math.round((p.weight + weight) * 10) / 10, got: p.got || id === m.target.id };
  if (!next.got || next.weight < m.goal) return { progress: next, done: null };
  return { progress: { level: p.level + 1, weight: 0, got: false }, done: m };
}
