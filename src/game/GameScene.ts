import * as THREE from 'three';
import { loadSave, writeSave, type Quality } from '../storage/saveSystem';
import { BoatController } from './BoatController';
import { CameraController } from './CameraController';
import { OceanSystem } from './OceanSystem';
import { SkySystem } from './SkySystem';
import { QUALITY } from './quality';
import { input } from './inputState';

export interface Telemetry { x: number; z: number; heading: number; speed: number; fps: number }

export class GameScene {
  paused = false;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 2000);
  private sunDir = new THREE.Vector3(-0.45, 0.32, -0.83).normalize();
  private sun = new THREE.DirectionalLight('#ffd9a8', 3.2);
  private ocean: OceanSystem;
  private sky: SkySystem;
  private boat: BoatController;
  private view: CameraController;
  private quality: Quality;
  private scale = 1; // resolusi dinamis
  private time = 0;
  private last = performance.now();
  private frames = 0;
  private fpsClock = 0;
  private saveClock = 0;
  private fps = 60;

  constructor(private canvas: HTMLCanvasElement, private onTelemetry: (t: Telemetry) => void) {
    const save = loadSave();
    this.quality = save.quality;
    const q = QUALITY[this.quality];

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.ocean = new OceanSystem(this.sunDir, q.rings, q.segments, q.detail);
    this.sky = new SkySystem(this.sunDir);
    this.boat = new BoatController(save.boat.x, save.boat.z, save.boat.heading);
    this.view = new CameraController(this.camera, canvas);

    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -5;
    sc.right = sc.top = 5;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(
      this.sky.mesh, this.ocean.mesh, this.boat.group, this.sun, this.sun.target,
      new THREE.HemisphereLight('#bcd9ff', '#3a2a1a', 1.4),
    );

    this.camera.position.set(save.boat.x, 3, save.boat.z + 7);
    this.applyQuality(this.quality);
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.persist);
    this.renderer.setAnimationLoop(this.tick);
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
    // material perlu dikompilasi ulang saat bayangan berubah
    this.boat.group.traverse((o) => {
      if (o instanceof THREE.Mesh) (o.material as THREE.Material).needsUpdate = true;
    });
    this.resize();
  }

  resetCamera(): void {
    this.view.reset();
  }

  private resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, QUALITY[this.quality].pixelRatio) * this.scale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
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
      this.boat.update(dt, this.time, input.x, input.y);
      this.saveClock += dt;
      if (this.saveClock > 3) {
        this.saveClock = 0;
        this.persist();
      }
    }
    const { x, z, heading, speed } = this.boat;
    this.view.update(dt, this.boat.position, heading);
    this.ocean.update(this.time, x, z, heading, speed);
    this.sky.update(this.time, this.camera.position);
    this.sun.target.position.copy(this.boat.position);
    this.sun.position.copy(this.boat.position).addScaledVector(this.sunDir, 20);
    this.renderer.render(this.scene, this.camera);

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
    this.ocean.dispose();
    this.sky.dispose();
    this.boat.dispose();
    this.renderer.dispose();
    this.canvas.style.cssText = '';
  }
}
