import { useRef, useState, type PointerEvent } from 'react';
import type { Place } from '../data/creatures';
import { mission, type MissionProgress } from '../data/missions';
import { loadSave, writeSave } from '../storage/saveSystem';

/** Kotak misi: ketuk untuk memperkecil / memperbesar, tahan dan geser untuk memindahkan. */
export default function MissionBar({ place, progress }: { place: Place; progress: MissionProgress }) {
  const m = mission(place, progress.level);
  const [box, setBox] = useState(() => loadSave().missionBox);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const got = progress.got ? '✓' : '○';
  const full = progress.weight >= m.goal;

  const down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    drag.current = { x: e.clientX, y: e.clientY, left: r.left, top: r.top, moved: false };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 8) return;
    d.moved = true;
    const r = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number, max: number) => Math.round(Math.max(0, Math.min(v, max)));
    setBox({ mini: box.mini, x: clamp(d.left + dx, window.innerWidth - r.width), y: clamp(d.top + dy, window.innerHeight - r.height) });
  };
  const up = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const next = d.moved ? box : { ...box, mini: !box.mini };
    setBox(next);
    writeSave({ missionBox: next });
  };

  const moved = box.x !== undefined;
  // posisi tersimpan dijaga tetap di layar bila ukuran layar berubah
  const style = moved ? { left: Math.min(box.x!, window.innerWidth - 80), top: Math.min(box.y!, window.innerHeight - 40) } : undefined;
  return (
    <div className={`mission ${box.mini ? 'mini' : ''} ${moved ? 'moved' : ''}`} style={style}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>
      <img src={`./img/thumbs/${m.target.model}.webp`} alt="" draggable={false} />
      {box.mini ? (
        <div><b>Misi {progress.level + 1} {got} · {progress.weight}/{m.goal} kg</b></div>
      ) : (
        <div>
          <b>Misi {progress.level + 1} · hadiah {m.reward} koin</b>
          <span className={progress.got ? 'ok' : ''}>{got} Tangkap {m.target.name}</span>
          <span className={full ? 'ok' : ''}>{full ? '✓' : '○'} Total {progress.weight}/{m.goal} kg</span>
          <i><u style={{ width: `${Math.min(100, progress.weight / m.goal * 100)}%` }} /></i>
        </div>
      )}
      <em>{box.mini ? '▸' : '–'}</em>
    </div>
  );
}
