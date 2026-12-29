# Progres / Progress

**Dibuat oleh Ariana Mischa Fadhila dan Raihanna Feyza Jasmine dari Syubadubin Studios.**

## Permainan / Gameplay

- Dunia 300 × 300 m dalam satu peta berkelanjutan. Pusat Kampung Senggol terhubung ke Kali Ciliwung, Kampung Ndeso, Terminal Akhir Dunia, Kampung Nelayan dan Lereng Gunung. / Six districts share a single continuous 300 × 300 m open world.
- Delapan karakter playable (Ujang, Siti, Pak Darto, Bu Yati, Bang Jali, Mpok Nani, Mbah Karto, Mak Ijah) tampil dengan anatomi, busana, dan aksesori khas Indonesia (topi, peci, hijab, konde, celemek, kacamata, ransel) serta 30 warga berkepribadian dengan jadwal harian, pekerjaan, dialog, dan ingatan percakapan. / Eight playable heroes wear distinct Indonesian outfits and accessories, joined by 30 diverse residents with daily schedules, jobs and persistent conversation history.
- Dua puluh misi awal, lima keputusan kawasan dan satu musyawarah kampung membuka enam akhir cerita dengan bonus berbeda. / Twenty introductory missions, five regional choices and a final vote unlock six endings with distinct gameplay rewards.
- Minigame memancing, balap uji waktu Vespa di Sirkuit RT, hujan dinamis, genangan reflektif beriak, siklus siang-malam dengan lampu malam otomatis, dan fisika tabrakan Rapier. / Timed fishing, closed-course Vespa time trial, dynamic rain, animated ripple puddles, day-night lighting with dusk lamps and Rapier collisions.

## Penyempurnaan Model 3D & Grafis Realistis / Realistic 3D Models & Visual Upgrades

Seluruh aset 3D utama dibuat dan diekspor ulang dari Blender 5.2 LTS (`tools/player.py`, `tools/cat.py`, `tools/assets.py`) dengan peta PBR/ORM tertanam:

- **Karakter Manusia (`warga.glb`)**: Anatomi realistis dengan wajah terpahat (kelopak mata, hidung, bibir, telinga), tangan berjari artikulasi, sepatu kets, lipatan baju/denim, tekstur PBR kain katun/denim/kulit/kulit sintetis/rambut, rig halus, dan sembilan lapisan gaya/aksesori Indonesia (`HairShort`, `HairBun`, `Accessory_Cap`, `Accessory_Peci`, `Accessory_Hijab`, `Accessory_Bag`, `Accessory_Apron`, `Accessory_Glasses`). / Anatomically sculpted rigged characters with articulated hands, sculpted facial features, embedded PBR cotton/denim/skin/leather/hair maps and 9 swappable Indonesian accessories.
- **Kucing Oyen (`oyen.glb`)**: Model kucing kampung oranye *mackerel tabby* organik bertulang 9-bone (`Body`, `Head`, `Tail1–3`, `LegFL/FR/BL/BR`) dengan tekstur bulu tabby PBR (albedo, normal, ORM), mata kucing hijau-emas, kalung merah & lonceng kuningan, lengkap dengan animasi kibasan ekor dan langkah mengikuti pemain. / Rigged anatomical orange tabby cat with embedded PBR fur maps, collar & bell, animated tail sway and follow trot.
- **Vespa Klasik (`vespa.glb`)**: Bodi monokok lengkung dengan *tepong* samping berventilasi, spakbor depan, jok kulit jahit berlist putih, spion & setang krom, lampu depan menyala saat senja/malam, ban *whitewall* berputar (`WheelFront`, `WheelRear`), pelat nomor, serta partikel asap knalpot. / Classic Indonesian Vespa with spinning wheels, chrome trim, stitched saddle, night headlight and exhaust puff particles.
- **Angkot (`angkot.glb`)**: Minibus angkot khas Indonesia di Terminal Akhir Dunia dengan bodi metalik *clearcoat*, atap kuning, gril krom, lampu depan-belakang, kaca reflektif, pelat kuning, dan pelek baja, diparkir di atas pelataran beton PBR bermarka kuning. / Authentic Indonesian Angkot minibuses parked on textured concrete bays at Terminal Akhir Dunia.
- **Perahu Jukung (`perahu.glb`)**: Perahu nelayan tradisional berlambung kayu lengkung berlukis, cadik bambu ganda, bangku, keranjang ikan, dayung, dan layar kanvas mengembang yang bergoyang mengikuti ombak di Kampung Nelayan. / Traditional outrigger fishing boats gently bobbing on animated coastal water.
- **Gerobak Warung (`gerobak.glb`)**: Gerobak kaki lima kayu beroda jari-jari, etalase kaca transparan berisi nampan gorengan & lauk, dandang stainless steel berasap uap masakan, kaleng kerupuk biru ikonik, botol bumbu, terpal belang, dan lampu bohlam hangat. / Detailed Indonesian street-food carts with glass food showcase, steaming stainless pot, iconic blue cracker tin and warm Edison bulb.
- **Pipeline Grafis AAA & Post-Processing (`web/graphics.js`, `web/art.js`, `web/districts.js`, `web/scene.js`, `web/actors.js`)**:
  - **Material Lanjutan**: PBR lengkap (`albedo`, `normal`, `roughness`, `metallic`), *height/bump relief* pada bata/genteng/aspal, *baked crevice AO & GI lightmap* (`aoMap` + `lightMap`), *backlit translucency* pada daun palem/tanaman/layar perahu, *Subsurface Scattering (SSS)* pada kulit karakter & telinga Oyen, serta proyeksi *Decal* (`DecalGeometry`) untuk poster kampung 17-an/Bengkel/Warung, noda lumut dinding, tutup got besi, dan marka zebra cross.
  - **Pencahayaan & Refleksi**: IBL HDRI tropis (`PMREMGenerator`), `CubeCamera` *Reflection Probe* lokal di Kampung Senggol, *Planar Reflection* (`Reflector`) di Kali Ciliwung & laut Kampung Nelayan, *Soft Shadow* (`PCFSoftShadowMap` hingga 2048px), *GTAO* (*Ground-Truth Ambient Occlusion*), *Volumetric Sun God Rays*, dan *Wet-Road SSR*.
  - **Kamera, Post-Processing & Performa**: `EffectComposer` dengan `GTAOPass`, `UnrealBloomPass`, `OutputPass` (ACES Filmic Tone Mapping), dan uber-shader *Color Grading Film LUT*, *Depth of Field*, *Directional Motion Blur* (bisa dimatikan di menu), *Vignette*, *Chromatic Aberration*, *Film Grain*, *FXAA*, serta *FSR-style RCAS sharpening* + resolusi dinamis. Didukung `InstancedMesh`, `THREE.LOD` 3 tingkat untuk pepohonan luar, partikel lengkap (hujan, percikan tetes hujan, uap warung, asap Vespa, debu sinar matahari, kunang-kunang malam), dan **5 Preset Grafis** (`Ringan`, `Sedang`, `Tinggi`, `Ultra`, `Sinematik`) di menu utama.

