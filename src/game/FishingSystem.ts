// Logika memancing murni (tanpa three.js) supaya bisa diuji terpisah.
import { pickCreature, type Bait, type Place, type Category, type Creature, type Rarity } from '../data/creatures';

export type Phase = 'idle' | 'casting' | 'waiting' | 'bite' | 'fight' | 'caught';
export type FishEvent = 'cast' | 'splash' | 'nibble' | 'bite' | 'hooked' | 'surge' | 'attack' | 'strain' | 'caught' | 'lost';

export interface Catch { creature: Creature; length: number; weight: number }

const STYLE: Record<Category, { rate: number; force: number; every: number; lasts: number }> = {
  fish: { rate: 17, force: 14, every: 3.5, lasts: 0.8 },
  big: { rate: 11, force: 32, every: 4.0, lasts: 1.5 },
  monster: { rate: 10, force: 46, every: 3.4, lasts: 1.0 },
  boss: { rate: 6.2, force: 42, every: 2.7, lasts: 1.5 }, // sangat susah: alot, kuat, sering mengamuk
};
const HARD: Record<Rarity, number> = { Umum: 1, Langka: 1.05, Epik: 1.15, Legendaris: 1.25, Mitos: 1.35 };

/** Di atas berat ini (selain boss) tarikannya jauh lebih berat. */
export const HEAVY_KG = 250;
const HEAVY = { rate: 0.84, force: 1.08, every: 0.88, lasts: 1.08 };

/** peluang disambar bila perahu tidak di atas gerombolan ikan */
export const OFF_SPOT_CHANCE = 0.12;
export const CAST_TIME = 1.1;
export const BITE_WINDOW = 1.8;

/** Kemampuan pancing: kecepatan menggulung, kekuatan menahan sentakan, dan keberuntungan. */
export interface Gear { speed: number; strength: number; luck: number }
const PLAIN: Gear = { speed: 1, strength: 1, luck: 1 };

export class FishingSystem {
  private gear = PLAIN;
  phase: Phase = 'idle';
  tension = 0;
  progress = 0;
  surging = false;
  message = '';
  result: Catch | null = null;
  /** ukuran tangkapan sudah ditentukan sejak lempar, agar bisa ditampilkan saat melawan */
  hooked: Catch | null = null;
  /** waktu sejak fase terakhir dimulai */
  t = 0;
  reeling = false;
  private target: Creature | null = null;
  private wait = 0;
  private nibbles: number[] = [];
  private surgeIn = 0;
  private surgeLeft = 0;
  /** lemparan di luar gerombolan ikan: tidak akan ada yang menyambar */
  private empty = false;
  private slack = 0;
  private strainIn = 0;
  private recent: string[] = [];

  constructor(private emit: (e: FishEvent, c: Creature | null) => void, private rng: () => number = Math.random) {}

  private go(phase: Phase): void {
    this.phase = phase;
    this.t = 0;
  }

  cast(bait: Bait, known: Record<string, unknown> = {}, place: Place = 'day', target?: string, gear: Gear = PLAIN, boss?: Creature, onSpot = true): void {
    if (this.phase !== 'idle') return;
    this.gear = gear;
    this.target = boss ?? pickCreature(bait, this.rng, this.recent, known, place, target, gear.luck);
    if (!boss) this.recent = [...this.recent, this.target.id].slice(-4);
    const k = this.rng();
    const lerp = (r: [number, number]) => Math.round((r[0] + (r[1] - r[0]) * k) * 10) / 10;
    this.hooked = { creature: this.target, length: lerp(this.target.length), weight: lerp(this.target.weight) };
    this.result = null;
    this.message = '';
    this.tension = this.progress = 0;
    this.wait = 3 + this.rng() * 4;
    this.nibbles = [this.wait - 1.6, this.wait - 0.8];
    this.empty = !onSpot && this.rng() > OFF_SPOT_CHANCE;
    if (this.empty) {
      this.wait += 4;
      this.nibbles = [];
    }
    this.go('casting');
    this.emit('cast', this.target);
  }

