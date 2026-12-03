// 过敏卡数据（日本包）。草稿，未经母语审校。
// 过敏原分组依据：日本食品标示制度的“特定原材料”（必须标示，9 种）与“准特定原材料”（推荐标示，20 种）。
// 2026-04-01 起：カシューナッツ 升为特定原材料（过渡期到 2028-03-31，旧包装可能还没标），ピスタチオ 新增为准特定原材料。
// 来源：京都府・さいたま市 食品表示页面（均更新于 2026-04-03，转述消费者厅通知）。核对日 2026-12-03。

const allergens = [
  // mandatory: 特定原材料（包装食品必须标示）
  { id: 'shrimp', zh: '虾', ja: 'えび', kana: 'えび', mandatory: true },
  { id: 'cashew', zh: '腰果', ja: 'カシューナッツ', kana: 'カシューナッツ', mandatory: true },
  { id: 'crab', zh: '蟹', ja: 'かに', kana: 'かに', mandatory: true },
  { id: 'walnut', zh: '核桃', ja: 'くるみ', kana: 'くるみ', mandatory: true },
  { id: 'wheat', zh: '小麦', ja: '小麦', kana: 'こむぎ', mandatory: true },
  { id: 'buckwheat', zh: '荞麦', ja: 'そば', kana: 'そば', mandatory: true },
  { id: 'egg', zh: '鸡蛋', ja: '卵', kana: 'たまご', mandatory: true },
  { id: 'milk', zh: '牛奶 / 乳制品', ja: '乳（牛乳・乳製品）', kana: 'にゅう（ぎゅうにゅう・にゅうせいひん）', mandatory: true },
  { id: 'peanut', zh: '花生', ja: '落花生（ピーナッツ）', kana: 'らっかせい（ピーナッツ）', mandatory: true },
  // 推荐标示：餐厅和小店不一定会标，更要当面问
  { id: 'sesame', zh: '芝麻', ja: 'ごま', kana: 'ごま' },
  { id: 'soy', zh: '大豆', ja: '大豆', kana: 'だいず' },
  { id: 'fish', zh: '鱼', ja: '魚', kana: 'さかな' },
  { id: 'squid', zh: '鱿鱼', ja: 'いか', kana: 'いか' },
  { id: 'salmonroe', zh: '鲑鱼子', ja: 'いくら', kana: 'いくら' },
  { id: 'almond', zh: '杏仁（巴旦木）', ja: 'アーモンド', kana: 'アーモンド' },
  { id: 'macadamia', zh: '夏威夷果', ja: 'マカダミアナッツ', kana: 'マカダミアナッツ' },
  { id: 'pistachio', zh: '开心果', ja: 'ピスタチオ', kana: 'ピスタチオ' },
  { id: 'kiwi', zh: '猕猴桃', ja: 'キウイフルーツ', kana: 'キウイフルーツ' },
  { id: 'peach', zh: '桃子', ja: 'もも', kana: 'もも' },
  { id: 'gelatin', zh: '明胶', ja: 'ゼラチン', kana: 'ゼラチン' }
];

// 饮食禁忌（不是过敏，单独成句，避免和过敏混在一起）
const diets = [
  { id: 'pork', zh: '不吃猪肉（含猪骨汤、猪油、猪肉提取物）', ja: '豚肉は食べられません。豚骨スープ、ラード、ポークエキスもだめです。', kana: 'ぶたにくはたべられません。とんこつスープ、ラード、ポークエキスもだめです。' },
  { id: 'beef', zh: '不吃牛肉', ja: '牛肉は食べられません。', kana: 'ぎゅうにくはたべられません。' },
  { id: 'alcohol', zh: '不能摄入酒精（含料酒、味醂）', ja: 'アルコールはだめです。料理酒やみりんも使わないでください。', kana: 'アルコールはだめです。りょうりしゅやみりんもつかわないでください。' },
  { id: 'veg', zh: '不吃肉和鱼（含高汤）', ja: '肉と魚は食べられません。だしも含みます。', kana: 'にくとさかなはたべられません。だしもふくみます。' }
];

const lines = {
  head: { zh: '我有以下食物过敏：', ja: '私は次の食物アレルギーがあります。', kana: 'わたしはつぎのしょくもつアレルギーがあります。' },
  small: { zh: '哪怕一点点也会发作。', ja: '少量でも症状が出ます。', kana: 'しょうりょうでもしょうじょうがでます。' },
  ana: { zh: '我曾经发生过过敏性休克。', ja: 'アナフィラキシーを起こしたことがあります。', kana: 'アナフィラキシーをおこしたことがあります。' },
  ask: { zh: '包括酱汁、面衣、高汤在内，请告诉我有没有用到。', ja: 'ソースや衣、だしも含めて、使われているか教えてください。', kana: 'ソースやころも、だしもふくめて、つかわれているかおしえてください。' },
  ok: { zh: '如果没法处理，直接告诉我就好。', ja: '対応できない場合は、そう言っていただければ大丈夫です。', kana: 'たいおうできないばあいは、そういっていただければだいじょうぶです。' },
  dietHead: { zh: '另外，我有以下饮食限制：', ja: 'また、次の食事制限があります。', kana: 'また、つぎのしょくじせいげんがあります。' }
};

// 根据选择生成卡片内容（纯函数，便于测试）
function buildCard(sel) {
  sel = sel || {};
  const ids = sel.allergens || [];
  const dietIds = sel.diets || [];
  const picked = allergens.filter(a => ids.indexOf(a.id) >= 0);
  const pickedDiets = diets.filter(d => dietIds.indexOf(d.id) >= 0);
  const out = [];
  if (picked.length) {
    out.push(Object.assign({ kind: 'line' }, lines.head));
    out.push({
      kind: 'list',
      ja: picked.map(a => a.ja).join('・'),
      kana: picked.map(a => a.kana).join('・'),
      zh: picked.map(a => a.zh).join('、')
    });
    if (sel.small) out.push(Object.assign({ kind: 'line', strong: true }, lines.small));
    if (sel.ana) out.push(Object.assign({ kind: 'line', strong: true }, lines.ana));
  }
  if (pickedDiets.length) {
    if (picked.length) out.push(Object.assign({ kind: 'line' }, lines.dietHead));
    pickedDiets.forEach(d => out.push({ kind: 'line', ja: d.ja, kana: d.kana, zh: d.zh }));
  }
  if (out.length) {
    out.push(Object.assign({ kind: 'line' }, lines.ask));
    out.push(Object.assign({ kind: 'line' }, lines.ok));
  }
  return out;
}

module.exports = { allergens, diets, lines, buildCard };
