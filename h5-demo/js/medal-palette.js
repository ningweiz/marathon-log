/**
 * H5 参赛快照 —— 复制自 miniprogram/utils/medal-palette.js（已同步第四版「彩色奖杯风」）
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
 * 配色体系（2026-11-05 第四版「彩色奖杯风」）：
 *   仿照彩色扁平奖牌 —— 金杯 + 月桂 + 放射光纹 + 缎带横幅 + 顶部星芒。
 *   两个系列用颜色区分（一眼分清全马 / 半马）：
 *     · 全马：紫 → 蓝紫 → 靛，逐级加深，百马深紫盘汇金
 *     · 半马：薄荷 → 青 → 绿，逐级加深，百马深绿盘汇金
 *   等级越高越华丽：放射光纹越浓、月桂在、顶部星芒越多（5→0 星，10→1…100→4）。
 *   外环统一金色金属（和奖杯呼应），不再用冷银。
 *
 * 字段：
 *   c1 / c2    内盘径向渐变（中心亮 → 边缘深）
 *   ray1/ray2  放射光纹两色（亮 / 暗），交替铺满盘面
 *   deep       深色：小字、装饰线
 *   num / numStroke  中央数字的填充与描边（浅色盘用深色字，深盘用金/白字）
 *   arc        弧形英文（保留字段，当前未绘制，留作扩展）
 *   b1 / b2    缎带绶渐变
 *   tail       绶带尾
 *   ribbonText 缎带上等级名的颜色（浅色缎带用深字，金色缎带用深字）
 *   dark       内盘是深色（星芒、数字要用亮色）
 * ------------------------------------------------------------------
 */

const TIERS = [
  { n: 5, name: '起跑', en: 'START' },
  { n: 10, name: '常客', en: 'REGULAR' },
  { n: 30, name: '老将', en: 'VETERAN' },
  { n: 50, name: '铁人', en: 'IRON' },
  { n: 100, name: '百马', en: 'CENTURION' }
];

/* ---------- 盘面：系列分色，等级逐级加深（全马紫蓝系） ---------- */

const SERIES = {
  full: {
    5:   { c1: '#E9E6FB', c2: '#B9AEF0', ray1: '#F3F0FE', ray2: '#CDC3F4', deep: '#3A2F73', num: '#2C2466', numStroke: '#FFFFFF', arc: '#8E82D8' },
    10:  { c1: '#C9BEF5', c2: '#7C6CF0', ray1: '#DED5FA', ray2: '#9B8CF4', deep: '#FFFFFF', num: '#FFFFFF', numStroke: '#4A3FA0', arc: '#E7E1FF' },
    30:  { c1: '#7C6CF0', c2: '#4A3DB8', ray1: '#9B8CF4', ray2: '#5E4FD0', deep: '#EDE8FF', num: '#FFFFFF', numStroke: '#2A2270', arc: '#CFC6FF' },
    50:  { c1: '#5B4ED6', c2: '#2E268F', ray1: '#7C6CF0', ray2: '#3D33A8', deep: '#F0EDFF', num: '#FFFFFF', numStroke: '#1B1560', arc: '#B9AEFF', dark: true },
    100: { c1: '#3A2F8F', c2: '#160F4A', ray1: '#5B4ED6', ray2: '#241B6E', deep: '#F2C84B', num: '#F2C84B', numStroke: '#0E0A36', arc: '#B9AEFF', dark: true }
  },
  half: {
    5:   { c1: '#DDF6EF', c2: '#9FE0CB', ray1: '#ECFBF6', ray2: '#BEEADB', deep: '#1F5A48', num: '#15463A', numStroke: '#FFFFFF', arc: '#5FB89C' },
    10:  { c1: '#9FE0CB', c2: '#37B98E', ray1: '#BEEADB', ray2: '#5CC7A3', deep: '#FFFFFF', num: '#FFFFFF', numStroke: '#1F7A5C', arc: '#E2F8F0' },
    30:  { c1: '#37B98E', c2: '#15825E', ray1: '#5CC7A3', ray2: '#1F945F', deep: '#E6F8F0', num: '#FFFFFF', numStroke: '#0F4A38', arc: '#BFEAD8' },
    50:  { c1: '#15825E', c2: '#0B5240', ray1: '#37B98E', ray2: '#0E6B4C', deep: '#E6F8F0', num: '#FFFFFF', numStroke: '#073A2C', arc: '#9FD9C2', dark: true },
    100: { c1: '#0E5E45', c2: '#06322A', ray1: '#15825E', ray2: '#0A4234', deep: '#F2C84B', num: '#F2C84B', numStroke: '#04201C', arc: '#9FD9C2', dark: true }
  }
};

/* ---------- 缎带绶：全马紫系、半马青绿系；百马统一金绶（最尊） ---------- */

const RIBBON = {
  full: {
    5:   { b1: '#C9BEF5', b2: '#A692E8', tail: '#8E7AD2', ribbonText: '#2C2466' },
    10:  { b1: '#A692E8', b2: '#7C6CF0', tail: '#5E4FD0', ribbonText: '#FFFFFF' },
    30:  { b1: '#7C6CF0', b2: '#5E4FD0', tail: '#4738A8', ribbonText: '#FFFFFF' },
    50:  { b1: '#5E4FD0', b2: '#3D33A8', tail: '#241D7A', ribbonText: '#FFFFFF' },
    100: { b1: '#F2C84B', b2: '#D4A12E', tail: '#B9871F', ribbonText: '#2C2466' }
  },
  half: {
    5:   { b1: '#BEEADB', b2: '#9FE0CB', tail: '#7FCDB6', ribbonText: '#15463A' },
    10:  { b1: '#5CC7A3', b2: '#37B98E', tail: '#2C9C76', ribbonText: '#FFFFFF' },
    30:  { b1: '#37B98E', b2: '#1F945F', tail: '#0E6B4C', ribbonText: '#FFFFFF' },
    50:  { b1: '#1F945F', b2: '#0E6B4C', tail: '#073A2C', ribbonText: '#FFFFFF' },
    100: { b1: '#F2C84B', b2: '#D4A12E', tail: '#B9871F', ribbonText: '#15463A' }
  }
};

const PALETTE = {};
['full', 'half'].forEach(function (series) {
  TIERS.forEach(function (t) {
    PALETTE[series + '-' + t.n] = Object.assign({}, SERIES[series][t.n], RIBBON[series][t.n]);
  });
});

/** 外环：金色金属感（和奖杯呼应），不再用冷银 */
const RING = [
  { off: 0, c: '#FBE7A6' },
  { off: 0.25, c: '#E9C558' },
  { off: 0.5, c: '#F7D873' },
  { off: 0.75, c: '#D9A52E' },
  { off: 1, c: '#FBE7A6' }
];

const RING_STROKE = '#B9871F';

/** 奖杯 / 月桂 / 星芒统一金（两系列共用，和参考图一致） */
const GOLD = '#F2C84B';
const GOLD_D = '#D4A12E';

module.exports = { TIERS, PALETTE, RING, RING_STROKE, GOLD, GOLD_D };

});
