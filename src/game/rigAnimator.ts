import type * as THREE from 'three';

/** swim: berenang/meronta di air, air: melayang, deck: ikan tergeletak, hang: tergantung di kail, lie: boss terkulai. */
export type Pose = 'swim' | 'air' | 'deck' | 'hang' | 'lie';

/** Menggerakkan tulang secara prosedural. strength: 1 = meronta, kecil = lemas. upright: badan tegak bersayap. */
export function rigAnimator(root: THREE.Object3D, upright: boolean, tailScale = 1) {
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
  const jaw = bone('jaw');
  const gape = jaw?.userData as { open: number; close: number } | undefined;
  // open: 0 = terkatup, 1 = menganga (sudut negatif = rahang turun)
  const mouth = (open: number) => {
    if (gape) set('jaw', gape.close * (1 - open) - gape.open * open, 0, 0, 0.35);
  };
  return (t: number, strength: number, pose: Pose): void => {
    const now = performance.now() / 1000;
    elapsed = Math.min(now - last, 0.1);
    k = last === 0 ? 1 : 0; // panggilan pertama langsung ke pose
    last = now;

    if (upright) {
      // ekor tegak meliuk dari pangkal ke ujung, sayap mengepak cepat
      const fast = pose === 'swim' ? 1 : 1.6;
      [0.1, 0.16, 0.22, 0.3].forEach((a, i) => set(`tail${i + 1}`,
        Math.sin(t * 3.4 * fast - i * 0.8) * a * strength, 0, Math.sin(t * 1.9 * fast - i * 0.7) * a * 0.7 * strength, 0.4));
      const flap = Math.sin(t * 11 * fast) * 0.45;
      set('wingP', 0, flap, flap * 0.25, 0.25);
      set('wingN', 0, -flap, -flap * 0.25, 0.25);
      return;
    }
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
  };
}
