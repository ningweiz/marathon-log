/**
 * 「我的下一场」测试
 * ------------------------------------------------------------------
 * 重点验三件事：
 *  1. 倒计时按自然日算，不因时分秒差一天（跨月、跨年、当天、已过）
 *  2. 存进去能读出来，字段（项目 / 提醒）不丢
 *  3. 主页视图模型的状态（future / today / past）与文案对得上
 * ------------------------------------------------------------------
 */
let store = {};
global.wx = {
  getStorageSync: function (k) { return store[k]; },
  setStorageSync: function (k, v) { store[k] = v; },
  removeStorageSync: function (k) { delete store[k]; }
};

const target = require('../miniprogram/utils/target');

let pass = 0, fail = 0;
function check(n, c, d) {
  if (c) { pass++; console.log('  ✅ ' + n); }
  else { fail++; console.log('  ❌ ' + n + (d ? ' → ' + d : '')); }
}

console.log('\n【倒计时】');
const midday = new Date(2026, 9, 26, 12, 30, 0).getTime(); // 2026-10-26 12:30

check('同一天 = 0', target.daysLeft('2026-10-26', midday) === 0, target.daysLeft('2026-10-26', midday));
check('明天 = 1', target.daysLeft('2026-10-27', midday) === 1, target.daysLeft('2026-10-27', midday));
check('跨月 11.08 = 13 天', target.daysLeft('2026-11-08', midday) === 13, target.daysLeft('2026-11-08', midday));
check('跨年 2027.01.01 = 67 天', target.daysLeft('2027-01-01', midday) === 67, target.daysLeft('2027-01-01', midday));
check('已过 10.01 = -25 天', target.daysLeft('2026-10-01', midday) === -25, target.daysLeft('2026-10-01', midday));
check('晚上的今天也算 0（不受时分影响）',
  target.daysLeft('2026-10-26', new Date(2026, 9, 26, 23, 59, 0).getTime()) === 0);
check('空日期不炸', target.daysLeft('', midday) === 0);
check('乱日期不炸', target.daysLeft('abc', midday) === 0);

console.log('\n【日期显示】');
check('2026-11-08 → 2026.11.08', target.dateText('2026-11-08') === '2026.11.08', target.dateText('2026-11-08'));
check('空值返回空串', target.dateText('') === '');

console.log('\n【存取】');
target.remove();
check('没设过时 get 为 null', target.get() === null);

target.save({ name: '  2026 上海马拉松  ', date: '2026-11-08', type: 'full', remind: true });
const t = target.get();
check('能读回来', !!t);
check('名称去首尾空格', t.name === '2026 上海马拉松', t.name);
check('项目存住', t.type === 'full' && t.typeLabel === '全马', t.type + '/' + t.typeLabel);
check('提醒存住', t.remind === true);

target.save({ name: '半马小赛', date: '2026-12-06', type: 'half', remind: false });
const t2 = target.get();
check('再存覆盖上一条（只保留一场）', t2.name === '半马小赛' && t2.typeLabel === '半马', t2.name);
check('未知项目回落为全马', (function () {
  target.save({ name: 'x', date: '2026-12-31', type: 'nope' });
  return target.get().type === 'full';
})());

target.remove();
check('删除后为空', target.get() === null);

console.log('\n【视图模型】');
const vFuture = target.view({ name: '北京马拉松', date: '2026-11-08', type: 'full', typeLabel: '全马', remind: false }, midday);
check('未开赛 tone=future', vFuture.tone === 'future');
check('数字与单位', vFuture.numText === '13' && vFuture.unitText === '天后', vFuture.numText + vFuture.unitText);
check('日期点分格式', vFuture.dateText === '2026.11.08', vFuture.dateText);

const vToday = target.view({ name: '今天开跑', date: '2026-10-26', type: 'half', typeLabel: '半马' }, midday);
check('当天 tone=today 且文案是「就是 / 今天」', vToday.tone === 'today' && vToday.numText === '就是' && vToday.unitText === '今天',
  vToday.numText + vToday.unitText);

const vPast = target.view({ name: '已完赛', date: '2026-10-01', type: 'full', typeLabel: '全马' }, midday);
check('已过 tone=past', vPast.tone === 'past');
check('已过显示天数与「天前完赛」', vPast.numText === '25' && vPast.unitText === '天前完赛',
  vPast.numText + vPast.unitText);
check('空目标返回 null', target.view(null) === null);

console.log('\n' + (fail === 0 ? '✅ 全部 ' + pass + ' 项通过' : '❌ ' + fail + ' 项失败 / 共 ' + (pass + fail) + ' 项'));
process.exit(fail === 0 ? 0 : 1);
