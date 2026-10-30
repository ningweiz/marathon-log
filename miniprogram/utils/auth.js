/**
 * 身份与登录态
 * ------------------------------------------------------------------
 * 只保留一层身份：微信身份。
 *
 *   · 调云函数拿 openid 建档，不需要用户点任何按钮，打开就有。
 *   · 数据挂在这个微信号下面：换手机、清缓存、重装微信，用同一个微信
 *     打开记录就回来。
 *   · 不收集手机号、不要验证码、不存任何能识别到人的信息。
 *
 * 没配云开发时整层降级为「纯本地模式」，功能照常用，只是换设备要手动导出。
 * ------------------------------------------------------------------
 */
const cloud = require('./cloud');
const config = require('../config');

const KEY = 'marathon_auth_v1';
// 用户对「登录」做过的选择（'1' = 已在某处登录过，'skip' = 明确说过先不用）
const BOUND_KEY = 'marathon_bound_v1';
// 「先不用」的时间戳：只有静默期，不是永久闭嘴
const SKIP_AT_KEY = 'marathon_bind_skip_at_v1';
// 静默期：点过「先不用」后 7 天内不再提，过了再温和提醒一次
const SKIP_QUIET_MS = 7 * 24 * 60 * 60 * 1000;

const state = {
  ready: false,
  cloudEnabled: false,
  loggedIn: false,
  openid: '',
  createdAt: 0,
  cloudCount: 0,
  lastSyncAt: 0,
  error: ''
};

const listeners = [];

function userFn() { return config.USER_FUNCTION || 'user'; }

function persist() {
  try {
    wx.setStorageSync(KEY, {
      openid: state.openid,
      createdAt: state.createdAt,
      cloudCount: state.cloudCount,
      lastSyncAt: state.lastSyncAt
    });
  } catch (e) { /* 存储满了也不该崩 */ }
}

function restore() {
  try {
    const v = wx.getStorageSync(KEY);
    if (v && typeof v === 'object') {
      state.openid = v.openid || '';
      state.createdAt = v.createdAt || 0;
      state.cloudCount = v.cloudCount || 0;
      state.lastSyncAt = v.lastSyncAt || 0;
      state.loggedIn = !!state.openid;
    }
  } catch (e) { /* 忽略 */ }
}

function emit() {
  listeners.forEach(function (fn) {
    try { fn(snapshot()); } catch (e) { /* 单个监听出错不影响别人 */ }
  });
}

function snapshot() {
  return {
    ready: state.ready,
    cloudEnabled: state.cloudEnabled,
    loggedIn: state.loggedIn,
    openid: state.openid,
    createdAt: state.createdAt,
    cloudCount: state.cloudCount,
    lastSyncAt: state.lastSyncAt,
    error: state.error,
    bound: isBound(),
    bindSkipped: bindState() === 'skip'
  };
}

/* ============================================================
 * 微信身份
 * ------------------------------------------------------------
 * 只绑微信身份（wx.login + 云函数拿 openid 建档），不碰手机号。
 * 绑完之后：记录挂在这个微信号下面，换手机用同一个微信打开就回来。
 *
 * 登录不再是「进门就得办」的事：首屏不拦人，爱记就记。
 * 只在两个地方出现 ——
 *   · 添加赛事页顶部一条提示（本机数据没备份，点一下就登录）
 *   · 「我的」里的账号卡（随时补登）
 * ============================================================ */

function bindState() {
  try { return wx.getStorageSync(BOUND_KEY) || ''; } catch (e) { return ''; }
}

function isBound() {
  return bindState() === '1';
}

/**
 * 还要不要向用户提登录这件事
 * ------------------------------------------------------------------
 * · 从没做过选择 → 提
 * · 点过「先不用」 → 静默 7 天，之后在添加赛事页再温和提一次
 *   （避免一次手滑就永远看不到登录入口；「我的」页任何时候都能登）
 * · 已登录 → 不提
 */
function needBind() {
  const st = bindState();
  if (st === '1') return false;
  if (st !== 'skip') return true;

  const at = skipAt();
  // 老数据只有 'skip' 没有时间戳：当作早就过期，再提一次
  if (!at) return true;
  return (Date.now() - at) >= SKIP_QUIET_MS;
}

function skipAt() {
  try { return Number(wx.getStorageSync(SKIP_AT_KEY) || 0); } catch (e) { return 0; }
}

/**
 * 添加赛事页要不要弹登录提示条
 * ------------------------------------------------------------------
 * 和 needBind 的区别：needBind 看「绑定过没有」，这里看「现在登录着没有」。
 * 已登录 → 不提；登录态丢了（自动登录失败 / 清了缓存）→ 只要没在
 * 7 天静默期内说过「先不用」，就再提一次 —— 不能因为绑定过就永远闭嘴。
 */
function shouldPromptLogin() {
  if (state.loggedIn) return false;
  return needBind() || bindState() === '1';
}

