const data = require('../../data/index.js');
const store = require('../../utils/store.js');
const sound = require('../../utils/sound.js');
Page({
  data: { list: [] },
  onShow() {
    const pack = data.getPack();
    this.setData({ list: store.getFavs().map(id => data.findPhrase(pack, id)).filter(Boolean) });
  },
  open(e) { sound.play('tap'); wx.navigateTo({ url: '/pages/show/show?id=' + e.currentTarget.dataset.id }); },
  unfav(e) { store.toggleFav(e.currentTarget.dataset.id); sound.play('tap', { haptic: 'light' }); this.onShow(); }
});
