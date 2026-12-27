import type * as THREE from 'three';

/** Menggerakkan tulang secara prosedural. strength: 1 = meronta, kecil = lemas di dek. */
export function rigAnimator(root: THREE.Object3D, mermaid: boolean) {
  const bone = (name: string) => root.getObjectByName(name);
  const set = (name: string, x: number, y = 0, z = 0) => bone(name)?.rotation.set(x, y, z);

  return (t: number, strength: number, airborne: boolean): void => {
    if (!mermaid) {
      const w = airborne ? 10 : 6;
      [0.05, 0.12, 0.2, 0.3].forEach((a, i) => set(`spine${i + 1}`, 0, Math.sin(t * w - i * 0.9) * a * strength));
      const flap = Math.sin(t * (airborne ? 11 : 3)) * (airborne ? 0.55 : 0.12);
      set('wingP', 0, 0, flap);
      set('wingN', 0, 0, -flap);
      const paddle = Math.sin(t * 7) * 0.3 * strength;
      set('finP', 0, paddle, paddle * 0.5);
      set('finN', 0, -paddle, -paddle * 0.5);
      return;
    }
    // ekor: gelombang merambat dari pinggul ke sirip, makin ke ujung makin lebar
    const w = airborne ? 5 : 2.6;
    [0.1, 0.16, 0.24, 0.32].forEach((a, i) => set(`tail${i + 1}`, Math.sin(t * w - i * 0.85) * a * strength));
    set('spine', Math.sin(t * w + 0.9) * 0.05 * strength);
    set('chest', Math.sin(t * 1.4) * 0.04, Math.sin(t * 0.9) * 0.07);
    set('neck', Math.sin(t * 1.1) * 0.05, Math.sin(t * 0.7) * 0.14);
    set('head', Math.sin(t * 1.6) * 0.04, Math.sin(t * 0.7 - 0.6) * 0.14, Math.sin(t * 0.8) * 0.06);
    set('hair1', 0.05 + Math.sin(t * 2.1) * 0.07, 0, Math.sin(t * 1.3) * 0.06);
    set('hair2', 0.08 + Math.sin(t * 2.1 - 1) * 0.14, 0, Math.sin(t * 1.3 - 0.8) * 0.12);
    // tangan kanan dan kiri bergerak bergantian; x negatif = ayun ke depan
    // bukaan samping dibuat kecil: tangan pada model menempel dengan sirip pinggul
    const lift = airborne ? 0.12 : 0.05;
    for (const [side, sign, phase] of [['P', 1, 0], ['N', -1, Math.PI]] as const) {
      const swing = Math.sin(t * 2.2 + phase);
      set(`arm${side}`, -0.16 - swing * 0.13 * (airborne ? 1.4 : 1), 0, sign * (lift + Math.sin(t * 1.7 + phase) * 0.05));
      set(`fore${side}`, -0.4 - Math.sin(t * 2.2 + phase - 0.9) * 0.3, 0, sign * Math.sin(t * 2.6 + phase) * 0.12);
    }
  };
}
