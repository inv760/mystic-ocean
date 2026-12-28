import * as THREE from 'three';

let texture: THREE.CanvasTexture | null = null;

/** Bayangan sentuh lembut agar benda terlihat menapak, bukan menempel melayang. */
export function contactShadow(width: number, depth: number, strength = 0.55): THREE.Mesh {
  if (!texture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    texture = new THREE.CanvasTexture(canvas);
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: strength, depthWrite: false }),
  );
  mesh.renderOrder = 1;
  return mesh;
}
