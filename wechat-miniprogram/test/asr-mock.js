// 用假 SDK 跑一遍云函数主流程（不连网、不花钱）：node test/asr-mock.js
const Module = require('module');
const assert = require('assert');
const calls = [];
const fakeCloud = {
  DYNAMIC_CURRENT_ENV: 'x', init() {},
  getTempFileURL: async ({ fileList }) => ({ fileList: [{ tempFileURL: 'https://tmp/' + fileList[0].fileID }] }),
  deleteFile: async (a) => { calls.push(['delete', a.fileList[0]]); return {}; }
};
let polls = 0;
class FakeClient {
  async SentenceRecognition(req) { calls.push(['sentence', req.EngSerViceType, req.SourceType, req.Url, req.HotwordId]); return { Result: '你好世界' }; }
  async CreateRecTask(req) { calls.push(['task', req.EngineModelType, req.Url]); return { Data: { TaskId: 7 } }; }
  async DescribeTaskStatus() { polls++; return polls < 2 ? { Data: { Status: 1 } } : { Data: { Status: 2, Result: '[0:0.0,0:1.0]  大模型结果\n' } }; }
}
const orig = Module._load;
Module._load = function (name, ...rest) {
  if (name === 'wx-server-sdk') return fakeCloud;
  if (name === 'tencentcloud-sdk-nodejs-asr') return { asr: { v20190614: { Client: FakeClient } } };
  return orig.call(this, name, ...rest);
};
const { main } = require('../cloudfunctions/asr/index.js');
(async () => {
  let r = await main({ fileID: 'f1', durationMs: 5000, engine: '16k_zh' });
  assert.strictEqual(r.ok, false); assert.match(r.error, /密钥/);
  process.env.TENCENTCLOUD_SECRETID = 'id'; process.env.TENCENTCLOUD_SECRETKEY = 'key';
  // 短录音 + 通用引擎：同步一句话识别，传 URL 不下载
  r = await main({ fileID: 'f2', durationMs: 5000, engine: '16k_zh', hotwordId: 'hw' });
  assert.deepStrictEqual([r.ok, r.done, r.text], [true, true, '你好世界']);
  // 大模型：建任务立即返回
  r = await main({ fileID: 'f3', durationMs: 5000, engine: '16k_zh_en_2.0' });
  assert.deepStrictEqual([r.ok, r.done, r.taskId], [true, false, 7]);
  r = await main({ action: 'query', taskId: 7, fileID: 'f3' });
  assert.deepStrictEqual([r.ok, r.done], [true, false]);
  r = await main({ action: 'query', taskId: 7, fileID: 'f3' });
  assert.deepStrictEqual([r.ok, r.done, r.text], [true, true, '大模型结果']);
  // 长录音 + 通用引擎：走异步任务
  r = await main({ fileID: 'f4', durationMs: 120000, engine: '16k_zh' });
  assert.strictEqual(r.taskId, 7);
  // 非法引擎：拒绝并删除文件
  r = await main({ fileID: 'f5', engine: 'evil' });
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(calls.filter(c => c[0] === 'delete').map(c => c[1]), ['f1', 'f2', 'f3', 'f5']);
  assert.deepStrictEqual(calls.filter(c => c[0] !== 'delete'), [
    ['sentence', '16k_zh', 0, 'https://tmp/f2', 'hw'], ['task', '16k_zh_en_2.0', 'https://tmp/f3'], ['task', '16k_zh', 'https://tmp/f4']]);
  console.log('asr cloud function mock tests passed');
})().catch(e => { console.error(e); process.exit(1); });
