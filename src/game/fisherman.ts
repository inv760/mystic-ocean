// Nelayan SEMENTARA. Ganti dengan public/models/fisherman.glb (tinggi bebas, menghadap -z).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Titik pegangan joran, dalam koordinat lokal nelayan. */
export const HAND = v(0.12, 1.02, -0.42);

export function createFisherman(): THREE.Group {
  const root = new THREE.Group();
  const figure = new THREE.Group();
  const mat = (color: string, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
  const jacket = mat('#27384d'), pants = mat('#333026'), skin = mat('#b9825c', 0.6);
  const hair = mat('#17100c'), dark = mat('#14171a', 0.6), vest = mat('#3f4636');

  // dua posisi tangan: memegang joran, atau mengangkat tangkapan
  const rodArms = new THREE.Group(), holdArms = new THREE.Group();
  let parent: THREE.Group = figure;
  figure.add(rodArms, holdArms);
  holdArms.visible = false;

  const limb = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) => {
    const d = b.clone().sub(a);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, d.length(), 8, 20), m);
    mesh.position.copy(a).addScaledVector(d, 0.5);
    mesh.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize());
    parent.add(mesh);
  };
  const ball = (p: THREE.Vector3, r: number, m: THREE.Material, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), m);
    mesh.position.copy(p);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
  };

  const torso = new THREE.Mesh(
    new THREE.LatheGeometry(
      [[0, 0], [0.17, 0.02], [0.18, 0.18], [0.215, 0.4], [0.225, 0.52], [0.16, 0.62], [0.07, 0.66]]
        .map(([x, y]) => new THREE.Vector2(x, y)),
      40,
    ),
    jacket,
  );
  torso.position.y = 0.76;
  torso.scale.z = 0.68;
  figure.add(torso);
  ball(v(0, 1.14, 0.1), 0.16, vest, 1, 1.25, 0.55);
  ball(v(0, 0.8, 0), 0.18, pants, 1, 0.75, 0.8);

  for (const s of [-1, 1]) {
    limb(v(s * 0.1, 0.78, 0), v(s * 0.14, 0.43, -0.03), 0.085, pants);
    limb(v(s * 0.14, 0.43, -0.03), v(s * 0.15, 0.08, 0.01), 0.068, pants);
    ball(v(s * 0.15, 0.05, -0.05), 0.08, dark, 1, 0.7, 1.7);
  }
  parent = rodArms;
  limb(v(-0.23, 1.3, 0), v(-0.26, 1.04, -0.14), 0.065, jacket);
  limb(v(-0.26, 1.04, -0.14), v(0.06, 0.98, -0.39), 0.05, jacket);
  limb(v(0.23, 1.3, 0), v(0.29, 1.06, -0.12), 0.065, jacket);
  limb(v(0.29, 1.06, -0.12), v(0.16, 1.05, -0.4), 0.05, jacket);
  ball(v(0.07, 0.98, -0.4), 0.048, dark);
  ball(v(0.15, 1.05, -0.42), 0.048, skin);
  parent = holdArms;
  for (const s of [-1, 1]) {
    limb(v(s * 0.23, 1.3, 0), v(s * 0.32, 1.08, -0.2), 0.065, jacket);
    limb(v(s * 0.32, 1.08, -0.2), v(s * 0.24, 1.14, -0.54), 0.05, jacket);
    ball(v(s * 0.23, 1.16, -0.57), 0.052, skin);
  }
  parent = figure;

  limb(v(0, 1.4, 0), v(0, 1.47, -0.01), 0.055, skin);
  ball(v(0, 1.6, -0.01), 0.118, skin, 0.92, 1.08, 1);
  ball(v(0, 1.625, 0.012), 0.122, hair, 0.96, 1, 1);
  for (const s of [-1, 1]) ball(v(s * 0.108, 1.59, 0), 0.028, skin, 0.5, 1, 0.8);
  ball(v(0, 1.68, -0.005), 0.126, dark, 1, 0.68, 1.04);
  ball(v(0, 1.67, -0.13), 0.075, dark, 1.1, 0.16, 1.2);

  figure.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });
  root.add(figure);
  root.userData.hold = (on: boolean) => {
    holdArms.visible = on;
    rodArms.visible = !on;
  };

  new GLTFLoader().load(
    './models/fisherman.glb',
    (gltf) => {
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const k = 1.75 / box.getSize(new THREE.Vector3()).y;
      gltf.scene.scale.setScalar(k);
      gltf.scene.position.y = -box.min.y * k;
      root.remove(figure);
      root.add(gltf.scene);
    },
    undefined,
    () => undefined,
  );
  return root;
}
