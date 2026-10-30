const store = require('../../utils/store');
const auth = require('../../utils/auth');
const cloud = require('../../utils/cloud');
const signin = require('../../utils/signin');
const fmt = require('../../utils/format');
const limits = require('../../utils/limits');
const badges = require('../../utils/badges');
const { TYPES, TYPE_MAP, RACES, RACE_MAP, resolveRoute } = require('../../data/races');

const TYPE_TEXT = { full: '全马', half: '半马', '10k': '10K', ultra: '超马', trail: '越野', other: '其他' };

// 0-23 时：越野 100K / 168K 跑十几、二十小时都选得到
const HOURS = [];
for (let i = 0; i < 24; i++) HOURS.push(i + ' 时');
const MINS = [];
for (let i = 0; i < 60; i++) MINS.push(fmt.pad(i) + ' 分');
const SECS = [];
for (let i = 0; i < 60; i++) SECS.push(fmt.pad(i) + ' 秒');

const DEFAULT_TIME = {
  full: [4, 0, 0],
  half: [2, 0, 0],
  '10k': [0, 55, 0],
  ultra: [6, 0, 0],
  trail: [8, 0, 0],
  other: [1, 0, 0]
};

const FEELINGS = [
  { v: 1, label: '崩了' },
  { v: 2, label: '吃力' },
  { v: 3, label: '一般' },
  { v: 4, label: '顺畅' },
  { v: 5, label: '超水平' }
];

/**
 * 宽松解析成绩输入，认这些写法：
 *   2:58:44 / 2：58：44 / 25844（5 位以上按 h mm ss）/ 5830（3-4 位按 mm:ss）
 *   2小时58分 / 2h58m / 58分30秒 / 45s
 */
