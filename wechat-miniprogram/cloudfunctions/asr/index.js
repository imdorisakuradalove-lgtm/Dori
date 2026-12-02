// 语音识别云函数。为适配云开发“免费体验环境”（云函数超时固定 3 秒、内存 256MB，不可改）：
// - 不在云函数里下载音频，只把云存储临时 URL 交给腾讯云 ASR，由腾讯云自己去取；
// - 长录音 / 大模型走异步任务：action=create 只建任务立即返回，前端每 2 秒 action=query 查一次。
// 密钥放在云函数“环境变量”：TENCENTCLOUD_SECRETID / TENCENTCLOUD_SECRETKEY。绝不写进小程序前端。
const cloud = require('wx-server-sdk');
const tencentcloud = require('tencentcloud-sdk-nodejs-asr');
const { pickMode, extractText } = require('./lib');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

// 一句话识别（≤60s，同步）支持的通用引擎
const SENTENCE_ENGINES = ['16k_zh', '16k_zh-PY', '16k_zh_dialect', '16k_yue', '16k_en', '16k_ja', '16k_ko'];
// 大模型引擎只在“录音文件识别”里有（SDK 4.1.356 接口说明）
const FILE_ONLY_ENGINES = ['16k_zh_en_2.0', '16k_zh_en'];
const ALLOWED_ENGINES = SENTENCE_ENGINES.concat(FILE_ONLY_ENGINES);

function client() {
  const { TENCENTCLOUD_SECRETID: secretId, TENCENTCLOUD_SECRETKEY: secretKey, ASR_REGION } = process.env;
  if (!secretId || !secretKey) throw new Error('云函数未配置腾讯云密钥（TENCENTCLOUD_SECRETID / TENCENTCLOUD_SECRETKEY）');
  return new tencentcloud.asr.v20190614.Client({
    credential: { secretId, secretKey },
    region: ASR_REGION || 'ap-shanghai',
    profile: { httpProfile: { reqTimeout: 3 } }
  });
}

async function tempUrl(fileID) {
  const r = await cloud.getTempFileURL({ fileList: [{ fileID, maxAge: 3600 }] });
  const item = r.fileList && r.fileList[0];
  if (!item || !item.tempFileURL) throw new Error('拿不到录音的临时地址');
  return item.tempFileURL;
}

function removeFile(fileID) { return cloud.deleteFile({ fileList: [fileID] }).catch(() => {}); }

exports.main = async (event) => {
  const { action = 'start', fileID, durationMs, engine = '16k_zh', hotwordId, taskId } = event || {};
  try {
    const asr = client();

    if (action === 'query') {
      if (!taskId) return { ok: false, error: '缺少任务号' };
      const s = await asr.DescribeTaskStatus({ TaskId: Number(taskId) });
      if (s.Data.Status === 2) { if (fileID) await removeFile(fileID); return { ok: true, done: true, text: extractText(s.Data.Result) }; }
      if (s.Data.Status === 3) { if (fileID) await removeFile(fileID); return { ok: false, error: s.Data.ErrorMsg || '识别任务失败' }; }
      return { ok: true, done: false };
    }

    if (!fileID) return { ok: false, error: '缺少录音文件' };
    if (!ALLOWED_ENGINES.includes(engine)) { await removeFile(fileID); return { ok: false, error: `不支持的引擎 ${engine}` }; }
    const url = await tempUrl(fileID);

    if (pickMode(durationMs, FILE_ONLY_ENGINES.includes(engine)) === 'sentence') {
      const req = { EngSerViceType: engine, SourceType: 0, VoiceFormat: 'mp3', Url: url };
      if (hotwordId) req.HotwordId = hotwordId;
      try {
        const r = await asr.SentenceRecognition(req);
        return { ok: true, done: true, text: r.Result || '' };
      } finally { await removeFile(fileID); }
    }

    const req = { EngineModelType: engine, ChannelNum: 1, ResTextFormat: 0, SourceType: 0, Url: url };
    if (hotwordId) req.HotwordId = hotwordId;
    const task = await asr.CreateRecTask(req);
    // 文件在 query 拿到最终结果时删除（腾讯云取音频需要时间）
    return { ok: true, done: false, taskId: task.Data.TaskId };
  } catch (e) {
    if (fileID && action !== 'query') await removeFile(fileID);
    return { ok: false, error: e.message || String(e) };
  }
};
