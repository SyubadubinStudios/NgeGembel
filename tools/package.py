"""Bundle platform installers and portable packages from publish/ outputs. Run from repository root."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import io
import shutil
import subprocess
import tarfile

VERSION = "1.0.0"
base = Path("publish")
release = base / "release"
release.mkdir(parents=True, exist_ok=True)

guides = [
    *[p for p in Path("docs").rglob("*") if p.is_file()],
    Path("Progress.md"),
    Path("PLAN.md"),
    Path("LICENSE"),
]
windows = base / "windows"
linux = base / "linux"
portable = base / "portable"
required = [
    "game.js",
    "game.css",
    "style.css",
    "kampung.mp3",
    "gang.mp3",
    "warga.glb",
    "oyen.glb",
    "vespa.glb",
    "angkot.glb",
    "perahu.glb",
    "gerobak.glb",
]

for root in (windows, linux, portable):
    for asset in required:
        path = Path("wwwroot/_content/Game") / asset
        assert (root / path).read_bytes() == (Path("src/Game/wwwroot") / asset).read_bytes(), f"Mismatch: {root / path}"


def iter_output(root):
    for path in root.rglob("*"):
        if path.is_file() and path.suffix not in (".pdb", ".xml") and ".WebView2/" not in path.as_posix():
            yield path, path.relative_to(root).as_posix()


# ------------------------------------------------------------------
# 1. Windows Native MSI Installer (WiX v5) + Portable ZIP
# ------------------------------------------------------------------
msi_path = release / f"NgeGembel-{VERSION}-Windows-x64-Setup.msi"
wix = shutil.which("wix")
if wix:
    stage = base / "windows-stage"
    if stage.exists():
        shutil.rmtree(stage)
    stage.mkdir(parents=True, exist_ok=True)
    for path, rel in iter_output(windows):
        dest = stage / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, dest)
    for doc in [Path("docs/Guide.md"), Path("LICENSE")]:
        dest = stage / doc.name
        shutil.copy2(doc, dest)
    cmd = [
        wix,
        "build",
        "tools/installers/NgeGembel.wxs",
        "-d",
        f"PublishDir={stage.resolve()}",
        "-o",
        str(msi_path.resolve()),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    shutil.rmtree(stage, ignore_errors=True)
    if res.returncode != 0:
        print(res.stdout)
        print(res.stderr)
        raise RuntimeError(f"WiX MSI build failed: {res.returncode}")
    assert msi_path.exists() and msi_path.stat().st_size > 100_000
    print(f"Windows MSI built: {msi_path.name} ({msi_path.stat().st_size / 1e6:.2f} MB)")
else:
    print("WARNING: wix CLI not found; skipping MSI build.")

win_zip = release / f"NgeGembel-{VERSION}-Windows-x64-Portable.zip"
with ZipFile(win_zip, "w", ZIP_DEFLATED) as zf:
    for path, name in iter_output(windows):
        zf.write(path, name)
    for guide in guides:
        zf.write(guide, guide.as_posix())
    zf.writestr(
        "MULAI.txt",
        "Nge-Gembel v" + VERSION + " — Syubadubin Studios\n"
        "Dibuat oleh Ariana Mischa Fadhila dan Raihanna Feyza Jasmine.\n\n"
        "Ekstrak semua berkas lalu jalankan Desktop.exe (memerlukan WebView2 dan .NET 10 Desktop Runtime).\n"
        "Extract all files and run Desktop.exe (requires WebView2 and .NET 10 Desktop Runtime).\n",
    )
with ZipFile(win_zip) as zf:
    assert zf.testzip() is None and "Desktop.exe" in zf.namelist()
print(f"Windows Portable ZIP built: {win_zip.name} ({win_zip.stat().st_size / 1e6:.2f} MB)")

# ------------------------------------------------------------------
# 2. Linux x64 TAR.GZ + Self-Extracting Installer (.sh)
# ------------------------------------------------------------------
tar_path = release / f"NgeGembel-{VERSION}-Linux-x64.tar.gz"
with tarfile.open(tar_path, "w:gz") as tf:
    for path, name in iter_output(linux):
        tf.add(path, "NgeGembel/" + name)
    for guide in guides:
        tf.add(guide, "NgeGembel/" + guide.as_posix())
    play_sh = (
        b"#!/usr/bin/env bash\nset -euo pipefail\n"
        b'cd "$(dirname "$0")"\n'
        b'URL="http://127.0.0.1:5188"\n'
        b'echo "Menjalankan Nge-Gembel di $URL ..."\n'
        b'(sleep 2; command -v xdg-open >/dev/null 2>&1 && xdg-open "$URL" >/dev/null 2>&1 || true) &\n'
        b'exec dotnet Browser.dll --urls "$URL"\n'
    )
    info = tarfile.TarInfo("NgeGembel/play.sh")
    info.mode = 0o755
    info.size = len(play_sh)
    tf.addfile(info, io.BytesIO(play_sh))
with tarfile.open(tar_path) as tf:
    assert tf.getmember("NgeGembel/play.sh").mode == 0o755
    assert tf.getmember("NgeGembel/Browser.dll").size > 0
print(f"Linux TAR.GZ built: {tar_path.name} ({tar_path.stat().st_size / 1e6:.2f} MB)")

linux_installer = release / f"NgeGembel-{VERSION}-Linux-x64-Installer.sh"
installer_header = f"""#!/usr/bin/env bash
# Nge-Gembel v{VERSION} Self-Extracting Linux Installer — Syubadubin Studios
# Dibuat oleh Ariana Mischa Fadhila dan Raihanna Feyza Jasmine
set -euo pipefail

