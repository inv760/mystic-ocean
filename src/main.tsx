import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Saat muat pertama, aset diambil sebelum SW aktif; offline penuh setelah dibuka dua kali.
  navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}
