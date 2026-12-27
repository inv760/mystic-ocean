# Mystic Ocean – Realistic Mermaid Fishing

Status: **Phase 1 (fondasi)**. Belum pernah di-`npm install`/di-build saat ditulis; build pertama dilakukan di GitHub Actions atau komputer Anda.

## Menjalankan
    npm install
    npm run dev      # buka alamat Network dari ponsel (Wi-Fi sama)
    npm run build

## Deploy ke GitHub Pages
1. Buat repository, unggah seluruh isi folder ini ke branch `main` (termasuk folder tersembunyi `.github`).
2. Settings → Pages → Source: **GitHub Actions**.
3. Buka tab Actions; alamat game muncul setelah job `deploy` selesai.

## Kontrol
- Joystick / tombol panah: gas dan kemudi
- Geser layar: putar kamera; cubit: zoom

## Sudah ada di Phase 1
Laut Gerstner (fresnel, pantulan langit, normal prosedural, buih, riak, jejak), langit, perahu kayu, kamera, joystick, 4 level kualitas, resolusi dinamis, getaran ON/OFF, simpan posisi & setelan, PWA.

## Belum ada
Memancing (Phase 2), mermaid & koleksi (Phase 3), splash/bloom/refraksi/caustics (Phase 4), HUD progres & audio (Phase 5), Capacitor/APK (Phase 6). Pantulan air hanya memantulkan langit, belum memantulkan perahu.

## Model mermaid (Phase 3)
Perlu file GLB yang legal untuk game (beli, pesan ke artist 3D, atau buat sendiri):
- Format GLB, ter-rig dengan skeleton (tulang ekor berantai, rambut, sirip)
- Tekstur PBR (albedo, normal, roughness), 2K
- Sekitar 40–80 ribu segitiga per model untuk Android
- Animasi: `idle`, `swim`, `struggle`, `breach`
- Lisensi mengizinkan distribusi di dalam game
- Simpan di `public/models/`
