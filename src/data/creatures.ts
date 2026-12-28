export type Category = 'fish' | 'big' | 'monster' | 'mermaid';
export type Rarity = 'Umum' | 'Langka' | 'Epik' | 'Legendaris' | 'Mitos';
export type Bait = 'Cacing' | 'Udang' | 'Mutiara';
export type Place = 'day' | 'night';
export const PLACES: Record<Place, { name: string; time: string; blurb: string }> = {
  day: { name: 'Teluk Karang', time: 'Siang', blurb: 'Laut cerah, ikan berwarna-warni dan duyung yang ramah.' },
  night: { name: 'Palung Bulan', time: 'Malam', blurb: 'Laut dalam yang gelap. Makhluknya besar dan ganas.' },
};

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
  place?: Place;
}

const c = (
  category: Category, id: string, name: string, rarity: Rarity, color: string, habitat: string,
  length: [number, number], weight: [number, number],
): Creature => ({
  category, id, name, rarity, color, habitat, length, weight,
});

const m = (id: string, name: string, rarity: Rarity, color: string, model: string): Creature => ({
  ...c('mermaid', `mermaid_${id}`, `Duyung ${name}`, rarity, color, 'Mermaid Sanctuary', [1.7, 3.0], [50, 95]),
  model,
});

// Satu jenis untuk tiap model. Makhluk baru: taruh GLB di public/models, gambar kecil di
// public/img/thumbs, tambah satu baris di sini, catatan di lore.ts, lalu daftarkan di NIGHT bila ikan malam.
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
  m('ocean', 'Samudra', 'Langka', '#1d9fb0', 'mermaid_biru'),
  m('sakura', 'Sakura', 'Epik', '#ef9ac0', 'mermaid_pink'),
  m('golden', 'Emas', 'Epik', '#e2b33a', 'mermaid_emas'),
  m('shadow', 'Bayangan', 'Legendaris', '#6a5a9a', 'mermaid_ungu'),
  m('royal', 'Ratu', 'Mitos', '#8b4fd0', 'mermaid_ratu'),
];

const NIGHT = new Set(['ikan_kaki', 'arwah_tulang', 'siput_kosmik', 'rahang_neon', 'belut_abyss', 'leviathan_muda',
  'siren_abyss', 'leviathan_merah', 'leviathan_zamrud', 'orca_palung', 'mermaid_shadow', 'mermaid_royal']);
for (const x of CREATURES) {
  x.place = NIGHT.has(x.id) ? 'night' : 'day';
  x.habitat = PLACES[x.place].name;
}

export const VALUE: Record<Rarity, number> = { Umum: 20, Langka: 80, Epik: 250, Legendaris: 900, Mitos: 3000 };

// bobot di dalam kelompoknya; dibuat landai agar tangkapan tidak itu-itu saja
const TIER: Record<Rarity, number> = { Umum: 10, Langka: 7, Epik: 4.5, Legendaris: 2.8, Mitos: 1.2 };
const LUCK: Record<Bait, number> = { Cacing: 1, Udang: 1.4, Mutiara: 2.4 };
const MERMAID_CHANCE: Record<Bait, number> = { Cacing: 0.16, Udang: 0.22, Mutiara: 0.34 };

/**
 * Pilih tangkapan di tempat ini. Yang baru saja terpancing tidak diulang, yang belum
 * ada di koleksi diutamakan, dan target misi punya peluang tambahan.
 */
export function pickCreature(
  bait: Bait, rng: () => number = Math.random, recent: readonly string[] = [], known: Record<string, unknown> = {},
  place: Place = 'day', target?: string,
): Creature {
  const local = CREATURES.filter((x) => x.place === place);
  const wanted = local.find((x) => x.id === target);
  if (wanted && recent[recent.length - 1] !== wanted.id && rng() < 0.18) return wanted;
  const mermaid = rng() < MERMAID_CHANCE[bait];
  const group = local.filter((x) => (x.category === 'mermaid') === mermaid);
  const fresh = group.filter((x) => !recent.includes(x.id));
  const pool = fresh.length ? fresh : group.filter((x) => x.id !== recent[recent.length - 1]);
  const odds = pool.map((x) =>
    TIER[x.rarity] * (x.rarity === 'Umum' || x.rarity === 'Langka' ? 1 : LUCK[bait]) * (known[x.id] ? 1 : 2));
  let r = rng() * odds.reduce((a, b) => a + b, 0);
  return pool.find((_, i) => (r -= odds[i]) <= 0) ?? pool[0];
}
