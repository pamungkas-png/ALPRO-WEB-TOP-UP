$ErrorActionPreference = 'Stop'

$scriptsDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptsDir
$php = 'C:\xampp\php\php.exe'
$mariaDb = 'C:\Program Files\MariaDB 13.0\bin\mariadb.exe'
$dbHost = '127.0.0.1'
$dbPort = '3305'
$dbName = 'levelup'
$dbAdmin = 'root'
$appUser = 'levelup_app'
$serverPort = 8000
$serverHost = '0.0.0.0'

if (-not (Test-Path $php)) {
  throw "PHP tidak ditemukan: $php"
}
if (-not (Test-Path $mariaDb)) {
  throw "MariaDB client tidak ditemukan: $mariaDb"
}
if (Get-NetTCPConnection -State Listen -LocalPort $serverPort -ErrorAction SilentlyContinue) {
  throw "Port $serverPort sedang digunakan. Hentikan server yang lama sebelum menjalankan ulang."
}

Get-Content (Join-Path $projectRoot 'database\stock-schema.sql') -Raw |
  & $mariaDb --protocol=TCP --host=$dbHost --port=$dbPort --user=$dbAdmin --connect-timeout=5
if ($LASTEXITCODE -ne 0) {
  throw 'Gagal menyiapkan database LevelUp. Pastikan MariaDB aktif dan akun admin dapat mengaksesnya.'
}

$random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 24
$random.GetBytes($bytes)
$password = [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
$random.Dispose()

$sql = @"
CREATE USER IF NOT EXISTS '$appUser'@'$dbHost' IDENTIFIED BY '$password';
ALTER USER '$appUser'@'$dbHost' IDENTIFIED BY '$password';
GRANT SELECT, INSERT, UPDATE, DELETE ON $dbName.stock_items TO '$appUser'@'$dbHost';
"@
$sql | & $mariaDb --protocol=TCP --host=$dbHost --port=$dbPort --user=$dbAdmin --connect-timeout=5
if ($LASTEXITCODE -ne 0) {
  throw 'Gagal menyiapkan akun database aplikasi.'
}

$env:MYSQL_HOST = $dbHost
$env:MYSQL_PORT = $dbPort
$env:MYSQL_DATABASE = $dbName
$env:MYSQL_USER = $appUser
$env:MYSQL_PASSWORD = $password
$env:ADMIN_USERNAME = 'admin'
$env:ADMIN_PASSWORD = 'admin123'

Push-Location $projectRoot
try {
  & $php -S "${serverHost}:${serverPort}"
} finally {
  Pop-Location
}
