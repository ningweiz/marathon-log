/**
 * 路书自动对齐回归测试
 * ------------------------------------------------------------------
 * 「刷新赛事路书」按钮拆掉之后，靠启动时自动对齐。这里验证四件事：
 *   1. 老记录（routeFrom 落后）会自动换成赛事库当年的起终点
 *   2. 用户自己改过的路线（route override）一条都不动
 *   3. 示例数据、手填赛事不动
 *   4. 同一版本只对齐一次（第二次 skipped）
 * 运行：node tools/test-route.js
 * ------------------------------------------------------------------
 */
const storage = {};
global.wx = {
  getStorageSync: function (k) { return storage[k] === undefined ? '' : JSON.parse(JSON.stringify(storage[k])); },
  setStorageSync: function (k, v) { storage[k] = JSON.parse(JSON.stringify(v)); },
  removeStorageSync: function (k) { delete storage[k]; },
  showToast: function () { }
};
global.getApp = function () { return { touch: function () { } }; };

const store = require('../miniprogram/utils/store');
const routeSync = require('../miniprogram/utils/route-sync');
const races = require('../miniprogram/data/races');

let pass = 0, fail = 0;
function check(n, c, d) {
  if (c) { pass++; console.log('  ✅ ' + n); }
  else { fail++; console.log('  ❌ ' + n + (d !== undefined ? ' → ' + d : '')); }
}

store.init([]);

const base = {
  raceId: 'bj', raceName: '北京马拉松', city: '北京', province: '北京',
  type: 'full', distance: 42.195, chipTime: 12000
};

// 老记录：当年路线版本记的是 0（早于任何已知版本）
store.save(Object.assign({}, base, {
  id: 'r_old', date: '2019-11-03',
  course: { start: '旧起点', finish: '旧终点', routeFrom: 0 },
  isSeed: false
}));

// 用户自己改过路线的记录
store.save(Object.assign({}, base, {
  id: 'r_mine', date: '2018-11-04',
  course: { start: '我的起点', finish: '我的终点', routeFrom: 0 },
  isSeed: false
}));
store.setRouteOverride('bj', 2018, { start: '我的起点', finish: '我的终点' });

// 示例数据（不该被改）
store.save(Object.assign({}, base, {
  id: 'r_seed', date: '2017-11-05',
  course: { start: '示例起点', finish: '示例终点', routeFrom: 0 },
  isSeed: true
}));

// 手填赛事（没有 raceId）
store.save({
  id: 'r_manual', date: '2019-05-01', raceName: '自填小比赛', city: '某地',
  type: 'half', distance: 21.0975, chipTime: 7000, isSeed: false
});

console.log('\n=== 第一次对齐（强制跑一遍）===');
const res = routeSync.refresh({ force: true });
const expect = races.resolveRoute('bj', 2019);

check('返回 ok', res.ok === true);
check('只改了一条（老记录）', res.changed === 1, res.changed);

const old = store.get('r_old');
check('老记录起点已更新', old.course.start === expect.start, old.course.start);
check('老记录终点已更新', old.course.finish === expect.finish, old.course.finish);
check('老记录路线版本已记下', Number(old.course.routeFrom) === Number(expect.from), old.course.routeFrom);

const mine = store.get('r_mine');
check('我改过的起点保留', mine.course.start === '我的起点', mine.course.start);
check('我改过的终点保留', mine.course.finish === '我的终点', mine.course.finish);

const seed = store.get('r_seed');
check('老记录（含旧 isSeed 标记）未被改动', seed.course.start === '示例起点', seed.course.start);

const manual = store.get('r_manual');
check('手填赛事不动', !manual.course, manual.course);

console.log('\n=== 第二次启动（同版本不重复对齐）===');
const res2 = routeSync.refresh();
check('同一版本直接跳过', res2.skipped === true, String(res2.skipped));
check('跳过时改动数为 0', res2.changed === 0, res2.changed);

