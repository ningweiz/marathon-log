/**
 * 成绩截图识别（可选能力）
 * ------------------------------------------------------------------
 * 解决的事：一个跑了十年的老跑者，几十场成绩只存在「成绩证书截图」里，
 * 没有文本可以复制。让他一场一场抄，推广时没人愿意干。
 *
 * 两条路，代码都走同一个出口（得到一段文字 -> 交给证书解析器）：
 *
 *   A. 一键识别（本文件）
 *      选最多 9 张图 -> 上传云存储 -> 云函数调腾讯云 OCR -> 返回文字
 *      需要：开通云开发 + 部署 cloudfunctions/ocr + 配腾讯云密钥
 *      成本：腾讯云通用印刷体高精度版每月 1000 次免费，跑团规模基本不花钱
 *
 *   B. 微信自带「提取文字」（零配置，永远可用）
 *      长按图片 -> 提取文字 -> 复制 -> 粘到导入页
 *      识别率是微信自己的，比任何第三方都稳，只是每条要多点两下
 *
 * 没配置 A 的时候不报错、不隐藏入口，而是引导到 B。
 * ------------------------------------------------------------------
 */

const config = require('../config');
const privacy = require('./privacy');

let cloudInited = false;

function ensureCloud() {
  if (cloudInited) return true;
  if (!config.CLOUD_ENV || !wx.cloud) return false;
  try {
    wx.cloud.init({ env: config.CLOUD_ENV, traceUser: true });
    cloudInited = true;
  } catch (e) {
    console.warn('云开发初始化失败', e);
    return false;
  }
  return true;
}

/** 一键识别是否可用（配了云开发环境就有） */
function ready() {
  return !!(config.CLOUD_ENV && wx.cloud && typeof wx.cloud.callFunction === 'function');
}

/** 压缩到长边 1600，够 OCR 认字，又能省一半流量和时间 */
function compress(path) {
  return new Promise(function (resolve) {
    if (!wx.compressImage) { resolve(path); return; }
    wx.compressImage({
      src: path,
      quality: 80,
      compressedWidth: 1600,
      success: function (r) { resolve(r.tempFilePath || path); },
      fail: function () { resolve(path); }
    });
  });
}

function extOf(path) {
  const m = String(path || '').match(/\.(jpe?g|png|webp|bmp)$/i);
  return m ? '.' + m[1].toLowerCase() : '.jpg';
}

function uploadOne(path, idx) {
  return compress(path).then(function (p) {
    return wx.cloud.uploadFile({
      cloudPath: 'ocr-tmp/' + Date.now() + '-' + idx + extOf(p),
      filePath: p
    });
  });
}

function removeOne(fileID) {
  if (!fileID) return;
  try {
    wx.cloud.deleteFile({ fileList: [fileID] }).catch(function () {});
  } catch (e) {}
}

/**
 * 识别多张图
 * @param {string[]} paths 本地临时文件路径
 * @param {(done:number,total:number)=>void} onProgress
 * @returns {Promise<{ok:boolean, reason?:string, texts:string[], errors:string[]}>}
 */
function recognize(paths, onProgress) {
  return new Promise(function (resolve) {
    if (!paths || !paths.length) {
      resolve({ ok: false, reason: 'empty', texts: [], errors: [] });
      return;
    }
    if (!ready()) {
      resolve({ ok: false, reason: 'not-configured', texts: [], errors: [] });
      return;
    }
    if (!ensureCloud()) {
      resolve({ ok: false, reason: 'cloud-init-failed', texts: [], errors: [] });
      return;
    }

    const name = config.OCR_FUNCTION || 'ocr';
    const texts = [];
    const errors = [];
    let i = 0;

    function step() {
      if (i >= paths.length) {
        resolve({ ok: texts.length > 0, texts: texts, errors: errors });
        return;
      }
      const idx = i;
      i++;
      if (onProgress) onProgress(idx, paths.length);

      let fileID = '';
      uploadOne(paths[idx], idx)
        .then(function (up) {
          fileID = up && up.fileID;
          return wx.cloud.callFunction({ name: name, data: { fileID: fileID } });
        })
        .then(function (res) {
          const r = res && res.result;
          if (r && r.ok && r.text) {
            texts.push(r.text);
          } else {
            errors.push((r && r.message) || '识别失败');
          }
          removeOne(fileID);
          step();
        })
        .catch(function (e) {
          const msg = (e && (e.errMsg || e.message)) || '';
          // 云函数不存在是最常见的失败：给一句能看懂的话
          errors.push(/not found|FUNCTION_NOT_FOUND|-501000/i.test(msg) ? '云函数还没部署' : '网络或识别出错');
          removeOne(fileID);
          step();
        });
    }

    step();
  });
}

/** 选图（相册 / 拍照，最多 9 张） */
function chooseImages() {
  return new Promise(function (resolve) {
    if (!wx.chooseMedia) {
      resolve({ ok: false, reason: 'unsupported', paths: [] });
      return;
    }
    privacy.ensure().then(function (ok) {
      if (!ok) {
        privacy.toastDenied();
        resolve({ ok: false, reason: 'cancel', paths: [] });
        return;
      }
      wx.chooseMedia({
        count: 9,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
        success: function (res) {
          const paths = (res.tempFiles || []).map(function (f) { return f.tempFilePath; });
          resolve({ ok: paths.length > 0, paths: paths });
        },
        fail: function () { resolve({ ok: false, reason: 'cancel', paths: [] }); }
      });
    });
  });
}

module.exports = { ready, recognize, chooseImages };
