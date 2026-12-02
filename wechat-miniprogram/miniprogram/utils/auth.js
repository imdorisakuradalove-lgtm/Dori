// 申请麦克风/摄像头权限。用户拒绝过一次后 wx.authorize 不再弹窗，只能引导去设置页。
function ensureScope(scope, label) {
  return new Promise((resolve, reject) => {
    wx.getSetting({
      success(res) {
        const state = res.authSetting[scope];
        if (state === true) return resolve();
        if (state === false) {
          wx.showModal({
            title: `需要${label}权限`,
            content: `你之前拒绝了${label}权限，请在设置里打开后再试。`,
            confirmText: '去设置',
            success(m) {
              if (!m.confirm) return reject(new Error(`未授权${label}`));
              wx.openSetting({
                success(s) { s.authSetting[scope] ? resolve() : reject(new Error(`未授权${label}`)); },
                fail: () => reject(new Error(`未授权${label}`))
              });
            }
          });
          return;
        }
        wx.authorize({ scope, success: () => resolve(), fail: () => reject(new Error(`未授权${label}`)) });
      },
      fail: reject
    });
  });
}

module.exports = { ensureScope };
