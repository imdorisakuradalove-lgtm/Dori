// 页面渲染与交互模拟测试（miniprogram-simulate，官方 wxml 编译器）。
// 小程序页面用 Page()，模拟器只认 Component()，所以把项目复制到临时目录，
// 给每个页面的 json 加上 component:true 和全局 sos 组件，再把 Page 定义转成组件定义。
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
// 模拟器需要浏览器 DOM 环境（jest 下由 jsdom 提供），这里手动装上
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
['window', 'document', 'navigator', 'Node', 'Element', 'HTMLElement', 'Event', 'CustomEvent', 'MouseEvent', 'TouchEvent', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'Text', 'Comment', 'MutationObserver', 'KeyboardEvent']
  .forEach(k => { if (dom.window[k] !== undefined) global[k] = dom.window[k]; });
const simulate = require('miniprogram-simulate');

const SRC = path.join(__dirname, '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-sim-'));
function copy(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  fs.readdirSync(src).forEach(f => {
    if (['node_modules', 'test', 'tools', '.git'].indexOf(f) >= 0) return;
    const s = path.join(src, f), d = path.join(dst, f);
    fs.statSync(s).isDirectory() ? copy(s, d) : fs.copyFileSync(s, d);
  });
}
copy(SRC, TMP);
const app = JSON.parse(fs.readFileSync(path.join(TMP, 'app.json'), 'utf8'));
app.pages.forEach(p => {
  const jp = path.join(TMP, p + '.json');
  const j = JSON.parse(fs.readFileSync(jp, 'utf8'));
  j.component = true;
  j.usingComponents = Object.assign({}, app.usingComponents, j.usingComponents);
  fs.writeFileSync(jp, JSON.stringify(j));
});

// ---- 微信接口：内存存储 + 记录调用 ----
const mem = {};
const calls = { nav: [], tel: [], toast: [], vib: 0, audio: [], bright: [] };
function applyMocks() {
const wxm = global.wx;
wxm.getStorageSync = k => (mem[k] === undefined ? '' : JSON.parse(JSON.stringify(mem[k])));
wxm.setStorageSync = (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); };
wxm.removeStorageSync = k => { delete mem[k]; };
wxm.navigateTo = o => { calls.nav.push(o.url); };
wxm.makePhoneCall = o => { calls.tel.push(o.phoneNumber); };
wxm.showToast = o => { calls.toast.push(o.title); };
wxm.showModal = o => { o.success && o.success({ confirm: true }); };
wxm.vibrateShort = () => { calls.vib++; };
wxm.vibrateLong = () => { calls.vib++; };
wxm.setNavigationBarTitle = () => {};
wxm.setKeepScreenOn = () => {};
wxm.setInnerAudioOption = () => {};
wxm.getScreenBrightness = o => { o.success && o.success({ value: 0.4 }); };
wxm.setScreenBrightness = o => { calls.bright.push(o.value); };
wxm.createInnerAudioContext = () => {
  const c = { src: '', loop: false, play() { calls.audio.push(c.src); }, stop() {}, seek() {}, destroy() {} };
  return c;
};

}
global.wx = global.wx || {};
applyMocks();

// ---- Page → Component ----
let query = {};
global.Page = def => {
  const methods = {}; const data = def.data || {};
  Object.keys(def).forEach(k => { if (typeof def[k] === 'function') methods[k] = def[k]; });
  global.Component({
    data,
    methods,
    lifetimes: {
      attached() { if (def.onLoad) def.onLoad.call(this, query); if (def.onShow) def.onShow.call(this); }
    }
  });
};

const realSetTimeout = setTimeout;
global.setTimeout = (fn, ms) => (ms && ms < 1000 && fn.length === 0 && !fn.__sleep ? (fn(), 0) : realSetTimeout(fn, ms)); // 页面里的短延迟（盖章音效）立即执行，便于断言

function mount(page, q) {
  query = q || {};
  const id = simulate.load(path.join(TMP, page), { rootPath: TMP });
  applyMocks(); // 模拟器每次 load 会重建 wx，这里重新装上我们的记录型假接口
  const comp = simulate.render(id);
  comp.attach(document.createElement('parent-wrapper'));
  return comp;
}
function txt(comp) { return comp.dom.textContent; }

