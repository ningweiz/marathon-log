/**
 * 年度总结视图模型
 * ------------------------------------------------------------------
 * 输入：全部记录 + 年份
 * 输出：一个年份的「成绩单」——跑了几场、多远、多快、PB 了几次、
 *       每个月都在哪儿跑，以及每一场（当年各项目最快的带标记）。
 * 页面 pages/year/year 和回归测试 tools/test-year.js 共用。
 * ------------------------------------------------------------------
 */

const { analyze } = require('./pb');
const fmt = require('./format');

/** 数据里出现过的年份，倒序（新年在前） */
function yearList(records) {
  const set = {};
  (records || []).forEach(function (r) {
    const info = fmt.parseDate(r.date);
    if (info.y) set[info.y] = 1;
  });
  return Object.keys(set).map(Number).sort(function (a, b) { return b - a; });
}

/**
 * @param {Array} records 全部记录
 * @param {Number} year 年份
 */
function buildYearReport(records, year) {
  const a = analyze(records || []);
  const all = a.list.filter(function (r) {
    return r._dateInfo && r._dateInfo.y === Number(year);
  });
  const valid = all.filter(function (r) { return r._valid; });

  // ---------- 汇总 ----------
  let totalDistance = 0;
  let totalTime = 0;
  const citySet = {};
  const raceSet = {};
  valid.forEach(function (r) {
    totalDistance += r.distance;
    totalTime += r.chipTime;
    const c = (r.city || '').trim();
    if (c) citySet[c] = 1;
    if (r.raceName) raceSet[r.raceName] = 1;
  });

  // ---------- 年度各项目最好（全马 / 半马 / 越野各档分开比） ----------
  const bestByKey = {};
  valid.forEach(function (r) {
    const k = r._pbKey;
    if (!bestByKey[k] || r.chipTime < bestByKey[k].chipTime) bestByKey[k] = r;
  });
  function bestText(key) {
    const b = bestByKey[key];
    if (!b) return null;
    return {
      id: b.id,
      timeText: b._timeText,
      raceName: b.raceName,
      city: b.city,
      dateText: b._dateInfo.full,
      paceText: b._paceText
    };
  }
  const bestFull = bestText('full');
  const bestHalf = bestText('half');
  // 越野取最长距离档作为代表
  const trailKeys = Object.keys(bestByKey).filter(function (k) { return k.indexOf('trail_') === 0; });
  let bestTrail = null;
  trailKeys.forEach(function (k) {
    const b = bestByKey[k];
    if (!bestTrail || b.distance > bestTrail.distance) bestTrail = b;
  });

  // ---------- 年度 PB 时刻 ----------
  const pbEvents = a.pbTimeline.filter(function (p) { return p.year === Number(year); });
  let bigImprove = null;
  pbEvents.forEach(function (p) {
    if (p.improve > 0 && (!bigImprove || p.improve > bigImprove.improve)) bigImprove = p;
  });

  // ---------- 月历（12 个月各跑几场） ----------
  const monthCount = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  valid.forEach(function (r) {
    const m = r._dateInfo.m;
    if (m >= 1 && m <= 12) monthCount[m - 1]++;
  });
  const maxMonth = Math.max.apply(null, monthCount.concat([1]));
  const months = monthCount.map(function (c, i) {
    return {
      m: i + 1,
      count: c,
      pct: c ? Math.max(10, Math.round((c / maxMonth) * 100)) : 0
    };
  });

  // ---------- 每一场（正序） ----------
  const bestIds = {};
  Object.keys(bestByKey).forEach(function (k) { bestIds[bestByKey[k].id] = 1; });
  const races = valid.slice().sort(function (x, y) {
    return x.date < y.date ? -1 : 1;
  }).map(function (r) {
    return {
      id: r.id,
      dateText: r._dateInfo.md,
      raceName: r.raceName,
      city: r.city,
      typeLabel: r._typeLabel,
      timeText: r._timeText,
      paceText: r._paceText,
      isBest: !!bestIds[r.id]   // 当年这个项目的最快
    };
  });

  // ---------- 一句话 ----------
  const count = valid.length;
  let headline = '';
  if (count > 0) {
    headline = '跑了 ' + count + ' 场 · ' + (Math.round(totalDistance * 10) / 10) + ' 公里';
    if (pbEvents.length > 0) {
      headline += ' · 刷新 PB ' + pbEvents.length + ' 次';
    }
  }

  return {
    year: Number(year),
    empty: count === 0,
    count: count,
    totalDistance: Math.round(totalDistance * 10) / 10,
    totalTime: totalTime,
    totalTimeText: fmt.humanDuration(totalTime),
    cities: Object.keys(citySet).length,
    cityNames: Object.keys(citySet),
    raceCount: Object.keys(raceSet).length,
    bestFull: bestFull,
    bestHalf: bestHalf,
    bestTrail: bestTrail ? {
      id: bestTrail.id,
      timeText: bestTrail._timeText,
      raceName: bestTrail.raceName,
      city: bestTrail.city,
      dateText: bestTrail._dateInfo.full,
      paceText: bestTrail._paceText,
      typeLabel: bestTrail._typeLabel
    } : null,
    pbCount: pbEvents.length,
    pbEvents: pbEvents,
    bigImprove: bigImprove ? {
      raceName: bigImprove.raceName,
      typeLabel: bigImprove.typeLabel,
      improveText: bigImprove.improveText,
      timeText: bigImprove.timeText
    } : null,
    months: months,
    races: races,
    headline: headline
  };
}

module.exports = { buildYearReport, yearList };
