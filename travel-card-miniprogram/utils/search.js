// 本地搜索：中文、日语原文、平假名都能搜。输入不保存、不上传。
function norm(s) { return String(s || '').toLowerCase().replace(/[\s？?。.!！、，,]/g, ''); }

function search(list, q, limit) {
  const k = norm(q);
  if (!k) return [];
  const hits = [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const zh = norm(p.zh), ja = norm(p.ja), kana = norm(p.kana);
    let score = -1;
    if (zh.indexOf(k) === 0 || ja.indexOf(k) === 0 || kana.indexOf(k) === 0) score = 2;
    else if (zh.indexOf(k) >= 0 || ja.indexOf(k) >= 0 || kana.indexOf(k) >= 0) score = 1;
    if (score > 0) hits.push({ p, score, i });
  }
  hits.sort((a, b) => b.score - a.score || a.i - b.i);
  return hits.slice(0, limit || 30).map(h => h.p);
}

module.exports = { search, norm };
