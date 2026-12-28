import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Panjang kapal dalam meter; model aslinya sepanjang 1 satuan, haluan di -z. */
export const BOAT_LENGTH = 14;
/** Skala terhadap ukuran awal (11 m); dipakai juga di shader laut. */
const K = BOAT_LENGTH / 11;
/** Jarak pusat model di atas garis air. */
const LIFT = 2.15 * K;
/** Tinggi dek depan (koordinat lokal perahu), diukur dari model. */
export const DECK_Y = 1.42;
/** Tinggi lantai kayu di dek depan, tempat tangkapan besar dibaringkan. */
export const BED_Y = DECK_Y + 0.18;

/** Lantai papan di haluan: ruang lapang untuk tangkapan besar. */
function deckBed(): THREE.Group {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = ['#8a6844', '#7d5d3c', '#94714b', '#846240'][i % 4];
    ctx.fillRect(0, i * 32, 256, 32);
    ctx.fillStyle = '#4b3521';
    ctx.fillRect(0, i * 32, 256, 2);
    for (let n = 0; n < 24; n++) {
      ctx.fillStyle = `rgba(40,24,10,${0.08 + Math.random() * 0.14})`;
      ctx.fillRect(Math.random() * 256, i * 32 + 4 + Math.random() * 24, 20 + Math.random() * 60, 1);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bed = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.42, 1.9), new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.2, roughness: 0.72 }));
  bed.position.set(0, BED_Y - 0.21, -4.15);
  bed.receiveShadow = bed.castShadow = true;
  const group = new THREE.Group();
  group.add(bed);
  return group;
}

export function createBoat(): THREE.Group {
  const boat = new THREE.Group();
  boat.add(deckBed());
  const lamps = [lantern(-2.05, -2.9, DECK_Y - 0.15, 8), lantern(1.95, -2.7, DECK_Y - 0.15, 7)];
  boat.add(...lamps);
  boat.userData.lamps = lamps;
  // tambalan lantai: model kapal berlubang kecil di depan lantai papan
  const patch = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.6).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#8b909c', roughness: 0.85 }),
  );
  patch.position.set(0, 1.502, -5.17);
  patch.rotation.x = 0.213; // mengikuti kemiringan dek
  patch.receiveShadow = true;
  boat.add(patch);
  new GLTFLoader().load(
    './models/boat.glb',
    (gltf) => {
      gltf.scene.scale.setScalar(BOAT_LENGTH);
      gltf.scene.position.y = LIFT;
      gltf.scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.castShadow = o.receiveShadow = true;
        const m = o.material as THREE.MeshStandardMaterial;
        if (m.map) m.map.anisotropy = 8;
        m.normalScale.set(0.45, 0.45); // detail halus, tidak berbintik
      });
      boat.add(gltf.scene);
    },
    undefined,
    (e) => console.error('Gagal memuat perahu', e),
  );
  return boat;
}

export function disposeGroup(group: THREE.Group): void {
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    const mat = o.material as THREE.MeshStandardMaterial;
    mat.map?.dispose();
    mat.dispose();
  });
}

/** Lentera kapal: tiang besi, kaca menyala, dan cahaya hangat di sekitarnya. */
export function lantern(x: number, z: number, base: number, intensity: number): THREE.Group {
  const group = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: '#16191e', roughness: 0.55, metalness: 0.7 });
  const glass = new THREE.MeshStandardMaterial({ color: '#3a1c06', emissive: '#ffa53a', emissiveIntensity: 3.2 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.15, 8), iron);
  pole.position.y = 0.575;
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.24, 10), glass);
  bulb.position.y = 1.28;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 10), iron);
  cap.position.y = 1.47;
  const light = new THREE.PointLight('#ffb470', intensity, 15, 1.8);
  light.position.y = 1.3;
  light.layers.enable(1); // ikut menerangi pantulan di air
  group.add(pole, bulb, cap, light);
  group.position.set(x, base, z);
  group.userData.light = light;
  group.userData.intensity = intensity;
  return group;
}
