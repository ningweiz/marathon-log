const store = require('../../utils/store');
const { analyze } = require('../../utils/pb');
const { TYPES } = require('../../data/races');

const TYPE_CHIPS = [
  { key: 'all', label: '全部' },
  { key: 'full', label: '全马' },
  { key: 'half', label: '半马' },
  { key: 'other', label: '其他' }
];

Page({
  data: {
    yearChips: [],
    typeChips: TYPE_CHIPS,
    activeYear: 'all',
    activeType: 'all',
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

    const filtered = allList.filter(function (r) {
      const y = r._dateInfo.y;
      if (activeYear !== 'all' && String(y) !== activeYear) return false;
      if (activeType !== 'all') {
        if (activeType === 'other') {
          if (r.type === 'full' || r.type === 'half') return false;
        } else if (r.type !== activeType) {
          return false;
        }
      }
      return true;
    });

    // 重新按年分组
    const groups = [];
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
  }
});
