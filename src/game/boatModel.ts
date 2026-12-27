import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Panjang kapal dalam meter; model aslinya sepanjang 1 satuan, haluan di -z. */
export const BOAT_LENGTH = 11;
/** Jarak pusat model di atas garis air. */
const LIFT = 2.15;
/** Tinggi dek depan (koordinat lokal perahu), diukur dari model. */
export const DECK_Y = 1.1;

export function createBoat(): THREE.Group {
  const boat = new THREE.Group();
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
