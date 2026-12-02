// 语音识别云函数：从云存储取录音 → 腾讯云 ASR → 返回文字 → 删除录音。
// 密钥放在云函数“环境变量”里：TENCENTCLOUD_SECRETID / TENCENTCLOUD_SECRETKEY。绝不写进小程序前端。
const cloud = require('wx-server-sdk');
const tencentcloud = require('tencentcloud-sdk-nodejs-asr');
const { pickMode, extractText } = require('./lib');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

// 一句话识别（≤60s，同步，快）支持的通用引擎
const SENTENCE_ENGINES = ['16k_zh', '16k_zh-PY', '16k_zh_dialect', '16k_yue', '16k_en', '16k_ja', '16k_ko'];
// 大模型引擎只在“录音文件识别”里有（SDK 4.1.356 接口说明），短录音也走异步任务
const FILE_ONLY_ENGINES = ['16k_zh_en_2.0', '16k_zh_en'];
const ALLOWED_ENGINES = SENTENCE_ENGINES.concat(FILE_ONLY_ENGINES);
// SDK 4.1.356 接口说明：一句话识别 Base64 后 ≤3MB；录音文件识别 ≤5MB。48kbps mp3 5 分钟≈2.4MB（Base64 后）
const MAX_B64 = 5 * 1024 * 1024;

function client() {
  const { TENCENTCLOUD_SECRETID: secretId, TENCENTCLOUD_SECRETKEY: secretKey, ASR_REGION } = process.env;
  if (!secretId || !secretKey) throw new Error('云函数未配置腾讯云密钥（TENCENTCLOUD_SECRETID / TENCENTCLOUD_SECRETKEY）');
  return new tencentcloud.asr.v20190614.Client({
    credential: { secretId, secretKey },
    region: ASR_REGION || 'ap-shanghai',
    profile: { httpProfile: { reqTimeout: 30 } }
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

exports.main = async (event) => {
  const t0 = Date.now();
  const { fileID, durationMs, engine = '16k_zh', hotwordId } = event || {};
  if (!fileID) return { ok: false, error: '缺少录音文件' };
  if (!ALLOWED_ENGINES.includes(engine)) return { ok: false, error: `不支持的引擎 ${engine}` };
  try {
    const { fileContent } = await cloud.downloadFile({ fileID });
    const data = fileContent.toString('base64');
    if (data.length > MAX_B64) return { ok: false, error: '录音太大（超过 5MB），请缩短' };
    const asr = client();
    
    let text;
    if (pickMode(durationMs, FILE_ONLY_ENGINES.includes(engine)) === 'sentence') {
      const req = { EngSerViceType: engine, SourceType: 1, VoiceFormat: 'mp3', Data: data, DataLen: fileContent.length };
      if (hotwordId) req.HotwordId = hotwordId;
      const r = await asr.SentenceRecognition(req);
      text = r.Result;
    } else {
      // 录音文件识别：异步任务，轮询结果。云函数超时 60s，长录音可能需要改用回调方式【见 README】
      const req = { EngineModelType: engine, ChannelNum: 1, ResTextFormat: 0, SourceType: 1, Data: data, DataLen: fileContent.length };
      if (hotwordId) req.HotwordId = hotwordId;
      const task = await asr.CreateRecTask(req);
      const taskId = task.Data.TaskId;
      for (let i = 0; i < 25; i++) {
        await sleep(2000);
        const s = await asr.DescribeTaskStatus({ TaskId: taskId });
        if (s.Data.Status === 2) { text = extractText(s.Data.Result); break; }
        if (s.Data.Status === 3) throw new Error(s.Data.ErrorMsg || '识别任务失败');
      }
      if (text === undefined) throw new Error('识别超时，请缩短录音后重试');
    }
    return { ok: true, text, costMs: Date.now() - t0 };
  } catch (e) {
    return { ok: false, error: e.message || String(e) };
  } finally {
    cloud.deleteFile({ fileList: [fileID] }).catch(() => {});
  }
};
