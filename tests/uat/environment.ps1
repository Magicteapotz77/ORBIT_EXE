param(
    [ValidateSet('Start', 'Stop', 'Status', 'Database')]
    [string]$Action = 'Start',
    [ValidateRange(1024, 65535)]
    [int]$AppPort = 43182,
    [ValidateRange(1024, 65535)]
    [int]$DbPort = 33418,
    [string]$MySqlBin = 'C:/Program Files/MySQL/MySQL Server 8.0/bin',
    [switch]$AppOnly
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$runtime = Join-Path $repo 'test-results/orbit-uat-runtime'
$dataDir = Join-Path $runtime 'mysql-data'
$appRecord = Join-Path $runtime 'app.json'
$mysql = Join-Path $MySqlBin 'mysql.exe'
$mysqlAdmin = Join-Path $MySqlBin 'mysqladmin.exe'
$mysqld = Join-Path $MySqlBin 'mysqld.exe'
$serverScript = Join-Path $PSScriptRoot 'server.js'
$schema = 'orbit_manual_uat_test'
$base = "http://127.0.0.1:$AppPort"
$mysqlOptions = @('--no-defaults', '--connect-timeout=2', '-h', '127.0.0.1', '-P', $DbPort, '-u', 'root')

function Get-Listener([int]$ListenPort) {
    $pattern = "^\s*TCP\s+\S+:$ListenPort\s+\S+\s+LISTENING\s+(\d+)\s*$"
    $lines = netstat.exe -ano -p tcp
    foreach ($line in $lines) {
        if ($line -match $pattern) { return [int]$Matches[1] }
    }
    return $null
}

function Assert-UatDatabase {
    $reported = & $mysql @mysqlOptions -N -B -r -e 'SELECT @@datadir' 2>$null
    if ($LASTEXITCODE -ne 0 -or !$reported -or
        [IO.Path]::GetFullPath($reported).TrimEnd('\') -ne [IO.Path]::GetFullPath($dataDir).TrimEnd('\')) {
        throw "Port $DbPort is serving a different database or cannot be verified."
    }
}

function Get-UatApp {
    if (!(Test-Path -LiteralPath $appRecord)) { return $null }
    $record = Get-Content -LiteralPath $appRecord -Raw | ConvertFrom-Json
    $process = Get-Process -Id $record.pid -ErrorAction SilentlyContinue
    if ($process -and $process.ProcessName -eq 'node' -and $record.startedUtc -and
        $process.StartTime.ToUniversalTime().ToString('o') -eq $record.startedUtc -and
        (Get-Listener $record.port) -eq $record.pid) { return $record }
    return $null
}

if ($Action -eq 'Status') {
    $app = Get-UatApp
    if ($app) {
        $config = Invoke-RestMethod "http://127.0.0.1:$($app.port)/api/auth/config"
        Write-Output "UAT frontend/API http://127.0.0.1:$($app.port) PID $($app.pid)"
        Write-Output $config.businessTypes
    } else {
        Write-Output "UAT app is stopped. Port $AppPort listener: $(Get-Listener $AppPort)"
    }
    if (Get-Listener $DbPort) {
        Assert-UatDatabase
        & $mysql @mysqlOptions $schema -e 'SELECT VERSION() AS mysql_version, DATABASE() AS uat_schema; SELECT COUNT(*) AS migrations FROM _prisma_migrations WHERE finished_at IS NOT NULL;'
    } else {
        Write-Output "UAT MySQL is stopped on $DbPort."
    }
    return
}

if ($Action -eq 'Stop') {
    $app = Get-UatApp
    if ($app) {
        Stop-Process -Id $app.pid
        Wait-Process -Id $app.pid -Timeout 5 -ErrorAction SilentlyContinue
        Write-Output "Stopped UAT app PID $($app.pid)."
    }
    if (!$AppOnly -and (Get-Listener $DbPort)) {
        Assert-UatDatabase
        & $mysqlAdmin @mysqlOptions shutdown
        if ($LASTEXITCODE -ne 0) { throw 'UAT MySQL shutdown failed.' }
        Write-Output 'Stopped UAT MySQL. The UAT schema and fixtures are retained.'
    }
    return
}

if ($AppPort -eq $DbPort) { throw 'The app and MySQL need distinct ports.' }
if ($Action -eq 'Start') {
    $existingApp = Get-UatApp
    if ($existingApp -and $existingApp.port -ne $AppPort) {
        throw "UAT is already running on port $($existingApp.port). Stop it before changing the port."
    }
    if ((Get-Listener $AppPort) -and !$existingApp) {
        throw "Port $AppPort is in use. Choose another -AppPort or stop the other app yourself."
    }
}

New-Item -ItemType Directory -Force -Path $runtime | Out-Null
if (!(Get-Listener $DbPort)) {
    if (!(Test-Path -LiteralPath (Join-Path $dataDir 'mysql'))) {
        & $mysqld --no-defaults --initialize-insecure "--datadir=$dataDir"
        if ($LASTEXITCODE -ne 0) { throw 'Could not initialize the dedicated UAT database.' }
    }
    $mysqlLog = Join-Path $runtime 'mysql.err'
    Start-Process -FilePath $mysqld -WindowStyle Hidden -ArgumentList @(
        '--no-defaults', "--datadir=`"$dataDir`"", "--port=$DbPort",
        '--bind-address=127.0.0.1', '--mysqlx=OFF', "--log-error=`"$mysqlLog`""
    )
    foreach ($attempt in 1..30) {
        if (Get-Listener $DbPort) { break }
        Start-Sleep -Milliseconds 350
    }
}
Assert-UatDatabase
& $mysql @mysqlOptions -e "CREATE DATABASE IF NOT EXISTS $schema CHARACTER SET utf8mb4"
if ($LASTEXITCODE -ne 0) { throw 'Could not create the UAT schema.' }
if ($Action -eq 'Database') {
    Write-Output "UAT MySQL ready at 127.0.0.1:$DbPort/$schema"
    return
}

$oldDb = $env:DATABASE_URL
$oldUatDb = $env:ORBIT_UAT_DB_PORT
$oldUatApp = $env:ORBIT_UAT_APP_PORT
Push-Location $repo
try {
    $env:DATABASE_URL = "mysql://root@127.0.0.1:$DbPort/$schema"
    $env:ORBIT_UAT_DB_PORT = "$DbPort"
    $env:ORBIT_UAT_APP_PORT = "$AppPort"
    npm.cmd run db:deploy
    if ($LASTEXITCODE -ne 0) { throw 'UAT migration failed.' }
    if (!$existingApp) {
        npm.cmd run build:frontend
        if ($LASTEXITCODE -ne 0) { throw 'UAT frontend build failed.' }
        $process = Start-Process -FilePath (Get-Command node.exe).Source -WindowStyle Hidden -PassThru -ArgumentList "`"$serverScript`"" -WorkingDirectory $repo -RedirectStandardOutput (Join-Path $runtime 'app.out') -RedirectStandardError (Join-Path $runtime 'app.err')
        @{ pid = $process.Id; port = $AppPort; dbPort = $DbPort; startedUtc = $process.StartTime.ToUniversalTime().ToString('o') } |
            ConvertTo-Json | Set-Content -Encoding utf8 -Path $appRecord
    }
    foreach ($attempt in 1..20) {
        try {
            $config = Invoke-RestMethod "$base/api/auth/config" -TimeoutSec 2
            if ($config.businessTypes.code -contains 'UAT_RETAIL') { break }
        } catch {
            Start-Sleep -Milliseconds 350
        }
    }
    if ($config.businessTypes.code -notcontains 'UAT_RETAIL') { throw "UAT did not answer at $base. See $runtime/app.err." }
    Write-Output "UAT frontend/API $base and MySQL 127.0.0.1:$DbPort/$schema"
} finally {
    Pop-Location
    $env:DATABASE_URL = $oldDb
    $env:ORBIT_UAT_DB_PORT = $oldUatDb
    $env:ORBIT_UAT_APP_PORT = $oldUatApp
}
