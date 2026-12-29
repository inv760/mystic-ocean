import * as THREE from 'three';
import type { Creature } from '../data/creatures';
import { BED_Y, DECK_Y, disposeGroup } from './boatModel';
import { contactShadow } from './contactShadow';
import { CRANE_BASE, createCrane } from './crane';
import { CreatureModel, preloadCreature } from './creatureModel';
import { createFisherHand } from './fisherHand';
import { createFisherman, HAND } from './fisherman';
import { CAST_TIME, type FishingSystem } from './FishingSystem';
import { SplashSystem } from './SplashSystem';
import { waterHeight } from './waves';

const LINE_POINTS = 24;
const STAND = new THREE.Vector3(0.9, DECK_Y + 0.22, -5.5); // nelayan di haluan
const ASIDE = new THREE.Vector3(-2.1, DECK_Y - 0.15, -3.2); // menyingkir saat tangkapan besar
const BED = new THREE.Vector3(0, BED_Y, -4.15); // tengah lantai papan
const BIG = 1.3; // meter; lebih panjang dari ini digantung di luar haluan
// close-up tangkapan gantung: titik kail di mulut dan arah kamera (koordinat kapal)
const HOOK = new THREE.Vector3(STAND.x, DECK_Y + 2.7, STAND.z);
const VIEW = new THREE.Vector3(0.3, 0, 1).normalize();
const VIEW_BIG = new THREE.Vector3(1, 0, 0.3).normalize(); // dari samping, tanpa terhalang kapal
// putaran agar sisi terbaik menghadap kamera (bawaan: tampak samping)
const FACE: Record<string, number> = { penyu_kembar: 1.25, siput_kosmik: 0.2 };
const LUNGE_EVERY = 1.8; // detik antar amukan
// badan lebar (sayap, sirip dayung) perlu ruang lebih saat diputar
const SPREAD: Record<string, number> = { penyu_kembar: 0.8, peri_ubur: 0.9, siput_kosmik: 0.9 };
const CRANE_KG = 100; // mulai berat ini diangkat dengan derek
const LONGEST = 6.5; // panjang model terbesar (meter)
// seberapa besar tangkapan mengisi layar menurut beratnya: [kg, porsi tinggi layar]
const FILL: [number, number][] = [[0.5, 0.36], [5, 0.48], [30, 0.6], [100, 0.72], [400, 0.84], [1200, 0.95]];

