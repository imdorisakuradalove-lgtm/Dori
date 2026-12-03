// 数据完整性 + 纯逻辑测试（Node 直接跑，不依赖微信）
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const root = path.join(__dirname, '..');
const data = require(path.join(root, 'data/index.js'));
const A = require(path.join(root, 'data/allergy.js'));
const { search } = require(path.join(root, 'utils/search.js'));
const { board } = require(path.join(root, 'utils/stamps.js'));
const { sizeFor, buildList } = require(path.join(root, 'utils/showlist.js'));
const store = require(path.join(root, 'utils/store.js'));

let n = 0;
function t(name, fn) { fn(); n++; console.log('  ✓ ' + name); }

const pack = data.getPack();
const all = data.allPhrases(pack);
const KANJI = /[一-鿿㐀-䶿]/;

console.log('data.test.js');

t('每条短语都有 中文 / 日语 / 平假名', () => {
  all.concat(pack.replies.items, [pack.opener, pack.replies.ask]).forEach(p => {
    assert.ok(p.zh && p.ja && p.kana, '缺字段: ' + JSON.stringify(p));
  });
});

t('id 全局唯一', () => {
  const ids = all.map(p => p.id).concat(pack.replies.items.map(r => r.id));
  assert.strictEqual(new Set(ids).size, ids.length);
});

t('读音栏不含汉字（只用假名、◯◯、字母）', () => {
  const lists = all.concat(pack.replies.items, [pack.opener, pack.replies.ask], A.allergens, A.diets, Object.values(A.lines));
  lists.forEach(p => assert.ok(!KANJI.test(p.kana), '读音里有汉字: ' + p.id + ' ' + p.kana));
});

t('◯◯ 占位：日语有则中文和读音也有，且 tpl 标记一致', () => {
  all.forEach(p => {
    const has = p.ja.indexOf('◯') >= 0;
    assert.strictEqual(p.kana.indexOf('◯') >= 0, has, p.id);
    assert.strictEqual(p.zh.indexOf('◯') >= 0, has, p.id);
    assert.strictEqual(!!p.tpl, has, 'tpl 标记不一致: ' + p.id);
  });
});

t('场景数量与集章字唯一', () => {
  assert.strictEqual(pack.scenes.length, 9);
  const chars = pack.scenes.map(s => s.stamp).concat(['安', '税', '答']);
  assert.strictEqual(new Set(chars).size, chars.length);
});

t('紧急：电话号码只含数字和 + -，110/119 都在', () => {
  pack.hotlines.forEach(h => assert.ok(/^\+?[0-9-]+$/.test(h.tel), h.tel));
  const tels = pack.hotlines.map(h => h.tel);
  ['110', '119', '118', '050-3816-2787', '03-3501-0110', '+81-3-6450-2195', '+86-10-12308'].forEach(x => assert.ok(tels.indexOf(x) >= 0, x));
  pack.emergency.filter(e => e.tel).forEach(e => assert.ok(['110', '119'].indexOf(e.tel) >= 0));
});

t('紧急句：审校表标高风险的“病院に行きたい”已替换', () => {
  const ja = pack.emergency.map(e => e.ja).join('|');
  assert.ok(ja.indexOf('病院に行きたい') < 0);
  assert.ok(ja.indexOf('病院に連れて行ってください') >= 0);
  assert.ok(ja.indexOf('火事です') >= 0);
});

t('内容标记为草稿（未审校前不得标为已验证）', () => {
  assert.strictEqual(pack.REVIEW_STATUS, 'draft');
});

t('过敏卡：空选择不生成卡片', () => {
  assert.deepStrictEqual(A.buildCard({}), []);
});

t('过敏卡：选两种 + 少量也发作 + 禁忌', () => {
  const c = A.buildCard({ allergens: ['egg', 'shrimp'], diets: ['pork'], small: true, ana: true });
  const ja = c.map(x => x.ja).join('\n');
  assert.ok(ja.indexOf('えび・卵') >= 0, '按清单顺序拼接');
  assert.ok(ja.indexOf('少量でも症状が出ます') >= 0);
  assert.ok(ja.indexOf('アナフィラキシー') >= 0);
  assert.ok(ja.indexOf('ラード') >= 0);
  assert.ok(ja.indexOf('対応できない場合') >= 0, '结尾给店员留退路');
});

t('过敏卡：只有饮食禁忌时不出现“过敏”开头', () => {
  const c = A.buildCard({ allergens: [], diets: ['alcohol'] });
  assert.ok(c[0].ja.indexOf('アルコール') === 0);
});

t('过敏原：9 种必须标示（2026-04-01 起含腰果），含开心果', () => {
  assert.strictEqual(A.allergens.filter(a => a.mandatory).length, 9);
  assert.ok(A.allergens.some(a => a.id === 'cashew' && a.mandatory));
  assert.ok(A.allergens.some(a => a.id === 'pistachio' && !a.mandatory));
});

