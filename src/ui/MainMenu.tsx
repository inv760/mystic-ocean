/** Menu utama memakai gambar buatan pemilik game; tombolnya area sentuh di atas gambar. */
export default function MainMenu({ onPlay, onSettings, onSaweria }: { onPlay: () => void; onSettings: () => void; onSaweria: () => void }) {
  return (
    <div className="home">
      <div className="art">
        <img src="./img/menu.webp" alt="Mystic Ocean" />
        <button className="art-play" aria-label="Play" onClick={onPlay} />
        <button className="art-setting" aria-label="Setting" onClick={onSettings} />
      </div>
      <button className="saweria-open gold" onClick={onSaweria}>💝 Saweria</button>
    </div>
  );
}
