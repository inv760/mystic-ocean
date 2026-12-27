import * as THREE from 'three';

/** Tekstur papan kayu yang dibuat di canvas (tanpa file aset). */
export function woodTexture(base: string, planks: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const h = size / planks;

  for (let p = 0; p < planks; p++) {
    ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,220,170' : '30,12,0'},${0.05 + rand() * 0.12})`;
    ctx.fillRect(0, p * h, size, h);
    for (let i = 0; i < 90; i++) {
      const y = p * h + rand() * h;
      ctx.strokeStyle = `rgba(35,16,4,${0.08 + rand() * 0.25})`;
      ctx.lineWidth = 0.5 + rand() * 1.5;
      const x = rand() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 40, y + rand() * 5 - 2, x + 90, y - rand() * 5, x + 80 + rand() * 120, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(10,4,0,0.75)';
    ctx.fillRect(0, p * h, size, 3);
    for (const x of [24, size - 24]) {
      ctx.beginPath();
      ctx.arc(x, p * h + h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}