INSTALL_DIR="${{XDG_DATA_HOME:-$HOME/.local/share}}/nge-gembel"
BIN_DIR="$HOME/.local/bin"
APP_DIR="${{XDG_DATA_HOME:-$HOME/.local/share}}/applications"

echo "=== Memasang Nge-Gembel v{VERSION} (Syubadubin Studios) ==="
mkdir -p "$INSTALL_DIR" "$BIN_DIR" "$APP_DIR"

ARCHIVE_LINE=$(awk '/^__ARCHIVE_BELOW__$/{{print NR + 1; exit 0;}}' "$0")
tail -n+"$ARCHIVE_LINE" "$0" | tar -xz -C "$INSTALL_DIR" --strip-components=1

cat > "$BIN_DIR/nge-gembel" <<'EOF'
#!/usr/bin/env bash
exec "${{XDG_DATA_HOME:-$HOME/.local/share}}/nge-gembel/play.sh" "$@"
EOF
chmod +x "$BIN_DIR/nge-gembel"

cat > "$BIN_DIR/nge-gembel-uninstall" <<'EOF'
#!/usr/bin/env bash
rm -rf "${{XDG_DATA_HOME:-$HOME/.local/share}}/nge-gembel" "$HOME/.local/bin/nge-gembel" "$HOME/.local/bin/nge-gembel-uninstall" "${{XDG_DATA_HOME:-$HOME/.local/share}}/applications/nge-gembel.desktop"
echo "Nge-Gembel telah dihapus."
EOF
chmod +x "$BIN_DIR/nge-gembel-uninstall"

cat > "$APP_DIR/nge-gembel.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Nge-Gembel
Comment=Petualangan Open-World Kampung Indonesia oleh Syubadubin Studios
Exec=$BIN_DIR/nge-gembel
Terminal=true
Categories=Game;AdventureGame;
EOF

echo "Selesai! Jalankan 'nge-gembel' atau buka dari menu aplikasi (memerlukan ASP.NET Core Runtime 10)."
echo "Untuk menghapus: jalankan 'nge-gembel-uninstall'."
exit 0
__ARCHIVE_BELOW__
""".encode("utf-8")
linux_installer.write_bytes(installer_header + tar_path.read_bytes())
print(f"Linux Self-Extracting Installer built: {linux_installer.name} ({linux_installer.stat().st_size / 1e6:.2f} MB)")

# ------------------------------------------------------------------
# 3. macOS Installer Bundle (.zip with Install.command + .app builder)
# ------------------------------------------------------------------
macos_zip = release / f"NgeGembel-{VERSION}-macOS-Installer.zip"
install_cmd = f"""#!/bin/bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_DEST="$HOME/Applications/Nge-Gembel.app"
echo "=== Memasang Nge-Gembel v{VERSION} untuk macOS (Syubadubin Studios) ==="
mkdir -p "$HOME/Applications"
rm -rf "$APP_DEST"
mkdir -p "$APP_DEST/Contents/MacOS" "$APP_DEST/Contents/Resources/app"
cp -R "$SCRIPT_DIR/app/"* "$APP_DEST/Contents/Resources/app/"
cat > "$APP_DEST/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Nge-Gembel</string>
  <key>CFBundleDisplayName</key><string>Nge-Gembel</string>
  <key>CFBundleIdentifier</key><string>com.syubadubin.ngegembel</string>
  <key>CFBundleVersion</key><string>{VERSION}</string>
  <key>CFBundleShortVersionString</key><string>{VERSION}</string>
  <key>CFBundleExecutable</key><string>launch</string>
  <key>CFBundlePackageType</key><string>APPL</string>
