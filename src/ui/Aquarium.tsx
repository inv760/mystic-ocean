import type { Creature } from '../data/creatures';
import { LORE } from '../data/lore';

interface Props {
  creature: Creature;
  info: { count: number; best: number };
  onStep: (by: 1 | -1) => void;
  onBack: () => void;
}

/** Bingkai kaca di atas adegan aquarium 3D. Geser layar untuk melihat dari sisi lain. */
export default function Aquarium({ creature, info, onStep, onBack }: Props) {
  return (
    <div className="tank">
      <button className="tank-back" onClick={onBack}>◂ Koleksi</button>
      <button className="tank-prev" aria-label="Sebelumnya" onClick={() => onStep(-1)}>‹</button>
      <button className="tank-next" aria-label="Berikutnya" onClick={() => onStep(1)}>›</button>
      <div className="tank-info">
        <b>{creature.name}</b>
        <span>{creature.rarity} · {info.count}x tertangkap · terberat {info.best} kg</span>
        <p className="lore">“{LORE[creature.id]}”</p>
      </div>
    </div>
  );
}
