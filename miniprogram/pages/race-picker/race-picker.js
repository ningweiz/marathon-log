const races = require('../../data/races');
const store = require('../../utils/store');
const { RACES, RACE_MAP, REGIONS, ROUTE_HISTORY, GRADES, getMeta } = races;

const TYPE_TEXT = { full: '全马', half: '半马', '10k': '10K', ultra: '超马', trail: '越野', other: '其他' };

// 项目筛选（越野单独一档，方便找）
const TYPE_FILTERS = [
  { key: 'all', label: '全部项目' },
  { key: 'full', label: '全马' },
  { key: 'half', label: '半马' },
  { key: 'trail', label: '越野' }
];

function decorate(r, marks) {
  const diff = r.difficulty || 1;
  const hist = ROUTE_HISTORY[r.id];
  const latestFrom = (hist && hist.length) ? hist[0].from : 0;
  const typeText = r.types.map(function (t) { return TYPE_TEXT[t] || t; }).join(' / ');
  const isTrail = r.types.indexOf('trail') >= 0;
  const grade = r.grade || '';
  // 老数据（只有 at）当「想跑」，新数据带 status
  const mark = marks && marks[String(r.id)];
  const status = mark ? (mark.status || 'want') : '';
  return Object.assign({}, r, {
    typeText: typeText,
    isTrail: isTrail,
    grade: grade,
    gradeText: grade ? grade + ' 类' : '',
    gradeClass: grade ? 'g-' + grade.toLowerCase() : '',
    diffArr: [1, 2, 3, 4, 5].map(function (i) { return { k: i, on: i <= diff }; }),
    metaText: r.city + ' · ' + typeText + ' · ' + r.month + '月 · 爬升 ' + r.gain + 'm',
    routeText: r.start + ' → ' + r.finish,
    roadTag: hist ? latestFrom + ' 版路线' : '',
    marked: !!status,
    status: status,
    statusText: status ? (store.STATUS_MAP[status] || '') : '',
    statusClass: status ? 'st-' + status : ''
  });
}

// 赛事库可能被云端更新，所以不缓存成模块常量，进页面时重建
let ALL = [];

