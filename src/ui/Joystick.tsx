import { useEffect, useRef, useState } from 'react';
import { input } from '../game/inputState';

export default function Joystick({ onGrab }: { onGrab: () => void }) {
  const base = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const update = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    const radius = r.width / 2;
    let x = (e.clientX - r.left - radius) / radius;
    let y = (e.clientY - r.top - radius) / radius;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    input.x = x;
    input.y = -y;
    setKnob({ x, y });
  };

  const release = (e: React.PointerEvent) => {
    if (e.pointerId !== pointer.current) return;
    pointer.current = null;
    input.x = input.y = 0;
    setKnob({ x: 0, y: 0 });
  };

  useEffect(() => {
    const keys = new Set<string>();
    const onKey = (e: KeyboardEvent) => {
      if (!e.key.startsWith('Arrow')) return;
      if (e.type === 'keydown') keys.add(e.key); else keys.delete(e.key);
      input.x = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
      input.y = Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'));
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      input.x = input.y = 0;
    };
  }, []);

  return (
    <div
      ref={base}
      className="joystick"
      onPointerDown={(e) => {
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        onGrab();
        update(e);
      }}
      onPointerMove={(e) => e.pointerId === pointer.current && update(e)}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <div className="knob" style={{ transform: `translate(${knob.x * 60}%, ${knob.y * 60}%)` }} />
    </div>
  );
}
