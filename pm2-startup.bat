@echo off
REM Add PM2 AutoCare to Windows startup via registry
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" ^
    /v "PM2AutoCare" ^
    /t REG_SZ ^
    /d "\"C:\Program Files\nodejs\node.exe\" \"C:\Users\ASUS\AppData\Roaming\npm\node_modules\pm2\bin\pm2\" resurrect" ^
    /f
echo.
echo PM2AutoCare startup entry registered successfully!
echo On next login, PM2 will automatically restore all saved processes.
