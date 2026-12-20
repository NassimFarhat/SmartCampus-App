@echo off
rem Arrête les conteneurs SmartCampus (les données restent dans les volumes Docker) et libère la carte graphique
rem (modèles d'Ollama déchargés). Relancer : demarrer.bat
cd /d "%~dp0"
docker compose --env-file backend\.env --profile whatsapp stop
if exist logs\whatsapp-url.txt type nul > logs\whatsapp-url.txt
for %%m in (smartcampus-darja qwen3-embedding:0.6b) do ollama stop %%m >nul 2>&1
echo SmartCampus arrete.
if "%1"=="" pause
