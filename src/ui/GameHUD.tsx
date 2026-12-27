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
}

export default function GameHUD({ data, paused, onPause, onSettings, onCamera, onGrab, onCollection, coins, exp, fishing }: Props) {
  return (
    <>
      <div className="top-left">
        <div className="pill">Lv.{Math.floor(exp / 200) + 1} · {exp % 200}/200 <em>|</em> <i className="coin" /> {coins}</div>
        <div className="radar"><MiniMap data={data} /><i /></div>
        <div className="pill">Tropical Ocean</div>
      </div>
      <div className="top-right">
        <span className="pill">⏱ {Math.abs(data.speed * 1.94).toFixed(1)} knot · {data.fps} FPS</span>
        <button onClick={onCollection}>Koleksi</button>
        <button onClick={onCamera}>Kamera</button>
        <button onClick={onSettings}>Setelan</button>
        <button className="round" onClick={onPause} aria-label="Jeda">{paused ? '▶' : '❚❚'}</button>
      </div>
      {!fishing && <Joystick onGrab={onGrab} />}
    </>
  );
}
