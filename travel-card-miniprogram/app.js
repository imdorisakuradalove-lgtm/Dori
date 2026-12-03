App({
  globalData: { packId: 'japan' },
  onLaunch() {
    // 普通音效跟随静音键；只有“引起注意”时临时关闭（见 utils/sound.js）
    try { wx.setInnerAudioOption({ obeyMuteSwitch: true, mixWithOther: true }); } catch (e) {}
  }
});
