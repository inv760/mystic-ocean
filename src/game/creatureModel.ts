// Model GLB bertulang (public/models). Beberapa spesies masih berbagi model.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Creature } from '../data/creatures';
import { rigAnimator, type Pose } from './rigAnimator';

// mulut yang tidak bisa ditebak dari ujung depan (ada sungut panjang)
const MOUTH: Record<string, [number, number, number]> = { udang_naga: [0, 0.09, -0.36] };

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

/** Unduh model sejak kail dilempar agar sudah tampil saat ikan melawan. */
export function preloadCreature(creature: Creature): void {
  load(creature.model!).catch(() => undefined);
}

export class CreatureModel {
  /** Ikan: sumbu panjang z, kepala -z. Mermaid: sumbu panjang y, wajah ke +z. */
  readonly group = new THREE.Group();
  readonly isMermaid: boolean;
  /** setengah tebal badan, sebagai pecahan panjang */
  halfHeight: number;
  /** tinggi pinggul duyung terhadap pusat model, sebagai pecahan panjang */
  hipY = 0;
  /** posisi mulut (tempat kail), dalam satuan panjang model */
  readonly mouth = new THREE.Vector3(0, 0, -0.5);
  private animate: (time: number, strength: number, pose: Pose) => void = () => undefined;
  private disposed = false;

  constructor(creature: Creature, readonly length: number) {
    this.isMermaid = creature.category === 'mermaid' || creature.model === 'siren_abyss'; // berbadan tegak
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
        this.animate = rigAnimator(scene, this.isMermaid, creature.model === 'mermaid_ratu' ? 0.35 : 1);
        this.animate(0, 0, 'swim'); // kembalikan tulang ke posisi diam sebelum diukur
        scene.removeFromParent();
        scene.updateMatrixWorld(true);
        if (this.isMermaid) this.hipY = scene.getObjectByName('tail1')?.getWorldPosition(new THREE.Vector3()).y ?? 0;
        else {
          this.halfHeight = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3()).y / 2 || 0.14;
          const fixed = MOUTH[creature.model!];
          if (fixed) this.mouth.set(...fixed);
          else this.findMouth(scene);
        }
        this.group.add(scene);
      })
      .catch((e) => console.error('Gagal memuat model', creature.model, e));
  }

  /** Ujung paling depan kepala = mulut. */
  private findMouth(scene: THREE.Object3D): void {
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const pos = o.geometry.attributes.position;
      let front = Infinity;
      for (let i = 0; i < pos.count; i++) front = Math.min(front, pos.getZ(i));
      const sum = new THREE.Vector3();
      let n = 0;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getZ(i) < front + 0.025) { sum.add(new THREE.Vector3().fromBufferAttribute(pos, i)); n++; }
      }
      this.mouth.copy(sum.divideScalar(n));
      this.mouth.z += 0.02; // kail sedikit di dalam mulut
    });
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
