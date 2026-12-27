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
// adegan hasil tangkapan (detik)
const BREACH_END = 3.4; // lompatan slow motion
const FLY_END = 4.6;    // melayang ke kapal

/** cut: nama pengambilan gambar; saat berganti, kamera langsung berpindah. */
export interface CameraPose { position: THREE.Vector3; target: THREE.Vector3; cut: string }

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
  private inUnderwater = false;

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

  /** Siapkan model tangkapan sejak kail tersangkut. */
  onHooked(creature: Creature, length: number): void {
    this.clearCreature();
    this.model = new CreatureModel(creature, Math.min(length, 3.2));
    this.group.add(this.model.group);
  }

  onCaught(creature: Creature, length: number): void {
    if (!this.model) this.onHooked(creature, length);
    this.group.add(this.model!.group);
    this.inUnderwater = false;
    const size = this.model!.length;
    this.splash.emit(this.spot, Math.round(160 + size * 220), 1 + size, 4 + size * 1.6);
  }

  clearCreature(): void {
    this.fisherman.position.copy(STAND);
    this.fisherman.rotation.y = 0;
    this.fisherman.userData.hold(false);
    this.model?.dispose();
    this.model = null;
  }

  /** Lama cut scene: duyung paling panjang. */
  cineLength(): number {
    return this.model?.isMermaid ? 13 : this.lifted ? 8.5 : 9;
  }

  get creature(): CreatureModel | null {
    return this.model;
  }

  /** Selama melawan, kamera berganti antara bawah laut dan permukaan. */
  shot(f: FishingSystem): 'under' | 'surface' {
    if (f.phase !== 'fight' || f.t < 1.4 || f.progress > 82) return 'surface';
    return (f.t - 1.4) % 8.5 < 5.5 ? 'under' : 'surface';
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
    const model = this.model;
    if (f.phase === 'fight' && model) {
      const p = this.bobberPos;
      const side = this.world(1, 0, 0).sub(this.world(0, 0, 0));
      const back = this.world(0, 0, 1).sub(this.world(0, 0, 0));
      const position = p.clone().addScaledVector(side, 1.5 + model.length * 0.7).addScaledVector(back, 1.6 + model.length * 0.5);
      position.y = p.y + 1.35;
      return { position, target: p.clone().add(new THREE.Vector3(0, 0.2, 0)), cut: 'surface' };
    }
    if (f.phase !== 'caught' || !model) {
      return { position: this.world(3.6, DECK_Y + 2.9, -0.4), target: this.world(0.3, 1.6, -6).lerp(this.bobberPos, 0.35), cut: 'wait' };
    }
    const len = model.length;
    const at = model.group.position.clone();
    if (f.t < FLY_END) {
      // sudut rendah dekat air, pelan-pelan mendekat
      const push = 1.25 - Math.min(f.t / BREACH_END, 1) * 0.3;
      const away = this.world(0.8, 0, 0.6).sub(this.world(0, 0, 0)).normalize().multiplyScalar((len * 1.6 + 1.4) * push);
      const position = this.spot.clone().add(away);
      position.y = 0.9 + Math.max(0, f.t - BREACH_END) * 3;
      return { position, target: at, cut: 'breach' };
    }
    // setelah cut scene, sasaran digeser agar tangkapan tidak tertutup kartu
    const done = f.t >= this.cineLength();
    const e = THREE.MathUtils.smoothstep(f.t, FLY_END, this.cineLength());
    if (this.lifted) {
      return {
        position: this.world(3 - e * 0.8, DECK_Y + 1.75 + e * 0.1, -6.6 + e * 0.6),
        target: this.world(done ? 0.45 : 0.25, DECK_Y + 1.35, -4.8),
        cut: 'reveal',
      };
    }
    const target = this.world(done ? -0.5 : 0, DECK_Y + (model.isMermaid ? 0.75 + len * 0.16 : 0.6), done ? -3.6 : -3.4);
    return {
      position: this.world(3.2 - e * 1.5, DECK_Y + 2.3 - e * 0.35 + (model.isMermaid ? 0 : 0.9), -6.4 + e * 0.5),
      target,
      cut: 'reveal',
    };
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
    const model = this.model;
    if (model && f.phase === 'idle') this.clearCreature();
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

    let slow = 1;
    if (this.model && f.phase === 'caught') {
      this.present(time, f.t, water);
      if (f.t < BREACH_END) slow = 0.35; // air ikut bergerak lambat
    } else if (this.model && f.phase === 'fight') {
      this.struggle(time, f);
    }
    this.splash.update(dt * slow);
  }

  /** Di permukaan: punggung dan ekor muncul dari air sambil meronta. */
  private struggle(time: number, f: FishingSystem): void {
    const model = this.model!;
    const under = this.shot(f) === 'under';
    if (under) { this.inUnderwater = true; return; } // diurus adegan bawah laut
    const g = model.group;
    if (this.inUnderwater || g.parent !== this.group) {
      this.group.add(g);
      this.inUnderwater = false;
    }
    const len = model.length;
    const p = this.bobberPos;
    const jump = Math.pow(Math.max(0, Math.sin(time * (f.surging ? 3.4 : 1.8))), 2);
    g.position.set(p.x, p.y - len * 0.08 + jump * len * (f.surging ? 0.6 : 0.35), p.z);
    const yaw = this.boat.rotation.y + 1.2 + Math.sin(time * 1.7) * 0.8;
    if (model.isMermaid) g.rotation.set(0.9 - jump * 0.8, yaw, Math.sin(time * 5) * 0.2, 'YXZ');
    else g.rotation.set(jump * 0.7 - 0.1, yaw, Math.sin(time * 9) * 0.3, 'YXZ');
    model.update(time, 1.2, 'air');
    if (jump > 0.05) this.splash.emit(new THREE.Vector3(p.x, p.y, p.z), 6, 1.4, 3.5);
  }

  /** Lompat dari air (slow motion), melayang ke kapal, lalu diangkat tangan atau diletakkan di dek. */
  private present(time: number, t: number, water: (x: number, z: number) => number): void {
    const model = this.model!;
    const g = model.group;
    const len = model.length;
    const yaw = this.boat.rotation.y;

    const rise = 1 - Math.pow(1 - Math.min(t / BREACH_END, 1), 2.2);
    const sea = water(this.spot.x, this.spot.z);
    const leap = new THREE.Vector3(this.spot.x, sea - len * 0.7 + rise * (len * 1.25 + 0.7), this.spot.z);
    const leapRot = model.isMermaid
      ? new THREE.Euler(-0.25 + rise * 0.3, yaw + 0.5 + rise * 1.2, Math.sin(t * 1.3) * 0.18, 'YXZ')
      : new THREE.Euler(1.25 - rise * 0.6, yaw + 1.2 + rise * 0.7, Math.sin(t * 3) * 0.25, 'YXZ');

    let end: THREE.Vector3;
    let endRot: THREE.Euler;
    if (this.lifted) {
      const face = -0.99; // nelayan berbalik menghadap kamera
      this.fisherman.position.copy(STAND);
      this.fisherman.rotation.y = face;
      this.fisherman.userData.hold(t > FLY_END - 0.5);
      const bob = t > FLY_END ? Math.sin(time * 2.4) * 0.03 : 0;
      end = this.world(STAND.x - Math.sin(face) * 0.62, STAND.y + 1.2 + model.halfHeight * len * 0.6 + bob, STAND.z - Math.cos(face) * 0.62);
      endRot = new THREE.Euler(0, yaw + face + Math.PI / 2, 0, 'YXZ');
    } else {
      this.fisherman.position.copy(ASIDE);
      this.fisherman.rotation.y = -Math.PI * 0.75;
      if (model.isMermaid) {
        // duduk: pinggul di atas peti dek, badan tegak, ekor menjulur ke samping-depan
        end = this.world(0, DECK_Y + 0.55 + len * 0.04 - model.hipY * len, -3.4);
        // badan ikut bergoyang gelisah
        endRot = new THREE.Euler(-0.06 + Math.sin(time * 1.3) * 0.05, yaw + 2.05 + Math.sin(time * 0.8) * 0.18, Math.sin(time * 1.9) * 0.05, 'YXZ');
      } else {
        end = this.world(0, DECK_Y + len * model.halfHeight + 0.45, -3.4);
        const hop = Math.pow(Math.max(0, Math.sin(time * 2.1)), 3) * 0.14;
        end.y += t > FLY_END ? hop : 0;
        endRot = new THREE.Euler(0, yaw + Math.PI / 2, Math.sin(time * 6) * hop * 1.5, 'YXZ');
      }
    }

    const k = THREE.MathUtils.smoothstep(t, BREACH_END, FLY_END);
    g.position.lerpVectors(leap, end, k);
    g.position.y += Math.sin(k * Math.PI) * 2.2;
    g.quaternion.setFromEuler(leapRot).slerp(new THREE.Quaternion().setFromEuler(endRot), k);
    const pose = k < 0.75 ? 'air' : this.lifted ? 'held' : model.isMermaid ? 'sit' : 'deck';
    // selama slow motion gerak tulang juga diperlambat
    const clock = t < BREACH_END ? t * 0.6 : time;
    model.update(clock, pose === 'air' ? 1 : 0.6, pose);

    const at = new THREE.Vector3(this.spot.x, sea, this.spot.z);
    if (t < 2.2) this.splash.emit(at, Math.round((t < 1 ? 26 : 9) * Math.min(1, 0.3 + len * 0.3)), 0.8 + len * 0.7, (t < 1 ? 4 : 2.2) + len * 1.4);
    if (t < FLY_END + 1.5) {
      // air menetes dan memercik dari badan
      const drip = g.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * len * 0.5, (Math.random() - 0.7) * len * 0.5, (Math.random() - 0.5) * len * 0.5));
      this.splash.emit(drip, 5, 0.7, 0.8);
    }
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
