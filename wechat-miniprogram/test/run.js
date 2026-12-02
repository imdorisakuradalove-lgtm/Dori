// 纯函数测试：node test/run.js
const assert = require('assert');
const { pickMode, extractText } = require('../cloudfunctions/asr/lib');
const { toUnit, frameToView, fitSize } = require('../miniprogram/utils/faceGeom');

assert.strictEqual(pickMode(10000, false), 'sentence');
assert.strictEqual(pickMode(15000, false), 'sentence');
assert.strictEqual(pickMode(30000, false), 'file');
assert.strictEqual(pickMode(61000, false), 'file');
assert.strictEqual(pickMode(5000, true), 'file');
assert.strictEqual(pickMode(undefined, false), 'file');
assert.strictEqual(extractText('[0:0.020,0:2.500]  你好世界\n[0:2.5,0:5.1]  第二句\n'), '你好世界\n第二句');
assert.strictEqual(extractText(''), '');

assert.deepStrictEqual(toUnit({ origin: { x: 0.1, y: 0.2 }, size: { width: 0.3, height: 0.4 } }, 100, 200), { x: 0.1, y: 0.2, w: 0.3, h: 0.4 });
assert.deepStrictEqual(toUnit({ origin: { x: 10, y: 20 }, size: { width: 30, height: 40 } }, 100, 200), { x: 0.1, y: 0.1, w: 0.3, h: 0.2 });
// 帧 300x400 铺到 300x400 视图，不裁剪
assert.deepStrictEqual(frameToView({ x: 0.1, y: 0.1, w: 0.5, h: 0.5 }, 300, 400, 300, 400, false), { l: 30, t: 40, w: 150, h: 200 });
// 镜像
assert.deepStrictEqual(frameToView({ x: 0.1, y: 0.1, w: 0.5, h: 0.5 }, 300, 400, 300, 400, true), { l: 120, t: 40, w: 150, h: 200 });
// 宽帧铺到竖视图：按高放大，左右裁
const r = frameToView({ x: 0.5, y: 0, w: 0, h: 1 }, 400, 300, 300, 400, false);
assert.strictEqual(r.l, 150); // 帧中心对准视图中心 assert.strictEqual(r.h, 400);
assert.deepStrictEqual(fitSize(1280, 960, 640), { w: 640, h: 480 });
assert.deepStrictEqual(fitSize(320, 240, 640), { w: 320, h: 240 });
console.log('all tests passed');
