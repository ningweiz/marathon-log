/**
 * 成绩分析引擎
 * ------------------------------------------------------------------
 * 输入：全部记录
 * 输出：一个可以直接喂给页面渲染的「视图模型」
 *
 * 关键逻辑：
 *  1. 同一项目（全马/半马/10K...）之间才可比，跨项目不比
 *  2. 按日期升序遍历，逐场比较出「当时的 PB」，从而标记出每一次刷新
 *  3. 每类项目当前最快的，就是「当前 PB」
 * ------------------------------------------------------------------
 */

const fmt = require('./format');
const { TYPE_MAP, RACE_MAP } = require('../data/races');

/** 该记录是否可用于成绩统计 */
function isValid(r) {
  return r && r.chipTime > 0 && r.distance > 0;
}

/**
 * @param {Array} records 已按日期倒序的记录
 */
function analyze(records) {
  const list = (records || []).slice();

  // ---------- 基础字段补齐 ----------
  list.forEach(function (r) {
    const t = TYPE_MAP[r.type] || TYPE_MAP.other;
    r._typeLabel = t.short;
    r._typeFull = t.label;
    if (!r.distance) r.distance = t.distance;
    r._timeText = fmt.hms(r.chipTime);
    r._paceText = fmt.pace(r.chipTime, r.distance);
    r._dateInfo = fmt.parseDate(r.date);
    r._weekday = fmt.weekday(r.date);
    r._valid = isValid(r);
    r._pbLabel = '';
    r._improve = 0;
    r._gainText = (r.course && r.course.gain) ? (r.course.gain + 'm 爬升')
      : ((r.course && r.course.difficulty) ? '路书已记录' : '路书待补');
  });

  // ---------- 正序遍历，标记 PB ----------
  const asc = list.slice().sort(function (a, b) {
    if (a.date === b.date) return (a.createdAt || 0) - (b.createdAt || 0);
    return a.date < b.date ? -1 : 1;
  });

  const bestSoFar = {};   // type -> { time, record }
  const pbTimeline = [];  // 所有 PB 事件

  asc.forEach(function (r) {
    if (!r._valid) return;
    const key = r.type || 'other';
    const prev = bestSoFar[key];

    if (!prev) {
      bestSoFar[key] = { time: r.chipTime, record: r };
      r._pbLabel = 'FIRST';
      r._isFirstOfType = true;
      pbTimeline.push({
        date: r.date,
        year: r._dateInfo.y,
        type: r.type,
        typeLabel: r._typeLabel,
        raceName: r.raceName,
        city: r.city,
        time: r.chipTime,
        timeText: r._timeText,
        paceText: r._paceText,
        improve: 0,
        improveText: '首次' + r._typeLabel,
        recordId: r.id
      });
    } else if (r.chipTime < prev.time) {
      const gain = prev.time - r.chipTime;
      r._pbLabel = 'PB';
      r._improve = gain;
      r._improveText = '刷新 ' + fmt.diff(prev.time, r.chipTime).replace('+', '');
      bestSoFar[key] = { time: r.chipTime, record: r };
      pbTimeline.push({
        date: r.date,
        year: r._dateInfo.y,
        type: r.type,
        typeLabel: r._typeLabel,
        raceName: r.raceName,
        city: r.city,
        time: r.chipTime,
        timeText: r._timeText,
        paceText: r._paceText,
        improve: gain,
        improveText: '快 ' + fmt.diff(prev.time, r.chipTime).replace('+', ''),
        recordId: r.id
      });
    }
  });

  // ---------- 当前 PB ----------
  const pbs = {};   // type -> { record, time, timeText, paceText }
  Object.keys(bestSoFar).forEach(function (k) {
    const b = bestSoFar[k];
    b.record._isCurrentPB = true;
    pbs[k] = {
      type: k,
      typeLabel: (TYPE_MAP[k] || TYPE_MAP.other).short,
      typeFull: (TYPE_MAP[k] || TYPE_MAP.other).label,
      record: b.record,
      time: b.time,
      timeText: fmt.hms(b.time),
      paceText: fmt.pace(b.time, b.record.distance),
      raceName: b.record.raceName,
      city: b.record.city,
      date: b.record.date,
      dateText: b.record._dateInfo.full
    };
  });

  // 每条记录与当前 PB 的差距
  list.forEach(function (r) {
    if (!r._valid || !pbs[r.type]) { r._gapText = ''; return; }
    const gap = r.chipTime - pbs[r.type].time;
    if (gap === 0) {
      r._gapText = '个人最好';
      r._gapPositive = false;
    } else {
      r._gapText = '慢 ' + fmt.diff(r.chipTime, pbs[r.type].time).replace('+', '');
      r._gapPositive = true;
    }
  });

  // ---------- 汇总 ----------
  const valid = list.filter(function (r) { return r._valid; });
  let totalDistance = 0;
  let totalTime = 0;
  valid.forEach(function (r) {
    totalDistance += r.distance;
    totalTime += r.chipTime;
  });

  const years = valid.map(function (r) { return r._dateInfo.y; }).filter(Boolean);
  const minYear = years.length ? Math.min.apply(null, years) : 0;
  const maxYear = years.length ? Math.max.apply(null, years) : 0;

  const totals = {
    count: valid.length,
    totalDistance: Math.round(totalDistance * 10) / 10,
    totalTime: totalTime,
    totalTimeText: fmt.hms(totalTime),
    minYear: minYear,
    maxYear: maxYear,
    span: minYear && maxYear ? (maxYear - minYear + 1) : 0,
    cities: 0,
    races: 0
  };

  // 城市 / 赛事去重
  const citySet = {}, raceSet = {};
  valid.forEach(function (r) {
    if (r.city) citySet[r.city] = 1;
    if (r.raceName) raceSet[r.raceName] = 1;
  });
  totals.cities = Object.keys(citySet).length;
  totals.races = Object.keys(raceSet).length;

  // ---------- 按年聚合 ----------
  const yearMap = {};
  valid.forEach(function (r) {
    const y = r._dateInfo.y;
    if (!y) return;
    if (!yearMap[y]) {
      yearMap[y] = { year: y, count: 0, distance: 0, time: 0, best: null, bestFull: null, bestHalf: null, list: [] };
    }
    const g = yearMap[y];
    g.count++;
    g.distance += r.distance;
    g.time += r.chipTime;
    g.list.push(r);
    // 年度最佳：全马优先，没有全马才用半马（不同距离不能直接比时间）
    if (r.type === 'full') {
      if (!g.bestFull || r.chipTime < g.bestFull.chipTime) g.bestFull = r;
    } else if (r.type === 'half') {
      if (!g.bestHalf || r.chipTime < g.bestHalf.chipTime) g.bestHalf = r;
    }
  });

  const yearStats = Object.keys(yearMap).map(function (k) {
    const g = yearMap[k];
    const best = g.bestFull || g.bestHalf;
    return {
      year: g.year,
      count: g.count,
      distance: Math.round(g.distance * 10) / 10,
      timeText: fmt.hms(g.time),
      bestTimeText: best ? best._timeText : '--',
      bestRace: best ? best.raceName : '',
      bestTypeLabel: best ? best._typeLabel : ''
    };
  }).sort(function (a, b) { return a.year - b.year; });

  // 柱状图高度（百分比）
  const maxCount = Math.max.apply(null, yearStats.map(function (y) { return y.count; }).concat([1]));
  yearStats.forEach(function (y) {
    y.barPct = Math.round((y.count / maxCount) * 100);
    if (y.barPct < 8) y.barPct = 8;
  });

  // ---------- 按类型分布 ----------
  const typeMap = {};
  valid.forEach(function (r) {
    const k = r.type || 'other';
    if (!typeMap[k]) {
      typeMap[k] = { type: k, label: (TYPE_MAP[k] || TYPE_MAP.other).short, count: 0 };
    }
    typeMap[k].count++;
  });
  const typeStats = Object.keys(typeMap).map(function (k) { return typeMap[k]; })
    .sort(function (a, b) { return b.count - a.count; });
  const maxType = Math.max.apply(null, typeStats.map(function (t) { return t.count; }).concat([1]));
  typeStats.forEach(function (t) {
    t.pct = Math.round((t.count / maxType) * 100);
  });

  // ---------- 城市分布 ----------
  const cityMap = {};
  valid.forEach(function (r) {
    const c = r.city || '未知';
    if (!cityMap[c]) cityMap[c] = { city: c, count: 0, distance: 0 };
    cityMap[c].count++;
    cityMap[c].distance += r.distance;
  });
  const cityStats = Object.keys(cityMap).map(function (k) {
    const c = cityMap[k];
    return { city: c.city, count: c.count, distance: Math.round(c.distance * 10) / 10 };
  }).sort(function (a, b) { return b.count - a.count || b.distance - a.distance; });
  const maxCity = Math.max.apply(null, cityStats.map(function (c) { return c.count; }).concat([1]));
  cityStats.forEach(function (c) { c.pct = Math.max(6, Math.round((c.count / maxCity) * 100)); });

  // ---------- 同一赛事最佳（赛道 PB） ----------
  const courseBest = {};
  valid.forEach(function (r) {
    const key = r.raceId || r.raceName;
    if (!key) return;
    if (!courseBest[key] || r.chipTime < courseBest[key].chipTime) {
      courseBest[key] = r;
    }
  });

  // 给赛事列表加「在这条赛道的最好成绩」
  list.forEach(function (r) {
    const key = r.raceId || r.raceName;
    const best = courseBest[key];
    r._courseBest = best && best.id === r.id;
    r._courseCount = 0;
  });
  const courseCount = {};
  valid.forEach(function (r) {
    const key = r.raceId || r.raceName;
    courseCount[key] = (courseCount[key] || 0) + 1;
  });
  list.forEach(function (r) {
    const key = r.raceId || r.raceName;
    r._courseCount = courseCount[key] || 0;
  });

  // ---------- 全马成绩趋势（按时间正序，用于折线图） ----------
  const fullTrend = asc.filter(function (r) {
    return r._valid && r.type === 'full';
  }).map(function (r) {
    return {
      date: r.date,
      year: r._dateInfo.y,
      time: r.chipTime,
      timeText: r._timeText,
      paceSec: Math.round(r.chipTime / r.distance),
      raceName: r.raceName,
      id: r.id
    };
  });

  // ---------- 年度分组（列表页用） ----------
  const grouped = [];
  let curYear = null;
  let curGroup = null;
  list.forEach(function (r) {
    const y = r._dateInfo.y;
    if (y !== curYear) {
      curYear = y;
      curGroup = { year: y, count: 0, records: [] };
      grouped.push(curGroup);
    }
    curGroup.count++;
    curGroup.records.push(r);
  });

  return {
    list: list,
    pbs: pbs,
    pbTimeline: pbTimeline.reverse(),
    totals: totals,
    yearStats: yearStats,
    typeStats: typeStats,
    cityStats: cityStats,
    fullTrend: fullTrend,
    grouped: grouped,
    courseBest: courseBest
  };
}

module.exports = { analyze, isValid };