Page({
  data: {
    keyword: '',
    regionChips: [],
    activeRegion: 'all',
    typeChips: [],
    activeType: 'all',
    gradeChips: [],
    activeGrade: 'all',
    groups: [],
    searching: false,
    total: 0,
    libVersion: ''
  },

  onLoad(options) {
    // from=target 表示是「我的下一场」来选赛事，选完由 target 页接管
    this.from = (options && options.from) || 'record';
    this.buildAll();
  },

  onShow() {
    // 从「我的」检查更新回来、或启动时静默同步完成，都会让版本号变化
    const v = getMeta().version;
    if (this.data.libVersion && this.data.libVersion !== v) {
      this.buildAll();
    }
  },

  /** 重建赛事缓存 + 筛选条 */
  buildAll() {
    const marks = store.raceMarks();
    ALL = RACES.map(function (r) { return decorate(r, marks); });
    const meta = getMeta();

    const regionChips = [{ key: 'all', label: '全部', count: ALL.length }].concat(
      REGIONS.map(function (rg) {
        return { key: rg, label: rg, count: ALL.filter(function (r) { return r.region === rg; }).length };
      }).filter(function (c) { return c.count > 0; })
    );
    // 「我的」放最前面：标记过的比赛一档翻出来；已报名/已中签各一档，报名季最常看
    const byStatus = store.countRaceByStatus();
    const markedCount = byStatus.want + byStatus.signed + byStatus.won + byStatus.done + byStatus.dnf;
    const statusChips = [{ key: 'marked', label: '我的', count: markedCount, isMark: true }];
    if (byStatus.signed) statusChips.push({ key: 'signed', label: '已报名', count: byStatus.signed, isMark: true });
    if (byStatus.won) statusChips.push({ key: 'won', label: '已中签', count: byStatus.won, isMark: true });

    const typeChips = statusChips.concat(
      TYPE_FILTERS.map(function (t) {
        const n = t.key === 'all' ? ALL.length : ALL.filter(function (r) { return r.types.indexOf(t.key) >= 0; }).length;
        return { key: t.key, label: t.label, count: n };
      }).filter(function (c) { return c.count > 0; })
    );

    // 等级筛选：全部等级 / A 类 / B 类 / C 类
    const gradeChips = [{ key: 'all', label: '全部等级' }].concat(
      GRADES.map(function (g) {
        return { key: g.key, label: g.label, count: ALL.filter(function (r) { return r.grade === g.key; }).length };
      }).filter(function (c) { return c.count > 0; })
    );

    this.setData({
      regionChips: regionChips,
      typeChips: typeChips,
      gradeChips: gradeChips,
      total: ALL.length,
      libVersion: meta.version
    });
    this.buildGroups();
  },

  buildGroups() {
    const { keyword, activeRegion, activeType, activeGrade } = this.data;
    const kw = keyword.trim();

    let pool = ALL;
    if (activeRegion !== 'all') {
      pool = pool.filter(function (r) { return r.region === activeRegion; });
    }
    if (activeType === 'marked') {
      pool = pool.filter(function (r) { return r.marked; });
    } else if (activeType === 'signed' || activeType === 'won') {
      pool = pool.filter(function (r) { return r.status === activeType; });
    } else if (activeType !== 'all') {
      pool = pool.filter(function (r) { return r.types.indexOf(activeType) >= 0; });
    }
    if (activeGrade !== 'all') {
      pool = pool.filter(function (r) { return r.grade === activeGrade; });
    }
    if (kw) {
      pool = pool.filter(function (r) {
        return r.name.indexOf(kw) >= 0 ||
          (r.alias && r.alias.indexOf(kw) >= 0) ||
          r.city.indexOf(kw) >= 0 ||
          r.province.indexOf(kw) >= 0 ||
          (r.region && r.region.indexOf(kw) >= 0);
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

  onTypeTap(e) {
    this.setData({ activeType: e.currentTarget.dataset.key }, this.buildGroups);
  },

  onGradeTap(e) {
    this.setData({ activeGrade: e.currentTarget.dataset.key }, this.buildGroups);
  },

  /** 状态改完之后：如果当前筛的这一档空了，自动回到「全部项目」 */
  backIfEmpty() {
    const t = this.data.activeType;
    if (t !== 'marked' && t !== 'signed' && t !== 'won') return;
    const marks = store.raceMarks();
    let n = 0;
    Object.keys(marks).forEach(function (k) {
      const st = marks[k].status || 'want';
      if (t === 'marked' || st === t) n++;
    });
    if (!n) this.setData({ activeType: 'all' });
  },

  /**
   * 小旗：没标过 → 一步标成「想跑」；标过 → 弹状态让你往下走
   * （第一下要快，别让人为了收藏还点两次）
   */
  onMarkTap(e) {
    const id = e.currentTarget.dataset.id;
    const that = this;
    const cur = store.raceStatus(id);

    if (!cur) {
      store.setRaceStatus(id, 'want');
      this.buildAll();
      wx.showToast({ title: '已标记想跑', icon: 'none', duration: 1200 });
      return;
    }

    const items = store.RACE_STATUS.map(function (s) {
      return s.key === cur ? s.label + ' · 当前' : s.label;
    });
    items.push('取消标记');

    wx.showActionSheet({
      itemList: items,
      success: function (res) {
        if (res.tapIndex === items.length - 1) {
          store.setRaceStatus(id, '');
          that.backIfEmpty();
          that.buildAll();
          wx.showToast({ title: '已取消标记', icon: 'none' });
          return;
        }
        const st = store.RACE_STATUS[res.tapIndex].key;
        store.setRaceStatus(id, st);
        that.backIfEmpty();
        that.buildAll();
        wx.showToast({ title: '标记为「' + store.STATUS_MAP[st] + '」', icon: 'none' });
      }
    });
  },

  onPick(e) {
    const id = e.currentTarget.dataset.id;
    const race = RACE_MAP[id];
    if (!race) return;
    const app = getApp();
    app.globalData.pendingRace = race;
    app.globalData.pendingRaceFrom = this.from;
    wx.navigateBack();
  },

  goManual() {
    const app = getApp();
    app.globalData.pendingRace = { _manual: true };
    app.globalData.pendingRaceFrom = this.from;
    wx.navigateBack();
  }
});
