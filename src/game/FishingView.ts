import * as THREE from 'three';
import type { Creature } from '../data/creatures';
import { DECK_Y, disposeGroup } from './boatModel';
import { CreatureModel, preloadCreatures } from './creatureModel';
import { createFisherman, HAND } from './fisherman';
import { CAST_TIME, type FishingSystem } from './FishingSystem';
import { SplashSystem } from './SplashSystem';
import { waterHeight } from './waves';

const LINE_POINTS = 24;
const STAND = new THREE.Vector3(0.7, DECK_Y + 0.1, -4.3); // nelayan di haluan
const ASIDE = new THREE.Vector3(-1.5, DECK_Y + 0.05, -4.1); // menyingkir saat tangkapan besar
const LIFT_MAX = 1.3; // meter; lebih panjang dari ini ditaruh di dek
const LEAP_END = 1.6, FLY_END = 2.6;

export interface CameraPose { position: THREE.Vector3; target: THREE.Vector3 }

/** Tampilan 3D: nelayan, joran, senar, pelampung, cipratan, dan adegan hasil tangkapan. */
export class FishingView {
  readonly group = new THREE.Group();
  readonly bobberPos = new THREE.Vector3();
  private fisherman = createFisherman();
  private splash = new SplashSystem();
  private rod: THREE.Mesh;
  private rodMat = new THREE.MeshStandardMaterial({ color: '#15181c', roughness: 0.3, metalness: 0.6 });
  private line: THREE.Line;
  private bobber = new THREE.Group();
  private tip = new THREE.Vector3();
  private spot = new THREE.Vector3();
  private model: CreatureModel | null = null;
  private bend = -1;
  private hasModel = false;

