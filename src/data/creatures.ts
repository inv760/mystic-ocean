export type Category = 'fish' | 'big' | 'monster' | 'mermaid';
export type Rarity = 'Umum' | 'Langka' | 'Epik' | 'Legendaris' | 'Mitos';
export type Bait = 'Cacing' | 'Udang' | 'Mutiara';

export interface Creature {
  id: string;
  name: string;
  category: Category;
  rarity: Rarity;
  color: string;
  habitat: string;
  length: [number, number]; // meter
  weight: [number, number]; // kg
  model?: string; // nama GLB di public/models
}

const c = (
  category: Category, id: string, name: string, rarity: Rarity, color: string, habitat: string,
  length: [number, number], weight: [number, number],
): Creature => ({
  category, id, name, rarity, color, habitat, length, weight,
});

const BIRU = ['ocean', 'ice', 'crystal', 'moonlight', 'abyss', 'deepsea', 'celestial'];
const PINK = ['sakura', 'pearl', 'coral'];
const EMAS = ['golden', 'fire'];
const RATU = ['royal', 'ancient', 'angel', 'secret'];
const m = (id: string, name: string, rarity: Rarity, color: string, habitat: string): Creature => ({
  ...c('mermaid', `mermaid_${id}`, `Duyung ${name}`, rarity, color, habitat, [1.7, 3.0], [50, 95]),
  model: PINK.includes(id) ? 'mermaid_pink' : EMAS.includes(id) ? 'mermaid_emas' : RATU.includes(id) ? 'mermaid_ratu' : BIRU.includes(id) ? 'mermaid_biru' : 'mermaid_ungu',
});

export const CREATURES: Creature[] = [
  { ...c('fish', 'ikan_terbang', 'Ikan Terbang Safir', 'Umum', '#3f8fd0', 'Tropical Ocean', [0.7, 1.2], [1, 7]), model: 'ikan_terbang' },
  { ...c('fish', 'koi_naga', 'Koi Naga Emas', 'Langka', '#f08a2c', 'Tropical Ocean', [0.8, 1.3], [4, 18]), model: 'koi_naga' },
  { ...c('fish', 'ikan_kaki', 'Ikan Kaki Enam', 'Langka', '#6f95c8', 'Crystal Coral Reef', [0.5, 0.9], [2, 9]), model: 'ikan_kaki' },
  { ...c('fish', 'udang_naga', 'Udang Naga', 'Epik', '#f2652a', 'Volcanic Ocean', [0.6, 1.2], [2, 11]), model: 'udang_naga' },
  { ...c('monster', 'belut_abyss', 'Belut Tengkorak', 'Epik', '#2c3a2e', 'Deep Abyss', [3, 5], [90, 200]), model: 'ular_tengkorak' },
  { ...c('monster', 'leviathan_muda', 'Kraken Muda', 'Legendaris', '#3b1f45', 'Ghost Ship', [4, 7], [500, 1200]), model: 'kraken' },
  { ...c('monster', 'siren_abyss', 'Siren Abyss', 'Legendaris', '#2f3d55', 'Deep Abyss', [2.2, 3.4], [80, 160]), model: 'siren_abyss' },
  { ...c('fish', 'mas_lentera', 'Mas Lentera', 'Umum', '#ffd25e', 'Tropical Ocean', [0.3, 0.6], [0.4, 2]), model: 'mas_lentera' },
  { ...c('fish', 'buntal_emas', 'Buntal Duri Emas', 'Umum', '#e6b23a', 'Crystal Coral Reef', [0.3, 0.7], [1, 5]), model: 'buntal_emas' },
  { ...c('fish', 'arwah_tulang', 'Arwah Ikan Tulang', 'Umum', '#c9d6c8', 'Ghost Ship', [0.5, 1.1], [0.5, 4]), model: 'arwah_tulang' },
  { ...c('fish', 'siput_kosmik', 'Siput Kosmik', 'Langka', '#8a6fe0', 'Crystal Coral Reef', [0.5, 1.0], [3, 14]), model: 'siput_kosmik' },
  { ...c('fish', 'peri_ubur', 'Peri Ubur-ubur', 'Epik', '#8fd8ff', 'Mermaid Sanctuary', [0.5, 1.0], [1, 6]), model: 'peri_ubur' },
  { ...c('big', 'penyu_kembar', 'Penyu Kembar Rasi', 'Langka', '#3fa58a', 'Tropical Ocean', [1.3, 2.3], [90, 260]), model: 'penyu_kembar' },
  { ...c('big', 'sisik_gading', 'Sisik Pedang Gading', 'Langka', '#e6dcc0', 'Frozen Ocean', [1.6, 2.8], [70, 220]), model: 'sisik_gading' },
  { ...c('big', 'naga_merak', 'Naga Merak Aqualume', 'Legendaris', '#2fc9d6', 'Atlantis Kingdom', [1.8, 3.0], [120, 340]), model: 'naga_merak' },
  { ...c('monster', 'rahang_neon', 'Rahang Neon Palung', 'Epik', '#39e6c0', 'Deep Abyss', [1.4, 2.6], [60, 190]), model: 'rahang_neon' },
  { ...c('monster', 'leviathan_merah', 'Leviathan Sisik Merah', 'Legendaris', '#c22a2a', 'Volcanic Ocean', [3, 5], [600, 1500]), model: 'leviathan_merah' },
  { ...c('monster', 'leviathan_zamrud', 'Leviathan Zamrud', 'Legendaris', '#1f9a62', 'Deep Abyss', [3.5, 6], [700, 1800]), model: 'leviathan_zamrud' },
  { ...c('monster', 'orca_palung', 'Orca Pemangsa Palung', 'Mitos', '#1c2338', 'Deep Abyss', [4, 6.5], [900, 2600]), model: 'orca_palung' },
  m('ocean', 'Samudra', 'Langka', '#1d9fb0', 'Mermaid Sanctuary'),
  m('coral', 'Karang', 'Langka', '#e0705f', 'Crystal Coral Reef'),
  m('emerald', 'Zamrud', 'Langka', '#1f9a5e', 'Tropical Ocean'),
  m('pearl', 'Mutiara', 'Langka', '#e8e2d8', 'Mermaid Sanctuary'),
  m('sakura', 'Sakura', 'Epik', '#ef9ac0', 'Mermaid Sanctuary'),
  m('ice', 'Es Abadi', 'Epik', '#a8e4f5', 'Frozen Ocean'),
  m('fire', 'Bara', 'Epik', '#e8561f', 'Volcanic Ocean'),
  m('golden', 'Emas', 'Epik', '#e2b33a', 'Atlantis Kingdom'),
  m('crystal', 'Kristal', 'Epik', '#b9d8ff', 'Crystal Coral Reef'),
  m('moonlight', 'Cahaya Bulan', 'Epik', '#8d9be0', 'Mermaid Sanctuary'),
  m('abyss', 'Palung', 'Legendaris', '#1b2350', 'Deep Abyss'),
  m('shadow', 'Bayangan', 'Legendaris', '#2a2a33', 'Ghost Ship'),
  m('deepsea', 'Laut Dalam', 'Legendaris', '#0f4f6b', 'Deep Abyss'),
  m('vampire', 'Vampir', 'Legendaris', '#7a1426', 'Ghost Ship'),
  m('rainbow', 'Pelangi', 'Legendaris', '#c060e0', 'Tropical Ocean'),
  m('royal', 'Ratu', 'Legendaris', '#5b2fb0', 'Atlantis Kingdom'),
  m('ancient', 'Purba', 'Legendaris', '#7c6a3a', 'Atlantis Kingdom'),
  m('angel', 'Malaikat', 'Mitos', '#f5f0ff', 'Secret Mermaid Kingdom'),
  m('celestial', 'Rasi Bintang', 'Mitos', '#6fd0ff', 'Secret Mermaid Kingdom'),
  m('secret', 'yang Tak Bernama', 'Mitos', '#ffd86b', 'Secret Mermaid Kingdom'),
];

