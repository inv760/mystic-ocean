import * as THREE from 'three';
import { loadSave, writeSave, type Quality } from '../storage/saveSystem';
import { BoatController } from './BoatController';
import { CameraController } from './CameraController';
import { OceanSystem } from './OceanSystem';
import { SkySystem } from './SkySystem';
import { QUALITY } from './quality';
import { input } from './inputState';
import { FishingSystem, type Catch, type FishEvent, type Phase } from './FishingSystem';
import { FishingView } from './FishingView';
import { GyroSystem } from './GyroSystem';
import { PostFX } from './PostFX';
import { MIRROR_LAYER, WaterMirror } from './WaterMirror';
import { UnderwaterScene } from './UnderwaterScene';
import { AquariumScene } from './AquariumScene';
import { SwampDecor } from './SwampDecor';
import { StrikeFX } from './StrikeFX';
import { rodById } from '../data/shop';
import { THEME } from './theme';
import { mission } from '../data/missions';
import type { HapticSystem } from './HapticSystem';
import type { AudioSystem } from './AudioSystem';
import { BOSS_EVERY, BOSS_REST, BOSS_RETRY, bossOf, type Bait, type Creature, type Place } from '../data/creatures';

export interface Telemetry { x: number; z: number; heading: number; speed: number; fps: number }

export interface FishingState {
  phase: Phase; tension: number; progress: number; surging: boolean; message: string; result: Catch | null;
  /** pengambilan gambar aktif dan apakah cut scene masih berjalan */
  shot: 'surface' | 'under'; cine: boolean;
  /** tangkapan lagi sampai boss muncul (0 = sedang menunggu) */
  bossIn: number;
}

/** Makhluk besar bersuara seperti monster; duyung tidak. */
const isBig = (c: Creature, weight: number) =>
  c.category === 'big' || c.category === 'monster' || c.category === 'boss' || (c.category !== 'mermaid' && weight >= 100);

