// Adegan bawah laut: latar lukisan dengan paralaks, sinar, gelembung, dan tangkapan yang berenang.
import * as THREE from 'three';
import type { CreatureModel } from './creatureModel';
import type { GyroSystem } from './GyroSystem';

const QUAD_VERT = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.999, 1.0); }`;

const BACK_FRAG = `uniform sampler2D uMap;
uniform float uTime;
uniform float uAspect;
uniform vec2 uTilt;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  const float IMAGE = 2.235; // lebar / tinggi gambar
  vec2 cover = uAspect > IMAGE ? vec2(1.0, IMAGE / uAspect) : vec2(uAspect / IMAGE, 1.0);
  vec2 uv = (vUv - 0.5) * cover / 1.1 + 0.5;
  // paralaks: karang depan (tepi & bawah) bergeser lebih banyak daripada kejauhan
  float depth = 0.5 + 0.9 * max(smoothstep(0.18, 0.5, abs(vUv.x - 0.5)), smoothstep(0.5, 0.0, vUv.y) * 0.6);
  uv += uTilt * vec2(0.022, 0.018) * depth;
  uv.x += sin(uv.y * 24.0 + uTime * 1.3) * 0.0016 + sin(uv.y * 61.0 - uTime * 2.1) * 0.0006;
  uv.y += sin(uv.x * 19.0 + uTime * 1.1) * 0.0012;
  // rumput laut di tepi ikut melambai
  float edge = smoothstep(0.28, 0.5, abs(uv.x - 0.5)) * smoothstep(0.02, 0.45, uv.y) * smoothstep(0.75, 0.45, uv.y);
  uv.x += sin(uTime * 1.5 + uv.y * 11.0 + uv.x * 5.0) * 0.005 * edge;
  vec3 col = texture2D(uMap, uv).rgb;
  // kaustik bergerak di pasir
  float c = 1.0 - abs(noise(uv * vec2(26.0, 58.0) + vec2(uTime * 0.45, uTime * 0.2)) - noise(uv * vec2(31.0, 66.0) - vec2(uTime * 0.35, 0.0)));
  float sand = smoothstep(0.34, 0.12, uv.y) * smoothstep(0.42, 0.18, abs(uv.x - 0.55));
  col += vec3(0.35, 0.7, 0.8) * pow(c, 9.0) * sand * 0.45;
  // kilau permukaan
  float top = smoothstep(0.82, 1.0, uv.y);
  col += vec3(0.6, 0.85, 1.0) * pow(noise(uv * vec2(34.0, 70.0) + uTime * 0.9), 5.0) * top * 0.6;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const RAYS_FRAG = `uniform float uTime;
uniform float uAspect;
uniform vec2 uTilt;
varying vec2 vUv;
float hash(float p) { return fract(sin(p * 127.1) * 43758.5453); }
float noise(float p) { float i = floor(p), f = fract(p); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
void main() {
  vec2 d = vUv - vec2(0.33 - uTilt.x * 0.03, 1.18);
  d.x *= uAspect;
  float a = atan(d.x, -d.y);
  float beam = noise(a * 14.0 + uTime * 0.35) * noise(a * 31.0 - uTime * 0.5);
  float fade = exp(-length(d) * 1.35) * smoothstep(1.25, 0.2, abs(a));
  vec3 col = vec3(0.55, 0.88, 1.0) * beam * fade * 1.15;
  col += vec3(0.8, 0.95, 1.0) * exp(-length(d - vec2(0.0, -0.2)) * 5.0) * 0.18;
  // vinyet sinematik tipis
  vec2 q = vUv - 0.5;
  float shade = smoothstep(0.35, 0.75, length(q)) * 0.35;
  gl_FragColor = vec4(col * (1.0 - shade), shade);
}`;

