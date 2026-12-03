const A = require('../../data/allergy.js');
const store = require('../../utils/store.js');
const sound = require('../../utils/sound.js');

Page({
  data: { must: [], more: [], diets: [], sel: {}, dsel: {}, small: true, ana: false, card: [], full: false },
  onLoad() {
    const saved = store.getAllergy();
    const sel = {}; saved.allergens.forEach(id => { sel[id] = true; });
    const dsel = {}; saved.diets.forEach(id => { dsel[id] = true; });
    this.setData({
      must: A.allergens.filter(a => a.mandatory), more: A.allergens.filter(a => !a.mandatory),
      diets: A.diets, sel, dsel, small: saved.small, ana: saved.ana
    });
    this.rebuild();
  },
  pick(e) {
    const id = e.currentTarget.dataset.id; const sel = Object.assign({}, this.data.sel);
    sel[id] = !sel[id]; sound.play('tap');
    this.setData({ sel }); this.rebuild();
  },
  pickDiet(e) {
    const id = e.currentTarget.dataset.id; const dsel = Object.assign({}, this.data.dsel);
    dsel[id] = !dsel[id]; sound.play('tap');
    this.setData({ dsel }); this.rebuild();
  },
  toggle(e) {
    const k = e.currentTarget.dataset.k; const o = {}; o[k] = !this.data[k];
    sound.play('tap'); this.setData(o); this.rebuild();
  },
  rebuild() {
    const s = {
      allergens: Object.keys(this.data.sel).filter(k => this.data.sel[k]),
      diets: Object.keys(this.data.dsel).filter(k => this.data.dsel[k]),
      small: this.data.small, ana: this.data.ana
    };
    store.setAllergy(s);
    this.setData({ card: A.buildCard(s) });
  },
  showFull() {
    if (!this.data.card.length) { wx.showToast({ title: '先选至少一项', icon: 'none' }); return; }
    try { wx.setKeepScreenOn({ keepScreenOn: true }); } catch (e) {}
    this.setData({ full: true });
    if (store.addStamp('allergy')) { sound.play('stamp', { haptic: 'heavy' }); wx.showToast({ title: '获得「安」章', icon: 'none' }); }
    else sound.play('chime', { ignoreMute: true, force: true });
  },
  closeFull() { try { wx.setKeepScreenOn({ keepScreenOn: false }); } catch (e) {} this.setData({ full: false }); },
  // 全屏时直接返回/切后台，也要关掉屏幕常亮（原来会一直亮着耗电）
  onHide() { try { wx.setKeepScreenOn({ keepScreenOn: false }); } catch (e) {} },
  onUnload() { try { wx.setKeepScreenOn({ keepScreenOn: false }); } catch (e) {} }
});
