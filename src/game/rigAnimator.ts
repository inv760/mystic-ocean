import type * as THREE from 'three';

/** swim: berenang/meronta di air, air: melayang, deck: tergeletak, sit: duyung duduk, held: diangkat tangan. */
export type Pose = 'swim' | 'air' | 'deck' | 'sit' | 'held';

type Arm = [number, number, number, number]; // lengan x, lengan buka, siku x, siku z
interface Gesture { p: Arm; n: Arm; head: [number, number, number] } // head: x, y, z

// gerak-gerik duyung yang kebingungan di dek, dimainkan bergantian
const GESTURES: Gesture[] = [
  { p: [-0.2, 0.15, -0.4, 0], n: [-0.2, 0.2, -0.3, 0], head: [0.05, 0.55, 0.1] }, // menoleh ke kiri
  { p: [-0.55, 0.6, -1.1, 0.15], n: [-0.55, 0.6, -1.1, 0.15], head: [-0.08, -0.1, -0.22] }, // "di mana ini?"
  { p: [-0.15, 0.25, -0.3, 0], n: [-0.9, 0.12, -1.9, -0.45], head: [0.1, -0.55, 0.22] }, // tangan ke pipi
  { p: [-0.8, 0.25, -0.5, -0.1], n: [-0.65, 0.35, -0.8, 0], head: [0.4, 0.1, 0] }, // melihat ekornya
  { p: [-0.5, 0.02, -1.6, -0.65], n: [-0.25, 0.45, -0.6, 0], head: [-0.1, 0.45, -0.15] }, // tangan ke dada
];
const HOLD = 1.7; // detik per gerak

const smooth = (k: number) => k * k * (3 - 2 * k);
const mix = <T extends number[]>(a: T, b: T, k: number) => a.map((v, i) => v + (b[i] - v) * k) as T;

/** Menggerakkan tulang secara prosedural. strength: 1 = meronta, kecil = lemas. */
export function rigAnimator(root: THREE.Object3D, mermaid: boolean) {
  const bone = (name: string) => root.getObjectByName(name);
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
  const arms = (side: 'P' | 'N', [x, out, fx, fz]: Arm) => {
    const sign = side === 'P' ? 1 : -1;
    set(`arm${side}`, x, 0, sign * out);
    set(`fore${side}`, fx, 0, -sign * fz, 1.4); // siku menyusul bahu
  };

  return (t: number, strength: number, pose: Pose): void => {
    const now = performance.now() / 1000;
    elapsed = Math.min(now - last, 0.1);
    k = last === 0 ? 1 : 0; // panggilan pertama langsung ke pose
    last = now;

    if (!mermaid) {
      const w = pose === 'air' ? 10 : pose === 'swim' ? 8 : 6;
      // di dek/tangan: meronta dalam kedutan, bukan gelombang terus-menerus
      const burst = pose === 'deck' || pose === 'held' ? 0.35 + Math.pow(Math.max(0, Math.sin(t * 2.1)), 3) * 1.3 : 1;
      [0.06, 0.15, 0.25, 0.38].forEach((a, i) => set(`spine${i + 1}`, 0, Math.sin(t * w - i * 0.9) * a * strength * burst, 0, 0.3));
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

    if (pose === 'sit') {
      const step = t / HOLD;
      const i = Math.floor(step) % GESTURES.length;
      const from = GESTURES[(i + GESTURES.length - 1) % GESTURES.length], to = GESTURES[i];
      const e = smooth(Math.min(1, (step % 1) / 0.45)); // bergerak, lalu diam sejenak
      const breath = Math.sin(t * 2.4);
      const head = mix(from.head, to.head, e);
      const shake = Math.sin(t * 7) * 0.035; // gemetar kecil
      // pinggul ditekuk agar ekor rebah di dek, lalu dikibaskan dan sesekali ditepukkan
      const bend = [-0.8, -0.6, -0.1, 0.05];
      const sway = [0.05, 0.18, 0.36, 0.6];
      const slap = Math.pow(Math.max(0, Math.sin(t * 2.3)), 3);
      bend.forEach((b, n) => set(`tail${n + 1}`, b - (n > 1 ? slap * 0.42 * (n - 1) : 0), 0, Math.sin(t * 3.6 - n * 0.9) * sway[n]));
      set('spine', 0.03 + breath * 0.03, head[1] * 0.12);
      set('chest', breath * 0.05 - head[0] * 0.1, head[1] * 0.25, -head[2] * 0.3, 1.5);
      set('neck', head[0] * 0.4, head[1] * 0.4, head[2] * 0.4);
      set('head', head[0] * 0.6 + shake, head[1] * 0.6, head[2] * 0.7);
      hair(0.05, 0.1);
      const wob: Arm = [Math.sin(t * 3.1) * 0.06, Math.sin(t * 2.2) * 0.04, Math.sin(t * 4.3) * 0.1, 0];
      arms('P', mix(from.p, to.p, e).map((v, n) => v + wob[n]) as Arm);
      arms('N', mix(from.n, to.n, e).map((v, n) => v - wob[n]) as Arm);
      return;
    }

    // ekor: gelombang merambat dari pinggul ke sirip, makin ke ujung makin lebar
    const w = pose === 'air' ? 5.5 : pose === 'swim' ? 4.6 : 2.6;
    [0.2, 0.3, 0.42, 0.55].forEach((a, i) => set(`tail${i + 1}`, Math.sin(t * w - i * 0.9) * a * strength));
    set('spine', Math.sin(t * w + 1) * 0.12 * strength, Math.sin(t * w * 0.5) * 0.08);
    set('chest', Math.sin(t * w + 1.9) * 0.09 * strength, Math.sin(t * 0.9) * 0.14);
    set('neck', -Math.sin(t * w + 1.9) * 0.08, Math.sin(t * 0.7) * 0.18);
    set('head', Math.sin(t * 1.6) * 0.1, Math.sin(t * 0.7 - 0.6) * 0.22, Math.sin(t * 0.8) * 0.12);
    hair(pose === 'swim' ? 0.2 : 0.08, 0.14);

    for (const [side, phase] of [['P', 0], ['N', Math.PI]] as const) {
      const s = Math.sin(t * 2.6 + phase), lagged = Math.sin(t * 2.6 + phase - 1.1);
      if (pose === 'swim') arms(side, [-0.7 - s * 0.75, 0.3 + lagged * 0.22, -0.55 - lagged * 0.5, 0]); // mengayuh bergantian
      else if (pose === 'air') arms(side, [-0.45 - s * 0.35, 0.75 + lagged * 0.25, -0.5 - lagged * 0.4, 0]); // membentang
      else arms(side, [-0.2 - s * 0.18, 0.12, -0.5 - lagged * 0.3, 0.05]);
    }
  };
}
