import type * as THREE from 'three';

/** swim: berenang/meronta di air, air: melayang, deck: ikan tergeletak, lie: duyung telentang, hang: tergantung di kail. */
export type Pose = 'swim' | 'air' | 'deck' | 'hang' | 'lie';
// boss: 'lie' = terkulai kalah, lainnya meronta

type Arm = [number, number, number, number]; // lengan x, lengan buka, siku x, siku z
interface Gesture { p: Arm; n: Arm; head: [number, number, number] } // head: angkat, toleh, miring

// gerak-gerik duyung telentang yang kebingungan: tangan ke samping, menoleh mencari-cari
const GESTURES: Gesture[] = [
  { p: [-0.15, 0.7, -0.35, 0], n: [-0.1, 0.55, -0.3, 0], head: [0.05, 0.6, 0.1] }, // menoleh ke kiri
  { p: [-0.35, 0.85, -0.8, 0], n: [-0.35, 0.85, -0.8, 0], head: [0.3, -0.1, -0.2] }, // "di mana ini?"
  { p: [-0.1, 0.55, -0.3, 0], n: [-0.55, 0.75, -1.4, -0.2], head: [0.1, -0.65, 0.2] }, // menoleh ke kanan
  { p: [-0.5, 0.75, -1.2, 0.2], n: [-0.3, 0.6, -0.5, 0], head: [0.55, 0.15, 0] }, // mengintip ekornya
  { p: [-0.2, 0.9, -0.4, 0], n: [-0.4, 0.7, -1.0, 0], head: [-0.05, 0.4, -0.2] },
];
const HOLD = 1.9; // detik per gerak

const smooth = (k: number) => k * k * (3 - 2 * k);
const mix = <T extends number[]>(a: T, b: T, k: number) => a.map((v, i) => v + (b[i] - v) * k) as T;

