/**
 * 注销账号（彻底删除数据）
 * ------------------------------------------------------------------
 * 为什么要单独一个模块：这是唯一一个「不可逆」的操作，链路长且顺序敏感，
 * 散在页面里最容易写错。这里把它收成一条可测试的流程。
 *
 * 顺序是刻意的，两步都不能换：
 *   1. 先删云端（数据文档 → 用户档案 → 云存储照片）
 *   2. 云端确认删干净了，才清本机
 *
 * 反过来做的话，一旦云端那步失败，用户看到的是「本机空了、云端还在」，
 * 下次打开数据又全回来 —— 比删不掉更让人崩溃。所以云端失败就整体中止，
 * 本机一个字节都不动，并如实告诉用户「没删成，重试」。
 *
 * 关于「微信身份删不掉」这件事，文案里必须说清：
 *   openid 由微信提供，小程序没有能力注销它。这里删的是你录入的全部数据
 *   和云端档案；下次打开会按新用户重新建档（同一个微信号）。
 *   骗用户说「账号已彻底注销」是不诚实的。
 * ------------------------------------------------------------------
 */
const cloud = require('./cloud');
const config = require('../config');
const store = require('./store');
const sync = require('./sync');
const auth = require('./auth');

/**
 * 注销时要保留的本机键
 * 判据是「里面有没有用户自己产生的内容」，不是「有没有用」。
 */
const KEEP = {
  'marathon_race_lib_v1': 1,      // 赛事库缓存，公共数据
  'marathon_race_check_v1': 1,    // 上次检查赛事库更新的时间
  'marathon_route_synced_v1': 1,  // 路书跟着哪个赛事库版本对齐过
  'marathon_onboard_v1': 1,       // 首启引导看过没（纯界面偏好）
  'marathon_intro_v1': 1,         // 历史键（旧版整屏身份页）：留着，别让老用户升级后当脏数据
  'marathon_bound_v1': 1          // 用户对登录做过的选择：清了又会冒登录提示，属于界面偏好
};

function userFn() { return config.USER_FUNCTION || 'user'; }

/** 把数组切成每 n 个一组（云存储一次最多删 50 个） */
function chunk(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

/** 删云存储文件。失败的也往下走——文件删不掉不该卡住「注销」这件事 */
function deleteCloudFiles(ids) {
  return new Promise(function (resolve) {
    if (!ids.length || !wx.cloud || typeof wx.cloud.deleteFile !== 'function') {
      resolve(0);
      return;
    }
    const groups = chunk(ids, 50);
    let i = 0;
    let done = 0;

    function next() {
      if (i >= groups.length) { resolve(done); return; }
      const g = groups[i++];
      wx.cloud.deleteFile({
        fileList: g,
        success: function (r) {
          // 有的 fileID 可能早就失效了，只数真正删掉的
          const list = (r && r.fileList) || [];
          let ok = 0;
          list.forEach(function (f) {
            if (f && f.status === 0) ok++;
          });
          done += ok || 0;
          next();
        },
        fail: function () { next(); }
      });
    }
    next();
  });
}

/** 删本机文件（本机模式存下来的照片） */
function deleteLocalFiles(paths) {
  if (!paths.length || !wx.getFileSystemManager) return;
  const fs = wx.getFileSystemManager();
  paths.forEach(function (p) {
    try {
      fs.unlink({ filePath: p, success: function () { }, fail: function () { } });
    } catch (e) { /* 文件早没了也不算错 */ }
  });
}

/**
 * 清本机里所有「用户产生的内容」
 * 用前缀扫描而不是写死一串键名 —— 以后新加的本机键会自动被清掉，
 * 不会因为漏写一个就留下半截数据。
 */
function wipeLocalKeys() {
  const removed = [];
  let keys = [];
  try {
    const info = wx.getStorageInfoSync();
    keys = (info && info.keys) || [];
  } catch (e) { return removed; }

  keys.forEach(function (k) {
    const key = String(k);
    if (key.indexOf('marathon_') !== 0) return;
    if (KEEP[key]) return;
    try {
      wx.removeStorageSync(key);
      removed.push(key);
    } catch (e) { /* 单个失败不影响其它 */ }
  });
  return removed;
}

/**
 * 注销：删云端 → 删云照片 → 清本机
 * @returns {Promise<{ok:boolean, photos:number, keys:string[]}>}
 */
function purgeAll() {
  return new Promise(function (resolve, reject) {
    const photos = [];
    store.all().forEach(function (r) {
      (r.photos || []).forEach(function (f) {
        if (f) photos.push(String(f));
      });
    });

    const cloudIds = photos.filter(function (f) { return f.indexOf('cloud://') === 0; });
    const localIds = photos.filter(function (f) { return f.indexOf('cloud://') !== 0; });

    const step = cloud.available()
      ? cloud.call(userFn(), { action: 'purge' }, 15000)
      : Promise.resolve({ ok: true, local: true });

    step.then(function (r) {
      if (!r || !r.ok) {
        throw new Error((r && r.message) || '云端没删成功，请连上网再试一次');
      }
      return deleteCloudFiles(cloudIds);
    }).then(function () {
      deleteLocalFiles(localIds);

      const removed = wipeLocalKeys();
      wipeMemState();

      // 清完还要把「示例数据已灌过」的标记补回去：
      // 否则下次启动 store.init() 看到空数据，又会塞 16 条示例进来，
      // 用户会以为「注销没生效」。
      try { store.markSeeded(); } catch (e) { /* 忽略 */ }

      resolve({ ok: true, photos: cloudIds.length + localIds.length, keys: removed });
    }).catch(function (e) {
      reject(e instanceof Error ? e : new Error(String(e)));
    });
  });
}

/** 把内存里的身份/同步状态也归零，避免当前这次运行还拿着旧状态 */
function wipeMemState() {
  sync.reset();
  auth.logout();
}

/** 当前有没有云端数据可删（决定文案是「连同云端」还是「只清本机」） */
function hasCloud() {
  return cloud.available() && auth.isLoggedIn();
}

/** 要被删掉的东西清点一遍，给确认弹窗用 */
function summary() {
  const list = store.all();
  let photos = 0;
  list.forEach(function (r) { photos += (r.photos || []).length; });
  return {
    records: list.length,
    photos: photos,
    marks: store.countRaceMarks ? store.countRaceMarks() : 0,
    overrides: store.countRouteOverrides ? store.countRouteOverrides() : 0
  };
}

module.exports = { purgeAll, summary, hasCloud, deleteCloudFiles, wipeLocalKeys, KEEP };