## Pengujian / Verification

| Pemeriksaan / Check | Hasil / Result |
| --- | --- |
| `npm run build` & `dotnet build` | Lulus / Passed. 0 warning, 0 error; `android.html` (~2 KB) memakai `fetch` shim lokal + `createImageBitmap` untuk memuat seluruh GLB & tekstur PBR secara offline. |
| `dotnet run --project src/Tests` | Lulus / Passed. Delapan karakter, enam akhir, jadwal & ingatan 30 warga, inventori, ekonomi, memancing, balap. |
| `node web/rules.test.mjs` | Lulus / Passed. Jembatan, batas peta, gerbang sirkuit dan pengatur waktu balap. |
| `node web/access.test.mjs` | Lulus / Passed. Seluruh 18 lokasi dapat dicapai dengan model tabrakan Rapier. |
| `npm test` & `node tools/screenshots.mjs` | Lulus / Passed. Menu, pergerakan, misi pertama, simpanan SQLite, 0 error konsol/jaringan, memperbarui seluruh screenshot di `docs/screenshots/`. |
| `node web/journeys.mjs` | Lulus / Passed. Cadangan migrasi, hujan, memancing, peta kawasan, cabang proyek lokal, mulai & batal balap. |
| Inspeksi visual 6 kawasan (Playwright) | Lulus / Passed. Seluruh 6 kawasan, karakter, Oyen, Vespa, Gerobak, Angkot, Perahu, sawah, tenda & hujan diverifikasi tanpa galat (`Errors: 0`). |
| Uji APK Android 15 (API 35 Emulator) | Lulus / Passed. 0 error WebGL2/JS (`texImage2D` PBR lewat `createImageBitmap` origin-clean), tekstur aspal/tembok/gerobak & karakter `warga.glb` tajam (`dprCap: 1.5`, MSAA, bayangan lembut), tata letak HUD sentuh rapi; `docs/screenshots/android-menu.png` & `android-game.png` diperbarui. |
| Installer & rilis (`tools/package.py`) | Lulus / Passed. Windows MSI (`WiX v5`) + Portable ZIP, Android Universal APK (`arm64-v8a` + `x86_64`), Linux Self-Extracting Installer (`.sh`) + `.tar.gz`, macOS Installer Bundle (`.zip`), dan Portable Multi-OS ZIP, plus materi marketing `docs/marketing/`. / All platform installers verified and published to GitHub Releases. |
| iOS & macOS | Proyek MAUI disiapkan. Memerlukan Mac dan Xcode untuk build & uji simulator/perangkat. / MAUI targets prepared; Apple builds pending Mac & Xcode. |

## Catatan Performa & Batasan / Performance Notes & Limits

Pada pengujian terbaru di Chromium (SwiftShader) seluruh adegan berjalan di kisaran 16–50 FPS (meningkat signifikan dari sebelumnya 1–2 FPS) berkat *InstancedMesh* batching, optimasi topologi GLB, dan tekstur PBR terkompresi. Pengujian performa stabil pada GPU fisik dan perangkat Android/iOS nyata tetap direkomendasikan sebelum rilis publik. Simulasi banjir dinamis, kerusakan mesin, pembelajaran sosial kompleks, dan multipemain masih berada di luar cakupan versi saat ini.

Recent Chromium test runs reached 16–50 FPS across districts (up from 1–2 FPS previously) thanks to InstancedMesh batching and optimized GLB geometry. Sustained physical-GPU and mobile-device benchmarking remains recommended before public release. Flood dynamics, engine damage, complex social learning and multiplayer remain outside the current milestone scope.
