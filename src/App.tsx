import { useEffect, useRef, useState } from 'react';
import { GameScene, type FishingState, type Telemetry } from './game/GameScene';
import { CREATURES, PLACES, VALUE, type Bait, type Creature, type Place } from './data/creatures';
import { advance } from './data/missions';
import MissionBar from './ui/MissionBar';
import Places from './ui/Places';
import Aquarium from './ui/Aquarium';
import Collection from './ui/Collection';
import FishingPanel from './ui/FishingPanel';
import Shop from './ui/Shop';
import { BAITS, rodById } from './data/shop';
import { HapticSystem } from './game/HapticSystem';
import { AudioSystem } from './game/AudioSystem';
import { loadSave, writeSave, type Quality } from './storage/saveSystem';
import GameHUD from './ui/GameHUD';
import MainMenu from './ui/MainMenu';
import Settings from './ui/Settings';
import Saweria from './ui/Saweria';

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<GameScene | null>(null);
  const [save] = useState(loadSave);
  const haptic = useRef(new HapticSystem(save.vibration));
  const audio = useRef(new AudioSystem(save.music, save.sfx));
  const [volume, setVolume] = useState({ music: save.music, sfx: save.sfx });
  const [quality, setQuality] = useState<Quality>(save.quality);
  const [vibration, setVibration] = useState(save.vibration);
  const [screen_, setScreen] = useState<'menu' | 'places' | 'game'>('menu');
  const started = screen_ === 'game';
  const [place, setPlace] = useState<Place>(save.place);
  const [missions, setMissions] = useState(save.missions);
  const [notice, setNotice] = useState('');
  const [paused, setPaused] = useState(false);
  const [settings, setSettings] = useState(false);
  const [saweria, setSaweria] = useState(true);
  const [error, setError] = useState('');
  const [collection, setCollection] = useState(false);
  const [viewing, setViewing] = useState<Creature | null>(null);
  const [profile, setProfile] = useState({ coins: save.coins, exp: save.exp, catches: save.catches });
  const [bait, setBait] = useState<Bait>('Cacing');
  const [gear, setGear] = useState({ rods: save.rods, rod: save.rod, baits: save.baits });
  const [shop, setShop] = useState(false);
  const [fishing, setFishing] = useState<FishingState>({ phase: 'idle', tension: 0, progress: 0, surging: false, message: '', result: null, shot: 'surface', cine: false });
  const [data, setData] = useState<Telemetry>({ x: save.boat.x, z: save.boat.z, heading: save.boat.heading, speed: 0, fps: 0, spots: [], onSpot: false });

  useEffect(() => {
    try {
      game.current = new GameScene(canvas.current!, setData, setFishing, haptic.current, audio.current);
    } catch (e) {
      setError(`WebGL gagal dimulai: ${e instanceof Error ? e.message : String(e)}`);
    }
    return () => { game.current?.dispose(); audio.current.dispose(); };
  }, []);

  useEffect(() => {
    if (game.current) game.current.paused = paused || settings || collection || shop || !started;
    if (game.current?.paused) game.current.reel(false);
  }, [paused, settings, collection, shop, started]);

  const resolveCatch = (keep: boolean) => {
    const r = fishing.result;
    if (!r) return;
    const value = VALUE[r.creature.rarity];
    const old = profile.catches[r.creature.id];
    // berat boss tidak dihitung ke misi, agar misi tidak langsung tuntas
    const step_ = advance(place, missions[place], r.creature.id, r.creature.category === 'boss' ? 0 : r.weight);
    const reward = step_.done?.reward ?? 0;
    const nextMissions = { ...missions, [place]: step_.progress };
    setMissions(nextMissions);
    if (step_.done) {
      setNotice(`Misi selesai! +${reward} koin`);
      audio.current.event('caught', true, false);
    }
    const next = {
      // simpan: koin + masuk koleksi. lepaskan: EXP dua kali lipat.
      coins: profile.coins + (keep ? value : 0) + reward,
      exp: profile.exp + Math.ceil(value / (keep ? 2 : 1)) + Math.ceil(reward / 2),
      catches: keep
        ? { ...profile.catches, [r.creature.id]: { count: (old?.count ?? 0) + 1, best: Math.max(old?.best ?? 0, r.weight) } }
        : profile.catches,
    };
    setProfile(next);
    writeSave({ ...next, missions: nextMissions });
    haptic.current.play('confirm');
    game.current?.finishCatch();
  };

  useEffect(() => { game.current?.showAquarium(viewing); }, [viewing]);

  /** Beli bila belum punya (koin cukup), lalu pakai. */
  const trade = (price: number, patch: Partial<typeof gear>) => {
    if (profile.coins < price) return;
    const next = { ...gear, ...patch };
    const coins = profile.coins - price;
    setGear(next);
    setProfile({ ...profile, coins });
    writeSave({ ...next, coins });
    haptic.current.play('confirm');
  };
  const pickRod = (id: string) => {
    const owned = gear.rods.includes(id);
    trade(owned ? 0 : rodById(id).price, { rod: id, rods: owned ? gear.rods : [...gear.rods, id] });
    game.current?.setRod(id);
  };
  const buyBait = (id: Bait) => {
    const price = BAITS.find((b) => b.id === id)!.price;
    if (profile.coins < price) return;
    trade(price, { baits: [...gear.baits, id] });
    setBait(id);
  };
  const openShop = () => { haptic.current.play('tap'); setShop(true); };

  const step = (by: 1 | -1) => {
    const owned = CREATURES.filter((c) => profile.catches[c.id]);
    const i = owned.findIndex((c) => c.id === viewing?.id);
    setViewing(owned[(i + by + owned.length) % owned.length]);
  };

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  const choose = (p: Place) => {
    haptic.current.play('confirm');
    setPlace(p);
    writeSave({ place: p });
    game.current?.setPlace(p);
    setScreen('game');
  };

  const play = () => {
    haptic.current.play('confirm');
    audio.current.start();
    setScreen('places');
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
      {!error && screen_ === 'menu' && <MainMenu onPlay={play} onSettings={() => { audio.current.start(); setSettings(true); }} onSaweria={() => setSaweria(true)} />}
      {!error && saweria && screen_ === 'menu' && <Saweria onClose={() => setSaweria(false)} />}
      {screen_ === 'places' && <Places onPick={choose} onBack={() => setScreen('menu')} onShop={openShop} />}
      {started && !fishing.cine && !viewing && !collection && fishing.phase !== 'fight' && fishing.phase !== 'caught' && <MissionBar place={place} progress={missions[place]} />}
      {notice && <div className="notice">{notice}</div>}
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
          place={`${PLACES[place].name} · ${PLACES[place].time}`}
          onPlaces={() => { haptic.current.play('tap'); setScreen('places'); }}
          fishing={fishing.phase !== 'idle'}
          onShop={openShop}
        />
      )}
      {started && !paused && !viewing && (
        <FishingPanel
          state={fishing}
          bait={bait}
          onBait={setBait}
          owned={gear.baits}
          onShop={openShop}
          onCast={() => { haptic.current.play('tap'); game.current?.cast(bait); }}
          onReel={(on) => game.current?.reel(on)}
          onCancel={() => game.current?.cutLine()}
          onResolve={resolveCatch}
          onSkip={() => game.current?.skipCine()}
        />
      )}
      {shop && <Shop coins={profile.coins} gear={gear} onRod={pickRod} onBait={buyBait} onClose={() => setShop(false)} />}
      {collection && !viewing && <Collection catches={profile.catches} place={place} onClose={() => setCollection(false)} onView={setViewing} />}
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
