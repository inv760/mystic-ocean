import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(<App />);

// di APK semua aset sudah ada di dalam aplikasi: service worker hanya untuk versi web
if (import.meta.env.PROD && !('Capacitor' in window) && 'serviceWorker' in navigator) {
  // Saat muat pertama, aset diambil sebelum SW aktif; offline penuh setelah dibuka dua kali.
  navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}
