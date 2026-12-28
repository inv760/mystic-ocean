import * as THREE from 'three';

const MAX = 2200; // pool tetap, tanpa alokasi saat bermain

class Pool {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private pos = new Float32Array(MAX * 3).fill(-100);
  private vel = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX);
  private next = 0;

  constructor(map: THREE.Texture, size: number, opacity: number, private gravity: number) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ size, map, opacity: opacity * 0.6, color: '#7f9db0', transparent: true, depthWrite: false }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
  }

  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number): void {
    const i = this.next = (this.next + 1) % MAX;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.life[i] = life;
  }

  update(dt: number): void {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= this.gravity * dt;
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt;
      if (this.life[i] <= 0) this.pos[i * 3 + 1] = -100;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}

/** Cipratan: butiran air halus, gumpalan besar, dan kabut tipis. */
export class SplashSystem {
  readonly points = new THREE.Group();
  private map: THREE.CanvasTexture;
  private drops: Pool;
  private blobs: Pool;
  private mist: Pool;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(225,244,255,0.75)');
    g.addColorStop(1, 'rgba(225,244,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    this.map = new THREE.CanvasTexture(canvas);
    this.drops = new Pool(this.map, 0.07, 0.95, 9.8);
    this.blobs = new Pool(this.map, 0.2, 0.75, 9.8);
    this.mist = new Pool(this.map, 0.9, 0.16, 1.5);
    this.points.add(this.drops.points, this.blobs.points, this.mist.points);
  }

  emit(at: THREE.Vector3, count: number, spread: number, up: number): void {
    for (let n = 0; n < count; n++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * spread;
      const x = at.x + Math.cos(a) * r * 0.25, z = at.z + Math.sin(a) * r * 0.25;
      this.drops.add(x, at.y, z, Math.cos(a) * r, up * (0.35 + Math.random() * 0.75), Math.sin(a) * r, 1.8);
      if (n % 5 === 0) this.blobs.add(x, at.y, z, Math.cos(a) * r * 0.5, up * (0.2 + Math.random() * 0.5), Math.sin(a) * r * 0.5, 1.2);
      if (n % 14 === 0 && up > 3) this.mist.add(x, at.y + 0.2, z, Math.cos(a) * r * 0.7, Math.random() * 1.4, Math.sin(a) * r * 0.7, 1.5);
    }
  }

  /** Malam: air lebih redup dan kebiruan. */
  tint(color: string, strength: number): void {
    const sizes = [0.95, 0.75, 0.16];
    [this.drops, this.blobs, this.mist].forEach((p, i) => {
      p.points.material.color.set(color);
      p.points.material.opacity = sizes[i] * strength;
    });
  }

  /** Satu tetes air jatuh dari kulit. */
  drip(x: number, y: number, z: number, big: boolean): void {
    (big ? this.blobs : this.drops).add(x, y, z, (Math.random() - 0.5) * 0.15, -Math.random() * 0.8, (Math.random() - 0.5) * 0.15, 1.1);
  }

  update(dt: number): void {
    this.drops.update(dt);
    this.blobs.update(dt);
    this.mist.update(dt);
  }

  dispose(): void {
    this.drops.dispose();
    this.blobs.dispose();
    this.mist.dispose();
    this.map.dispose();
  }
}
