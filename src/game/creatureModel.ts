// Model GLB bertulang (public/models).
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Creature } from '../data/creatures';
import { bossRig } from './bossRig';
import { rigAnimator, type Pose } from './rigAnimator';

// mulut yang tidak bisa ditebak dari ujung depan (ada sungut panjang)
const MOUTH: Record<string, [number, number, number]> = {
  sayap_prisma: [0, -0.09, -0.42], // lentera kecil di depan bukan mulut
  rahang_karang: [0, -0.015, -0.34], // di depan mulutnya penuh tentakel
  naga_neon: [0, 0.03, -0.47], // ujung rahang atas
  siren_lumut: [0, -0.08, -0.455],
  udang_naga: [0, 0.09, -0.36],
  boss_kelopak: [0, -0.045, -0.45],
  boss_kepiting: [0, 0.07, -0.27],
  boss_katak: [0, -0.1, -0.41],
  siren_abyss: [0, 0.4, 0.05], // berbadan tegak: kail di mulut wajahnya
  mas_banyak_mata: [0, -0.04, -0.32], // lentera di depan kepalanya bukan mulut
};
// badan bercangkang/kaku tidak boleh meliuk seperti ikan
const FLEX: Record<string, number> = {
  mermaid_ratu: 0.35, penyu_kembar: 0.12, siput_kosmik: 0.2, buntal_emas: 0.25, peri_ubur: 0.7, naga_merak: 0.7, pari_permata: 0.15, mulut_duri: 0.35, mata_raksasa: 0.7, rahang_karang: 0.4,
};
const KEEP = 5; // model yang disimpan di memori

const cache = new Map<string, Promise<GLTF>>();
function load(name: string): Promise<GLTF> {
  let p = cache.get(name);
  if (!p) {
    p = new GLTFLoader().loadAsync(`./models/${name}.glb`);
    p.catch(() => cache.delete(name));
  } else cache.delete(name); // pindah ke urutan terbaru
  cache.set(name, p);
  while (cache.size > KEEP) {
    const [old, gone] = cache.entries().next().value!;
    cache.delete(old);
    gone.then(free).catch(() => undefined);
  }
  return p;
}

function free(gltf: GLTF): void {
  gltf.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    const m = o.material as THREE.MeshStandardMaterial;
    for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap]) t?.dispose();
    m.dispose();
    if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
  });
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
  private loaded: GLTF | null = null;
  readonly category: Creature['category'];

  /** own: salinan sendiri (untuk aquarium), tidak berbagi dengan cache adegan memancing. */
  constructor(creature: Creature, readonly length: number, private own = false) {
    this.isMermaid = creature.category === 'mermaid' || creature.model === 'siren_abyss'; // berbadan tegak
    this.halfHeight = this.isMermaid ? 0.1 : 0.14;
    this.group.scale.setScalar(length);
    this.category = creature.category;
    const fixed = MOUTH[creature.model!];
    if (fixed) this.mouth.set(...fixed);
    (own ? new GLTFLoader().loadAsync(`./models/${creature.model}.glb`) : load(creature.model!))
      .then((gltf) => {
        if (this.disposed) {
          if (own) free(gltf);
          return;
        }
        this.loaded = gltf;
        const scene = gltf.scene; // hanya satu tangkapan tampil, tidak perlu disalin
        scene.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.castShadow = creature.category !== 'boss';
            o.frustumCulled = false; // tulang menggeser vertex keluar kotak awal
            const m = o.material as THREE.MeshStandardMaterial;
            if (m.map) m.map.anisotropy = 4;
            o.receiveShadow = true;
          }
        });
        if (creature.category === 'boss') {
          const u = bossRig(scene, creature.model!);
          this.animate = (time, strength, pose) => {
            u.uT.value = time;
            u.uRage.value = pose === 'lie' ? 0.1 : strength;
            u.uLimp.value = pose === 'lie' ? 1 : 0;
          };
        } else this.animate = rigAnimator(scene, this.isMermaid, FLEX[creature.model!] ?? 1);
        this.animate(0, 0, 'swim'); // kembalikan tulang ke posisi diam sebelum diukur
        scene.removeFromParent();
        scene.updateMatrixWorld(true);
        if (this.isMermaid) this.hipY = scene.getObjectByName('tail1')?.getWorldPosition(new THREE.Vector3()).y ?? 0;
        else {
          this.halfHeight = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3()).y / 2 || 0.14;
          if (!fixed) this.findMouth(scene);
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
    if (this.own && this.loaded) free(this.loaded);
  }
}
