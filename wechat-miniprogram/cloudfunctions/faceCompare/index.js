// 人脸比对（1:1）。默认不部署、前端默认关闭。照片用完即删，不建人脸库。
// 开启前务必读 README“人脸比对”一节：涉及敏感个人信息，需要单独同意，个人主体上架风险高。
const cloud = require('wx-server-sdk');
const tencentcloud = require('tencentcloud-sdk-nodejs-iai');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { fileA, fileB } = event || {};
  if (process.env.ENABLE_FACE_COMPARE !== 'true') return { ok: false, error: '服务端未开启人脸比对' };
  if (!fileA || !fileB) return { ok: false, error: '缺少照片' };
  const { TENCENTCLOUD_SECRETID: secretId, TENCENTCLOUD_SECRETKEY: secretKey } = process.env;
  if (!secretId || !secretKey) return { ok: false, error: '云函数未配置腾讯云密钥' };
  const threshold = Number(process.env.FACE_THRESHOLD || 50); // SDK 文档：3.0 模型 50 分≈误识率万分之一，60 分≈十万分之一
  try {
    const [a, b] = await Promise.all([cloud.downloadFile({ fileID: fileA }), cloud.downloadFile({ fileID: fileB })]);
    const iai = new tencentcloud.iai.v20200303.Client({
      credential: { secretId, secretKey },
      region: process.env.IAI_REGION || 'ap-shanghai'
    });
    const r = await iai.CompareFace({
      ImageA: a.fileContent.toString('base64'),
      ImageB: b.fileContent.toString('base64'),
      FaceModelVersion: '3.0',
      QualityControl: 2 // 中等质量要求：太糊/遮挡的照片直接报错，避免给出误导分数
    });
    return { ok: true, score: r.Score, threshold, same: r.Score >= threshold };
  } catch (e) {
    return { ok: false, error: e.message || String(e) };
  } finally {
    cloud.deleteFile({ fileList: [fileA, fileB] }).catch(() => {});
  }
};
