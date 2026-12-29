import { CREATURES, PLACES, type Place } from '../data/creatures';
import { mission } from '../data/missions';
import type { SaveData } from '../storage/saveSystem';

const ICON: Record<Place, string> = { day: '☀', night: '🌙', swamp: '🐊' };

interface Props {
  catches: SaveData['catches'];
  missions: SaveData['missions'];
  onPick: (place: Place) => void;
  onBack: () => void;
  onShop: () => void;
}

export default function Places({ catches, missions, onPick, onBack, onShop }: Props) {
  return (
    <div className="places">
      <button className="places-back" onClick={onBack}>◂ Menu</button>
      <button className="places-shop" onClick={onShop}>🎣 Toko</button>
      <img className="places-logo" src="./img/logo.webp" alt="Mystic Ocean" />
      <div className="places-row">
        {(Object.keys(PLACES) as Place[]).map((place) => {
          const local = CREATURES.filter((c) => c.place === place);
          const m = mission(place, missions[place].level);
          return (
            <button key={place} className={`place ${place}`} onClick={() => onPick(place)}>
              <b>{ICON[place]} {PLACES[place].time} · {PLACES[place].name}</b>
              <span>{PLACES[place].blurb}</span>
              <span className="place-fish">
                {local.map((c) => (
                  <img key={c.id} className={catches[c.id] ? '' : 'unknown'} src={`./img/thumbs/${c.model}.webp`} alt="" />
                ))}
              </span>
              <span>Koleksi {local.filter((c) => catches[c.id]).length}/{local.length} · Misi {missions[place].level + 1}: {m.target.name} + {m.goal} kg</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
