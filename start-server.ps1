<#
start-server.ps1
PowerShell helper to run the Chat-Bot project on a Windows server (native)
- Optionally starts Redis via Docker
- Installs deps, installs PM2, starts backend as a persistent process
- Builds and serves the frontend using `serve` and PM2

Run as: Open PowerShell as Administrator (recommended) and run from the repository root:
  cd C:\Users\sonus\OneDrive\Desktop\Chat-Bot\backend
  .\start-server.ps1
#>

param(
  [switch] $StartDockerRedis = $false,
  [string] $GeminiApiKey = '',
  [string] $RedisUrl = 'redis://localhost:6379',
  [int] $BackendPort = 5000,
  [int] $FrontendPort = 3000
)

function Write-Log { param($m) Write-Host "[start-server] $m" }

# 1) Optionally start Redis via Docker
if ($StartDockerRedis) {
  Write-Log "Attempting to start Redis in Docker (chat-bot-redis)..."
  $exists = docker ps -a --filter "name=chat-bot-redis" --format "{{.Names}}" 2>$null
  if (-not $?) { Write-Log "Docker not available or failed to run. Skipping Docker Redis." } else {
    if (-not $exists) {
      docker run -d --name chat-bot-redis -p 6379:6379 redis:7-alpine
      Write-Log "Started Redis container 'chat-bot-redis'."
    } else {
      $running = docker ps --filter "name=chat-bot-redis" --format "{{.Names}}"
      if (-not $running) { docker start chat-bot-redis; Write-Log "Started existing Redis container." } else { Write-Log "Redis container already running." }
    }
  }
}

# 2) Ensure Node deps installed for backend and frontend
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Resolve-Path "$root"
$frontendDir = Resolve-Path (Join-Path $root '..\frontend')

Write-Log "Installing backend dependencies (this may take a minute)"
Push-Location $backendDir
if (-not (Test-Path node_modules)) { npm install } else { Write-Log "backend node_modules already present" }
Pop-Location

Write-Log "Installing frontend dependencies"
Push-Location $frontendDir
if (-not (Test-Path node_modules)) { npm install } else { Write-Log "frontend node_modules already present" }
Pop-Location

# 3) Ensure pm2 and serve are installed globally
Write-Log "Installing PM2 and serve globally (if missing)"
try { npm list -g pm2 2>$null | Out-Null } catch { }
if (-not (Get-Command pm2 -ErrorAction SilentlyContinue)) { npm i -g pm2 }
if (-not (Get-Command serve -ErrorAction SilentlyContinue)) { npm i -g serve }

# 4) Set env vars and start backend with pm2
Write-Log "Configuring environment and starting backend via pm2"
# Note: pm2 will persist processes across reboots if PM2 is configured as a service. On Windows, consider pm2-windows-service.

# Prepare environment file for backend (backend/.env)
$envFile = Join-Path $backendDir '.env'
@"
GEMINI_API_KEY=$GeminiApiKey
REDIS_URL=$RedisUrl
PORT=$BackendPort
"@ | Out-File -FilePath $envFile -Encoding utf8
Write-Log "Wrote env file to $envFile"

Push-Location $backendDir
# Start with pm2 (use interpreter node)
# If an app named 'chat-backend' exists, reload it, otherwise start
if (pm2 list | Select-String 'chat-backend') {
  Write-Log "Reloading existing pm2 process 'chat-backend'"
  pm2 reload chat-backend || pm2 restart chat-backend
} else {
  Write-Log "Starting new pm2 process 'chat-backend'"
  pm2 start src/server.js --name chat-backend --interpreter node -- --trace-uncaught
}
pm run | Out-Null
pm2 save
Pop-Location

# 5) Build frontend and serve with `serve` under pm2
Write-Log "Building frontend and serving via pm2 (production static serve)"
Push-Location $frontendDir
npm run build
# serve -s build -l $FrontendPort
# Create a simple pm2 entry to serve static build
# Use npx serve if serve is not in PATH
$serveCmd = "npx serve -s build -l $FrontendPort"
if (pm2 list | Select-String 'chat-frontend') {
  Write-Log "Reloading/restarting 'chat-frontend' pm2 process"
  pm2 restart chat-frontend | Out-Null
} else {
  pm2 start --name chat-frontend --interpreter bash -- $serveCmd | Out-Null
}
pm2status = pm2 save
Pop-Location

Write-Log "Startup complete. Backend: http://localhost:$BackendPort  Frontend: http://localhost:$FrontendPort"
Write-Log "View pm2 status: pm2 list"
Write-Log "View logs: pm2 logs chat-backend --lines 200"

# End of script
