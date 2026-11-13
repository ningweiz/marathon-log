const store = require('../../utils/store');
const report = require('../../utils/year-report');
const shareCover = require('../../utils/share-cover');
const yearPoster = require('../../utils/year-poster');
const privacy = require('../../utils/privacy');

Page({
  data: {
    years: [],
    activeYear: 0,
    rep: null,
    posterBusy: false,
    sharing: false,
    sharePath: ''
  },

  onLoad(options) {
    const years = report.yearList(store.all());
    const want = Number(options && options.year) || 0;
    let activeYear;
    if (years.indexOf(want) >= 0) {
      activeYear = want;
    } else if (years.length) {
      activeYear = years[0];       // 没指定就先看最近有记录的一年
    } else {
      activeYear = new Date().getFullYear();
    }
    if (years.indexOf(activeYear) < 0) years.unshift(activeYear);
    this.setData({ years: years, activeYear: activeYear });
    this.refresh();
  },

  refresh() {
    this.setData({
      rep: report.buildYearReport(store.all(), this.data.activeYear)
    });
  },

  onYearTap(e) {
    const y = Number(e.currentTarget.dataset.year);
    if (!y || y === this.data.activeYear) return;
    // 换年了，上一年的海报就作废，别让旧图挂在新年份上
    this.setData({ activeYear: y, sharing: false, sharePath: '' });
    this.refresh();
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: '/pages/record-detail/record-detail?id=' + id });
  },

  /* ================= 年度海报 ================= */

  buildModel() {
    const rep = this.data.rep || {};
    const now = new Date();
    const p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return {
      year: rep.year || this.data.activeYear,
      count: rep.count || 0,
      totalDistance: rep.totalDistance || 0,
      totalTimeText: rep.totalTimeText || '0',
      cities: rep.cities || 0,
      months: rep.months || [],
      bestFull: rep.bestFull || null,
      bestHalf: rep.bestHalf || null,
      headline: rep.headline || '',
      dateText: now.getFullYear() + '.' + p(now.getMonth() + 1) + '.' + p(now.getDate())
    };
  },

  makePoster() {
    if (this.data.posterBusy || !this.data.rep) return;
    const that = this;
    this.setData({ posterBusy: true });

    yearPoster.make(this, 'yearCanvas', this.buildModel()).then(function (path) {
      that.setData({ posterBusy: false, sharing: true, sharePath: path });
    }).catch(function (err) {
      console.error('生成年度海报失败', err);
      that.setData({ posterBusy: false });
      wx.showToast({ title: '生成失败，请重试', icon: 'none' });
    });
  },

  savePoster() {
    const path = this.data.sharePath;
    if (!path) return;
    privacy.ensure().then(function (ok) {
      if (!ok) { privacy.toastDenied(); return; }
      wx.saveImageToPhotosAlbum({
        filePath: path,
        success: function () { wx.showToast({ title: '已保存到相册', icon: 'success' }); },
        fail: function (e) {
          const msg = String((e && e.errMsg) || '');
          if (msg.indexOf('auth deny') >= 0 || msg.indexOf('authorize') >= 0) {
            wx.showModal({
              title: '需要相册权限',
              content: '保存图片需要「保存到相册」权限，去设置里打开就能存了。',
              confirmText: '去设置',
              success: function (r) { if (r.confirm) wx.openSetting(); }
            });
          } else {
            wx.showToast({ title: '保存失败，可长按图片保存', icon: 'none' });
          }
        }
      });
    });
  },

  sendPoster() {
    const path = this.data.sharePath;
    if (!path) return;
    if (wx.showShareImageMenu) {
      wx.showShareImageMenu({
        path: path,
        fail: function () { wx.previewImage({ urls: [path] }); }
      });
    } else {
      wx.previewImage({ urls: [path] });
    }
  },

  closeShare() {
    this.setData({ sharing: false });
  },

  noop() {},

  /* ================= 分享 ================= */

  onShareAppMessage() {
    const rep = this.data.rep;
    const title = (rep && rep.headline)
      ? this.data.activeYear + '，我' + rep.headline
      : this.data.activeYear + ' 年的跑马总结';
    return shareCover.withCover({
      title: title,
      path: '/pages/year/year?year=' + this.data.activeYear
    });
  },

  onShareTimeline() {
    const rep = this.data.rep;
    return {
      title: (rep && rep.headline)
        ? '破风册 · ' + this.data.activeYear + '，我' + rep.headline
        : '破风册 · 年度总结'
    };
  }
});
