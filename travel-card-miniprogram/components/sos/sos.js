// 全局紧急入口：任何页面一键进入紧急页（离线可用，不收费）
Component({
  methods: {
    go() {
      try { wx.vibrateShort({ type: 'heavy' }); } catch (e) {}
      wx.navigateTo({ url: '/pages/emergency/emergency' });
    }
  }
});
