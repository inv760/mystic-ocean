import type { Quality } from '../storage/saveSystem';

interface Props {
  quality: Quality;
  vibration: boolean;
  onQuality: (q: Quality) => void;
  onVibration: (on: boolean) => void;
  onClose: () => void;
  volume: { music: number; sfx: number };
  onVolume: (v: { music: number; sfx: number }) => void;
}

export default function Settings({ quality, vibration, onQuality, onVibration, onClose, volume, onVolume }: Props) {
  return (
    <div className="overlay">
      <div className="panel">
        <h2>Pengaturan</h2>
        <p>Kualitas grafis</p>
        <div className="row">
          {(['LOW', 'MEDIUM', 'HIGH', 'ULTRA'] as const).map((q) => (
            <button key={q} className={q === quality ? 'active' : ''} onClick={() => onQuality(q)}>{q}</button>
          ))}
        </div>
        <p>Getaran {'vibrate' in navigator ? '' : '(tidak didukung perangkat ini)'}</p>
        <div className="row">
          <button className={vibration ? 'active' : ''} onClick={() => onVibration(true)}>ON</button>
          <button className={!vibration ? 'active' : ''} onClick={() => onVibration(false)}>OFF</button>
        </div>
        {(['music', 'sfx'] as const).map((k) => (
          <label key={k} className="row">
            <span style={{ width: 90 }}>{k === 'music' ? 'Musik' : 'Efek suara'}</span>
            <input type="range" min="0" max="1" step="0.05" value={volume[k]}
              onChange={(e) => onVolume({ ...volume, [k]: Number(e.target.value) })} />
          </label>
        ))}
        <button className="primary" onClick={onClose}>Tutup</button>
      </div>
    </div>
  );
}
