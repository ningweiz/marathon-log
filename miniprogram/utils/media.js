/**
 * 证书与照片
 * ------------------------------------------------------------------
 * 一场比赛跑完，真正想留住的其实是三样东西：成绩、证书、照片。
 * 成绩已经进账本了，这里补上后两样的收纳。
 *
 * 存在哪：
 *   配了云开发 → 传到云存储，记录里只存 fileID（几十字节），
 *               换手机、清缓存都能拿回来（跟成绩同一条链路）。
 *   没配云开发 → 拷进小程序用户目录，清缓存前一直在，只是换设备要自己导出。
 *
 * 为什么要压缩：一张手机原图 3-5MB，云存储和个人流量都吃不消。
 * 压到 60% 质量，证书上的字依然清楚，体积掉到 200-400KB。
 * ------------------------------------------------------------------
 */
const cloud = require('./cloud');
const privacy = require('./privacy');

const MAX = 9;

/** 是不是云存储地址（本机文件是 wxfile:// 开头或者绝对路径） */
function isCloudFile(f) {
  return /^cloud:\/\//.test(String(f || ''));
}

/** 选图：返回本地临时路径数组，用户取消就返回空数组 */
function pick(count) {
  return new Promise(function (resolve) {
    // 选相册算处理用户信息，先过隐私授权（同意过就不会再弹）
    privacy.ensure().then(function (ok) {
      if (!ok) { privacy.toastDenied(); resolve([]); return; }
      wx.chooseMedia({
        count: Math.max(1, Math.min(MAX, count || MAX)),
        mediaType: ['image'],
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: function (res) {
          const files = (res && res.tempFiles) || [];
          resolve(files.map(function (f) { return f.tempFilePath; }).filter(Boolean));
        },
        fail: function (e) {
          // 用户主动取消是正常操作，安安静静返回就好
          const msg = String((e && e.errMsg) || '');
          if (/cancel|deny/i.test(msg)) { resolve([]); return; }
          // 真机上的「没反应」大多是这里静默挂了（典型：errno 112，
          // 后台《用户隐私保护指引》还没配置或没勾「相册」权限）。
          // 至少要让用户看见失败，并把现场留给「复制诊断信息」。
          try { require('./diag').record('chooseMedia', e || '选图失败'); } catch (err) { /* 忽略 */ }
          if (/privacy|112/i.test(msg)) {
            wx.showToast({ title: '暂时选不了图片：小程序的隐私授权还没配置生效，稍后再试', icon: 'none', duration: 3000 });
          } else {
            wx.showToast({ title: '相册没打开，请检查权限后重试', icon: 'none', duration: 2600 });
          }
          resolve([]);
        }
      });
    });
  });
}

/** 压一张，失败就用原图（别因为压缩把用户卡住） */
function compress(path) {
  return new Promise(function (resolve) {
    if (!wx.compressImage) { resolve(path); return; }
    wx.compressImage({
      src: path,
      quality: 60,
      success: function (r) { resolve(r.tempFilePath || path); },
      fail: function () { resolve(path); }
    });
  });
}

/** 存一张：云端返回 fileID，本机返回用户目录路径 */
function store(path, recordId, index) {
  if (cloud.available() && wx.cloud && wx.cloud.uploadFile) {
    const ext = (String(path).match(/\.[a-zA-Z0-9]+$/) || ['.jpg'])[0];
    const cloudPath = 'cert/' + recordId + '/' + Date.now() + '_' + index + ext;
    return wx.cloud.uploadFile({ cloudPath: cloudPath, filePath: path })
      .then(function (r) { return (r && r.fileID) || ''; })
      .catch(function () { return ''; });
  }

  // 本机模式：拷到用户目录，别用临时文件（临时文件重启就没了）
  return new Promise(function (resolve) {
    try {
      const fs = wx.getFileSystemManager();
      const dest = wx.env.USER_DATA_PATH + '/cert_' + recordId + '_' + Date.now() + '_' + index + '.jpg';
      fs.copyFile({
        srcPath: path,
        destPath: dest,
        success: function () { resolve(dest); },
        fail: function () { resolve(''); }
      });
    } catch (e) { resolve(''); }
  });
}

/**
 * 批量加入：压缩 → 上传，串行跑，避免一次并发 9 个请求把手机拖住
 * @returns {Promise<{added: string[], failed: number}>}
 */
function add(paths, recordId) {
  const list = (paths || []).slice(0, MAX);
  const added = [];
  let failed = 0;
  let i = 0;

  function next() {
    if (i >= list.length) return Promise.resolve({ added: added, failed: failed });
    const idx = i++;
    return compress(list[idx])
      .then(function (p) { return store(p, recordId, idx); })
      .then(function (f) {
        if (f) added.push(f);
        else failed++;
        return next();
      });
  }

  return next();
}

