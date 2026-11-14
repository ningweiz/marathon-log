const store = require('./utils/store');
const raceSync = require('./utils/race-sync');
const routeSync = require('./utils/route-sync');
const auth = require('./utils/auth');
const sync = require('./utils/sync');
const diag = require('./utils/diag');
const pb = require('./utils/pb');
const media = require('./utils/media');
const shareCover = require('./utils/share-cover');

App({
  globalData: {
    // 赛事库选中后暂存，供 record-edit 读取
    pendingRace: null,
    // 数据变更计数，页面 onShow 时对比决定是否重算
    dataVersion: 0,
    // 登录态快照，方便页面不做额外请求就能读
    auth: null,
    // 启动同步是否还在进行，登录页会等它
    booting: true
  },

  /** 启动对账结束后要执行的回调（页面用来「等数据就位再下结论」） */
  _bootCbs: [],

  onLaunch() {
    const that = this;

    // 1. 准备本机数据（不再灌示例，新用户从空白账本开始；旧示例会在升级时清掉）
    store.init();

    // 2. 赛事库：先读本地缓存，再静默检查云端
    raceSync.init();

    // 2.1 路书自动对齐：赛事库换版本后，老记录的起终点跟着更新
    //     （你自己改过的路线永远优先，示例数据不动）
    raceSync.setOnChange(function () { routeSync.refresh(); });
    routeSync.refresh();

    // 2.5 登录：不在启动时拦人
    //     首屏就是账本本身，谁都能直接记。登录提示只出现在
    //     「添加赛事」页顶部（utils/signin.js + record-edit），点不点都不影响保存。
    //     微信身份本身是静默换的（wx.login 不弹窗），所以不等用户点头也能拿到 openid；
    //     只是没登录就不往云端推，也不会有换手机找回的保障。

    // 2.6 网络恢复时补推一次：地铁里记的那几场，出站就自动上去
    if (wx.onNetworkStatusChange) {
      wx.onNetworkStatusChange(function (res) {
        if (res && res.isConnected && auth.isCloud()) sync.flush();
      });
    }

    // 3. 身份 + 数据对齐
    //    没有配云开发时 auth.init 立即返回 null 态，下面整段自动跳过，
    //    小程序照常以「纯本地账本」运行，不会卡在启动页。
    auth.init().then(function (st) {
      that.globalData.auth = st;
      if (!st || !st.loggedIn) return null;
      // 首次对齐：拉云端合并 → 再推本地独有的
      return sync.reconcile();
    }).then(function (r) {
      that.globalData.booting = false;
      if (r && r.pull && (r.pull.added || r.pull.updated || r.pull.removed)) {
        // 云端有变化，通知页面重算
        that.globalData.dataVersion++;
      }
      that.flushBootCbs();
      // 云端把记录拉回本机后，让当前页面重新取数。
      // 首页据此在「换机 / 首次登录」场景下收起首启引导（本机初始为空时曾误弹）。
      that.broadcastData();
    }).catch(function () {
      that.globalData.booting = false;
      that.flushBootCbs();
      that.broadcastData();
    });

    // 4. 兜底：本机照片补传云端
    //    用户可能在上次绑定后断网、或中途退出，那批照片就还留在本机。
    //    这里延迟一点跑，不抢启动；没有待传的图会立刻返回。
    setTimeout(function () { that.migrateLocalPhotos(true); }, 3000);
  },

  /**
   * 兜底：线上出错时把现场记在本机
   * ------------------------------------------------------------------
   * 小程序没有服务端日志，用户说「打不开」时你手上什么都没有。
   * 这三行把「哪一页、什么错」留在本机，
   * 「我的 → 复制诊断信息」能捞出来发给开发者。
   */
  onError(err) {
    diag.record('error', err);
  },

  onUnhandledRejection(res) {
    diag.record('rejection', (res && res.reason) || res);
  },

  onPageNotFound(res) {
    diag.record('404', (res && res.path) || '');
    wx.reLaunch({ url: '/pages/index/index' });
  },

  onShow() {
    // 从后台回来时刷新版本号，保证数据一致
    this.globalData.dataVersion++;

    // 顺手把离线期间攒下的改动推上去（没网就静默失败，不打扰用户）
    if (auth.isCloud()) {
      sync.flush();
    }

    // 分享封面：提前在后台画好，onShareAppMessage 才有东西可交
    const that = this;
    setTimeout(function () { that.refreshShareCover(); }, 800);
  },

  onHide() {
    // 切后台/即将退出：把还没推的改动赶紧推一把。
    // 就算这次没推成功也不丢，dirty 标记还在，下次启动会对账。
    if (auth.isCloud()) sync.flush();
  },

  /**
   * 等启动对账结束再执行
   * ------------------------------------------------------------------
   * 换机 / 清缓存 / 首次登录时，本机一开始是空的，云端历史要等
   * auth.init → sync.reconcile 跑完才落地本机。
   * 页面若在那一瞬间就按「本机空」下结论（比如弹首启引导），
   * 用户看到的就是「明明有数据、却让我重新导入」。
   * 所以：已结束立即执行；还在跑就排队，结束时统一回调。
   */
  whenReady(cb) {
    if (typeof cb !== 'function') return;
    if (!this.globalData.booting) { cb(); return; }
    this._bootCbs = this._bootCbs || [];
    this._bootCbs.push(cb);
  },

  /** 启动结束：把排队的回调一次性执行完（单个出错不影响其它页面） */
  flushBootCbs() {
    const cbs = this._bootCbs || [];
    this._bootCbs = [];
    for (let i = 0; i < cbs.length; i++) {
      try { cbs[i](); } catch (e) { /* 忽略单个回调的错误 */ }
    }
  },

  /**
   * 数据变更后广播给当前页面栈
   * ------------------------------------------------------------------
   * 微信没有跨页响应式，app 层数据变化（云端 reconcile 拉回、登录态变化、
   * 写操作 touch）默认不会驱动已显示的页面重算。
   * 这里统一遍历页面栈，对实现了 onAppData 钩子的页面调用它。
   * 首页（index）用它来在「本机初始为空、云端拉回记录」后收起首启引导；
   * 其它页不实现该钩子则完全不受影响。
   */
  broadcastData() {
    try {
      const pages = getCurrentPages() || [];
      for (let i = 0; i < pages.length; i++) {
        const p = pages[i];
        if (p && typeof p.onAppData === 'function') p.onAppData();
      }
    } catch (e) { /* 忽略 */ }
  },

  /** 数据被写操作后调用，通知各页面刷新 */
  touch() {
    this.globalData.dataVersion++;

    // 记录变了，封面上的场次/PB 也可能变了。合并一段延迟，避免连录时反复重画
    const that = this;
    clearTimeout(this._coverTimer);
    this._coverTimer = setTimeout(function () { that.refreshShareCover(); }, 1500);
  },

  /**
   * 分享封面：内容签名没变就直接复用，变了才重画
   * 放在启动后和写操作后调，不要在 onShareAppMessage 里调（那里必须同步）
   */
  refreshShareCover() {
    try {
      const list = store.all();
      const a = pb.analyze(list);
      const full = a && a.pbs && a.pbs.full;
      const half = a && a.pbs && a.pbs.half;
      shareCover.refresh({
        count: list.length,
        fullPb: full ? full.timeText : '',
        halfPb: half ? half.timeText : ''
      });
    } catch (e) {
      // 封面画不出来不影响任何功能，微信会自动截首屏顶上
      diag.record('cover', e);
    }
  },

  /**
   * 把本机照片补传到云（幂等，已上云的会跳过）
   * @param {boolean} silent 启动兜底时静默跑；绑定成功时由登录页自己带 loading 调
   * @returns {Promise<number>} 本次成功上传的张数
   */
  migrateLocalPhotos(silent) {
    const that = this;

    if (!auth.isCloud()) return Promise.resolve(0);

    const list = store.all();
    const has = list.some(function (r) {
      return Array.isArray(r.photos) && r.photos.some(function (p) { return media.isLocalFile(p); });
    });
    if (!has) return Promise.resolve(0);

    return media.migratePhotos(list).then(function (res) {
      if (!res || !res.ok || !res.changed.length) {
        // 有图但一张都没成，多半是文件已经不在本机了
        if (!silent && res && res.missing) {
          wx.showToast({ title: '有 ' + res.missing + ' 张在本机已找不到', icon: 'none', duration: 2600 });
        }
        return 0;
      }

      let n = 0;
      res.changed.forEach(function (c) {
        const rec = store.get(c.id);
        if (!rec) return;
        rec.photos = c.photos;
        store.save(rec);       // 走正常保存链路：标 dirty → 自动同步上云
        n++;
      });

      if (n) that.globalData.dataVersion++;
      return res.uploaded;
    }).catch(function () { return 0; });
  },

  /** 登录状态变化后调用，让所有页面重新取数 */
  onAuthChange() {
    this.globalData.auth = auth.snapshot();
    this.globalData.dataVersion++;
    // 登录成功往往伴随一次 reconcile 把云端历史拉回本机，
    // 这里一并广播，首页据此收起「换机 / 首次登录」误弹的引导。
    this.broadcastData();
  }
});
