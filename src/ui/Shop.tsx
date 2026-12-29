import { useState } from 'react';
import { BAITS, RODS, baitImage } from '../data/shop';
import type { Bait } from '../data/creatures';
import type { SaveData } from '../storage/saveSystem';

interface Props {
  coins: number;
  gear: Pick<SaveData, 'rods' | 'rod' | 'baits'>;
  onRod: (id: string) => void;
  onBait: (id: Bait) => void;
  onClose: () => void;
}

/** Keterangan tombol: sudah dipakai, sudah dibeli, atau harganya. */
function Buy({ owned, used, price, coins, onClick }: { owned: boolean; used: boolean; price: number; coins: number; onClick: () => void }) {
  if (used) return <button className="buy used" disabled>✓ Dipakai</button>;
  if (owned) return <button className="buy" onClick={onClick}>Pakai</button>;
  return (
    <button className="buy price" disabled={coins < price} onClick={onClick}>
      <i className="coin" /> {price.toLocaleString('id-ID')}
    </button>
  );
}

export default function Shop({ coins, gear, onRod, onBait, onClose }: Props) {
  const [tab, setTab] = useState<'rod' | 'bait'>('rod');
  return (
    <div className="overlay shop">
      <div className="shop-head">
        <button onClick={onClose}>◂ Kembali</button>
        <div className="tabs">
          <button className={tab === 'rod' ? 'active' : ''} onClick={() => setTab('rod')}>Pancing</button>
          <button className={tab === 'bait' ? 'active' : ''} onClick={() => setTab('bait')}>Umpan</button>
        </div>
        <span className="pill"><i className="coin" /> {coins.toLocaleString('id-ID')}</span>
      </div>
      <div className="shop-row">
        {tab === 'rod' ? RODS.map((r) => (
          <div key={r.id} className={`item ${gear.rod === r.id ? 'on' : ''}`}>
            <img className="rod" src={`./img/shop/rod_${r.id}.webp`} alt="" />
            <b>{r.name}</b>
            <small>Gulung ×{r.speed} · Kuat ×{r.strength} · Hoki ×{r.luck}</small>
            <Buy owned={gear.rods.includes(r.id)} used={gear.rod === r.id} price={r.price} coins={coins} onClick={() => onRod(r.id)} />
          </div>
        )) : BAITS.map((b) => (
          <div key={b.id} className="item bait">
            <img src={baitImage(b.id)} alt="" />
            <b>{b.id}</b>
            <small>{b.note}</small>
            {gear.baits.includes(b.id)
              ? <button className="buy used" disabled>✓ Dimiliki</button>
              : <Buy owned={false} used={false} price={b.price} coins={coins} onClick={() => onBait(b.id)} />}
          </div>
        ))}
      </div>
    </div>
  );
}