</dict></plist>
PLIST
cat > "$APP_DEST/Contents/MacOS/launch" <<'RUN'
#!/bin/bash
DIR="$(cd "$(dirname "$0")/../Resources/app" && pwd)"
cd "$DIR"
URL="http://127.0.0.1:5188"
(sleep 2 && open "$URL") &
exec dotnet Browser.dll --urls "$URL"
RUN
chmod +x "$APP_DEST/Contents/MacOS/launch"
echo "Terpasang di $APP_DEST!"
echo "Pastikan .NET 10 ASP.NET Core Runtime terpasang, lalu buka Nge-Gembel dari ~/Applications."
open "$HOME/Applications"
""".replace("\r\n", "\n")

uninstall_cmd = """#!/bin/bash
rm -rf "$HOME/Applications/Nge-Gembel.app"
echo "Nge-Gembel telah dihapus dari ~/Applications."
"""

with ZipFile(macos_zip, "w", ZIP_DEFLATED) as zf:
    for path, name in iter_output(portable):
        zf.write(path, "NgeGembel-macOS/app/" + name)
    for guide in guides:
        zf.write(guide, "NgeGembel-macOS/" + guide.as_posix())
    for fname, body in [
        ("NgeGembel-macOS/Install-NgeGembel.command", install_cmd),
        ("NgeGembel-macOS/Uninstall-NgeGembel.command", uninstall_cmd),
    ]:
        zi = zf.ZipInfo(fname) if hasattr(zf, "ZipInfo") else None
        from zipfile import ZipInfo
        zi = ZipInfo(fname)
        zi.external_attr = 0o755 << 16
        zf.writestr(zi, body.encode("utf-8"))
    zf.writestr(
        "NgeGembel-macOS/README-macOS.txt",
        f"Nge-Gembel v{VERSION} — macOS Installer (Syubadubin Studios)\n"
        "Dibuat oleh Ariana Mischa Fadhila dan Raihanna Feyza Jasmine.\n\n"
        "1. Pasang ASP.NET Core 10 Runtime (https://dotnet.microsoft.com/download/dotnet/10.0).\n"
        "2. Klik kanan Install-NgeGembel.command -> Open untuk memasang Nge-Gembel.app ke ~/Applications.\n"
        "3. Jalankan Nge-Gembel.app untuk bermain di browser WebGL 2.\n"
        "Untuk build native MacCatalyst / iOS via Xcode, lihat docs/Platforms.md.\n",
    )
with ZipFile(macos_zip) as zf:
    assert zf.testzip() is None and "NgeGembel-macOS/Install-NgeGembel.command" in zf.namelist()
print(f"macOS Installer ZIP built: {macos_zip.name} ({macos_zip.stat().st_size / 1e6:.2f} MB)")

# ------------------------------------------------------------------
# 4. Cross-Platform Portable ZIP
# ------------------------------------------------------------------
portable_zip = release / f"NgeGembel-{VERSION}-Portable.zip"
with ZipFile(portable_zip, "w", ZIP_DEFLATED) as zf:
    for path, name in iter_output(portable):
        zf.write(path, name)
    for guide in guides:
        zf.write(guide, guide.as_posix())
    zf.writestr(
        "START.txt",
        f"Nge-Gembel v{VERSION} — Portable Edition (Syubadubin Studios)\n"
        "ASP.NET Core Runtime 10 required.\n"
        "Run: dotnet Browser.dll --urls http://127.0.0.1:5188\n"
        "Visit: http://127.0.0.1:5188 in a WebGL 2 browser.\n",
    )
with ZipFile(portable_zip) as zf:
    assert zf.testzip() is None and "Browser.dll" in zf.namelist()
print(f"Portable ZIP built: {portable_zip.name} ({portable_zip.stat().st_size / 1e6:.2f} MB)")

# ------------------------------------------------------------------
# 5. Android Universal APK (ARM64 + x86_64)
# ------------------------------------------------------------------
apk = Path("src/Mobile/bin/Debug/net10.0-android/com.syubadubin.ngegembel-Signed.apk")
if apk.exists():
    with ZipFile(apk) as zf:
        assert zf.testzip() is None
        for asset in required + ["android.html"]:
            assert zf.read("assets/wwwroot/_content/Game/" + asset) == (Path("src/Game/wwwroot") / asset).read_bytes(), asset
        for abi in ("arm64-v8a", "x86_64"):
            assert any(name.startswith("lib/" + abi + "/") for name in zf.namelist())
    apk_out = release / f"NgeGembel-{VERSION}-Android-Universal.apk"
    shutil.copy2(apk, apk_out)
    print(f"Android Universal APK checked: {apk_out.name} ({apk_out.stat().st_size / 1e6:.2f} MB)")
else:
    print("WARNING: Signed Android APK not found; skipping APK copy.")
