// Toko pancing dan umpan. Sekali beli, dipakai selamanya.
import type { Gear } from '../game/FishingSystem';
import type { Bait } from './creatures';

export interface Rod extends Gear {
  id: string;
  name: string;
  price: number;
  /** warna batang dan gelang pancing di dalam game */
  color: string;
  trim: string;
  glow: number;
}

const r = (id: string, name: string, price: number, speed: number, strength: number, luck: number, color: string, trim: string, glow = 0): Rod =>
  ({ id, name, price, speed, strength, luck, color, trim, glow });

export const RODS: Rod[] = [
  r('bambu', 'Pancing Bambu', 0, 1, 1, 1, '#c8892c', '#4a2c12'),
  r('karbon', 'Pancing Karbon', 800, 1.1, 1.15, 1, '#14161c', '#1f6fe0'),
  r('naga', 'Pancing Naga', 3000, 1.2, 1.3, 1.15, '#a81818', '#f0b429', 0.12),
  r('raja', 'Pancing Raja', 8000, 1.3, 1.45, 1.3, '#d9a520', '#b0121c', 0.12),
  r('galaksi', 'Pancing Galaksi', 18000, 1.45, 1.6, 1.55, '#3a22a8', '#cfd8ff', 0.45),
  r('duyung', 'Pancing Duyung', 35000, 1.6, 1.8, 1.8, '#16a8b8', '#f4cf7a', 0.35),
];

export const rodById = (id: string): Rod => RODS.find((x) => x.id === id) ?? RODS[0];

export const BAITS: { id: Bait; price: number; note: string }[] = [
  { id: 'Cacing', price: 0, note: 'Umpan dasar untuk ikan apa saja.' },
  { id: 'Udang', price: 300, note: 'Ikan langka lebih sering mendekat.' },
  { id: 'Daging', price: 1500, note: 'Memancing yang besar dan buas. Duyung tidak suka.' },
  { id: 'Mutiara', price: 4000, note: 'Peluang duyung dan makhluk legenda paling tinggi.' },
];

export const baitImage = (id: Bait) => `./img/shop/bait_${id.toLowerCase()}.webp`;
