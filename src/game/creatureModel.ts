// Model SEMENTARA. Ganti dengan public/models/<id>.glb (otomatis dipakai bila ada).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Creature } from '../data/creatures';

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

/** Panjang 1 unit sepanjang z: kepala di -0.5, ekor di +0.5. */
function body(creature: Creature): THREE.Group {
  const g = new THREE.Group();
  const tailOnly = creature.category === 'mermaid';
  const slim = creature.category === 'monster' ? 0.55 : 1;
  const skin = new THREE.MeshPhysicalMaterial({
    map: scaleTexture(creature.color), roughness: 0.22, metalness: 0.45, clearcoat: 1, side: THREE.DoubleSide,
  });
  const finMat = new THREE.MeshPhysicalMaterial({
    color: creature.color, roughness: 0.15, transparent: true, opacity: 0.6, side: THREE.DoubleSide,
  });
  const profile = (u: number) => tailOnly
    ? 0.11 * Math.pow(1 - u, 0.8) + 0.018
    : slim * 0.14 * Math.pow(Math.sin(Math.PI * Math.min(0.96, 0.06 + u * 0.9)), 0.8);
  const radial = 40, rows = 64;
  const geo = new THREE.CylinderGeometry(1, 1, 1, radial, rows, true);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = 0.5 - pos.getY(i); // 0 kepala, 1 ekor
    const r = profile(u);
    pos.setXYZ(i, pos.getX(i) * r * 0.65, pos.getZ(i) * r, u - 0.5);
  }
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, skin));

  g.add(fin(tailOnly
    ? [[0.44, 0], [0.62, 0.22], [0.82, 0.3], [0.68, 0.08], [0.6, 0], [0.68, -0.08], [0.82, -0.3], [0.62, -0.22]]
    : [[0.4, 0], [0.64, 0.17], [0.56, 0], [0.64, -0.17]], finMat));
  if (!tailOnly) {
    g.add(fin([[-0.18, 0.11 * slim], [0.02, 0.27 * slim], [0.16, 0.09 * slim]], finMat));
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#080808', roughness: 0.05, metalness: 0.6 });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 14), eyeMat);
      eye.position.set(side * profile(0.14) * 0.62, 0.025, -0.36);
      g.add(eye);
    }
  }
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.userData.base = Float32Array.from(o.geometry.attributes.position.array);
  });
  return g;
}

export class CreatureModel {
  readonly group = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private placeholder: THREE.Group | null;
  private disposed = false;

  constructor(creature: Creature, length: number) {
    this.placeholder = body(creature);
    this.group.add(this.placeholder);
    this.group.scale.setScalar(Math.min(length, 3.2));
    new GLTFLoader().load(
      `./models/${creature.id}.glb`,
      (gltf) => {
        if (this.disposed) return;
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const size = box.getSize(new THREE.Vector3());
        const k = 1 / Math.max(size.x, size.y, size.z);
        gltf.scene.scale.setScalar(k);
        gltf.scene.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-k);
        this.group.remove(this.placeholder!);
        this.placeholder = null;
        this.group.add(gltf.scene);
        if (gltf.animations[0]) {
          this.mixer = new THREE.AnimationMixer(gltf.scene);
          this.mixer.clipAction(gltf.animations[0]).play();
        }
      },
      undefined,
      () => undefined, // belum ada GLB: tetap pakai model sementara
    );
  }

  update(dt: number, time: number): void {
    this.mixer?.update(dt);
    // kibasan: gelombang merambat ke ekor
    this.placeholder?.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.userData.base) return;
      const base = o.userData.base as Float32Array;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const z = base[i * 3 + 2] + o.position.z;
        const amp = Math.pow(Math.max(0, z + 0.5), 2) * 0.12;
        pos.setX(i, base[i * 3] + Math.sin(time * 9 - z * 6) * amp);
      }
      pos.needsUpdate = true;
    });
  }

  dispose(): void {
    this.disposed = true;
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const mat = o.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.dispose();
    });
  }
}