function markBound(v) {
  try { wx.setStorageSync(BOUND_KEY, v || '1'); } catch (e) { /* 忽略 */ }
}

/**
 * 一键绑定：拿 openid 建档
 * @returns {Promise<{ok:boolean, message?:string, snapshot?:object}>}
 */
function bindWechat() {
  if (!cloud.available()) {
    return Promise.resolve({ ok: false, code: 'LOCAL', message: '现在是本机账本模式，不需要登录' });
  }

  state.cloudEnabled = true;
  return cloud.call(userFn(), { action: 'login' }, 10000).then(function (r) {
    state.ready = true;
    if (r && r.ok) {
      state.loggedIn = true;
      state.openid = r.openid || state.openid;
      state.createdAt = (r.user && r.user.createdAt) || state.createdAt;
      state.cloudCount = Number((r.user && r.user.recordCount) || 0);
      state.error = '';
      persist();
      markBound('1');
      emit();
      return { ok: true, snapshot: snapshot() };
    }

    state.error = (r && r.message) || '微信身份没拿到，检查网络后重试';
    emit();
    return { ok: false, code: r && r.code, message: state.error };
  });
}

/** 用户点了「先不用」：静默 7 天再说，「我的」页仍可随时登录 */
function skipBind() {
  markBound('skip');
  try { wx.setStorageSync(SKIP_AT_KEY, Date.now()); } catch (e) { /* 忽略 */ }
  emit();
}

function listen(fn) {
  if (typeof fn === 'function') listeners.push(fn);
}

/** 身份短码：o8Kd****3fQa，给用户一个「这是我的账号」的可见凭据 */
function shortId(openid) {
  const s = String(openid || '');
  if (s.length < 10) return '';
  return s.slice(0, 4) + '****' + s.slice(-4);
}

/**
 * 启动时调用。先恢复缓存状态（界面不闪），再静默换取云端身份。
 * 永远 resolve，不会因为网络问题卡住启动。
 */
function init() {
  restore();
  state.cloudEnabled = cloud.available();

  if (!state.cloudEnabled) {
    state.ready = true;
    state.loggedIn = false;
    return Promise.resolve(snapshot());
  }

  return cloud.call(userFn(), { action: 'login' }, 8000).then(function (r) {
    state.ready = true;
    if (r && r.ok) {
      state.loggedIn = true;
      state.openid = r.openid || state.openid;
      state.createdAt = (r.user && r.user.createdAt) || state.createdAt;
      state.cloudCount = Number((r.user && r.user.recordCount) || 0);
      state.error = '';
      persist();
      emit();
      return snapshot();
    }

    // 云端暂时不通：有缓存身份就先用着，没有就先当游客
    state.error = (r && r.message) || '云端暂时连不上';
    if (state.openid) state.loggedIn = true;
    emit();
    return snapshot();
  });
}

function isLoggedIn() {
  return !!state.loggedIn;
}

function isCloud() {
  return state.loggedIn && state.cloudEnabled;
}

/**
 * 写操作不再有登录闸门
 * ------------------------------------------------------------------
 * 以前保存记录前会跳一次整屏登录页，不登录就存不下去。
 * 对「想赶紧把昨天那场记下来」的人来说，这是纯粹的阻碍 ——
 * 所以闸门拆了：保存永远直接落本机，登录只作为页顶的一条可选提示。
 * 需要判断要不要提示时用 needBind()。
 * ------------------------------------------------------------------
 */

/** 退出登录：只清身份，本地缓存保留（还能当离线账本用） */
function logout() {
  state.loggedIn = false;
  state.openid = '';
  state.createdAt = 0;
  state.cloudCount = 0;
  state.lastSyncAt = 0;
  try { wx.removeStorageSync(KEY); } catch (e) { /* 忽略 */ }
  emit();
}

function touchSyncAt(ts) {
  state.lastSyncAt = ts || Date.now();
  persist();
  emit();
}

/**
 * 同步引擎回写云端条数
 * 每次推/拉成功都更新，「云端记录 N」跟着实时变 ——
 * 以前这个数只在登录那一刻定死，推完也不动，看起来就像「没同步上」。
 */
function setCloudCount(n) {
  const v = Math.max(0, Number(n) || 0);
  if (v === state.cloudCount) return;
  state.cloudCount = v;
  persist();
  emit();
}

module.exports = {
  state: state,
  snapshot: snapshot,
  init: init,
  isLoggedIn: isLoggedIn,
  isCloud: isCloud,
  logout: logout,
  listen: listen,
  shortId: shortId,
  touchSyncAt: touchSyncAt,
  setCloudCount: setCloudCount,
  // 微信登录
  isBound: isBound,
  needBind: needBind,
  shouldPromptLogin: shouldPromptLogin,
  bindWechat: bindWechat,
  skipBind: skipBind
};
