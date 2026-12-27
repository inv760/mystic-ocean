import { CREATURES } from '../data/creatures';
import type { SaveData } from '../storage/saveSystem';

export default function Collection({ catches, onClose }: { catches: SaveData['catches']; onClose: () => void }) {
  const found = CREATURES.filter((c) => catches[c.id]).length;
  return (
    <div className="overlay" style={{ justifyContent: 'flex-start', overflow: 'auto', background: '#02101cee' }}>
      <h2>Koleksi {found}/{CREATURES.length}</h2>
      <button className="primary" onClick={onClose}>Tutup</button>
      <div className="grid">
        {CREATURES.map((c) => {
          const got = catches[c.id];
          return (
            <div key={c.id} className="card">
              <div className="dot" style={{ background: got ? c.color : '#000' }}>{got ? '' : '?'}</div>
              <b>{got ? c.name : '???'}</b>
              <div>{c.rarity} · {c.habitat}</div>
              <div>{got ? `${got.count}x · terberat ${got.best} kg` : 'Belum ditemukan'}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
