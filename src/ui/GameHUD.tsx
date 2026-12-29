import type { Telemetry } from '../game/GameScene';
import Joystick from './Joystick';
import MiniMap from './MiniMap';

interface Props {
  data: Telemetry;
  paused: boolean;
  onPause: () => void;
  onSettings: () => void;
  onCamera: () => void;
  onGrab: () => void;
  onCollection: () => void;
  coins: number;
  exp: number;
  fishing: boolean;
  place: string;
  bossIn: number;
  onPlaces: () => void;
  onShop: () => void;
}

export default function GameHUD({ data, paused, onPause, onSettings, onCamera, onGrab, onCollection, coins, exp, fishing, place, bossIn, onPlaces, onShop }: Props) {
  return (
    <>
      <div className="top-left">
        <div className="pill">Lv.{Math.floor(exp / 200) + 1} · {exp % 200}/200 <em>|</em> <i className="coin" /> {coins}</div>
        <div className="radar"><MiniMap data={data} /><i /></div>
        <div className="pill">{place}</div>
        <div className={`pill boss ${bossIn ? '' : 'ready'}`}>{bossIn ? `☠ Boss: ${bossIn} tangkapan lagi` : '☠ BOSS MENUNGGU!'}</div>
      </div>
      <div className="top-right">
        <span className="pill">⏱ {Math.abs(data.speed * 1.94).toFixed(1)} knot · {data.fps} FPS</span>
        <button onClick={onPlaces} disabled={fishing}><i>🗺️</i>Peta</button>
        <button className="gold" onClick={onShop} disabled={fishing}><i>🎣</i>Toko</button>
        <button onClick={onCollection}><i>📖</i>Koleksi</button>
        <button onClick={onCamera}><i>📷</i>Kamera</button>
        <button onClick={onSettings}><i>⚙️</i>Setelan</button>
        <button className="round" onClick={onPause} aria-label="Jeda">{paused ? '▶' : '❚❚'}</button>
      </div>
      {!fishing && <Joystick onGrab={onGrab} />}
    </>
  );
}
