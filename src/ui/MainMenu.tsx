export default function MainMenu({ onStart }: { onStart: () => void }) {
  return (
    <div className="overlay menu">
      <h1>MYSTIC OCEAN</h1>
      <p>Realistic Mermaid Fishing</p>
      <button className="primary" onClick={onStart}>Berlayar</button>
    </div>
  );
}
