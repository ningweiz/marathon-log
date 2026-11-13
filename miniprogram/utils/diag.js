/**
 * 出错留痕
 * ------------------------------------------------------------------
 * 小程序跑在自己的手机上，一旦线上白屏，用户只能说「打不开」。
 * 这里做一件很小的事：把最近的报错和当时的页面记下来，存在本机。
 *
 * 「我的 → 复制诊断信息」会把这段文本复制到剪贴板，
 * 用户直接发给你，你就能看到是哪一步、什么机、什么基础库挂的。
 *
 * 只存最近 20 条，只在本机，不上云。
 * ------------------------------------------------------------------
 */
const KEY = 'marathon_diag_v1';
const MAX = 20;

function pad(n) {
  return n < 10 ? '0' + n : String(n);
}

function stamp(ts) {
  const d = new Date(ts || Date.now());
  return (d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

/** 当前页面路径（App 里也能调） */
function currentPage() {
  try {
    const pages = getCurrentPages();
    const p = pages && pages.length ? pages[pages.length - 1] : null;
    return (p && p.route) || '';
  } catch (e) { return ''; }
}

/** 记一条。detail 可以是 Error、字符串、任意对象 */
function record(kind, detail) {
  try {
    let msg = '';
    if (detail && detail.message) msg = detail.message;
    else if (detail && detail.errMsg) msg = detail.errMsg;
    else if (typeof detail === 'string') msg = detail;
    else {
      try { msg = JSON.stringify(detail); } catch (e) { msg = String(detail); }
    }

    const list = wx.getStorageSync(KEY) || [];
    list.unshift({
      at: Date.now(),
      kind: kind || 'error',
      page: currentPage(),
      msg: String(msg || '(空)').slice(0, 300)
    });
    wx.setStorageSync(KEY, list.slice(0, MAX));
  } catch (e) { /* 记不下来也不能再抛错 */ }
}

function list() {
  try {
    const v = wx.getStorageSync(KEY);
    return Array.isArray(v) ? v : [];
  } catch (e) { return []; }
}

function clear() {
  try { wx.removeStorageSync(KEY); } catch (e) { /* 忽略 */ }
}

/** 设备 / 基础库 / 小程序版本 */
function env() {
  const out = { sdk: '', version: '', brand: '', model: '', system: '', platform: '' };

  try {
    if (wx.getAppBaseInfo) {
      const a = wx.getAppBaseInfo();
      out.sdk = a.SDKVersion || '';
    }
    if (wx.getDeviceInfo) {
      const d = wx.getDeviceInfo();
      out.brand = d.brand || '';
      out.model = d.model || '';
      out.system = d.system || '';
      out.platform = d.platform || '';
    }
  } catch (e) { /* 新 API 不一定有 */ }

  if (!out.sdk || !out.model) {
    try {
      const s = wx.getSystemInfoSync();
      out.sdk = out.sdk || s.SDKVersion || '';
      out.brand = out.brand || s.brand || '';
      out.model = out.model || s.model || '';
      out.system = out.system || s.system || '';
      out.platform = out.platform || s.platform || '';
    } catch (e) { /* 忽略 */ }
  }

  try {
    const acc = wx.getAccountInfoSync && wx.getAccountInfoSync();
    const mp = (acc && acc.miniProgram) || {};
    out.version = mp.version || (mp.envVersion === 'develop' ? '开发版' : '') || '';
  } catch (e) { /* 忽略 */ }

  return out;
}

/**
 * 生成一段可复制的文本
 * @param {object} extra 页面补的上下文：{ cloud, login, count }
 */
function text(extra) {
  const e = env();
  const x = extra || {};
  const lines = [];

  lines.push('—— 破风册 诊断信息 ——');
  lines.push('时间：' + new Date().toLocaleString('zh-CN'));
  lines.push('版本：' + (e.version || '未知') + '  基础库：' + (e.sdk || '未知'));
  lines.push('设备：' + [e.brand, e.model].filter(Boolean).join(' ') + ' / ' + (e.system || '未知') + ' / ' + (e.platform || ''));
  if (x.cloud || x.login || x.count !== undefined) {
    lines.push('状态：云端' + (x.cloud ? '已开启' : '未开启') + ' · ' + (x.login || '未登录') + (x.count !== undefined ? ' · 记录 ' + x.count + ' 条' : ''));
  }
  lines.push('页面：' + (currentPage() || '未知'));

  const arr = list();
  if (!arr.length) {
    lines.push('最近错误：无');
  } else {
    lines.push('最近错误（' + arr.length + '）：');
    arr.forEach(function (it, i) {
      lines.push((i + 1) + ') ' + stamp(it.at) + ' [' + it.kind + '] ' + (it.page || '-') + ' → ' + it.msg);
    });
  }

  return lines.join('\n');
}

module.exports = { record, list, clear, text, env };
