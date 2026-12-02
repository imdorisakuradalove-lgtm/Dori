const config = require('../../config');
const { ensureScope } = require('../../utils/auth');
const { cloudReady, upload, call } = require('../../utils/cloud');
const { toUnit, frameToView, fitSize } = require('../../utils/faceGeom');

const DETECT_INTERVAL_MS = 150; // 实时模式每 150ms 送一帧，够流畅又不太耗电

Page({
  data: {
    supported: true, mode: 'live', camOn: false, position: 'front',
    camH: 0, boxes: [], fps: 0, error: '',
    photoW: 300, photoH: 300, photoMsg: '',
    compareEnabled: !!config.ENABLE_FACE_COMPARE, cmpA: '', cmpB: '', comparing: false, cmpResult: ''
  },

  onLoad() {
    const sys = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    this.viewW = sys.windowWidth - 2 * (sys.windowWidth / 750 * 64); // 减去 .wrap + .card 的左右内边距
    this.setData({ camH: Math.round(this.viewW * 4 / 3), photoW: Math.round(this.viewW) });
    const ok = typeof wx.createVKSession === 'function' && (!wx.isVKSupport || wx.isVKSupport('v1'));
    this.setData({ supported: ok });
  },

  onUnload() { this.stopAll(); },
  onHide() { this.stopLive(); },

  // ---------- VisionKit 会话 ----------
  ensureSession() {
    if (this.session) return Promise.resolve(this.session);
    return new Promise((resolve, reject) => {
      // mode 2 = 主动送帧检测（相机帧或静态图都用 detectFace 送进去）
      const session = wx.createVKSession({ version: 'v1', track: { face: { mode: 2 } } });
      session.on('updateAnchors', anchors => this.onAnchors(anchors || []));
      session.on('removeAnchors', () => this.onAnchors([]));
      session.start(err => {
        if (err) { reject(new Error(`人脸检测初始化失败：${err.errMsg || err}`)); return; }
        this.session = session;
        resolve(session);
      });
    });
  },

  onAnchors(anchors) {
    if (this.pending === 'photo') { this.drawPhotoResult(anchors); return; }
    if (!this.lastFrame) return;
    const { width, height } = this.lastFrame;
    const boxes = anchors.map((a, i) => Object.assign(
      { i },
      frameToView(toUnit(a, width, height), width, height, this.viewW, this.data.camH, this.data.position === 'front')
    ));
    this.frames = (this.frames || 0) + 1;
    this.setData({ boxes });
  },

  // ---------- 实时摄像头 ----------
  async startLive() {
    this.setData({ error: '' });
    try {
      await ensureScope('scope.camera', '摄像头');
      await this.ensureSession();
    } catch (e) { this.setData({ error: e.message }); return; }
    this.setData({ camOn: true }); // 摄像头初始化完成后在 onCamReady 里开始送帧
  },

  onCamReady() {
    if (this.listener || !this.session) return;
    const ctx = wx.createCameraContext();
    let last = 0;
    this.listener = ctx.onCameraFrame(frame => {
      const now = Date.now();
      if (now - last < DETECT_INTERVAL_MS || this.pending === 'photo') return;
      last = now;
      this.lastFrame = { width: frame.width, height: frame.height };
      try {
        this.session.detectFace({
          frameBuffer: frame.data, width: frame.width, height: frame.height,
          scoreThreshold: 0.5, sourceType: 0, modelMode: 1
        });
      } catch (e) { /* 单帧失败忽略，下一帧再试 */ }
    });
    this.listener.start();
    this.fpsTimer = setInterval(() => { this.setData({ fps: this.frames || 0 }); this.frames = 0; }, 1000);
  },

  stopLive() {
    if (this.listener) { try { this.listener.stop(); } catch (e) {} this.listener = null; }
    if (this.fpsTimer) { clearInterval(this.fpsTimer); this.fpsTimer = null; }
    this.setData({ camOn: false, boxes: [], fps: 0 });
  },

  stopAll() {
    this.stopLive();
    if (this.session) { try { this.session.destroy(); } catch (e) {} this.session = null; }
  },

  flip() { this.setData({ position: this.data.position === 'front' ? 'back' : 'front', boxes: [] }); },
  onCamError(e) { this.setData({ error: `摄像头打不开：${e.detail.errMsg || ''}`, camOn: false }); },

  switchMode(e) {
    const m = e.currentTarget.dataset.m;
    if (m === this.data.mode) return;
    if (m === 'photo') this.stopLive();
    this.setData({ mode: m, error: '' });
  },

  // ---------- 静态照片 ----------
  async pickPhoto() {
    this.setData({ error: '', photoMsg: '' });
    let path;
    try {
      const r = await wx.chooseMedia({ count: 1, mediaType: ['image'], sizeType: ['compressed'] });
      path = r.tempFiles[0].tempFilePath;
    } catch (e) { return; } // 用户取消
    try {
      await this.ensureSession();
      const info = await wx.getImageInfo({ src: path });
      const { w, h } = fitSize(info.width, info.height, 640);
      const canvas = await this.getCanvas();
      const dpr = (wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()).pixelRatio;
      const viewW = this.data.photoW;
      const viewH = Math.round(viewW * h / w);
      this.setData({ photoH: viewH });
      // 先在离屏画布按 w×h 取像素给检测；再在可见画布按显示尺寸画图
      const off = wx.createOffscreenCanvas({ type: '2d', width: w, height: h });
      const offCtx = off.getContext('2d');
      const img = await loadImage(off, path);
      offCtx.drawImage(img, 0, 0, w, h);
      const pixels = offCtx.getImageData(0, 0, w, h);

      canvas.width = viewW * dpr; canvas.height = viewH * dpr;
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
      const img2 = await loadImage(canvas, path);
      ctx.drawImage(img2, 0, 0, viewW, viewH);
      this.photo = { ctx, w, h, viewW, viewH };

      this.pending = 'photo';
      this.photoTimeout = setTimeout(() => {
        if (this.pending === 'photo') { this.pending = null; this.setData({ photoMsg: '没有检测到人脸。' }); }
      }, 3000);
      this.session.detectFace({
        frameBuffer: pixels.data.buffer, width: w, height: h,
        scoreThreshold: 0.5, sourceType: 1, modelMode: 2
      });
    } catch (e) {
      this.pending = null;
      this.setData({ error: `照片检测失败：${e.message || e.errMsg || e}` });
    }
  },

  drawPhotoResult(anchors) {
    this.pending = null;
    clearTimeout(this.photoTimeout);
    const p = this.photo;
    if (!p) return;
    const { ctx, w, h, viewW, viewH } = p;
    ctx.lineWidth = 2;
    anchors.forEach(a => {
      const u = toUnit(a, w, h);
      ctx.strokeStyle = '#22c55e';
      ctx.strokeRect(u.x * viewW, u.y * viewH, u.w * viewW, u.h * viewH);
      ctx.fillStyle = '#facc15';
      (a.points || []).forEach(pt => {
        const norm = pt.x <= 1.5 && pt.y <= 1.5;
        const x = norm ? pt.x * viewW : pt.x / w * viewW;
        const y = norm ? pt.y * viewH : pt.y / h * viewH;
        ctx.fillRect(x - 1, y - 1, 2, 2);
      });
    });
    this.setData({ photoMsg: anchors.length ? `检测到 ${anchors.length} 张脸（绿框 + 黄色关键点）` : '没有检测到人脸。' });
  },

  getCanvas() {
    return new Promise((resolve, reject) => {
      wx.createSelectorQuery().in(this).select('#photoCanvas').fields({ node: true }).exec(res => {
        const node = res && res[0] && res[0].node;
        node ? resolve(node) : reject(new Error('画布未就绪'));
      });
    });
  },

  // ---------- 人脸比对（默认关闭） ----------
  async pickCompare(e) {
    const k = e.currentTarget.dataset.k;
    try {
      const r = await wx.chooseMedia({ count: 1, mediaType: ['image'], sizeType: ['compressed'] });
      this.setData({ [k === 'a' ? 'cmpA' : 'cmpB']: r.tempFiles[0].tempFilePath, cmpResult: '' });
    } catch (err) { /* 取消 */ }
  },

  async runCompare() {
    if (!config.ENABLE_FACE_COMPARE) return;
    if (!cloudReady()) { this.setData({ cmpResult: '云开发未配置，无法比对（见 README）。' }); return; }
    const ok = await new Promise(r => wx.showModal({
      title: '上传照片前确认',
      content: '两张照片将上传到腾讯云做人脸比对，比对完成后立即删除，不用于其他用途。是否同意？',
      confirmText: '同意', cancelText: '不同意', success: m => r(m.confirm)
    }));
    if (!ok) return;
    this.setData({ comparing: true, cmpResult: '比对中…' });
    try {
      const [a, b] = await Promise.all([upload(this.data.cmpA, 'face-tmp'), upload(this.data.cmpB, 'face-tmp')]);
      const out = await call('faceCompare', { fileA: a, fileB: b });
      this.setData({ cmpResult: `相似度 ${out.score.toFixed(1)} / 100\n判断：${out.same ? '大概率是同一人' : '大概率不是同一人'}（阈值 ${out.threshold}，仅供参考，不能作为身份证明）` });
    } catch (err) {
      this.setData({ cmpResult: `比对失败：${err.message || err}` });
    } finally {
      this.setData({ comparing: false });
    }
  }
});

function loadImage(canvas, src) {
  return new Promise((resolve, reject) => {
    const img = canvas.createImage();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = src;
  });
}
