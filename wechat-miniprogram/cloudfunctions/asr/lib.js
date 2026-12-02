// 纯函数，单独放出来方便本地测试
function pickMode(durationMs, fileOnlyEngine) {
  // 一句话识别上限 60 秒；留 1 秒余量。大模型引擎只能走录音文件识别。
  if (fileOnlyEngine) return 'file';
  return durationMs && durationMs <= 59000 ? 'sentence' : 'file';
}

// 录音文件识别的 Result 形如 "[0:0.020,0:2.500]  你好世界\n[0:2.5,0:5.1]  第二句\n"，去掉时间戳
function extractText(result) {
  if (!result) return '';
  return String(result)
    .split('\n')
    .map(l => l.replace(/^\s*\[[^\]]*\]\s*/, '').trim())
    .filter(Boolean)
    .join('\n');
}

module.exports = { pickMode, extractText };
