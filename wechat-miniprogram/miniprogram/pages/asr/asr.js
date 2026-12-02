const config = require('../../config');
const { ensureScope } = require('../../utils/auth');
const { cloudReady, upload, call } = require('../../utils/cloud');

const ENGINES = [
  { value: '16k_zh_en_2.0', label: '高精度：中英 + 方言大模型（慢几秒，费用更高）', slow: true },
  { value: '16k_zh', label: '标准：普通话（含少量英文，快）' },
  { value: '16k_zh-PY', label: '中英粤混说' },
  { value: '16k_zh_dialect', label: '普通话 + 常见方言' },
  { value: '16k_yue', label: '粤语' },
  { value: '16k_en', label: '英语' },
  { value: '16k_ja', label: '日语（にほんご / 日本語）' },
  { value: '16k_ko', label: '韩语' }
];

Page({
  data: {
    engines: ENGINES,
    engineIdx: Math.max(0, ENGINES.findIndex(e => e.value === config.ASR_ENGINE)),
    cloudReady: false, recording: false, busy: false,
    seconds: 0, status: '', error: '', text: ''
  },

  onLoad() {
    this.rm = wx.getRecorderManager();
    this.rm.onStart(() => {
      this.startedAt = Date.now();
      this.timer = setInterval(() => this.setData({ seconds: Math.round((Date.now() - this.startedAt) / 1000) }), 500);
      this.setData({ recording: true, status: '录音中…', error: '' });
    });
    this.rm.onStop(res => this.onRecorded(res));
    this.rm.onError(err => {
      this.clearTimer();
      this.setData({ recording: false, busy: false, error: `录音失败：${err.errMsg || err}` });
    });
    // 被来电/切后台打断时，录音会被系统暂停；直接停掉，避免半截音频
    this.rm.onInterruptionBegin && this.rm.onInterruptionBegin(() => this.rm.stop());
  },

  onShow() { this.setData({ cloudReady: cloudReady() }); },
  onUnload() { this.clearTimer(); if (this.data.recording) this.rm.stop(); },

  clearTimer() { if (this.timer) { clearInterval(this.timer); this.timer = null; } },

  onEngine(e) { this.setData({ engineIdx: Number(e.detail.value) }); },

  async toggle() {
    if (this.data.recording) { this.rm.stop(); return; }
    try {
      await ensureScope('scope.record', '麦克风');
    } catch (e) { this.setData({ error: e.message }); return; }
    // 16k 单声道 mp3：腾讯云 16k 引擎要求的采样率，体积也小
    this.rm.start({
      duration: config.RECORD_MAX_MS,
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: 'mp3'
    });
  },

  async onRecorded(res) {
    this.clearTimer();
    const durationMs = res.duration || (Date.now() - this.startedAt);
    this.setData({ recording: false });
    if (durationMs < 800) { this.setData({ status: '', error: '录音太短（<1 秒），请重录。' }); return; }
    if (!cloudReady()) {
      this.setData({ status: '', error: '已录音，但云开发未配置，无法识别（见 README）。' });
      return;
    }
    const t0 = Date.now();
    this.setData({ busy: true, status: '上传中…', error: '' });
    try {
      const fileID = await upload(res.tempFilePath, 'asr-tmp');
      this.setData({ status: (durationMs > 15000 || ENGINES[this.data.engineIdx].slow) ? '识别中（高精度/长录音需要几秒到几十秒）…' : '识别中…' });
      const out = await call('asr', {
        action: 'start',
        fileID,
        durationMs,
        engine: ENGINES[this.data.engineIdx].value,
        hotwordId: config.ASR_HOTWORD_ID || undefined
      });
      const text = out.done ? out.text : await pollTask(out.taskId, fileID);
      const t = (text || '').trim();
      this.setData({ text: t || '（没有识别到语音内容）', status: `完成，用时 ${((Date.now() - t0) / 1000).toFixed(1)}s` });
    } catch (e) {
      this.setData({ status: '', error: `识别失败：${e.message || e}` });
    } finally {
      this.setData({ busy: false });
    }
  },

  copy() { wx.setClipboardData({ data: this.data.text }); }
});

// 异步任务：每 2 秒查一次，最多约 3 分钟。每次查询都是一次独立的短云函数调用（适配免费环境 3 秒超时）。
async function pollTask(taskId, fileID) {
  for (let i = 0; i < 90; i++) {
    await new Promise(r => setTimeout(r, 2000));
    const out = await call('asr', { action: 'query', taskId, fileID });
    if (out.done) return out.text;
  }
  throw new Error('识别超时（超过 3 分钟），请缩短录音后重试');
}
