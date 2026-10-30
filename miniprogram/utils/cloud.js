/**
 * 云开发调用封装
 * ------------------------------------------------------------------
 * 只做三件事：初始化、调函数、把各种失败转成统一结构。
 * 所有方法都返回 Promise，永远 resolve（不 reject），调用方不用写 try/catch。
 *
 * 返回结构统一为：{ ok: true, ...数据 } 或 { ok: false, code, message }
 * code 对照：
 *   NO_CLOUD      没配置环境 ID / 基础库不支持
 *   TIMEOUT       超时
 *   NETWORK       网络失败
 *   NO_ENV        环境 ID 填错 / 没有该环境访问权限
 *   NO_FUNCTION   云函数还没部署
 *   NO_COLLECTION 数据库集合还没建
 *   NO_PERMISSION 云端权限没打开
 *   SERVER        云端异常（透出原始错误，不假装是网络问题）
 * ------------------------------------------------------------------
 */
const config = require('../config');

let inited = false;
let initFailed = '';

/** 是否具备云端能力（只看有没有配环境 ID） */
function available() {
  return !!(config.CLOUD_ENV && String(config.CLOUD_ENV).trim());
}

function envId() {
  return String(config.CLOUD_ENV || '').trim();
}

/** 初始化，只在第一次真正调用时执行 */
function ensure() {
  if (inited) return true;
  if (!available()) { initFailed = 'NO_CLOUD'; return false; }
  if (!wx.cloud) { initFailed = 'NO_CLOUD'; return false; }

  try {
    wx.cloud.init({ env: envId(), traceUser: true });
    inited = true;
    return true;
  } catch (e) {
    initFailed = String((e && e.message) || e);
    return false;
  }
}

/**
 * 把各种失败转成统一结构
 * ------------------------------------------------------------------
 * 关键教训：wx 的 fail errMsg 几乎全都以「xxx:fail」开头，
 * 以前拿 /fail/ 兜底，结果真机上「环境 ID 填错」「云函数没部署」
 * 这类配置问题全被误报成「网络不通」，把人带进沟里。
 *
 * 现在按优先级精确匹配（errCode + errMsg 一起看），都不中的
 * 走 SERVER 分支把原文透出去——宁可显示难看的原始错误，
 * 也不再骗用户「网络不通」。
 */
function normalizeError(e) {
  const msg = String((e && (e.errMsg || e.message)) || e || '');
  const code = String((e && e.errCode) || '');
  const all = msg + ' ' + code;

  if (/timeout|超时/i.test(all)) {
    return { ok: false, code: 'TIMEOUT', message: '网络有点慢，稍后自动重试', raw: msg };
  }
  if (/-404011|function not found|FunctionName|cannot find function|函数不存在/i.test(all)) {
    return {
      ok: false,
      code: 'NO_FUNCTION',
      message: '云函数还没部署：在开发者工具的 cloudfunctions 目录右键「上传并部署」',
      raw: msg
    };
  }
  if (/collection not exists|DATABASE_COLLECTION_NOT_EXIST/i.test(all)) {
    return {
      ok: false,
      code: 'NO_COLLECTION',
      message: '数据库集合还没建，见 DEPLOY.md 的「云端存储」一节',
      raw: msg
    };
  }
  // 环境 ID 填错 / 云开发没开通 / 域名或权限没配好，真机上报错多半长这样
  if (/-501000|invalid env|env check|ENV_NOT_EXIST|INVALID_ENV|envId|environment/i.test(all)) {
    return {
      ok: false,
      code: 'NO_ENV',
      message: '云开发环境没连上：环境 ID 可能填错了，或者这个微信号没有该环境的访问权限',
      raw: msg
    };
  }
  if (/permission|forbidden|403|无权限/i.test(all)) {
    return {
      ok: false,
      code: 'NO_PERMISSION',
      message: '云端权限没打开：检查云函数与数据库的权限设置',
      raw: msg
    };
  }
  // 只有真正像网络问题的才说网络不通（不带裸的 fail 了）
  if (/network|ERR_|socket|abort|request:fail|fail to connect|connect (timeout|refused|ETIMEDOUT)/i.test(all)) {
    return { ok: false, code: 'NETWORK', message: '网络不通，已先存本机', raw: msg };
  }
  const brief = msg.length > 80 ? msg.slice(0, 80) + '…' : msg;
  return { ok: false, code: 'SERVER', message: brief || '云端出错了', raw: msg };
}

/**
 * 调用云函数
 * @param {string} name 云函数名
 * @param {object} data 入参
 * @param {number} timeout 毫秒，默认 12 秒（推送几十条记录也够）
 */
function call(name, data, timeout) {
  return new Promise(function (resolve) {
    if (!ensure()) {
      resolve({
        ok: false,
        code: 'NO_CLOUD',
        message: initFailed === 'NO_CLOUD'
          ? '没配置云开发环境 ID，数据只能存在本机'
          : initFailed
      });
      return;
    }

    let done = false;
    const timer = setTimeout(function () {
      if (done) return;
      done = true;
      resolve({ ok: false, code: 'TIMEOUT', message: '网络有点慢，稍后自动重试' });
    }, timeout || 12000);

    wx.cloud.callFunction({
      name: name,
      data: data || {},
      success: function (res) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        const r = (res && res.result) || {};
        if (r.ok === undefined) {
          resolve({ ok: true, data: r });
        } else {
          resolve(r);
        }
      },
      fail: function (e) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(normalizeError(e));
      }
    });
  });
}

module.exports = {
  available: available,
  envId: envId,
  ensure: ensure,
  call: call
};