function parseTimeInput(str) {
  if (!str) return 0;
  const s = String(str).trim().toLowerCase();
  if (!s) return 0;

  if (/[:：]/.test(s)) {
    const parts = s.split(/[:：]/).map(function (x) { return parseInt(x, 10) || 0; });
    if (parts.length >= 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return parts[0] || 0;
  }

  if (/[a-z\u4e00-\u9fa5]/.test(s)) {
    const nums = (s.match(/\d+/g) || []).map(Number);
    if (!nums.length) return 0;
    if (/时|小时|h/.test(s)) {
      return (nums[0] || 0) * 3600 + (nums[1] || 0) * 60 + (nums[2] || 0);
    }
    if (/分|m(?!s)/.test(s)) {
      return (nums[0] || 0) * 60 + (nums[1] || 0);
    }
    return nums[0] || 0; // 45s / 45秒
  }

  const d = s.replace(/\D/g, '');
  if (!d) return 0;
  if (d.length >= 5) {
    const h = parseInt(d.slice(0, d.length - 4), 10) || 0;
    const m = parseInt(d.slice(d.length - 4, d.length - 2), 10) || 0;
    const sec = parseInt(d.slice(d.length - 2), 10) || 0;
    return h * 3600 + m * 60 + sec;
  }
  if (d.length >= 3) {
    const m = parseInt(d.slice(0, d.length - 2), 10) || 0;
    const sec = parseInt(d.slice(d.length - 2), 10) || 0;
    return m * 60 + sec;
  }
  return (parseInt(d, 10) || 0) * 60; // 1-2 位当分钟
}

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
    timeInput: '4:00:00',
    timeTouched: false,
    chipTime: 4 * 3600,
    paceText: '--',
    speedText: '--',
    // 时间上限（全马 6h / 半马 3h）
    timeLimitText: '',
    timeOver: false,
    timeOverText: '',
    typeChips: TYPES,
    typeIndex: 0,
    distance: 42.195,
    customDistance: '',
    date: '',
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
    isEdit: false,
    routeYear: 0,
    routeYearText: '',
    routeNote: '',
    routeHasHistory: false,
    routeIsLatest: true,
    routeTooEarly: false,
    // 起终点编辑
    routeEditing: false,
    routeEdited: false,
    startInput: '',
    finishInput: '',
    // 累计爬升
    gainInput: '',
    gainTouched: false,
    dateMin: '1949-01-01',
    dateMax: '',
    sameLast: null,
    // 赛事直搜（不跳页也能选，跟主流跑步 App 一个路子）
    raceKeyword: '',
    raceResults: [],
    // 录入时的 PB 对照：跟现在的个人最好差多少
    pbHintText: '',
    pbHintTone: '',
    // 保存成功后页顶那条浮条（替代原来的弹窗）
    savedBar: null,
    // 页顶的登录提示：记成绩时才问一句，不登录照样能存
    loginHint: false,
    // 底部弹出的登录半屏层：进页面滑上来，像系统半屏弹窗
    loginSheet: false,
    loggingIn: false
  },

  onLoad(options) {
    const today = new Date();
    const todayStr = today.getFullYear() + '-' + fmt.pad(today.getMonth() + 1) + '-' + fmt.pad(today.getDate());

    this.setData({
      date: todayStr,
      // 不限制年份：最早放到 1949，最晚到今天（跑过的比赛不会是未来的）
      dateMin: '1949-01-01',
      dateMax: todayStr
    });

    if (options && options.id) {
      this.loadRecord(options.id);
    } else {
      this.applyType('full');
      // 从主页「我的下一场 · 记这场成绩」过来：赛事名 / 日期先填好
      if (options && options.raceName) {
        this.setData({
          raceNameInput: decodeURIComponent(options.raceName),
          date: options.date || todayStr
        });
        if (options.type) this.applyType(options.type);
      } else {
        // 连续补录的帮手：取最近一场，可一键带出项目和时间
        const mine = store.all().filter(function (r) { return !r.isSeed && r.chipTime > 0; });
        const last = mine[mine.length - 1];
        if (last) {
          this.setData({
            sameLast: {
              raceName: last.raceName,
              timeText: fmt.hms(last.chipTime),
              type: last.type,
              chipTime: last.chipTime
            }
          });
        }
      }
    }

    this.refreshLoginHint();
    this.maybeShowLoginSheet();
  },

  onShow() {
    const app = getApp();
    // pendingRaceFrom === 'target' 的是「我的下一场」选的，这里不抢
    if (app.globalData.pendingRace && app.globalData.pendingRaceFrom !== 'target') {
      const race = app.globalData.pendingRace;
      app.globalData.pendingRace = null;
      app.globalData.pendingRaceFrom = null;
      if (race._manual) {
        this.clearRace();
        return;
      }
      this.applyRace(race);
      return;
    }

    // 从账号页/登录回来后，提示条该消失了
    this.refreshLoginHint();
    this.maybeShowLoginSheet();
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
      timeInput: fmt.hms(t),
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
      note: rec.note || '',
      customDistance: (rec.type === 'other' || rec.type === 'trail') && rec.distance ? String(rec.distance) : '',
      gainInput: (rec.course && rec.course.gain) ? String(rec.course.gain) : '',
      gainTouched: true,
      routeEdited: !!(rec.course && rec.course.routeEdited),
      startInput: (rec.course && rec.course.start) || '',
      finishInput: (rec.course && rec.course.finish) || ''
    });

    // 打开已有记录时，按当年日期校正起终点（赛事路线可能已调整）
    if (rec.raceId) this.applyRoute(rec.date);

    this.recalc();
  },

  // ==================== 赛事 ====================
  goPickRace() {
    wx.navigateTo({ url: '/pages/race-picker/race-picker' });
  },

  /** 赛事库直搜：最多给 6 条，点一下就把路书带出来 */
  onRaceSearch(e) {
    const kw = (e.detail.value || '').trim();
    this.setData({ raceKeyword: kw });
    if (!kw) {
      this.setData({ raceResults: [] });
      return;
    }

    const hits = [];
    for (let i = 0; i < RACES.length && hits.length < 6; i++) {
      const r = RACES[i];
      if (r.name.indexOf(kw) >= 0 ||
        (r.alias && r.alias.indexOf(kw) >= 0) ||
        r.city.indexOf(kw) >= 0 ||
        r.province.indexOf(kw) >= 0 ||
        (r.region && r.region.indexOf(kw) >= 0)) {
        hits.push({
          id: r.id,
          name: r.name,
          city: r.city,
          month: r.month,
          typeText: r.types.map(function (t) { return TYPE_TEXT[t] || t; }).join('/')
        });
      }
    }
    this.setData({ raceResults: hits });
  },

  onPickInlineRace(e) {
    const race = RACE_MAP[e.currentTarget.dataset.id];
    if (!race) return;
    this.setData({ raceKeyword: '', raceResults: [] });
    this.applyRace(race);
    wx.pageScrollTo({ scrollTop: 0, duration: 200 });
  },

  clearRaceSearch() {
    this.setData({ raceKeyword: '', raceResults: [] });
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
      date: d,
      routeEditing: false,
      gainTouched: false,
      raceKeyword: '',
      raceResults: []
    });

    // 按比赛年份取当年实际起终点
    this.applyRoute(d);
    this.applyType(type);
  },

  /**
   * 按比赛日期解析该年份的起终点
   * 顺序：你改过的本地路线 > 赛事库的历史版本 > 赛事库默认值
   */
  applyRoute(dateStr) {
    const race = this.data.race;
    if (!race || !race.id) return;

    const year = Number(String(dateStr).slice(0, 4)) || new Date().getFullYear();
    const r = resolveRoute(race.id, year);
    const ov = store.getRouteOverride(race.id, year);

    const start = (ov && ov.start) || r.start;
    const finish = (ov && ov.finish) || r.finish;

    // 合并进当前 race 对象，供模板直接读
    const nextRace = Object.assign({}, race, {
      start: start,
      finish: finish,
      startLL: r.startLL,
      finishLL: r.finishLL
    });

    const patch = {
      race: nextRace,
      routeYear: year,
      routeYearText: year + ' 年路线',
      routeNote: r.note || '',
      routeHasHistory: !!r.hasHistory,
      routeIsLatest: !!r.isLatest,
      routeTooEarly: !!r.tooEarly,
      routeEditing: false,
      routeEdited: !!ov,
      startInput: start,
      finishInput: finish
    };

    if (!this.data.gainTouched) patch.gainInput = String(race.gain || '');

    this.setData(patch);
  },

  // ==================== 起终点修改 ====================
  startRouteEdit() {
    const race = this.data.race;
    if (!race) return;
    this.setData({
      routeEditing: true,
      startInput: race.start || '',
      finishInput: race.finish || ''
    });
  },

  cancelRouteEdit() {
    const race = this.data.race || {};
    this.setData({
      routeEditing: false,
      startInput: race.start || '',
      finishInput: race.finish || ''
    });
  },

  onStartInput(e) {
    this.setData({ startInput: e.detail.value });
  },

  onFinishInput(e) {
    this.setData({ finishInput: e.detail.value });
  },

  saveRouteEdit() {
    const s = (this.data.startInput || '').trim();
    const f = (this.data.finishInput || '').trim();
    if (!s || !f) {
      wx.showToast({ title: '起点和终点都要填', icon: 'none' });
      return;
    }

    const race = Object.assign({}, this.data.race, { start: s, finish: f });
    this.setData({
      race: race,
      routeEditing: false,
      routeEdited: true,
      startInput: s,
      finishInput: f
    });

    // 记住这场、这一年的路线，下次录同一场同年份会自动带出
    if (race.id && this.data.routeYear) {
      store.setRouteOverride(race.id, this.data.routeYear, { start: s, finish: f });
    }
    wx.showToast({ title: '已记住这条路线', icon: 'none' });
  },

  resetRoute() {
    const race = this.data.race;
    if (!race || !race.id) return;

    const year = this.data.routeYear || new Date().getFullYear();
    const r = resolveRoute(race.id, year);
    store.clearRouteOverride(race.id, year);

    this.setData({
      race: Object.assign({}, race, {
        start: r.start,
        finish: r.finish,
        startLL: r.startLL,
        finishLL: r.finishLL
      }),
      routeEditing: false,
      routeEdited: false,
      startInput: r.start,
      finishInput: r.finish
    });
    wx.showToast({ title: '已恢复赛事库路线', icon: 'none' });
  },

  onGainInput(e) {
    this.setData({ gainInput: e.detail.value, gainTouched: true });
  },

  clearRace() {
    this.setData({
      race: null,
      manualMode: true,
      raceNameInput: '',
      cityInput: '',
      raceKeyword: '',
      raceResults: []
    });
  },

  /** 历史成绩多？从录入页直接进批量导入 */
  goImport() {
    wx.navigateTo({ url: '/pages/import/import' });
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

    // 越野要填距离和爬升，直接把「更多信息」展开
    if (typeKey === 'trail' && !this.data.showMore) {
      this.setData({ showMore: true });
    }

    // 只有用户没动过时间，才跟随类型刷新默认值
    if (!this.data.timeTouched) {
      const dft = DEFAULT_TIME[typeKey] || [1, 0, 0];
      this.setData({
        typeIndex: index < 0 ? 0 : index,
        distance: t.distance
      });
      this.setTime(dft[0] * 3600 + dft[1] * 60 + dft[2], false);
    } else {
      this.setData({ typeIndex: index < 0 ? 0 : index, distance: t.customDistance ? (Number(this.data.customDistance) || t.distance) : t.distance });
    }
    this.recalc();
  },

  /** 统一设置完成时间：大输入框 / 滚轮 / 程序赋值都走这里 */
  setTime(t, touched) {
    const h = Math.min(23, Math.floor(t / 3600));
    this.setData({
      chipTime: t,
      timeText: fmt.hms(t),
      timeInput: fmt.hms(t),
      timeValue: [h, Math.floor((t % 3600) / 60), t % 60],
      timeTouched: touched === undefined ? true : touched
    });
    this.recalc();
  },

  // ==================== 成绩 ====================
  /** 键盘直输：边打边认，配速即时跟着变 */
  onTimeInput(e) {
    const raw = e.detail.value;
    this.setData({ timeInput: raw, timeTouched: true });

    const t = parseTimeInput(raw);
    if (t > 0) {
      this.setData({ chipTime: t, timeText: fmt.hms(t) });
      this.recalc();
    }
  },

  /** 收起键盘时把写法归一成 2:58:44 */
  onTimeBlur() {
    const raw = this.data.timeInput || '';
    const t = parseTimeInput(raw);
    if (t > 0) {
      this.setTime(t);
      return;
    }
    if (raw.replace(/\D/g, '')) {
      wx.showToast({ title: '没认出这个写法，已还原', icon: 'none' });
    }
    this.setData({ timeInput: fmt.hms(this.data.chipTime) });
  },

  onTimeChange(e) {
    const v = e.detail.value;
    const t = v[0] * 3600 + v[1] * 60 + v[2];
    this.setTime(t);
  },

  /** 同上一场：项目和时间一键带出，改个时间就能存 */
  onSameLast() {
    const sl = this.data.sameLast;
    if (!sl) return;
    this.applyType(sl.type);
    this.setTime(sl.chipTime, true);
    wx.showToast({ title: '已带出，改下时间就能存', icon: 'none' });
  },

  onGunInput(e) {
    this.setData({ gunTime: e.detail.value });
  },

  recalc() {
    const { chipTime, typeIndex, customDistance } = this.data;
    const t = TYPE_MAP[TYPES[typeIndex].key] || TYPE_MAP.other;
    let dist = t.distance;
    if (t.customDistance) {
      dist = Number(customDistance) || 0;
      if (!dist) dist = t.key === 'trail' ? 50 : 0;
    }

    // 全马 6 小时、半马 3 小时以内，超了先提醒
    const lim = limits.check(t.key, chipTime);

    // 跟当前 PB 比一句：编辑这条记录时先把它自己排除，避免「跟自己打平」
    const selfId = this.data.recordId;
    const pool = store.all().filter(function (r) { return r.id !== selfId && r.chipTime > 0; });
    let best = null;
    pool.forEach(function (r) {
      if (r.type !== t.key) return;
      if (t.key === 'trail' && Math.abs((r.distance || 0) - dist) > 5) return;
      if (!best || r.chipTime < best.chipTime) best = r;
    });

    const short = (TYPE_MAP[t.key] || TYPE_MAP.other).short || '';
    let pbHintText = '';
    let pbHintTone = '';
    if (chipTime > 0) {
      if (!best) {
        pbHintText = '这会是你的第一个' + short + '成绩';
        pbHintTone = 'first';
      } else if (chipTime < best.chipTime) {
        pbHintText = '比现在的' + short + ' PB 快 ' + fmt.diff(best.chipTime, chipTime).replace('+', '');
        pbHintTone = 'good';
      } else if (chipTime > best.chipTime) {
        pbHintText = '比现在的' + short + ' PB 慢 ' + fmt.diff(chipTime, best.chipTime).replace('+', '');
        pbHintTone = 'slow';
      } else {
        pbHintText = '和现在的' + short + ' PB 打平';
        pbHintTone = 'even';
      }
    }

    this.setData({
      distance: dist,
      paceText: (chipTime > 0 && dist > 0) ? fmt.pace(chipTime, dist) : '--',
      speedText: (chipTime > 0 && dist > 0) ? fmt.speed(chipTime, dist) : '--',
      pbHintText: pbHintText,
      pbHintTone: pbHintTone,
      timeLimitText: lim.hasLimit ? (lim.label + '不超过 ' + lim.limitText) : '',
      timeOver: !lim.ok && chipTime > 0,
      timeOverText: !lim.ok && chipTime > 0
        ? ('现在是 ' + fmt.hms(chipTime) + '，比 ' + lim.limitText + ' 多了 ' + fmt.hmsLoose(lim.over))
        : ''
    });
  },

  onDistanceInput(e) {
    this.setData({ customDistance: e.detail.value }, this.recalc);
  },

  // ==================== 其他字段 ====================
  onDateChange(e) {
    const d = e.detail.value;
    this.setData({ date: d });
    // 日期变了，起终点可能随之不同
    this.applyRoute(d);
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

  // ==================== 登录提示 ====================
  /**
   * 页顶那条「登录后换手机不丢」
   * ------------------------------------------------------------------
   * 只在新增记录时出现，而且只在「现在没登录着」时出现：
   *   · 编辑老记录 → 不打扰（改个错字被推销登录很烦）
   *   · 已登录 → 不出现（打开小程序就自动登录了，多数人看不到这条是正常的）
   *   · 点过「先不用」→ 静默 7 天，之后再温和提一次
   *   · 没配云开发 → 没得登，不出现
   * 它只是一条提示，不挡保存。
   */
  refreshLoginHint() {
    const on = this.data.mode !== 'edit'
      && !auth.isLoggedIn()
      && auth.shouldPromptLogin()
      && cloud.available();

    if (on !== this.data.loginHint) this.setData({ loginHint: on });
  },

  // ==================== 登录弹层（底部滑上来） ====================
  /**
   * 进页面时从屏幕底部滑上来的半屏登录层（像其他小程序那样）。
   * 只在提示条该出现时出现；用户点「先不用」走 7 天静默，
   * 点遮罩只收起弹层（提示条还在，下次进来还会再弹）。
   */
  maybeShowLoginSheet() {
    if (!this.data.loginHint || this.data.loginSheet) return;
    setTimeout(() => {
      // 等转场动画结束再弹，避免和页面进入动画抢戏
      if (this.data.loginHint && !this.data.loginSheet) {
        this.setData({ loginSheet: true });
      }
    }, 450);
  },

  onLoginSheetClose() {
    this.setData({ loginSheet: false });
  },

  /** 弹层里的「先不用」：和提示条 ✕ 同一条 7 天静默链路 */
  onLoginSheetLater() {
    auth.skipBind();
    this.setData({ loginSheet: false, loginHint: false });
  },

  /**
   * 登录动作（提示条按钮和弹层大按钮共用）
   * @param {boolean} confirmed 弹层大按钮本身就是确认，不再弹二次确认框
   */
  doLogin(confirmed) {
    const that = this;
    if (this.data.loggingIn) return;
    this.setData({ loggingIn: true });

    signin.signIn(function (done, total) {
      wx.showLoading({ title: '照片 ' + done + '/' + total, mask: true });
    }, { confirmed: confirmed }).then(function (r) {
      that.setData({ loggingIn: false, loginSheet: false });

      // 用户在确认框点了「先不用」：不是出错，别弹失败提示
      if (r && r.code === 'CANCEL') return;

      if (!r || !r.ok) {
        wx.showToast({ title: (r && r.message) || '登录没成功，稍后再试', icon: 'none', duration: 2600 });
        return;
      }

      that.setData({ loginHint: false });
      wx.showToast({ title: r.photoNote || '已登录，记录会自动备份', icon: 'none', duration: 2200 });
      getApp().touch();
    });
  },

  /** 就地登录：不跳页，不打断正在填的表单（提示条小按钮，保留确认框） */
  onLoginTap() {
    this.doLogin(false);
  },

  /** 弹层大按钮：弹层本身就是确认，直接登录 */
  onLoginSheetGo() {
    this.doLogin(true);
  },

  /** 先不用：这次不再提，「我的」里随时能登 */
  onLoginLater() {
    auth.skipBind();
    this.setData({ loginHint: false });
  },

  // ==================== 保存 ====================
  /**
   * 保存：不拦登录、不弹二次确认，直接落库。
   * 没登录时只存在这台手机 —— 这条代价写在浮条里，不写成拦路的弹窗。
   */
  onSave() {
    this.doSave();
  },

  doSave() {
    const d = this.data;

    // 赛事名
    const raceName = d.race ? d.race.name : (d.raceNameInput || '').trim();
    if (!raceName) {
      wx.showToast({ title: '请先选择或填写赛事', icon: 'none' });
      return;
    }
    if (!d.chipTime || d.chipTime <= 0) {
      wx.showToast({ title: '请选择完成时间', icon: 'none' });
      return;
    }

    // 全马 6 小时、半马 3 小时上限：超了先问一句再存
    const lim = limits.check(TYPES[d.typeIndex].key, d.chipTime);
    if (!lim.ok) {
      wx.showModal({
        title: lim.label + '成绩超上限',
        content: d.timeOverText + '。\n是不是小时选错了？如果这就是官方净成绩，可以继续保存。',
        confirmText: '仍要保存',
        cancelText: '回去改',
        success: (r) => { if (r.confirm) this.commitSave(); }
      });
      return;
    }

    this.commitSave();
  },

  /** 校验都过了，落库 */
  commitSave() {
    const that = this;
    const d = this.data;
    const raceName = d.race ? d.race.name : (d.raceNameInput || '').trim();
    const city = d.race ? d.race.city : (d.cityInput || '').trim();

    const doSave = () => {
      const typeKey = TYPES[d.typeIndex].key;
      const dist = d.distance || (TYPE_MAP[typeKey] || TYPE_MAP.other).distance;

      const record = {
        id: d.recordId || undefined,
        raceId: d.race ? d.race.id : '',
        raceName: raceName,
        city: city,
        province: d.race ? d.race.province : '',
        raceGrade: d.race ? (d.race.grade || '') : '',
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
          gain: Number(d.gainInput) || d.race.gain || 0,
          difficulty: d.race.difficulty,
          altitude: d.race.altitude,
          feature: d.race.feature,
          startLL: d.race.startLL,
          finishLL: d.race.finishLL,
          routeFrom: d.routeYear || 0,
          routeEdited: !!d.routeEdited
        } : null,
        isSeed: false
      };

      const before = badges.counts(store.all());
      const res = store.save(record);
      getApp().touch();

      // 跨过 5/10/30/50/100 场就记下来
      const nb = badges.newly(before, store.all());
      getApp().globalData.newBadges = nb;

      // 改老记录：存完就回去，别把编辑页留在这儿
      if (d.mode === 'edit') {
        wx.showToast({ title: '已保存', icon: 'success' });
        setTimeout(function () { wx.navigateBack(); }, 480);
        return;
      }

      // 新记录：不弹窗，页顶留一条浮条，表单立刻清空接着记下一场
      that.afterSave(res.record, nb);
    };

    doSave();
  },

  /**
   * 保存成功之后
   * ------------------------------------------------------------
   * 以前这里弹一个「再记一场 / 看详情」的窗，连录十场就要多点十次。
   * 现在改成：页顶浮一条长条（带成绩和新徽章），表单自己清空 ——
   * 想接着记就直接填，想看详情就点浮条上那一下，什么都不点也行。
   */
  afterSave(record, newBadges) {
    this.setData({
      savedBar: {
        id: record.id,
        line: record.raceName + ' · ' + fmt.hms(record.chipTime),
        badgeText: (newBadges && newBadges.length) ? badges.unlockText(newBadges) : '',
        // 没登录就别只说「已保存」，说清楚它只在这台手机上
        localOnly: !auth.isLoggedIn()
      }
    });
    wx.showToast({ title: '已保存', icon: 'success', duration: 1000 });
    this.resetAfterSave();
  },

  onSavedDetail() {
    const bar = this.data.savedBar;
    if (!bar || !bar.id) return;
    this.setData({ savedBar: null });
    wx.redirectTo({
      url: '/pages/record-detail/record-detail?id=' + bar.id + '&saved=1',
      fail: function () { wx.navigateBack(); }
    });
  },

  dismissSaved() {
    this.setData({ savedBar: null });
  },

  /**
   * 存完一场之后清空表单，回到页顶
   * ------------------------------------------------------------
   * 赛事也要清：下一场肯定是另一场比赛，留着上一场反而要去删。
   * 项目（全马/半马）保留：连续补录大多是同一项目，少点一次。
   */
  resetAfterSave() {
    const today = new Date();
    const todayStr = today.getFullYear() + '-' + fmt.pad(today.getMonth() + 1) + '-' + fmt.pad(today.getDate());
    const typeKey = TYPES[this.data.typeIndex].key;
    const t = TYPE_MAP[typeKey] || TYPE_MAP.other;

    this.setData({
      mode: 'create',
      isEdit: false,
      recordId: '',
      race: null,
      raceNameInput: '',
      cityInput: '',
      raceKeyword: '',
      raceResults: [],
      date: todayStr,
      distance: t.distance,
      customDistance: '',
      gunTime: '',
      rankOverall: '',
      rankGender: '',
      rankGroup: '',
      bib: '',
      weather: '',
      temp: '',
      feeling: 4,
      note: '',
      showMore: typeKey === 'trail',
      gainInput: '',
      gainTouched: false,
      routeEditing: false,
      routeEdited: false,
      routeYear: 0,
      routeYearText: '',
      routeNote: '',
      routeHasHistory: false,
      routeIsLatest: true,
      routeTooEarly: false,
      sameLast: null
    });

    // 时间回到该类型的默认值（timeTouched=false，不会再有「确认成绩」那一步）
    const dft = DEFAULT_TIME[typeKey] || [1, 0, 0];
    this.setTime(dft[0] * 3600 + dft[1] * 60 + dft[2], false);

    wx.pageScrollTo({ scrollTop: 0, duration: 200 });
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
