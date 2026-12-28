import type { Place } from '../data/creatures';
import { mission, type MissionProgress } from '../data/missions';

export default function MissionBar({ place, progress }: { place: Place; progress: MissionProgress }) {
  const m = mission(place, progress.level);
  return (
    <div className="mission">
      <img src={`./img/thumbs/${m.target.model}.webp`} alt="" />
      <div>
        <b>Misi {progress.level + 1} · hadiah {m.reward} koin</b>
        <span className={progress.got ? 'ok' : ''}>{progress.got ? '✓' : '○'} Tangkap {m.target.name}</span>
        <span className={progress.weight >= m.goal ? 'ok' : ''}>{progress.weight >= m.goal ? '✓' : '○'} Total {progress.weight}/{m.goal} kg</span>
        <i><u style={{ width: `${Math.min(100, progress.weight / m.goal * 100)}%` }} /></i>
      </div>
    </div>
  );
}
