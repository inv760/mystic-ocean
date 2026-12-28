// Semua suara disintesis dengan Web Audio (tanpa file). Diaktifkan setelah sentuhan pertama.
import type { FishEvent } from './FishingSystem';

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private music!: GainNode;
  private sfx!: GainNode;
  private echo!: GainNode;
  private noiseBuf!: AudioBuffer;
  private timers: number[] = [];
  private lastClick = 0;
  private bar = 0;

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

    this.bed(420, 'lowpass', 0.22, 0.13, 0.16); // ombak besar
    this.bed(1500, 'bandpass', 0.035, 0.21, 0.03); // buih
    this.bed(650, 'bandpass', 0.045, 0.07, 0.04); // angin
    this.chords();
    this.timers.push(window.setInterval(() => this.chords(), 6000));
    this.timers.push(window.setInterval(() => Math.random() < 0.3 && this.moan(), 5000));
    this.timers.push(window.setInterval(() => Math.random() < 0.35 && this.creak(), 3700));
    document.addEventListener('visibilitychange', this.visibility);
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
    const roots = [[110, 130.8, 155.6], [103.8, 130.8, 155.6], [98, 116.5, 146.8], [110, 116.5, 164.8]]; // minor dan sumbang
    const chord = roots[this.bar++ % roots.length];
    for (const f of chord) this.tone(f, 6.8, 0.05, { type: 'triangle', attack: 2.2, to: this.music });
    this.tone(chord[0] / 2, 6.5, 0.08, { attack: 1.5, to: this.music });
    [2, 0].forEach((n, i) => this.tone(chord[n] * 4, 2.2, 0.018, { delay: 1.5 + i * 2.3, attack: 0.4, to: this.echo }));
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

  splash(size: number): void {
    this.noise(0.5 + size * 0.9, 0.25 + size * 0.45, 5000, 300);
    this.noise(1.2 + size, 0.12 * size, 9000, 2500, { type: 'highpass', delay: 0.15, attack: 0.1 });
    this.tone(140, 0.35, 0.3 * size, { slide: 45 });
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

  event(e: FishEvent, legendary: boolean, monster: boolean): void {
    if (e === 'cast') this.noise(0.6, 0.18, 500, 3500, { type: 'bandpass', attack: 0.2 });
    else if (e === 'splash') { this.splash(0.3); this.tone(420, 0.15, 0.25, { slide: 160 }); }
    else if (e === 'nibble') this.tone(520, 0.12, 0.2, { slide: 240 });
    else if (e === 'bite') { this.splash(0.4); this.tone(988, 0.35, 0.22); this.tone(1319, 0.5, 0.2, { delay: 0.12 }); }
    else if (e === 'hooked' || e === 'surge') this.splash(0.45);
    else if (e === 'attack') {
      this.tone(95, 1.1, 0.4, { type: 'sawtooth', slide: 42, attack: 0.15 });
      this.noise(1.1, 0.35, 420, 90, { attack: 0.2 });
    } else if (e === 'strain') this.tone(180 + Math.random() * 60, 0.12, 0.09, { type: 'sawtooth', slide: 330 });
    else if (e === 'caught') {
      this.splash(1);
      this.fanfare(legendary);
      if (monster) this.event('attack', false, false);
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
  }
}
