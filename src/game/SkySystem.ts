import * as THREE from 'three';
import vert from '../shaders/sky.vert?raw';
import frag from '../shaders/sky.frag?raw';

export class SkySystem {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;

  constructor(sunDir: THREE.Vector3) {
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(900, 32, 16),
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uSunDir: { value: sunDir } },
      }),
    );
  }

  update(time: number, center: THREE.Vector3): void {
    this.mesh.position.copy(center);
    this.mesh.material.uniforms.uTime.value = time;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
