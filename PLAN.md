# Peta jalan / Roadmap

| Tahap / Phase | Status | Sasaran dan kriteria / Target and acceptance |
| --- | --- | --- |
| Prototipe / Prototype | Selesai / Done | Selesaikan 20 tahap dan lanjutkan dari simpanan. / Complete 20 steps and resume from a save. |
| Kampung Senggol | Selesai / Done | Perluas ke 300 × 300 m. Uji 30 warga dengan jadwal, dialog, dan ingatan. / Expand the map and test 30 persistent resident schedules. |
| Simulasi / Simulation | Selesai / Done | Tambahkan Rapier, minigame memancing, balap tertutup, cuaca dan genangan. / Add physics, fishing challenges, closed-course racing and puddles. |
| Visual, model 3D dan audio / Art, 3D models and sound | Selesai / Done | Model 3D realistis Blender (`warga.glb`, `oyen.glb`, `vespa.glb`, `angkot.glb`, `perahu.glb`, `gerobak.glb`), PBR/ORM + height/bump relief + baked AO/lightmap + translucency + SSS kulit + decals (`DecalGeometry`), IBL HDRI + `CubeCamera` reflection probe + planar reflection (`Reflector`), shader air/genangan, pipeline `EffectComposer` (GTAO, Bloom, Color Grade LUT, God Rays, SSR basah, DoF, Motion Blur opsional, Vignette, Chromatic Aberration, Film Grain, FXAA, RCAS sharpening), `THREE.LOD`, preset grafis 5 tingkat, partikel lengkap, audio & musik. |
| Platform | Selesai (Windows, Linux, Portable, Android APK); macOS/iOS siap dibangun / Ready on Mac | Migrasi JSON ke SQLite dengan cadangan. Paket Windows, Linux, Portable dan APK uji Android dibuat dan diverifikasi. / SQLite migration with backup; Windows, Linux, Portable and Android debug APK packaged and verified; Apple builds prepared for Xcode. |
| Cerita / Story | Selesai / Done | Enam kawasan, delapan karakter playable berbusana khas, lima keputusan kawasan, dan enam akhir sesuai desain. / Six continuous districts, eight distinct playable heroes, five community decisions and six endings. |

## Verifikasi / Verification

Lihat [Progress.md](Progress.md) untuk hasil pengujian terbaru, detail model 3D, dan status paket rilis. Pengujian jangka panjang di perangkat fisik (termasuk macOS dan iOS melalui Xcode) tetap direkomendasikan sebelum distribusi publik.

See [Progress.md](Progress.md) for latest verification evidence, 3D asset details, and package status. Sustained physical-device profiling (and Apple builds via Xcode) remains recommended prior to public distribution.