  constructor(private boat: THREE.Group) {
    this.fisherman.position.copy(STAND);
    this.rod = new THREE.Mesh(new THREE.BufferGeometry(), this.rodMat);
    boat.add(this.fisherman, this.rod);
    this.setBend(0);
    preloadCreatures();

    const geo = new THREE.BufferGeometry().setAttribute(
      'position', new THREE.BufferAttribute(new Float32Array(LINE_POINTS * 3), 3));
    this.line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#eef6ff', transparent: true, opacity: 0.8 }));
    this.line.frustumCulled = false;

    const half = (color: string, start: number) => new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, start, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color, roughness: 0.3 }));
    this.bobber.add(half('#e5392f', 0), half('#f4f4f4', Math.PI / 2));
    this.group.add(this.line, this.bobber, this.splash.points);
  }

  /** Joran: pegangan di tangan nelayan, ujung tertarik ke bawah sesuai tegangan. */
  private setBend(amount: number): void {
    if (Math.abs(amount - this.bend) < 0.015) return;
    this.bend = amount;
    const grip = STAND.clone().add(HAND);
    const curve = new THREE.QuadraticBezierCurve3(
      grip.clone().add(new THREE.Vector3(-0.05, -0.15, 0.18)),
      grip.clone().add(new THREE.Vector3(0.25, 1.15, -0.9)),
      grip.clone().add(new THREE.Vector3(0.45, 1.6 - amount * 1.2, -1.9 - amount * 0.25)),
    );
    this.rod.geometry.dispose();
    this.rod.geometry = new THREE.TubeGeometry(curve, 20, 0.022, 8);
    this.tip.copy(curve.v2);
  }

  onCast(): void {
    this.clearCreature();
    this.boat.updateWorldMatrix(true, false);
    this.spot.copy(this.boat.localToWorld(new THREE.Vector3(1.8, 0, -14)));
  }

  onSplash(big: boolean): void {
    this.splash.emit(this.bobberPos, big ? 450 : 50, big ? 2.6 : 0.9, big ? 7 : 2.6);
  }

  onCaught(creature: Creature, length: number): void {
    this.clearCreature();
    this.model = new CreatureModel(creature, Math.min(length, 3.2));
    this.hasModel = !!creature.model;
    this.group.add(this.model.group);
    this.onSplash(true);
  }

  clearCreature(): void {
    this.fisherman.position.copy(STAND);
    this.fisherman.rotation.y = 0;
    if (!this.model) return;
    this.group.remove(this.model.group);
    this.model.dispose();
    this.model = null;
  }

  private get lifted(): boolean {
    return !!this.model && !this.model.isMermaid && this.model.length <= LIFT_MAX;
  }

  private world(x: number, y: number, z: number): THREE.Vector3 {
    return this.boat.localToWorld(new THREE.Vector3(x, y, z));
  }

  /** Kamera selama memancing; null = kamera bebas di belakang kapal. */
  cameraPose(f: FishingSystem): CameraPose | null {
    if (f.phase === 'idle') return null;
    if (f.phase !== 'caught' || !this.model) {
      return {
        position: this.world(3.6, DECK_Y + 2.9, -0.4),
        target: this.world(0.3, 1.6, -6).lerp(this.bobberPos, 0.35),
      };
    }
    if (f.t < LEAP_END) {
      const at = this.model.group.position.clone();
      const away = this.world(0.75, 0.25, 0.6).sub(this.world(0, 0, 0)).multiplyScalar(this.model.length * 1.2 + 1.2);
      const position = at.clone().add(away);
      position.y = Math.max(position.y, 1.2);
      // sasaran sedikit ke kanan layar, menyisakan tempat untuk kartu
      const right = new THREE.Vector3(away.z, 0, -away.x).normalize().multiplyScalar(-0.5);
      return { position, target: at.add(right) };
    }
    // geser sasaran ke kanan layar agar tangkapan tidak tertutup kartu
    return this.lifted
      ? { position: this.world(3.7, DECK_Y + 2.1, -6.3), target: this.world(0.45, DECK_Y + 1.35, -4.8) }
      : { position: this.world(0.3, DECK_Y + 3.9, -6.2), target: this.world(-0.6, DECK_Y + 0.3, -3.4) };
  }

  update(dt: number, time: number, f: FishingSystem): void {
    const fishing = f.phase !== 'idle';
    this.setBend(f.phase === 'fight' ? Math.min(f.tension / 100, 1) : 0);
    this.boat.updateWorldMatrix(true, false);
    const tip = this.boat.localToWorld(this.tip.clone());
    const water = (x: number, z: number) => waterHeight(x, z, time);
    const p = this.bobberPos;

    if (f.phase === 'casting') {
      const k = Math.min(f.t / CAST_TIME, 1);
      p.lerpVectors(tip, new THREE.Vector3(this.spot.x, water(this.spot.x, this.spot.z), this.spot.z), k);
      p.y += Math.sin(k * Math.PI) * 2.5;
    } else {
      let x = this.spot.x, z = this.spot.z;
      if (f.phase === 'fight') {
        const pull = f.progress / 100 * 0.55;
        x += (tip.x - x) * pull + Math.sin(time * (f.surging ? 7 : 2.2)) * (f.surging ? 1.2 : 0.5);
        z += (tip.z - z) * pull + Math.cos(time * 3.1) * 0.4;
        if (Math.random() < (f.surging ? 0.6 : 0.1)) this.splash.emit(p, 8, 1.2, 3);
      }
      p.set(x, water(x, z) + (f.phase === 'bite' ? -0.2 + Math.sin(time * 25) * 0.1 : 0.04), z);
    }

    const showTackle = fishing && f.phase !== 'caught';
    this.bobber.visible = this.line.visible = showTackle;
    this.rod.visible = f.phase !== 'caught';
    this.bobber.position.copy(p);
    const sag = f.phase === 'fight' || f.phase === 'casting' ? 0.1 : 0.6;
    const pos = this.line.geometry.attributes.position;
    for (let i = 0; i < LINE_POINTS; i++) {
      const k = i / (LINE_POINTS - 1);
      pos.setXYZ(i,
        tip.x + (p.x - tip.x) * k,
        tip.y + (p.y - tip.y) * k - Math.sin(k * Math.PI) * sag,
        tip.z + (p.z - tip.z) * k);
    }
    pos.needsUpdate = true;

    if (this.model && f.phase === 'caught') this.present(time, f.t, water);
    this.splash.update(dt);
  }

  /** Lompat dari air, terbang ke kapal, lalu diangkat atau dibaringkan di dek. */
  private present(time: number, t: number, water: (x: number, z: number) => number): void {
    const model = this.model!;
    const g = model.group;
    const len = model.length;
    const yaw = this.boat.rotation.y;
    const creatureHasModel = this.hasModel;

    // posisi & arah saat melompat
    const rise = 1 - Math.pow(1 - Math.min(t / 1.2, 1), 3);
    const sea = water(this.spot.x, this.spot.z);
    const leap = new THREE.Vector3(this.spot.x, sea - len * 0.6 + rise * (len * 1.1 + 0.4), this.spot.z);
    const leapRot = model.isMermaid
      ? new THREE.Euler(0, yaw + 1.25, Math.sin(time * 2) * 0.12, 'YXZ')
      : new THREE.Euler(1.15, yaw + Math.PI / 2, 0, 'YXZ');

    // posisi & arah akhir di kapal
    let end: THREE.Vector3;
    let endRot: THREE.Euler;
    if (this.lifted) {
      const face = -0.99; // nelayan berbalik menghadap kamera
      this.fisherman.position.copy(STAND);
      this.fisherman.rotation.y = face;
      end = this.world(STAND.x - Math.sin(face) * 0.6, STAND.y + 1.12 + Math.sin(time * 3) * 0.04, STAND.z - Math.cos(face) * 0.6);
      endRot = new THREE.Euler(0, yaw + face + Math.PI / 2, 0, 'YXZ');
    } else {
      this.fisherman.position.copy(ASIDE);
      this.fisherman.rotation.y = -Math.PI * 0.75;
      // mermaid: telentang melintang di dek. Ikan: miring di atas sisinya.
      end = this.world(0, DECK_Y + len * model.halfHeight + 0.45, -3.4); // di atas peti dek
      endRot = model.isMermaid
        ? new THREE.Euler(-Math.PI / 2 + 0.12, yaw + Math.PI / 2, 0, 'YXZ')
        : new THREE.Euler(0, yaw + Math.PI / 2, creatureHasModel ? 0 : Math.PI / 2, 'YXZ');
    }

    const k = THREE.MathUtils.smoothstep(t, LEAP_END, FLY_END);
    g.position.lerpVectors(leap, end, k);
    g.position.y += Math.sin(k * Math.PI) * 2.5;
    g.quaternion.setFromEuler(leapRot).slerp(new THREE.Quaternion().setFromEuler(endRot), k);
    model.update(time, k < 1 ? 1 : this.lifted ? 0.7 : 0.45, k < 1);

    if (t < 1.1) this.splash.emit(new THREE.Vector3(this.spot.x, sea, this.spot.z), 10, 1.8, 6);
    if (t < FLY_END + 2) this.splash.emit(g.position, 2, 0.5, 0.4); // tetesan air
  }

  dispose(): void {
    this.clearCreature();
    this.splash.dispose();
    this.line.geometry.dispose();
    (this.line.material as THREE.Material).dispose();
    disposeGroup(this.bobber);
    // nelayan dan joran menjadi anak perahu, dibuang bersama perahu
  }
}
