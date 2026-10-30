const { parseCertificate, looksLikeCert } = require('../miniprogram/utils/cert-parse.js');
const fmt = require('../miniprogram/utils/format.js');

const CASES = [
  ['标准证书', `2024北京马拉松
成绩证书
参赛号码：A12345
姓名：张三
比赛日期：2024-11-03
项目：马拉松
枪声成绩：03:30:12
净计时成绩：03:28:45`],

  ['带起跑时刻', `2024上海马拉松
完赛证书
起跑时间 07:00:00
参赛号：B8899
项目：全程马拉松
比赛日期：2024年11月17日
净计时成绩 03:15:22
总名次：第 1288 名
性别排名：第 1102 名`],

  ['只有枪声成绩', `2023无锡马拉松
成绩证书
参赛号码：C10086
日期：2023-03-19
项目：马拉松
枪声成绩：02:58:31`],

  ['半马证书', `2025北京半程马拉松
成绩证书
参赛号：D5566
比赛日期：2025-04-20
项目：半程马拉松
净成绩：01:32:08`],

  ['越野证书', `2025崇礼168超级越野赛
完赛证书
参赛号：E7788
比赛日期：2025-07-13
项目：100公里组
净成绩：15:32:10`],

  ['两张拼一起', `2024北京马拉松
成绩证书
比赛日期：2024-11-03
项目：马拉松
净成绩：03:28:45
2024上海马拉松
成绩证书
比赛日期：2024-11-17
项目：马拉松
净成绩：03:15:22`],

  ['OCR 乱序（竖排拆散）', `北京马拉松
2024
净计时成绩
03:28:45
比赛日期
2024-11-03
参赛号码
A12345
项目
马拉松`],

  ['超限证书', `2025某地马拉松
比赛日期：2025-10-01
项目：马拉松
净成绩：06:32:10`]
];

CASES.forEach(function (c) {
  const [name, text] = c;
  console.log('\n== ' + name + '   looksLikeCert=' + looksLikeCert(text));
  const items = parseCertificate(text);
  if (!items.length) console.log('   (空)');
  items.forEach(function (it) {
    console.log('   ' + (it.ok ? 'OK ' : 'BAD') +
      ' | ' + (it.date || '-') +
      ' | ' + (it.raceName || '-') +
      ' | ' + it.type + '/' + it.distance +
      ' | ' + (it.chipTime ? fmt.hms(it.chipTime) : '-') +
      (it.bib ? ' | 号:' + it.bib : '') +
      (it.rankOverall ? ' | 总:' + it.rankOverall : '') +
      (it.rankGender ? ' | 性别:' + it.rankGender : '') +
      (it.ok ? '' : ' | ' + it.reason));
  });
});
