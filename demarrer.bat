@echo off
rem SmartCampus : lance tout dans Docker (PostgreSQL, Qdrant, service IA, backend, front, et WhatsApp s'il est configuré).
rem Le modèle de langue tourne dans Ollama sur ce PC (carte graphique). Premier lancement : construction des images
rem (10 à 20 min) ; ensuite moins d'une minute. L'interface (http://localhost:3000) s'ouvre ensuite toute seule ; journal : logs\demarrer.log
setlocal
cd /d "%~dp0"
if not exist logs mkdir logs
set LOG=logs\demarrer.log
if not exist backend\.env where node >nul 2>&1 && node scripts\creer-env.js
if not exist backend\.env (
  echo backend\.env absent : copier backend\.env.example en backend\.env et le remplir.
  if "%1"=="" pause
  exit /b 1
)

echo [1/4] Docker Desktop...
docker info >nul 2>&1 || (
  start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe"
  for /l %%i in (1,1,60) do (
    timeout /t 3 /nobreak >nul
    docker info >nul 2>&1 && goto docker_ok
  )
  echo Docker Desktop ne demarre pas.
  if "%1"=="" pause
  exit /b 1
)
:docker_ok

echo [2/4] Ollama (modele de langue, carte graphique)...
curl -s -o nul -m 3 http://127.0.0.1:11434/api/tags || (
  powershell -NoProfile -Command "Start-Process -WindowStyle Hidden -FilePath (Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe') -ArgumentList 'serve'"
  timeout /t 5 /nobreak >nul
)

echo [3/4] Conteneurs (construits au premier lancement)...
for %%p in (3000 3001 8001 3005) do call scripts\liberer-port.bat %%p >nul 2>&1
rem une image construite a la fois : charge plus douce pour le PC
set COMPOSE_PARALLEL_LIMIT=1
set COMPOSE_BAKE=false
set PROFILES=
findstr /r /c:"^WHATSAPP_TOKEN=." backend\.env >nul 2>&1 && set PROFILES=--profile whatsapp
docker compose --env-file backend\.env %PROFILES% up -d --build > %LOG% 2>&1
if errorlevel 1 (
  type %LOG%
  echo Echec du lancement : voir logs\demarrer.log
  if "%1"=="" pause
  exit /b 1
)

echo [4/4] Attente des services (4 minutes au plus)...
for /l %%i in (1,1,80) do (
  curl -s -f -o nul -m 3 http://127.0.0.1:8001/health && curl -s -f -o nul -m 3 http://127.0.0.1:3000/login && goto pret
  timeout /t 3 /nobreak >nul
)
echo Certains services ne repondent pas encore : voir "docker compose ps" et logs\etat.json
goto fin
:pret
curl -s -m 5 http://127.0.0.1:3001/api/health > logs\etat.json
echo Tout est lance : http://localhost:3000   (API : http://localhost:3001/api/docs ; service IA : http://localhost:8001/docs)
if defined PROFILES if exist logs\whatsapp-url.txt for /f "usebackq delims=" %%u in ("logs\whatsapp-url.txt") do echo Webhook WhatsApp : %%u/webhook  ^(a recopier dans Meta^)
rem lancement a la main (double-clic) : l'interface s'ouvre dans le navigateur, la fenetre se ferme seule
if "%1"=="" (
  start "" http://localhost:3000
  timeout /t 10
  exit /b 0
)
:fin
if "%1"=="" pause
