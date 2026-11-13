const store = require('../../utils/store');
const { analyze } = require('../../utils/pb');
const { TYPES } = require('../../data/races');
const shareCover = require('../../utils/share-cover');

const TYPE_CHIPS = [
  { key: 'all', label: '全部' },
  { key: 'full', label: '全马' },
  { key: 'half', label: '半马' },
  { key: 'trail', label: '越野' },
  { key: 'other', label: '其他' }
];

Page({
  data: {
    yearChips: [],
    typeChips: TYPE_CHIPS,
    activeYear: 'all',
    activeType: 'all',
    keyword: '',
    sortMode: 'recent',
    groups: [],
    summary: null,
    totalCount: 0,
    allList: []
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
    this.refresh();
  },

  onPullDownRefresh() {
    this.refresh();
    wx.stopPullDownRefresh();
  },

  refresh() {
    const a = analyze(store.all());

    // 年份 chips
    const yearMap = {};
    a.list.forEach(function (r) {
      const y = r._dateInfo.y;
      if (y) yearMap[y] = (yearMap[y] || 0) + 1;
    });
    const years = Object.keys(yearMap).map(Number).sort(function (x, y) { return y - x; });
    const yearChips = [{ key: 'all', label: '全部', count: a.totals.count }].concat(
      years.map(function (y) { return { key: String(y), label: String(y), count: yearMap[y] }; })
    );

    this.setData({
      yearChips: yearChips,
      allList: a.list,
      totalCount: a.totals.count
    });

    this.applyFilter();
  },

  applyFilter() {
    const { activeYear, activeType, allList } = this.data;
    const kw = String(this.data.keyword || '').trim().toLowerCase();

    const filtered = allList.filter(function (r) {
      const y = r._dateInfo.y;
      if (activeYear !== 'all' && String(y) !== activeYear) return false;
      if (activeType !== 'all') {
        if (activeType === 'other') {
          if (r.type === 'full' || r.type === 'half' || r.type === 'trail') return false;
        } else if (r.type !== activeType) {
          return false;
        }
      }
      // 关键字：赛事名 / 简称 / 城市 / 省份，任意命中即可
      if (kw) {
        const hay = [
          r.raceName || '',
          r.raceAlias || '',
          r.city || '',
          r.province || ''
        ].join(' ').toLowerCase();
        if (hay.indexOf(kw) < 0) return false;
      }
      return true;
    });

    // 视图一「最快」：不分年，全量按净成绩升序平铺（没成绩的排最后）
    // 视图二「最近」：按年分组，组内按日期倒序（store.all 已排好）
    const groups = [];

    if (this.data.sortMode === 'fast') {
      const okList = filtered.filter(function (r) { return r._valid; })
        .sort(function (x, y) { return x.chipTime - y.chipTime; });
      const rest = filtered.filter(function (r) { return !r._valid; });
      const flat = okList.concat(rest);
      if (flat.length) {
        groups.push({
          year: 'fast',
          label: '最快成绩',
          count: flat.length,
          list: flat,
          best: null,
          bestFull: null,
          bestHalf: null
        });
      }
    } else {
      let cur = null;
      filtered.forEach(function (r) {
        const y = r._dateInfo.y;
        if (!cur || cur.year !== y) {
          cur = { year: y, count: 0, list: [], best: null, bestFull: null, bestHalf: null };
          groups.push(cur);
        }
        cur.count++;
        cur.list.push(r);
        if (r._valid) {
          // 同距离才能比：全马优先，其次半马
          if (r.type === 'full') {
            if (!cur.bestFull || r.chipTime < cur.bestFull.chipTime) cur.bestFull = r;
          } else if (r.type === 'half') {
            if (!cur.bestHalf || r.chipTime < cur.bestHalf.chipTime) cur.bestHalf = r;
          }
        }
      });

      groups.forEach(function (g) {
        g.best = g.bestFull || g.bestHalf;
      });
    }

    // 汇总
    let dist = 0;
    let bestFull = null;
    filtered.forEach(function (r) {
      if (!r._valid) return;
      dist += r.distance;
      if (r.type === 'full' && (!bestFull || r.chipTime < bestFull.chipTime)) bestFull = r;
    });

    const summary = {
      count: filtered.filter(function (r) { return r._valid; }).length,
      distance: Math.round(dist * 10) / 10,
      bestText: bestFull ? bestFull._timeText : (groups.length && groups[0].best ? groups[0].best._timeText : '--')
    };

    this.setData({ groups: groups, summary: summary });
  },

  /* ================= 搜索 ================= */

  onSearch(e) {
    // 一次 setData 落关键字再重算，避免中间态多渲染一次
    this.setData({ keyword: e.detail.value }, this.applyFilter);
  },

  onSearchClear() {
    this.setData({ keyword: '' }, this.applyFilter);
  },

  onSort(e) {
    const mode = e.currentTarget.dataset.mode;
    if (mode === this.data.sortMode) return;
    // 切到「最快」时顺手清掉年份筛选，避免「全量最快」被旧筛选挡成半截
    this.setData({
      sortMode: mode,
      activeYear: mode === 'fast' ? 'all' : this.data.activeYear
    }, this.applyFilter);
  },

  onYearTap(e) {
    this.setData({ activeYear: e.currentTarget.dataset.key }, this.applyFilter);
  },

  onTypeTap(e) {
    this.setData({ activeType: e.currentTarget.dataset.key }, this.applyFilter);
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/record-detail/record-detail?id=' + e.currentTarget.dataset.id });
  },

  goAdd() {
    wx.navigateTo({ url: '/pages/record-edit/record-edit' });
  },

  /* ================= 分享 ================= */

  onShareAppMessage() {
    const n = store.all().length;
    return shareCover.withCover({ title: "我跑过的 " + n + " 场马拉松，都记在这本路书里", path: "/pages/index/index" });
  },

  onShareTimeline() {
    return { title: "破风册 · " + store.all().length + " 场马拉松的成绩账本" };
  }
});
