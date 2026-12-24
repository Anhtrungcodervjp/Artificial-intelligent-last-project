@echo off
cd /d "%~dp0"
start "CampusDeliveryAI Backend" cmd /k "uvicorn server:app --host 127.0.0.1 --port 8000"
start "CampusDeliveryAI Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev -- --host 127.0.0.1 --port 5173"
