const path = require('path');

let S = {};
const logs = [];

global.wx = {
  getStorageSync: function (k) { return S[k] || ''; },
  setStorageSync: function (k, v) { S[k] = JSON.parse(JSON.stringify(v)); },
  removeStorageSync: function (k) { delete S[k]; },
  showToast: function (o) { logs.push('toast: ' + o.title); },
  showModal: function (o) { logs.push('modal: ' + o.title); if (o.success) o.success({ confirm: true }); },
  switchTab: function (o) { logs.push('tab: ' + o.url); },
  navigateTo: function () {},
  chooseMessageFile: function () {},
  getClipboardData: function () {},
  cloud: null
};
global.getApp = function () { return { globalData: {}, touch: function () {} }; };
global.Page = function (o) { global.__p = o; };

require('../miniprogram/pages/import/import.js');
const p = global.__p;
p.data = JSON.parse(JSON.stringify(p.data));
p.setData = function (o, cb) { Object.assign(this.data, o); if (cb) cb.call(this); };

p.onLoad();
console.log('ocrReady(未配云开发):', p.data.ocrReady);

function run(name, text) {
  console.log('\n== ' + name);
  S = {};
  p.data.raw = text;
  p.data.parsed = false;
  p.data.items = [];
  p.data.stats = null;
  p.onParse();
  const st = p.data.stats || {};
  console.log('   统计: 共' + st.total + ' 可导入' + st.ok + ' 跳过' + (st.bad + st.dup));
  p.data.items.forEach(function (it) {
    console.log('   ' + it.status + ' | ' + it.date + ' | ' + it.raceName + ' | ' + it.timeText +
      (it.bib ? ' | 号:' + it.bib : '') + (it.rankOverall ? ' | 名次:' + it.rankOverall : '') +
      (it.status === 'bad' ? ' | ' + it.statusText : ''));
  });
  return st;
}

run('单张证书', `2024北京马拉松
成绩证书
参赛号码：A12345
比赛日期：2024-11-03
项目：马拉松
枪声成绩：03:30:12
净计时成绩：03:28:45`);

run('三张证书拼一起', `2023无锡马拉松
成绩证书
参赛号：C10086
比赛日期：2023-03-19
项目：马拉松
枪声成绩：02:58:31

2024北京马拉松
成绩证书
参赛号：A12345
比赛日期：2024-11-03
项目：马拉松
净计时成绩：03:28:45

2025北京半程马拉松
成绩证书
参赛号：D5566
比赛日期：2025-04-20
项目：半程马拉松
净成绩：01:32:08`);

run('原来的清单格式没坏', `2023-11-05  北京马拉松  3:28:45
2024-03-24  无锡马拉松  2:53:55  全马
2025-07-13  崇礼168越野赛  50km  8:12:30  越野`);

run('混着来（证书 + 清单）', `2024上海马拉松
比赛日期：2024-11-17
项目：全程马拉松
净成绩：03:15:22
2025-03-23 重庆马拉松 3:05:10`);

// 真导入一次，看写进去的字段
p.data.raw = `2024北京马拉松
成绩证书
参赛号码：A12345
比赛日期：2024-11-03
项目：马拉松
净计时成绩：03:28:45`;
p.onParse();
// 直接调写入逻辑：onImport 现在先过一次异步的登录闸门，测试只验写入本身
p.doImport();

const saved = S['marathon_records_v1'] || [];
console.log('\n== 写入结果 ' + saved.length + ' 条');
saved.forEach(function (r) {
  console.log('   ' + r.date + ' | ' + r.raceName + ' | ' + r.type + ' | chip=' + r.chipTime +
    ' | bib=' + r.bib + ' | rank=' + r.rankOverall + ' | raceId=' + (r.raceId || '-') +
    ' | course=' + (r.course ? '有' : '无'));
});

console.log('\n提示日志:', logs.join(' / '));
