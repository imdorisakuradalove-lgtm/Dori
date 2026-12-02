const config = require('../../config');
const { cloudReady } = require('../../utils/cloud');

Page({
  data: { cloudReady: false, maxMin: Math.round(config.RECORD_MAX_MS / 60000) },
  onShow() { this.setData({ cloudReady: cloudReady() }); },
  goAsr() { wx.navigateTo({ url: '/pages/asr/asr' }); },
  goFace() { wx.navigateTo({ url: '/pages/face/face' }); }
});
