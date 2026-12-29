import type { Bait } from '../data/creatures';
import { BAITS, baitImage } from '../data/shop';
import { LORE } from '../data/lore';
import type { FishingState } from '../game/GameScene';

interface Props {
  state: FishingState;
  bait: Bait;
  onBait: (b: Bait) => void;
  owned: readonly Bait[];
  onShop: () => void;
  onCast: () => void;
  onReel: (on: boolean) => void;
  onCancel: () => void;
  onResolve: (keep: boolean) => void;
  onSkip: () => void;
}

export default function FishingPanel({ state, bait, owned, onShop, onBait, onCast, onReel, onCancel, onResolve, onSkip }: Props) {
  const { phase, tension, progress, surging, message, result, cine, shot } = state;

  if (phase === 'caught' && result) {
    const c = result.creature;
    if (cine) {
      return (
        <div className="cine">
          <i /><i />
          {result.creature.category !== 'mermaid' && result.creature.category !== 'boss' && <span className="turn-hint">⟲ Geser layar untuk memutar ⟳</span>}
          <button className="pill skip" onClick={onSkip}>Lewati ▸▸</button>
        </div>
      );
    }
    return (
      <div className="panel catch">
        <span className="pill">{c.rarity}</span>
        <b>{c.name}</b>
        <div>Panjang {result.length} m · Berat {result.weight} kg</div>
        <p className="lore">“{LORE[c.id]}”</p>
        {c.category !== 'mermaid' && c.category !== 'boss' && <small>⟲ Geser layar untuk memutar</small>}
        <button className="primary" onClick={() => onResolve(true)}>Simpan ke Koleksi</button>
        <button onClick={() => onResolve(false)}>Lepaskan (EXP x2)</button>
      </div>
    );
  }

  const color = tension > 75 ? 'danger' : tension < 20 ? 'slack' : 'ok';
  return (
    <>
      {phase === 'fight' && <div key={shot} className="wipe" />}
      <div className="actions">
        {phase === 'idle' ? (
          <>
            <div className="row baits">
              {BAITS.map((b) => {
                const has = owned.includes(b.id);
                return (
                  <button key={b.id} className={`${b.id === bait ? 'active' : ''} ${has ? '' : 'locked'}`} onClick={() => (has ? onBait(b.id) : onShop())}>
                    <img src={baitImage(b.id)} alt="" />
                    {has ? b.id : `🔒 ${b.price}`}
                  </button>
                );
              })}
            </div>
            <button className="orb" onClick={onCast}><span>CAST</span></button>
          </>
        ) : (
          <>
            <button className="pill release" onClick={onCancel}>⟳ Lepas</button>
            <button
              className="reel"
              aria-label="Gulung"
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onReel(true); }}
              onPointerUp={() => onReel(false)}
              onPointerCancel={() => onReel(false)}
              onContextMenu={(e) => e.preventDefault()}
            >
              <img src="./img/reel.webp" alt="REEL" draggable={false} />
            </button>
          </>
        )}
      </div>
      {phase === 'bite' && <div className="bite">BITE!</div>}
      {phase === 'fight' && <div className="strike">STRIKE!</div>}
      {phase === 'waiting' && <div className="pill toast">Menunggu ikan…</div>}
      {phase === 'idle' && message && <div className="pill toast">{message}</div>}
      {phase === 'fight' && (
        <div className="meters">
          <div className={`banner ${surging ? 'surge' : ''}`}>
            {surging ? '«« Target melawan! »»' : 'Tahan REEL, lepas saat merah'}
          </div>
          <div className="meter">
            <img src="./img/icon_fish.webp" alt="" />
            <div className="track"><i className={color} style={{ width: `${Math.min(tension, 100)}%` }} /></div>
          </div>
          <div className="label">Tegangan tali</div>
          <div className="meter">
            <img src="./img/icon_rod.webp" alt="" />
            <div className="track"><i className="progress" style={{ width: `${progress}%` }} /></div>
          </div>
          <div className="label pull">⚡ Tarikan {Math.floor(progress)}%</div>
        </div>
      )}
    </>
  );
}
