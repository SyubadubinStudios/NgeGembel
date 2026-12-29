# Nge-Gembel

![Nge-Gembel Launch Key Art — Syubadubin Studios](docs/marketing/banner-launch.png)

> *"Hidup boleh susah, petualangan harus mewah!"*

**Dibuat oleh Ariana Mischa Fadhila dan Raihanna Feyza Jasmine dari Syubadubin Studios.**

Jelajahi dunia open-world 3D khas Indonesia seluas **300 × 300 meter** melintasi **6 kawasan terhubung** dengan **8 karakter playable berbusana khas Nusantara**, 30 warga berjadwal & berdaya ingat, model 3D PBR realistis buatan Blender, shader air & hujan dinamis, balap Vespa klasik, memancing, hingga **26 tahap cerita dan 6 akhir berbeda**.

Explore a continuous **300 × 300 m** Indonesian 3D open-world adventure across **6 connected districts** with **8 distinct playable heroes**, 30 residents with daily schedules and memory, realistic Blender 3D models with PBR/ORM materials, dynamic water & raindrop puddle shaders, classic Vespa racing, fishing, and **26 story steps unlocking 6 endings**.

---

## Unduh & Installer / Downloads & Platform Installers

Unduh installer resmi terbaru dari halaman **[GitHub Releases v1.1.0](https://github.com/SyubadubinStudios/NgeGembel/releases/tag/v1.1.0)**:

| Platform | Paket / Installer | Cara Pasang / How to Install |
| --- | --- | --- |
| **Windows 10/11 (x64)** | [`NgeGembel-1.1.0-Windows-x64-Setup.msi`](https://github.com/SyubadubinStudios/NgeGembel/releases/download/v1.1.0/NgeGembel-1.1.0-Windows-x64-Setup.msi) | Jalankan `.msi` (tanpa perlu admin). Otomatis membuat pintasan Start Menu & Desktop. Memerlukan .NET 10 Desktop Runtime & WebView2. / Run the `.msi` installer (per-user, no UAC needed). |
| **Windows Portable** | [`NgeGembel-1.1.0-Windows-x64-Portable.zip`](https://github.com/SyubadubinStudios/NgeGembel/releases/download/v1.1.0/NgeGembel-1.1.0-Windows-x64-Portable.zip) | Ekstrak lalu jalankan `Desktop.exe`. / Extract and launch `Desktop.exe`. |
| **Android (ARM64 & x86-64)** | [`NgeGembel-1.1.0-Android-Universal.apk`](https://github.com/SyubadubinStudios/NgeGembel/releases/download/v1.1.0/NgeGembel-1.1.0-Android-Universal.apk) | Pasang `.apk` di perangkat/emulator Android (offline penuh, tanpa izin jaringan). / Sideload `.apk` on Android devices or emulators (100% offline). |
| **Linux (x64 Installer)** | [`NgeGembel-1.1.0-Linux-x64-Installer.sh`](https://github.com/SyubadubinStudios/NgeGembel/releases/download/v1.1.0/NgeGembel-1.1.0-Linux-x64-Installer.sh) | `chmod +x NgeGembel-1.1.0-Linux-x64-Installer.sh && ./NgeGembel-1.1.0-Linux-x64-Installer.sh` lalu jalankan `nge-gembel` (memerlukan ASP.NET Core 10 Runtime). |
| **Linux (x64 Archive)** | [`NgeGembel-1.1.0-Linux-x64.tar.gz`](https://github.com/SyubadubinStudios/NgeGembel/releases/download/v1.1.0/NgeGembel-1.1.0-Linux-x64.tar.gz) | Ekstrak lalu jalankan `./play.sh`. / Extract and run `./play.sh`. |
| **macOS** | [`NgeGembel-1.1.0-macOS-Installer.zip`](https://github.com/SyubadubinStudios/NgeGembel/releases/download/v1.1.0/NgeGembel-1.1.0-macOS-Installer.zip) | Ekstrak, klik kanan `Install-NgeGembel.command` → Open untuk memasang `Nge-Gembel.app` ke `~/Applications`. Untuk build Xcode MacCatalyst/iOS lihat [docs/Platforms.md](docs/Platforms.md). |
| **Portable Multi-OS** | [`NgeGembel-1.1.0-Portable.zip`](https://github.com/SyubadubinStudios/NgeGembel/releases/download/v1.1.0/NgeGembel-1.1.0-Portable.zip) | Ekstrak lalu jalankan `dotnet Browser.dll --urls http://127.0.0.1:5188`. / Extract and launch local server with ASP.NET Core 10 Runtime. |

---

## Fitur Utama & Model 3D Realistis / Key Features & Realistic 3D Assets

- **8 Karakter Playable Beragam**: Ujang, Siti, Pak Darto, Bu Yati, Bang Jali, Mpok Nani, Mbah Karto, dan Mak Ijah — masing-masing dengan busana & aksesori khas Indonesia (topi, peci, hijab, konde, celemek, kacamata, ransel) dan peta PBR kain/denim/kulit tertanam (`warga.glb`).
- **Kucing Oyen (`oyen.glb`)**: Kucing kampung oranye *mackerel tabby* bertulang 9-bone dengan tekstur bulu tabby PBR, lonceng kuningan, animasi kibasan ekor, dan perilaku mengikuti pemain.
- **Kendaraan & Properti Khas Nusantara**: Vespa klasik beroda berputar & asap knalpot (`vespa.glb`), minibus Angkot metalik (`angkot.glb`), Perahu Jukung bercadik yang bergoyang mengikuti ombak (`perahu.glb`), dan Gerobak Warung beretalase kaca, dandang berasap, serta kaleng kerupuk biru (`gerobak.glb`).
- **Grafis AAA, PBR Lanjutan & Post-Processing (`web/graphics.js`)**: PBR lengkap (`albedo`, `normal`, `roughness`, `metallic`, *height/bump relief*, *baked crevice AO & GI lightmap*), *backlit translucency* pada daun & layar, *Subsurface Scattering (SSS)* pada kulit karakter & telinga Oyen, *DecalGeometry* (poster kampung, lumut dinding, tutup got, zebra cross), `CubeCamera` *Reflection Probe* + *Planar Reflections* (`Reflector`) pada air, `EffectComposer` (**GTAO**, **UnrealBloom**, **Color Grading Film LUT**, **Volumetric God Rays**, **Wet SSR**, **Depth of Field**, **Motion Blur** yang dapat dimatikan di menu, **Vignette**, **Chromatic Aberration**, **Film Grain**, **FXAA**, **FSR-style RCAS sharpening**), `InstancedMesh` + `THREE.LOD` 3 tingkat, partikel dinamis (hujan, percikan tetes hujan, uap warung, asap Vespa, debu sinar matahari, kunang-kunang malam), serta **5 Preset Grafis** (`Ringan`, `Sedang`, `Tinggi`, `Ultra`, `Sinematik`).
- **6 Kawasan Terhubung**: Kampung Senggol Jakarta, Kali Ciliwung, Kampung Ndeso, Terminal Akhir Dunia, Kampung Nelayan, dan Lereng Gunung + Sirkuit Balap RT 03.

---

## Galeri Screenshot In-Game / In-Game Screenshot Gallery

Seluruh cuplikan di bawah diambil langsung dari mesin WebGL 2 / Three.js game dan tersimpan di [`docs/screenshots/`](docs/screenshots/):

### 1. Menu Utama — Pagi Cerah di Kampung Senggol / Main Menu
![Menu Utama Kampung Senggol](docs/screenshots/menu.jpg)
*Tampilan layar pembuka berlatar jalan utama Kampung Senggol lengkap dengan gerobak Warung Bu Yati, bendera 17-an, kabel catenary, atap genteng tanah liat PBR, dan Gapura RT 03.*
*Title screen overlooking sunlit Kampung Senggol with Warung Bu Yati's cart, festive bunting, catenary power lines, PBR clay roof tiles and Gapura RT 03.*

### 2. Gameplay Kampung Senggol — Ujang, Warga & Warung Bu Yati
![Gameplay Kampung Senggol](docs/screenshots/game.jpg)
*Ujang (topi merah & ransel) menyusuri gang utama sambil menyapa warga berhijab & bercelemek di depan Warung Bu Yati dengan etalase kaca gorengan, dandang stainless, dan kaleng kerupuk biru.*
*Ujang walks down the main alley past diverse residents toward Warung Bu Yati's glass-showcase food cart, stainless steamer and iconic blue kerupuk tin.*

### 3. Mengendarai Vespa Klasik / Riding the Classic Vespa
![Vespa Klasik di Kampung Senggol](docs/screenshots/vespa.jpg)
*Setelah menyelesaikan misi bengkel (tahap 7), pemain dapat mengendarai Vespa klasik metalik lengkap dengan jok kulit jahit, spion krom, ban whitewall berputar, dan asap knalpot.*
*Unlocked after mission 7: ride the glossy metallic classic Vespa with stitched leather saddle, chrome mirrors, spinning whitewall tires and exhaust puffs.*

### 4. Mencari Oyen di Dekat Gapura & Kali Ciliwung / Finding Oyen by the River Bridge
![Siti mencari Oyen dekat Kali Ciliwung](docs/screenshots/oyen-kali.jpg)
*Siti (berhijab toska) mencari Oyen di dekat Gapura Kampung Senggol RT 03 • RW 06 sebelum menyeberangi jembatan kayu Kali Ciliwung menuju kawasan utara.*
*Siti searches for Oyen near the Kampung Senggol gate and wooden river bridge leading north.*

### 5. Terminal Akhir Dunia — Minibus Angkot
![Terminal Akhir Dunia dengan Angkot](docs/screenshots/terminal-angkot.jpg)
*Pak Darto (berpeci hitam & berkacamata) mengunjungi Terminal Akhir Dunia dengan jajaran minibus Angkot bodi metalik clearcoat, atap kuning, dan marka parkir beton PBR.*
*Pak Darto visits Terminal Akhir Dunia lined with glossy clearcoat Indonesian Angkot minibuses on textured concrete parking bays.*

### 6. Kampung Nelayan — Perahu Jukung & Shader Air Pesisir
![Kampung Nelayan dengan Perahu Jukung](docs/screenshots/kampung-nelayan.jpg)
*Bu Yati berdiri di dermaga kayu Kampung Nelayan diapit Perahu Jukung bercadik bambu dan layar belang yang bergoyang di atas shader air laut berombak dengan refleksi Fresnel.*
*Bu Yati stands on the weathered timber pier framed by traditional outrigger Perahu Jukung boats bobbing on animated Fresnel coastal water.*

### 7. Kampung Ndeso — Sawah Terasering & Padi
![Kampung Ndeso Sawah Terasering](docs/screenshots/kampung-ndeso.jpg)
*Mpok Nani menjelajahi hamparan sawah terasering berair dengan rumpun padi hijau-keemasan, pematang tanah, saung bambu, dan rumah desa beratap genteng.*
*Mpok Nani explores flooded terraced rice paddies dotted with arching rice stalk tufts, mud bunds, a bamboo saung hut and village houses.*

### 8. Lereng Gunung — Perkemahan Senja & Api Unggun
![Perkemahan Lereng Gunung saat senja](docs/screenshots/lereng-gunung.jpg)
*Mbah Karto tiba di perkemahan Lereng Gunung menjelang malam, lengkap dengan jajaran pegunungan vulkanik prosedural, tenda kanvas A-frame, dan api unggun menyala hangat.*
*Mbah Karto arrives at the Lereng Gunung campsite at dusk featuring sculpted volcanic peaks, A-frame canvas tents and a glowing campfire.*

### 9. Cuaca Hujan Dinamis, Genangan Reflektif & Percikan Air / Dynamic Rain & Puddles
![Hujan dan genangan reflektif di Kampung Senggol](docs/screenshots/hujan-genangan.jpg)
*Hujan tropis mengubah aspal menjadi basah mengilap dengan genangan beriak tetes hujan, percikan air di aspal, wet SSR, tutup got decal, sementara Oyen berteduh di depan Warung Bu Yati.*
*Tropical rain turns the asphalt glossy with animated raindrop-ripple puddles, splash rings, wet-road SSR and stormwater drain decals while Oyen sits outside Warung Bu Yati.*

### 10. Malam Kampung Senggol — Bloom Lampu, Jendela Hangat & Langit Berbintang / Kampung at Night
![Suasana malam Kampung Senggol dengan bloom lampu dan bintang](docs/screenshots/malam-kampung.jpg)
*Menjelang malam, pendaran UnrealBloom menerangi lampu jalan, lampu teras, bohlam Warung Bu Yati, dan jendela rumah, disertai langit malam berbintang serta kunang-kunang.*
*At dusk and night, UnrealBloom softly illuminates streetlamps, porch lights, warung bulbs and warm house windows beneath a starry tropical sky and drifting fireflies.*

### 11. Versi Android (100% Offline, WebGL2 PBR & Kontrol Sentuh) / Android Mobile Edition
| Menu Utama Android | Gameplay Android (Ujang di Kampung Senggol) |
| :---: | :---: |
| ![Menu Utama Android](docs/screenshots/android-menu.png) | ![Gameplay Android](docs/screenshots/android-game.png) |

*Tangkapan langsung dari APK Android 100% offline (tanpa izin internet) pada layar 1080×2400 dengan tekstur PBR penuh, bayangan lembut, MSAA, preset grafis yang dapat dipilih, dan stik sentuh virtual.*
*Direct captures from the 100% offline Android APK (zero network permissions) on a 1080×2400 display with full PBR textures, soft shadows, MSAA, selectable graphics presets and touch controls.*

---

## Konten Marketing & Media Sosial / Social Media Marketing Kit

Paket visual promosi siap unggah (dibuat dengan GPT Image Flare + dipadukan cuplikan *in-game*) tersedia lengkap dengan naskah *caption* & tagar dwibahasa di **[`docs/marketing/SOCIAL-MEDIA.md`](docs/marketing/SOCIAL-MEDIA.md)**:

| Poster Persegi (Instagram / TikTok Feed) | Poster Vertikal (Stories / Reels / Shorts) |
| :---: | :---: |
| ![Instagram Cast Poster](docs/marketing/post-cast-square.png) | ![Vertical World Poster](docs/marketing/story-world-vertical.png) |

---

## Bangun dari Kode Sumber / Build from Source

Gunakan **Node.js 22+**, **.NET 10 SDK**, dan opsional **WiX Toolset v5** (untuk MSI) serta **Blender 5.2 LTS** (untuk ekspor ulang model 3D).

```powershell
npm ci
npm run build
dotnet build
dotnet run --project src/Desktop
```

| Tujuan / Purpose | Perintah / Command |
| --- | --- |
| Peramban lokal / Local browser | `dotnet run --project src/Browser --urls http://127.0.0.1:5188` |
| Uji logika .NET / .NET rules tests | `dotnet run --project src/Tests` |
| Uji fisika & sirkuit / Rapier & race tests | `node web/rules.test.mjs` |
| Uji jangkauan 18 lokasi / Reachability test | `node web/access.test.mjs` |
| Uji E2E & screenshot (server aktif) | `npm test` · `node web/journeys.mjs` · `node tools/screenshots.mjs` |
| Buat semua installer & paket rilis | `python tools/package.py` (setelah `dotnet publish` & build Android APK) |

---

## Dokumentasi & Kredit / Documentation & Credits

- [Panduan Bermain & Arsitektur / Player Guide](docs/Guide.md)
- [Panduan Multi-Platform / Platform Guide](docs/Platforms.md)
- [Paket Marketing Media Sosial / Social Media Kit](docs/marketing/SOCIAL-MEDIA.md)
- [Peta Jalan / Roadmap](PLAN.md) · [Laporan Progres / Progress](Progress.md) · [Dokumen Desain / Solution Design](solution-design.md)

**Dibuat oleh Ariana Mischa Fadhila dan Raihanna Feyza Jasmine dari Syubadubin Studios.**
Lisensi: [MIT License](LICENSE).