t('搜索：中文、日语、平假名都能命中，前缀优先', () => {
  assert.ok(search(all, '退税').length >= 1 || search(all, '免税').length >= 1);
  assert.ok(search(all, '病院').some(p => p.id === 'medical-3'));
  assert.ok(search(all, 'びょういん').length >= 2);
  assert.strictEqual(search(all, '').length, 0);
  const r = search(all, '我迷路');
  assert.ok(r.length >= 1 && r[0].zh.indexOf('我迷路') === 0);
});

t('出示页：长句字号更小；场景内可滑动；紧急句带出整组', () => {
  assert.ok(sizeFor('はい') > sizeFor('今いる場所をこの地図で教えてもらえますか？'));
  const a = buildList(pack, { scene: 'hotel', id: 'hotel-3' });
  assert.strictEqual(a.list.length, 5); assert.strictEqual(a.index, 2);
  const b = buildList(pack, { id: 'em-fire' });
  assert.strictEqual(b.list.length, pack.emergency.length); assert.strictEqual(b.sceneId, 'emergency');
  const c = buildList(pack, { id: 'opener' });
  assert.strictEqual(c.list[0].ja, pack.opener.ja);
  const d = buildList(pack, { id: 'tf-2' });
  assert.strictEqual(d.list.length, 1);
});

t('本地存储：收藏切换、最近 10 条、盖章只盖一次、清除', () => {
  const mem = {};
  store.useBackend({ get: k => mem[k] === undefined ? '' : mem[k], set: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); }, remove: k => { delete mem[k]; } });
  assert.strictEqual(store.toggleFav('a'), true);
  assert.strictEqual(store.toggleFav('b'), true);
  assert.deepStrictEqual(store.getFavs(), ['b', 'a']);
  assert.strictEqual(store.toggleFav('a'), false);
  for (let i = 0; i < 15; i++) store.pushRecent('p' + i);
  store.pushRecent('p3');
  assert.strictEqual(store.getRecent().length, 10); assert.strictEqual(store.getRecent()[0], 'p3');
  assert.strictEqual(store.addStamp('train', '2026-12-03'), true);
  assert.strictEqual(store.addStamp('train', '2026-12-04'), false);
  assert.strictEqual(store.getStamps().train, '2026-12-03');
  assert.strictEqual(store.getSettings().sound, true);
  store.setSetting('sound', false); assert.strictEqual(store.getSettings().sound, false);
  store.clearAll(); assert.deepStrictEqual(store.getFavs(), []); assert.strictEqual(store.getSettings().sound, true);
  store.useBackend(null);
});

t('集章面板：12 枚，部分获得时进度正确', () => {
  const b = board(pack, { train: '2026-12-03', allergy: '2026-12-03' });
  assert.strictEqual(b.total, 12); assert.strictEqual(b.got, 2); assert.strictEqual(b.done, false);
});

t('音效文件都存在且总大小 < 400KB（主包限制内）', () => {
  const sound = fs.readFileSync(path.join(root, 'utils/sound.js'), 'utf8');
  const files = sound.match(/\/assets\/sfx\/\w+\.wav/g);
  let total = 0;
  files.forEach(f => { const p = path.join(root, f); assert.ok(fs.existsSync(p), f); total += fs.statSync(p).size; });
  assert.ok(total < 400 * 1024, 'sfx total ' + total);
});

t('app.json 登记的每个页面都有 4 个文件', () => {
  const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
  app.pages.forEach(p => ['.js', '.json', '.wxml', '.wxss'].forEach(ext => assert.ok(fs.existsSync(path.join(root, p + ext)), p + ext)));
});

t('代码里没有任何网络请求（离线、无后端）', () => {
  const walk = d => fs.readdirSync(d).flatMap(f => {
    const p = path.join(d, f);
    if (['node_modules', 'test', 'tools'].indexOf(f) >= 0) return [];
    return fs.statSync(p).isDirectory() ? walk(p) : [p];
  });
  walk(root).filter(p => /\.(js|wxml)$/.test(p)).forEach(p => {
    const s = fs.readFileSync(p, 'utf8');
    ['wx.request', 'wx.cloud', 'uploadFile', 'downloadFile', 'connectSocket', 'web-view', 'http://', 'https://'].forEach(k => assert.ok(s.indexOf(k) < 0, k + ' in ' + p));
  });
});

t('用户可见文字里没有真人名字或撞名品牌', () => {
  const walk = d => fs.readdirSync(d).flatMap(f => {
    const p = path.join(d, f);
    if (['node_modules', 'test'].indexOf(f) >= 0) return [];
    return fs.statSync(p).isDirectory() ? walk(p) : [p];
  });
  walk(root).filter(p => /\.(js|wxml|json)$/.test(p)).forEach(p => {
    const s = fs.readFileSync(p, 'utf8').toLowerCase();
    ['dori', 'sakurada', '桜田', '樱田', 'pocket talk', 'pocketalk'].forEach(k => assert.ok(s.indexOf(k) < 0, k + ' in ' + p));
  });
});

console.log('全部通过：' + n + ' 项');
