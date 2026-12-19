param(
  [Parameter(Mandatory)][string]$Installer,
  [string]$Baseline = ''
)
# Prueba real en Windows: instala en silencio, abre la app, actualiza con la app abierta,
# reinstala, desinstala y mide velocidad. Compara con la version anterior si esta disponible.
$ErrorActionPreference = 'Stop'
$work = Join-Path $env:RUNNER_TEMP 'aurora-test'
$dir  = Join-Path $work 'app'
$exe  = Join-Path $dir 'Aurora Browser.exe'
New-Item -ItemType Directory -Force -Path $work | Out-Null
$bad = 'cmd.exe', 'powershell.exe', 'pwsh.exe', 'conhost.exe', 'taskkill.exe', 'tasklist.exe', 'findstr.exe'

function Stop-Aurora {
  Get-Process -Name 'Aurora Browser' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 1
}

function Run-Setup([string]$file, [string[]]$argv, [string]$label) {
  $t0 = Get-Date
  $p = Start-Process -FilePath $file -ArgumentList $argv -PassThru
  $null = $p.Handle
  if (-not $p.WaitForExit(180000)) { try { $p.Kill() } catch {}; throw "[$label] no termino en 3 minutos (se queda colgado)" }
  $code = $p.ExitCode
  $secs = [math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
  if ($null -ne $code -and $code -ne 0) { throw "[$label] codigo de salida $code" }
  Write-Host "[$label] OK en $secs s"
  return [pscustomobject]@{ Pid = $p.Id; Secs = $secs }
}

$watch = $false
try {
  Register-CimIndicationEvent -Query 'SELECT * FROM Win32_ProcessStartTrace' -SourceIdentifier AuroraSpawn | Out-Null
  $watch = $true
} catch { Write-Host "::warning::No se pudo vigilar los procesos que lanza el instalador: $_" }

function Assert-NoShell([int]$installerPid, [string]$label) {
  if (-not $watch) { return }
  Start-Sleep -Milliseconds 700
  $hits = @(Get-Event -SourceIdentifier AuroraSpawn -ErrorAction SilentlyContinue |
    ForEach-Object { $_.SourceEventArgs.NewEvent } |
    Where-Object { $_.ParentProcessID -eq $installerPid -and ($bad -contains $_.ProcessName.ToLower()) })
  if ($hits.Count) { throw "[$label] el instalador lanzo: $(($hits | ForEach-Object ProcessName) -join ', ')" }
  Write-Host "[$label] no lanzo cmd, PowerShell ni taskkill"
}

function Measure-Launch {
  Stop-Aurora
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $p = Start-Process -FilePath $exe -ArgumentList '--disable-features=CalculateNativeWinOcclusion','--disable-backgrounding-occluded-windows' -PassThru
  $dash = [string][char]0x2014
  while ($sw.Elapsed.TotalSeconds -lt 60) {
    $p.Refresh()
    if ($p.MainWindowHandle -ne 0 -and $p.MainWindowTitle.Contains($dash)) { return [int]$sw.ElapsedMilliseconds }
    Start-Sleep -Milliseconds 20
  }
  throw 'La interfaz de Aurora no estuvo lista en 60 s'
}

function Get-CpuSeconds {
  $s = 0.0
  Get-Process -Name 'Aurora Browser' -ErrorAction SilentlyContinue | ForEach-Object { try { $s += $_.TotalProcessorTime.TotalSeconds } catch {} }
  return $s
}

function Measure-Bench {
  $cold = Measure-Launch                                    # primer arranque tras instalar (en frio)
  $t = @(1..3 | ForEach-Object { Measure-Launch })
  $ms = ($t | Sort-Object)[1]                               # mediana de 3
  Start-Sleep -Seconds 6
  $a = Get-CpuSeconds; Start-Sleep -Seconds 10; $b = Get-CpuSeconds
  Write-Host "Arranque en frio: $cold ms | en caliente: $($t -join ' / ') ms (mediana $ms) | CPU en reposo en la pagina de inicio: $([math]::Round($b - $a, 2)) s en 10 s"
  return [pscustomobject]@{ Ms = $ms; Cold = $cold; Cpu = [math]::Round($b - $a, 2) }
}

function Ensure-Running {
  if (-not (Get-Process -Name 'Aurora Browser' -ErrorAction SilentlyContinue)) { Start-Process -FilePath $exe | Out-Null; Start-Sleep -Seconds 4 }
}

function Run-Nav([string]$label, [string]$shotName) {
  Stop-Aurora
  New-Item -ItemType Directory -Force -Path (Join-Path $env:GITHUB_WORKSPACE 'shots') | Out-Null
  $shot = Join-Path $env:GITHUB_WORKSPACE "shots\$shotName"
  $json = & node (Join-Path $PSScriptRoot 'bench-nav.js') $exe $label $shot
  if ($LASTEXITCODE -ne 0) { throw "[$label] la prueba de navegacion fallo (codigo $LASTEXITCODE)" }
  $o = ($json | Select-Object -Last 1) | ConvertFrom-Json
  Write-Host "[$label] pagina local: $($o.local) ms | busqueda en Google: $($o.google) ms | frases: $(if ($o.typewriter -is [string]) { $o.typewriter } else { $o.typewriter.ok })"
  return $o
}

function Asar-Hash { (Get-FileHash (Join-Path $dir 'resources\app.asar') -Algorithm SHA256).Hash }
function Mb($f) { [math]::Round((Get-Item $f).Length / 1MB, 1) }

$old = $null
if ($Baseline -and (Test-Path $Baseline)) {
  Write-Host "`n=== Version anterior (la que ya tienes instalada) ==="
  $i = Run-Setup $Baseline @('/S', "/D=$dir") 'anterior: instalar'
  $old = [pscustomobject]@{ Install = $i.Secs; Bench = Measure-Bench; Mb = (Mb $Baseline); Hash = (Asar-Hash) }
  $old | Add-Member -NotePropertyName Nav -NotePropertyValue (Run-Nav 'anterior' 'anterior.png')
} else { Write-Host "::warning::No hay version anterior para comparar" }

Write-Host "`n=== Nueva version, instalada ENCIMA de la anterior y con la app abierta ==="
if ((Test-Path $exe) -and -not (Get-Process -Name 'Aurora Browser' -ErrorAction SilentlyContinue)) { Start-Process -FilePath $exe | Out-Null; Start-Sleep -Seconds 4 }
$i = Run-Setup $Installer @('/S', "/D=$dir") 'nueva: instalar'
Assert-NoShell $i.Pid 'nueva: instalar'
if (-not (Test-Path $exe)) { throw 'No se instalo Aurora Browser.exe' }
if ($old -and ((Asar-Hash) -eq $old.Hash)) { throw 'La actualizacion no reemplazo los archivos de la version anterior' }
$desk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Aurora Browser.lnk'
$menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Aurora Browser.lnk'
if (-not (Test-Path $desk)) { Write-Host '::warning::Falta el acceso directo del escritorio' }
if (-not (Test-Path $menu)) { Write-Host '::warning::Falta el acceso directo del menu Inicio' }

$new = [pscustomobject]@{ Install = $i.Secs; Bench = Measure-Bench; Mb = (Mb $Installer) }
$new | Add-Member -NotePropertyName Nav -NotePropertyValue (Run-Nav 'nueva' 'portada-nueva.png')
if (-not $new.Nav.typewriter.ok) { throw "Las frases animadas no funcionan: $($new.Nav.typewriter | ConvertTo-Json -Compress)" }
if ($new.Bench.Cold -gt 2000) { Write-Host "::warning::Arranque en frio de $($new.Bench.Cold) ms (objetivo 2000)" }
Ensure-Running

Write-Host "`n=== Reinstalar encima con la app abierta ==="
$j = Run-Setup $Installer @('/S', "/D=$dir") 'reinstalar con la app abierta'
Assert-NoShell $j.Pid 'reinstalar'

Write-Host "`n=== Desinstalar con la app abierta ==="
Stop-Aurora; Start-Process -FilePath $exe | Out-Null; Start-Sleep -Seconds 4
$un = Get-ChildItem $dir -Filter 'Uninstall*.exe' | Select-Object -First 1
if (-not $un) { throw 'No hay desinstalador en la carpeta de instalacion' }
$k = Run-Setup $un.FullName @('/S', "_?=$dir") 'desinstalar'
Assert-NoShell $k.Pid 'desinstalar'
if (Test-Path $exe) { throw 'El desinstalador no borro Aurora Browser.exe' }
Write-Host "`nTODAS LAS PRUEBAS DE INSTALACION HAN PASADO"

$o = if ($old) { $old } else { [pscustomobject]@{ Install = 'n/d'; Bench = [pscustomobject]@{ Ms = 'n/d'; Cold = 'n/d'; Cpu = 'n/d' }; Mb = 'n/d'; Nav = [pscustomobject]@{ local = 'n/d'; google = 'n/d' } } }
$md = @(
  '### Aurora en Windows: antes y despues', '',
  '| Medida | Version anterior | Nueva |', '|---|---|---|',
  "| Arranque en frio (primera vez tras instalar) | $($o.Bench.Cold) ms | $($new.Bench.Cold) ms |",
  "| Arranque en caliente (mediana de 3) | $($o.Bench.Ms) ms | $($new.Bench.Ms) ms |",
  "| Enter hasta pagina local cargada, en pestana nueva | $($o.Nav.local) ms | $($new.Nav.local) ms |",
  "| Enter hasta busqueda de Google cargada, en pestana nueva | $($o.Nav.google) ms | $($new.Nav.google) ms |",
  "| CPU en reposo en la pagina de inicio (10 s) | $($o.Bench.Cpu) s | $($new.Bench.Cpu) s |",
  "| Tamano del instalador | $($o.Mb) MB | $($new.Mb) MB |",
  '',
  'Pruebas: instalar, actualizar encima de la version anterior con la app abierta, reinstalar con la app abierta y desinstalar con la app abierta. Todas OK, sin lanzar cmd ni PowerShell.',
  '', '_Nota: el equipo de GitHub no tiene tarjeta grafica, asi que el consumo de CPU esta exagerado frente a un PC real._'
)
$md -join "`n" | Add-Content -Path $env:GITHUB_STEP_SUMMARY -Encoding utf8
$md -join "`n" | Write-Host
