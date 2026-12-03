const data = require('../data/index.js');

// 字越多字号越小，保证一屏放得下
function sizeFor(text) {
  const n = String(text || '').length;
  if (n <= 8) return 104;
  if (n <= 14) return 84;
  if (n <= 22) return 68;
  if (n <= 32) return 56;
  return 46;
}

function buildList(pack, q) {
  if (q.id === 'opener') return { list: [Object.assign({ id: 'opener', sceneId: 'opener' }, pack.opener)], index: 0, sceneId: '' };
  let list = [];
  let sceneId = q.scene || '';
  if (sceneId) {
    const s = pack.scenes.find(x => x.id === sceneId);
    if (s) list = s.phrases.map(p => Object.assign({ sceneId: s.id }, p));
  }
  if (!list.length) {
    const p = data.findPhrase(pack, q.id);
    if (p && p.sceneId === 'emergency') list = pack.emergency.map(x => Object.assign({ sceneId: 'emergency' }, x));
    else if (p) list = [p];
    sceneId = p ? p.sceneId : '';
  }
  let index = Math.max(0, list.findIndex(x => x.id === q.id));
  return { list: list.map(x => Object.assign({ size: sizeFor(x.ja) }, x)), index, sceneId };
}

module.exports = { sizeFor, buildList };