/** 删一张：云端顺手清掉，本机文件也删掉；失败不拦人 */
function removeOne(file) {
  if (!file) return Promise.resolve();
  if (isCloudFile(file)) {
    if (wx.cloud && wx.cloud.deleteFile) {
      return wx.cloud.deleteFile({ fileList: [file] }).catch(function () { }).then(function () { });
    }
    return Promise.resolve();
  }
  return new Promise(function (resolve) {
    try {
      wx.getFileSystemManager().unlink({ filePath: file, success: resolve, fail: resolve });
    } catch (e) { resolve(); }
  });
}

/** 预览：小程序 image / previewImage 都直接认 cloud:// 地址 */
function preview(list, current) {
  if (!list || !list.length) return;
  wx.previewImage({ urls: list, current: current || list[0] });
}

/* ============================================================
 * 照片跨模式迁移
 * ------------------------------------------------------------
 * 场景：用户一开始选「先不登录，用本机账本」，存了几张证书照片；
 *       后来在「我的」里补绑了微信。
 * 问题：那几张图还在本机 USER_DATA_PATH，只有新加的图才走云上传，
 *       换手机时记录回来了、照片没了。
 * 做法：把记录里所有非 cloud:// 的照片批量传上云，回写 fileID。
 *
 * 几条硬约束：
 *   · 幂等：已经是 cloud:// 的直接跳过，重复调用无害
 *   · 不删任何东西：本机文件找不到就跳过并计数，绝不把 photos 里的项清掉
 *     （误判一次就是永久丢图，宁可留个失效路径让详情页兜底）
 *   · 串行上传：一次并发十几张会把手机和云存储都拖住
 *   · 失败不抛错：返回统计结果，调用方自己决定要不要提示
 * ============================================================ */

/** 非云存储地址（本机临时文件、USER_DATA_PATH、旧版 wxfile://） */
function isLocalFile(f) {
  return !!f && !isCloudFile(f);
}

/** 本机文件还在不在（换手机后这些路径一定失效） */
function exists(path) {
  return new Promise(function (resolve) {
    try {
      wx.getFileSystemManager().access({
        path: path,
        success: function () { resolve(true); },
        fail: function () { resolve(false); }
      });
    } catch (e) { resolve(false); }
  });
}

/** 单张上传，失败返回空串 */
function uploadToCloud(path, recordId, seq) {
  const ext = (String(path).match(/\.[a-zA-Z0-9]+$/) || ['.jpg'])[0];
  const cloudPath = 'cert/' + recordId + '/m' + Date.now() + '_' + seq + ext;
  return wx.cloud.uploadFile({ cloudPath: cloudPath, filePath: path })
    .then(function (r) { return (r && r.fileID) || ''; })
    .catch(function () { return ''; });
}

/**
 * 把本机照片迁到云存储
 * @param {Array<{id:string, photos:Array}>} records 记录列表（只用到 id 和 photos）
 * @param {Function} onTick 可选，每处理一张回调 (done, total)
 * @returns {Promise<{ok:boolean, reason?:string, uploaded:number, missing:number, total:number, changed:Array<{id,photos}>}>}
 */
function migratePhotos(records, onTick) {
  const list = Array.isArray(records) ? records : [];
  const idle = { ok: true, uploaded: 0, missing: 0, total: 0, changed: [] };

  // 只有在云开发可用时才谈得上迁移
  if (!cloud.available() || !wx.cloud || !wx.cloud.uploadFile) {
    return Promise.resolve({ ok: false, reason: 'local', uploaded: 0, missing: 0, total: 0, changed: [] });
  }

  // 收集待迁的每一张（记下它在哪条记录的第几位）
  const jobs = [];
  list.forEach(function (r) {
    const ps = Array.isArray(r && r.photos) ? r.photos : [];
    ps.forEach(function (p, i) {
      if (isLocalFile(p)) jobs.push({ id: r.id, index: i, path: p, photos: ps });
    });
  });

  if (!jobs.length) return Promise.resolve(idle);

  const changed = {};   // id -> 新的 photos 数组
  let uploaded = 0;
  let missing = 0;
  let i = 0;

  function step() {
    if (i >= jobs.length) {
      return Promise.resolve({
        ok: true,
        uploaded: uploaded,
        missing: missing,
        total: jobs.length,
        changed: Object.keys(changed).map(function (id) {
          return { id: id, photos: changed[id] };
        })
      });
    }

    const job = jobs[i++];

    return exists(job.path)
      .then(function (there) {
        if (!there) { missing++; return ''; }   // 文件早没了，跳过但不删引用
        return uploadToCloud(job.path, job.id, job.index);
      })
      .then(function (fileID) {
        if (fileID) {
          uploaded++;
          if (!changed[job.id]) changed[job.id] = job.photos.slice();
          changed[job.id][job.index] = fileID;
        }
        // 上传失败就保持原值，不删也不改
        if (typeof onTick === 'function') {
          try { onTick(uploaded + missing, jobs.length); } catch (e) { /* 回调出错不影响迁移 */ }
        }
        return step();
      });
  }

  return step();
}

module.exports = { MAX, isCloudFile, isLocalFile, pick, compress, add, removeOne, preview, migratePhotos };
