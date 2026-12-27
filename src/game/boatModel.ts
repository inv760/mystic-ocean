import * as THREE from 'three';
import { woodTexture } from './textures';

const LENGTH = 5.2;
const KEEL = -0.35;

// Harus sama dengan bentuk lambung di ocean.frag
function halfBeam(u: number): number {
  return u < 0.62
    ? 0.95 * Math.pow(Math.sin((u / 0.62) * (Math.PI / 2)), 0.75)
    : 0.95 * (1 - 0.3 * Math.pow((u - 0.62) / 0.38, 2));
}
const gunwale = (u: number) => 0.42 + 0.28 * Math.pow(2 * u - 1, 2);
const zOf = (u: number) => u * LENGTH - LENGTH / 2;

function hullPoint(u: number, s: number, side: number, inset: number): THREE.Vector3 {
  const x = side * halfBeam(u) * Math.pow(Math.sin((s * Math.PI) / 2), 0.6) * inset;
  const y = KEEL + (gunwale(u) - KEEL) * Math.pow(s, 1.6) + (1 - inset) * 0.4 * (1 - s);
  return new THREE.Vector3(x, y, zOf(u));
}

/** Permukaan dari fungsi (a, b) -> titik. */
function surface(na: number, nb: number, fn: (a: number, b: number) => THREE.Vector3): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= na; i++) {
    for (let j = 0; j <= nb; j++) {
      const p = fn(i / na, j / nb);
      pos.push(p.x, p.y, p.z);
      uv.push(i / na, j / nb);
    }
  }
  for (let i = 0; i < na; i++) {
    for (let j = 0; j < nb; j++) {
      const a = i * (nb + 1) + j, b = a + nb + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const tube = (pts: THREE.Vector3[], radius: number, mat: THREE.Material, segments = 48) =>
  new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segments, radius, 8), mat);

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function createBoat(): THREE.Group {
  const boat = new THREE.Group();
  const std = (p: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...p });

  const hullMat = std({ map: woodTexture('#5b3318', 8, 2, 1), roughness: 0.55 });
  const innerMat = std({ map: woodTexture('#8a5a30', 8, 2, 1), roughness: 0.75 });
  const deckMat = std({ map: woodTexture('#9b6c3e', 6, 1, 1), roughness: 0.7 });
  const railMat = std({ map: woodTexture('#6e3f1c', 2, 6, 1), roughness: 0.4 });
  const ropeMat = std({ color: '#b9a27a', roughness: 1 });
  const metalMat = std({ color: '#c3c8cc', metalness: 0.9, roughness: 0.25 });
  const blackMat = std({ color: '#14171a', metalness: 0.5, roughness: 0.35 });
  const tackleMat = std({ color: '#1f5f56', roughness: 0.45 });

  for (const side of [-1, 1]) {
    boat.add(new THREE.Mesh(surface(48, 16, (u, s) => hullPoint(u, s, side, 1)), hullMat));
    boat.add(new THREE.Mesh(surface(48, 16, (u, s) => hullPoint(u, s, side, 0.93)), innerMat));
    const rail = Array.from({ length: 25 }, (_, i) => hullPoint(i / 24, 1, side, 0.965));
    boat.add(tube(rail, 0.055, railMat, 96));
    for (let i = 2; i <= 9; i++) {
      const rib = Array.from({ length: 9 }, (_, j) => hullPoint(i / 10, j / 8, side, 0.915));
      boat.add(tube(rib, 0.028, railMat, 24));
    }
  }

  // Cermin buritan
  boat.add(new THREE.Mesh(surface(16, 12, (a, s) => hullPoint(1, s, a * 2 - 1, 1)), hullMat));
  // Lantai, di atas garis air
  boat.add(new THREE.Mesh(
    surface(32, 4, (a, b) => {
      const u = 0.1 + a * 0.9;
      return v((b * 2 - 1) * halfBeam(u) * 0.74, -0.05, zOf(u));
    }),
    deckMat,
  ));
  // Bangku
  for (const u of [0.3, 0.6, 0.92]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(halfBeam(u) * 1.78, 0.06, 0.28), deckMat);
    seat.position.set(0, 0.24, zOf(u));
    boat.add(seat);
  }

  // Gulungan tali
  const coil = Array.from({ length: 121 }, (_, i) => {
    const a = (i / 120) * Math.PI * 10;
    const r = 0.24 - (i / 120) * 0.08;
    return v(0.3 + Math.cos(a) * r, -0.01 + (i / 120) * 0.1, -1.0 + Math.sin(a) * r);
  });
  boat.add(tube(coil, 0.022, ropeMat, 400));

  // Kotak perlengkapan
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.32), tackleMat);
  box.position.set(-0.45, 0.08, 0.95);
  const handle = tube([v(-0.6, 0.2, 0.95), v(-0.55, 0.28, 0.95), v(-0.35, 0.28, 0.95), v(-0.3, 0.2, 0.95)], 0.018, blackMat);
  boat.add(box, handle);

  // Ember
  const bucket = new THREE.Mesh(
    new THREE.LatheGeometry([
      new THREE.Vector2(0, 0), new THREE.Vector2(0.15, 0),
      new THREE.Vector2(0.2, 0.32), new THREE.Vector2(0.215, 0.33),
    ], 32),
    metalMat,
  );
  bucket.position.set(0.45, -0.05, 1.05);
  boat.add(bucket);

  // Joran di dudukan, dengan cincin, reel, senar, dan kail
  const rod = new THREE.CatmullRomCurve3([v(0.62, 0.15, 0.55), v(0.9, 0.85, 0.0), v(1.25, 1.55, -0.8), v(1.65, 1.95, -1.7)]);
  boat.add(tube(rod.getPoints(12), 0.022, blackMat));
  boat.add(tube([rod.getPoint(0), rod.getPoint(0.14)], 0.04, railMat, 8));
  for (const t of [0.35, 0.55, 0.72, 0.86, 1]) {
    const guide = new THREE.Mesh(new THREE.TorusGeometry(0.035 * (1.3 - t * 0.6), 0.006, 6, 20), metalMat);
    guide.position.copy(rod.getPoint(t));
    guide.lookAt(guide.position.clone().add(rod.getTangent(t)));
    boat.add(guide);
  }
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.09, 24), metalMat);
  reel.position.copy(rod.getPoint(0.17)).y -= 0.09;
  reel.rotation.z = Math.PI / 2;
  boat.add(reel);

  const tip = rod.getPoint(1);
  const end = v(tip.x, 0.75, tip.z);
  boat.add(tube([tip, end], 0.003, metalMat, 4));
  boat.add(tube(
    [end, v(end.x, 0.62, end.z), v(end.x + 0.05, 0.57, end.z), v(end.x + 0.09, 0.62, end.z), v(end.x + 0.07, 0.66, end.z)],
    0.009, metalMat,
  ));

  boat.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });
  return boat;
}

export function disposeGroup(group: THREE.Group): void {
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    const mat = o.material as THREE.MeshStandardMaterial;
    mat.map?.dispose();
    mat.dispose();
  });
}
