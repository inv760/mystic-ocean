// Post-processing ringan: bloom halus, ambient occlusion, depth of field, color grading, vinyet.
import * as THREE from 'three';

const VERT = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// kabur 9 titik (5 pengambilan) satu arah; uThreshold > 0 hanya meloloskan bagian sangat terang
const BLUR = `uniform sampler2D uMap;
uniform vec2 uStep;
uniform float uThreshold;
varying vec2 vUv;
vec3 take(vec2 uv) {
  vec3 c = min(texture2D(uMap, uv).rgb, vec3(8.0));
  if (uThreshold > 0.0) c *= max(max(c.r, max(c.g, c.b)) - uThreshold, 0.0) / (max(c.r, max(c.g, c.b)) + 1e-4);
  return c;
}
void main() {
  vec3 c = take(vUv) * 0.227;
  c += (take(vUv + uStep * 1.3846) + take(vUv - uStep * 1.3846)) * 0.316;
  c += (take(vUv + uStep * 3.2308) + take(vUv - uStep * 3.2308)) * 0.0703;
  gl_FragColor = vec4(c, 1.0);
}`;

const COMPOSITE = `uniform sampler2D uScene;
uniform sampler2D uDepth;
uniform sampler2D uSoft;
uniform sampler2D uBloom;
uniform sampler2D uBloomWide;
uniform vec2 uTexel;
uniform vec2 uClip;       // near, far
uniform float uFocal;     // piksel per meter pada jarak 1 m
uniform float uFocus;
uniform float uDof;
uniform float uAo;
uniform float uNight;
varying vec2 vUv;

float depthAt(vec2 uv) {
  float d = texture2D(uDepth, uv).r * 2.0 - 1.0;
  return 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - d * (uClip.y - uClip.x));
}

// bandingkan pasangan titik berseberangan: hanya cekungan/sudut yang digelapkan, bidang miring tidak
float occlusion(float z) {
  if (z > 45.0) return 0.0;
  float radius = clamp(uFocal * 0.45 / z, 3.0, 60.0);
  float spin = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
  float sum = 0.0;
  for (int i = 0; i < 6; i++) {
    float a = spin + float(i) * 1.0471976;
    vec2 o = vec2(cos(a), sin(a)) * uTexel * radius * (0.25 + 0.75 * float(i + 1) / 6.0);
    float d = z - (depthAt(vUv + o) + depthAt(vUv - o)) * 0.5;
    sum += smoothstep(0.012, 0.09, d) * (1.0 - smoothstep(0.35, 0.9, d));
  }
  return sum / 6.0;
}

void main() {
  vec3 col = texture2D(uScene, vUv).rgb;
  float z = depthAt(vUv);
  if (uAo > 0.0) col *= 1.0 - occlusion(z) * uAo * (1.0 - smoothstep(25.0, 45.0, z));
  if (uDof > 0.0) {
    float blur = smoothstep(0.35, 1.6, abs(z - uFocus) / uFocus) * uDof * 0.7;
    col = mix(col, texture2D(uSoft, vUv).rgb, blur);
  }
  col += texture2D(uBloom, vUv).rgb * 0.16 + texture2D(uBloomWide, vUv).rgb * 0.2;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // color grading: kontras lembut, bayangan kebiruan, sorotan hangat, sedikit lebih hidup
  vec3 c = gl_FragColor.rgb;
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.12);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  c += mix(mix(vec3(-0.008, 0.002, 0.018), vec3(-0.006, 0.006, 0.012), uNight),
           mix(vec3(0.016, 0.006, -0.012), vec3(0.02, 0.006, -0.012), uNight), smoothstep(0.15, 0.85, lum));
  c = mix(vec3(lum), c, mix(1.08, 0.96, uNight));
  c *= 1.0 - smoothstep(0.42, 0.85, length(vUv - 0.5)) * mix(0.18, 0.42, uNight);
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(39.346, 11.135))) * 43758.5453) - 0.5) / 255.0; // dithering
  gl_FragColor.rgb = c;
}`;

export class PostFX {
  private scene = new THREE.Scene();
  private threshold = 1.05;
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private main: THREE.WebGLRenderTarget;
  private targets: THREE.WebGLRenderTarget[]; // [soft a, soft b, bloom a, bloom b, wide a, wide b]
  private blur: THREE.ShaderMaterial;
  private composite: THREE.ShaderMaterial;

  constructor(samples: number, ao: boolean) {
    const make = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.targets = [make(), make(), make(), make(), make(), make()];
    const material = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.blur = material(BLUR, { uMap: { value: null }, uStep: { value: new THREE.Vector2() }, uThreshold: { value: 0 } });
    this.composite = material(COMPOSITE, {
      uScene: { value: this.main.texture }, uDepth: { value: this.main.depthTexture },
      uSoft: { value: this.targets[1].texture }, uBloom: { value: this.targets[3].texture }, uBloomWide: { value: this.targets[5].texture },
      uNight: { value: 0 }, uTexel: { value: new THREE.Vector2() }, uClip: { value: new THREE.Vector2() },
      uFocal: { value: 500 }, uFocus: { value: 10 }, uDof: { value: 0 }, uAo: { value: ao ? 0.45 : 0 },
    });
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  grade(night: number, bloom: number): void {
    this.composite.uniforms.uNight.value = night;
    this.threshold = bloom;
  }

  setSize(width: number, height: number): void {
    this.main.setSize(width, height);
    [2, 2, 4, 4, 8, 8].forEach((div, i) => this.targets[i].setSize(Math.ceil(width / div), Math.ceil(height / div)));
    (this.composite.uniforms.uTexel.value as THREE.Vector2).set(1 / width, 1 / height);
  }

  private pass(renderer: THREE.WebGLRenderer, material: THREE.Material, target: THREE.WebGLRenderTarget | null): void {
    this.quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
  }

  private blurInto(renderer: THREE.WebGLRenderer, from: THREE.WebGLRenderTarget, a: number, b: number, threshold: number): void {
    const u = this.blur.uniforms;
    u.uMap.value = from.texture;
    u.uThreshold.value = threshold;
    (u.uStep.value as THREE.Vector2).set(1 / this.targets[a].width, 0);
    this.pass(renderer, this.blur, this.targets[a]);
    u.uMap.value = this.targets[a].texture;
    u.uThreshold.value = 0;
    (u.uStep.value as THREE.Vector2).set(0, 1 / this.targets[b].height);
    this.pass(renderer, this.blur, this.targets[b]);
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: number, dof: number): void {
    renderer.setRenderTarget(this.main);
    renderer.render(scene, camera);
    if (dof > 0) this.blurInto(renderer, this.main, 0, 1, 0);
    this.blurInto(renderer, this.main, 2, 3, this.threshold);
    this.blurInto(renderer, this.targets[3], 4, 5, 0);
    const u = this.composite.uniforms;
    (u.uClip.value as THREE.Vector2).set(camera.near, camera.far);
    u.uFocal.value = this.main.height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    u.uFocus.value = focus;
    u.uDof.value = dof;
    this.pass(renderer, this.composite, null);
  }

  dispose(): void {
    this.main.depthTexture?.dispose();
    this.main.dispose();
    this.targets.forEach((t) => t.dispose());
    this.blur.dispose();
    this.composite.dispose();
    this.quad.geometry.dispose();
  }
}