const BUBBLE_VERT = `attribute float aSize;
uniform float uScale;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const BUBBLE_FRAG = `void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float rim = smoothstep(0.55, 0.95, r) * smoothstep(1.0, 0.92, r);
  float glint = smoothstep(0.3, 0.0, length(p - vec2(-0.35, -0.35)));
  gl_FragColor = vec4(vec3(0.85, 0.97, 1.0), rim * 0.85 + glint * 0.9 + 0.06);
}`;

const BUBBLES = 220;

export class UnderwaterScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100);
  private uniforms = {
    uMap: { value: null as THREE.Texture | null }, uTime: { value: 0 },
    uAspect: { value: 16 / 9 }, uTilt: { value: new THREE.Vector2() }, uScale: { value: 500 },
  };
  private bubbles: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private heading = Math.PI / 2;
  private swim = 0;
  private burst = 0;

  constructor() {
    const map = new THREE.TextureLoader().load('./img/underwater.webp');
    map.colorSpace = THREE.SRGBColorSpace;
    this.uniforms.uMap.value = map;

    const quad = (frag: string, order: number, additive: boolean) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT, fragmentShader: frag, uniforms: this.uniforms,
        depthTest: false, depthWrite: false,
        // sinar ditambahkan, tepi layar digelapkan sebesar alpha
        ...(additive ? { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {}),
      }));
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.scene.add(mesh);
    };
    quad(BACK_FRAG, -10, false);
    quad(RAYS_FRAG, -5, true); // sinar di belakang tangkapan agar tidak memudarkannya

    const pos = new Float32Array(BUBBLES * 3);
    const size = new Float32Array(BUBBLES);
    for (let i = 0; i < BUBBLES; i++) {
      pos.set([(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 9, (Math.random() - 0.7) * 8], i * 3);
      size[i] = 0.02 + Math.pow(Math.random(), 3) * 0.09;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.bubbles = new THREE.Points(geo, new THREE.ShaderMaterial({
      vertexShader: BUBBLE_VERT, fragmentShader: BUBBLE_FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false,
    }));
    this.bubbles.frustumCulled = false;

    this.line = new THREE.Line(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3)),
      new THREE.LineBasicMaterial({ color: '#e8f8ff', transparent: true, opacity: 0.75 }));
    this.line.frustumCulled = false;

    const front = new THREE.DirectionalLight('#fff1e0', 1.5); // cahaya depan agar tangkapan menonjol
    front.position.set(1, 1.5, 6);
    this.scene.add(front);
    const sun = new THREE.DirectionalLight('#dff6ff', 2.6);
    sun.position.set(-2, 6, 3);
    const rim = new THREE.DirectionalLight('#48c8ff', 1.4);
    rim.position.set(4, 1, -3);
    this.scene.add(this.bubbles, this.line, sun, rim, new THREE.HemisphereLight('#aee6ff', '#1c5566', 2.2));
    this.scene.fog = new THREE.Fog('#1178b8', 9, 30);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.uniforms.uAspect.value = width / height;
    this.uniforms.uScale.value = height;
  }

  /** Gerakkan tangkapan berenang melawan tarikan senar. */
  update(dt: number, time: number, model: CreatureModel, surging: boolean, tension: number, gyro: GyroSystem): void {
    this.uniforms.uTime.value = time;
    this.uniforms.uTilt.value.set(gyro.x, -gyro.y);
    this.swim += dt * (surging ? 1.5 : 0.65);
    const t = this.swim;
    const len = model.length;
    const g = model.group;
    if (g.parent !== this.scene) this.scene.add(g);

    const next = (s: number) => new THREE.Vector3(Math.sin(s) * len * 0.65, Math.sin(s * 1.9) * 0.35 - 0.15, Math.cos(s) * len * 0.2);
    const at = next(t);
    const dir = next(t + 0.05).sub(at).normalize();
    if (model.isMermaid) {
      // badan searah renang, diputar pada sumbunya agar wajah menghadap kamera
      g.rotation.set(1.3 - dir.y * 0.8, Math.atan2(dir.x, dir.z), 0, 'YXZ');
      g.rotateY(-THREE.MathUtils.clamp(dir.x * 2.5, -1, 1) * 1.15 + Math.sin(t * 1.3) * 0.25);
    }
    else g.rotation.set(dir.y * 0.8, Math.atan2(-dir.x, -dir.z), Math.sin(t * 3) * (surging ? 0.25 : 0.08), 'YXZ');
    g.position.copy(at);
    model.update(time, surging ? 1.25 : 0.75, 'swim');

    // senar dari permukaan ke mulut
    const mouth = at.clone().addScaledVector(dir, len * 0.42);
    const top = new THREE.Vector3(at.x * 0.3 - 1, 5.5, -1);
    const line = this.line.geometry.attributes.position;
    const wobble = Math.min(tension, 100) / 100;
    for (let i = 0; i < 16; i++) {
      const k = i / 15;
      const p = top.clone().lerp(mouth, k);
      p.x += Math.sin(k * Math.PI) * (0.35 * (1 - wobble) + Math.sin(time * 40 + k * 9) * 0.02 * wobble);
      line.setXYZ(i, p.x, p.y, p.z);
    }
    line.needsUpdate = true;

    // gelembung naik; saat meronta lebih banyak keluar dari badan
    const pos = this.bubbles.geometry.attributes.position;
    const size = this.bubbles.geometry.attributes.aSize;
    for (let i = 0; i < BUBBLES; i++) {
      let y = pos.getY(i) + dt * (0.25 + size.getX(i) * 6);
      if (y > 4.5) y = -4.5;
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) + Math.sin(time * 2 + i) * dt * 0.08);
    }
    this.burst += dt * (surging ? 90 : 14);
    for (; this.burst >= 1; this.burst--) {
      const i = Math.floor(Math.random() * BUBBLES);
      pos.setXYZ(i, at.x - dir.x * len * 0.4 + (Math.random() - 0.5) * 0.5, at.y + (Math.random() - 0.5) * 0.4, at.z + (Math.random() - 0.5) * 0.4);
    }
    pos.needsUpdate = true;

    const dist = 1.6 + len * 1.15;
    this.camera.position.set(at.x * 0.35 + Math.sin(time * 0.3) * 0.5 + gyro.x * 0.55, 0.1 - gyro.y * 0.35 + Math.sin(time * 0.5) * 0.12, dist);
    this.camera.lookAt(at.x * 0.65, at.y * 0.6, 0);
  }

  dispose(): void {
    this.uniforms.uMap.value?.dispose();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
  }
}
