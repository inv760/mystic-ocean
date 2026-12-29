// Suara: sebagian disintesis Web Audio, sebagian berkas di public/audio. Aktif setelah sentuhan pertama.
import type { FishEvent } from './FishingSystem';
import type { Place } from '../data/creatures';

const FILES = ['melawan', 'strike',
  ...Array.from({ length: 8 }, (_, i) => `kepak${i + 1}`), ...Array.from({ length: 6 }, (_, i) => `monster${i + 1}`),
  'kibas1', 'kibas2', 'kibas3', 'kibas4', 'kibas5', 'kibas6'];

/** surface: biasa, fight: melawan (musik berputar), tank: aquarium. */
export type AudioMode = 'surface' | 'fight' | 'tank';

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private music!: GainNode;
  private sfx!: GainNode;
  private echo!: GainNode;
  private noiseBuf!: AudioBuffer;
  private timers: number[] = [];
  private lastClick = 0;
  private lastRoar = -9;
  private lastPick = new Map<string, number>();
  private bar = 0;
  private ambientMusic!: GainNode;
  private samples = new Map<string, AudioBuffer>();
  private loops = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
  private mode: AudioMode = 'surface';
  private place: Place = 'day';

  constructor(private musicVol: number, private sfxVol: number) {}

  start(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = (this.ctx = new AudioContext());
    const out = ctx.createDynamicsCompressor();
    out.connect(ctx.destination);
    this.music = ctx.createGain();
    this.sfx = ctx.createGain();
    this.music.connect(out);
    this.sfx.connect(out);
    this.setVolume(this.musicVol, this.sfxVol);

    // gema sederhana untuk musik
    this.echo = ctx.createGain();
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.42;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.38;
    this.echo.connect(delay).connect(feedback).connect(delay);
    delay.connect(this.music);

    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    this.bed(380, 'bandpass', 0.035, 0.07, 0.025); // angin tipis (tanpa bunyi air)
    this.ambientMusic = ctx.createGain();
    this.ambientMusic.connect(this.music);
    void this.load();
    this.chords();
    this.timers.push(window.setInterval(() => this.chords(), 6000));
    this.timers.push(window.setInterval(() => this.place !== 'day' && Math.random() < 0.3 && this.moan(), 5000));
    this.timers.push(window.setInterval(() => this.place !== 'day' && Math.random() < 0.35 && this.creak(), 3700));
    this.timers.push(window.setInterval(() => this.place === 'day' && Math.random() < 0.35 && this.gull(), 4000));
    this.timers.push(window.setInterval(() => this.place === 'swamp' && this.critters(), 1700));
    document.addEventListener('visibilitychange', this.visibility);
  }

  private async load(): Promise<void> {
    await Promise.all(FILES.map(async (name) => {
      try {
        const data = await (await fetch(`./audio/${name}.mp3`)).arrayBuffer();
        const buffer = await this.ctx?.decodeAudioData(data);
        if (buffer) this.samples.set(name, buffer);
      } catch {
        // berkas gagal dimuat: game tetap berjalan tanpa suara itu
      }
    }));
    this.apply(); // mode mungkin sudah berganti saat memuat
  }

  private play(name: string, level: number, rate = 1, delay = 0): void {
    const ctx = this.ctx, buffer = this.samples.get(name);
    if (!ctx || !buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate * (0.93 + Math.random() * 0.14); // tidak terdengar berulang
    const gain = ctx.createGain();
    gain.gain.value = level;
    src.connect(gain).connect(this.sfx);
    src.start(ctx.currentTime + delay);
  }

  private loop(name: string, level: number, to: AudioNode): void {
    const ctx = this.ctx!;
    let l = this.loops.get(name);
    if (level > 0 && !l) {
      const buffer = this.samples.get(name);
      if (!buffer) return;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      src.connect(gain).connect(to);
      src.start();
      this.loops.set(name, (l = { src, gain }));
    }
    if (!l) return;
    l.gain.gain.cancelScheduledValues(ctx.currentTime);
    l.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.25);
    if (level === 0) {
      l.src.stop(ctx.currentTime + 1.5);
      this.loops.delete(name);
    }
  }

  setMode(mode: AudioMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.apply();
  }

  private apply(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const m = this.mode;
    this.loop('melawan', m === 'fight' ? 0.85 : 0, this.music);
    // akor latar mengalah saat musik melawan berputar
    this.ambientMusic.gain.setTargetAtTime(m === 'fight' ? 0.05 : 1, ctx.currentTime, 0.2);
  }

  /** Ambil salah satu dari beberapa rekaman, tidak pernah sama dengan yang barusan. */
  private any(prefix: string, count: number): string {
    let n = Math.floor(Math.random() * (count - 1));
    if (n >= (this.lastPick.get(prefix) ?? count)) n++;
    this.lastPick.set(prefix, n);
    return `${prefix}${n + 1}`;
  }

  /** Ekor basah mengibas: lembut, dan tiap kali berbeda. */
  slap(weight: number, level = 1): void {
    const heavy = weight >= 100;
    this.play(this.any('kepak', 8), 0.55 * level, heavy ? 0.78 : weight >= 10 ? 0.95 : 1.12);
  }

  /** Teriakan "STRIKE!" saat ikan menyambar; raungan menyusul setelahnya. */
  strike(): void {
    const ctx = this.ctx, buffer = this.samples.get('strike');
    if (!ctx || !buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer; // nada tetap, agar katanya jelas
    src.connect(this.sfx);
    src.start();
  }

  /** Raungan makhluk besar; diberi jeda agar tidak bertumpuk. */
  private roar(weight: number, delay = 0): void {
    const now = this.ctx?.currentTime ?? 0;
    if (now - this.lastRoar < 3.5) return;
    this.lastRoar = now;
    this.play(this.any('monster', 6), 0.85, weight >= 600 ? 0.82 : 1, delay);
  }

  /** Suara ikan biasa untuk tangkapan kecil. */
  private chirp(): void {
    this.play(this.any('kibas', 6), 0.7);
  }

  /** Meronta: kibasan basah, ditambah suara makhluknya. */
  flop(weight: number, big: boolean): void {
    this.slap(weight);
    if (big) this.roar(weight);
    else this.chirp();
  }

  setVolume(music: number, sfx: number): void {
    this.musicVol = music;
    this.sfxVol = sfx;
    if (this.ctx) {
      this.music.gain.value = music * 0.7;
      this.sfx.gain.value = sfx;
    }
  }

  private visibility = () => void (document.hidden ? this.ctx?.suspend() : this.ctx?.resume());

  /** Lapisan derau terus-menerus yang volumenya naik turun seperti ombak. */
  private bed(freq: number, type: BiquadFilterType, level: number, rate: number, depth: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = level;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    const amount = ctx.createGain();
    amount.gain.value = depth;
    lfo.connect(amount).connect(gain.gain);
    src.connect(filter).connect(gain).connect(this.sfx);
    src.start();
    lfo.start();
  }

  private envelope(level: number, at: number, attack: number, length: number, to: AudioNode): GainNode {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(to);
    return g;
  }

  private tone(freq: number, length: number, level: number, opt: { type?: OscillatorType; slide?: number; delay?: number; attack?: number; to?: AudioNode } = {}): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const at = ctx.currentTime + (opt.delay ?? 0);
    const o = ctx.createOscillator();
    o.type = opt.type ?? 'sine';
    o.frequency.setValueAtTime(freq, at);
    if (opt.slide) o.frequency.exponentialRampToValueAtTime(opt.slide, at + length);
    o.connect(this.envelope(level, at, opt.attack ?? 0.01, length, opt.to ?? this.sfx));
    o.start(at);
    o.stop(at + length + 0.05);
  }

  private noise(length: number, level: number, from: number, to: number, opt: { type?: BiquadFilterType; delay?: number; attack?: number } = {}): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const at = ctx.currentTime + (opt.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = opt.type ?? 'lowpass';
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + length);
    src.connect(f).connect(this.envelope(level, at, opt.attack ?? 0.008, length, this.sfx));
    src.start(at, Math.random());
    src.stop(at + length + 0.05);
  }

  private chords(): void {
    const roots = this.place === 'day'
      ? [[220, 261.6, 329.6], [174.6, 220, 261.6], [130.8, 196, 329.6], [196, 246.9, 293.7]] // cerah
      : [[110, 130.8, 155.6], [103.8, 130.8, 155.6], [98, 116.5, 146.8], [110, 116.5, 164.8]]; // minor dan sumbang
    const chord = roots[this.bar++ % roots.length];
    for (const f of chord) this.tone(f, 6.8, 0.05, { type: 'triangle', attack: 2.2, to: this.ambientMusic });
    this.tone(chord[0] / 2, 6.5, 0.08, { attack: 1.5, to: this.ambientMusic });
    [2, 0].forEach((n, i) => this.tone(chord[n] * 4, 2.2, 0.018, { delay: 1.5 + i * 2.3, attack: 0.4, to: this.echo }));
  }

  private gull(): void {
    const base = 1300 + Math.random() * 500;
    for (let i = 0; i < 3; i++) this.tone(base, 0.22, 0.03, { type: 'sawtooth', slide: base * 0.6, delay: i * 0.3, attack: 0.05 });
  }

  /** Malam di rawa: jangkrik bersahutan dan sesekali kodok. */
  private critters(): void {
    if (this.mode !== 'surface') return;
    const f = 4100 + Math.random() * 500;
    for (let i = 0; i < 4; i++) if (Math.random() < 0.85) this.tone(f, 0.04, 0.012, { delay: i * 0.07 });
    if (Math.random() < 0.3) {
      const base = 95 + Math.random() * 60;
      for (let i = 0; i < 2; i++) this.tone(base, 0.16, 0.08, { type: 'sawtooth', slide: base * 1.7, delay: 0.5 + i * 0.22, attack: 0.03 });
    }
  }

  setPlace(place: Place): void {
    this.place = place;
  }

  /** Lenguhan panjang dari kedalaman. */
  private moan(): void {
    const base = 150 + Math.random() * 90;
    this.tone(base, 3.6, 0.09, { slide: base * 0.55, attack: 1.3, to: this.echo });
    this.tone(base * 1.02, 3.6, 0.05, { slide: base * 0.5, attack: 1.6, to: this.echo });
  }

  /** Derit kayu dan besi kapal. */
  private creak(): void {
    const base = 70 + Math.random() * 50;
    for (let i = 0; i < 5; i++) this.tone(base + Math.random() * 25, 0.09, 0.035, { type: 'sawtooth', slide: base * 1.4, delay: i * 0.085 });
  }

  private fanfare(legendary: boolean): void {
    const notes = legendary ? [261.6, 329.6, 392, 523.3, 659.3, 784] : [392, 523.3, 659.3];
    notes.forEach((f, i) => {
      this.tone(f, legendary ? 2.8 : 1, 0.12, { type: 'triangle', delay: i * 0.17, to: this.echo });
      this.tone(f, legendary ? 2.8 : 1, 0.1, { delay: i * 0.17, to: this.music });
    });
    if (legendary) {
      for (const f of [65.4, 130.8, 196]) this.tone(f, 4.5, 0.14, { type: 'sawtooth', attack: 1.2, delay: 0.6, to: this.music });
    }
  }

  /** big: makhluk besar atau monster (bersuara raungan, bukan suara ikan). */
  event(e: FishEvent, legendary: boolean, big: boolean, weight = 1): void {
    if (e === 'cast') this.noise(0.6, 0.18, 500, 3500, { type: 'bandpass', attack: 0.2 });
    else if (e === 'splash') this.tone(420, 0.15, 0.2, { slide: 160 });
    else if (e === 'nibble') this.tone(520, 0.12, 0.2, { slide: 240 });
    else if (e === 'bite') { this.tone(988, 0.35, 0.22); this.tone(1319, 0.5, 0.2, { delay: 0.12 }); }
    else if (e === 'hooked') { if (big) this.roar(weight, 0.8); }
    else if (e === 'surge' || e === 'attack') this.flop(weight, big);
    else if (e === 'strain') this.tone(180 + Math.random() * 60, 0.12, 0.09, { type: 'sawtooth', slide: 330 });
    else if (e === 'caught') {
      this.fanfare(legendary);
      if (big) { this.lastRoar = -9; this.roar(weight); }
    } else if (e === 'lost') this.tone(300, 0.5, 0.18, { type: 'triangle', slide: 110 });
  }

  /** Klik gulungan reel; dipanggil tiap frame selama menggulung. */
  reel(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.currentTime - this.lastClick < 0.07) return;
    this.lastClick = ctx.currentTime;
    this.noise(0.03, 0.2, 3800, 2600, { type: 'bandpass', attack: 0.002 });
  }

  dispose(): void {
    this.timers.forEach(clearInterval);
    document.removeEventListener('visibilitychange', this.visibility);
    void this.ctx?.close();
    this.ctx = null;
    this.loops.clear();
    this.samples.clear();
  }
}
