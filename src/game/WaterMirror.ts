// Pantulan kapal, nelayan, dan tangkapan di permukaan laut: render kecil dari kamera cermin.
import * as THREE from 'three';

export const MIRROR_LAYER = 1;

export class WaterMirror {
  readonly target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  private camera = new THREE.PerspectiveCamera();
  private clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.05)];
  private dir = new THREE.Vector3();

  setSize(width: number, aspect: number): void {
    this.target.setSize(width, Math.round(width / aspect));
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, view: THREE.PerspectiveCamera): void {
    const cam = this.camera;
    view.getWorldDirection(this.dir);
    cam.position.set(view.position.x, -view.position.y, view.position.z);
    cam.up.set(0, 1, 0);
    cam.lookAt(cam.position.x + this.dir.x, cam.position.y - this.dir.y, cam.position.z + this.dir.z);
    cam.projectionMatrix.copy(view.projectionMatrix);
    cam.projectionMatrixInverse.copy(view.projectionMatrixInverse);
    cam.layers.set(MIRROR_LAYER);
    cam.updateMatrixWorld();

    const planes = renderer.clippingPlanes;
    const shadows = renderer.shadowMap.autoUpdate;
    const color = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    renderer.clippingPlanes = this.clip;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    renderer.setClearColor(color, alpha);
    renderer.clippingPlanes = planes;
    renderer.shadowMap.autoUpdate = shadows;
  }

  dispose(): void {
    this.target.dispose();
  }
}
