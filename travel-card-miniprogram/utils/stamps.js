// 集章定义：每个场景第一次出示盖一个章；另有过敏卡、退税、指着回答三枚。紧急页不做集章。
function stampDefs(pack) {
  const list = pack.scenes.map(s => ({ key: s.id, ch: s.stamp, name: s.title, color: s.color, how: '在「' + s.title + '」出示任意一句' }));
  list.push({ key: 'allergy', ch: '安', name: '过敏卡', color: '#2E7D32', how: '全屏出示一次过敏卡' });
  list.push({ key: 'taxfree', ch: '税', name: '退税', color: '#6D4C41', how: '打开退税说明' });
  list.push({ key: 'replies', ch: '答', name: '指着回答', color: '#00838F', how: '让对方指一次答案' });
  return list;
}

// 合并已获得记录，给每枚章一个固定的倾斜角（看起来像手盖的）
function board(pack, owned) {
  owned = owned || {};
  const defs = stampDefs(pack);
  const items = defs.map((d, i) => Object.assign({}, d, {
    got: !!owned[d.key], date: owned[d.key] || '', rot: ((i * 37) % 21) - 10
  }));
  const got = items.filter(x => x.got).length;
  return { items, got, total: items.length, done: got === items.length };
}

module.exports = { stampDefs, board };