console.log('\n=== 赛事库数据体检 ===');
// 地区档是写死的 REGIONS，某个地区一场都没有就会出现「点了没结果」的空档
const lib = races.RACES;
const byRegion = {};
lib.forEach(function (r) { byRegion[r.region] = (byRegion[r.region] || 0) + 1; });
const emptyRegion = races.REGIONS.filter(function (rg) { return !byRegion[rg]; });
check('8 个地区每个都有赛事', emptyRegion.length === 0, '空档：' + emptyRegion.join('/'));

const idSeen = {};
const dupIds = [];
lib.forEach(function (r) {
  if (idSeen[r.id]) dupIds.push(r.id);
  idSeen[r.id] = 1;
});
check('赛事 id 不重复', dupIds.length === 0, dupIds.join(','));

const badLL = lib.filter(function (r) {
  return !Array.isArray(r.startLL) || r.startLL.length !== 2 ||
    Math.abs(r.startLL[0]) > 90 || Math.abs(r.startLL[1]) > 180;
});
check('每场都有合法起点坐标', badLL.length === 0, badLL.map(function (r) { return r.id; }).join(','));

const northwest = lib.filter(function (r) { return r.region === '西北'; });
const nwProv = {};
northwest.forEach(function (r) { nwProv[r.province] = 1; });
check('西北覆盖到陕西/甘肃/宁夏/青海/新疆 5 省区',
  ['陕西', '甘肃', '宁夏', '青海', '新疆'].every(function (p) { return nwProv[p]; }),
  Object.keys(nwProv).join('/'));
check('西北赛事不少于 8 场', northwest.length >= 8, northwest.length + ' 场');

/* 4 场补齐的西北赛事：坐标是查地图逐个校过的，不能又退回估算值。
   容差 0.01 度（约 1 公里），够容下不同地图源的偏移，又拦得住「随手写一个」。 */
const PINNED = {
  yl: { ll: [34.2630, 108.1004], name: '杨凌农展广场', src: '神果路与产业路交叉口' },
  zy: { ll: [38.9759, 100.0646], name: '七彩镇广场', src: '丹霞景区北入口七彩镇' },
  qh: { ll: [36.6505, 101.6993], name: '青海体育中心', src: '五四西街 88 号' },
  wlmq: { ll: [43.4905, 87.4533], name: '新疆冬季运动管理中心', src: '乌鲁木齐县水西沟镇' }
};
Object.keys(PINNED).forEach(function (id) {
  const p = PINNED[id];
  const r = races.RACE_MAP[id];
  if (!r) { check('赛事 ' + id + ' 还在库里', false); return; }
  const ok = Math.abs(r.startLL[0] - p.ll[0]) < 0.01 && Math.abs(r.startLL[1] - p.ll[1]) < 0.01;
  check(p.name + ' 坐标没被改成估算值', ok,
    '现 ' + JSON.stringify(r.startLL) + '，应为 ' + JSON.stringify(p.ll) + '（' + p.src + '）');
  check(p.name + ' 起终点一致', r.start === r.finish && r.start === p.name, r.start + ' → ' + r.finish);
});

/* 乌鲁木齐海拔：官方与场馆资料都是 1650 米（世界最高冰上场馆），不是 1700/1750 */
const wlmq = races.RACE_MAP.wlmq;
check('乌鲁木齐海拔写 1650 米', wlmq && wlmq.altitude === 1650, wlmq && wlmq.altitude);
check('乌鲁木齐简介里没有旧海拔数字',
  wlmq && wlmq.feature.indexOf('1700') < 0 && wlmq.feature.indexOf('1750') < 0, wlmq && wlmq.feature.slice(0, 40));

console.log('\n' + (fail === 0 ? '全部通过 ✅' : '有失败 ❌') + '  通过 ' + pass + ' / 失败 ' + fail + '\n');
process.exit(fail === 0 ? 0 : 1);
