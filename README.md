# Mystic Ocean – Realistic Mermaid Fishing

Status: **Phase 2 (memancing)**.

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

## Phase 2
CAST, 3 umpan, pelampung, gigitan, REEL dengan tegangan tali (beda untuk ikan, ikan besar, monster, mermaid), lompatan tangkapan, simpan/lepas, koleksi 27 spesies (20 mermaid), koin & EXP.

## Model 3D
`public/models/boat.glb` (diringankan ke 160 ribu segitiga) dan `mermaid.glb` dari file yang diberikan pemilik proyek. Model tidak punya tulang; ekor digerakkan dengan menggeser vertex. GLB khusus spesies (`mermaid_<nama>.glb`) otomatis dipakai bila ada.

## Belum ada
Model final nelayan, ikan, dan monster; model berbeda untuk tiap mermaid, penampil 3D di koleksi, area selain Tropical Ocean (semua spesies sementara bisa ditangkap di sini), upgrade, misi, audio, bloom/refraksi/caustics, APK.

## Model mermaid (Phase 3)
Perlu file GLB yang legal untuk game (beli, pesan ke artist 3D, atau buat sendiri):
- Format GLB, ter-rig dengan skeleton (tulang ekor berantai, rambut, sirip)
- Tekstur PBR (albedo, normal, roughness), 2K
- Sekitar 40–80 ribu segitiga per model untuk Android
- Animasi: `idle`, `swim`, `struggle`, `breach`
- Lisensi mengizinkan distribusi di dalam game
- Simpan di `public/models/`
- Nama file: `<id>.glb` sesuai `src/data/creatures.ts` (mis. `mermaid_ocean.glb`), atau `fisherman.glb`
