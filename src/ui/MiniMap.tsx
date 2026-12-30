import { useEffect, useRef } from 'react';
import type { Telemetry } from '../game/GameScene';
import { SPOT_RADIUS } from '../game/FishSpots';

/** Peta jejak: utara di atas, perahu di tengah, lingkaran = titik awal. */
export default function MiniMap({ data }: { data: Telemetry }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const trail = useRef<Array<[number, number]>>([]);

  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!;
    const pts = trail.current;
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(data.x - last[0], data.z - last[1]) > 2) pts.push([data.x, data.z]);
    if (pts.length > 200) pts.shift();

    const px = (x: number) => 80 + (x - data.x) * 1.2;
    const pz = (z: number) => 80 + (z - data.z) * 1.2;
    ctx.clearRect(0, 0, 160, 160);
    ctx.strokeStyle = '#4fc3ff55';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const r of [26, 52, 76]) { ctx.moveTo(80 + r, 80); ctx.arc(80, 80, r, 0, Math.PI * 2); }
    ctx.moveTo(80, 4); ctx.lineTo(80, 156); ctx.moveTo(4, 80); ctx.lineTo(156, 80);
    ctx.stroke();
    ctx.strokeStyle = '#bfefff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach(([x, z], i) => (i ? ctx.lineTo(px(x), pz(z)) : ctx.moveTo(px(x), pz(z))));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px(0), pz(0), 5, 0, Math.PI * 2);
    ctx.stroke();

    // gerombolan ikan; yang di luar jangkauan radar menempel di tepinya
    for (const s of data.spots) {
      let dx = (s.x - data.x) * 1.2, dz = (s.z - data.z) * 1.2;
      const far = Math.hypot(dx, dz);
      const near = far <= 66;
      if (!near) { dx *= 66 / far; dz *= 66 / far; }
      ctx.fillStyle = near ? '#ffd23c44' : '#ffd23c';
      ctx.strokeStyle = '#ffd23c';
      ctx.beginPath();
      ctx.arc(80 + dx, 80 + dz, near ? SPOT_RADIUS * 1.2 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (near) {
        ctx.font = '17px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff';
        ctx.fillText('🐟', 80 + dx, 80 + dz);
        ctx.textAlign = 'start';
        ctx.textBaseline = 'alphabetic';
      }
    }

    ctx.save();
    ctx.translate(80, 80);
    ctx.rotate(-data.heading);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(8, 10);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, 10);
    ctx.fill();
    ctx.restore();
    ctx.font = 'bold 14px system-ui';
    ctx.fillText('N', 75, 17);
  }, [data]);

  return <canvas ref={canvas} width={160} height={160} className="minimap" />;
}
