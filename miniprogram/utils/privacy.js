/**
 * 隐私保护指引
 * ------------------------------------------------------------------
 * 小程序调这些接口算「处理用户信息」，微信要求先让用户同意《隐私保护指引》：
 *   · 选相册 / 拍照        wx.chooseMedia          （证书照片、成绩截图）
 *   · 选聊天里的文件        wx.chooseMessageFile    （导入 CSV）
 *   · 读剪贴板             wx.getClipboardData     （粘贴成绩）
 *   · 写剪贴板             wx.setClipboardData     （导出 CSV、复制诊断）
 *   · 保存到相册           wx.saveImageToPhotosAlbum（徽章海报）
 *
 * 后台没配指引时，上面这些在真机直接失败（errno 112 → 用户点「加照片」没反应）。
 * 所以调用前统一走 ensure()：
 *   · 已经同意过   → 直接放行，没有弹窗，开销可忽略
 *   · 还没同意     → 拉起微信官方隐私弹窗（不用自己画界面）
 *   · 用户点拒绝   → 返回 false，调用方给一句人话提示
 *   · 后台没配指引 → 也返回 true（让接口按老逻辑跑，不把功能锁死）
 * ------------------------------------------------------------------
 */

/** 基础库够不够（2.32.3+ 才有隐私相关 API） */
function supported() {
  return typeof wx.requirePrivacyAuthorize === 'function';
}

/**
 * 确保用户已同意隐私指引
 * @returns {Promise<boolean>} 能不能继续
 */
function ensure() {
  return new Promise(function (resolve) {
    if (!supported()) { resolve(true); return; }
    wx.requirePrivacyAuthorize({
      success: function () { resolve(true); },
      fail: function (e) {
        const msg = String((e && e.errMsg) || e || '');
        // 明确是「用户不想同意」→ 拦（三种措辞都见过：cancel / deny / not authorized）
        if (/cancel|deny|denied|not authorized|not agree/i.test(msg)) {
          resolve(false);
          return;
        }
        // 其余多半是后台还没配指引、接口未在指引里声明这类环境问题。
        // 这种情况下放行（让接口按老逻辑跑），否则会变成永远点不通的死按钮。
        resolve(true);
      }
    });
  });
}

/** 不同意时统一的一句话（别让用户猜为什么没反应） */
function toastDenied() {
  wx.showToast({ title: '需要同意隐私保护指引才能继续', icon: 'none', duration: 2200 });
}

/** 打开微信官方的《隐私保护指引》页面（「我的」页留了入口） */
function openContract() {
  if (typeof wx.openPrivacyContract === 'function') {
    wx.openPrivacyContract({
      fail: function () {
        wx.showToast({ title: '暂时打不开，可在右上角「···」→ 关于里查看', icon: 'none' });
      }
    });
    return;
  }
  wx.showToast({ title: '当前微信版本不支持，可在右上角「···」→ 关于里查看', icon: 'none' });
}

module.exports = { supported, ensure, toastDenied, openContract };
