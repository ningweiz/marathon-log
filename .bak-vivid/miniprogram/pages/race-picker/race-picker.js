const { RACES, RACE_MAP, REGIONS } = require('../../data/races');

const TYPE_TEXT = { full: '全马', half: '半马' };

function decorate(r) {
  const diff = r.difficulty || 1;
  return Object.assign({}, r, {
    typeText: r.types.map(function (t) { return TYPE_TEXT[t] || t; }).join(' / '),
    diffArr: [1, 2, 3, 4, 5].map(function (i) { return { k: i, on: i <= diff }; }),
    metaText: r.city + ' · ' + r.types.map(function (t) { return TYPE_TEXT[t] || t; }).join('/') +
      ' · ' + r.month + '月 · 爬升 ' + r.gain + 'm'
  });
}

const ALL = RACES.map(decorate);

Page({
  data: {
    keyword: '',
    regionChips: [],
    activeRegion: 'all',
    groups: [],
    searching: false
  },

  onLoad() {
    const regionChips = [{ key: 'all', label: '全部', count: ALL.length }].concat(
      REGIONS.map(function (rg) {
        return { key: rg, label: rg, count: ALL.filter(function (r) { return r.region === rg; }).length };
      }).filter(function (c) { return c.count > 0; })
    );
    this.setData({ regionChips: regionChips });
    this.buildGroups();
  },

  buildGroups() {
    const { keyword, activeRegion } = this.data;
    const kw = keyword.trim();

    let pool = ALL;
    if (activeRegion !== 'all') {
      pool = pool.filter(function (r) { return r.region === activeRegion; });
    }
    if (kw) {
      pool = pool.filter(function (r) {
        return r.name.indexOf(kw) >= 0 ||
          (r.alias && r.alias.indexOf(kw) >= 0) ||
          r.city.indexOf(kw) >= 0 ||
          r.province.indexOf(kw) >= 0;
      });
    }

    const groups = [];
    REGIONS.forEach(function (rg) {
      const list = pool.filter(function (r) { return r.region === rg; });
      if (list.length) groups.push({ region: rg, list: list });
    });

    this.setData({ groups: groups, searching: !!kw });
  },

  onInput(e) {
    this.setData({ keyword: e.detail.value }, this.buildGroups);
  },

  clearKeyword() {
    this.setData({ keyword: '' }, this.buildGroups);
  },

  onRegionTap(e) {
    this.setData({ activeRegion: e.currentTarget.dataset.key }, this.buildGroups);
  },

  onPick(e) {
    const id = e.currentTarget.dataset.id;
    const race = RACE_MAP[id];
    if (!race) return;
    getApp().globalData.pendingRace = race;
    wx.navigateBack();
  },

  goManual() {
    getApp().globalData.pendingRace = { _manual: true };
    wx.navigateBack();
  }
});
