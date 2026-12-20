@echo off
rem WhatsApp : on colle dans cette fenetre le jeton, l'identifiant du numero et la cle secrete copies sur
rem developers.facebook.com ; ils sont enregistres dans backend\.env, puis le backend et la passerelle WhatsApp
rem (conteneurs) sont relances avec la nouvelle configuration, et la connexion est verifiee.
cd /d "%~dp0"
node scripts\creer-env.js
node scripts\configurer-whatsapp.js
if errorlevel 1 goto fin
docker compose --env-file backend\.env --profile whatsapp up -d backend whatsapp
timeout /t 20 /nobreak >nul
node scripts\configurer-whatsapp.js --verifier
if exist logs\whatsapp-url.txt for /f "usebackq delims=" %%u in ("logs\whatsapp-url.txt") do echo Webhook WhatsApp : %%u/webhook  ^(a recopier dans Meta^)
:fin
echo.
pause
