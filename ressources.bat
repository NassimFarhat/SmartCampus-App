@echo off
rem Mesure ce que la plateforme consomme sur le PC : carte graphique, memoire, processeur. Resultat : logs\ressources.txt
cd /d "%~dp0"
if not exist logs mkdir logs
set OUT=logs\ressources.txt
echo == Date > %OUT%
date /t >> %OUT%
time /t >> %OUT%
echo == Carte graphique >> %OUT%
nvidia-smi --query-gpu=name,memory.total,memory.used,utilization.gpu,temperature.gpu,power.draw --format=csv >> %OUT% 2>&1
nvidia-smi --query-compute-apps=pid,process_name,used_memory --format=csv >> %OUT% 2>&1
echo == Modeles charges par Ollama >> %OUT%
curl -s http://127.0.0.1:11434/api/ps >> %OUT% 2>&1
echo. >> %OUT%
echo == Memoire vive >> %OUT%
powershell -NoProfile -Command "$o=Get-CimInstance Win32_OperatingSystem; 'total {0:N1} Go, libre {1:N1} Go' -f ($o.TotalVisibleMemorySize/1MB), ($o.FreePhysicalMemory/1MB)" >> %OUT% 2>&1
echo == Processus de la plateforme, memoire en Mo et processeur en s >> %OUT%
powershell -NoProfile -Command "Get-Process python,node,ollama,'ollama app',qdrant,'com.docker.backend','Docker Desktop',vmmemWSL,vmmem -ErrorAction SilentlyContinue | Sort-Object WorkingSet64 -Descending | Format-Table Id,ProcessName,@{n='Mo';e={[int]($_.WorkingSet64/1MB)}},@{n='CPU_s';e={[int]$_.CPU}} -AutoSize | Out-String -Width 200" >> %OUT% 2>&1
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"name='python.exe'\" | ForEach-Object { '{0} {1}' -f $_.ProcessId, $_.CommandLine }" >> %OUT% 2>&1
