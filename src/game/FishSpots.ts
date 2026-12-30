// Gerombolan ikan di laut: ditandai di radar dan beriak di permukaan. Umpan hanya ramai disambar di sini.
import * as THREE from 'three';
import { waterHeight } from './waves';

export interface Spot { x: number; z: number; left: number }

export const SPOT_RADIUS = 14; // meter
const COUNT = 4;
const FAR = 120; // lebih jauh dari ini, gerombolan diganti dengan yang dekat
const RINGS = 3;
const SEG = 64;

export class FishSpots {
  readonly group = new THREE.Group();
  spots: Spot[] = [];
  private rings: THREE.Mesh[] = [];

  /** Gerombolan pertama tepat di bawah perahu, sisanya harus didatangi. */
  constructor(x: number, z: number, private rng: () => number = Math.random) {
    this.spots.push({ x, z, left: 3 });
    while (this.spots.length < COUNT) this.spots.push(this.fresh(x, z));
    // pita melingkar (bukan garis 1 piksel) agar riaknya terlihat di layar ponsel
    const index: number[] = [];
    for (let v = 0; v < SEG; v++) {
      const i = v * 2, j = ((v + 1) % SEG) * 2;
      index.push(i, i + 1, j, j, i + 1, j + 1);
    }
    for (let i = 0; i < COUNT * RINGS; i++) {
      const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * 6), 3));
      geo.setIndex(index);
      const ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      ring.frustumCulled = false;
      ring.renderOrder = 2; // digambar sesudah air (renderOrder 1)
      this.rings.push(ring);
      this.group.add(ring);
    }
  }

  /** Titik baru 35..70 m dari perahu, tidak menumpuk dengan yang lain. */
  private fresh(x: number, z: number): Spot {
    let spot: Spot = { x, z, left: 0 };
    for (let tries = 0; tries < 20; tries++) {
      const a = this.rng() * Math.PI * 2, d = 35 + this.rng() * 35;
      spot = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, left: 2 + Math.floor(this.rng() * 3) };
      if (this.spots.every((s) => Math.hypot(s.x - spot.x, s.z - spot.z) > SPOT_RADIUS * 2.5)) break;
    }
    return spot;
  }

  /** Gerombolan tempat perahu berada, bila ada. */
  at(x: number, z: number): Spot | undefined {
    return this.spots.find((s) => Math.hypot(s.x - x, s.z - z) <= SPOT_RADIUS);
  }

  /** Satu ikan terpancing; gerombolan yang habis pindah ke tempat lain. */
  use(spot: Spot, x: number, z: number): void {
    const i = this.spots.indexOf(spot);
    if (i >= 0 && --spot.left <= 0) this.spots[i] = this.fresh(x, z);
  }

  update(time: number, x: number, z: number): void {
    this.spots.forEach((s, i) => {
      if (Math.hypot(s.x - x, s.z - z) > FAR) this.spots[i] = s = this.fresh(x, z);
      for (let k = 0; k < RINGS; k++) {
        const ring = this.rings[i * RINGS + k];
        const age = (time * 0.3 + k / RINGS + i * 0.21) % 1;
        const radius = 2 + age * (SPOT_RADIUS - 2);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - age) * 0.75;
        const pos = ring.geometry.attributes.position;
        for (let v = 0; v < SEG * 2; v++) {
          const a = ((v >> 1) / SEG) * Math.PI * 2, r = radius + (v & 1) * 0.35;
          const px = s.x + Math.cos(a) * r, pz = s.z + Math.sin(a) * r;
          pos.setXYZ(v, px, waterHeight(px, pz, time) + 0.18, pz);
        }
        pos.needsUpdate = true;
      }
    });
  }

  dispose(): void {
    for (const ring of this.rings) {
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
    }
  }
}
