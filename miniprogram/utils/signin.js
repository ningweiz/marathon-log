/**
 * 微信一键登录（登录 → 对账 → 补传照片）
 * ------------------------------------------------------------------
 * 这套流程原来只长在登录页里。现在「添加赛事」页也能就地登录，
 * 所以抽出来给两处共用 —— 各写一遍的后果是：某天只改了其中一处，
 * 另一处登录成功但照片没上云，用户换手机才发现图全丢了。
 *
 * 注意：这里不做任何「必须登录」的判断。要不要登录由调用方决定，
 * 不登录也能记成绩（本机账本），这是产品底线。
 * ------------------------------------------------------------------
 */
const auth = require('./auth');
const sync = require('./sync');
const store = require('./store');
const media = require('./media');

/** 把对账结果翻译成一句人话（没变化就返回空串） */
function buildSyncNote(r) {
  if (!r || !r.pull || r.pull.ok === false) return '';
  const p = r.pull;
  if (p.empty) return '云端还没有数据，本机记录已作为第一批上传';
  const bits = [];
  if (p.added) bits.push('接入 ' + p.added + ' 条');
  if (p.updated) bits.push('更新 ' + p.updated + ' 条');
  if (p.removed) bits.push('清理 ' + p.removed + ' 条');
  return bits.length ? '已与云端对齐：' + bits.join('，') : '已与云端对齐，没有差异';
}

/** 本机还有没有没上云的证书照片 */
function hasLocalPhoto() {
  return store.all().some(function (r) {
    return Array.isArray(r.photos) && r.photos.some(function (p) { return media.isLocalFile(p); });
  });
}

/**
 * 补传本机照片（幂等，已上云的跳过）
 * 失败不拦人：改动没写回，下次启动 app.migrateLocalPhotos 会再试
 * @param {(done:number,total:number)=>void} onTick 进度回调
 * @returns {Promise<string>} 给用户看的一句话，没照片就返回空串
 */
function uploadLocalPhotos(onTick) {
  if (!hasLocalPhoto()) return Promise.resolve('');

  wx.showLoading({ title: '正在上传照片', mask: true });

  return media.migratePhotos(store.all(), onTick).then(function (res) {
    wx.hideLoading();

    if (!res || !res.ok) return '';
    if (!res.uploaded) {
      return res.missing ? (res.missing + ' 张照片在本机已找不到') : '';
    }

    res.changed.forEach(function (c) {
      const rec = store.get(c.id);
      if (!rec) return;
      rec.photos = c.photos;
      store.save(rec);
    });
    try { getApp().touch(); } catch (e) { /* 测试环境没有 getApp */ }

    let note = '照片已上云 ' + res.uploaded + ' 张';
    if (res.missing) note += '，' + res.missing + ' 张本机已找不到';
    return note;
  }).catch(function () {
    wx.hideLoading();
    return '';
  });
}

/**
 * 登录前的确认弹窗
 * ------------------------------------------------------------------
 * wx.login 本身是静默的（微信从不对登录弹窗），但「要不要用微信身份
 * 建档」是个值得用户点一下头的决定 —— 所以在动手前先问一次。
 * 取消就什么都不发生，不会有任何云端调用。
 */
function confirmSignIn() {
  return new Promise(function (resolve) {
    if (typeof wx === 'undefined' || !wx.showModal) { resolve(true); return; } // 测试环境直接放行
    wx.showModal({
      title: '微信登录',
      content: '将使用你的微信身份创建云端账号：成绩跟着微信号走，换手机自动回来。不收集手机号，不设密码。',
      confirmText: '登录',
      cancelText: '先不用',
      success: function (r) { resolve(!!r.confirm); },
      fail: function () { resolve(true); }
    });
  });
}

/**
 * 一键登录
 * @param {(done:number,total:number)=>void} onTick 照片上传进度
 * @param {{confirmed?:boolean}} [opts] confirmed=true 表示调用方已经
 *        让用户明确点过「登录」大按钮（如底部登录弹层），跳过确认框；
 *        不传则先弹 wx.showModal 确认（提示条小按钮等轻入口用）。
 * @returns {Promise<{ok:boolean, code?:string, message?:string, syncNote?:string, photoNote?:string}>}
 *          永远 resolve，调用方只看 ok；code 'CANCEL' = 用户在确认框点了先不用
 */
function signIn(onTick, opts) {
  const pre = (opts && opts.confirmed) ? Promise.resolve(true) : confirmSignIn();
  return pre.then(function (go) {
    if (!go) return { ok: false, code: 'CANCEL' };

    return auth.bindWechat().then(function (r) {
      if (!r || !r.ok) {
        return {
          ok: false,
          code: (r && r.code) || 'FAIL',
          message: (r && r.message) || '登录没成功，检查网络再试一次'
        };
      }

      // 登录之后第一件事是对账：换手机时历史成绩就是这一步回来的
      return sync.reconcile().then(function (res) {
        const syncNote = buildSyncNote(res);
        try { getApp().onAuthChange(); } catch (e) { /* 忽略 */ }

        return uploadLocalPhotos(onTick).then(function (photoNote) {
          return { ok: true, syncNote: syncNote, photoNote: photoNote };
        });
      });
    });
  });
}

module.exports = { signIn, uploadLocalPhotos, hasLocalPhoto, buildSyncNote };
