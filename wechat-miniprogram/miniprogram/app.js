const config = require('./config');

App({
  globalData: { cloudReady: false },
  onLaunch() {
    if (config.CLOUD_ENV && wx.cloud) {
      wx.cloud.init({ env: config.CLOUD_ENV, traceUser: false });
      this.globalData.cloudReady = true;
    }
  }
});
