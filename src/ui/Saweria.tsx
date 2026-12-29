/** Pesan dukungan dari pemilik game, tampil saat game dibuka. */
export default function Saweria({ onClose }: { onClose: () => void }) {
  return (
    <div className="overlay saweria">
      <div className="panel">
        <h2>💝 Saweria Dibuka 💝</h2>
        <p>Saweria kami buka untuk memperbagus game ini, bisa langsung DM ya hehe..</p>
        <p>Setiap saweria yang masuk akan kami apresiasi dengan <b>ikan atau makhluk sesuai request</b> 🙏😇</p>
        <div className="row">
          <a className="ig" href="https://www.instagram.com/wafinvs" target="_blank" rel="noopener noreferrer">📩 DM Instagram @wafinvs</a>
          <button className="gold" onClick={onClose}>Siap, ayo mancing!</button>
        </div>
      </div>
    </div>
  );
}
