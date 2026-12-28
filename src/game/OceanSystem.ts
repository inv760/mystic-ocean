import * as THREE from 'three';
import vert from '../shaders/ocean.vert?raw';
import frag from '../shaders/ocean.frag?raw';
import { HORIZON, SUN_U, ZENITH } from './SkySystem';
import { WAVES } from './waves';

/** Grid polar: rapat di dekat perahu, renggang di cakrawala. */
function radialGrid(rings: number, segments: number, radius: number): THREE.BufferGeometry {
  const pos: number[] = [0, 0, 0];
  const idx: number[] = [];
  for (let i = 1; i <= rings; i++) {
    const r = radius * Math.pow(i / rings, 2.4);
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * Math.PI * 2;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    }
  }
  const at = (i: number, j: number) => 1 + (i - 1) * segments + (j % segments);
  for (let j = 0; j < segments; j++) idx.push(0, at(1, j + 1), at(1, j));
  for (let i = 1; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      idx.push(at(i, j), at(i, j + 1), at(i + 1, j));
      idx.push(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export class OceanSystem {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(sunDir: THREE.Vector3, sky: THREE.Texture, rings: number, segments: number, detail: number) {
    const material = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uWaves: { value: WAVES.map((w) => new THREE.Vector4(...w)) },
        uSunDir: { value: sunDir },
        uDeep: { value: new THREE.Color('#021624') },
        uShallow: { value: new THREE.Color('#06343c') },
        uHorizon: { value: new THREE.Color(HORIZON) },
        uZenith: { value: new THREE.Color(ZENITH) },
        uBoat: { value: new THREE.Vector4() },
        uRipple: { value: new THREE.Vector4() },
        uDetail: { value: detail },
        uSky: { value: sky },
        uSunAz: { value: Math.atan2(sunDir.x, -sunDir.z) },
        uSunU: { value: SUN_U },
        uMirror: { value: null },
        uMirrorOn: { value: 0 },
        uRes: { value: new THREE.Vector2(1, 1) },
      },
    });
    this.mesh = new THREE.Mesh(radialGrid(rings, segments, 700), material);
    this.mesh.frustumCulled = false; // vertex digeser di shader
    this.mesh.renderOrder = 1;
  }

  setQuality(rings: number, segments: number, detail: number): void {
    this.mesh.geometry.dispose();
    this.mesh.geometry = radialGrid(rings, segments, 700);
    this.mesh.material.uniforms.uDetail.value = detail;
  }

  update(time: number, x: number, z: number, heading: number, speed: number): void {
    this.mesh.position.set(x, 0, z);
    this.mesh.material.uniforms.uTime.value = time;
    (this.mesh.material.uniforms.uBoat.value as THREE.Vector4).set(x, z, heading, speed);
  }

  setMirror(map: THREE.Texture | null, width: number, height: number): void {
    const u = this.mesh.material.uniforms;
    u.uMirror.value = map;
    u.uMirrorOn.value = map ? 1 : 0;
    (u.uRes.value as THREE.Vector2).set(width, height);
  }

  ripple(x: number, z: number, age: number, strength: number): void {
    (this.mesh.material.uniforms.uRipple.value as THREE.Vector4).set(x, z, age, strength);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
