// 把手机递给对方：对方用手指点一个答案，用户看到中文。不需要语音、不需要网络。
const data = require('../../data/index.js');
const store = require('../../utils/store.js');
const sound = require('../../utils/sound.js');
Page({
  data: { r: null, picked: null },
  onLoad() { this.setData({ r: data.getPack().replies }); },
  pick(e) {
    const it = this.data.r.items.find(x => x.id === e.currentTarget.dataset.id);
    sound.play('success', { haptic: 'medium' });
    this.setData({ picked: it });
    if (store.addStamp('replies')) setTimeout(() => { sound.play('stamp', { haptic: 'heavy' }); wx.showToast({ title: '获得「答」章', icon: 'none' }); }, 700);
  },
  clear() { this.setData({ picked: null }); }
});
