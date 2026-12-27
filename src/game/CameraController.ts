import * as THREE from 'three';
import type { CameraPose } from './FishingView';

/** Kamera di belakang perahu; geser satu jari untuk melihat sekeliling, cubit untuk zoom. */
export class CameraController {
  private yaw = 0;
  private pitch = 0.32;
  private distance = 16;
  private pointers = new Map<number, { x: number; y: number }>();
  private target = new THREE.Vector3();

  constructor(private camera: THREE.PerspectiveCamera, private el: HTMLElement) {
    el.addEventListener('pointerdown', this.down);
    el.addEventListener('pointermove', this.move);
    el.addEventListener('pointerup', this.up);
    el.addEventListener('pointercancel', this.up);
  }

  reset(): void {
    this.yaw = 0;
    this.pitch = 0.32;
    this.distance = 16;
  }

  private down = (e: PointerEvent) => {
    this.el.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  private up = (e: PointerEvent) => this.pointers.delete(e.pointerId);

  private spread(): number {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  private move = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const before = this.pointers.size === 2 ? this.spread() : 0;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.pointers.size === 2) {
      this.distance = THREE.MathUtils.clamp(this.distance * (before / Math.max(this.spread(), 1)), 9, 30);
    } else {
      this.yaw -= dx * 0.005;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.004, 0.08, 1.2);
    }
  };

  update(dt: number, boat: THREE.Vector3, heading: number, pose: CameraPose | null): void {
    let desired: THREE.Vector3;
    let look: THREE.Vector3;
    if (pose) {
      desired = pose.position;
      look = pose.target;
    } else {
      const a = heading + this.yaw;
      look = new THREE.Vector3(boat.x, boat.y + 2, boat.z);
      const flat = Math.cos(this.pitch) * this.distance;
      desired = new THREE.Vector3(
        look.x + Math.sin(a) * flat,
        look.y + Math.sin(this.pitch) * this.distance,
        look.z + Math.cos(a) * flat,
      );
    }
    this.camera.position.lerp(desired, 1 - Math.exp(-dt * (pose ? 3.5 : 7)));
    this.target.lerp(look, 1 - Math.exp(-dt * 8));
    this.camera.lookAt(this.target);
  }

  dispose(): void {
    this.el.removeEventListener('pointerdown', this.down);
    this.el.removeEventListener('pointermove', this.move);
    this.el.removeEventListener('pointerup', this.up);
    this.el.removeEventListener('pointercancel', this.up);
  }
}
