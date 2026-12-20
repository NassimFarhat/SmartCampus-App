@echo off
rem Tests du backend : unitaires (sans base) puis de bout en bout (base PostgreSQL dédiée « smartcampus_e2e », vidée
rem à chaque passage, faux service IA et faux WhatsApp) ; vérification des types du front. Journal : logs\tests.log
cd /d "%~dp0"
if not exist logs mkdir logs
echo Tests de SmartCampus-App > logs\tests.log
docker exec smartcampus-postgres-1 psql -U smartcampus -d smartcampus -tc "SELECT 1 FROM pg_database WHERE datname = 'smartcampus_e2e'" | findstr 1 >nul || docker exec smartcampus-postgres-1 psql -U smartcampus -d smartcampus -c "CREATE DATABASE smartcampus_e2e" >> logs\tests.log 2>&1
cd backend
echo. >> ..\logs\tests.log
echo == Tests unitaires >> ..\logs\tests.log
call npx jest >> ..\logs\tests.log 2>&1
echo. >> ..\logs\tests.log
echo == Tests de bout en bout >> ..\logs\tests.log
set E2E_DATABASE_URL=postgresql://smartcampus:smartcampus@127.0.0.1:5433/smartcampus_e2e
call npx jest --config test/jest-e2e.json --runInBand >> ..\logs\tests.log 2>&1
cd ..\frontend
echo. >> ..\logs\tests.log
echo == Types du front >> ..\logs\tests.log
call npx tsc --noEmit >> ..\logs\tests.log 2>&1 && echo Types du front : OK >> ..\logs\tests.log
cd ..
type logs\tests.log
if "%1"=="" pause
