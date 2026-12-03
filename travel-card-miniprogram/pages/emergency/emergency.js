// 紧急页：永远免费、离线可用、无需登录。拨号使用系统电话，不经过任何服务器。
const data = require('../../data/index.js');
const store = require('../../utils/store.js');
const sound = require('../../utils/sound.js');

Page({
  data: { phrases: [], hotlines: [], alarming: false, hasProfile: false, draft: true },
  onLoad() {
    const pack = data.getPack();
    this.setData({ phrases: pack.emergency, hotlines: pack.hotlines, draft: pack.REVIEW_STATUS === 'draft' });
  },
  onShow() {
    const p = store.getProfile();
    this.setData({ hasProfile: !!(p && (p.name || p.stay || p.contact || p.medical)) });
  },
  onHide() { this.stopAlarm(); },
  onUnload() { this.stopAlarm(); },
  call(e) {
    const tel = e.currentTarget.dataset.tel;
    wx.makePhoneCall({ phoneNumber: tel, fail: () => wx.showToast({ title: '请手动拨打 ' + tel, icon: 'none' }) });
  },
  show(e) { wx.navigateTo({ url: '/pages/show/show?id=' + e.currentTarget.dataset.id }); },
  toggleAlarm() {
    if (this.stop) { this.stopAlarm(); return; }
    try { this.stop = sound.loop('alert'); } catch (e) { this.stop = null; }
    try { wx.vibrateLong(); } catch (e) {}
    this.setData({ alarming: !!this.stop });
  },
  stopAlarm() {
    if (this.stop) { this.stop(); this.stop = null; }
    if (this.data.alarming) this.setData({ alarming: false });
  },
  profile() { wx.navigateTo({ url: '/pages/profile/profile?show=1' }); }
});
