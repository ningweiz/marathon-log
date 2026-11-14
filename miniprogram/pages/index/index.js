const store = require('../../utils/store');
const auth = require('../../utils/auth');
const { analyze } = require('../../utils/pb');
const fmt = require('../../utils/format');
const tgt = require('../../utils/target');
const shareCover = require('../../utils/share-cover');
const signin = require('../../utils/signin');

const ONBOARD_KEY = 'marathon_onboard_v1';
const GOAL_KEY = 'marathon_year_goal_v1';

/** 读取今年目标（跨年自动作废，不打扰用户） */
function readGoal(year) {
  try {
    const v = wx.getStorageSync(GOAL_KEY);
    if (v && Number(v.year) === year) return Number(v.goal) || 0;
  } catch (e) { /* 忽略 */ }
  return 0;
}

/** 目标视图模型：进度百分比 + 一句人话 */
function buildGoal(year, done) {
  const goal = readGoal(year);
  if (!goal) return { goal: 0, done: done, pct: 0, tip: '', achieved: false };

  const pct = Math.min(100, Math.round((done / goal) * 100));
  const achieved = done >= goal;
  return {
    goal: goal,
    done: done,
    pct: pct,
    achieved: achieved,
    tip: achieved
      ? (done > goal ? '已达成 · 超额 ' + (done - goal) + ' 场' : '目标达成 · 正好跑满')
      : '还差 ' + (goal - done) + ' 场'
  };
}

