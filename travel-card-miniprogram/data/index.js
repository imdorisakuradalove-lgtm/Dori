// 目的地包注册表。现在只有日本包；加新目的地 = 新增一个和 japan.js 同结构的文件并登记在这里。
const japan = require('./japan.js');
const packs = { japan };
const DEFAULT_PACK = 'japan';

function getPack(id) { return packs[id] || packs[DEFAULT_PACK]; }

// 扁平化所有可出示的短语，供搜索、收藏、出示页按 id 查找
function allPhrases(pack) {
  const list = [];
  pack.scenes.forEach(s => s.phrases.forEach(p => list.push(Object.assign({ sceneId: s.id, sceneTitle: s.title }, p))));
  pack.emergency.forEach(p => list.push(Object.assign({ sceneId: 'emergency', sceneTitle: '紧急' }, p)));
  pack.taxfree.phrases.forEach(p => list.push(Object.assign({ sceneId: 'taxfree', sceneTitle: '退税' }, p)));
  return list;
}

function findPhrase(pack, id) {
  return allPhrases(pack).find(p => p.id === id) || null;
}

module.exports = { packs, DEFAULT_PACK, getPack, allPhrases, findPhrase };
