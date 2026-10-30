/**
 * H5 参赛快照 —— 复制自 miniprogram/utils/format.js（原样复制，未改动逻辑）
 * 参赛版冻结在此快照；小程序端继续迭代不影响本文件。
 */
defineModule('./format', function (module, exports, require) {
/**
 * 格式化工具
 */

function pad(n) {
  return n < 10 ? '0' + n : '' + n;
}

/** 秒 -> "3:28:45" */
function hms(sec) {
  if (sec === null || sec === undefined || isNaN(sec) || sec <= 0) return '--:--:--';
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h + ':' + pad(m) + ':' + pad(ss);
}

/** 秒 -> "3:28:45"，不足 1 小时显示 "58:12" */
function hmsLoose(sec) {
  if (!sec) return '--';
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h > 0 ? h + ':' + pad(m) + ':' + pad(ss) : m + ':' + pad(ss);
}

/** 秒 + 距离 -> 配速 4'57" */
function pace(sec, km) {
  if (!sec || !km) return "--'--\"";
  const p = sec / km;
  const m = Math.floor(p / 60);
  let s = Math.round(p % 60);
  if (s === 60) return (m + 1) + "'00\"";
  return m + "'" + pad(s) + '"';
}

/** 秒 + 距离 -> 速度 km/h，保留 1 位 */
function speed(sec, km) {
  if (!sec || !km) return '0';
  return (km / (sec / 3600)).toFixed(1);
}

/** 差值（秒）-> "+2:13" / "-1:05" / "PB" */
function diff(a, b) {
  const d = Math.round(a - b);
  const sign = d > 0 ? '+' : d < 0 ? '-' : '';
  const abs = Math.abs(d);
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return sign + m + ':' + pad(s);
}

/** 秒 -> "2 小时 58 分" 之类的口语描述 */
function humanDuration(sec) {
  if (!sec) return '--';
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h === 0) return m + ' 分钟';
  return h + ' 小时 ' + m + ' 分';
}

/** "2019-11-03" -> { y: 2019, md: '11.03', full: '2019年11月3日' } */
function parseDate(str) {
  if (!str) return { y: 0, md: '', full: '' };
  const p = str.split('-');
  const y = parseInt(p[0], 10);
  const m = parseInt(p[1], 10);
  const d = parseInt(p[2], 10);
  return {
    y: y,
    m: m,
    d: d,
    md: pad(m) + '.' + pad(d),
    full: y + '年' + m + '月' + d + '日'
  };
}

/** 星期几 */
function weekday(str) {
  if (!str) return '';
  const d = new Date(str.replace(/-/g, '/'));
  const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return names[d.getDay()] || '';
}

/** 月份缩写 */
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function monthEn(m) {
  return MONTHS[m - 1] || '';
}

module.exports = {
  pad, hms, hmsLoose, pace, speed, diff,
  humanDuration, parseDate, weekday, monthEn
};

});