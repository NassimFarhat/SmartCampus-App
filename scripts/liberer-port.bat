@echo off
rem Arrete le programme qui ecoute sur le port donne (front 3000, backend 3001, service IA 8001).
rem Par le port et non par le titre de fenetre : avec Windows Terminal, les fenetres n'ont pas de titre propre.
rem Les processus de Docker (qui publient les ports des conteneurs) ne sont jamais arretes :
rem les tuer fait tomber tout le moteur Docker.
if "%1"=="" exit /b 1
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort %1 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { $p = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue; if ($p -and $p.ProcessName -notmatch 'docker|wslrelay|vpnkit|wsl|vmmem|svchost|System|Idle') { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } }"
