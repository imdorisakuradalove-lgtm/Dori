// 用假 SDK 跑一遍云函数主流程（不连网、不花钱）：node test/asr-mock.js
const Module = require('module');
const assert = require('assert');
const calls = [];
const fakeCloud = {
  DYNAMIC_CURRENT_ENV: 'x', init() {},
  downloadFile: async () => ({ fileContent: Buffer.from('fake-mp3') }),
  deleteFile: async (a) => { calls.push(['delete', a.fileList[0]]); return {}; }
};
class FakeClient {
  async SentenceRecognition(req) { calls.push(['sentence', req.EngSerViceType, req.HotwordId]); return { Result: '你好世界' }; }
  async CreateRecTask(req) { calls.push(['task', req.EngineModelType]); return { Data: { TaskId: 7 } }; }
  async DescribeTaskStatus() { return { Data: { Status: 2, Result: '[0:0.0,0:1.0]  大模型结果\n' } }; }
}
const orig = Module._load;
Module._load = function (name, ...rest) {
  if (name === 'wx-server-sdk') return fakeCloud;
  if (name === 'tencentcloud-sdk-nodejs-asr') return { asr: { v20190614: { Client: FakeClient } } };
  return orig.call(this, name, ...rest);
};
global.setTimeout = (fn) => { fn(); return 0; }; // 跳过轮询等待
const { main } = require('../cloudfunctions/asr/index.js');
(async () => {
  let r = await main({ fileID: 'f1', durationMs: 5000, engine: '16k_zh' });
  assert.strictEqual(r.ok, false); assert.match(r.error, /密钥/);
  process.env.TENCENTCLOUD_SECRETID = 'id'; process.env.TENCENTCLOUD_SECRETKEY = 'key';
  r = await main({ fileID: 'f2', durationMs: 5000, engine: '16k_zh', hotwordId: 'hw' });
  assert.deepStrictEqual([r.ok, r.text], [true, '你好世界']);
  r = await main({ fileID: 'f3', durationMs: 5000, engine: '16k_zh_en_2.0' });
  assert.deepStrictEqual([r.ok, r.text], [true, '大模型结果']);
  r = await main({ fileID: 'f4', durationMs: 120000, engine: '16k_zh' });
  assert.strictEqual(r.text, '大模型结果');
  r = await main({ fileID: 'f5', engine: 'evil' });
  assert.strictEqual(r.ok, false);
  await new Promise(r => setImmediate(r));
  assert.deepStrictEqual(calls.filter(c => c[0] === 'delete').map(c => c[1]), ['f1', 'f2', 'f3', 'f4']);
  assert.deepStrictEqual(calls.filter(c => c[0] !== 'delete'), [['sentence', '16k_zh', 'hw'], ['task', '16k_zh_en_2.0'], ['task', '16k_zh']]);
  console.log('asr cloud function mock tests passed');
})().catch(e => { console.error(e); process.exit(1); });
