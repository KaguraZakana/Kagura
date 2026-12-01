// 发布前必须替换为已部署的 HTTPS 游戏网址，并在小程序后台配置 web-view 业务域名。
const GAME_URL = 'https://YOUR-DEPLOYED-GAME-DOMAIN';

Page({
  data: { gameUrl: '' },
  onLoad(options) {
    if (GAME_URL.includes('YOUR-DEPLOYED-GAME-DOMAIN')) {
      wx.showModal({
        title: '游戏服务器尚未配置',
        content: '请先部署手机网页服务器，并在 pages/index/index.js 中填写 HTTPS 地址。',
        showCancel: false,
      });
      return;
    }
    const room = options.room ? `?room=${encodeURIComponent(options.room)}` : '';
    this.setData({ gameUrl: `${GAME_URL.replace(/\/$/, '')}/${room}` });
  },
  onMessage(event) {
    // Reserved for future mini-program native integrations.
    console.log('Countdown Exchange web-view message', event.detail);
  },
});
