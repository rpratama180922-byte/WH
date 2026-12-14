param(
  [ValidateSet('3.8', '3.9', '3.10', '3.11', '3.12')]
  [string] $PythonVersion = '3.12'
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$appDataPath = $env:APPDATA
if (-not $appDataPath) {
  throw 'APPDATA is not set; cannot create the desktop app Python runtime.'
}
$userDataPath = Join-Path $appDataPath 'WealthRio'
$venvPath = Join-Path $userDataPath '.venv-qlib'
$venvPython = Join-Path $venvPath 'Scripts\python.exe'
$requirements = Join-Path $repoRoot 'python\requirements-qlib.txt'

if (-not (Get-Command py -ErrorAction SilentlyContinue)) {
  throw 'Python install manager `py` was not found. Install Python 3.8-3.12, then rerun this script.'
}

$pythonVersionArgs = @("-$PythonVersion", '--version')
& py @pythonVersionArgs *> $null
if ($LASTEXITCODE -ne 0) {
  & py install $PythonVersion
  if ($LASTEXITCODE -ne 0) {
    throw "Could not install supported Python $PythonVersion."
  }
}

$venvArgs = @("-$PythonVersion", '-m', 'venv', $venvPath)
& py @venvArgs
if ($LASTEXITCODE -ne 0) {
  throw "Could not create the Qlib virtual environment with Python $PythonVersion."
}

& $venvPython -m pip install --upgrade pip
if ($LASTEXITCODE -ne 0) {
  throw 'Could not upgrade pip in .venv-qlib.'
}

& $venvPython -m pip install -r $requirements
if ($LASTEXITCODE -ne 0) {
  throw 'Qlib dependencies failed to install; see pip output above.'
}

$dotenvPythonPath = $venvPython.Replace('\', '/')
$envFile = Join-Path $userDataPath '.env'
New-Item -ItemType Directory -Force -Path $userDataPath | Out-Null
$envLines = if (Test-Path $envFile) { [System.IO.File]::ReadAllLines($envFile) } else { @() }
$pythonBinLine = "PYTHON_BIN=$dotenvPythonPath"
$pythonBinConfigured = $false
for ($index = 0; $index -lt $envLines.Count; $index++) {
  if ($envLines[$index] -match '^\s*PYTHON_BIN\s*=') {
    $envLines[$index] = $pythonBinLine
    $pythonBinConfigured = $true
  }
}
if (-not $pythonBinConfigured) {
  $envLines += $pythonBinLine
}
$envContent = $envLines -join "`r`n"
$utf8WithoutBom = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($envFile, $envContent, $utf8WithoutBom)

Write-Output "Qlib runtime installed and PYTHON_BIN configured in ${envFile}:"
Write-Output $pythonBinLine
Write-Output 'QLIB_REPO_DIR=<absolute path to a Microsoft Qlib checkout containing scripts/dump_bin.py>'
Write-Output 'Alternatively set QLIB_DUMP_BIN_SCRIPT=<absolute path to scripts/dump_bin.py>.'