Page({
  data: {
    navPad: 88,
    ready: false,
    hasData: false,
    // 首启引导
    showOnboard: false,
    topKind: 'tg',
    cloudOn: false,
    // 我的下一场
    target: null,
    // 主页背景标语（竖排两列：右列先读）
    sloganCols: [
      { id: 'a', chars: '为自己跑的每一步'.split('') },
      { id: 'b', chars: '都值得记下来'.split('') }
    ],
    hero: null,
    subPB: null,
    totals: null,
    spanText: '',
    recent: [],
    yearBars: [],
    yearNow: 2026,
    yearCount: 0,
    goal: { goal: 0, done: 0, pct: 0, tip: '', achieved: false }
  },

  onLoad() {
    // 计算状态栏 + 胶囊按钮高度，避免内容被挡住
    let navPad = 88;
    try {
      const win = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      const menu = wx.getMenuButtonBoundingClientRect();
      const statusBar = win.statusBarHeight || 20;
      const navH = (menu.top - statusBar) * 2 + menu.height;
      navPad = statusBar + (isNaN(navH) ? 44 : navH) + 10;
    } catch (e) {
      navPad = 88;
    }
    this.setData({ navPad: navPad });

    // 首启引导：不在这一瞬间下结论，等启动把云端数据拉完再判。
    // 换机 / 清缓存 / 首次登录时，本机此刻还是空的，云端历史要等
    // auth.init → sync.reconcile 跑完才落地。以前在这里按「本机空」直接弹，
    // 就成了「数据明明有，还让我去导入」。现在交给 decideOnboard 统一判定。
    this.decideOnboard();

    // 兜底：弱网 / 云函数超时导致启动迟迟不结束时，1.5 秒后按当时本机状态判一次，
    // 不让用户对着空页面干等（之后云端拉回仍会通过 onAppData 收起）。
    const that = this;
    this._obTimer = setTimeout(function () { that.decideOnboard(true); }, 1500);
  },

  onUnload() {
    if (this._obTimer) {
      clearTimeout(this._obTimer);
      this._obTimer = null;
    }
  },

  /**
   * 决定要不要显示首启引导
   * ------------------------------------------------------------------
   * 判定顺序（任一命中即收口）：
   *   1. 本机已有记录 → 认为早有账本，补写标记、绝不弹
   *   2. 用户看过 / 关过引导（本地标记）→ 不弹
   *   3. 本机空且启动对账还没结束 → 先不下结论，排队等 whenReady
   *   4. 本机空且启动已结束（云端确实没数据）→ 弹
   * @param {boolean} force 兜底强制判定：启动没按时结束也按当前状态判
   */
  decideOnboard(force) {
    if (this._obDecided && !force) return;

    let onboardDone = false;
    try { onboardDone = !!wx.getStorageSync(ONBOARD_KEY); } catch (e) { onboardDone = true; }

    const hasRecords = (store.all() || []).some(function (r) {
      return r && (r.chipTime > 0 || r.distance > 0);
    });

    // 1. 有记录：把标记补上，以后永远不再判
    if (hasRecords) {
      if (!onboardDone) {
        try { wx.setStorageSync(ONBOARD_KEY, 1); } catch (e) { /* 忽略 */ }
      }
      this._obDecided = true;
      if (this.data.showOnboard) this.setData({ showOnboard: false });
      return;
    }

    // 2. 看过就不再打扰
    if (onboardDone) {
      this._obDecided = true;
      return;
    }

    // 3. 本机空，但启动还没结束 —— 云端记录可能正在回来的路上，等它
    const app = getApp();
    const stillBooting = !!(app && app.globalData && app.globalData.booting);
    if (stillBooting && !force) {
      const that = this;
      if (app.whenReady) {
        app.whenReady(function () { that.decideOnboard(); });
      }
      return;
    }

    // 4. 确认是空账本，才弹引导
    this._obDecided = true;
    if (!this.data.showOnboard) this.setData({ showOnboard: true });
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
    this.refresh();
  },

  /**
   * 数据变更广播钩子（由 app.broadcastData 在云端 reconcile 拉回 / 登录态变化时调用）
   * ------------------------------------------------------------------
   * 首页首次显示时本机可能还是空的（换机、首次登录、清缓存后），
   * 那时会按「无记录」误弹首启引导；云端把记录拉回本机后，app 通过
   * 这个钩子通知首页重新取数，refresh() 里的补查会立即收起引导。
   */
  onAppData() {
    this.refresh();
  },

  onPullDownRefresh() {
    this.refresh();
    wx.stopPullDownRefresh();
  },

  refresh() {
    const raw = store.all();
    const a = analyze(raw);

    // 首启引导补查：换机后云端把记录拉回来了，若引导还开着且现在已有记录，直接收起（不挡主页）
    if (this.data.showOnboard) {
      const nowHas = raw.some(function (r) { return r && (r.chipTime > 0 || r.distance > 0); });
      if (nowHas) {
        try { wx.setStorageSync(ONBOARD_KEY, 1); } catch (e) { /* 忽略 */ }
        this.setData({ showOnboard: false });
      }
    }
    const yearNow = new Date().getFullYear();

    // ---- 主 PB：优先全马，没有全马则用半马 ----
    let hero = null;
    let subPB = null;

    if (a.pbs.full) {
      hero = this.buildHero(a.pbs.full, '全程马拉松');
      if (a.pbs.half) subPB = this.buildPB(a.pbs.half);
    } else if (a.pbs.half) {
      hero = this.buildHero(a.pbs.half, '半程马拉松');
    } else {
      const keys = Object.keys(a.pbs);
      if (keys.length) hero = this.buildHero(a.pbs[keys[0]], a.pbs[keys[0]].typeFull);
    }

    // ---- 统计条 ----
    const totals = a.totals;
    const spanText = totals.minYear
      ? totals.minYear + ' — ' + totals.maxYear + ' · ' + totals.span + ' 年'
      : '';

    // ---- 最近 3 场 ----
    const recent = a.list.filter(function (r) { return r._valid; }).slice(0, 3);

    // ---- 年度柱状（最近 8 年） ----
    const yearBars = a.yearStats.slice(-8).map(function (y) {
      return {
        year: String(y.year).slice(2),
        fullYear: y.year,
        count: y.count,
        barPct: y.barPct,
        active: y.year === yearNow
      };
    });

    const yStat = a.yearStats.filter(function (y) { return y.year === yearNow; })[0];

    // 目标赛事如果也在赛事库里标过状态（已报名 / 已中签），卡片上直接挂出来
    const goalRace = tgt.get();
    const targetView = tgt.view(goalRace);
    if (targetView && goalRace && goalRace.raceId) {
      const st = store.raceStatus(goalRace.raceId);
      targetView.statusText = store.STATUS_MAP[st] || '';
      targetView.statusClass = st ? 'tg-st-' + st : '';
    }

    this.setData({
      ready: true,
      hasData: totals.count > 0,
      hero: hero,
      subPB: subPB,
      totals: totals,
      spanText: spanText,
      recent: recent,
      yearBars: yearBars,
      yearNow: yearNow,
      yearCount: yStat ? yStat.count : 0,
      goal: buildGoal(yearNow, yStat ? yStat.count : 0),
      // 谁排在 hero 下面，就由谁向上压 72rpx（负边距只给第一个块，避免压住下一张卡）
      topKind: 'tg',
      // 底部那句「数据存在哪」要跟着真实状态走：已连云端就说云端，没连就说本机
      cloudOn: auth.isCloud(),
      target: targetView
    });
  },

  buildHero(pb, label) {
    return {
      label: label,
      timeText: pb.timeText,
      paceText: pb.paceText,
      raceName: pb.raceName,
      dateText: pb.record._dateInfo.y + '.' + pb.record._dateInfo.md,
      count: this.countByType(pb.type)
    };
  },

  buildPB(pb) {
    return {
      label: pb.typeLabel,
      timeText: pb.timeText,
      paceText: pb.paceText,
      raceName: pb.raceName,
      dateText: pb.record._dateInfo.y + '.' + pb.record._dateInfo.md
    };
  },

  countByType(type) {
    const raw = store.all();
    let n = 0;
    for (let i = 0; i < raw.length; i++) {
      if (raw[i].type === type && raw[i].chipTime > 0) n++;
    }
    return n;
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/record-detail/record-detail?id=' + e.currentTarget.dataset.id });
  },

  goAdd() {
    wx.navigateTo({ url: '/pages/record-edit/record-edit' });
  },

  goRecords() {
    wx.switchTab({ url: '/pages/records/records' });
  },

  goStats() {
    wx.switchTab({ url: '/pages/stats/stats' });
  },

  /* ================= 今年目标 ================= */

  /** 面板：常用档位一键选，不够再自定义 */
  onEditGoal() {
    const that = this;
    const cur = (this.data.goal && this.data.goal.goal) || 0;
    const items = ['3 场', '5 场', '10 场', '12 场', '自定义…'];
    if (cur) items.push('清除目标');

    wx.showActionSheet({
      itemList: items,
      success: function (r) {
        if (r.tapIndex < 4) { that.setGoal([3, 5, 10, 12][r.tapIndex]); return; }
        if (r.tapIndex === 4) { that.askGoalNumber(); return; }
        that.clearGoal();
      }
    });
  },

  /** 自定义场次（可编辑弹窗需基础库 ≥2.17.1，低版本仅提示，以官方文档核实） */
  askGoalNumber() {
    const that = this;
    const cur = (this.data.goal && this.data.goal.goal) || 0;
    wx.showModal({
      title: '今年打算跑几场？',
      editable: true,
      placeholderText: '填个数字，比如 6',
      content: cur ? String(cur) : '',
      confirmText: '保存',
      confirmColor: '#7C6CF0',
      success: function (r) {
        if (!r.confirm) return;
        const n = parseInt(String(r.content || '').replace(/\D/g, ''), 10);
        if (!n || n < 1) {
          wx.showToast({ title: '请输入 1 以上的数字', icon: 'none' });
          return;
        }
        that.setGoal(n);
      }
    });
  },

  setGoal(n) {
    const year = new Date().getFullYear();
    const goal = Math.min(99, Math.max(1, Math.round(n)));
    try { wx.setStorageSync(GOAL_KEY, { year: year, goal: goal }); } catch (e) { /* 忽略 */ }
    this.refresh();
    wx.showToast({ title: '今年目标：' + goal + ' 场', icon: 'none' });
  },

  clearGoal() {
    try { wx.removeStorageSync(GOAL_KEY); } catch (e) { /* 忽略 */ }
    this.refresh();
    wx.showToast({ title: '已清除今年目标', icon: 'none' });
  },

  /* ================= 首启引导 ================= */

  dismissOnboard() {
    try { wx.setStorageSync(ONBOARD_KEY, 1); } catch (e) { /* 忽略 */ }
    this.setData({ showOnboard: false });
  },

  obImport() {
    this.dismissOnboard();
    wx.navigateTo({ url: '/pages/import/import' });
  },

  obAdd() {
    this.dismissOnboard();
    wx.navigateTo({ url: '/pages/record-edit/record-edit' });
  },

  /**
   * 引导页上的「以前记过？登录微信自动找回」
   * ------------------------------------------------------------------
   * 覆盖这种情况：账号本来有云端档案，但这台手机是新的 / 清了缓存 /
   * 登录态丢了，启动时「登录」没成功 → 本机空 → 引导页弹出来。
   * 用户看到「导入历史成绩」会以为数据没了，其实是没拉回来。
   * 这里登录后立刻对账，有数据就收起引导并刷新首页。
   */
  obRestore() {
    const that = this;
    if (this._restoring) return;
    this._restoring = true;

    signin.signIn().then(function (r) {
      that._restoring = false;
      if (!r || !r.ok) {
        // 点「先不用」是正常选择，不当失败提示
        if (r && r.code === 'CANCEL') return;
        wx.showToast({ title: (r && r.message) || '没登录成功，检查网络再试', icon: 'none', duration: 2600 });
        return;
      }

      const has = (store.all() || []).some(function (x) {
        return x && (x.chipTime > 0 || x.distance > 0);
      });

      if (has) {
        try { wx.setStorageSync(ONBOARD_KEY, 1); } catch (e) { /* 忽略 */ }
        that.setData({ showOnboard: false });
        that.refresh();
        wx.showToast({ title: r.syncNote || '已找回云端记录', icon: 'none', duration: 2400 });
      } else {
        wx.showToast({ title: '这个微信名下还没有记录，先记一场吧', icon: 'none', duration: 2600 });
      }
    });
  },

  /* ================= 首启引导结束 ================= */

  /* ================= 我的下一场 ================= */

  goTarget() {
    wx.navigateTo({ url: '/pages/target/target' });
  },

  /** 赛事已过：把这场的名字、日期、项目带进录入页 */
  goRecordTarget() {
    const t = this.data.target;
    if (!t) return;
    const url = '/pages/record-edit/record-edit?raceName=' + encodeURIComponent(t.name) +
      '&date=' + t.date + '&type=' + t.type;
    wx.navigateTo({ url: url });
  },

  /* ================= 分享 ================= */

  onShareAppMessage() {
    const h = this.data.hero;
    const n = this.data.totals ? this.data.totals.count : 0;
    const title = h
      ? '我跑了 ' + n + ' 场马拉松，全马 PB ' + h.timeText
      : '破风册 · 记录每一场马拉松';
    return shareCover.withCover({ title: title, path: '/pages/index/index' });
  },

  onShareTimeline() {
    const h = this.data.hero;
    const n = this.data.totals ? this.data.totals.count : 0;
    return {
      title: h
        ? '破风册 · ' + n + ' 场马拉松，PB ' + h.timeText
        : '破风册 · 记录每一场马拉松'
    };
  }
});
