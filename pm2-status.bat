@echo off
echo ========================================
echo   Priyadharshana Auto Care - PM2 Status
echo ========================================
node "C:\Users\ASUS\AppData\Roaming\npm\node_modules\pm2\bin\pm2" status
echo.
echo Useful PM2 commands:
echo   Check status  : pm2 status
echo   View logs     : pm2 logs
echo   Backend logs  : pm2 logs autocare-backend
echo   Frontend logs : pm2 logs autocare-frontend
echo   Restart all   : pm2 restart all
echo   Stop all      : pm2 stop all
echo   Monitor live  : pm2 monit
echo ========================================
pause