  setReeling(on: boolean): void {
    this.reeling = on;
    if (on && this.phase === 'bite') {
      this.tension = 40;
      this.progress = 8;
      this.slack = this.surgeLeft = 0;
      this.surging = false;
      this.surgeIn = this.style().every * 0.7;
      this.go('fight');
      this.emit('hooked', this.target);
    }
  }

  cancel(reason = 'Pancing ditarik kembali.'): void {
    if (this.phase === 'idle') return;
    this.message = reason;
    this.reeling = this.surging = false;
    this.tension = this.progress = 0;
    this.go('idle');
    this.emit('lost', this.target);
  }

  /** Dipanggil setelah pemain memilih simpan/lepas. */
  finish(): void {
    this.result = null;
    this.message = '';
    this.go('idle');
  }

  update(dt: number): void {
    this.t += dt;
    if (this.phase === 'casting' && this.t >= CAST_TIME) {
      this.go('waiting');
      this.emit('splash', this.target);
    } else if (this.phase === 'waiting') {
      if (this.nibbles.length && this.t >= this.nibbles[0]) {
        this.nibbles.shift();
        this.emit('nibble', this.target);
      }
      if (this.t >= this.wait) {
        if (this.empty) return this.cancel('Sepi, tidak ada ikan di sini. Arahkan perahu ke tanda 🐟 di radar.');
        this.go('bite');
        this.emit('bite', this.target);
      }
    } else if (this.phase === 'bite' && this.t > BITE_WINDOW) {
      this.cancel('Terlambat! Umpannya dimakan.');
    } else if (this.phase === 'fight') {
      this.fight(dt);
    }
  }

  private style() {
    const s = STYLE[this.target!.category];
    if (this.target!.category === 'boss' || this.hooked!.weight <= HEAVY_KG) return s;
    return { rate: s.rate * HEAVY.rate, force: s.force * HEAVY.force, every: s.every * HEAVY.every, lasts: s.lasts * HEAVY.lasts };
  }

  private fight(dt: number): void {
    const c = this.target!;
    const s = this.style();
    const force = (s.force * HARD[c.rarity]) / this.gear.strength;

    if (this.surging) {
      this.surgeLeft -= dt;
      if (this.surgeLeft <= 0) {
        this.surging = false;
        this.surgeIn = s.every;
      }
    } else if ((this.surgeIn -= dt) <= 0) {
      this.surging = true;
      this.surgeLeft = s.lasts;
      if (c.category === 'monster' || c.category === 'boss') {
        this.progress = Math.max(0, this.progress - (c.category === 'boss' ? 4 : 6));
        this.emit('attack', c);
      } else if (c.category !== 'fish') {
        this.emit('surge', c);
      }
    }

    const pull = this.surging ? force : 0;
    this.tension += (this.reeling ? 26 + pull : -34 + pull * 0.6) * dt;
    this.tension = Math.max(0, this.tension);

    const safe = this.tension >= 20 && this.tension <= 85;
    this.progress += (this.reeling ? s.rate * this.gear.speed * (safe ? 1 : 0.4) : -s.rate * 0.2) * dt;
    this.progress = Math.max(0, this.progress);
    this.slack = this.tension < 6 ? this.slack + dt : 0;

    if (this.tension > 72 && (this.strainIn -= dt) <= 0) {
      this.strainIn = 0.45 - (this.tension - 72) * 0.01;
      this.emit('strain', c);
    }

    if (this.tension >= 100) this.cancel('Senar putus! Lepaskan REEL saat bar merah.');
    else if (this.slack > 2.5) this.cancel('Senar terlalu kendur, lolos.');
    else if (this.progress >= 100) {
      this.progress = 100;
      this.result = this.hooked;
      this.reeling = this.surging = false;
      this.go('caught');
      this.emit('caught', c);
    }
  }
}
