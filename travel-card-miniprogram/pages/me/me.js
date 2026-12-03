const store = require('../../utils/store.js');
const sound = require('../../utils/sound.js');
const data = require('../../data/index.js');
Page({
  data: { s: {}, contentDate: '', draft: true },
  onShow() {
    const p = data.getPack();
    this.setData({ s: store.getSettings(), contentDate: p.CONTENT_DATE, draft: p.REVIEW_STATUS === 'draft' });
  },
  toggle(e) {
    const k = e.currentTarget.dataset.k;
    const s = store.setSetting(k, !this.data.s[k]);
    this.setData({ s });
    sound.play('tap', { haptic: 'light' });
  },
  testSound() { sound.play('chime', { force: true }); },
  profile() { wx.navigateTo({ url: '/pages/profile/profile' }); },
  clear() {
    wx.showModal({
      title: '清除本机数据', content: '会删除收藏、集章、信息卡、过敏卡选择和设置。无法恢复。',
      confirmText: '清除', confirmColor: '#C62828',
      success: r => { if (r.confirm) { store.clearAll(); this.onShow(); wx.showToast({ title: '已清除', icon: 'none' }); } }
    });
  }
});
