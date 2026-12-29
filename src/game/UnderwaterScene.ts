// Adegan bawah laut: latar lukisan dengan paralaks, sinar, gelembung, dan tangkapan yang berenang.
import * as THREE from 'three';
import { THEME } from './theme';
import type { Place } from '../data/creatures';
import type { CreatureModel } from './creatureModel';
import type { GyroSystem } from './GyroSystem';

const QUAD_VERT = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.999, 1.0); }`;

const BACK_FRAG = `uniform sampler2D uMap;
uniform float uTime;
uniform float uAspect;
uniform vec2 uTilt;
uniform vec2 uPan;       // geseran kamera yang mengikuti tangkapan
uniform float uNight;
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
  vec2 uv = (vUv - 0.5) * cover / 1.18 + 0.5;
  uv += uPan; // latar berulang cermin, jadi kamera bisa terus bergeser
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
  if (uNight > 0.5) {
  // malam di kedalaman: nyaris hitam kehijauan, hanya sisa cahaya bulan dari atas
  float l = dot(col, vec3(0.3, 0.6, 0.1));
  col = vec3(0.006, 0.024, 0.032) + vec3(0.06, 0.2, 0.21) * pow(l, 1.7) * (0.45 + 0.75 * smoothstep(0.0, 1.0, vUv.y));
  // bayangan sesuatu yang sangat besar melintas jauh di belakang
  float t = mod(uTime * 0.035, 2.4) - 0.7;
  vec2 q = (vUv - vec2(t, 0.56 + sin(uTime * 0.13) * 0.06)) * vec2(uAspect, 1.0);
  q.y += sin(q.x * 5.0 - uTime * 0.8) * 0.035 * smoothstep(0.1, -0.5, q.x);
  float body = length(q * vec2(1.0, 3.4 + max(-q.x, 0.0) * 6.0));
  col *= 1.0 - (1.0 - smoothstep(0.22, 0.5, body)) * 0.6;
  // sepasang mata bercahaya yang muncul, berkedip, lalu hilang
  for (int i = 0; i < 3; i++) {
    float period = 7.0 + float(i) * 3.3;
    float turn = floor(uTime / period) + float(i) * 17.0;
    float life = fract(uTime / period);
    vec2 at = vec2(0.08 + 0.84 * hash(vec2(turn, 1.3)), 0.22 + 0.55 * hash(vec2(turn, 8.9)));
    vec2 e = (vUv - at - uTilt * 0.01) * vec2(uAspect, 1.0);
    float gap = 0.016 + 0.014 * hash(vec2(turn, 4.2));
    float open = smoothstep(0.15, 0.3, life) * smoothstep(0.85, 0.7, life) * step(0.015, abs(life - 0.55));
    vec2 lid = vec2(1.0, 1.9);
    float eye = max(exp(-length((e - vec2(gap, 0.0)) * lid) * 420.0), exp(-length((e + vec2(gap, 0.0)) * lid) * 420.0));
    col += mix(vec3(0.5, 0.9, 0.35), vec3(0.9, 0.25, 0.12), step(0.7, hash(vec2(turn, 6.1)))) * eye * open * 1.6;
  }
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const RAYS_FRAG = `uniform float uNight;
uniform float uTime;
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
  vec3 col = mix(vec3(0.55, 0.88, 1.0) * 1.15, vec3(0.16, 0.4, 0.42) * 0.55, uNight) * beam * fade;
  col += mix(vec3(0.8, 0.95, 1.0) * 0.18, vec3(0.4, 0.6, 0.55) * 0.08, uNight) * exp(-length(d - vec2(0.0, -0.2)) * 5.0);
  // vinyet sinematik tipis
  vec2 q = vUv - 0.5;
  float shade = smoothstep(mix(0.35, 0.2, uNight), 0.75, length(q)) * mix(0.35, 0.75, uNight);
  gl_FragColor = vec4(col * (1.0 - shade), shade);
}`;

const BUBBLE_VERT = `attribute float aSize;
uniform float uScale;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const BUBBLE_FRAG = `uniform float uNight;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float rim = smoothstep(0.55, 0.95, r) * smoothstep(1.0, 0.92, r);
  float glint = smoothstep(0.3, 0.0, length(p - vec2(-0.35, -0.35)));
  gl_FragColor = vec4(mix(vec3(0.85, 0.97, 1.0), vec3(0.35, 0.62, 0.66), uNight), (rim * 0.85 + glint * 0.9 + 0.06) * mix(1.0, 0.55, uNight));
}`;

// kabur gerak: piksel diambil berulang ke arah gerak, makin jauh makin samar (jejak di belakang)
const BLUR_FRAG = `uniform float uNight;
uniform sampler2D uLayer;
uniform vec2 uDir;
uniform float uTime;
varying vec2 vUv;
void main() {
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = 0; i < 20; i++) {
    float k = float(i) / 19.0;
    float w = 1.0 - k * 0.82;
    sum += texture2D(uLayer, vUv + uDir * k) * w;
    total += w;
  }
  // saat diam hasilnya tajam; saat melesat badan tetap terbaca dan berekor kabur
  vec4 c = mix(sum / total, texture2D(uLayer, vUv), 0.48);
  if (c.a < 0.003) discard;
  gl_FragColor = vec4(c.rgb / c.a, 1.0);
  // garis cahaya kaustik menari di badan, lebih kuat di dekat permukaan
  vec2 p = vUv * vec2(22.0, 12.0);
  float w = sin(p.x + uTime * 1.7 + sin(p.y * 1.3 + uTime)) + sin(p.y * 1.6 - uTime * 2.1 + sin(p.x * 0.9 - uTime * 1.2));
  float caustic = pow(1.0 - abs(w) * 0.5, 6.0);
  gl_FragColor.rgb *= 1.0 + mix(vec3(0.35, 0.75, 0.85), vec3(0.1, 0.35, 0.35), uNight) * caustic * (0.25 + vUv.y * 0.75);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * c.a, c.a);
}`;

const BUBBLES = 220;
/** Pindahkan titik yang tertinggal ke sisi seberang kamera. */
const wrap = (v: number, center: number, size: number) => v - Math.round((v - center) / size) * size;

export class UnderwaterScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100);
  private uniforms = {
    uMap: { value: null as THREE.Texture | null }, uTime: { value: 0 },
    uAspect: { value: 16 / 9 }, uTilt: { value: new THREE.Vector2() }, uScale: { value: 500 },
    uPan: { value: new THREE.Vector2() }, uNight: { value: 0 },
  };
  private lights: { front: THREE.DirectionalLight; sun: THREE.DirectionalLight; rim: THREE.DirectionalLight; hemi: THREE.HemisphereLight } | null = null;
  private fogRange = 16;
  private envLevel = 0.5;
  private bubbles: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private burst = 0;
  private snow: THREE.Points; // partikel halus melayang
  private back = new THREE.Scene(); // latar, sinar, gelembung, senar (selalu tajam)
  private fx = new THREE.Scene();   // lapisan tangkapan yang dikaburkan
  private layer = new THREE.WebGLRenderTarget(1280, 576, { type: THREE.HalfFloatType, samples: 4 });
  private blur = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT, fragmentShader: BLUR_FRAG, depthTest: false, depthWrite: false,
    uniforms: { uLayer: { value: null as THREE.Texture | null }, uDir: { value: new THREE.Vector2() }, uTime: { value: 0 }, uNight: { value: 0 } },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  private at = new THREE.Vector3();
  private goal = new THREE.Vector3();
  private velocity = new THREE.Vector3();
  private face = new THREE.Vector3(1, 0, 0);
  private swimClock = 0;
  private tempo = 1.2;
  private dash = 0;
  private side = 1;
  private follow = new THREE.Vector2(); // posisi kamera

  constructor() {
    this.uniforms.uMap.value = this.backdrop('underwater');

    const quad = (frag: string, order: number, additive: boolean) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT, fragmentShader: frag, uniforms: this.uniforms,
        depthTest: false, depthWrite: false,
        // sinar ditambahkan, tepi layar digelapkan sebesar alpha
        ...(additive ? { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {}),
      }));
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.back.add(mesh);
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

    const dust = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) dust.set([(Math.random() - 0.5) * 18, (Math.random() - 0.5) * 10, (Math.random() - 0.75) * 10], i * 3);
    this.snow = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dust, 3)),
      new THREE.PointsMaterial({ color: '#6fd8b8', size: 0.026, transparent: true, opacity: 0.6, depthWrite: false }));
    this.snow.frustumCulled = false;

    this.line = new THREE.Line(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3)),
      new THREE.LineBasicMaterial({ color: '#8fb8c0', transparent: true, opacity: 0.6 }));
    this.line.frustumCulled = false;

    const front = new THREE.DirectionalLight('#d4e8f4', 1.6); // cahaya depan agar tangkapan menonjol
    front.position.set(1, 1.5, 6);
    this.scene.add(front);
    const sun = new THREE.DirectionalLight('#9accda', 1.9);
    sun.position.set(-2, 6, 3);
    const rim = new THREE.DirectionalLight('#38e0b0', 2.2);
    rim.position.set(4, 1, -3);
    this.back.add(this.bubbles, this.line, this.snow);
    const hemi = new THREE.HemisphereLight('#5a9aaa', '#0a2028', 1.6);
    this.scene.add(sun, rim, hemi);
    this.lights = { front, sun, rim, hemi };
    this.blur.uniforms.uLayer.value = this.layer.texture;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blur);
    screen.frustumCulled = false;
    this.fx.add(screen);
    this.scene.fog = new THREE.Fog('#03141b', 3.5, 19);
  }

  private maps = new Map<string, THREE.Texture>();

  private backdrop(name: string): THREE.Texture {
    let map = this.maps.get(name);
    if (!map) {
      map = new THREE.TextureLoader().load(`./img/${name}.webp`);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = THREE.MirroredRepeatWrapping;
      this.maps.set(name, map);
    }
    return map;
  }

  setEnvironment(map: THREE.Texture): void {
    this.scene.environment = map;
    this.scene.environmentIntensity = this.envLevel;
  }

  setPlace(place: Place): void {
    const t = THEME[place], u = t.under, l = this.lights!;
    // rawa: lukisannya sudah gelap, jadi hanya sedikit sentuhan malam pada sinar dan tepi layar
    this.uniforms.uNight.value = this.blur.uniforms.uNight.value = place === 'swamp' ? 0.45 : t.night;
    this.uniforms.uMap.value = this.backdrop(place === 'swamp' ? 'underwater_swamp' : 'underwater');
    for (const key of ['front', 'sun', 'rim'] as const) {
      l[key].color.set(u[key][0]);
      l[key].intensity = u[key][1];
    }
    l.hemi.color.set(u.hemi[0]);
    l.hemi.groundColor.set(u.hemi[1]);
    l.hemi.intensity = u.hemi[2];
    (this.scene.fog as THREE.Fog).color.set(u.fog);
    this.fogRange = u.far;
    this.envLevel = this.scene.environmentIntensity = u.env;
    (this.snow.material as THREE.PointsMaterial).color.set(u.snow);
    this.line.material.color.set(u.line);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.uniforms.uAspect.value = width / height;
    this.uniforms.uScale.value = height;
    const k = Math.min(1, 1280 / width);
    this.layer.setSize(Math.round(width * k), Math.round(height * k));
  }

  /** Gerakkan tangkapan berenang melawan tarikan senar. */
  update(dt: number, time: number, model: CreatureModel, surging: boolean, tension: number, gyro: GyroSystem): void {
    this.uniforms.uTime.value = time;
    this.blur.uniforms.uTime.value = time;
    const dust = this.snow.geometry.attributes.position;
    for (let i = 0; i < dust.count; i++) {
      dust.setXY(i,
        wrap(dust.getX(i) + Math.sin(time * 0.3 + i) * dt * 0.05, this.follow.x, 18),
        wrap(dust.getY(i) - dt * 0.04, this.follow.y, 10));
    }
    dust.needsUpdate = true;
    this.uniforms.uTilt.value.set(gyro.x, -gyro.y);
    const len = model.length;
    const g = model.group;
    if (g.parent !== this.scene) {
      // baru tersangkut: mulai dari tengah
      this.scene.add(g);
      this.at.set(0, 0, 0);
      this.goal.set(0, 0, 0);
      this.follow.set(0, 0);
      this.dash = 0;
    }
    const big = Math.max(len, 1.1); // ikan kecil sedikit dibesarkan agar terlihat
    g.scale.setScalar(big);

    const dist = 2.3 + big * 0.95; // yang panjang tampak lebih besar di layar
    const fog = this.scene.fog as THREE.Fog;
    fog.near = Math.max(3.5, dist * 0.9);
    fog.far = fog.near + this.fogRange;
    const halfH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * dist;
    const halfW = halfH * this.camera.aspect;

    // melesat: pilih titik jauh di sisi lain (kadang ke atas), lalu sentakan cepat ke sana
    if ((this.dash -= dt) <= 0) {
      this.dash = (surging ? 0.22 : 0.38) + Math.random() * (surging ? 0.18 : 0.35);
      // sering meneruskan lari ke arah yang sama sehingga jauh ke samping, lalu berbalik
      if (Math.random() < 0.55 || Math.abs(this.at.x) > halfW * 1.7) this.side = -Math.sign(this.at.x || this.side);
      const leap = Math.random() < 0.3;
      this.goal.set(
        THREE.MathUtils.clamp(this.at.x + this.side * halfW * (0.6 + Math.random() * 0.7), -halfW * 2.4, halfW * 2.4),
        leap ? halfH * (0.5 + Math.random() * 0.45) : halfH * (Math.random() * 1.3 - 0.8),
        Math.random() * 1.6 - 1,
      );
    }
    const before = this.at.clone();
    if (dt > 0) {
      this.at.lerp(this.goal, 1 - Math.exp(-dt * (surging ? 11 : 7.5)));
      this.velocity.subVectors(this.at, before).divideScalar(dt);
    }
    const at = this.at;
    const speed = this.velocity.length();
    if (speed > 0.6) this.face.lerp(this.velocity.clone().normalize(), 1 - Math.exp(-dt * 16)).normalize();
    const dir = this.face;
    const flat = Math.hypot(dir.x, dir.z);
    const pitch = Math.atan2(dir.y, flat);
    if (model.isMermaid) {
      // badan searah renang, diputar pada sumbunya agar wajah menghadap kamera
      g.rotation.set(Math.PI / 2 - pitch, Math.atan2(dir.x, dir.z), 0, 'YXZ');
      g.rotateY(-THREE.MathUtils.clamp(dir.x * 2.5, -1, 1) * 1.15);
    } else {
      g.rotation.set(pitch, Math.atan2(-dir.x, -dir.z), Math.sin(time * 18) * 0.12, 'YXZ');
    }
    g.position.copy(at);
    // tempo renang berubah halus: makin cepat melesat, makin cepat kibasan
    this.tempo += ((speed > 3 ? 1.8 : 1.2) - this.tempo) * (1 - Math.exp(-dt * 3));
    this.swimClock += dt * this.tempo;
    model.update(this.swimClock, Math.min(1.4, 0.7 + speed * 0.12), 'swim');

    // senar dari permukaan ke mulut
    const mouth = at.clone().addScaledVector(dir, big * 0.42);
    const top = new THREE.Vector3(this.follow.x + (at.x - this.follow.x) * 0.3 - 1, this.follow.y + 5.5, -1);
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
      if (y > this.follow.y + 4.5) y -= 9;
      else if (y < this.follow.y - 4.5) y += 9;
      pos.setY(i, y);
      pos.setX(i, wrap(pos.getX(i) + Math.sin(time * 2 + i) * dt * 0.08, this.follow.x, 16));
    }
    this.burst += dt * (surging ? 40 : 8) + dt * speed * 14;
    for (; this.burst >= 1; this.burst--) {
      const i = Math.floor(Math.random() * BUBBLES);
      pos.setXYZ(i, at.x - dir.x * len * 0.4 + (Math.random() - 0.5) * 0.5, at.y + (Math.random() - 0.5) * 0.4, at.z + (Math.random() - 0.5) * 0.4);
    }
    pos.needsUpdate = true;

    // kamera mengejar tangkapan dengan sedikit tertinggal, agar arah larinya terasa
    const shake = Math.min(speed * 0.004, 0.035);
    const follow = this.follow;
    const k = 1 - Math.exp(-dt * 4.5);
    follow.x += (at.x - follow.x) * k;
    follow.y += (at.y * 0.75 - follow.y) * k;
    // jangan sampai tangkapan keluar layar
    follow.x = THREE.MathUtils.clamp(follow.x, at.x - halfW * 0.55, at.x + halfW * 0.55);
    follow.y = THREE.MathUtils.clamp(follow.y, at.y - halfH * 0.45, at.y + halfH * 0.45);
    this.camera.position.set(
      follow.x + gyro.x * 0.55 + (Math.random() - 0.5) * shake,
      follow.y - gyro.y * 0.35 + Math.sin(time * 0.5) * 0.1 + (Math.random() - 0.5) * shake,
      dist,
    );
    // sedikit menoleh ke arah tangkapan
    this.camera.lookAt(follow.x + (at.x - follow.x) * 0.3, follow.y + (at.y - follow.y) * 0.3, 0);
    this.uniforms.uPan.value.set(follow.x / (halfW * 2) * 0.55, follow.y / (halfH * 2) * 0.06);

    // arah kabur = perpindahan di layar selama "bukaan rana"
    this.camera.updateMatrixWorld();
    const now = at.clone().project(this.camera);
    const past = at.clone().addScaledVector(this.velocity, -0.065).project(this.camera);
    const blur = this.blur.uniforms.uDir.value as THREE.Vector2;
    blur.set((now.x - past.x) / 2, (now.y - past.y) / 2).clampLength(0, 0.17);
  }

  render(renderer: THREE.WebGLRenderer): void {
    const auto = renderer.autoClear;
    const color = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.layer);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(color, alpha);
    renderer.autoClear = false;
    renderer.clear();
    renderer.render(this.back, this.camera);
    renderer.render(this.fx, this.camera);
    renderer.autoClear = auto;
  }

  dispose(): void {
    this.uniforms.uMap.value?.dispose();
    this.layer.dispose();
    this.blur.dispose();
    this.back.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
  }
}
