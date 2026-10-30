const store = require('../../utils/store');
const { analyze } = require('../../utils/pb');
const fmt = require('../../utils/format');

Page({
  data: {
    ready: false,
    rec: null,
    grid: [],
    pbBanner: null,
    courseRuns: [],
    courseRunCount: 0,
    feelingText: '',
    isSaved: false
  },

  onLoad(options) {
    this.recordId = options.id;
    this.justSaved = options.saved === '1';
    this.setData({ isSaved: this.justSaved });
    if (this.justSaved) {
      wx.showToast({ title: '已保存', icon: 'success', duration: 1200 });
    }
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const a = analyze(store.all());
    let rec = null;
    for (let i = 0; i < a.list.length; i++) {
      if (a.list[i].id === this.recordId) { rec = a.list[i]; break; }
    }
    if (!rec) {
      wx.showToast({ title: '记录不存在', icon: 'none' });
      setTimeout(function () { wx.navigateBack(); }, 800);
      return;
    }

    wx.setNavigationBarTitle({ title: rec.raceName });

    // ---- PB 横幅 ----
    let pbBanner = null;
    if (rec._valid) {
      if (rec._pbLabel === 'FIRST') {
        pbBanner = { type: 'first', text: '这是你的首个' + rec._typeLabel + '成绩' };
      } else if (rec._pbLabel === 'PB') {
        const gain = fmt.diff(rec.chipTime + rec._improve, rec.chipTime).replace('+', '');
        pbBanner = { type: 'pb', text: '刷新' + rec._typeLabel + '个人最好，快了 ' + gain };
      } else if (rec._isCurrentPB) {
        pbBanner = { type: 'keep', text: '依然是你的' + rec._typeLabel + '最好成绩' };
      } else {
        pbBanner = { type: 'gap', text: '比个人最好慢 ' + rec._gapText.replace('慢 ', '') };
      }
    }

    // ---- 同一赛道的历次 ----
    const key = rec.raceId || rec.raceName;
    const courseRuns = a.list.filter(function (r) {
      return (r.raceId || r.raceName) === key && r._valid;
    }).slice();

    const feelingMap = { 1: '崩了', 2: '吃力', 3: '一般', 4: '顺畅', 5: '超水平' };

    // ---- 指标网格 ----
    const grid = [];
    if (rec.gunTime) grid.push({ label: '枪声成绩', value: fmt.hms(rec.gunTime) });
    grid.push({ label: '距离', value: rec.distance + ' km' });
    if (rec.rankOverall) grid.push({ label: '总名次', value: rec.rankOverall });
    if (rec.rankGender) grid.push({ label: '性别名次', value: rec.rankGender });
    if (rec.rankGroup) grid.push({ label: '年龄组', value: rec.rankGroup });
    if (rec.course && rec.course.gain) grid.push({ label: '累计爬升', value: rec.course.gain + ' m' });
    if (rec.course && rec.course.altitude) grid.push({ label: '平均海拔', value: rec.course.altitude + ' m' });
    if (rec.weather) grid.push({ label: '天气', value: rec.weather + (rec.temp ? ' ' + rec.temp : '') });
    if (feelingMap[rec.feeling]) grid.push({ label: '体感', value: feelingMap[rec.feeling] });

    this.setData({
      ready: true,
      rec: rec,
      pbBanner: pbBanner,
      grid: grid,
      courseRuns: courseRuns,
      courseRunCount: courseRuns.length,
      feelingText: feelingMap[rec.feeling] || '',
      isSaved: this.justSaved
    });

    this.justSaved = false;
  },

  openMap(e) {
    const which = e.currentTarget.dataset.which;
    const rec = this.data.rec;
    const course = rec.course || {};
    const ll = which === 'start' ? course.startLL : course.finishLL;
    const name = which === 'start' ? course.start : course.finish;

    if (!ll || ll.length < 2) {
      wx.showToast({ title: '这条赛道没有坐标', icon: 'none' });
      return;
    }

    wx.openLocation({
      latitude: ll[0],
      longitude: ll[1],
      name: rec.raceName,
      address: (which === 'start' ? '起点：' : '终点：') + (name || ''),
      scale: 13
    });
  },

  goEdit() {
    wx.navigateTo({ url: '/pages/record-edit/record-edit?id=' + this.data.rec.id });
  },

  goRun(e) {
    wx.redirectTo({ url: '/pages/record-detail/record-detail?id=' + e.currentTarget.dataset.id });
  },

  onDelete() {
    const that = this;
    wx.showModal({
      title: '删除这条记录？',
      content: '「' + this.data.rec.raceName + ' ' + this.data.rec._timeText + '」删除后不可恢复',
      confirmText: '删除',
      confirmColor: '#FF2E63',
      success: function (r) {
        if (!r.confirm) return;
        store.remove(that.data.rec.id);
        getApp().touch();
        wx.showToast({ title: '已删除', icon: 'success' });
        setTimeout(function () { wx.navigateBack(); }, 600);
      }
    });
  },

  onShareAppMessage() {
    const r = this.data.rec;
    if (!r) return { title: '超能跑' };
    return {
      title: r.raceName + ' ' + r._timeText + ' · ' + r.date,
      path: '/pages/index/index'
    };
  }
});
