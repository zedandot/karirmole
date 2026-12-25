# KARIR MOLE: Simulasi Karir Pro Player MLBB Indonesia (3D Web RPG)

Simulasi karir pro player **Mobile Legends: Bang Bang (MLBB)** berbasis **3D Web (Three.js r187) + Text-Based Career RPG**, memakai 100% database resmi skena MLBB Indonesia & Internasional era 2026/2027.

## Cara Menjalankan

```bash
cd D:\karirmole
npm run dev
```

Lalu buka URL lokal yang muncul di terminal (biasanya `http://127.0.0.1:5173`).

Untuk build produksi & preview:

```bash
npm run build
npm run preview
```

Untuk menjalankan tes simulasi & verifikasi:

```bash
npm test
```

## Fitur Utama

- **5 Diorama 3D Interaktif (Three.js r187 + Bloom + ACES Filmic + Shadows + IBL)**:
  - **Warkop Barokah**: tempat nongkrong mabar malam, TV nobar M8 Istanbul, renteng kopi goyang, kursi plastik, motor, dan lampu jalan.
  - **Gaming House (GH)**: 5 setup monitor scrim/VOD/draft, poster & kursi mengikuti warna tim, papan draft, galon dispenser, AC, dan kasur tingkat.
  - **Panggung MDL / MPL ID (XO Hall, Tanjung Duren)**: LED wall skor dinamis, dua booth tim berisi 5 pemain, sorot lampu panggung, dan ratusan penonton dengan lightstick.
  - **Panggung Internasional (MSC EWC / M-Series / Timnas)**: arena lebih megah dengan bendera peserta, trofi emas, dan confetti kemenangan.
  - **Land of Dawn 3D**: peta 3 lane, sungai, turret, kristal base, Lord & Turtle pit, unit hero animasi, dan efek war sesuai momen Draft / Early / Mid / Late Game Lord.
- **100% Database Resmi Era 2026/2027**:
  - 9 tim MPL ID Season 18 (TLID, NAVI, Alter Ego, Bigetron by Vitality, EVOS, ONIC Esports, Dewa United Esports, RRQ Hoshi, Geek Fam) lengkap dengan roster rotasi, coach, dan asisten coach.
  - 16 tim MDL ID Season 14 (9 afiliasi MPL + 7 independen).
  - Wakil Indonesia di M8 Istanbul (Bigetron by Vitality & NAVI) + 13 rival internasional utama + seleksi Timnas (SEA Games & IESF).
- **Alur Karir Progresif Tanpa Plot Armor**:
  - Mulai dari **Registrasi Biodata** (Nama & IGN, Umur & Kota, Role, 3 Hero Signature, Latar Belakang).
  - Progresi: **Publik (Rank / Joki / Tarkam / LEN) → Open Trial MDL ID → Promosi / Buyout MPL ID → MSC / M-Series / Timnas**.
  - Konsekuensi nyata: di-lock netizen, dicadangkan (camat), turun ke MDL, skandal joki, burnout, sampai di-*farewell*.
- **Aksi Bebas & GM AI Opsional**:
  - Setiap giliran agenda/event menyediakan 3–4+ pilihan aksi **plus kolom ketik aksi sendiri**.
  - Berjalan 100% gratis secara offline, dan mendukung **Mode GM AI (Gemini API)** opsional di menu Pengaturan.
- **Kontrol & Kenyamanan**:
  - Shortcut keyboard `1`–`9` untuk pilihan aksi, `Enter`/`Space` untuk lanjut, `Esc` untuk tutup modal / keluar mode kamera 3D bebas.
  - Auto-save otomatis per minggu dengan backup slot (`.bak`) di `localStorage`.
