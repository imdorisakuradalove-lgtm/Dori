// VisionKit 返回的坐标在不同版本里可能是 0~1 归一化值，也可能是像素值【待真机核实】。
// 这里两种都兼容：值都 ≤1.5 视为归一化。
function toUnit(anchor, frameW, frameH) {
  const o = anchor.origin || { x: 0, y: 0 };
  const s = anchor.size || { width: 0, height: 0 };
  const normalized = Math.max(o.x, o.y, s.width, s.height) <= 1.5;
  if (normalized) return { x: o.x, y: o.y, w: s.width, h: s.height };
  return { x: o.x / frameW, y: o.y / frameH, w: s.width / frameW, h: s.height / frameH };
}

// 相机帧按 cover 方式铺满预览区：等比放大到盖满，居中裁掉多余部分。
// mirror=true 用于前置摄像头（预览是镜像的）。
function frameToView(unit, frameW, frameH, viewW, viewH, mirror) {
  const scale = Math.max(viewW / frameW, viewH / frameH);
  const dispW = frameW * scale;
  const dispH = frameH * scale;
  const offX = (dispW - viewW) / 2;
  const offY = (dispH - viewH) / 2;
  let x = unit.x * dispW - offX;
  const y = unit.y * dispH - offY;
  const w = unit.w * dispW;
  const h = unit.h * dispH;
  if (mirror) x = viewW - x - w;
  return { l: Math.round(x), t: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

// 把图片等比缩到最长边 ≤ maxSide，减少检测耗时
function fitSize(w, h, maxSide) {
  const k = Math.min(1, maxSide / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

module.exports = { toUnit, frameToView, fitSize };
