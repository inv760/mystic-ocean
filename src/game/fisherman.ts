// Nelayan dari public/models/nelayan.glb, dengan tulang lengan untuk dua pose.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const HEIGHT = 1.75;

/** Titik pegangan joran, dalam koordinat lokal nelayan (menghadap -z). */
export const HAND = new THREE.Vector3(0.14, 1.11, -0.37);

// [ayun ke depan, rapat ke tengah] untuk bahu dan siku
const POSES = { rod: { arm: [0.4, 0.08], fore: [1.15, 0.3] }, hold: { arm: [0.55, 0.04], fore: [1.15, 0.12] } };

export function createFisherman(): THREE.Group {
  const root = new THREE.Group();
  let pose: keyof typeof POSES = 'rod';
  let model: THREE.Object3D | null = null;

  const apply = () => {
    for (const [side, sign] of [['P', 1], ['N', -1]] as const) {
      for (const part of ['arm', 'fore'] as const) {
        const [forward, inward] = POSES[pose][part];
        model?.getObjectByName(part + side)?.rotation.set(forward, 0, -sign * inward);
      }
    }
  };
  root.userData.hold = (on: boolean) => {
    pose = on ? 'hold' : 'rod';
    apply();
  };

  new GLTFLoader().load(
    './models/nelayan.glb',
    (gltf) => {
      model = gltf.scene;
      model.scale.setScalar(HEIGHT);
      model.position.y = HEIGHT / 2;
      model.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = o.receiveShadow = true;
          o.frustumCulled = false;
          const m = o.material as THREE.MeshStandardMaterial;
          if (m.map) m.map.anisotropy = 4;
        }
      });
      apply();
      root.add(model);
    },
    undefined,
    (e) => console.error('Gagal memuat nelayan', e),
  );
  return root;
}
