const config = require('../config');

function cloudReady() {
  return !!(config.CLOUD_ENV && wx.cloud && getApp().globalData.cloudReady);
}

// 上传本地文件到云存储，返回 fileID。云函数用完即删，不长期保存。
function upload(localPath, prefix) {
  const ext = (localPath.match(/\.(\w+)$/) || [])[1] || 'bin';
  const cloudPath = `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  return wx.cloud.uploadFile({ cloudPath, filePath: localPath }).then(r => r.fileID);
}

function call(name, data) {
  return wx.cloud.callFunction({ name, data }).then(r => {
    const out = r.result || {};
    if (!out.ok) throw new Error(out.error || '云函数返回失败');
    return out;
  });
}

module.exports = { cloudReady, upload, call };
