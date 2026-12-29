// Hiasan rawa: daun teratai dan rumpun gelagah yang mengapung di sekitar perahu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Place } from '../data/creatures';
import { waterHeight } from './waves';

const AREA = 56;   // sisi petak yang berulang mengikuti perahu
const CLEAR = 9.5; // jarak bebas dari perahu agar tidak menembus lambung
const PADS = 110;
const REEDS = 34;

interface Spot { x: number; z: number; angle: number; size: number }

/** Sebaran tetap (bukan acak murni) agar rawa terlihat sama setiap kali. */
function spots(count: number, seed: number, min: number, max: number): Spot[] {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const out: Spot[] = [];
  let cx = 0, cz = 0;
  for (let i = 0; i < count; i++) {
    if (i % 5 === 0) { cx = rnd() * AREA; cz = rnd() * AREA; } // bergerombol
    out.push({ x: cx + (rnd() - 0.5) * 6, z: cz + (rnd() - 0.5) * 6, angle: rnd() * Math.PI * 2, size: min + rnd() * (max - min) });
  }
  return out;
}

function padTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const fill = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  fill.addColorStop(0, '#6f8f3a');
  fill.addColorStop(0.75, '#3f6a2c');
  fill.addColorStop(1, '#27451f');
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#9db86a88';
  g.lineWidth = 1.5;
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2;
    g.beginPath();
    g.moveTo(64, 64);
    g.quadraticCurveTo(64 + Math.cos(a + 0.2) * 32, 64 + Math.sin(a + 0.2) * 32, 64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62);
    g.stroke();
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = i % 2 ? '#1c2c1444' : '#8a7a3055';
    g.beginPath();
    g.arc(10 + ((i * 53) % 108), 10 + ((i * 29) % 108), 1 + (i % 3), 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Daun bundar bercelah dengan tepi sedikit terangkat. */
function padGeometry(): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(0.5, 28, 0.22, Math.PI * 2 - 0.44);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 1; i < p.count; i++) p.setZ(i, 0.02 + Math.sin(i * 1.7) * 0.012);
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

/** Satu rumpun: helai-helai panjang yang meruncing dan melengkung. */
function reedGeometry(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const h = 0.55 + ((i * 7) % 11) / 11;
    const blade = new THREE.PlaneGeometry(0.06, h, 1, 6);
    const p = blade.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) / h + 0.5;
      p.setXYZ(k, p.getX(k) * (1 - t * 0.92), t * h, t * t * h * (0.12 + ((i * 3) % 7) * 0.05));
    }
    blade.rotateY(i * 2.4);
    blade.translate(Math.cos(i * 2.4) * (i % 6) * 0.06, -0.05, Math.sin(i * 2.4) * (i % 6) * 0.06);
    blade.computeVertexNormals();
    blades.push(blade);
  }
  const out = mergeGeometries(blades);
  blades.forEach((b) => b.dispose());
  return out;
}

export class SwampDecor {
  readonly group = new THREE.Group();
  private map = padTexture();
  private pads = new THREE.InstancedMesh(padGeometry(),
    new THREE.MeshStandardMaterial({ map: this.map, roughness: 0.55, side: THREE.DoubleSide }), PADS);
  private reeds = new THREE.InstancedMesh(reedGeometry(),
    new THREE.MeshStandardMaterial({ color: '#46602c', roughness: 0.8, side: THREE.DoubleSide }), REEDS);
  private padSpots = spots(PADS, 1234, 0.35, 1.05);
  private reedSpots = spots(REEDS, 98765, 0.7, 1.35);
  private dummy = new THREE.Object3D();

  constructor() {
    this.pads.frustumCulled = this.reeds.frustumCulled = false;
    this.pads.receiveShadow = true;
    this.group.add(this.pads, this.reeds);
    this.group.visible = false;
  }

  setPlace(place: Place): void {
    this.group.visible = place === 'swamp';
  }

  update(time: number, x: number, z: number): void {
    if (!this.group.visible) return;
    this.place(this.pads, this.padSpots, time, x, z, 0.015, 0);
    this.place(this.reeds, this.reedSpots, time, x, z, 0, 0.05);
  }

  private place(mesh: THREE.InstancedMesh, list: Spot[], time: number, x: number, z: number, lift: number, sway: number): void {
    const d = this.dummy;
    list.forEach((s, i) => {
      const px = s.x - Math.round((s.x - x) / AREA) * AREA;
      const pz = s.z - Math.round((s.z - z) / AREA) * AREA;
      const far = Math.hypot(px - x, pz - z);
      // menyusut halus di dekat perahu dan di tepi petak, bukan muncul tiba-tiba
      const fade = THREE.MathUtils.smoothstep(far, CLEAR, CLEAR + 1.5) * (1 - THREE.MathUtils.smoothstep(far, AREA * 0.42, AREA * 0.5));
      d.position.set(px, waterHeight(px, pz, time) + lift, pz);
      d.rotation.set(Math.sin(time * 0.9 + i) * sway, s.angle, Math.sin(time * 0.7 + i * 1.7) * sway);
      d.scale.setScalar(Math.max(s.size * fade, 0.0001));
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of [this.pads, this.reeds]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    }
    this.map.dispose();
  }
}
