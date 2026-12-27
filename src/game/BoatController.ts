import * as THREE from 'three';
import { createBoat, disposeGroup } from './boatModel';
import { waterHeight } from './waves';

const MAX_SPEED = 6;

export class BoatController {
  readonly group = createBoat();
  speed = 0;

  constructor(public x: number, public z: number, public heading: number) {
    this.group.rotation.order = 'YXZ';
  }

  /** input.y: -1..1 (maju positif), input.x: -1..1 (kanan positif). Haluan = -z lokal. */
  update(dt: number, time: number, ix: number, iy: number): void {
    const target = iy * (iy > 0 ? MAX_SPEED : MAX_SPEED * 0.4);
    this.speed += (target - this.speed) * (1 - Math.exp(-dt * 0.9));
    const grip = 0.35 + Math.min(Math.abs(this.speed) / MAX_SPEED, 1) * 0.65;
    this.heading -= ix * grip * 1.1 * dt * (this.speed < -0.1 ? -1 : 1);

    const fx = -Math.sin(this.heading), fz = -Math.cos(this.heading);
    this.x += fx * this.speed * dt;
    this.z += fz * this.speed * dt;

    const at = (forward: number, right: number) =>
      waterHeight(this.x + fx * forward - fz * right, this.z + fz * forward + fx * right, time);
    const bow = at(2, 0), stern = at(-2, 0), left = at(0, -0.9), right = at(0, 0.9);

    const blend = 1 - Math.exp(-dt * 6);
    const g = this.group;
    g.position.x = this.x;
    g.position.z = this.z;
    g.position.y += ((bow + stern + left + right) / 4 * 0.85 + 0.06 - g.position.y) * blend;
    g.rotation.y = this.heading;
    g.rotation.x += (Math.atan2(bow - stern, 4) * 0.8 - g.rotation.x) * blend;
    g.rotation.z += (Math.atan2(right - left, 1.8) * 0.6 - g.rotation.z) * blend;
  }

  get position(): THREE.Vector3 {
    return this.group.position;
  }

  dispose(): void {
    disposeGroup(this.group);
  }
}