let n = 0;
async function t(name, fn) { await fn(); n++; console.log('  ✓ ' + name); }
async function tap(el) { el.dispatchEvent('tap'); await simulate.sleep(5); }
(async () => {
console.log('render.test.js');

await t('首页：开场白、紧急入口、9 个场景、4 个工具、草稿提示、SOS', async () => {
  const c = mount('pages/index/index');
  const s = txt(c);
  assert.ok(s.indexOf('すみません、日本語が話せません') >= 0);
  assert.ok(s.indexOf('紧急求助') >= 0);
  assert.strictEqual(c.querySelectorAll('.tile').length, 9);
  assert.strictEqual(c.querySelectorAll('.tool').length, 4);
  assert.ok(s.indexOf('尚未经过日语母语者审校') >= 0);
  assert.ok(txt(c).indexOf('SOS') >= 0, 'SOS 浮动按钮已渲染');
});

await t('首页：搜索“病院”出结果，点结果进入出示页', async () => {
  const c = mount('pages/index/index');
  c.instance.onSearch({ detail: { value: '病院' } });
  assert.ok(c.querySelectorAll('.hit').length >= 1);
  await tap(c.querySelector('.hit'));
  assert.ok(/\/pages\/show\/show\?id=/.test(calls.nav.pop()));
});

await t('首页：点场景进入场景页', async () => {
  const c = mount('pages/index/index');
  await tap(c.querySelector('.tile'));
  assert.strictEqual(calls.nav.pop(), '/pages/scene/scene?id=train');
});

await t('场景页：显示短语和 ◯◯ 提示；收藏切换写入本地并播放音效', async () => {
  const c = mount('pages/scene/scene', { id: 'train' });
  assert.ok(txt(c).indexOf('この電車は◯◯に止まりますか') >= 0);
  assert.ok(txt(c).indexOf('现场指给对方') >= 0);
  const before = calls.audio.length;
  await tap(c.querySelector('.star'));
  assert.deepStrictEqual(mem.tc_fav, ['train-1']);
  assert.ok(calls.audio.length > before);
  assert.ok(c.querySelector('.star.on'));
});

await t('出示页：大字、读音、调亮屏幕、首次出示盖章 + 提示', async () => {
  calls.toast.length = 0; calls.bright.length = 0;
  const c = mount('pages/show/show', { scene: 'hotel', id: 'hotel-1' });
  assert.ok(txt(c).indexOf('チェックインをお願いします') >= 0);
  assert.ok(calls.bright.indexOf(1) >= 0, '出示时亮度调到最高');
  assert.strictEqual(mem.tc_stamps.hotel !== undefined, true);
  assert.ok(calls.toast.some(x => x.indexOf('宿') >= 0));
  assert.strictEqual(mem.tc_recent[0], 'hotel-1');
  c.instance.onUnload();
  assert.strictEqual(calls.bright[calls.bright.length - 1], 0.4, '离开时恢复原亮度');
});

await t('出示页：叮咚提示音无视静音设置也会响', async () => {
  mem.tc_settings = { sound: false };
  const c = mount('pages/show/show', { id: 'help-6' });
  const before = calls.audio.length;
  c.instance.chime();
  assert.ok(calls.audio[calls.audio.length - 1].indexOf('chime') >= 0 && calls.audio.length > before);
  delete mem.tc_settings;
});

await t('紧急页：6 个号码、11 句、拨号调用系统电话、吸引注意可开关', async () => {
  const c = mount('pages/emergency/emergency');
  assert.strictEqual(c.querySelectorAll('.tel').length, 6);
  assert.ok(txt(c).indexOf('火事です') >= 0);
  await tap(c.querySelector('.tel'));
  assert.strictEqual(calls.tel.pop(), '110');
  await tap(c.querySelector('.alarm'));
  assert.strictEqual(c.instance.data.alarming, true);
  assert.ok(calls.audio[calls.audio.length - 1].indexOf('alert') >= 0);
  await tap(c.querySelector('.alarm'));
  assert.strictEqual(c.instance.data.alarming, false);
  assert.ok(txt(c).indexOf('SOS') < 0, '紧急页本身不再放 SOS 按钮');
});

await t('过敏卡：选择后生成预览，全屏出示并盖「安」章，选择被保存', async () => {
  calls.toast.length = 0;
  const c = mount('pages/allergy/allergy');
  c.instance.pick({ currentTarget: { dataset: { id: 'egg' } } });
  c.instance.pickDiet({ currentTarget: { dataset: { id: 'pork' } } });
  assert.ok(txt(c).indexOf('卵') >= 0 && txt(c).indexOf('ラード') >= 0);
  c.instance.showFull();
  assert.strictEqual(c.instance.data.full, true);
  assert.ok(txt(c).indexOf('食物アレルギー') >= 0);
  assert.ok(mem.tc_stamps.allergy);
  assert.deepStrictEqual(mem.tc_allergy.allergens, ['egg']);
  const c2 = mount('pages/allergy/allergy');
  assert.strictEqual(c2.instance.data.sel.egg, true, '再次打开记得上次的选择');
});

await t('过敏卡：什么都不选时不进入全屏', async () => {
  mem.tc_allergy = { allergens: [], diets: [] };
  calls.toast.length = 0;
  const c = mount('pages/allergy/allergy');
  c.instance.toggle({ currentTarget: { dataset: { k: 'small' } } });
  c.instance.showFull();
  assert.strictEqual(c.instance.data.full, false);
  assert.ok(calls.toast.some(x => x.indexOf('先选') >= 0));
});

await t('指着回答：点一个答案后全屏显示中文', async () => {
  const c = mount('pages/replies/replies');
  assert.strictEqual(c.querySelectorAll('.ans').length, 18);
  await tap(c.querySelectorAll('.ans')[1]);
  assert.ok(c.querySelector('.result'));
  assert.ok(txt(c.querySelector('.result')).indexOf('不是') >= 0);
});

await t('退税页：三步 + 短语 + 更新日期，进入时盖「税」章', async () => {
  const c = mount('pages/taxfree/taxfree');
  assert.strictEqual(c.querySelectorAll('.step').length, 3);
  assert.ok(txt(c).indexOf('90 天') >= 0 && txt(c).indexOf('2026-12-03') >= 0);
  assert.ok(mem.tc_stamps.taxfree);
});

await t('集章页：显示已获得数量', async () => {
  const c = mount('pages/stamps/stamps');
  const got = Object.keys(mem.tc_stamps).length;
  assert.ok(txt(c).indexOf('旅途集章 ' + got + ' / 12') >= 0);
  assert.strictEqual(c.querySelectorAll('.stamp.got').length, got);
});

await t('收藏页：列出收藏，取消后消失', async () => {
  mem.tc_fav = ['train-1', 'em-fire'];
  const c = mount('pages/favorites/favorites');
  assert.strictEqual(c.querySelectorAll('.card').length, 2);
  await tap(c.querySelector('.star'));
  assert.strictEqual(c.querySelectorAll('.card').length, 1);
});

await t('信息卡：填写保存后切到日文出示模式，只显示已填项', async () => {
  const c = mount('pages/profile/profile');
  c.instance.onInput({ currentTarget: { dataset: { k: 'name' } }, detail: { value: 'ZHANG SAN' } });
  c.instance.onInput({ currentTarget: { dataset: { k: 'blood' } }, detail: { value: 'O' } });
  c.instance.save();
  assert.strictEqual(c.instance.data.mode, 'show');
  assert.strictEqual(c.querySelectorAll('.sv-row').length, 2);
  assert.ok(txt(c).indexOf('血液型') >= 0 && txt(c).indexOf('ZHANG SAN') >= 0);
  const c2 = mount('pages/profile/profile', { show: '1' });
  assert.strictEqual(c2.instance.data.mode, 'show');
});

await t('我的：关音效后普通音效不再播放；清除数据会清空', async () => {
  const c = mount('pages/me/me');
  c.instance.toggle({ currentTarget: { dataset: { k: 'sound' } } });
  assert.strictEqual(mem.tc_settings.sound, false);
  const before = calls.audio.length;
  require(path.join(TMP, 'utils/sound.js')).play('tap');
  assert.strictEqual(calls.audio.length, before);
  c.instance.clear();
  assert.strictEqual(mem.tc_fav, undefined);
  assert.strictEqual(mem.tc_settings, undefined);
});

console.log('全部通过：' + n + ' 项');
})().catch(e => { console.error(e); process.exit(1); });
