import type { Bait } from '../data/creatures';
import type { FishingState } from '../game/GameScene';

interface Props {
  state: FishingState;
  bait: Bait;
  onBait: (b: Bait) => void;
  onCast: () => void;
  onReel: (on: boolean) => void;
  onCancel: () => void;
  onResolve: (keep: boolean) => void;
}

export default function FishingPanel({ state, bait, onBait, onCast, onReel, onCancel, onResolve }: Props) {
  const { phase, tension, progress, surging, message, result } = state;

  if (phase === 'caught' && result) {
    const c = result.creature;
    return (
      <div className="panel catch">
        <span className="chip">{c.rarity}</span>
        <b>{c.name}</b>
        <div>Panjang {result.length} m · Berat {result.weight} kg</div>
        {c.category === 'mermaid' && <small>Model 3D mermaid belum tersedia; yang terlihat ekor sementara.</small>}
        <button className="primary" onClick={() => onResolve(true)}>Simpan ke Koleksi</button>
        <button onClick={() => onResolve(false)}>Lepaskan (EXP x2)</button>
      </div>
    );
  }

  return (
    <>
      <div className="actions">
        {phase === 'idle' && (
          <>
            <div className="row">
              {(['Cacing', 'Udang', 'Mutiara'] as const).map((b) => (
                <button key={b} className={b === bait ? 'active' : ''} onClick={() => onBait(b)}>{b}</button>
              ))}
            </div>
            <button className="big primary" onClick={onCast}>CAST</button>
          </>
        )}
        {phase !== 'idle' && (
          <>
            <button onClick={onCancel}>Lepas</button>
            <button
              className="big primary"
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onReel(true); }}
              onPointerUp={() => onReel(false)}
              onPointerCancel={() => onReel(false)}
              onContextMenu={(e) => e.preventDefault()}
            >
              REEL
            </button>
          </>
        )}
      </div>
      {phase === 'bite' && <div className="bite">BITE!</div>}
      {phase === 'waiting' && <div className="chip toast">Menunggu ikan…</div>}
      {phase === 'idle' && message && <div className="chip toast">{message}</div>}
      {phase === 'fight' && (
        <div className="meters">
          <div>{surging ? 'Target melawan!' : 'Tahan REEL, lepas saat merah'}</div>
          <div className="bar">
            <i style={{ width: `${Math.min(tension, 100)}%`, background: tension > 75 ? '#ff4438' : tension < 20 ? '#7aa7c7' : '#ffc21a' }} />
          </div>
          <div>Tegangan tali</div>
          <div className="bar"><i style={{ width: `${progress}%`, background: '#3fd07a' }} /></div>
          <div>Tarikan {Math.floor(progress)}%</div>
        </div>
      )}
    </>
  );
}
