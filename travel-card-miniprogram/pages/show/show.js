const data = require('../../data/index.js');
const store = require('../../utils/store.js');
const sound = require('../../utils/sound.js');
const { buildList } = require('../../utils/showlist.js');

Page({
  data: { list: [], index: 0, fav: false, bigKana: true, total: 0 },
  onLoad(q) {
    const pack = data.getPack();
    this.pack = pack;
    const r = buildList(pack, q || {});
    this.sceneId = r.sceneId;
    this.setData({ list: r.list, index: r.index, total: r.list.length });
    this.mark(r.index);
  },
  onShow() {
    const s = store.getSettings();
    try { wx.setKeepScreenOn({ keepScreenOn: true }); } catch (e) {}
    if (s.brighten) {
      wx.getScreenBrightness({ success: res => { this.oldBright = res.value; wx.setScreenBrightness({ value: 1 }); } });
    }
  },
  onHide() { this.restore(); },
  onUnload() { this.restore(); },
  restore() {
    try { wx.setKeepScreenOn({ keepScreenOn: false }); } catch (e) {}
    if (typeof this.oldBright === 'number') { wx.setScreenBrightness({ value: this.oldBright }); this.oldBright = null; }
  },
  onSwipe(e) { this.setData({ index: e.detail.current }); this.mark(e.detail.current); },
  // 记录“最近出示”，并在该场景第一次出示时盖章
  mark(i) {
    const p = this.data.list[i];
    if (!p) return;
    this.setData({ fav: store.isFav(p.id) });
    if (p.id === 'opener') return;
    store.pushRecent(p.id);
    const scene = this.pack.scenes.find(s => s.id === p.sceneId);
    if (scene && store.addStamp(scene.id)) {
      setTimeout(() => {
        sound.play('stamp', { haptic: 'heavy' });
        wx.showToast({ title: '获得「' + scene.stamp + '」章', icon: 'none', duration: 1600 });
      }, 350);
    }
  },
  chime() { sound.play('chime', { ignoreMute: true, force: true, haptic: 'medium' }); },
  toggleFav() {
    const p = this.data.list[this.data.index];
    if (!p || p.id === 'opener') return;
    const on = store.toggleFav(p.id);
    sound.play(on ? 'fav' : 'tap', { haptic: 'light' });
    this.setData({ fav: on });
  },
  replies() { wx.navigateTo({ url: '/pages/replies/replies' }); },
  toggleKana() { this.setData({ bigKana: !this.data.bigKana }); }
});
