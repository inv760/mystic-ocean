import * as THREE from 'three';

const MAX = 900; // pool tetap, tanpa alokasi saat bermain

export class SplashSystem {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private pos = new Float32Array(MAX * 3).fill(-100);
  private vel = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX);
  private next = 0;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(220,240,255,0.7)');
    g.addColorStop(1, 'rgba(220,240,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.09, map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
  }

  emit(at: THREE.Vector3, count: number, spread: number, up: number): void {
    for (let n = 0; n < count; n++) {
      const i = this.next = (this.next + 1) % MAX;
      const a = Math.random() * Math.PI * 2, r = Math.random() * spread;
      this.pos.set([at.x + Math.cos(a) * r * 0.25, at.y, at.z + Math.sin(a) * r * 0.25], i * 3);
      this.vel.set([Math.cos(a) * r, up * (0.35 + Math.random() * 0.65), Math.sin(a) * r], i * 3);
      this.life[i] = 1.6;
    }
  }

  update(dt: number): void {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= 9.8 * dt;
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt;
      if (this.life[i] <= 0) this.pos[i * 3 + 1] = -100;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.points.material.map?.dispose();
    this.points.material.dispose();
  }
}
