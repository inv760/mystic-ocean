// Derek haluan: untuk tangkapan yang terlalu berat diangkat tangan.
import * as THREE from 'three';
import { DECK_Y, disposeGroup } from './boatModel';

/** Kaki tiang derek (koordinat kapal). */
export const CRANE_BASE = new THREE.Vector3(-0.55, DECK_Y - 0.1, -5.3);
const UP = new THREE.Vector3(0, 1, 0);

export function createCrane() {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: '#c79426', roughness: 0.55, metalness: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: '#23272d', roughness: 0.5, metalness: 0.75 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c3ccd6', roughness: 0.3, metalness: 0.85 });
  const unit = new THREE.CylinderGeometry(1, 1, 1, 8);

  /** Batang dari a ke b. */
  const rod = (mat: THREE.Material, radius: number) => {
    const m = new THREE.Mesh(unit, mat);
    m.castShadow = true;
    group.add(m);
    return (a: THREE.Vector3, b: THREE.Vector3, r = radius) => {
      const d = b.clone().sub(a);
      m.scale.set(r, d.length(), r);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(UP, d.normalize());
    };
  };
  const mast = [rod(paint, 0.09), rod(paint, 0.09)];
  const chords = [rod(paint, 0.05), rod(paint, 0.05)];
  const braces = Array.from({ length: 14 }, () => rod(paint, 0.024));
  const stay = rod(dark, 0.02);
  const cable = rod(steel, 0.018);
  const drum = rod(dark, 0.2);
  const axle = rod(steel, 0.05);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 10, 24), dark);
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.14), paint);
  const shank = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 10, 24, Math.PI * 1.55), steel);
  group.add(wheel, block, shank);
  group.visible = false;
  const v = (p: THREE.Vector3, x: number, y: number, z: number) => p.clone().add(new THREE.Vector3(x, y, z));

  return {
    group,
    /** tip: katrol di ujung lengan; hook: mata kail di mulut; semua koordinat dunia. size: skala kail. */
    set(base: THREE.Vector3, tip: THREE.Vector3, hook: THREE.Vector3, size: number): void {
      const along = tip.clone().sub(base).setY(0).normalize();
      const side = new THREE.Vector3(along.z, 0, -along.x);
      const top = v(base, 0, Math.max(1.6, (tip.y - base.y) * 0.85), 0);
      mast.forEach((m, i) => m(base.clone().addScaledVector(side, i ? 0.3 : -0.3), top));
      const low = v(top, 0, -0.45, 0);
      chords[0](top, tip);
      chords[1](low, tip);
      braces.forEach((b, i) => {
        const at = (j: number) => (j % 2 ? low : top).clone().lerp(tip, j / 15);
        b(at(i), at(i + 1));
      });
      stay(v(top, 0, 0.35, 0), tip);
      const axis = v(base, 0, 0.55, 0);
      drum(axis.clone().addScaledVector(side, -0.24), axis.clone().addScaledVector(side, 0.24));
      axle(axis.clone().addScaledVector(side, -0.42), axis.clone().addScaledVector(side, 0.42));
      wheel.position.copy(tip);
      wheel.rotation.y = Math.atan2(side.x, side.z);
      const eye = v(hook, 0, 0.13 * size, 0);
      cable(tip, v(eye, 0, 0.28 * size, 0), 0.018 * size);
      block.scale.setScalar(size);
      block.position.copy(v(eye, 0, 0.2 * size, 0));
      block.rotation.y = wheel.rotation.y;
      shank.scale.setScalar(size);
      shank.position.copy(hook);
      shank.rotation.set(0, wheel.rotation.y, Math.PI * 0.7, 'YXZ');
    },
    dispose(): void {
      disposeGroup(group);
    },
  };
}
