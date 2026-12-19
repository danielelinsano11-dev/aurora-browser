param([Parameter(Mandatory)][string]$Installer)
# Comprueba en Windows que el icono nuevo esta dentro del instalador y del ejecutable,
# y hace capturas del asistente de instalacion (sin llegar a instalar desde la ventana).
$ErrorActionPreference = 'Continue'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class IcoX {
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern uint PrivateExtractIcons(string f,int i,int cx,int cy,IntPtr[] h,uint[] ids,uint n,uint fl);
  [DllImport("user32.dll")] public static extern bool DestroyIcon(IntPtr h);
}
'@
$shots = Join-Path $env:GITHUB_WORKSPACE 'shots'
New-Item -ItemType Directory -Force -Path $shots | Out-Null

function Save-Icon([string]$file, [int]$size, [string]$out) {
  $h = New-Object IntPtr[] 1; $ids = New-Object uint32[] 1
  $n = [IcoX]::PrivateExtractIcons($file, 0, $size, $size, $h, $ids, 1, 0)
  if ($n -lt 1 -or $h[0] -eq [IntPtr]::Zero) { Write-Host "::warning::No hay icono de $size px en $file"; return }
  $bmp = [System.Drawing.Icon]::FromHandle($h[0]).ToBitmap()
  $bmp.Save((Join-Path $shots $out), [System.Drawing.Imaging.ImageFormat]::Png)
  [IcoX]::DestroyIcon($h[0]) | Out-Null
  Write-Host "icono $size px de $(Split-Path $file -Leaf) -> $out"
}

function Shot-Screen([string]$name) {
  $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($b.Left, $b.Top, 0, 0, $bmp.Size)
  $bmp.Save((Join-Path $shots $name), [System.Drawing.Imaging.ImageFormat]::Png)
  Write-Host "captura de pantalla $($b.Width)x$($b.Height) -> $name"
}

# 1) iconos del instalador
Save-Icon $Installer 256 'icono-instalador-256.png'
Save-Icon $Installer 32 'icono-instalador-32.png'

# 2) instalar en silencio y mirar el ejecutable y los accesos directos
$dir = Join-Path $env:RUNNER_TEMP 'aurora-icons\app'
$p = Start-Process -FilePath $Installer -ArgumentList '/S', "/D=$dir" -PassThru
if (-not $p.WaitForExit(180000)) { try { $p.Kill() } catch {}; Write-Host '::warning::El instalador no termino'; }
$exe = Join-Path $dir 'Aurora Browser.exe'
if (Test-Path $exe) {
  Save-Icon $exe 256 'icono-exe-256.png'
  Save-Icon $exe 32 'icono-exe-32.png'
  Save-Icon $exe 16 'icono-exe-16.png'
  $ws = New-Object -ComObject WScript.Shell
  foreach ($d in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
    $lnk = Join-Path $d 'Aurora Browser.lnk'
    if (Test-Path $lnk) { $s = $ws.CreateShortcut($lnk); Write-Host "acceso directo $lnk -> $($s.TargetPath) | icono: $($s.IconLocation)" }
  }
  $reg = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like 'Aurora*' }
  foreach ($r in $reg) { Write-Host "Desinstalar > $($r.DisplayName) | DisplayIcon: $($r.DisplayIcon)" }
  $un = Get-ChildItem $dir -Filter 'Uninstall*.exe' | Select-Object -First 1
  if ($un) { Save-Icon $un.FullName 32 'icono-desinstalador-32.png'; Start-Process $un.FullName -ArgumentList '/S', "_?=$dir" -Wait }
} else { Write-Host '::warning::No se instalo el ejecutable' }

# 3) asistente de instalacion: capturas de las primeras paginas, y se cierra sin instalar
$w = Start-Process -FilePath $Installer -PassThru
Start-Sleep -Seconds 8
Shot-Screen 'instalador-1.png'
[System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
Start-Sleep -Seconds 2
Shot-Screen 'instalador-2.png'
try { $w.Kill() } catch {}
Get-Process -Name 'Aurora*' -ErrorAction SilentlyContinue | Where-Object { $_.Id -eq $w.Id } | Stop-Process -Force -ErrorAction SilentlyContinue
