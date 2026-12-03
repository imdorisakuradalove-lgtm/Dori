const data = require('../../data/index.js');
const store = require('../../utils/store.js');
const sound = require('../../utils/sound.js');
const { search } = require('../../utils/search.js');

Page({
  data: { pack: null, q: '', hits: [], recent: [], stampCount: 0, sceneTotal: 0 },
  onLoad() {
    const pack = data.getPack();
    this.pack = pack;
    this.all = data.allPhrases(pack);
    this.setData({
      pack: { name: pack.name, flag: pack.flag, opener: pack.opener, draft: pack.REVIEW_STATUS === 'draft',
        scenes: pack.scenes.map(s => ({ id: s.id, title: s.title, emoji: s.emoji, color: s.color, n: s.phrases.length })) },
      sceneTotal: pack.scenes.length
    });
  },
  onShow() {
    const recent = store.getRecent().map(id => data.findPhrase(this.pack, id)).filter(Boolean).slice(0, 5);
    const st = store.getStamps();
    this.setData({ recent, stampCount: Object.keys(st).length });
  },
  onSearch(e) {
    const q = e.detail.value;
    this.setData({ q, hits: search(this.all, q, 20) });
  },
  clearSearch() { this.setData({ q: '', hits: [] }); },
  openScene(e) { sound.play('tap'); wx.navigateTo({ url: '/pages/scene/scene?id=' + e.currentTarget.dataset.id }); },
  openPhrase(e) { sound.play('tap'); wx.navigateTo({ url: '/pages/show/show?id=' + e.currentTarget.dataset.id }); },
  openOpener() { sound.play('tap'); wx.navigateTo({ url: '/pages/show/show?id=opener' }); },
  go(e) { sound.play('tap'); wx.navigateTo({ url: e.currentTarget.dataset.url }); }
});