function fillFor(weight: number): number {
  const i = FILL.findIndex(([kg]) => weight <= kg);
  if (i <= 0) return FILL[i === 0 ? 0 : FILL.length - 1][1];
  const [[a, x], [b, y]] = [FILL[i - 1], FILL[i]];
  return x + (y - x) * Math.log(weight / a) / Math.log(b / a);
}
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
  private trimMat = new THREE.MeshStandardMaterial({ color: '#1f6fe0', roughness: 0.25, metalness: 0.8 });
  private rings: THREE.Mesh[] = [];
  private bobber = new THREE.Group();
  private tip = new THREE.Vector3();
  private spot = new THREE.Vector3();
  private model: CreatureModel | null = null;
  private catchShadow = contactShadow(2.9, 1.1, 0.6); // di lantai papan, di bawah tangkapan
  private bend = -1;
  private hand = createFisherHand();
  private leader = new THREE.Group(); // senar pendek dan mata kail saat digantung
  private strand: THREE.Mesh;
  private hook: THREE.Mesh;
  /** arah cahaya isian tambahan saat close-up (null = tidak perlu) */
  closeLight: THREE.Vector3 | null = null;
  /** dipanggil tiap kali tangkapan yang digantung mengamuk */
  onLunge: () => void = () => undefined;
  private lunges = 0;
  private face = 0;
  private weight = 1;
  private spread = 1;
  private spin = 0; // putaran dari geseran jari
  private spinSpeed = 0;
  private turned = false; // sudah diputar pemain: gerak putar otomatis dikurangi
  private crane = createCrane();

  constructor(private boat: THREE.Group) {
    this.fisherman.position.copy(STAND);
    this.rod = new THREE.Mesh(new THREE.BufferGeometry(), this.rodMat);
    this.fisherman.add(contactShadow(1, 1, 0.65));
    this.catchShadow.position.set(BED.x, BED.y + 0.012, BED.z);
    this.catchShadow.visible = false;
    const steel = new THREE.MeshStandardMaterial({ color: '#e8eef5', roughness: 0.25, metalness: 0.7 });
    this.strand = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6), steel);
    this.hook = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 8, 20, Math.PI * 1.6), steel);
    this.leader.add(this.strand, this.hook);
    this.leader.visible = false;
    boat.add(this.fisherman, this.rod, this.catchShadow);
    this.group.add(this.hand, this.leader, this.crane.group);
    const ring = new THREE.TorusGeometry(0.028, 0.009, 8, 16);
    for (let i = 0; i < 7; i++) this.rings.push(new THREE.Mesh(ring, this.trimMat));
    boat.add(...this.rings);
    this.setBend(0);

    const geo = new THREE.BufferGeometry().setAttribute(
      'position', new THREE.BufferAttribute(new Float32Array(LINE_POINTS * 3), 3));
    this.line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#eef6ff', transparent: true, opacity: 0.8 }));
    this.line.frustumCulled = false;

    const half = (color: string, start: number) => new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, start, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color, roughness: 0.3, emissive: color, emissiveIntensity: 0.55 })); // menyala di gelap
    this.bobber.add(half('#e5392f', 0), half('#f4f4f4', Math.PI / 2));
    this.group.add(this.line, this.bobber, this.splash.points);
  }

  /** Warna batang dan gelang sesuai pancing yang dipakai. */
  setRod(rod: { color: string; trim: string; glow: number }): void {
    this.rodMat.color.set(rod.color);
    this.rodMat.emissive.set(rod.color).multiplyScalar(rod.glow);
    this.trimMat.color.set(rod.trim);
    this.trimMat.emissive.set(rod.trim).multiplyScalar(rod.glow);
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
    const along = new THREE.Vector3(0, 0, 1);
    this.rings.forEach((r, i) => {
      const t = 0.06 + i * 0.155;
      r.position.copy(curve.getPointAt(t));
      r.quaternion.setFromUnitVectors(along, curve.getTangentAt(t));
    });
  }

  tint(color: string, strength: number): void {
    this.splash.tint(color, strength);
  }

  onCast(creature: Creature): void {
    preloadCreature(creature);
    this.clearCreature();
    this.boat.updateWorldMatrix(true, false);
    this.spot.copy(this.boat.localToWorld(new THREE.Vector3(2.2, 0, -16.5)));
  }

  onSplash(big: boolean): void {
    this.splash.emit(this.bobberPos, big ? 450 : 50, big ? 2.6 : 0.9, big ? 7 : 2.6);
  }

  /** Geser layar untuk memutar tangkapan yang digantung (radian). */
  turn(angle: number): boolean {
    if (!this.lifted || !this.hand.visible && !this.crane.group.visible) return false;
    this.spin += angle;
    this.spinSpeed = angle;
    this.turned = true;
    return true;
  }

  /** Siapkan model tangkapan sejak kail tersangkut. */
  onHooked(creature: Creature, length: number, weight: number): void {
    this.clearCreature();
    this.weight = weight;
    this.model = new CreatureModel(creature, Math.min(length, creature.category === 'mermaid' ? 3.2 : LONGEST));
    this.face = FACE[creature.model!] ?? 0;
    this.spread = SPREAD[creature.model!] ?? 1;
    this.lunges = 0;
    this.spin = this.spinSpeed = 0;
    this.turned = false;
    this.group.add(this.model.group);
  }

  onCaught(creature: Creature, length: number, weight: number): void {
    if (!this.model) this.onHooked(creature, length, weight);
    this.group.add(this.model!.group);
    this.model!.group.scale.setScalar(this.model!.length); // adegan bawah laut boleh membesarkannya
    const size = this.model!.length;
    this.splash.emit(this.spot, Math.round(160 + size * 220), 1 + size, 4 + size * 1.6);
  }

  /** Latar dikaburkan halus hanya saat cut scene memperlihatkan tangkapan. */
  depthOfField(f: FishingSystem): number {
    if (f.phase !== 'caught' || !this.model) return 0;
    return THREE.MathUtils.smoothstep(f.t, BREACH_END + 0.8, FLY_END + 0.6) * (1 - 0.7 * THREE.MathUtils.smoothstep(f.t, 11, this.cineLength()));
  }

  clearCreature(): void {
    this.fisherman.position.copy(STAND);
    this.fisherman.rotation.y = 0;
    this.fisherman.visible = true;
    this.hand.visible = this.leader.visible = this.crane.group.visible = false;
    this.closeLight = null;
    this.model?.dispose();
    this.model = null;
  }

  /** Lama cut scene: duyung paling panjang. */
  cineLength(): number {
    return this.lifted ? 11 : 15;
  }

  get creature(): CreatureModel | null {
    return this.model;
  }

  /** Selama melawan, kamera tetap di bawah laut. */
  shot(f: FishingSystem): 'under' | 'surface' {
    return f.phase === 'fight' ? 'under' : 'surface';
  }

  private get lifted(): boolean {
    return !!this.model && this.model.category !== 'mermaid';
  }

  /** Panjang tampil saat digantung: ikan kecil sedikit diperbesar agar jelas. */
  private shownLength(): number {
    return Math.max(this.model!.length, 0.75);
  }

  private frameHeight(): number {
    return this.shownLength() / (fillFor(this.weight) * this.spread);
  }

  private get heavy(): boolean {
    return this.lifted && this.weight >= CRANE_KG;
  }

  /** Suara air mengikuti keadaan: tangkapan basah masih menetes. */
  get wet(): boolean {
    return !!this.model;
  }

  private get big(): boolean {
    return this.shownLength() > BIG || this.heavy;
  }

  /** Arah dari tangkapan ke kamera close-up (koordinat dunia). */
  private viewDir(): THREE.Vector3 {
    const v = this.big ? VIEW_BIG : VIEW;
    return this.world(v.x, 0, v.z).sub(this.world(0, 0, 0));
  }

  /** Titik kail: yang besar digantung lebih tinggi, di air depan haluan. */
  private hookPoint(): THREE.Vector3 {
    const len = this.shownLength();
    if (!this.big) return this.world(HOOK.x, HOOK.y, HOOK.z);
    return this.world(HOOK.x, Math.max(HOOK.y, len * 1.1 + 1.1), STAND.z - 1.2 - len * 0.9);
  }

  /** Kekuatan amukan saat ini (0..1). */
  private rage(t: number): number {
    const p = (t - FLY_END - 0.7) % LUNGE_EVERY;
    return t < FLY_END + 0.7 || p > 1 ? 0 : Math.sin(p * Math.PI);
  }

  private world(x: number, y: number, z: number): THREE.Vector3 {
    return this.boat.localToWorld(new THREE.Vector3(x, y, z));
  }

  /** Kamera selama memancing; null = kamera bebas di belakang kapal. */
  cameraPose(f: FishingSystem): CameraPose | null {
    if (f.phase === 'idle') return null;
    const model = this.model;
    if (f.phase !== 'caught' || !model) {
      return { position: this.world(4.4, DECK_Y + 3.2, -0.6), target: this.world(0.4, 1.9, -7.5).lerp(this.bobberPos, 0.35), cut: 'wait' };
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
      // close-up: seluruh badan terlihat, hanya tangan nelayan di bagian atas layar
      const frame = this.frameHeight();
      const dir = this.viewDir();
      const right = new THREE.Vector3(dir.z, 0, -dir.x);
      const target = this.hookPoint();
      target.y -= frame * THREE.MathUtils.clamp(fillFor(this.weight) * 0.5 - 0.07, 0.15, 0.41);
      // setelah cut scene, geser agar tidak tertutup kartu di kanan
      if (done) target.addScaledVector(right, frame * 0.3);
      const distance = frame / (2 * Math.tan(THREE.MathUtils.degToRad(55 / 2))) * (1.08 - e * 0.06);
      const position = target.clone().addScaledVector(dir, distance);
      position.y += frame * 0.04;
      // guncangan kamera saat tangkapan mengamuk
      const shake = this.rage(f.t) * frame * (done ? 0.004 : 0.012);
      position.x += Math.sin(f.t * 47) * shake;
      position.y += Math.sin(f.t * 59) * shake;
      return { position, target, cut: 'reveal' };
    }
    return this.lyingPose(f.t, done);
  }

  /** Duyung telentang: dekat di wajah, menyusuri badan sampai ekor, lalu seluruhnya. */
  private lyingPose(t: number, done: boolean): CameraPose {
    const model = this.model!;
    const bone = (name: string, fallback: THREE.Vector3) =>
      model.group.getObjectByName(name)?.getWorldPosition(new THREE.Vector3()) ?? fallback;
    const center = this.world(BED.x, BED.y + 0.2, BED.z);
    const head = bone('head', center).add(new THREE.Vector3(0, 0.05, 0));
    const tail = bone('tail4', center);
    const up = new THREE.Vector3(0, 1, 0);
    const bow = this.world(0, 0, -1).sub(this.world(0, 0, 0));
    const along = tail.clone().sub(head).normalize();
    const offset = (height: number, front: number, side: number) =>
      new THREE.Vector3().addScaledVector(up, height).addScaledVector(bow, front).addScaledVector(along, side);

    const pan = THREE.MathUtils.smoothstep(t, 8, 11.2); // wajah -> ekor
    const wide = THREE.MathUtils.smoothstep(t, 11.4, 13.4);
    const close = head.clone().add(offset(1.05 - THREE.MathUtils.smoothstep(t, FLY_END, 8) * 0.2, 0.45, 0.4));
    const sweep = tail.clone().add(offset(1.5, 0.8, -0.2));
    const position = close.lerp(sweep, pan).lerp(this.world(0.9, BED_Y + 3.3, -7.6), wide);
    const target = head.clone().lerp(tail, pan).lerp(this.world(done ? -1 : 0, BED_Y + 0.1, -4.1), wide);
    return { position, target, cut: 'face' };
  }

  update(dt: number, time: number, f: FishingSystem): void {
    const fishing = f.phase !== 'idle';
    this.catchShadow.visible = !!this.model && f.phase === 'caught' && !this.lifted && f.t > FLY_END - 0.2;
    this.catchShadow.scale.setScalar(this.model ? this.model.length / 2.4 : 1);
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
    }
    this.splash.update(dt * slow);
  }

  /** Lompat dari air (slow motion), lalu digantung di tangan nelayan, atau (duyung) dibaringkan di dek. */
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

    const k = THREE.MathUtils.smoothstep(t, BREACH_END, FLY_END);
    let end: THREE.Vector3;
    const endQ = new THREE.Quaternion();
    if (this.lifted) {
      const shown = THREE.MathUtils.lerp(len, this.shownLength(), k);
      g.scale.setScalar(shown);
      const dir = this.viewDir();
      const toCamera = Math.atan2(dir.x, dir.z);
      const rage = this.rage(t);
      // kepala ke atas; badan berputar di kail, lalu sesekali menyentak liar
      const auto = this.turned ? 0.2 : 1;
      this.spinSpeed *= 0.9;
      this.spin += this.spinSpeed * 0.35; // masih berputar sebentar setelah jari dilepas
      const turn = this.spin + (Math.sin(time * 1.3) * 0.4 + Math.sin(time * 13) * rage * 0.75) * auto;
      endQ.setFromEuler(model.isMermaid
        ? new THREE.Euler(Math.sin(time * 7) * rage * 0.3, toCamera + turn, 0, 'YXZ')
        : new THREE.Euler(Math.PI / 2 + Math.sin(time * 2.7) * 0.08, toCamera - Math.PI / 2 + this.face + turn, Math.sin(time * 3.4) * 0.1, 'YXZ'));
      // ayunan bandul ke kiri-kanan layar
      endQ.premultiply(new THREE.Quaternion().setFromAxisAngle(dir,
        Math.sin(time * 2.3) * 0.1 + Math.sin(time * 9) * rage * 0.42));
      // menerjang ke arah kamera sambil menarik tangan nelayan
      const hook = this.hookPoint().addScaledVector(dir, rage * this.frameHeight() * 0.1);
      hook.y -= Math.abs(Math.sin(time * 11)) * rage * this.frameHeight() * 0.025;
      end = hook.clone().sub(model.mouth.clone().multiplyScalar(shown).applyQuaternion(endQ));
      this.showHand(t >= FLY_END, hook, dir);
      const count = t < FLY_END + 0.7 ? 0 : Math.floor((t - FLY_END - 0.7) / LUNGE_EVERY) + 1;
      if (count > this.lunges) {
        this.lunges = count;
        if (t < this.cineLength() + 0.5) this.onLunge();
      }
      if (rage > 0.3) this.splash.emit(end, 10, 0.4 + shown * 0.4, 1.5 + shown); // air terlempar dari badan
      if (t > FLY_END) {
        for (let i = Math.min(9, 2 + Math.round(shown)); i > 0; i--) {
          this.splash.drip(end.x + (Math.random() - 0.5) * shown * 0.3, end.y + (Math.random() - 0.6) * shown * 0.8,
            end.z + (Math.random() - 0.5) * shown * 0.3, Math.random() < 0.12);
        }
      }
    } else {
      this.fisherman.position.copy(ASIDE);
      this.fisherman.rotation.y = -Math.PI * 0.72;
      // telentang melintang di lantai papan, wajah ke atas
      end = this.world(BED.x, BED.y + len * 0.075, BED.z);
      endQ.setFromEuler(new THREE.Euler(-Math.PI / 2, yaw + Math.PI / 2, 0, 'YXZ'));
      if (t > FLY_END + 1.5 && Math.random() < 0.7) {
        // sisa air masih mengalir dari kulit dan sisik
        this.splash.drip(end.x + (Math.random() - 0.5) * len * 0.8, end.y + 0.12, end.z + (Math.random() - 0.5) * 0.5, false);
      }
    }

    g.position.lerpVectors(leap, end, k);
    g.position.y += Math.sin(k * Math.PI) * 2.2;
    g.quaternion.setFromEuler(leapRot).slerp(endQ, k);
    const pose = k < 0.75 ? 'air' : !this.lifted ? 'lie' : model.isMermaid ? 'air' : 'hang';
    // selama slow motion gerak tulang juga diperlambat
    const clock = t < BREACH_END ? t * 0.6 : time;
    model.update(clock, pose === 'air' ? 1 : 0.6, pose);

    const at = new THREE.Vector3(this.spot.x, sea, this.spot.z);
    if (t < 2.2) this.splash.emit(at, Math.round((t < 1 ? 26 : 9) * Math.min(1, 0.3 + len * 0.3)), 0.8 + len * 0.7, (t < 1 ? 4 : 2.2) + len * 1.4);
    if (t < FLY_END + (this.lifted ? 0 : 1.5)) {
      // air menetes dan memercik dari badan
      const drip = g.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * len * 0.5, (Math.random() - 0.7) * len * 0.5, (Math.random() - 0.5) * len * 0.5));
      this.splash.emit(drip, 5, 0.7, 0.8);
    }
  }

  private showHand(on: boolean, hook: THREE.Vector3, dir: THREE.Vector3): void {
    const heavy = this.heavy;
    this.hand.visible = this.leader.visible = on && !heavy;
    this.crane.group.visible = on && heavy;
    this.fisherman.visible = !on || heavy;
    this.closeLight = on ? dir : null;
    if (!on) return;
    const frame = this.frameHeight();
    if (heavy) {
      // nelayan memutar winch di kaki derek
      this.fisherman.position.set(CRANE_BASE.x + 0.75, STAND.y - 0.1, CRANE_BASE.z + 0.55);
      const still = this.hookPoint(); // katrol diam; kail ikut tersentak
      still.y += frame * 0.075;
      this.crane.set(this.world(CRANE_BASE.x, CRANE_BASE.y, CRANE_BASE.z), still, hook,
        THREE.MathUtils.clamp(frame * 0.2, 0.6, 1.3));
      return;
    }
    const gap = frame * 0.11;
    this.hand.position.set(hook.x, hook.y + gap, hook.z);
    // lengan masuk dari atas, agak miring ke kanan layar
    this.hand.rotation.set(0.1, Math.atan2(dir.x, dir.z), -0.4, 'YXZ');
    this.hand.scale.setScalar(THREE.MathUtils.clamp(frame * 0.55, 1.05, 2.3));
    this.strand.position.set(hook.x, hook.y + gap / 2, hook.z);
    this.strand.scale.set(1, gap, 1);
    this.hook.position.copy(hook);
    this.hook.rotation.set(0, Math.atan2(dir.x, dir.z), Math.PI * 0.7, 'YXZ');
  }

  dispose(): void {
    this.clearCreature();
    this.splash.dispose();
    this.crane.dispose();
    this.line.geometry.dispose();
    (this.line.material as THREE.Material).dispose();
    disposeGroup(this.bobber);
    // nelayan dan joran menjadi anak perahu, dibuang bersama perahu
  }
}
