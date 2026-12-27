// Mermaid memakai GLB (public/models). Ikan dan monster masih model SEMENTARA buatan kode.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Creature } from '../data/creatures';

const cache = new Map<string, Promise<GLTF>>();
function load(url: string): Promise<GLTF> {
  let p = cache.get(url);
  if (!p) {
    p = new GLTFLoader().loadAsync(url);
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

/** Unduh model mermaid lebih awal agar langsung tampil saat tertangkap. */
export function preloadCreatures(): void {
  load('./models/mermaid.glb').catch(() => undefined);
}

function scaleTexture(color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 40; row++) {
    for (let col = -1; col < 26; col++) {
      const x = col * 20 + (row % 2) * 10, y = row * 13;
      const g = ctx.createRadialGradient(x, y, 1, x, y, 13);
      g.addColorStop(0, 'rgba(255,255,255,0.28)');
      g.addColorStop(0.7, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.5)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function fin(points: Array<[number, number]>, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  const geo = new THREE.ShapeGeometry(shape, 24);
  geo.rotateY(-Math.PI / 2); // bidang z-y
  return new THREE.Mesh(geo, mat);
}

/** Ikan: panjang 1 satuan sepanjang z, kepala di -0.5. */
function fishBody(creature: Creature): THREE.Group {
  const g = new THREE.Group();
  const slim = creature.category === 'monster' ? 0.55 : 1;
  const skin = new THREE.MeshPhysicalMaterial({
    map: scaleTexture(creature.color), roughness: 0.22, metalness: 0.45, clearcoat: 1, side: THREE.DoubleSide,
  });
  const finMat = new THREE.MeshPhysicalMaterial({
    color: creature.color, roughness: 0.15, transparent: true, opacity: 0.7, side: THREE.DoubleSide,
  });
  const profile = (u: number) => slim * 0.14 * Math.pow(Math.sin(Math.PI * Math.min(0.96, 0.06 + u * 0.9)), 0.8);
  const geo = new THREE.CylinderGeometry(1, 1, 1, 40, 64, true);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = 0.5 - pos.getY(i); // 0 kepala, 1 ekor
    const r = profile(u);
    pos.setXYZ(i, pos.getX(i) * r * 0.65, pos.getZ(i) * r, u - 0.5);
  }
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, skin));
  g.add(fin([[0.4, 0], [0.64, 0.17], [0.56, 0], [0.64, -0.17]], finMat));
  g.add(fin([[-0.18, 0.11 * slim], [0.02, 0.27 * slim], [0.16, 0.09 * slim]], finMat));
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#080808', roughness: 0.05, metalness: 0.6 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 14), eyeMat);
    eye.position.set(side * profile(0.14) * 0.62, 0.025, -0.36);
    g.add(eye);
  }
  return g;
}

interface Wag { mesh: THREE.Mesh; base: Float32Array }

export class CreatureModel {
  /** Ikan: sumbu panjang z. Mermaid: sumbu panjang y (kepala di atas), wajah ke +z. */
  readonly group = new THREE.Group();
  readonly isMermaid: boolean;
  private wags: Wag[] = [];
  private disposed = false;

  constructor(creature: Creature, readonly length: number) {
    this.isMermaid = creature.category === 'mermaid';
    this.group.scale.setScalar(length);
    if (this.isMermaid) {
      // GLB khusus spesies bila ada, jika tidak pakai mermaid umum
      load(`./models/${creature.id}.glb`)
        .catch(() => load('./models/mermaid.glb'))
        .then((gltf) => this.attach(gltf))
        .catch((e) => console.error('Gagal memuat mermaid', e));
    } else {
      this.group.add(fishBody(creature));
      this.collect(this.group);
    }
  }

  private attach(gltf: GLTF): void {
    if (this.disposed) return;
    const scene = gltf.scene.clone(true);
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry = o.geometry.clone(); // diubah-ubah saat mengibas
        o.castShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const k = 1 / Math.max(size.x, size.y, size.z);
    scene.scale.setScalar(k);
    scene.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-k);
    this.group.add(scene);
    this.collect(scene);
  }

  private collect(root: THREE.Object3D): void {
    root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        this.wags.push({ mesh: o, base: Float32Array.from(o.geometry.attributes.position.array) });
      }
    });
  }

  /** Kibasan ekor dengan menggeser vertex (model belum punya tulang). */
  update(time: number, strength: number): void {
    for (const { mesh, base } of this.wags) {
      const pos = mesh.geometry.attributes.position;
      mesh.geometry.computeBoundingBox();
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
        if (this.isMermaid) {
          // di bawah pinggang saja: y model asli -0.98 (ekor) .. 0.98 (kepala)
          const d = Math.max(0, -0.2 - y);
          pos.setZ(i, z + Math.sin(time * 5 - d * 3.5) * d * d * 0.4 * strength);
        } else {
          const along = z + mesh.position.z;
          const amp = Math.pow(Math.max(0, along + 0.5), 2) * 0.12 * strength;
          pos.setX(i, x + Math.sin(time * 9 - along * 6) * amp);
        }
      }
      pos.needsUpdate = true;
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const { mesh } of this.wags) {
      mesh.geometry.dispose();
      if (this.isMermaid) continue; // material mermaid dipakai ulang dari cache
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
  }
}
