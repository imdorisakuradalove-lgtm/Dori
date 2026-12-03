const data = require('../../data/index.js');
const store = require('../../utils/store.js');
const sound = require('../../utils/sound.js');
Page({
  data: { tf: null },
  onLoad() {
    this.setData({ tf: data.getPack().taxfree });
    if (store.addStamp('taxfree')) setTimeout(() => { sound.play('stamp', { haptic: 'heavy' }); wx.showToast({ title: '获得「税」章', icon: 'none' }); }, 400);
  },
  show(e) { sound.play('tap'); wx.navigateTo({ url: '/pages/show/show?id=' + e.currentTarget.dataset.id }); }
});
