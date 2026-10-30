const store = require('../../utils/store');
const { analyze } = require('../../utils/pb');
const fmt = require('../../utils/format');

Page({
  data: {
    navPad: 88,
    ready: false,
    hasData: false,
    hero: null,
    subPB: null,
    totals: null,
    spanText: '',
    recent: [],
    pbPreview: [],
    yearBars: [],
    yearNow: 2026,
    yearCount: 0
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
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
    this.refresh();
  },

  onPullDownRefresh() {
    this.refresh();
    wx.stopPullDownRefresh();
  },

  refresh() {
    const raw = store.all();
    const a = analyze(raw);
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

    // ---- PB 预览：取最近 4 次刷新 ----
    const pbPreview = a.pbTimeline.slice(0, 4);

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

    this.setData({
      ready: true,
      hasData: totals.count > 0,
      hero: hero,
      subPB: subPB,
      totals: totals,
      spanText: spanText,
      recent: recent,
      pbPreview: pbPreview,
      yearBars: yearBars,
      yearNow: yearNow,
      yearCount: yStat ? yStat.count : 0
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
  }
});
