// Model GLB bertulang (public/models). Beberapa spesies masih berbagi model.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Creature } from '../data/creatures';
import { rigAnimator, type Pose } from './rigAnimator';

const cache = new Map<string, Promise<GLTF>>();
function load(name: string): Promise<GLTF> {
  let p = cache.get(name);
  if (!p) {
    p = new GLTFLoader().loadAsync(`./models/${name}.glb`);
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
}

/** Unduh model lebih awal agar langsung tampil saat tertangkap. */
export function preloadCreatures(): void {
  for (const n of ['mermaid_biru', 'mermaid_ungu', 'koi_naga', 'ikan_terbang']) load(n).catch(() => undefined);
}

export class CreatureModel {
  /** Ikan: sumbu panjang z, kepala -z. Mermaid: sumbu panjang y, wajah ke +z. */
  readonly group = new THREE.Group();
  readonly isMermaid: boolean;
  /** setengah tebal badan, sebagai pecahan panjang */
  halfHeight: number;
  /** tinggi pinggul duyung terhadap pusat model, sebagai pecahan panjang */
  hipY = 0;
  private animate: (time: number, strength: number, pose: Pose) => void = () => undefined;
  private disposed = false;

  constructor(creature: Creature, readonly length: number) {
    this.isMermaid = creature.category === 'mermaid';
    this.halfHeight = this.isMermaid ? 0.1 : 0.14;
    this.group.scale.setScalar(length);
    load(creature.model!)
      .then((gltf) => {
        if (this.disposed) return;
        const scene = gltf.scene; // hanya satu tangkapan tampil, tidak perlu disalin
        scene.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.castShadow = true;
            o.frustumCulled = false; // tulang menggeser vertex keluar kotak awal
            const m = o.material as THREE.MeshStandardMaterial;
            if (m.map) m.map.anisotropy = 4;
            o.receiveShadow = true;
          }
        });
        this.animate = rigAnimator(scene, this.isMermaid);
        this.animate(0, 0, 'swim'); // kembalikan tulang ke posisi diam sebelum diukur
        scene.removeFromParent();
        scene.updateMatrixWorld(true);
        if (this.isMermaid) this.hipY = scene.getObjectByName('tail1')?.getWorldPosition(new THREE.Vector3()).y ?? 0;
        else this.halfHeight = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3()).y / 2 || 0.14;
        this.group.add(scene);
      })
      .catch((e) => console.error('Gagal memuat model', creature.model, e));
  }

  update(time: number, strength: number, pose: Pose): void {
    this.animate(time, strength, pose);
  }

  dispose(): void {
    this.disposed = true;
    this.group.removeFromParent();
    this.group.clear(); // model GLB tetap di cache
  }
}
