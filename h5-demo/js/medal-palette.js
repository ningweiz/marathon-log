/**
 * H5 参赛快照 —— 复制自 miniprogram/utils/medal-palette.js（原样复制，未改动逻辑）
 * 参赛版冻结在此快照；小程序端继续迭代不影响本文件。
 */
defineModule('./medal-palette', function (module, exports, require) {
/**
 * 徽章配色与等级（唯一数据源）
 * ------------------------------------------------------------------
 * 三处共用这一份，改色只改这里：
 *   1. tools/build-badges.js   → 生成小程序里的 SVG 徽章（styles/badges.wxss）
 *   2. utils/share-poster.js   → 分享图 canvas 上现画的徽章
 *   3. utils/badges.js         → 只取 TIERS 的场次与命名
 *
 * 配色体系（2026-10-26 第三版「跟着界面风格重画」）：
 *   一条主阶梯：冷银 → 浅绿 → 柠檬绿 → 墨绿 → 深紫
 *     · 从 5 场到 100 场，越来越亮、越来越重，百马是深紫盘 + 柠檬绿数字
 *   两个系列靠缎带区分（都取自界面上的三原色，不再用彩虹色）：
 *     · 全马：银缎带，随等级转绿 —— 银色代表「正统的距离」
 *     · 半马：墨缎带，越高级越黑，百马同样汇到柠檬绿
 *   外环统一冷银（细、浅、不抢戏），月桂用柠檬绿系，和 PB 花环呼应。
 *
 * 字段：
 *   c1 / c2  内盘径向渐变（中心亮 → 边缘深）
 *   deep     深色：小字、装饰线
 *   b1 / b2  缎带绶渐变
 *   tail     绶带尾
 *   leaf     月桂
 *   arc      环带弧形英文
 *   dark     内盘是深色（星芒、环带字要用亮色）
 *   num / numStroke  中央数字的填充与描边（浅色盘用深色字，默认白色字）
 *   ribbonText       缎带上等级名的颜色（浅色缎带用深字）
 * ------------------------------------------------------------------
 */

const TIERS = [
  { n: 5, name: '起跑', en: 'START' },
  { n: 10, name: '常客', en: 'REGULAR' },
  { n: 30, name: '老将', en: 'VETERAN' },
  { n: 50, name: '铁人', en: 'IRON' },
  { n: 100, name: '百马', en: 'CENTURION' }
];

/* ---------- 主阶梯：盘面（两系列共用，只随等级变） ---------- */

const DISC = {
  5: { c1: '#FFFFFF', c2: '#E4E7F4', deep: '#3A3C5A', num: '#2B2D48', numStroke: '#FFFFFF', leaf: '#A9BF3F', arc: '#9A9DB6' },
  10: { c1: '#FCFFEA', c2: '#E2EFB8', deep: '#4C5C14', num: '#2A3306', numStroke: '#FFFFFF', leaf: '#7E9A0A', arc: '#9A9DB6' },
  30: { c1: '#F8FCDA', c2: '#D9F26B', deep: '#3B4A0A', num: '#2A3306', numStroke: '#F7FFDE', leaf: '#5F7A05', arc: '#8E9450' },
  50: { c1: '#4C5E12', c2: '#1A2303', deep: '#D3EB78', num: '#D9F26B', numStroke: '#101700', leaf: '#D9F26B', arc: '#9DB44A', dark: true },
  100: { c1: '#4C43C4', c2: '#161033', deep: '#D9F26B', num: '#D9F26B', numStroke: '#0D0A22', leaf: '#D9F26B', arc: '#B3ABF2', dark: true }
};

/* ---------- 缎带：全马银 → 绿；半马墨 → 绿 ---------- */

const RIBBON = {
  full: {
    5: { b1: '#F4F5FB', b2: '#DDE1EF', tail: '#C7CBDF', ribbonText: '#3A3C5A' },
    10: { b1: '#EEF5DC', b2: '#D8E5B2', tail: '#BDCD8C', ribbonText: '#2A3306' },
    30: { b1: '#D9F26B', b2: '#B7D53A', tail: '#9CBB22', ribbonText: '#2A3306' },
    50: { b1: '#D9F26B', b2: '#A9C52C', tail: '#7E9A0A', ribbonText: '#1A2404' },
    100: { b1: '#D9F26B', b2: '#C9E45A', tail: '#8E79FF', ribbonText: '#1A2404' }
  },
  half: {
    5: { b1: '#6E7080', b2: '#4A4C5C', tail: '#3C3E4C', ribbonText: '#FFFFFF' },
    10: { b1: '#55586A', b2: '#3A3C4C', tail: '#2C2E3A', ribbonText: '#FFFFFF' },
    30: { b1: '#33353F', b2: '#1E2028', tail: '#15171D', ribbonText: '#FFFFFF' },
    50: { b1: '#1E2028', b2: '#111318', tail: '#0B0D10', ribbonText: '#FFFFFF' },
    100: { b1: '#D9F26B', b2: '#C9E45A', tail: '#8E79FF', ribbonText: '#1A2404' }
  }
};

const PALETTE = {};
['full', 'half'].forEach(function (series) {
  TIERS.forEach(function (t) {
    PALETTE[series + '-' + t.n] = Object.assign({}, DISC[t.n], RIBBON[series][t.n]);
  });
});

/** 外环：冷银（很浅的金属感，和卡片描边一个调子） */
const RING = [
  { off: 0, c: '#FFFFFF' },
  { off: 0.3, c: '#F3F5FC' },
  { off: 0.58, c: '#E3E7F4' },
  { off: 0.82, c: '#EFF1FA' },
  { off: 1, c: '#FFFFFF' }
];

const RING_STROKE = '#D9DDEE';

module.exports = { TIERS, PALETTE, RING, RING_STROKE };

});