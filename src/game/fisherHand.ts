// Lengan nelayan saja (dipotong dari model nelayan) untuk close-up tangkapan yang digantung.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const HEIGHT = 1.75;

/** Buang serpihan lepas (mis. secuil celana) yang ikut terpotong: ambil bagian tersambung terbesar. */
function largestPiece(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, index: number[]): number[] {
  const ids = new Map<string, number>();
  const parent: number[] = [];
  const find = (a: number): number => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]];
    return a;
  };
  const weld = index.map((v) => {
    const key = `${pos.getX(v).toFixed(4)},${pos.getY(v).toFixed(4)},${pos.getZ(v).toFixed(4)}`;
    let id = ids.get(key);
    if (id === undefined) { id = parent.length; parent.push(id); ids.set(key, id); }
    return id;
  });
  for (let i = 0; i < weld.length; i += 3) {
    parent[find(weld[i + 1])] = find(weld[i]);
    parent[find(weld[i + 2])] = find(weld[i]);
  }
  const size = new Map<number, number>();
  for (const id of weld) size.set(find(id), (size.get(find(id)) ?? 0) + 1);
  const main = [...size].sort((a, b) => b[1] - a[1])[0]?.[0];
  return index.filter((_, i) => find(weld[i]) === main);
}

/** Titik (0,0,0) grup = genggaman tangan; lengan memanjang ke atas. */
export function createFisherHand(): THREE.Group {
  const root = new THREE.Group();
  root.visible = false;
  new GLTFLoader().load(
    './models/nelayan.glb',
    (gltf) => {
      let skin: THREE.SkinnedMesh | undefined;
      gltf.scene.traverse((o) => { if (o instanceof THREE.SkinnedMesh) skin = o; });
      if (!skin) return;
      const geo = skin.geometry;
      const names = skin.skeleton.bones.map((b) => b.name);
      const wanted = [names.indexOf('armP'), names.indexOf('foreP')];
      const joints = geo.attributes.skinIndex, weights = geo.attributes.skinWeight;
      const armWeight = (v: number) => {
        let sum = 0;
        for (let i = 0; i < 4; i++) if (wanted.includes(joints.getComponent(v, i))) sum += weights.getComponent(v, i);
        return sum;
      };
      const index = geo.index!;
      const keep: number[] = [];
      for (let i = 0; i < index.count; i += 3) {
        const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
        if (tri.every((v) => armWeight(v) > 0.5)) keep.push(...tri);
      }
      const clean = largestPiece(geo.attributes.position, keep);
      keep.length = 0;
      for (const v of clean) keep.push(v);
      const arm = new THREE.BufferGeometry();
      for (const key of ['position', 'normal', 'uv', 'color']) {
        const source = geo.attributes[key];
        if (source) arm.setAttribute(key, source);
      }
      arm.setIndex(keep);
      // cari genggaman: rata-rata titik di ujung bawah lengan
      const pos = geo.attributes.position;
      let low = Infinity;
      for (const v of keep) low = Math.min(low, pos.getY(v));
      const grip = new THREE.Vector3();
      let n = 0;
      for (const v of keep) {
        if (pos.getY(v) < low + 0.025) { grip.add(new THREE.Vector3().fromBufferAttribute(pos, v)); n++; }
      }
      grip.divideScalar(n || 1);
      arm.translate(-grip.x, -grip.y - 0.015, -grip.z);
      const mesh = new THREE.Mesh(arm, skin.material);
      mesh.scale.setScalar(HEIGHT);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      root.add(mesh);
    },
    undefined,
    (e) => console.error('Gagal memuat tangan nelayan', e),
  );
  return root;
}
