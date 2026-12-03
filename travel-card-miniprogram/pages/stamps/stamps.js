const data = require('../../data/index.js');
const store = require('../../utils/store.js');
const sound = require('../../utils/sound.js');
const { board } = require('../../utils/stamps.js');
Page({
  data: { b: null },
  onShow() {
    const b = board(data.getPack(), store.getStamps());
    this.setData({ b });
    if (b.done && !this.cheered) { this.cheered = true; sound.play('success'); }
  },
  tapStamp(e) {
    const it = this.data.b.items[e.currentTarget.dataset.i];
    if (it.got) { sound.play('stamp', { haptic: 'medium' }); wx.showToast({ title: it.name + ' · ' + it.date, icon: 'none' }); }
    else { sound.play('tap'); wx.showToast({ title: '怎么得：' + it.how, icon: 'none' }); }
  }
});
