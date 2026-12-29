import * as THREE from 'three';
import vert from '../shaders/sky.vert?raw';
import nightFrag from '../shaders/sky.frag?raw';
import dayFrag from '../shaders/sky_day.frag?raw';
import swampFrag from '../shaders/sky_swamp.frag?raw';
import { THEME } from './theme';
import type { Place } from '../data/creatures';

export class SkySystem {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private birds: THREE.Sprite[] = [];
  private frames: THREE.CanvasTexture[] = [0.9, 0.35, -0.45, 0.1].map((lift) => birdTexture(lift, THEME.day.bird));
  private texture: THREE.Texture;
  private textures = new Map<string, THREE.Texture>();
  private birdsOn = true;

  /** Dipanggil setelah gambar langit selesai dimuat. */
  onReady: () => void = () => undefined;

  constructor(sunDir: THREE.Vector3) {
    this.texture = this.panorama('sky');
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(900, 48, 32),
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: dayFrag,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 }, uSunDir: { value: sunDir }, uSky: { value: this.texture },
          uSunAz: { value: Math.atan2(sunDir.x, -sunDir.z) }, uSunU: { value: THEME.day.sunU }, uShift: { value: 0 },
          uSkyV: { value: 0.4 },
          uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() }, uEnv: { value: 0 },
        },
      }),
    );
    for (let i = 0; i < 7; i++) {
      const bird = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.frames[0], transparent: true, depthWrite: false, fog: false }));
      this.birds.push(bird);
      this.mesh.add(bird);
    }
  }

  /** Gambar langit dimuat saat pertama kali dipakai. */
  private panorama(name: string): THREE.Texture {
    let t = this.textures.get(name);
    if (!t) {
      t = new THREE.TextureLoader().load(`./img/${name}.webp`, () => this.onReady());
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearFilter; // tanpa mipmap: tidak ada garis sambungan
      t.generateMipmaps = false;
      this.textures.set(name, t);
    }
    return t;
  }

  setPlace(place: Place): void {
    const t = THEME[place];
    const m = this.mesh.material;
    m.fragmentShader = { day: dayFrag, night: nightFrag, swamp: swampFrag }[place];
    this.texture = m.uniforms.uSky.value = this.panorama(place === 'swamp' ? 'sky_swamp' : 'sky');
    m.uniforms.uSunU.value = t.sunU;
    m.uniforms.uSkyV.value = t.skyV;
    m.uniforms.uHorizon.value.set(t.horizon);
    m.uniforms.uZenith.value.set(t.zenith);
    m.needsUpdate = true;
    this.birdsOn = t.birds;
    this.birds.forEach((b) => (b.visible = t.birds));
    this.frames.forEach((f) => f.dispose());
    this.frames = [0.9, 0.35, -0.45, 0.1].map((lift) => birdTexture(lift, t.bird));
  }

  get map(): THREE.Texture {
    return this.texture;
  }

  /** Cahaya lingkungan dari langit: pantulan dan cahaya isian semua material PBR. */
  environment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const scene = new THREE.Scene();
    const dome = new THREE.Mesh(this.mesh.geometry, this.mesh.material);
    scene.add(dome);
    this.mesh.material.uniforms.uEnv.value = 1;
    const target = pmrem.fromScene(scene, 0, 1, 1200);
    this.mesh.material.uniforms.uEnv.value = 0;
    pmrem.dispose();
    return target;
  }

  update(time: number, center: THREE.Vector3, shift: number): void {
    this.mesh.position.copy(center);
    this.mesh.material.uniforms.uTime.value = time;
    this.mesh.material.uniforms.uShift.value = shift;
    this.birds.forEach((b, i) => {
      // tiap burung berputar pelan dengan jari-jari dan tinggi sendiri
      const a = time * (0.035 + (i % 3) * 0.008) + i * 1.9;
      const radius = 120 + (i % 4) * 32;
      b.position.set(Math.sin(a) * radius, 17 + (i % 3) * 8 + Math.sin(time * 0.6 + i) * 3, -Math.cos(a) * radius);
      const size = 9 + (i % 3) * 2.2;
      b.scale.set(size, size * 0.5, 1);
      b.material.map = this.frames[Math.floor(time * (6 + (i % 2)) + i) % this.frames.length];
    });
  }

  dispose(): void {
    this.textures.forEach((t) => t.dispose());
    this.frames.forEach((f) => f.dispose());
    this.birds.forEach((b) => b.material.dispose());
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Camar dilihat dari jauh; lift = posisi ujung sayap (positif = ke atas). */
function birdTexture(lift: number, colors: readonly string[]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(64, 34);
    ctx.scale(side, 1);
    ctx.fillStyle = colors[0];
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.quadraticCurveTo(26, -8 - lift * 24, 60, -lift * 26);
    ctx.quadraticCurveTo(28, 2 - lift * 14, 0, 5);
    ctx.fill();
    ctx.fillStyle = colors[1];
    ctx.beginPath();
    ctx.moveTo(60, -lift * 26);
    ctx.lineTo(45, -lift * 23 - 4);
    ctx.lineTo(46, -lift * 20 + 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = colors[2];
  ctx.beginPath();
  ctx.ellipse(64, 35, 5, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
