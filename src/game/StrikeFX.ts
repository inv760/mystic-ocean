// Efek saat ikan menyambar: layar bergetar, lalu kabur gerak selama kamera menyelam.
import * as THREE from 'three';

/** Saat (detik sejak strike) kamera berpindah ke bawah air. */
export const DIVE_AT = 0.65;
const LENGTH = 1.6;

const FRAG = `uniform sampler2D uMap;
uniform vec2 uShake;
uniform float uZoom;
uniform float uBlur;   // kabur memusat
uniform float uDive;   // kabur vertikal saat menembus permukaan
varying vec2 vUv;
void main() {
  vec2 uv = (vUv - 0.5) / uZoom + 0.5 + uShake;
  vec2 radial = (uv - 0.5) * uBlur;
  vec2 down = vec2(0.0, uDive);
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    float k = float(i) / 15.0;
    sum += texture2D(uMap, clamp(uv - radial * k - down * (k - 0.5), 0.001, 0.999)).rgb;
  }
  vec3 col = sum / 16.0;
  col = mix(col, vec3(0.05, 0.35, 0.45), clamp(uDive * 3.5, 0.0, 0.45)); // lapisan air saat menyelam
  gl_FragColor = vec4(col, 1.0);
}`;

export class StrikeFX {
  private t = LENGTH;
  private copy: THREE.FramebufferTexture | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private material = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: FRAG, depthTest: false, depthWrite: false,
    uniforms: { uMap: { value: null }, uShake: { value: new THREE.Vector2() }, uZoom: { value: 1 }, uBlur: { value: 0 }, uDive: { value: 0 } },
  });
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
  private size = new THREE.Vector2();

  constructor() {
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  start(): void {
    this.t = 0;
  }

  update(dt: number): void {
    this.t = Math.min(this.t + dt, LENGTH);
  }

  /** Panggil setelah adegan digambar ke layar. */
  render(renderer: THREE.WebGLRenderer): void {
    const t = this.t;
    if (t >= LENGTH) return;
    renderer.getDrawingBufferSize(this.size);
    if (!this.copy || this.copy.image.width !== this.size.x || this.copy.image.height !== this.size.y) {
      this.copy?.dispose();
      this.copy = new THREE.FramebufferTexture(this.size.x, this.size.y);
      this.copy.format = THREE.RGBFormat; // layar tidak punya alpha
      this.copy.internalFormat = 'RGB8';
      this.copy.minFilter = this.copy.magFilter = THREE.LinearFilter;
    }
    renderer.copyFramebufferToTexture(this.copy);
    const fade = 1 - t / LENGTH;
    const near = Math.exp(-Math.pow((t - DIVE_AT) / 0.22, 2)); // puncak tepat saat menembus air
    const u = this.material.uniforms;
    u.uMap.value = this.copy;
    u.uShake.value.set(Math.sin(t * 83) + Math.sin(t * 47) * 0.6, Math.cos(t * 71) + Math.sin(t * 59) * 0.6)
      .multiplyScalar(0.013 * fade * fade);
    u.uZoom.value = 1.05 + 0.2 * near + 0.05 * fade;
    u.uBlur.value = 0.07 * fade + 0.22 * near;
    u.uDive.value = 0.13 * near;
    renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.copy?.dispose();
    this.quad.geometry.dispose();
    this.material.dispose();
  }
}
