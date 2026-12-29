# Panduan bermain / Player guide

Dibuat oleh Ariana Mischa Fadhila dan Raihanna Feyza Jasmine dari Syubadubin Studios.

![Kampung Senggol](screenshots/game.jpg)

## Langkah pertama / First steps

Pilih Ujang untuk memancing, Siti untuk diskon makanan, Pak Darto untuk servis, atau Bu Yati untuk jualan. Jalan sedikit ke kiri lalu maju ke warung. Tekan E ketika tombol muncul. Ikuti panah ke Oyen dan kembali ke warung. Misi ketujuh membuka Vespa.

Choose Ujang for fishing, Siti for cheaper meals, Pak Darto for repairs or Bu Yati for sales. Move slightly left and walk forward to the stall. Press E when prompted. Follow the arrow to Oyen and return to the stall. Step seven unlocks the scooter.

| Input | Indonesia | English |
| --- | --- | --- |
| WASD / stik sentuh | Bergerak | Move |
| Seret / drag | Putar kamera | Rotate camera |
| Shift / Space | Lari / lompat | Sprint / jump |
| Q | Sapa warga terdekat | Talk to nearby resident |
| E / V | Interaksi / naik atau turun | Interact / toggle scooter |
| M / I / Esc | Peta / tas / jeda | Map / inventory / pause |

## Ekonomi dan simpanan / Economy and saving

Bekerja di pasar bila uang menipis. Makan di warung untuk memulihkan kebutuhan dan minum gratis di bak air. Harga naik saat hujan. Jangan hapus data situs jika ingin mempertahankan progres.

Work at the market for cash. Eat at the stall or drink free water at the tank. Prices rise in the rain. One SQLite database lives in IndexedDB per browser origin or app profile. Starting another character replaces it. Clearing site data removes it.

## Perjalanan / Exploration

- Gunakan M lalu pilih **Seluruh kawasan**. Seberangi jembatan di tengah kali menuju utara. / Press M and select the full map. Cross the central bridge to travel north.
- Di dermaga, tekan E lalu tarik saat pelampung masuk bidang hijau. / At the dock press E, then pull when the float enters the green band.
- Setelah misi 7, datangi Sirkuit RT di tenggara. Ikuti empat gerbang dalam 90 detik. V membatalkan lomba. / After step 7, visit the southeast course. Pass four gates in 90 seconds. V cancels the race.
- Setelah pesta, setiap proyek lokal membuka satu akhir. Sumbangan menambah reputasi. Koperasi selalu tersedia. Satu akhir berlaku per permainan. / After the festival, local projects unlock endings. Donations build reputation. The cooperative remains available. Pick one ending per save.
- Saat pertama kali membuka versi baru, simpanan JSON lama disalin ke `nge-backup-v1`. Basis data `senggol.sqlite` tersimpan di IndexedDB dan terpisah untuk setiap profil. / On migration, the old JSON is copied to `nge-backup-v1`. Each profile stores its own IndexedDB copy of the SQLite database.

## Kode / Code

- `src/Game/World.cs` mengatur waktu, barang, dan misi. `Play.razor` menghubungkan C# dan JavaScript. / World owns time, inventory and missions. Play bridges C# and JavaScript.
- `web/scene.js` menggambar dunia dan memeriksa tabrakan. `web/main.js` menangani masukan dan audio. / Scene renders and checks collisions. Main handles input and audio.
- `src/Game/wwwroot/` menyimpan musik, tekstur PBR, dan 6 model 3D Blender (`warga.glb`, `oyen.glb`, `vespa.glb`, `angkot.glb`, `perahu.glb`, `gerobak.glb`). Ekspor ulang dari Blender dengan `tools/player.py`, `tools/cat.py`, dan `tools/assets.py`. / This directory stores music, PBR textures and six Blender 3D models regenerated via `tools/player.py`, `tools/cat.py` and `tools/assets.py`.
- `npm test` memperbarui gambar panduan (`docs/screenshots/menu.jpg`, `docs/screenshots/game.jpg`), dan `node tools/screenshots.mjs` menangkap seluruh cuplikan 6 kawasan. / The browser test refreshes menu & gameplay screenshots, and `tools/screenshots.mjs` captures all six districts.

- `src/Game/Residents.cs` mengatur jadwal dan ingatan. `Routes.cs` menerapkan pilihan dan hadiah. / Residents handles schedules and memory. Routes handles branches and rewards.
- `web/physics.js` memakai Rapier. `web/graphics.js` mengelola pipeline post-processing (`EffectComposer`, GTAO, UnrealBloom, LUT, God Rays, DoF, Motion Blur, FXAA, RCAS, Reflection Probe) dan 5 preset grafis. `web/districts.js` menggambar enam kawasan serta shader air, planar reflection dan genangan. `web/art.js` mengelola material PBR, translucency, decals, landmark kampung, `THREE.LOD` dan instancing. `web/actors.js` mengatur profil 8 karakter (dengan SSS kulit), 30 warga dan Vespa. `web/save.js` menyimpan data lewat sql.js. / Rapier handles collisions, graphics drives the post-processing pipeline and 5 quality presets, districts renders all six zones plus water/planar reflection/puddle shaders, art manages PBR surfaces, translucency, decals, LOD and landmarks, actors drives the 8 heroes, 30 residents and Vespa, and sql.js persists game data.
