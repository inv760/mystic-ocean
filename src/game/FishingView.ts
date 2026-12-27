import * as THREE from 'three';
import { disposeGroup } from './boatModel';
import { CreatureModel } from './creatureModel';
import { createFisherman, HAND } from './fisherman';
import { CAST_TIME, type FishingSystem } from './FishingSystem';
import { SplashSystem } from './SplashSystem';
import { waterHeight } from './waves';

const LINE_POINTS = 24;
const STAND = new THREE.Vector3(-0.45, -0.05, 1.3); // posisi nelayan di perahu

/** Tampilan 3D: nelayan, joran melengkung, senar, pelampung, cipratan, hasil tangkapan. */
export class FishingView {
  readonly group = new THREE.Group();
  readonly bobberPos = new THREE.Vector3();
  readonly creaturePos = new THREE.Vector3();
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

  constructor(private boat: THREE.Group) {
    this.fisherman.position.copy(STAND);
    this.rod = new THREE.Mesh(new THREE.BufferGeometry(), this.rodMat);
    boat.add(this.fisherman, this.rod);
    this.setBend(0);

    const geo = new THREE.BufferGeometry().setAttribute(
      'position', new THREE.BufferAttribute(new Float32Array(LINE_POINTS * 3), 3));
    this.line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#eef6ff', transparent: true, opacity: 0.8 }));
    this.line.frustumCulled = false;

    const half = (color: string, start: number) => new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 24, 12, 0, Math.PI * 2, start, Math.PI / 2),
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
    this.rod.geometry = new THREE.TubeGeometry(curve, 20, 0.018, 8);
    this.tip.copy(curve.v2);
  }

  onCast(): void {
    this.clearCreature();
    const local = new THREE.Vector3(1.5, 0, -9);
    this.spot.copy(this.boat.localToWorld(local));
  }

  onSplash(big: boolean): void {
    this.splash.emit(this.bobberPos, big ? 450 : 50, big ? 2.6 : 0.9, big ? 7 : 2.6);
  }

  onCaught(creature: import('../data/creatures').Creature, length: number): void {
    this.clearCreature();
    this.model = new CreatureModel(creature, length);
    this.creaturePos.set(this.spot.x, 0, this.spot.z);
    this.group.add(this.model.group);
    this.onSplash(true);
  }

  clearCreature(): void {
    if (!this.model) return;
    this.group.remove(this.model.group);
    this.model.dispose();
    this.model = null;
  }

  update(dt: number, time: number, f: FishingSystem): void {
    const fishing = f.phase !== 'idle';
    this.setBend(f.phase === 'fight' ? Math.min(f.tension / 100, 1) : f.phase === 'caught' ? 0.5 : 0);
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
      p.set(x, water(x, z) + (f.phase === 'bite' ? -0.16 + Math.sin(time * 25) * 0.07 : 0.03), z);
    }

    this.bobber.visible = fishing && f.phase !== 'caught';
    this.bobber.position.copy(p);

    this.line.visible = fishing;
    const end = f.phase === 'caught' ? this.creaturePos : p;
    const sag = f.phase === 'fight' || f.phase === 'casting' ? 0.1 : 0.6;
    const pos = this.line.geometry.attributes.position;
    for (let i = 0; i < LINE_POINTS; i++) {
      const k = i / (LINE_POINTS - 1);
      pos.setXYZ(i,
        tip.x + (end.x - tip.x) * k,
        tip.y + (end.y - tip.y) * k - Math.sin(k * Math.PI) * sag,
        tip.z + (end.z - tip.z) * k);
    }
    pos.needsUpdate = true;

    if (this.model && f.phase === 'caught') {
      // melompat keluar dari air lalu menggeliat di permukaan
      const rise = 1 - Math.pow(1 - Math.min(f.t / 1.4, 1), 3);
      const len = this.model.group.scale.x;
      this.creaturePos.y = water(this.spot.x, this.spot.z) - len * 0.6 + rise * len * 1.05 + Math.sin(time * 2.5) * 0.08;
      const g = this.model.group;
      g.position.copy(this.creaturePos);
      // hampir tegak, sisi badan menghadap kamera
      g.rotation.set(1.15 + Math.sin(time * 3) * 0.12, this.boat.rotation.y + Math.PI / 2, 0, 'YXZ');
      this.model.update(dt, time);
      if (f.t < 1.2) this.splash.emit(new THREE.Vector3(this.spot.x, water(this.spot.x, this.spot.z), this.spot.z), 10, 1.8, 6);
      this.splash.emit(this.creaturePos, 2, 0.5, 0.5); // tetesan air
    }
    this.splash.update(dt);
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