/** Menggerakkan tulang secara prosedural. strength: 1 = meronta, kecil = lemas. */
export function rigAnimator(root: THREE.Object3D, mermaid: boolean, tailScale = 1) {
  const bone = (name: string) => root.getObjectByName(name);
  // model yang lengannya sudah terbuka saat diam dirapatkan dulu sebesar bukaannya
  const elbow = bone('foreP')?.position;
  const spread = elbow ? Math.max(0, Math.atan2(Math.abs(elbow.x), -elbow.y) - 0.2) : 0;
  // sudut lengan saat diam (0 = lurus ke bawah), dicatat di model duyung
  const rest = (name: string) => (bone(name)?.userData.rest as number | undefined) ?? 0;
  let phase: number | null = null; // fase gelombang renang; diakumulasi agar tidak meloncat saat tempo berubah
  let lastT = 0;
  let last = 0;
  let k = 1; // porsi menuju pose sasaran pada frame ini
  let elapsed = 0;

  // tiap tulang mengejar sasarannya dengan sedikit jeda, agar luwes dan tidak meloncat antar pose
  const set = (name: string, x: number, y = 0, z = 0, lag = 1) => {
    const r = bone(name)?.rotation;
    if (!r) return;
    const a = k >= 1 ? 1 : 1 - Math.exp(-elapsed * 12 / lag);
    r.set(r.x + (x - r.x) * a, r.y + (y - r.y) * a, r.z + (z - r.z) * a);
  };
  const jaw = bone('jaw');
  const gape = jaw?.userData as { open: number; close: number } | undefined;
  // open: 0 = terkatup, 1 = menganga (sudut negatif = rahang turun)
  const mouth = (open: number) => {
    if (gape) set('jaw', gape.close * (1 - open) - gape.open * open, 0, 0, 0.35);
  };
  const arms = (side: 'P' | 'N', [x, out, fx, fz]: Arm) => {
    const sign = side === 'P' ? 1 : -1;
    set(`arm${side}`, x, 0, sign * (out - spread));
    set(`fore${side}`, fx, 0, -sign * fz, 1.4); // siku menyusul bahu
  };

  return (t: number, strength: number, pose: Pose): void => {
    const now = performance.now() / 1000;
    elapsed = Math.min(now - last, 0.1);
    k = last === 0 ? 1 : 0; // panggilan pertama langsung ke pose
    last = now;

    if (!mermaid) {
      if (pose === 'hang') {
        // megap-megap, sesekali menganga lebar saat mengamuk
        mouth(Math.max(Math.pow(Math.max(0, Math.sin(t * 2.6)), 2), 0.5 + 0.5 * Math.sin(t * 7.5)));
        // menggelepar di ujung kail: sentakan keras bergantian dengan geliat pelan
        const jerk = 0.9 + Math.pow(Math.max(0, Math.sin(t * 2.6)), 2) * 1.3;
        [0.1, 0.2, 0.3, 0.42].forEach((a, i) => set(`spine${i + 1}`,
          Math.sin(t * 9 - i * 0.8 + 1.6) * a * 0.7 * jerk * tailScale, Math.sin(t * 11 - i * 0.9) * a * jerk * tailScale, 0, 0.3));
        const flap = Math.sin(t * 13) * 0.5 * jerk;
        set('wingP', 0, 0, flap, 0.3);
        set('wingN', 0, 0, -flap, 0.3);
        set('finP', 0, flap * 0.7, flap * 0.4, 0.3);
        set('finN', 0, -flap * 0.7, -flap * 0.4, 0.3);
        return;
      }
      mouth(0.5 + 0.5 * Math.sin(t * (pose === 'swim' ? 5.5 : 4)));
      const w = pose === 'air' ? 10 : pose === 'swim' ? 8 : 6;
      // di dek/tangan: meronta dalam kedutan, bukan gelombang terus-menerus
      const burst = pose === 'deck' ? 0.35 + Math.pow(Math.max(0, Math.sin(t * 2.1)), 3) * 1.3 : 1;
      [0.06, 0.15, 0.25, 0.38].forEach((a, i) => set(`spine${i + 1}`, 0, Math.sin(t * w - i * 0.9) * a * strength * burst * tailScale, 0, 0.3));
      const flap = Math.sin(t * (pose === 'air' ? 11 : 3)) * (pose === 'air' ? 0.65 : 0.18);
      set('wingP', 0, 0, flap, 0.3);
      set('wingN', 0, 0, -flap, 0.3);
      const paddle = Math.sin(t * 7) * 0.4 * strength;
      set('finP', 0, paddle, paddle * 0.5, 0.3);
      set('finN', 0, -paddle, -paddle * 0.5, 0.3);
      return;
    }

    const hair = (x: number, sway: number) => {
      set('hair1', x + Math.sin(t * 2.1) * 0.1, 0, Math.sin(t * 1.3) * sway, 2.5);
      set('hair2', x + Math.sin(t * 2.1 - 1) * 0.22, 0, Math.sin(t * 1.3 - 0.9) * sway * 2, 4);
    };

    if (pose === 'lie') {
      const step = t / HOLD;
      const i = Math.floor(step) % GESTURES.length;
      const from = GESTURES[(i + GESTURES.length - 1) % GESTURES.length], to = GESTURES[i];
      const e = smooth(Math.min(1, (step % 1) / 0.5)); // bergerak, lalu diam sejenak
      const breath = Math.sin(t * 2.4);
      const [lift, turn, tilt] = mix(from.head, to.head, e);
      // ekor mengibas di lantai papan, sesekali terangkat lalu menepuk
      const sway = [0.03, 0.045, 0.065, 0.085, 0.11, 0.13, 0.16, 0.2];
      const flick = Math.pow(Math.max(0, Math.sin(t * 2.1)), 3);
      sway.forEach((a, n) => set(`tail${n + 1}`, -flick * 0.055 * n * tailScale, 0, Math.sin(t * 3.3 - n * 0.45) * a * tailScale));
      set('root', 0);
      set('spine', breath * 0.025, turn * 0.08);
      set('chest', breath * 0.05 + lift * 0.12, turn * 0.15, 0, 1.5);
      set('neck', lift * 0.35, turn * 0.45, tilt * 0.4);
      set('head', lift * 0.45 + Math.sin(t * 6) * 0.025, turn * 0.55, tilt * 0.6);
      hair(0, 0.05);
      const wob: Arm = [Math.sin(t * 3.1) * 0.08, Math.sin(t * 2.2) * 0.07, Math.sin(t * 4.3) * 0.16, 0];
      arms('P', mix(from.p, to.p, e).map((v, n) => v + wob[n]) as Arm);
      arms('N', mix(from.n, to.n, e).map((v, n) => v - wob[n]) as Arm);
      return;
    }

    // berenang: satu gelombang utuh merambat dari dada sampai ujung sirip, makin ke ujung makin lebar
    const w = pose === 'air' ? 4.8 : pose === 'swim' ? 3.9 : 2.4;
    const dt = Math.min(Math.max(t - lastT, 0), 0.1);
    lastT = t;
    phase = phase === null ? t * w : phase + dt * w;
    const ph = phase;
    const power = Math.min(Math.max(strength, 0.6), 1.2);
    [0.09, 0.11, 0.135, 0.16, 0.19, 0.22, 0.26, 0.3].forEach((a, i) => set(`tail${i + 1}`,
      Math.sin(ph - i * 0.5) * a * power * tailScale,
      Math.sin(ph * 0.5 - i * 0.4) * 0.035 * tailScale, // sirip memuntir pelan
      Math.sin(ph * 0.5 - i * 0.5) * a * 0.45 * tailScale)); // liukan menyamping
    set('root', Math.sin(ph + 1.5) * 0.07 * power, 0, Math.sin(ph * 0.5 + 0.6) * 0.04);
    const spine = Math.sin(ph + 0.8) * 0.1 * power, chest = Math.sin(ph + 1.5) * 0.08 * power;
    set('spine', spine, Math.sin(ph * 0.5) * 0.05, Math.sin(ph * 0.5 + 0.9) * 0.05);
    set('chest', chest, Math.sin(ph * 0.5 + 0.7) * 0.07);
    // leher dan kepala mengimbangi badan supaya wajahnya tenang dan anggun
    set('neck', -(spine + chest) * 0.45, Math.sin(t * 0.7) * 0.08);
    set('head', -(spine + chest) * 0.4, Math.sin(t * 0.7 - 0.6) * 0.1, Math.sin(t * 0.8) * 0.07);
    hair(pose === 'swim' ? 0.16 : 0.08, 0.12);

    // tangan lurus di sisi badan, hanya ikut mengalun sangat halus
    for (const [side, offset] of [['P', 0], ['N', 0.5]] as const) {
      const sign = side === 'P' ? 1 : -1;
      const out = (pose === 'air' ? 0.16 : 0.07) + Math.sin(ph - 0.4 + offset) * 0.025;
      const swing = 0.1 + Math.sin(ph + offset) * 0.07;
      set(`arm${side}`, swing, 0, sign * (out - rest(`arm${side}`)), 1.5);
      set(`fore${side}`, Math.sin(ph - 0.8 + offset) * 0.06, 0, -sign * (rest(`fore${side}`) - rest(`arm${side}`)), 1.8);
    }
  };
}
