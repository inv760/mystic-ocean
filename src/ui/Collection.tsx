import { useState } from 'react';
import { CREATURES, PLACES, type Creature, type Place } from '../data/creatures';
import { LAST_PAGE, SECRET_AT } from '../data/lore';
import type { SaveData } from '../storage/saveSystem';

interface Props { catches: SaveData['catches']; place: Place; onClose: () => void; onView: (c: Creature) => void }

export default function Collection({ catches, place, onClose, onView }: Props) {
  const [tab, setTab] = useState<Place>(place);
  const [page, setPage] = useState(false);
  const found = CREATURES.filter((c) => catches[c.id]).length;
  const open = found >= SECRET_AT;
  return (
    <div className="overlay" style={{ justifyContent: 'flex-start', overflow: 'auto', background: '#02101cee' }}>
      <h2>Koleksi {found}/{CREATURES.length}</h2>
      <button className="primary" onClick={onClose}>Tutup</button>
      <button className="secret" disabled={!open} onClick={() => setPage((p) => !p)}>
        {open ? '📖 Halaman terakhir Pak Wiryo' : `🔒 Halaman terakhir (${found}/${SECRET_AT})`}
      </button>
      {page && <div className="lastpage">{LAST_PAGE.map((line) => <p key={line}>{line}</p>)}</div>}
      <div className="tabs">
        {(Object.keys(PLACES) as Place[]).map((p) => {
          const local = CREATURES.filter((c) => c.place === p);
          return (
            <button key={p} className={tab === p ? 'active' : ''} onClick={() => setTab(p)}>
              {PLACES[p].time} {local.filter((c) => catches[c.id]).length}/{local.length}
            </button>
          );
        })}
      </div>
      <div className="grid">
        {CREATURES.filter((c) => c.place === tab).map((c) => {
          const got = catches[c.id];
          return (
            <button key={c.id} className="card" disabled={!got} onClick={() => onView(c)}>
              <img className={got ? '' : 'unknown'} style={{ borderColor: got ? c.color : 'transparent' }}
                src={`./img/thumbs/${c.model}.webp`} alt={got ? c.name : 'belum ditemukan'} decoding="async" loading="lazy" />
              <b>{got ? c.name : '???'}</b>
              <div>{c.rarity} · {c.habitat}</div>
              <div>{got ? `${got.count}x · terberat ${got.best} kg` : 'Belum ditemukan'}</div>
              {got && <div className="see">Lihat di aquarium ▸</div>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
