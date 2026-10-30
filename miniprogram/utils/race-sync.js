/**
 * 赛事库同步
 * ------------------------------------------------------------------
 * 让「赛事库」可以在不发新版小程序的情况下更新：
 *
 *   云端（云数据库 race_lib/latest 或 https JSON）
 *          ↓ 版本更高时覆盖
 *   本地缓存（storage）          ← 上次从云端拉到的，省流量、断网可用
 *          ↓ 版本更高时覆盖
 *   内置赛事库（data/races.js）  ← 兜底，永远可用
 *
 * 判断依据只有 version 字符串：云端比当前高才覆盖，
 * 所以反复拉取不会产生多余写盘，也不会打乱用户已有的记录。
 * ------------------------------------------------------------------
 */

const config = require('../config');
const races = require('../data/races');

const CACHE_KEY = 'marathon_race_lib_v1';
const CHECK_KEY = 'marathon_race_check_v1';

let cloudInited = false;
// 赛事库换版本后的回调（app.js 用来顺手把老记录的路书对齐）
let onChange = null;

function setOnChange(fn) {
  onChange = (typeof fn === 'function') ? fn : null;
}

/** 上次检查云端赛事库的时间（「我的」页展示用） */
function lastCheckAt() {
  try { return Number(wx.getStorageSync(CHECK_KEY)) || 0; } catch (e) { return 0; }
}

function markChecked() {
  try { wx.setStorageSync(CHECK_KEY, Date.now()); } catch (e) { /* 忽略 */ }
}

/** 是否配置了云端（云开发环境 或 静态 JSON 地址） */
function remoteEnabled() {
  return !!((config.CLOUD_ENV && wx.cloud) || config.RACE_LIB_URL);
}

/** 初始化云开发（只初始化一次） */
function ensureCloud() {
  if (cloudInited || !config.CLOUD_ENV || !wx.cloud) return cloudInited;
  try {
    wx.cloud.init({ env: config.CLOUD_ENV, traceUser: true });
    cloudInited = true;
  } catch (e) {
    console.warn('云开发初始化失败', e);
  }
  return cloudInited;
}

/**
 * 应用一份远端数据
 * @param {object} raw 云端文档，形如 { version, updated, races: [], routeHistory: {} }
 * @param {boolean} force 忽略版本号强制覆盖（仅调试用）
 */
function applyRemote(raw, force) {
  const lib = Array.isArray(raw) ? raw[0] : raw;
  if (!lib || !lib.version || !Array.isArray(lib.races) || !lib.races.length) {
    return { ok: false, reason: 'bad-data' };
  }

  const cur = races.getMeta().version;
  if (!force && races.compareVersion(lib.version, cur) <= 0) {
    return { ok: true, applied: false, version: cur, remoteVersion: String(lib.version) };
  }

  const payload = {
    version: String(lib.version),
    updated: lib.updated || '',
    races: lib.races,
    routeHistory: lib.routeHistory || lib.routes || {},
    source: 'cloud'
  };

  if (!races.replaceLibrary(payload)) return { ok: false, reason: 'bad-races' };

  try {
    wx.setStorageSync(CACHE_KEY, payload);
  } catch (e) {
    console.warn('赛事库缓存写入失败（不影响使用）', e);
  }

  return {
    ok: true,
    applied: true,
    version: payload.version,
    updated: payload.updated,
    count: payload.races.length
  };
}

/** 从云数据库拉 */
function fetchByCloud(force) {
  return new Promise(function (resolve) {
    if (!ensureCloud()) {
      resolve({ ok: false, reason: 'cloud-not-ready' });
      return;
    }
    const name = config.RACE_LIB_COLLECTION || 'race_lib';
    wx.cloud.database().collection(name).doc('latest').get()
      .then(function (res) { resolve(applyRemote(res && res.data, force)); })
      .catch(function (e) {
        resolve({
          ok: false,
          reason: 'cloud-failed',
          message: (e && (e.errMsg || e.message)) || '云数据库读取失败'
        });
      });
  });
}

/** 从 https 静态地址拉（不用云开发时的备选方案） */
function fetchByUrl(force) {
  return new Promise(function (resolve) {
    wx.request({
      url: config.RACE_LIB_URL,
      method: 'GET',
      timeout: 8000,
      success: function (res) {
        if (res.statusCode !== 200) {
          resolve({ ok: false, reason: 'http-' + res.statusCode });
          return;
        }
        resolve(applyRemote(res.data, force));
      },
      fail: function () {
        resolve({ ok: false, reason: 'network' });
      }
    });
  });
}

/**
 * 检查更新
 * @param {{force?:boolean}} options
 * @returns {Promise<{ok:boolean, applied?:boolean, version?:string, count?:number, reason?:string}>}
 */
function checkUpdate(options) {
  const force = !!(options && options.force);
  if (config.CLOUD_ENV && wx.cloud) return fetchByCloud(force).then(finishCheck);
  if (config.RACE_LIB_URL) return fetchByUrl(force).then(finishCheck);
  return Promise.resolve({ ok: false, reason: 'disabled' });
}

/** 记下检查时间；换了版本就通知外面（路书自动对齐） */
function finishCheck(res) {
  markChecked();
  if (res && res.ok && res.applied && onChange) {
    try { onChange(res); } catch (e) { /* 回调出错不影响赛事库 */ }
  }
  return res;
}

/** 启动时用缓存兜底（缓存版本要比内置高才用，否则内置更新） */
function loadCache() {
  let cached = null;
  try {
    cached = wx.getStorageSync(CACHE_KEY);
  } catch (e) {
    return false;
  }
  if (!cached || !cached.version || !Array.isArray(cached.races) || !cached.races.length) return false;
  if (races.compareVersion(cached.version, races.getMeta().version) <= 0) return false;

  cached.source = 'cache';
  return races.replaceLibrary(cached);
}

/**
 * 启动时调用：先读本地缓存，再静默检查云端
 * 云端有更新时自动切换，并通知页面刷新
 */
function init() {
  loadCache();
  if (!remoteEnabled()) return;

  checkUpdate().then(function (res) {
    if (res && res.ok && res.applied) {
      try { getApp().touch(); } catch (e) {}
    }
  });
}

module.exports = { init, checkUpdate, loadCache, remoteEnabled, lastCheckAt, setOnChange };
