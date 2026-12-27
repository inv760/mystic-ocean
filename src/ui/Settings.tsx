import type { Quality } from '../storage/saveSystem';

interface Props {
  quality: Quality;
  vibration: boolean;
  onQuality: (q: Quality) => void;
  onVibration: (on: boolean) => void;
  onClose: () => void;
}

export default function Settings({ quality, vibration, onQuality, onVibration, onClose }: Props) {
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
        <button className="primary" onClick={onClose}>Tutup</button>
      </div>
    </div>
  );
}
