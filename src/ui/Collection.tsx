import { useState } from 'react';
import { CREATURES } from '../data/creatures';
import { LAST_PAGE, LORE, SECRET_AT } from '../data/lore';
import type { SaveData } from '../storage/saveSystem';

export default function Collection({ catches, onClose }: { catches: SaveData['catches']; onClose: () => void }) {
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
      <div className="grid">
        {CREATURES.map((c) => {
          const got = catches[c.id];
          return (
            <div key={c.id} className="card">
              <div className="dot" style={{ background: got ? c.color : '#000' }}>{got ? '' : '?'}</div>
              <b>{got ? c.name : '???'}</b>
              <div>{c.rarity} · {c.habitat}</div>
              <div>{got ? `${got.count}x · terberat ${got.best} kg` : 'Belum ditemukan'}</div>
              {got && <p className="lore">“{LORE[c.id]}”</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
