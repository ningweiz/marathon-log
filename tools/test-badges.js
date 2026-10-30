/**
 * 徽章系统测试
 * ------------------------------------------------------------------
 * 重点验三件事：
 *  1. 场次口径（只算全马 / 半马，只算有效成绩）
 *  2. 第 N 场的时间线（5/10/30/50/100 各自对应哪一场）
 *  3. 保存/导入后的「新解锁」通知不会漏也不会重
 * ------------------------------------------------------------------
 */
const badges = require('../miniprogram/utils/badges');
const seed = require('../miniprogram/data/seed');

let pass = 0, fail = 0;
function check(n, c, d) {
  if (c) { pass++; console.log('  ✅ ' + n); }
  else { fail++; console.log('  ❌ ' + n + (d ? ' → ' + d : '')); }
}

/** 造 n 场同一项目的记录，从 2015-01-05 起每 30 天一场 */
function makeList(n, type, startYear) {
  const out = [];
  const base = new Date((startYear || 2015) + '/01/05');
  for (let i = 0; i < n; i++) {
    const d = new Date(base.getTime() + i * 30 * 86400000);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const date = y + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
    out.push({
      id: type + '-' + (i + 1),
      date: date,
      type: type,
      distance: type === 'half' ? 21.0975 : 42.195,
      chipTime: 12000 + i * 10,
      raceName: '测试赛第' + (i + 1) + '场',
      city: '北京'
    });
  }
  return out;
}

console.log('\n=== 1. 空账本 ===');
{
  const vm = badges.compute([]);
  check('十枚徽章都在', vm.badges.length === 10);
  check('一枚没亮', vm.summary.unlocked === 0 && vm.summary.pct === 0);
  check('两组都有下一枚', vm.groups[0].next.need === 5 && vm.groups[1].next.need === 5);
  check('横条里只有待点亮的那枚', vm.groups[0].strip.length === 1 && vm.groups[0].strip[0].unlocked === false);
  check('全马 0 场', vm.groups[0].count === 0);
}

console.log('\n=== 2. 场次口径 ===');
{
  const list = makeList(4, 'full').concat([
    // 无效记录：没有净成绩
    { id: 'bad1', date: '2024-01-01', type: 'full', distance: 42.195, chipTime: 0, raceName: '无效赛' },
    // 越野与 10K 不算次数徽章
    { id: 't1', date: '2024-02-01', type: 'trail', distance: 50, chipTime: 28000, raceName: '崇礼越野' },
    { id: 'k1', date: '2024-03-01', type: '10k', distance: 10, chipTime: 3000, raceName: '10K 赛' }
  ]);
  const vm = badges.compute(list);
  check('全马只算有效的 4 场', vm.groups[0].count === 4, '实际 ' + vm.groups[0].count);
  check('4 场还不点亮 5 场徽章', vm.groups[0].unlockedCount === 0);
  check('还差 1 场', vm.groups[0].next.remain === 1);
}

console.log('\n=== 3. 第 N 场对应哪一场 ===');
{
  const newList = makeList(12, 'full');
  const vm = badges.compute(newList);
  const b5 = vm.groups[0].badges[0];
  const b10 = vm.groups[0].badges[1];
  const b30 = vm.groups[0].badges[2];

  check('5 场徽章已点亮', b5.unlocked === true);
  check('5 场徽章对应第 5 场', b5.raceName === '测试赛第5场', b5.raceName);
  check('5 场徽章日期 = 第 5 场日期', b5.date === newList[4].date, b5.date + ' vs ' + newList[4].date);
  check('10 场徽章对应第 10 场', b10.raceName === '测试赛第10场', b10.raceName);
  check('30 场徽章未点亮', b30.unlocked === false);
  check('30 场还差 18 场', b30.remain === 18, '实际 ' + b30.remain);
  check('30 场进度 40%', b30.pct === 40, '实际 ' + b30.pct);
  check('横条 = 已亮两枚 + 下一枚', vm.groups[0].strip.length === 3 && vm.groups[0].strip[2].need === 30);
}

