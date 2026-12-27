import { useEffect, useRef, useState } from 'react';
import { GameScene, type Telemetry } from './game/GameScene';
import { HapticSystem } from './game/HapticSystem';
import { loadSave, writeSave, type Quality } from './storage/saveSystem';
import GameHUD from './ui/GameHUD';
import MainMenu from './ui/MainMenu';
import Settings from './ui/Settings';

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<GameScene | null>(null);
  const [save] = useState(loadSave);
  const haptic = useRef(new HapticSystem(save.vibration));
  const [quality, setQuality] = useState<Quality>(save.quality);
  const [vibration, setVibration] = useState(save.vibration);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [settings, setSettings] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<Telemetry>({ x: save.boat.x, z: save.boat.z, heading: save.boat.heading, speed: 0, fps: 0 });

  useEffect(() => {
    try {
      game.current = new GameScene(canvas.current!, setData);
    } catch (e) {
      setError(`WebGL gagal dimulai: ${e instanceof Error ? e.message : String(e)}`);
    }
    return () => game.current?.dispose();
  }, []);

  useEffect(() => {
    if (game.current) game.current.paused = paused || settings || !started;
  }, [paused, settings, started]);

  const start = () => {
    haptic.current.play('confirm');
    setStarted(true);
    // Layar penuh + kunci landscape; boleh gagal (mis. iOS / desktop)
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    document.documentElement.requestFullscreen?.()
      .then(() => orientation.lock?.('landscape'))
      .catch(() => undefined);
  };

  return (
    <>
      <canvas ref={canvas} className="game" />
      {error && <div className="overlay"><p>{error}</p></div>}
      {!error && !started && <MainMenu onStart={start} />}
      {started && (
        <GameHUD
          data={data}
          paused={paused}
          onPause={() => { haptic.current.play('tap'); setPaused((p) => !p); }}
          onSettings={() => setSettings(true)}
          onCamera={() => game.current?.resetCamera()}
          onGrab={() => haptic.current.play('tap')}
        />
      )}
      {settings && (
        <Settings
          quality={quality}
          vibration={vibration}
          onQuality={(q) => { setQuality(q); writeSave({ quality: q }); game.current?.applyQuality(q); }}
          onVibration={(on) => {
            setVibration(on);
            writeSave({ vibration: on });
            haptic.current.enabled = on;
            haptic.current.play('confirm');
          }}
          onClose={() => setSettings(false)}
        />
      )}
      <div className="rotate">Putar ponsel ke posisi landscape</div>
    </>
  );
}