export class GameScene {
  paused = false;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 2000);
  private sunDir = new THREE.Vector3(-0.47, 0.22, -0.855).normalize();
  private sun = new THREE.DirectionalLight('#a9c4ee', 1.5);
  private fill = new THREE.DirectionalLight('#5a76b0', 0.3); // cahaya isian dari buritan
  private ambient = new THREE.HemisphereLight('#4d6c9e', '#1a1f28', 1.15);
  // arah lampu sedikit lebih tinggi dari matahari di gambar agar bayangan dek tidak terlalu panjang
  private lightDir = new THREE.Vector3(-0.47, 0.55, -0.7).normalize();
  private post: PostFX | null = null;
  private mirror: WaterMirror | null = null;
  private envMap: THREE.WebGLRenderTarget | null = null;
  private ocean: OceanSystem;
  private sky: SkySystem;
  private boat: BoatController;
  private view: CameraController;
  private quality: Quality;
  private place: Place = 'day';
  private scale = 1; // resolusi dinamis
  private time = 0;
  private last = performance.now();
  private frames = 0;
  private fpsClock = 0;
  private saveClock = 0;
  private fps = 60;
  private fishing = new FishingSystem((e, c) => this.onFishEvent(e, c));
  private fishView!: FishingView;
  private rippleAge = 99;
  private rippleAt = new THREE.Vector2();
  private rippleStrength = 0;
  private uiClock = 0;
  private gyro = new GyroSystem();
  private under = new UnderwaterScene();
  private decor = new SwampDecor();
  private strike = new StrikeFX();
  private bossCount = loadSave().bossCount;
  private fought = false;
  private landed = true;
  private aquarium!: AquariumScene;

  constructor(
    private canvas: HTMLCanvasElement,
    private onTelemetry: (t: Telemetry) => void,
    private onFishing: (f: FishingState) => void,
    private haptic: HapticSystem,
    private audio: AudioSystem,
  ) {
    const save = loadSave();
    this.quality = save.quality;
    const q = QUALITY[this.quality];

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.sky = new SkySystem(this.sunDir);
    this.ocean = new OceanSystem(this.sunDir, this.sky.map, q.rings, q.segments, q.detail);
    this.sky.onReady = () => this.refreshSky();
    this.boat = new BoatController(save.boat.x, save.boat.z, save.boat.heading);
    this.view = new CameraController(this.camera, canvas);
    this.aquarium = new AquariumScene(canvas);
    this.fishView = new FishingView(this.boat.group);
    this.setRod(save.rod);
    this.fishView.onLunge = () => {
      this.haptic.play('surge');
      const h = this.fishing.hooked;
      if (h) this.audio.flop(h.weight, isBig(h.creature, h.weight));
    };

    this.fill.position.set(0.4, 0.5, 1);
    canvas.addEventListener('pointerdown', this.turnStart);
    canvas.addEventListener('pointermove', this.turnMove);
    canvas.addEventListener('pointerup', this.turnEnd);
    canvas.addEventListener('pointercancel', this.turnEnd);
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -10;
    sc.right = sc.top = 10;
    sc.near = 8;
    sc.far = 55;
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.045;
    this.sun.shadow.intensity = 0.74; // bayangan tidak pekat
    this.scene.add(
      this.sky.mesh, this.ocean.mesh, this.boat.group, this.sun, this.sun.target,
      this.ambient,
      this.fishView.group,
      this.decor.group,
      this.fill,
    );

    this.camera.position.set(save.boat.x, 7, save.boat.z + 16);
    this.applyQuality(this.quality);
    this.setPlace(save.place);
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.persist);
    this.renderer.setAnimationLoop(this.tick);
  }

  private refreshSky(): void {
    this.envMap?.dispose();
    this.envMap = this.sky.environment(this.renderer);
    this.scene.environment = this.envMap.texture;
    this.scene.environmentIntensity = THEME[this.place].env;
    this.under.setEnvironment(this.envMap.texture);
  }

  /** Ganti tempat memancing. */
  setPlace(place: Place): void {
    this.place = place;
    const t = THEME[place];
    this.sky.setPlace(place);
    this.ocean.setPlace(place, this.sky.map);
    this.decor.setPlace(place);
    this.under.setPlace(place);
    this.audio.setPlace(place);
    this.fishView.tint(t.splash[0], t.splash[1]);
    this.sun.color.set(t.sun[0]);
    this.sun.intensity = t.sun[1];
    this.ambient.color.set(t.ambient[0]);
    this.ambient.groundColor.set(t.ambient[1]);
    this.ambient.intensity = t.ambient[2];
    this.renderer.toneMappingExposure = t.exposure;
    for (const lamp of this.boat.group.userData.lamps as THREE.Group[]) lamp.visible = t.lanterns;
    this.post?.grade(t.night, t.bloom);
    if (this.envMap) this.refreshSky();
  }

  setRod(id: string): void {
    this.fishView.setRod(rodById(id));
  }

  applyQuality(quality: Quality): void {
    this.quality = quality;
    this.scale = 1;
    const q = QUALITY[quality];
    this.ocean.setQuality(q.rings, q.segments, q.detail);
    this.renderer.shadowMap.enabled = q.shadow > 0;
    this.sun.castShadow = q.shadow > 0;
    if (q.shadow > 0) {
      this.sun.shadow.mapSize.set(q.shadow, q.shadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.post?.dispose();
    this.post = q.post ? new PostFX(q.post, q.ao) : null;
    this.post?.grade(THEME[this.place].night, THEME[this.place].bloom);
    this.mirror?.dispose();
    this.mirror = q.mirror ? new WaterMirror() : null;
    if (!this.mirror) this.ocean.setMirror(null, 1, 1);
    for (const light of [this.sun, this.fill, this.ambient]) light.layers.enable(MIRROR_LAYER);
    // material perlu dikompilasi ulang saat bayangan berubah
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) (o.material as THREE.Material).needsUpdate = true;
    });
    this.resize();
  }

  cast(bait: Bait): void {
    this.boat.speed = 0;
    this.view.reset();
    const save = loadSave();
    const boss = this.bossIn === 0 ? bossOf(this.place) : undefined;
    this.fought = false;
    this.fishing.cast(bait, save.catches, this.place, mission(this.place, save.missions[this.place].level).target.id, rodById(save.rod), boss);
    this.publish();
  }

  private get bossIn(): number {
    return Math.max(0, BOSS_EVERY - this.bossCount[this.place]);
  }

  private countBoss(value: number): void {
    this.bossCount = { ...this.bossCount, [this.place]: value };
    writeSave({ bossCount: this.bossCount });
  }

  reel(on: boolean): void {
    if (!this.paused || !on) this.fishing.setReeling(on);
    this.publish();
  }

  cutLine(): void {
    this.fishing.cancel();
    this.publish();
  }

  finishCatch(): void {
    this.fishing.finish();
    this.fishView.clearCreature();
    this.view.reset(); // geseran saat memutar tangkapan tidak ikut memutar kamera
    this.publish();
  }

  private publish(): void {
    const { phase, tension, progress, surging, message, result, t } = this.fishing;
    const cine = phase === 'caught' && t < this.fishView.cineLength();
    this.onFishing({ phase, tension, progress, surging, message, result, shot: this.fishView.shot(this.fishing), cine, bossIn: this.bossIn });
  }

  /** Lewati cut scene. */
  skipCine(): void {
    if (this.fishing.phase === 'caught') this.fishing.t = Math.max(this.fishing.t, this.fishView.cineLength());
    this.publish();
  }

  private ripple(strength: number): void {
    this.rippleAge = 0;
    this.rippleStrength = strength;
    this.rippleAt.set(this.fishView.bobberPos.x, this.fishView.bobberPos.z);
  }

  private onFishEvent(e: FishEvent, c: Creature | null): void {
    const view = this.fishView;
    const hooked = this.fishing.hooked;
    const weight = hooked?.weight ?? 1;
    const boss = c?.category === 'boss';
    if (e === 'hooked') this.fought = true;
    else if (e === 'caught') this.countBoss(boss ? BOSS_EVERY - BOSS_REST : this.bossCount[this.place] + 1);
    else if (e === 'lost' && boss && this.fought) this.countBoss(BOSS_EVERY - BOSS_RETRY);
    this.audio.event(e, c?.rarity === 'Legendaris' || c?.rarity === 'Mitos', !!c && isBig(c, weight), weight);
    if (e === 'cast' && c) view.onCast(c);
    else if (e === 'splash') { view.onSplash(false); this.ripple(1); this.haptic.play('tap'); }
    else if (e === 'nibble') { this.ripple(0.6); this.haptic.play('nibble'); }
    else if (e === 'bite') { view.onSplash(false); this.ripple(1); this.haptic.play('bite'); }
    else if (e === 'hooked') {
      const h = this.fishing.hooked!;
      view.onHooked(h.creature, h.length, h.weight);
      this.strike.start();
      this.audio.strike();
      this.haptic.play('bite');
    }
    else if (e === 'surge' || e === 'attack' || e === 'strain') this.haptic.play(e);
    else if (e === 'caught' && c) {
      const r = this.fishing.result!;
      view.onCaught(c, r.length, r.weight);
      this.audio.slap(r.weight);
      this.landed = false;
      this.ripple(2);
      this.haptic.play(c.rarity === 'Legendaris' || c.rarity === 'Mitos' ? 'legendary' : 'caught');
    }
  }

  /** Tampilkan satu tangkapan di aquarium; null = kembali ke laut. */
  showAquarium(creature: Creature | null): void {
    this.aquarium.show(creature);
    if (creature) {
      this.aquarium.scene.environment = this.envMap?.texture ?? null;
      this.aquarium.scene.environmentIntensity = 0.7;
      this.audio.slap(3, 0.6);
    }
  }

  private dragX: number | null = null;
  private turnStart = (e: PointerEvent) => { this.dragX = e.clientX; };
  private turnEnd = () => { this.dragX = null; };
  private turnMove = (e: PointerEvent) => {
    if (this.dragX === null || this.paused || this.fishing.phase !== 'caught') return;
    // geser selebar layar = sekitar satu setengah putaran
    this.fishView.turn((e.clientX - this.dragX) / window.innerWidth * Math.PI * 3);
    this.dragX = e.clientX;
  };

  resetCamera(): void {
    this.view.reset();
  }

  private resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, QUALITY[this.quality].pixelRatio) * this.scale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.under.resize(w, h);
    this.aquarium.resize(w, h);
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.post?.setSize(size.x, size.y);
    this.mirror?.setSize(QUALITY[this.quality].mirror, w / h);
  };

  private persist = () => {
    writeSave({ boat: { x: this.boat.x, z: this.boat.z, heading: this.boat.heading } });
  };

  private tick = () => {
    const now = performance.now();
    const real = (now - this.last) / 1000;
    const dt = Math.min(real, 0.05);
    this.last = now;

    if (!this.paused) {
      this.time += dt;
      const idle = this.fishing.phase === 'idle';
      this.boat.update(dt, this.time, idle ? input.x : 0, idle ? input.y : 0);
      this.fishing.update(dt);
      if (this.fishing.phase === 'fight' && this.fishing.reeling) this.audio.reel();
      this.fishView.update(dt, this.time, this.fishing);
      this.gyro.update(dt, this.time);
      // suara mendarat di kapal
      if (!this.landed && this.fishing.phase === 'caught' && this.fishing.t > 4.5) {
        this.landed = true;
        this.audio.slap(this.fishing.result!.weight, 1.1);
        this.haptic.play('surge');
      }
      this.rippleAge += dt;
      this.saveClock += dt;
      if (this.saveClock > 3) {
        this.saveClock = 0;
        this.persist();
      }
    }
    const fighting = this.fishing.phase === 'fight';
    this.audio.setMode(this.aquarium.active ? 'tank' : !this.paused && fighting ? 'fight' : 'surface');
    if (this.aquarium.active) {
      this.aquarium.update(dt);
      this.renderer.render(this.aquarium.scene, this.aquarium.camera);
      return;
    }
    const { x, z, heading, speed } = this.boat;
    this.view.update(dt, this.boat.position, heading, this.fishView.cameraPose(this.fishing), this.gyro);
    this.ocean.ripple(this.rippleAt.x, this.rippleAt.y, this.rippleAge, this.rippleStrength);
    this.uiClock += dt;
    if (this.uiClock > 0.06 && !this.paused) {
      this.uiClock = 0;
      this.publish();
    }
    this.ocean.update(this.time, x, z, heading, speed);
    this.decor.update(this.time, x, z);
    this.sky.update(this.time, this.camera.position, this.gyro.x * 0.006);
    this.sun.target.position.copy(this.boat.position);
    // close-up tangkapan: cahaya isian datang dari arah kamera
    const close = this.fishView.closeLight;
    if (close) this.fill.position.set(close.x, 0.5, close.z);
    else this.fill.position.set(0.4, 0.5, 1);
    const [fillColor, fillPower] = close ? THEME[this.place].closeFill : THEME[this.place].fill;
    this.fill.color.set(fillColor);
    this.fill.intensity = fillPower;
    // api lentera berkedip tak menentu, sesekali hampir padam
    (this.boat.group.userData.lamps as THREE.Group[]).forEach((lamp, i) => {
      const t = this.time * 9 + i * 37;
      const dip = Math.sin(this.time * 0.83 + i * 2.1) > 0.985 ? 0.35 : 1;
      const flicker = 0.9 + Math.sin(t) * 0.05 + Math.sin(t * 2.7) * 0.05;
      (lamp.userData.light as THREE.PointLight).intensity = (lamp.userData.intensity as number) * flicker * dip;
    });
    this.sun.position.copy(this.boat.position).addScaledVector(this.lightDir, 30);
    const creature = this.fishView.creature;
    if (creature && this.fishing.phase === 'fight' && this.fishView.shot(this.fishing) === 'under') {
      this.under.update(this.paused ? 0 : dt, this.time, creature, this.fishing.surging, this.fishing.tension, this.gyro);
      this.under.render(this.renderer);
    } else {
      this.renderSurface();
    }
    this.strike.update(this.paused ? 0 : dt);
    this.strike.render(this.renderer);

    this.frames++;
    this.fpsClock += real;
    if (this.fpsClock >= 0.5) {
      this.fps = Math.round(this.frames / this.fpsClock);
      this.frames = 0;
      this.fpsClock = 0;
      this.adaptResolution();
      this.onTelemetry({ x, z, heading, speed, fps: this.fps });
    }
  };

  private renderSurface(): void {
    if (this.mirror) {
      // model dimuat belakangan, jadi lapisan pantulan dipasang tiap frame
      this.boat.group.traverse((o) => o.layers.enable(MIRROR_LAYER));
      this.fishView.group.traverse((o) => { if (o instanceof THREE.Mesh && !o.userData.noMirror) o.layers.enable(MIRROR_LAYER); });
      this.mirror.render(this.renderer, this.scene, this.camera);
      const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
      this.ocean.setMirror(this.mirror.target.texture, size.x, size.y);
    }
    if (this.post) this.post.render(this.renderer, this.scene, this.camera, this.view.focus, this.fishView.depthOfField(this.fishing));
    else this.renderer.render(this.scene, this.camera);
  }

  private adaptResolution(): void {
    const next = this.fps < 32 ? Math.max(0.6, this.scale - 0.1) : this.fps > 55 ? Math.min(1, this.scale + 0.05) : this.scale;
    if (next !== this.scale) {
      this.scale = next;
      this.resize();
    }
  }

  dispose(): void {
    this.persist();
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.persist);
    this.view.dispose();
    this.canvas.removeEventListener('pointerdown', this.turnStart);
    this.canvas.removeEventListener('pointermove', this.turnMove);
    this.canvas.removeEventListener('pointerup', this.turnEnd);
    this.canvas.removeEventListener('pointercancel', this.turnEnd);
    this.gyro.dispose();
    this.under.dispose();
    this.decor.dispose();
    this.strike.dispose();
    this.aquarium.dispose();
    this.post?.dispose();
    this.mirror?.dispose();
    this.envMap?.dispose();
    this.ocean.dispose();
    this.sky.dispose();
    this.fishView.dispose();
    this.boat.dispose();
    this.renderer.dispose();
    this.canvas.style.cssText = '';
  }
}
