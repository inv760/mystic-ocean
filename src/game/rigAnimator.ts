import type * as THREE from 'three';

/** swim: berenang/meronta di air, air: melayang, deck: tergeletak, sit: duyung duduk, held: diangkat tangan. */
export type Pose = 'swim' | 'air' | 'deck' | 'sit' | 'held';

/** Menggerakkan tulang secara prosedural. strength: 1 = meronta, kecil = lemas. */
export function rigAnimator(root: THREE.Object3D, mermaid: boolean) {
  const bone = (name: string) => root.getObjectByName(name);
  const set = (name: string, x: number, y = 0, z = 0) => bone(name)?.rotation.set(x, y, z);
  const sides = [['P', 1, 0], ['N', -1, Math.PI]] as const;

  return (t: number, strength: number, pose: Pose): void => {
    if (!mermaid) {
      const w = pose === 'air' ? 10 : pose === 'swim' ? 8 : 6;
      // di dek/tangan: meronta dalam kedutan, bukan gelombang terus-menerus
      const burst = pose === 'deck' || pose === 'held' ? 0.35 + Math.pow(Math.max(0, Math.sin(t * 2.1)), 3) * 1.3 : 1;
      [0.05, 0.12, 0.2, 0.3].forEach((a, i) => set(`spine${i + 1}`, 0, Math.sin(t * w - i * 0.9) * a * strength * burst));
      const flap = Math.sin(t * (pose === 'air' ? 11 : 3)) * (pose === 'air' ? 0.55 : 0.12);
      set('wingP', 0, 0, flap);
      set('wingN', 0, 0, -flap);
      const paddle = Math.sin(t * 7) * 0.3 * strength;
      set('finP', 0, paddle, paddle * 0.5);
      set('finN', 0, -paddle, -paddle * 0.5);
      return;
    }
    set('hair1', 0.05 + Math.sin(t * 2.1) * 0.07, 0, Math.sin(t * 1.3) * 0.06);
    set('hair2', 0.08 + Math.sin(t * 2.1 - 1) * 0.14, 0, Math.sin(t * 1.3 - 0.8) * 0.12);

    if (pose === 'sit') {
      // pinggul ditekuk ke depan agar ekor rebah di dek, lalu dikibaskan ke kiri-kanan
      const bend = [-0.8, -0.6, -0.1, 0.05];
      const sway = [0.02, 0.1, 0.22, 0.38];
      const slap = Math.pow(Math.max(0, Math.sin(t * 1.7)), 4); // sesekali menepuk
      bend.forEach((b, i) => set(`tail${i + 1}`, b - (i > 1 ? slap * 0.3 * (i - 1) : 0), 0, Math.sin(t * 3.4 - i * 0.8) * sway[i]));
      // bingung: menoleh kiri-kanan, tangan bergerak gelisah
      const look = Math.sin(t * 1.5) + Math.sin(t * 3.7) * 0.25;
      set('spine', 0.02);
      set('chest', Math.sin(t * 2) * 0.03, look * 0.14);
      set('neck', 0.04, look * 0.22);
      set('head', 0.06 + Math.sin(t * 2.3) * 0.08, look * 0.3, Math.sin(t * 1.1) * 0.14);
      for (const [side, sign, phase] of sides) {
        const s = Math.sin(t * 2.4 + phase);
        set(`arm${side}`, -0.3 - s * 0.22, 0, sign * 0.07);
        set(`fore${side}`, -0.85 - Math.sin(t * 3.1 + phase) * 0.45, 0, -sign * (0.12 + s * 0.12));
      }
      return;
    }

    // ekor: gelombang merambat dari pinggul ke sirip, makin ke ujung makin lebar
    const w = pose === 'air' ? 5 : pose === 'swim' ? 4.2 : 2.6;
    [0.1, 0.16, 0.24, 0.32].forEach((a, i) => set(`tail${i + 1}`, Math.sin(t * w - i * 0.85) * a * strength));
    set('spine', Math.sin(t * w + 0.9) * 0.05 * strength);
    set('chest', Math.sin(t * 1.4) * 0.04, Math.sin(t * 0.9) * 0.07);
    set('neck', Math.sin(t * 1.1) * 0.05, Math.sin(t * 0.7) * 0.14);
    set('head', Math.sin(t * 1.6) * 0.04, Math.sin(t * 0.7 - 0.6) * 0.14, Math.sin(t * 0.8) * 0.06);
    // tangan kanan dan kiri bergerak bergantian; x negatif = ayun ke depan
    // bukaan samping dibuat kecil: tangan pada model menempel dengan sirip pinggul
    const lift = pose === 'air' ? 0.12 : 0.05;
    for (const [side, sign, phase] of sides) {
      const swing = Math.sin(t * 2.2 + phase);
      set(`arm${side}`, -0.16 - swing * (pose === 'deck' ? 0.13 : 0.2), 0, sign * (lift + Math.sin(t * 1.7 + phase) * 0.05));
      set(`fore${side}`, -0.4 - Math.sin(t * 2.2 + phase - 0.9) * 0.3, 0, sign * Math.sin(t * 2.6 + phase) * 0.12);
    }
  };
}
