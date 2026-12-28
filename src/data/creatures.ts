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
  // sementara semua spesies memakai GLB yang ada; model khusus menyusul
  model: category === 'monster' ? 'koi_naga' : 'ikan_terbang',
});

const BIRU = ['ocean', 'ice', 'crystal', 'moonlight', 'abyss', 'deepsea', 'celestial'];
const PINK = ['sakura', 'pearl', 'coral'];
const EMAS = ['golden', 'fire'];
const RATU = ['royal', 'ancient', 'angel', 'secret'];
const m = (id: string, name: string, rarity: Rarity, color: string, habitat: string): Creature => ({
  ...c('mermaid', `mermaid_${id}`, `${name} Mermaid`, rarity, color, habitat, [1.7, 3.0], [50, 95]),
  model: PINK.includes(id) ? 'mermaid_pink' : EMAS.includes(id) ? 'mermaid_emas' : RATU.includes(id) ? 'mermaid_ratu' : BIRU.includes(id) ? 'mermaid_biru' : 'mermaid_ungu',
});

export const CREATURES: Creature[] = [
  { ...c('fish', 'ikan_terbang', 'Ikan Terbang Safir', 'Umum', '#3f8fd0', 'Tropical Ocean', [0.7, 1.2], [1, 7]), model: 'ikan_terbang' },
  { ...c('fish', 'koi_naga', 'Koi Naga Emas', 'Langka', '#f08a2c', 'Tropical Ocean', [0.8, 1.3], [4, 18]), model: 'koi_naga' },
  c('fish', 'sarden_perak', 'Sarden Perak', 'Umum', '#9fb8c8', 'Tropical Ocean', [0.3, 0.5], [0.3, 1]),
  c('fish', 'kakap_merah', 'Kakap Merah', 'Umum', '#c4513f', 'Tropical Ocean', [0.4, 0.8], [1, 6]),
  c('fish', 'ikan_lentera', 'Ikan Lentera', 'Langka', '#e0b23c', 'Deep Abyss', [0.5, 0.9], [2, 8]),
  c('big', 'tuna_biru', 'Tuna Sirip Biru', 'Langka', '#2f5f96', 'Tropical Ocean', [1.4, 2.4], [80, 250]),
  c('big', 'marlin', 'Marlin Raksasa', 'Epik', '#27457a', 'Tropical Ocean', [2.2, 3.6], [150, 450]),
  { ...c('fish', 'ikan_kaki', 'Ikan Kaki Enam', 'Langka', '#6f95c8', 'Crystal Coral Reef', [0.5, 0.9], [2, 9]), model: 'ikan_kaki' },
  { ...c('fish', 'udang_naga', 'Udang Naga', 'Epik', '#f2652a', 'Volcanic Ocean', [0.6, 1.2], [2, 11]), model: 'udang_naga' },
  { ...c('monster', 'belut_abyss', 'Belut Tengkorak', 'Epik', '#2c3a2e', 'Deep Abyss', [3, 5], [90, 200]), model: 'ular_tengkorak' },
  { ...c('monster', 'leviathan_muda', 'Kraken Muda', 'Legendaris', '#3b1f45', 'Ghost Ship', [4, 7], [500, 1200]), model: 'kraken' },
  { ...c('monster', 'siren_abyss', 'Siren Abyss', 'Legendaris', '#2f3d55', 'Deep Abyss', [2.2, 3.4], [80, 160]), model: 'siren_abyss' },
  m('ocean', 'Ocean', 'Langka', '#1d9fb0', 'Mermaid Sanctuary'),
  m('coral', 'Coral', 'Langka', '#e0705f', 'Crystal Coral Reef'),
  m('emerald', 'Emerald', 'Langka', '#1f9a5e', 'Tropical Ocean'),
  m('pearl', 'Pearl', 'Langka', '#e8e2d8', 'Mermaid Sanctuary'),
  m('sakura', 'Sakura', 'Epik', '#ef9ac0', 'Mermaid Sanctuary'),
  m('ice', 'Ice', 'Epik', '#a8e4f5', 'Frozen Ocean'),
  m('fire', 'Fire', 'Epik', '#e8561f', 'Volcanic Ocean'),
  m('golden', 'Golden', 'Epik', '#e2b33a', 'Atlantis Kingdom'),
  m('crystal', 'Crystal', 'Epik', '#b9d8ff', 'Crystal Coral Reef'),
  m('moonlight', 'Moonlight', 'Epik', '#8d9be0', 'Mermaid Sanctuary'),
  m('abyss', 'Abyss', 'Legendaris', '#1b2350', 'Deep Abyss'),
  m('shadow', 'Shadow', 'Legendaris', '#2a2a33', 'Ghost Ship'),
  m('deepsea', 'Deep Sea', 'Legendaris', '#0f4f6b', 'Deep Abyss'),
  m('vampire', 'Vampire', 'Legendaris', '#7a1426', 'Ghost Ship'),
  m('rainbow', 'Rainbow', 'Legendaris', '#c060e0', 'Tropical Ocean'),
  m('royal', 'Royal', 'Legendaris', '#5b2fb0', 'Atlantis Kingdom'),
  m('ancient', 'Ancient', 'Legendaris', '#7c6a3a', 'Atlantis Kingdom'),
  m('angel', 'Angel', 'Mitos', '#f5f0ff', 'Secret Mermaid Kingdom'),
  m('celestial', 'Celestial', 'Mitos', '#6fd0ff', 'Secret Mermaid Kingdom'),
  m('secret', 'Secret Legendary', 'Mitos', '#ffd86b', 'Secret Mermaid Kingdom'),
];

const WEIGHT: Record<Rarity, number> = { Umum: 100, Langka: 30, Epik: 9, Legendaris: 2.5, Mitos: 0.6 };
const LUCK: Record<Bait, number> = { Cacing: 1, Udang: 2, Mutiara: 5 };
export const VALUE: Record<Rarity, number> = { Umum: 20, Langka: 80, Epik: 250, Legendaris: 900, Mitos: 3000 };

/** Umpan mewah menaikkan peluang tangkapan langka dan mermaid. */
export function pickCreature(bait: Bait, rng: () => number = Math.random): Creature {
  const odds = CREATURES.map((x) =>
    WEIGHT[x.rarity] * (x.rarity === 'Umum' ? 1 : LUCK[bait]) * (x.category === 'mermaid' ? 0.45 : 1));
  let r = rng() * odds.reduce((a, b) => a + b, 0);
  return CREATURES.find((_, i) => (r -= odds[i]) <= 0) ?? CREATURES[0];
}
