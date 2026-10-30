/**
 * 账号页
 * ------------------------------------------------------------------
 * 从「我的 → 账号卡」进来，看当前是什么身份、数据在哪、要不要登录。
 *
 * 首启不再跳这里。以前打开小程序第一屏就是「用微信登录」，还没记第一场
 * 就要先过一道授权 —— 对只想赶紧记下来的人是纯粹的阻碍。现在打开就是账本，
 * 登录提示只出现在「添加赛事」页顶部，点不点都能存。
 * ------------------------------------------------------------------
 */
const auth = require('../../utils/auth');
const signin = require('../../utils/signin');
const sync = require('../../utils/sync');
const store = require('../../utils/store');
const config = require('../../config');

Page({
  data: {
    scene: '',
    booting: true,
    cloudOn: false,
    loggedIn: false,
    retrying: false,
    binding: false,
    bindErr: '',

    uidText: '',
    localCount: 0,
    cloudCount: 0,

    errText: '',
    syncNote: '',
    syncFail: ''
  },

  onLoad(q) {
    this.tries = 0;
    this.setData({
      scene: (q && q.scene) || '',
      cloudOn: !!config.CLOUD_ENV
    });
    this.refresh();

    // 云端条数在后台随时会变（每推成功一条就 +1），页面要跟着实时刷
    const that = this;
    auth.listen(function () { that.refresh(); });
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const that = this;
    const st = auth.snapshot();
    const sy = sync.status();
    const list = store.all();

    // 登录后也把同步失败亮出来：卡在「待同步」却看不到原因，等于黑箱
    const syncFail = (st.loggedIn && (sy.dirty || sy.pendingDeletes) && sy.lastError)
      ? sy.lastError
      : '';

    this.setData({
      booting: !st.ready,
      cloudOn: st.cloudEnabled,
      loggedIn: st.loggedIn,
      uidText: auth.shortId(st.openid),
      localCount: list.filter(function (r) { return !r.isSeed; }).length,
      cloudCount: st.cloudCount || 0,
      errText: st.loggedIn ? '' : (st.error || ''),
      syncFail: syncFail
    });

    if (!st.ready && this.tries < 12) {
      // 启动时的身份请求还没回来，稍后再看一眼；最多等 6 秒，不无限轮询
      this.tries++;
      setTimeout(function () { that.refresh(); }, 500);
    }
  },

  /** 已登录但同步失败：就地补推一次 */
  onRetrySync() {
    const that = this;
    if (this.data.retrying) return;
    this.setData({ retrying: true, syncFail: '' });
    sync.flush().then(function () {
      that.setData({ retrying: false });
      that.refresh();
    });
  },

  // ---------- 微信一键登录 ----------
  onBind() {
    const that = this;
    if (this.data.binding) return;
    if (!this.data.cloudOn) {
      this.setData({ bindErr: '这个版本没配云端，直接当本机账本用就行' });
      return;
    }

    this.setData({ binding: true, bindErr: '' });

    // 登录 → 跟云端对账 → 把本机照片补传上云（三步都在 signin 里）
    signin.signIn(function (done, total) {
      wx.showLoading({ title: '照片 ' + done + '/' + total, mask: true });
    }).then(function (r) {
      if (r && r.code === 'CANCEL') {
        // 用户在确认框点了「先不用」：不是出错，只把按钮恢复
        that.setData({ binding: false });
        return;
      }
      if (!r || !r.ok) {
        that.setData({ binding: false, bindErr: (r && r.message) || '登录没成功，检查网络再试一次' });
        return;
      }

      that.setData({
        binding: false,
        loggedIn: true,
        uidText: auth.shortId(auth.snapshot().openid),
        cloudCount: auth.snapshot().cloudCount || 0,
        syncNote: r.syncNote || ''
      });

      that.goNext(r.photoNote ? '' : '已登录');
      // 有照片上传就用照片文案顶掉「已登录」，别让两条提示互相盖
      if (r.photoNote) wx.showToast({ title: r.photoNote, icon: 'none', duration: 2400 });
    });
  },

  /** 重试连接：重新走一遍静默身份，成功后立刻对账 */
  onRetry() {
    const that = this;
    if (this.data.retrying) return;
    this.setData({ retrying: true, bindErr: '' });

    auth.init().then(function (st) {
      that.setData({ retrying: false });
      if (!st.loggedIn) {
        that.setData({ bindErr: st.error || '还是连不上云端，检查网络后再试' });
        return;
      }
      that.setData({ loggedIn: true, uidText: auth.shortId(st.openid) });
      return sync.reconcile().then(function (r) {
        that.setData({ syncNote: signin.buildSyncNote(r) });
        getApp().onAuthChange();
      });
    });
  },

  /** 登录成功后回上一页（添加赛事页在原地等） */
  goNext(toast) {
    if (toast) wx.showToast({ title: toast, icon: 'success' });
    wx.navigateBack({
      fail: function () {
        wx.switchTab({ url: '/pages/index/index' });
      }
    });
  },

  // ---------- 收尾 ----------
  onContinue() {
    this.setData({ syncNote: '' });
    this.goNext('');
  },

  goDeployHelp() {
    wx.showModal({
      title: '怎么开通云端存储',
      content: '微信开发者工具 → 工具栏「云开发」→ 开通（选按量付费，个人小规模基本在免费额度内）→ 把环境 ID 填进 miniprogram/config.js 的 CLOUD_ENV，再按 DEPLOY.md 建两个集合、上传 user 云函数。\n\n没开通也不影响使用，只是数据只在这台手机上。',
      showCancel: false,
      confirmText: '知道了'
    });
  }
});
