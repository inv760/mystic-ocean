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
  const bed = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.42, 1.9), new THREE.MeshStandardMaterial({ map, roughness: 0.55 }));
  bed.position.set(0, BED_Y - 0.21, -4.15);
  bed.receiveShadow = bed.castShadow = true;
  const group = new THREE.Group();
  group.add(bed);
  return group;
}

export function createBoat(): THREE.Group {
  const boat = new THREE.Group();
  boat.add(deckBed());
  new GLTFLoader().load(
    './models/boat.glb',
    (gltf) => {
      gltf.scene.scale.setScalar(BOAT_LENGTH);
      gltf.scene.position.y = LIFT;
      gltf.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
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
