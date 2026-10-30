const store = require('../../utils/store');
const fmt = require('../../utils/format');
const { TYPES, TYPE_MAP } = require('../../data/races');

const HOURS = [];
for (let i = 0; i < 10; i++) HOURS.push(i + ' 时');
const MINS = [];
for (let i = 0; i < 60; i++) MINS.push(fmt.pad(i) + ' 分');
const SECS = [];
for (let i = 0; i < 60; i++) SECS.push(fmt.pad(i) + ' 秒');

const DEFAULT_TIME = {
  full: [4, 0, 0],
  half: [2, 0, 0],
  '10k': [0, 55, 0],
  ultra: [6, 0, 0],
  other: [1, 0, 0]
};

const FEELINGS = [
  { v: 1, label: '崩了' },
  { v: 2, label: '吃力' },
  { v: 3, label: '一般' },
  { v: 4, label: '顺畅' },
  { v: 5, label: '超水平' }
];

Page({
  data: {
    mode: 'create',
    recordId: '',
    race: null,
    manualMode: false,
    hours: HOURS,
    mins: MINS,
    secs: SECS,
    timeCols: [HOURS, MINS, SECS],
    timeValue: [4, 0, 0],
    timeText: '4:00:00',
    timeTouched: false,
    chipTime: 4 * 3600,
    paceText: '--',
    speedText: '--',
    typeChips: TYPES,
    typeIndex: 0,
    distance: 42.195,
    customDistance: '',
    date: '',
    dateEnd: '',
    dateStart: '2015-01-01',
    raceNameInput: '',
    cityInput: '',
    gunTime: '',
    rankOverall: '',
    rankGender: '',
    rankGroup: '',
    bib: '',
    weatherChips: ['晴', '多云', '阴', '小雨', '大雨', '雪', '闷热'],
    weather: '',
    temp: '',
    feelings: FEELINGS,
    feeling: 4,
    note: '',
    showMore: false,
    isEdit: false
  },

  onLoad(options) {
    const today = new Date();
    const todayStr = today.getFullYear() + '-' + fmt.pad(today.getMonth() + 1) + '-' + fmt.pad(today.getDate());
    const endYear = today.getFullYear() + 1;

    this.setData({
      date: todayStr,
      dateEnd: endYear + '-12-31'
    });

    if (options && options.id) {
      this.loadRecord(options.id);
    } else {
      this.applyType('full');
    }
  },

  onShow() {
    const app = getApp();
    if (app.globalData.pendingRace) {
      const race = app.globalData.pendingRace;
      app.globalData.pendingRace = null;
      if (race._manual) {
        this.clearRace();
        return;
      }
      this.applyRace(race);
    }
  },

  // ==================== 加载已有记录 ====================
  loadRecord(id) {
    const rec = store.get(id);
    if (!rec) {
      wx.showToast({ title: '记录不存在', icon: 'none' });
      return;
    }

    const t = rec.chipTime || 0;
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = t % 60;
    let typeIdx = 0;
    for (let i = 0; i < TYPES.length; i++) {
      if (TYPES[i].key === rec.type) { typeIdx = i; break; }
    }

    this.setData({
      mode: 'edit',
      isEdit: true,
      recordId: rec.id,
      race: rec.course ? {
        id: rec.raceId,
        name: rec.raceName,
        city: rec.city,
        province: rec.province,
        start: rec.course.start,
        finish: rec.course.finish,
        gain: rec.course.gain,
        difficulty: rec.course.difficulty,
        altitude: rec.course.altitude,
        feature: rec.course.feature,
        startLL: rec.course.startLL,
        finishLL: rec.course.finishLL
      } : null,
      manualMode: !rec.raceId,
      raceNameInput: rec.raceName || '',
      cityInput: rec.city || '',
      date: rec.date,
      typeIndex: typeIdx,
      timeValue: [h, m, s],
      timeText: fmt.hms(t),
      timeTouched: true,
      chipTime: t,
      gunTime: rec.gunTime ? fmt.hms(rec.gunTime) : '',
      rankOverall: rec.rankOverall || '',
      rankGender: rec.rankGender || '',
      rankGroup: rec.rankGroup || '',
      bib: rec.bib || '',
      weather: rec.weather || '',
      temp: rec.temp || '',
      feeling: rec.feeling || 4,
      note: rec.note || ''
    });

    this.recalc();
  },

  // ==================== 赛事 ====================
  goPickRace() {
    wx.navigateTo({ url: '/pages/race-picker/race-picker' });
  },

  applyRace(race) {
    const type = race.types[0];
    // 默认日期：今年该赛事举办的月份
    const now = new Date();
    const d = now.getFullYear() + '-' + fmt.pad(race.month) + '-01';

    this.setData({
      race: race,
      manualMode: false,
      raceNameInput: race.name,
      cityInput: race.city,
      date: d
    });

    this.applyType(type);
  },

  clearRace() {
    this.setData({
      race: null,
      manualMode: true,
      raceNameInput: '',
      cityInput: ''
    });
  },

  onRaceNameInput(e) {
    this.setData({ raceNameInput: e.detail.value });
  },

  onCityInput(e) {
    this.setData({ cityInput: e.detail.value });
  },

  // ==================== 类型 ====================
  onTypeTap(e) {
    const idx = Number(e.currentTarget.dataset.index);
    this.applyType(TYPES[idx].key, idx);
  },

  applyType(typeKey, idx) {
    const t = TYPE_MAP[typeKey] || TYPE_MAP.other;
    let index = idx;
    if (index === undefined) {
      index = 0;
      for (let i = 0; i < TYPES.length; i++) {
        if (TYPES[i].key === typeKey) { index = i; break; }
      }
    }

    // 只有用户没动过时间，才跟随类型刷新默认值
    if (!this.data.timeTouched) {
      const dft = DEFAULT_TIME[typeKey] || [1, 0, 0];
      this.setData({
        typeIndex: index < 0 ? 0 : index,
        timeValue: dft,
        timeText: dft[0] + ':' + fmt.pad(dft[1]) + ':' + fmt.pad(dft[2]),
        chipTime: dft[0] * 3600 + dft[1] * 60 + dft[2],
        distance: t.distance
      });
    } else {
      this.setData({ typeIndex: index < 0 ? 0 : index, distance: t.distance });
    }
    this.recalc();
  },

  // ==================== 成绩 ====================
  onTimeChange(e) {
    const v = e.detail.value;
    const t = v[0] * 3600 + v[1] * 60 + v[2];
    this.setData({
      timeValue: v,
      chipTime: t,
      timeText: fmt.hms(t),
      timeTouched: true
    });
    this.recalc();
  },

  onGunInput(e) {
    this.setData({ gunTime: e.detail.value });
  },

  recalc() {
    const { chipTime, typeIndex, customDistance } = this.data;
    const t = TYPE_MAP[TYPES[typeIndex].key] || TYPE_MAP.other;
    let dist = t.distance;
    if (t.key === 'other') {
      dist = Number(customDistance) || Number(this.data.distance) || 0;
    }

    this.setData({
      distance: dist,
      paceText: (chipTime > 0 && dist > 0) ? fmt.pace(chipTime, dist) : '--',
      speedText: (chipTime > 0 && dist > 0) ? fmt.speed(chipTime, dist) : '--'
    });
  },

  onDistanceInput(e) {
    this.setData({ customDistance: e.detail.value }, this.recalc);
  },

  // ==================== 其他字段 ====================
  onDateChange(e) {
    this.setData({ date: e.detail.value });
  },

  onWeatherTap(e) {
    const w = e.currentTarget.dataset.v;
    this.setData({ weather: this.data.weather === w ? '' : w });
  },

  onTempInput(e) {
    this.setData({ temp: e.detail.value });
  },

  onFeelingTap(e) {
    this.setData({ feeling: Number(e.currentTarget.dataset.v) });
  },

  onNoteInput(e) {
    this.setData({ note: e.detail.value });
  },

  onRankInput(e) {
    const k = e.currentTarget.dataset.k;
    const o = {};
    o[k] = e.detail.value;
    this.setData(o);
  },

  toggleMore() {
    this.setData({ showMore: !this.data.showMore });
  },

  // ==================== 保存 ====================
  onSave() {
    const d = this.data;

    // 赛事名
    const raceName = d.race ? d.race.name : (d.raceNameInput || '').trim();
    const city = d.race ? d.race.city : (d.cityInput || '').trim();

    if (!raceName) {
      wx.showToast({ title: '请先选择或填写赛事', icon: 'none' });
      return;
    }
    if (!d.chipTime || d.chipTime <= 0) {
      wx.showToast({ title: '请选择完成时间', icon: 'none' });
      return;
    }

    const doSave = () => {
      const typeKey = TYPES[d.typeIndex].key;
      const dist = d.distance || (TYPE_MAP[typeKey] || TYPE_MAP.other).distance;

      const record = {
        id: d.recordId || undefined,
        raceId: d.race ? d.race.id : '',
        raceName: raceName,
        city: city,
        province: d.race ? d.race.province : '',
        date: d.date,
        type: typeKey,
        distance: dist,
        chipTime: d.chipTime,
        gunTime: this.parseTime(d.gunTime) || d.chipTime,
        rankOverall: d.rankOverall || '',
        rankGender: d.rankGender || '',
        rankGroup: d.rankGroup || '',
        bib: d.bib || '',
        weather: d.weather || '',
        temp: d.temp || '',
        feeling: d.feeling,
        note: (d.note || '').trim(),
        course: d.race ? {
          start: d.race.start,
          finish: d.race.finish,
          gain: d.race.gain,
          difficulty: d.race.difficulty,
          altitude: d.race.altitude,
          feature: d.race.feature,
          startLL: d.race.startLL,
          finishLL: d.race.finishLL
        } : null,
        isSeed: false
      };

      const res = store.save(record);
      getApp().touch();

      wx.redirectTo({
        url: '/pages/record-detail/record-detail?id=' + res.record.id + '&saved=1',
        fail: function () {
          wx.navigateBack();
        }
      });
    };

    // 没动过时间 → 二次确认，防止误存默认值
    if (!d.timeTouched && d.mode === 'create') {
      wx.showModal({
        title: '确认成绩',
        content: '完成时间是 ' + fmt.hms(d.chipTime) + '，确定吗？',
        confirmText: '确定',
        cancelText: '再改改',
        success: (r) => { if (r.confirm) doSave(); }
      });
      return;
    }

    doSave();
  },

  /** "3:28:45" 或 "3:28" -> 秒 */
  parseTime(str) {
    if (!str) return 0;
    const parts = String(str).split(':').map(function (x) { return parseInt(x, 10) || 0; });
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 1) return parts[0];
    return 0;
  }
});