export const VALUE: Record<Rarity, number> = { Umum: 20, Langka: 80, Epik: 250, Legendaris: 900, Mitos: 3000 };

// bobot di dalam kelompoknya; dibuat landai agar tangkapan tidak itu-itu saja
const TIER: Record<Rarity, number> = { Umum: 10, Langka: 7, Epik: 4.5, Legendaris: 2.8, Mitos: 1.2 };
const LUCK: Record<Bait, number> = { Cacing: 1, Udang: 1.4, Mutiara: 2.4 };
const MERMAID_CHANCE: Record<Bait, number> = { Cacing: 0.22, Udang: 0.28, Mutiara: 0.4 };

/**
 * Pilih tangkapan. Makhluk non-duyung jauh lebih sering, yang baru saja terpancing
 * tidak diulang, dan yang belum ada di koleksi diutamakan.
 */
export function pickCreature(
  bait: Bait, rng: () => number = Math.random, recent: readonly string[] = [], known: Record<string, unknown> = {},
): Creature {
  const mermaid = rng() < MERMAID_CHANCE[bait];
  const group = CREATURES.filter((x) => (x.category === 'mermaid') === mermaid && !recent.includes(x.id));
  const last = CREATURES.find((x) => x.id === recent[recent.length - 1])?.model;
  const fresh = group.filter((x) => x.model !== last);
  const pool = fresh.length ? fresh : group;
  const odds = pool.map((x) =>
    TIER[x.rarity] * (x.rarity === 'Umum' || x.rarity === 'Langka' ? 1 : LUCK[bait]) * (known[x.id] ? 1 : 2));
  let r = rng() * odds.reduce((a, b) => a + b, 0);
  return pool.find((_, i) => (r -= odds[i]) <= 0) ?? pool[0];
}
