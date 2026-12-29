// Gelombang Gerstner. Parameter yang sama dikirim ke shader, sehingga perahu mengikuti air.
// [arahX, arahZ, kecuraman, panjangGelombang]
export const WAVES: ReadonlyArray<readonly [number, number, number, number]> = [
  [1.0, 0.3, 0.10, 31],
  [0.7, 0.7, 0.10, 17],
  [-0.2, 1.0, 0.09, 11],
  [0.9, -0.5, 0.08, 6.5],
  [-0.8, -0.3, 0.07, 4.1],
  [0.3, -1.0, 0.06, 2.6],
];

/** Skala kecuraman gelombang: rawa jauh lebih tenang daripada laut. */
let scale = 1;
export function setWaveScale(value: number): void {
  scale = value;
}

/** Posisi permukaan untuk titik grid (x, z); harus sama dengan ocean.vert. */
export function gerstner(x: number, z: number, t: number) {
  let px = x, py = 0, pz = z;
  for (const [dx, dz, steep, len] of WAVES) {
    const k = (2 * Math.PI) / len;
    const c = Math.sqrt(9.8 / k);
    const n = Math.hypot(dx, dz);
    const ux = dx / n, uz = dz / n;
    const f = k * (ux * x + uz * z - c * t);
    const a = (steep * scale) / k;
    px += ux * a * Math.cos(f);
    py += a * Math.sin(f);
    pz += uz * a * Math.cos(f);
  }
  return { x: px, y: py, z: pz };
}

/** Tinggi air pada koordinat dunia (membalik pergeseran horizontal Gerstner). */
export function waterHeight(x: number, z: number, t: number): number {
  let gx = x, gz = z;
  for (let i = 0; i < 4; i++) {
    const p = gerstner(gx, gz, t);
    gx -= p.x - x;
    gz -= p.z - z;
  }
  return gerstner(gx, gz, t).y;
}
