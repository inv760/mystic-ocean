/** Kemiringan ponsel menjadi -1..1 untuk efek paralaks. Tanpa sensor: ayunan halus otomatis. */
export class GyroSystem {
  x = 0;
  y = 0;
  private raw: [number, number] | null = null;
  private base: [number, number] = [0, 0];

  constructor() {
    window.addEventListener('deviceorientation', this.read);
  }

  private read = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    const angle = screen.orientation?.angle ?? 0;
    const next: [number, number] =
      angle === 90 ? [e.beta, -e.gamma] : angle === 270 ? [-e.beta, e.gamma] : [e.gamma, e.beta];
    // lompatan besar (sensor berbalik / ponsel diputar): kalibrasi ulang
    if (!this.raw || Math.hypot(next[0] - this.raw[0], next[1] - this.raw[1]) > 45) this.base = [...next];
    this.raw = next;
  };

  update(dt: number, time: number): void {
    let tx = Math.sin(time * 0.23) * 0.16, ty = Math.sin(time * 0.31) * 0.1;
    if (this.raw) {
      // titik netral mengikuti pelan posisi pegang pemain
      const k = 1 - Math.exp(-dt * 0.25);
      this.base[0] += (this.raw[0] - this.base[0]) * k;
      this.base[1] += (this.raw[1] - this.base[1]) * k;
      const limit = (v: number) => Math.max(-1, Math.min(1, v / 18));
      tx += limit(this.raw[0] - this.base[0]);
      ty += limit(this.raw[1] - this.base[1]);
    }
    const s = 1 - Math.exp(-dt * 6);
    this.x += (tx - this.x) * s;
    this.y += (ty - this.y) * s;
  }

  dispose(): void {
    window.removeEventListener('deviceorientation', this.read);
  }
}
