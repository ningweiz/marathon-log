/**
 * 年度总结 + 赛事库标记 回归测试
 */
const storage = {};
global.wx = {
  getStorageSync: function (k) { return storage[k] === undefined ? '' : JSON.parse(JSON.stringify(storage[k])); },
  setStorageSync: function (k, v) { storage[k] = JSON.parse(JSON.stringify(v)); },
  removeStorageSync: function (k) { delete storage[k]; },
  showToast: function () { },
  showModal: function () { }
};
global.getApp = function () { return { globalData: {} }; };

const { buildYearReport, yearList } = require('../miniprogram/utils/year-report');
const store = require('../miniprogram/utils/store');

let pass = 0, fail = 0;
function check(n, c, d) {
  if (c) { pass++; console.log('  ✅ ' + n); }
  else { fail++; console.log('  ❌ ' + n + (d ? ' → ' + d : '')); }
}

const records = [
  { id: 'a1', date: '2024-03-24', raceName: '无锡马拉松', city: '无锡', type: 'full', distance: 42.195, chipTime: 12000 },
  { id: 'a2', date: '2024-11-03', raceName: '北京马拉松', city: '北京', type: 'full', distance: 42.195, chipTime: 11400 },
  { id: 'a3', date: '2024-05-19', raceName: '通州半马', city: '北京', type: 'half', distance: 21.0975, chipTime: 5400 },
  { id: 'a4', date: '2026-04-12', raceName: '厦门马拉松', city: '厦门', type: 'full', distance: 42.195, chipTime: 10800 },
  { id: 'a5', date: '2026-09-20', raceName: '崇礼越野', city: '张家口', type: 'trail', distance: 50, chipTime: 18000 }
];

console.log('\n=== 年度总结 ===');
const years = yearList(records);
check('年份列表倒序', years.join(',') === '2026,2024', years.join(','));

const r2024 = buildYearReport(records, 2024);
check('2024 完赛 3 场', r2024.count === 3, r2024.count);
check('2024 总里程', Math.abs(r2024.totalDistance - 105.49) < 0.1, r2024.totalDistance);
check('2024 全马最好是 3:10:00', r2024.bestFull && r2024.bestFull.timeText === '3:10:00', r2024.bestFull && r2024.bestFull.timeText);
check('2024 半马最好是 1:30:00', r2024.bestHalf && r2024.bestHalf.timeText === '1:30:00', r2024.bestHalf && r2024.bestHalf.timeText);
check('2024 城市 2 座', r2024.cities === 2, r2024.cities);
check('2024 PB 时刻 3 次（全马首刷/半马首刷/全马刷新）', r2024.pbCount === 3, r2024.pbCount);
check('最提气的一刷是北马', r2024.bigImprove && r2024.bigImprove.raceName === '北京马拉松', r2024.bigImprove && r2024.bigImprove.raceName);
check('每一场按日期正序', r2024.races[0].id === 'a1' && r2024.races[2].id === 'a2', r2024.races.map(function (r) { return r.id; }).join(','));
check('年度最快带花环标记', r2024.races.filter(function (r) { return r.isBest; }).map(function (r) { return r.id; }).join(',') === 'a3,a2',
  r2024.races.filter(function (r) { return r.isBest; }).map(function (r) { return r.id; }).join(','));
check('月历总和 = 场次', r2024.months.reduce(function (s, m) { return s + m.count; }, 0) === 3);
check('一句话带 PB 次数', r2024.headline.indexOf('刷新 PB 3 次') > 0, r2024.headline);

const r2026 = buildYearReport(records, 2026);
check('2026 越野最好被识别', r2026.bestTrail && r2026.bestTrail.raceName === '崇礼越野', r2026.bestTrail && r2026.bestTrail.raceName);
check('2026 越野标记在崇礼', r2026.races.filter(function (r) { return r.isBest; }).length === 2, r2026.races.filter(function (r) { return r.isBest; }).length);

const r2025 = buildYearReport(records, 2025);
check('2025 空年份', r2025.empty === true && r2025.count === 0);
check('空年份没有年度最好', r2025.bestFull === null && r2025.bestHalf === null);

console.log('\n=== 赛事库标记 ===');
let m1 = store.toggleRaceMark('wuxia');
check('标记成功', m1.marked === true && m1.count === 1);
check('查询已标记', store.isRaceMarked('wuxia') === true);
check('没标记的查不出来', store.isRaceMarked('xiamen') === false);
let m2 = store.toggleRaceMark('wuxia');
check('再点一次取消', m2.marked === false && m2.count === 0);
store.toggleRaceMark('xiamen');
store.toggleRaceMark('beijing');
check('计数累计', store.countRaceMarks() === 2);

console.log('\n=== 报名状态机 ===');
// 默认标记就是「想跑」
check('标记默认是想跑', store.raceStatus('xiamen') === 'want', store.raceStatus('xiamen'));

store.setRaceStatus('xiamen', 'signed');
check('改成已报名', store.raceStatus('xiamen') === 'signed');
check('状态文案', store.raceStatusText('xiamen') === '已报名');

store.setRaceStatus('xiamen', 'won');
check('再改成已中签', store.raceStatus('xiamen') === 'won');

const byStatus = store.countRaceByStatus();
check('按状态统计：已中签 1 / 想跑 1', byStatus.won === 1 && byStatus.want === 1, JSON.stringify(byStatus));

// 第 32 轮的老数据只有 { at }，要当成「想跑」而不是丢失
wx.setStorageSync('marathon_race_marks_v1', { legacy_one: { at: Date.now() } });
check('老数据 { at } 视为想跑', store.raceStatus('legacy_one') === 'want');
check('老数据仍算已标记', store.isRaceMarked('legacy_one') === true);

store.setRaceStatus('xiamen', '');
check('传空即取消标记', store.raceStatus('xiamen') === '' && store.isRaceMarked('xiamen') === false);
check('取消后不进状态统计', store.countRaceByStatus().won === 0);

console.log('\n' + (fail === 0 ? '全部通过 ✅' : '有失败 ❌') + '  通过 ' + pass + ' / 失败 ' + fail + '\n');
process.exit(fail === 0 ? 0 : 1);
