# Platform / Platforms

Gunakan Node.js 22+, .NET SDK 10 dan jalankan `npm ci` lalu `npm run build` sebelum menyiapkan paket. Gunakan direktori utama proyek.

Use Node.js 22+ and .NET SDK 10. From the project root, run `npm ci` and `npm run build` before packaging.

## Windows

Build dan buat installer MSI (memerlukan WiX Toolset v5):

```powershell
dotnet publish src/Desktop -c Release -o publish/windows --self-contained false
python tools/package.py
```

Menghasilkan `publish/release/NgeGembel-1.1.0-Windows-x64-Setup.msi` (installer per-user dengan pintasan Start Menu & Desktop) serta `NgeGembel-1.1.0-Windows-x64-Portable.zip`.

Windows 10 build 19041+, WebView2 dan .NET Desktop Runtime 10 diperlukan. / Requires WebView2 and the .NET 10 Desktop Runtime.

## Android

Gunakan JDK 21, SDK Android 36 dan workload MAUI Android. Paket pengujian mencakup ARM64 dan x86-64. Aktifkan WebGL 2 dalam WebView. Proyek ini terpisah dari solusi desktop.

Use JDK 21, Android SDK 36 and the MAUI Android workload. The test package supports ARM64 and x86-64 and needs a WebGL 2 capable WebView. Build this project separately from the desktop solution.

```powershell
dotnet build src/Mobile -f net10.0-android -t:SignAndroidPackage -p:AndroidSdkDirectory="$env:LOCALAPPDATA/Android/Sdk"
```

APK uji memakai tanda tangan debug. Simpan kunci rilis di luar repositori. / The test APK is debug signed. Keep release keys outside this repository.

Android menggunakan Activity dan WebView lokal 100% offline tanpa izin jaringan (`BlockNetworkLoads = true`, `OfflineAssetClient` mengunci navigasi hanya ke `file:///android_asset/`). `tools/android.mjs` menghasilkan halaman `android.html` (~2 KB) dari markup Razor lengkap dengan `fetch` shim berbasis `XMLHttpRequest` lokal untuk seluruh model GLB dan dekode tekstur PBR lewat `createImageBitmap` (origin-clean) agar WebGL 2 memuat peta albedo/normal/roughness/AO tanpa `SecurityError` `file://`. Mode `Ringan` di perangkat mobile juga mengaktifkan MSAA, bayangan lembut, peta PBR penuh, dan ketajaman `dprCap: 1.5`. `GameHost.cs` meneruskan aksi pemain ke sesi C# yang sama dengan versi Windows. Untuk memeriksa menu di emulator uji, jalankan `./tools/check-android.ps1 -Serial emulator-5554` dengan nomor emulator yang sesuai.

Android runs a 100% offline WebView with no network permission (`BlockNetworkLoads = true`, `OfflineAssetClient` restricts navigation strictly to `file:///android_asset/`). `tools/android.mjs` derives `android.html` (~2 KB) from Razor with a local `XMLHttpRequest`-backed `fetch` shim for GLB models and origin-clean `createImageBitmap` PBR decoding so WebGL 2 loads all albedo/normal/roughness/AO maps with zero `file://` SecurityErrors, rendered at `dprCap: 1.5` with MSAA and soft shadows. `GameHost.cs` routes input to the same C# session as Windows.

## Linux

```sh
dotnet publish src/Browser -r linux-x64 -c Release -o publish/linux --self-contained false
python tools/package.py
```

Menghasilkan self-extracting installer `NgeGembel-1.1.0-Linux-x64-Installer.sh` (memasang ke `~/.local/share/nge-gembel`, perintah `nge-gembel`, dan entri menu desktop) serta arsip `NgeGembel-1.1.0-Linux-x64.tar.gz`. Memerlukan ASP.NET Core Runtime 10 dan peramban WebGL 2. / Produces both a self-extracting `.sh` installer and `.tar.gz` archive requiring ASP.NET Core Runtime 10.

## macOS dan iOS / Apple platforms

Untuk pemasangan cepat di macOS, gunakan `NgeGembel-1.1.0-macOS-Installer.zip` (ekstrak lalu buka `Install-NgeGembel.command` untuk membuat `~/Applications/Nge-Gembel.app`). Untuk build native MacCatalyst / iOS, gunakan Mac dengan Xcode dan workload MAUI yang sesuai. Uji simulator dahulu, kemudian uji paket bertanda tangan di perangkat fisik. Untuk Mac Intel gunakan RID `iossimulator-x64`.

Use a Mac with Xcode and matching MAUI workloads. Test on the simulator before signing for physical devices. Use `iossimulator-x64` on Intel Macs.

```sh
dotnet build src/Mobile -f net10.0-maccatalyst
dotnet build src/Mobile -f net10.0-ios -r iossimulator-arm64
```

## Uji penerimaan / Acceptance checks

1. Mulai permainan, pilih Ujang dan sapa Bu Yati. / Start as Ujang and greet Bu Yati.
2. Buka tas dan peta. Uji stik virtual serta gerakan kamera. / Open inventory and map. Test the touch stick and camera.
3. Tutup lalu buka ulang. Pastikan misi mencari Oyen aktif. / Relaunch and verify the search for Oyen persists.
4. Catat FPS setelah satu menit di pasar dan saat hujan. / Record FPS after one minute at the market and in rain.
5. Selesaikan satu putaran, uji simpanan akhir dan jelajah bebas. / Finish a lap, save an ending and verify free exploration.

| Menu Utama Android / Android Main Menu | Gameplay Android (Ujang & Kampung Senggol) |
| :---: | :---: |
| ![Android Menu](screenshots/android-menu.png) | ![Android Gameplay](screenshots/android-game.png) |
