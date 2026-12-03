// 全部数据只存在本机（wx storage）。没有后端、没有登录、不上传。
// 在 Node 测试里注入一个假 storage，所以这里不直接依赖全局 wx。
let backend = null;
function useBackend(b) { backend = b; }
function api() {
  if (backend) return backend;
  /* global wx */
  return {
    get: k => { try { return wx.getStorageSync(k); } catch (e) { return ''; } },
    set: (k, v) => { try { wx.setStorageSync(k, v); } catch (e) { /* 存储满或不可用时不影响使用 */ } },
    remove: k => { try { wx.removeStorageSync(k); } catch (e) {} }
  };
}

const K = {
  fav: 'tc_fav', stamps: 'tc_stamps', settings: 'tc_settings',
  profile: 'tc_profile', allergy: 'tc_allergy', recent: 'tc_recent', pack: 'tc_pack'
};

const DEFAULT_SETTINGS = { sound: true, haptic: true, bigText: false, brighten: true };

function read(key, fallback) {
  const v = api().get(key);
  return (v === '' || v === undefined || v === null) ? fallback : v;
}

// 设置
function getSettings() { return Object.assign({}, DEFAULT_SETTINGS, read(K.settings, {})); }
function setSetting(name, value) {
  const s = getSettings(); s[name] = value; api().set(K.settings, s); return s;
}

// 收藏（保持顺序：最新收藏在最前）
function getFavs() { return read(K.fav, []); }
function isFav(id) { return getFavs().indexOf(id) >= 0; }
function toggleFav(id) {
  const f = getFavs(); const i = f.indexOf(id);
  if (i >= 0) f.splice(i, 1); else f.unshift(id);
  api().set(K.fav, f); return i < 0;
}

// 最近出示（最多 10 条）
function getRecent() { return read(K.recent, []); }
function pushRecent(id) {
  const r = getRecent().filter(x => x !== id); r.unshift(id);
  api().set(K.recent, r.slice(0, 10)); return r.slice(0, 10);
}

// 集章：第一次在某个场景出示短语时盖章。返回 true 表示这次是新章。
function getStamps() { return read(K.stamps, {}); }
function addStamp(key, dateStr) {
  const s = getStamps();
  if (s[key]) return false;
  s[key] = dateStr || today(); api().set(K.stamps, s); return true;
}

// 我的信息卡、过敏卡选择
function getProfile() { return read(K.profile, {}); }
function setProfile(p) { api().set(K.profile, p || {}); }
function getAllergy() { return Object.assign({ allergens: [], diets: [], small: true, ana: false }, read(K.allergy, {})); }
function setAllergy(a) { api().set(K.allergy, a); }

function clearAll() { Object.keys(K).forEach(k => api().remove(K[k])); }

function today() {
  const d = new Date();
  const p = n => (n < 10 ? '0' : '') + n;
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

module.exports = {
  useBackend, K, DEFAULT_SETTINGS, getSettings, setSetting, getFavs, isFav, toggleFav,
  getRecent, pushRecent, getStamps, addStamp, getProfile, setProfile, getAllergy, setAllergy, clearAll, today
};
