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
}

export default function GameHUD({ data, paused, onPause, onSettings, onCamera, onGrab }: Props) {
  return (
    <>
      <div className="top-left">
        <MiniMap data={data} />
        <div className="chip">Tropical Ocean</div>
      </div>
      <div className="top-right">
        <span className="chip">{Math.abs(data.speed * 1.94).toFixed(1)} knot · {data.fps} FPS</span>
        <button onClick={onCamera}>Kamera</button>
        <button onClick={onSettings}>Setelan</button>
        <button onClick={onPause} aria-label="Jeda">{paused ? '▶' : '❚❚'}</button>
      </div>
      <Joystick onGrab={onGrab} />
    </>
  );
}
