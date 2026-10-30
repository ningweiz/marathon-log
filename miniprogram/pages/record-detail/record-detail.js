const store = require('../../utils/store');
const { analyze } = require('../../utils/pb');
const races = require('../../data/races');
const fmt = require('../../utils/format');
const badges = require('../../utils/badges');
const media = require('../../utils/media');
const shareCover = require('../../utils/share-cover');

Page({
  data: {
    ready: false,
    rec: null,
    grid: [],
    pbBanner: null,
    courseRuns: [],
    courseRunCount: 0,
    feelingText: '',
    gradeText: '',
    isSaved: false,
    photos: [],
    photoBusy: false,
    photoMax: media.MAX
  },

  onLoad(options) {
    this.recordId = options.id;
    this.justSaved = options.saved === '1';
    this.setData({ isSaved: this.justSaved });
    if (this.justSaved) {
      wx.showToast({ title: '已保存', icon: 'success', duration: 1200 });
      this.showBadgeUnlock();
    }
  },

  /** 保存后如果跨过里程碑，弹一张解锁卡 */
  showBadgeUnlock() {
    const app = getApp();
    const list = (app.globalData && app.globalData.newBadges) || [];
    if (!list.length) return;
    // 只用一次，避免返回列表再进来又弹
    app.globalData.newBadges = null;

    setTimeout(function () {
      wx.showModal({
        title: '解锁新徽章',
        content: badges.unlockText(list) + '。\n\n去「我的 → 成就徽章」看全部十枚。',
        confirmText: '看看徽章',
        cancelText: '知道了',
        success: function (r) {
          if (r.confirm) wx.navigateTo({ url: '/pages/badges/badges' });
        }
      });
    }, 1300);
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
    // 同一条赛道，真正想知道的是「比上一届快还是慢」，所以顺手算出差值。
    // 只跟同项目比：同一条赛道可能今年全马明年半马，跨项目比没意义。
    const key = rec.raceId || rec.raceName;
    const same = a.list.filter(function (r) {
      return (r.raceId || r.raceName) === key && r._valid;
    }).slice();

    const asc = same.slice().sort(function (x, y) {
      return x.date < y.date ? -1 : (x.date > y.date ? 1 : 0);
    });
    const prevOf = {};
    asc.forEach(function (r, i) {
      for (let j = i - 1; j >= 0; j--) {
        if (asc[j].type === r.type) { prevOf[r.id] = asc[j]; break; }
      }
    });

    const courseRuns = same.map(function (r) {
      const prev = prevOf[r.id];
      let deltaText = '';
      let deltaTone = '';
      if (prev) {
        const d = r.chipTime - prev.chipTime;
        if (d === 0) { deltaText = '持平'; deltaTone = 'even'; }
        else if (d < 0) { deltaText = '快 ' + fmt.hms(-d); deltaTone = 'fast'; }
        else { deltaText = '慢 ' + fmt.hms(d); deltaTone = 'slow'; }
      }
      return Object.assign({}, r, {
        _deltaText: deltaText,
        _deltaTone: deltaTone,
        _prevYear: prev ? String(prev.date).slice(0, 4) : ''
      });
    });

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

    // ---- 比赛类别（田协认证等级）：记录里存了就用存的，老记录从赛事库回填 ----
    let grade = rec.raceGrade || '';
    if (!grade && rec.raceId && races.RACE_MAP[rec.raceId]) {
      grade = races.RACE_MAP[rec.raceId].grade || '';
    }

    this.setData({
      ready: true,
      rec: rec,
      pbBanner: pbBanner,
      grid: grid,
      courseRuns: courseRuns,
      courseRunCount: courseRuns.length,
      feelingText: feelingMap[rec.feeling] || '',
      gradeText: grade ? grade + ' 类' : '',
      isSaved: this.justSaved,
      photos: Array.isArray(rec.photos) ? rec.photos : []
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

  // ==================== 证书与照片 ====================

  onAddPhoto() {
    const that = this;
    if (this.data.photoBusy) return;

    const left = media.MAX - this.data.photos.length;
    if (left <= 0) {
      wx.showToast({ title: '最多存 ' + media.MAX + ' 张', icon: 'none' });
      return;
    }

    media.pick(left).then(function (paths) {
      if (!paths.length) return;

      that.setData({ photoBusy: true });
      wx.showLoading({ title: '保存 0/' + paths.length, mask: true });

      return media.add(paths, that.data.rec.id).then(function (res) {
        wx.hideLoading();
        that.setData({ photoBusy: false });

        if (!res.added.length) {
          wx.showToast({ title: '没存上，检查网络再试', icon: 'none' });
          return;
        }

        const photos = that.data.photos.concat(res.added);
        store.save({ id: that.data.rec.id, photos: photos });
        getApp().touch();
        that.setData({ photos: photos });
        wx.showToast({
          title: res.failed ? '存了 ' + res.added.length + ' 张，' + res.failed + ' 张失败' : '已存 ' + res.added.length + ' 张',
          icon: 'none'
        });
      });
    });
  },

  previewPhoto(e) {
    const i = Number(e.currentTarget.dataset.i) || 0;
    media.preview(this.data.photos, this.data.photos[i]);
  },

  onDelPhoto(e) {
    const that = this;
    const i = Number(e.currentTarget.dataset.i);
    const file = this.data.photos[i];
    if (!file) return;

    wx.showModal({
      title: '删掉这张？',
      content: '只删照片，这场成绩和其他信息不动。',
      confirmText: '删除',
      confirmColor: '#7C6CF0',
      success: function (r) {
        if (!r.confirm) return;
        const photos = that.data.photos.slice();
        photos.splice(i, 1);
        store.save({ id: that.data.rec.id, photos: photos });
        media.removeOne(file);
        getApp().touch();
        that.setData({ photos: photos });
      }
    });
  },

  onDelete() {
    const that = this;
    wx.showModal({
      title: '删除这条记录？',
      content: '「' + this.data.rec.raceName + ' ' + this.data.rec._timeText + '」删除后不可恢复',
      confirmText: '删除',
      confirmColor: '#7C6CF0',
      success: function (r) {
        if (!r.confirm) return;
        const files = that.data.photos.slice();
        store.remove(that.data.rec.id);
        // 照片跟着一起清，别在云存储里留孤儿文件
        files.forEach(function (f) { media.removeOne(f); });
        getApp().touch();
        wx.showToast({ title: '已删除', icon: 'success' });
        setTimeout(function () { wx.navigateBack(); }, 600);
      }
    });
  },

  onShareAppMessage() {
    const r = this.data.rec;
    if (!r) return { title: '超能跑' };
    return shareCover.withCover({
      title: r.raceName + ' ' + r._timeText + ' · ' + r.date,
      path: '/pages/index/index'
    });
  },

  onShareTimeline() {
    const r = this.data.rec;
    if (!r) return { title: '超能跑 · 记录每一场马拉松' };
    return { title: r.raceName + ' ' + r._timeText + ' · ' + r.date };
  }
});
