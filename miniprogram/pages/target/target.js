const target = require('../../utils/target');
const config = require('../../config');

function pad(n) { return n < 10 ? '0' + n : '' + n; }
function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

Page({
  data: {
    name: '',
    date: '',
    dateText: '',
    type: 'full',
    types: target.TYPES,
    remind: false,
    raceId: '',
    remindTmplOk: !!config.REMIND_TMPL,
    fromLib: false,
    hasOld: false,
    minDate: '2000-01-01',
    maxDate: ''
  },

  onLoad() {
    const now = new Date();
    const max = new Date(now.getFullYear() + 3, now.getMonth(), now.getDate());
    const t = target.get();

    this.setData({
      maxDate: ymd(max),
      hasOld: !!t,
      name: t ? t.name : '',
      date: t ? t.date : '',
      dateText: t ? target.dateText(t.date) : '',
      type: t ? t.type : 'full',
      remind: t ? !!t.remind : false,
      raceId: t ? (t.raceId || '') : ''
    });
  },

  onShow() {
    // 从赛事库选完赛事回来：带出名称和项目，日期按惯例月份估到 1 号
    const app = getApp();
    const race = app.globalData.pendingRace;
    if (!race || app.globalData.pendingRaceFrom !== 'target') return;
    app.globalData.pendingRace = null;
    app.globalData.pendingRaceFrom = null;
    if (race._manual) return;

    const types = race.types || [];
    const type = types.indexOf('full') >= 0 ? 'full' : (types.indexOf('half') >= 0 ? 'half' : 'other');

    let date = this.data.date;
    let prefill = false;
    if (!date && race.month) {
      const now = new Date();
      let y = now.getFullYear();
      if (race.month < now.getMonth() + 1) y += 1;
      date = y + '-' + pad(race.month) + '-01';
      prefill = true;
    }

    this.setData({
      name: race.name,
      type: type,
      date: date,
      dateText: date ? target.dateText(date) : '',
      raceId: race.id || '',
      fromLib: true
    });

    if (prefill) {
      wx.showToast({ title: '日期按 ' + race.month + ' 月估的，记得校准', icon: 'none', duration: 2200 });
    }
  },

  onPickRace() {
    wx.navigateTo({ url: '/pages/race-picker/race-picker?from=target' });
  },

  onName(e) {
    // 手改了名字，就不再跟赛事库那场挂钩（否则会显示错的报名状态）
    this.setData({ name: e.detail.value, raceId: '' });
  },

  onDate(e) {
    this.setData({ date: e.detail.value, dateText: target.dateText(e.detail.value) });
  },

  onType(e) {
    this.setData({ type: e.currentTarget.dataset.key });
  },

  onRemind() {
    if (this.data.remind) {
      this.setData({ remind: false });
      return;
    }

    // 模板没配时这块 UI 本来就不显示，这里只做兜底，不再跟用户讲 config.js
    if (!config.REMIND_TMPL) return;

    const that = this;
    wx.requestSubscribeMessage({
      tmplIds: [config.REMIND_TMPL],
      success: function (res) {
        const ok = res[config.REMIND_TMPL] === 'accept';
        that.setData({ remind: ok });
        if (!ok) wx.showToast({ title: '没开启提醒', icon: 'none' });
      },
      fail: function () {
        wx.showToast({ title: '开启失败，稍后再试', icon: 'none' });
      }
    });
  },

  onSave() {
    const name = (this.data.name || '').trim();
    const date = this.data.date;

    if (!name) {
      wx.showToast({ title: '先填赛事名称', icon: 'none' });
      return;
    }
    if (!date) {
      wx.showToast({ title: '选一个比赛日期', icon: 'none' });
      return;
    }

    target.save({
      name: name,
      date: date,
      type: this.data.type,
      remind: this.data.remind,
      raceId: this.data.raceId
    });
    getApp().touch();

    wx.showToast({ title: target.daysLeft(date) < 0 ? '已保存（这场已过）' : '已设为目标', icon: 'success' });
    setTimeout(function () { wx.navigateBack(); }, 700);
  },

  onDelete() {
    const that = this;
    wx.showModal({
      title: '删除目标赛事',
      content: '只是移除倒计时，已经记录的成绩不受影响。',
      confirmText: '删除',
      confirmColor: '#7C6CF0',
      success: function (r) {
        if (!r.confirm) return;
        target.remove();
        getApp().touch();
        wx.showToast({ title: '已删除', icon: 'success' });
        setTimeout(function () { wx.navigateBack(); }, 600);
      }
    });
  }
});
