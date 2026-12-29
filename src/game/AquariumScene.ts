// Aquarium koleksi: satu tangkapan berenang santai di dalam tangki berpasir.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Creature } from '../data/creatures';
import { CreatureModel } from './creatureModel';
import { DEFAULT_SWIM, SWIM, type Swim } from '../data/swim';

// riak cahaya di pasir dan batu
const CAUSTIC = `
float caustic(vec2 p, float t) {
  vec2 i = p;
  float c = 1.0;
  for (int n = 0; n < 4; n++) {
    float a = t * (1.0 - 3.5 / float(n + 1));
    i = p + vec2(cos(a - i.x) + sin(a + i.y), sin(a - i.y) + cos(a + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + a) / 0.005), p.y / (cos(i.y + a) / 0.005)));
  }
  c = 1.17 - pow(c / 4.0, 1.4);
  return pow(abs(c), 8.0);
}`;

/** Tekstur gradasi kecil: tegak, melintang, atau bundar. */
function gradient(stops: [number, string][], w: number, h: number, round = false, across = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const g = round ? ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    : ctx.createLinearGradient(0, 0, across ? w : 0, across ? 0 : h);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export class AquariumScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
  private model: CreatureModel | null = null;
  private time = { value: 0 };
  private clock = 0;
  private angle = 0;
  private swim: Swim = DEFAULT_SWIM;
  private beat = 0; // jam kibasan, melaju sesuai gaya renang
  private aim = new THREE.Vector3();
  private drag: number | null = null;
  private look = 0;
  private bubbles: THREE.Points;
  private weeds: THREE.Mesh[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    const water = new THREE.Color('#0a3a52');
    this.scene.background = gradient([[0, '#4fb6c8'], [0.3, '#17677f'], [0.62, '#0a3a52'], [1, '#0a3a52']], 4, 256);
    this.scene.fog = new THREE.Fog(water, 7, 20);
    const sun = new THREE.DirectionalLight('#dff4ff', 2.4);
    sun.position.set(1, 6, 3);
    const front = new THREE.DirectionalLight('#bfe0ff', 1.4);
    front.position.set(-2, 1, 6);
    const rim = new THREE.DirectionalLight('#4fe8d0', 1.6);
    rim.position.set(3, 2, -5);
    this.scene.add(sun, front, rim, new THREE.HemisphereLight('#8fd0e8', '#3a3020', 1.6));

    const lit = (material: THREE.MeshStandardMaterial) => {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = this.time;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
          .replace('#include <fog_vertex>', '#include <fog_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying vec3 vAt;\nuniform float uTime;${CAUSTIC}`)
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.35, 0.75, 0.8) * clamp(caustic(mod(vAt.xz * 1.6, 6.2831) - 250.0, uTime * 0.5), 0.0, 1.0) * 0.4;');
      };
      return material;
    };

    const sandGeo = new THREE.PlaneGeometry(40, 24, 120, 72).rotateX(-Math.PI / 2);
    const p = sandGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 1.3) * 0.08 + Math.sin(p.getZ(i) * 2.1 + p.getX(i)) * 0.06);
    sandGeo.computeVertexNormals();
    const sand = new THREE.Mesh(sandGeo, lit(new THREE.MeshStandardMaterial({ color: '#8d7a58', roughness: 0.95 })));
    sand.position.y = -2.4;
    this.scene.add(sand);

    const rock = lit(new THREE.MeshStandardMaterial({ color: '#3c4a52', roughness: 0.9, }));
    // titik digabung dulu agar permukaan batu halus, tidak bersegi
    const raw = new THREE.IcosahedronGeometry(1, 24);
    raw.deleteAttribute('normal');
    raw.deleteAttribute('uv');
    const rockGeo = mergeVertices(raw);
    raw.dispose();
    const r = rockGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < r.count; i++) {
      v.fromBufferAttribute(r, i);
      v.multiplyScalar(1 + Math.sin(v.x * 4) * Math.sin(v.y * 3 + 1) * Math.sin(v.z * 5 + 2) * 0.24
        + Math.sin(v.x * 13 + v.y * 7) * Math.sin(v.z * 11 - v.y * 9) * 0.05);
      r.setXYZ(i, v.x, v.y, v.z);
    }
    rockGeo.computeVertexNormals();
    for (const [x, z, s] of [[-4.6, -2.6, 1.3], [-3.3, -3.4, 0.8], [4.4, -3, 1.6], [5.6, -1.4, 0.7], [1.2, -5, 1]]) {
      const m = new THREE.Mesh(rockGeo, rock);
      m.position.set(x, -2.4 + s * 0.35, z);
      m.scale.set(s, s * 0.75, s);
      m.rotation.y = x * 2;
      this.scene.add(m);
    }

    const leaf = new THREE.MeshStandardMaterial({ color: '#1f6b45', roughness: 0.7, side: THREE.DoubleSide });
    for (let i = 0; i < 46; i++) {
      const h = 0.7 + Math.random() * 1.9;
      const geo = new THREE.PlaneGeometry(0.2, h, 1, 12).translate(0, h / 2, 0);
      const g = geo.attributes.position;
      for (let j = 0; j < g.count; j++) {
        const k = g.getY(j) / h;
        g.setX(j, g.getX(j) * (1 - k * 0.8) + Math.sin(k * 5 + i) * 0.1 * k);
      }
      geo.computeVertexNormals();
      const weed = new THREE.Mesh(geo, leaf);
      const side = i % 2 ? 1 : -1;
      weed.position.set(side * (2.6 + Math.random() * 3.4), -2.45, -1 - Math.random() * 4);
      weed.rotation.y = Math.random() * 3;
      this.weeds.push(weed);
      this.scene.add(weed);
    }

    const pos = new Float32Array(140 * 3);
    for (let i = 0; i < 140; i++) pos.set([(Math.random() - 0.5) * 12, Math.random() * 6 - 2.4, -Math.random() * 5 + 1], i * 3);
    this.bubbles = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)),
      new THREE.PointsMaterial({
        color: '#cdefff', size: 0.09, transparent: true, opacity: 0.7, depthWrite: false,
        map: gradient([[0, '#ffffff22'], [0.6, '#ffffff33'], [0.82, '#ffffffff'], [1, '#ffffff00']], 64, 64, true),
      }));
    this.bubbles.frustumCulled = false;
    this.scene.add(this.bubbles);

    // berkas cahaya dari permukaan
    const beam = new THREE.MeshBasicMaterial({
      map: gradient([[0, '#00000000'], [0.5, '#6fd8e855'], [1, '#00000000']], 64, 4, false, true),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.45,
    });
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5 + (i % 3) * 0.4, 10), beam);
      m.position.set(-4.5 + i * 2.2, 1.6, -3.5 - (i % 2));
      m.rotation.z = 0.28;
      this.scene.add(m);
    }

    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
  }

  get active(): boolean {
    return !!this.model;
  }

  private down = (e: PointerEvent) => { if (this.model) this.drag = e.clientX; };
  private up = () => { this.drag = null; };
  private move = (e: PointerEvent) => {
    if (this.drag === null) return;
    this.look = THREE.MathUtils.clamp(this.look - (e.clientX - this.drag) * 0.005, -0.9, 0.9);
    this.drag = e.clientX;
  };

  show(creature: Creature | null): void {
    this.model?.dispose();
    this.model = null;
    this.look = 0;
    if (!creature) return;
    // ukuran di layar mengikuti besar aslinya, tetapi tetap muat di tangki
    const size = THREE.MathUtils.clamp(1.8 + creature.length[1] * 0.35, 2.1, 3.6);
    this.model = new CreatureModel(creature, size, true);
    this.angle = 0;
    this.beat = 0;
    this.aim.set(0, 0, 0);
    this.swim = SWIM[creature.model!] ?? DEFAULT_SWIM;
    this.scene.add(this.model.group);
  }

  update(dt: number): void {
    const model = this.model;
    if (!model) return;
    const t = (this.clock += dt);
    this.time.value = t;
    const swim = this.swim;
    // lesatan: diam-diam biasa, sesekali menghentak cepat
    const kick = swim.burst ? Math.pow(Math.max(0, Math.sin(t * (swim.every ?? 1.5))), 6) : 0;
    const rush = 1 + (swim.burst ?? 0) * kick;
    this.angle += dt * swim.speed * rush;
    this.beat += dt * swim.tempo * (1 + Math.min(swim.burst ?? 0, 2) * kick * 0.4);
    // lintasan lonjong: menyamping, berbalik, mendekat dan menjauh
    const radius = swim.radius ?? 1;
    const path = (a: number) => new THREE.Vector3(Math.sin(a) * 2.3 * radius,
      swim.floor ?? -0.15 + Math.sin(a * 2.3) * 0.3, Math.cos(a) * 1.25 * radius - 0.6);
    const at = path(this.angle);
    const dir = path(this.angle + 0.05).sub(at).normalize();
    const pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    const g = model.group;
    g.position.copy(at);
    if (swim.bob) g.position.y += Math.sin(t * (swim.every ?? 1.4)) * swim.bob;
    if (swim.front) {
      g.rotation.set(0, Math.PI + Math.sin(this.angle * 2) * 0.55, Math.sin(this.angle * 3) * 0.08, 'YXZ');
    } else if (model.isMermaid) {
      g.rotation.set(Math.PI / 2 - pitch - 0.35, Math.atan2(dir.x, dir.z), 0, 'YXZ');
      g.rotateY(-THREE.MathUtils.clamp(dir.x * 1.6, -1, 1) * 1.15);
    } else {
      g.rotation.set(pitch, Math.atan2(-dir.x, -dir.z), 0, 'YXZ');
    }
    model.update(this.beat, swim.power * (1 + kick * 0.35), 'swim');

    const pos = this.bubbles.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) + dt * (0.35 + (i % 7) * 0.05);
      pos.setY(i, y > 3.6 ? -2.4 : y);
    }
    pos.needsUpdate = true;
    this.weeds.forEach((w, i) => { w.rotation.z = Math.sin(t * 0.9 + i) * 0.13; });

    this.camera.position.set(Math.sin(this.look) * 5.2, 0.35, Math.cos(this.look) * 5.2 - 0.6);
    // kamera mengikuti dengan lembut agar lesatan cepat terasa
    this.aim.lerp(new THREE.Vector3(at.x * 0.35, at.y * 0.4 - 0.2, -0.6), 1 - Math.exp(-dt * 3));
    this.camera.lookAt(this.aim);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.show(null);
    this.canvas.removeEventListener('pointerdown', this.down);
    this.canvas.removeEventListener('pointermove', this.move);
    this.canvas.removeEventListener('pointerup', this.up);
    this.canvas.removeEventListener('pointercancel', this.up);
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
  }
}