console.log('\n=== 4. 示例数据（全马 13 / 半马 3） ===');
{
  const vm = badges.compute(seed);
  const full = vm.groups[0];
  const half = vm.groups[1];
  check('全马 13 场', full.count === 13, '实际 ' + full.count);
  check('半马 3 场', half.count === 3, '实际 ' + half.count);
  check('全马点亮 5、10 两枚', full.unlockedCount === 2);
  check('半马一枚没亮', half.unlockedCount === 0);
  check('总计点亮 2 枚', vm.summary.unlocked === 2);
  check('下一枚是半马 5 场（差 2 场，最近）', vm.summary.nextBadge.group === 'half' && vm.summary.nextBadge.remain === 2,
    JSON.stringify(vm.summary.nextBadge));
  check('下一枚文案可读', vm.summary.nextText === '半马 5 场还差 2 场', vm.summary.nextText);
  check('全马 5 场对应 2017 年的第 5 场', full.badges[0].date.slice(0, 4) === '2017', full.badges[0].date);
}

console.log('\n=== 5. 全满 ===');
{
  const vm = badges.compute(makeList(100, 'full').concat(makeList(100, 'half')));
  check('十枚全亮', vm.summary.unlocked === 10 && vm.summary.allDone === true);
  check('进度 100%', vm.summary.pct === 100);
  check('没有下一枚', vm.summary.nextBadge === null && vm.summary.nextText === '');
  check('横条只留已亮的两枚', vm.groups[0].strip.length === 2);
}

console.log('\n=== 6. 新解锁通知 ===');
{
  const before = { full: 9, half: 0 };

  const after12 = makeList(12, 'full');
  const got = badges.newly(before, after12);
  check('9 → 12 场，点亮 10 场一枚', got.length === 1 && got[0].need === 10, JSON.stringify(got));

  const after4 = makeList(4, 'full');
  check('9 → 4 场（删记录）不会误报', badges.newly(before, after4).length === 0);

  const both = makeList(31, 'full').concat(makeList(6, 'half'));
  const got2 = badges.newly({ full: 29, half: 0 }, both);
  check('一次跨两级（全马 30 + 半马 5）', got2.length === 2, JSON.stringify(got2.map(function (b) { return b.id; })));
  check('单枚文案', badges.unlockText([got2[0]]).indexOf('徽章已点亮') > 0, badges.unlockText([got2[0]]));
  check('多枚文案带「一次点亮」', badges.unlockText(got2).indexOf('一次点亮 2 枚') === 0, badges.unlockText(got2));
  check('一次跨多级不漏报（9 → 31 场点亮 10、30）', badges.newly(before, both).length === 3);
  check('空数组不报错', badges.unlockText([]) === '');
}

console.log('\n=== 7. 排序与边界 ===');
{
  // 乱序传入，仍按日期数第 5 场
  const list = makeList(6, 'full').reverse();
  const vm = badges.compute(list);
  check('乱序也能数对第 5 场', vm.groups[0].badges[0].raceName === '测试赛第5场', vm.groups[0].badges[0].raceName);

  // 同一日期多场：按 createdAt 兜底
  const same = [
    { id: 'a', date: '2024-05-05', type: 'half', distance: 21.0975, chipTime: 6000, raceName: 'A 赛', createdAt: 2 },
    { id: 'b', date: '2024-05-05', type: 'half', distance: 21.0975, chipTime: 6100, raceName: 'B 赛', createdAt: 1 }
  ];
  const vm2 = badges.compute(same);
  check('同一天按创建时间定先后', vm2.groups[1].strip[0].remain === 3);
  check('两次 counts 正确', badges.counts(same).half === 2);
}

console.log('\n' + (fail ? '❌ ' : '✅ ') + '通过 ' + pass + ' 项，失败 ' + fail + ' 项\n');
process.exit(fail ? 1 : 0);
