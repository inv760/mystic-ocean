import { PLACES, type Place } from '../data/creatures';

interface Props {
  onPick: (place: Place) => void;
  onBack: () => void;
  onShop: () => void;
}

/** Hanya nama dan pemandangan lokasi; penghuninya sengaja dirahasiakan. */
export default function Places({ onPick, onBack, onShop }: Props) {
  return (
    <div className="places">
      <button className="places-back" onClick={onBack}>◂ Menu</button>
      <button className="places-shop gold" onClick={onShop}>🎣 Toko</button>
      <img className="places-logo" src="./img/logo.webp" alt="Mystic Ocean" />
      <div className="places-title">Pilih Perairanmu</div>
      <div className="places-row">
        {(Object.keys(PLACES) as Place[]).map((place) => (
          <button key={place} className={`place ${place}`} onClick={() => onPick(place)}>
            <img src={`./img/place_${place}.webp`} alt="" />
            <b>{PLACES[place].name}</b>
            <span>✦ {PLACES[place].time} ✦</span>
          </button>
        ))}
      </div>
      <div className="places-note">Setiap lokasi punya makhluk yang berbeda-beda…</div>
    </div>
  );
}
