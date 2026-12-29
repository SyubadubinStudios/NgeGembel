param(
    [Parameter(Mandatory=$true)][string]$Serial,
    [string]$Sdk = "$env:LOCALAPPDATA/Android/Sdk"
)
$ErrorActionPreference = "Stop"
$Adb = Join-Path $Sdk "platform-tools/adb.exe"
$PackageName = "com.syubadubin.ngegembel"
$Apk = Get-Item "src/Mobile/bin/Debug/net10.0-android/$PackageName-Signed.apk"
function Invoke-GameDevice {
    & $Adb -s $Serial @args
    if ($LASTEXITCODE -ne 0) { throw "Android command failed" }
}
Invoke-GameDevice install -r $Apk.FullName
Invoke-GameDevice shell monkey -p $PackageName -c android.intent.category.LAUNCHER 1
$Dump = "/sdcard/ngegembel-test.xml"
try {
    foreach ($Attempt in 1..8) {
        Start-Sleep -Seconds 3
        Invoke-GameDevice shell uiautomator dump $Dump | Out-Null
        $Layout = Invoke-GameDevice shell cat $Dump
        if ($Layout -match "Mulai baru|Lanjut main") {
            Write-Output "Menu ready on $Serial"
            return
        }
    }
    throw "The game menu did not appear"
}
finally {
    Invoke-GameDevice shell rm -f $Dump
}
