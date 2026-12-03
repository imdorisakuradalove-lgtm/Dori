const data = require('../../data/index.js');
const store = require('../../utils/store.js');
const sound = require('../../utils/sound.js');

Page({
  data: { scene: null, favs: {} },
  onLoad(q) {
    const pack = data.getPack();
    const scene = pack.scenes.find(s => s.id === q.id) || pack.scenes[0];
    this.scene = scene;
    wx.setNavigationBarTitle({ title: scene.emoji + ' ' + scene.title });
    this.setData({ scene });
  },
  onShow() { this.refreshFavs(); },
  refreshFavs() {
    const f = {}; store.getFavs().forEach(id => { f[id] = true; });
    this.setData({ favs: f });
  },
  open(e) {
    sound.play('tap');
    wx.navigateTo({ url: '/pages/show/show?scene=' + this.scene.id + '&id=' + e.currentTarget.dataset.id });
  },
  fav(e) {
    const on = store.toggleFav(e.currentTarget.dataset.id);
    sound.play(on ? 'fav' : 'tap', { haptic: 'light' });
    this.refreshFavs();
  }
});
