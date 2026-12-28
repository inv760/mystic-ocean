import { useEffect, useRef, useState } from 'react';
import { GameScene, type FishingState, type Telemetry } from './game/GameScene';
import { CREATURES, VALUE, type Bait, type Creature } from './data/creatures';
import Aquarium from './ui/Aquarium';
import Collection from './ui/Collection';
import FishingPanel from './ui/FishingPanel';
import { HapticSystem } from './game/HapticSystem';
import { AudioSystem } from './game/AudioSystem';
import { loadSave, writeSave, type Quality } from './storage/saveSystem';
import GameHUD from './ui/GameHUD';
import MainMenu from './ui/MainMenu';
import Settings from './ui/Settings';

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<GameScene | null>(null);
  const [save] = useState(loadSave);
  const haptic = useRef(new HapticSystem(save.vibration));
  const audio = useRef(new AudioSystem(save.music, save.sfx));
  const [volume, setVolume] = useState({ music: save.music, sfx: save.sfx });
  const [quality, setQuality] = useState<Quality>(save.quality);
  const [vibration, setVibration] = useState(save.vibration);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [settings, setSettings] = useState(false);
  const [error, setError] = useState('');
  const [collection, setCollection] = useState(false);
  const [viewing, setViewing] = useState<Creature | null>(null);
  const [profile, setProfile] = useState({ coins: save.coins, exp: save.exp, catches: save.catches });
  const [bait, setBait] = useState<Bait>('Cacing');
  const [fishing, setFishing] = useState<FishingState>({ phase: 'idle', tension: 0, progress: 0, surging: false, message: '', result: null, shot: 'surface', cine: false });
  const [data, setData] = useState<Telemetry>({ x: save.boat.x, z: save.boat.z, heading: save.boat.heading, speed: 0, fps: 0 });

  useEffect(() => {
    try {
      game.current = new GameScene(canvas.current!, setData, setFishing, haptic.current, audio.current);
    } catch (e) {
      setError(`WebGL gagal dimulai: ${e instanceof Error ? e.message : String(e)}`);
    }
    return () => { game.current?.dispose(); audio.current.dispose(); };
  }, []);

  useEffect(() => {
    if (game.current) game.current.paused = paused || settings || collection || !started;
    if (game.current?.paused) game.current.reel(false);
  }, [paused, settings, collection, started]);

  const resolveCatch = (keep: boolean) => {
    const r = fishing.result;
    if (!r) return;
    const value = VALUE[r.creature.rarity];
    const old = profile.catches[r.creature.id];
    const next = {
      // simpan: koin + masuk koleksi. lepaskan: EXP dua kali lipat.
      coins: profile.coins + (keep ? value : 0),
      exp: profile.exp + Math.ceil(value / (keep ? 2 : 1)),
      catches: keep
        ? { ...profile.catches, [r.creature.id]: { count: (old?.count ?? 0) + 1, best: Math.max(old?.best ?? 0, r.weight) } }
        : profile.catches,
    };
    setProfile(next);
    writeSave(next);
    haptic.current.play('confirm');
    game.current?.finishCatch();
  };

  useEffect(() => { game.current?.showAquarium(viewing); }, [viewing]);

  const step = (by: 1 | -1) => {
    const owned = CREATURES.filter((c) => profile.catches[c.id]);
    const i = owned.findIndex((c) => c.id === viewing?.id);
    setViewing(owned[(i + by + owned.length) % owned.length]);
  };

  const start = () => {
    haptic.current.play('confirm');
    audio.current.start();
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
      {started && !fishing.cine && !viewing && (
        <GameHUD
          data={data}
          paused={paused}
          onPause={() => { haptic.current.play('tap'); setPaused((p) => !p); }}
          onSettings={() => setSettings(true)}
          onCamera={() => game.current?.resetCamera()}
          onGrab={() => haptic.current.play('tap')}
          coins={profile.coins}
          exp={profile.exp}
          onCollection={() => setCollection(true)}
          fishing={fishing.phase !== 'idle'}
        />
      )}
      {started && !paused && !viewing && (
        <FishingPanel
          state={fishing}
          bait={bait}
          onBait={setBait}
          onCast={() => { haptic.current.play('tap'); game.current?.cast(bait); }}
          onReel={(on) => game.current?.reel(on)}
          onCancel={() => game.current?.cutLine()}
          onResolve={resolveCatch}
          onSkip={() => game.current?.skipCine()}
        />
      )}
      {collection && !viewing && <Collection catches={profile.catches} onClose={() => setCollection(false)} onView={setViewing} />}
      {viewing && <Aquarium creature={viewing} info={profile.catches[viewing.id]} onStep={step} onBack={() => setViewing(null)} />}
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
          volume={volume}
          onVolume={(v) => { setVolume(v); writeSave(v); audio.current.setVolume(v.music, v.sfx); }}
          onClose={() => setSettings(false)}
        />
      )}
      <div className="rotate">Putar ponsel ke posisi landscape</div>
    </>
  );
}
