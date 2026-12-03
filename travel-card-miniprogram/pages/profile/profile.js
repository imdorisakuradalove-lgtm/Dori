// 急救或报警时对方最先问的信息。只存本机，不上传。
const store = require('../../utils/store.js');
const sound = require('../../utils/sound.js');

const FIELDS = [
  { k: 'name', zh: '姓名（护照拼音）', ja: '名前', kana: 'なまえ', ph: 'ZHANG SAN' },
  { k: 'nation', zh: '国籍', ja: '国籍', kana: 'こくせき', ph: '中国（ちゅうごく）' },
  { k: 'stay', zh: '住宿地（酒店名 + 日文地址，可粘贴）', ja: '滞在先', kana: 'たいざいさき', ph: '◯◯ホテル 東京都…' },
  { k: 'contact', zh: '紧急联系人和电话', ja: '緊急連絡先', kana: 'きんきゅうれんらくさき', ph: '+86 …' },
  { k: 'blood', zh: '血型', ja: '血液型', kana: 'けつえきがた', ph: 'A / B / O / AB' },
  { k: 'medical', zh: '慢性病 / 过敏', ja: '持病・アレルギー', kana: 'じびょう・アレルギー', ph: '例：ペニシリンアレルギー' },
  { k: 'meds', zh: '正在服用的药', ja: '服用中の薬', kana: 'ふくようちゅうのくすり', ph: '药名（最好拍药盒）' },
  { k: 'insurance', zh: '旅行保险公司和保单号', ja: '旅行保険', kana: 'りょこうほけん', ph: '' }
];

Page({
  data: { fields: FIELDS, p: {}, mode: 'edit', filled: [] },
  onLoad(q) {
    const p = store.getProfile() || {};
    const filled = FIELDS.filter(f => p[f.k]);
    this.setData({ p, filled, mode: (q && q.show === '1' && filled.length) ? 'show' : 'edit' });
  },
  onInput(e) {
    const p = Object.assign({}, this.data.p); p[e.currentTarget.dataset.k] = e.detail.value;
    this.setData({ p });
  },
  save() {
    store.setProfile(this.data.p);
    const filled = FIELDS.filter(f => this.data.p[f.k]);
    sound.play('success', { haptic: 'light' });
    this.setData({ filled, mode: filled.length ? 'show' : 'edit' });
  },
  edit() { this.setData({ mode: 'edit' }); },
  onShow() { if (this.data.mode === 'show') { try { wx.setKeepScreenOn({ keepScreenOn: true }); } catch (e) {} } },
  onHide() { try { wx.setKeepScreenOn({ keepScreenOn: false }); } catch (e) {} },
  onUnload() { try { wx.setKeepScreenOn({ keepScreenOn: false }); } catch (e) {} }
});
