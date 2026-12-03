// 原创音效（tools/make_sfx.py 用正弦波合成，无第三方版权）。
// 普通提示音跟随手机静音键；“引起注意”提示音在静音时也会响（用于需要对方注意的时刻）。
const store = require('./store.js');

const FILES = {
  tap: '/assets/sfx/tap.wav',
  stamp: '/assets/sfx/stamp.wav',
  chime: '/assets/sfx/chime.wav',
  alert: '/assets/sfx/alert.wav',
  success: '/assets/sfx/success.wav',
  fav: '/assets/sfx/fav.wav'
};

const pool = {};
function ctx(name) {
  /* global wx */
  if (!pool[name]) {
    const c = wx.createInnerAudioContext();
    c.src = FILES[name];
    pool[name] = c;
  }
  return pool[name];
}

function setObeyMute(v) {
  try { wx.setInnerAudioOption({ obeyMuteSwitch: v, mixWithOther: true }); } catch (e) {}
}

function play(name, opts) {
  opts = opts || {};
  const s = store.getSettings();
  if (!s.sound && !opts.force) return false;
  if (!FILES[name]) return false;
  try {
    if (opts.ignoreMute) setObeyMute(false);
    const c = ctx(name);
    c.stop();
    c.seek(0);
    c.play();
    if (opts.ignoreMute) setTimeout(() => setObeyMute(true), 3000);
  } catch (e) { return false; }
  if (s.haptic && opts.haptic) {
    try { wx.vibrateShort({ type: opts.haptic }); } catch (e) {}
  }
  return true;
}

// 连续提示音（紧急“吸引注意”），返回停止函数
function loop(name) {
  setObeyMute(false);
  const c = wx.createInnerAudioContext();
  c.src = FILES[name];
  c.loop = true;
  c.play();
  return function stop() {
    try { c.stop(); c.destroy(); } catch (e) {}
    setObeyMute(true);
  };
}

module.exports = { FILES, play, loop };
