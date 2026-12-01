@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 未检测到 Node.js。请先安装 Node.js 20 或更高版本。
  echo https://nodejs.org/
  pause
  exit /b 1
)
echo.
echo ================================================
echo   倒计时交易所 COUNTDOWN EXCHANGE
echo   手机网页多人联机开发版
echo ================================================
echo.
echo 电脑访问：http://localhost:3000
echo 手机联机：手机与电脑连接同一 Wi-Fi，访问电脑局域网 IP 的 3000 端口。
echo 微信小程序：需要先部署 HTTPS 地址并配置业务域名，详见 README.md。
echo.
node server/index.js
pause
