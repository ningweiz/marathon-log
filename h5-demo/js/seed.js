/**
 * H5 参赛快照 —— 复制自 miniprogram/data/seed.js（原样复制，未改动逻辑）
 * 参赛版冻结在此快照；小程序端继续迭代不影响本文件。
 */
defineModule('./seed', function (module, exports, require) {
/**
 * 示例数据（首次打开时灌入，方便你立刻看到效果）
 * ------------------------------------------------------------------
 * 这些不是你的真实成绩，请在「战绩」页长按删除，或到「我的」页
 * 点「清空示例数据」，然后换成你自己的记录。
 * ------------------------------------------------------------------
 */

const { RACE_MAP, resolveRoute } = require('./races');

function pick(raceId, date, chipTime, extra) {
  const r = RACE_MAP[raceId];
  const e = extra || {};
  // 示例数据跨 2015-2026，起终点按当年实际路线取
  const year = Number(String(date).slice(0, 4));
  const rt = resolveRoute(raceId, year);
  return Object.assign({
    raceId: raceId,
    raceName: r ? r.name : '未知赛事',
    city: r ? r.city : '',
    province: r ? r.province : '',
    date: date,
    type: r ? r.types[0] : 'full',
    distance: r && r.types[0] === 'half' ? 21.0975 : 42.195,
    chipTime: chipTime,
    gunTime: chipTime + (e.gunOffset || 90),
    rankOverall: e.rankOverall || null,
    rankGender: e.rankGender || null,
    rankGroup: e.rankGroup || null,
    ageGroup: e.ageGroup || '',
    bib: e.bib || '',
    weather: e.weather || '',
    temp: e.temp || '',
    feeling: e.feeling || 4,
    note: e.note || '',
    course: r ? {
      start: rt.start,
      finish: rt.finish,
      gain: r.gain,
      difficulty: r.difficulty,
      altitude: r.altitude,
      feature: r.feature,
      startLL: rt.startLL,
      finishLL: rt.finishLL,
      routeFrom: rt.from
    } : null
  }, e.override || {});
}

module.exports = [
  pick('bj', '2015-11-08', 17530, {
    weather: '阴', temp: '9°C', feeling: 5,
    note: '首马。30 公里后彻底崩掉，最后 5 公里走跑结合，但冲过终点那一刻还是哭了。'
  }),
  pick('wh', '2016-04-10', 16265, {
    weather: '小雨', temp: '16°C', feeling: 4,
    note: '第一次跑长江大桥，桥面风很大。雨天反而跑得舒服。'
  }),
  pick('hz', '2016-11-06', 15522, {
    weather: '晴', temp: '18°C', feeling: 4,
    note: '西湖段太美了，忍不住停下来拍照，不然能进 4 小时。'
  }),
  pick('wx', '2017-03-19', 14553, {
    weather: '多云', temp: '11°C', feeling: 5,
    note: '第一次破 4，赛前专门练了 3 个月的节奏跑。'
  }),
  pick('sh', '2017-11-12', 13880, {
    weather: '晴', temp: '15°C', feeling: 5,
    note: '上马氛围真的好，全程没走一步。'
  }),
  pick('yz', '2018-04-22', 6135, {
    weather: '多云', temp: '17°C', feeling: 4,
    override: { type: 'half', distance: 21.0975 },
    note: '第一个半马正式成绩，瘦西湖边跑得很爽。'
  }),
  pick('bj', '2018-11-04', 13136, {
    weather: '晴', temp: '12°C', feeling: 5,
    note: '北马第二次跑，奥森那段坡确实磨人，但整体很稳。'
  }),
  pick('wx', '2019-03-24', 12401, {
    weather: '阴', temp: '10°C', feeling: 5,
    note: '锡马名不虚传，全程平路，樱花开了。'
  }),
  pick('sh', '2019-11-17', 11948, {
    weather: '晴', temp: '16°C', feeling: 5,
    note: '破 3:20！赛前把月跑量堆到 260 公里。'
  }),
  pick('nj', '2020-11-29', 11722, {
    weather: '多云', temp: '8°C', feeling: 4,
    note: '疫情后第一场，玄武湖段人少风大。'
  }),
  pick('shhalf', '2021-04-18', 5528, {
    weather: '晴', temp: '18°C', feeling: 4,
    override: { type: 'half', distance: 21.0975 },
    note: '半马终于进 1:35，前滩那段逆风挺难受。'
  }),
  pick('wh', '2023-04-16', 12527, {
    weather: '阴', temp: '19°C', feeling: 3,
    note: '停练两年后复出，前半程太快，30 公里后掉速明显。'
  }),
  pick('wx', '2024-03-24', 11335, {
    weather: '晴', temp: '12°C', feeling: 5,
    note: '破 3:10！找了教练做周期化训练，效果立竿见影。'
  }),
  pick('wh', '2025-04-13', 10951, {
    weather: '多云', temp: '17°C', feeling: 5,
    note: '3:02:31，离破 3 只差 2 分半，最后 2 公里真的拼了。'
  }),
  pick('nshalf', '2025-11-09', 5193, {
    weather: '晴', temp: '22°C', feeling: 5,
    override: { type: 'half', distance: 21.0975 },
    note: '南山半马 1:26:33，半马大幅 PB。深圳 11 月还是有点热。'
  }),
  pick('wx', '2026-03-22', 10724, {
    weather: '晴', temp: '11°C', feeling: 5,
    note: '破 3 了！2:58:44。等了 11 年。'
  })
];

});