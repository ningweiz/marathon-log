/**
 * 图标生成器
 * ------------------------------------------------------------------
 * 小程序不能用 <svg> 标签，图标一律做成内联 base64 背景图（官方明确支持 base64）。
 * 这里保留 SVG 源码，改图标只要动下面的 PATHS 再跑一次：
 *
 *     node tools/build-icons.js
 *
 * 输出：miniprogram/styles/icons.wxss（由 app.wxss @import，全局可用）
 *
 * 用法：
 *   <view class="ico ico-pin"></view>              默认灰 #8B8B82
 *   <view class="ico ico-pin acc"></view>          紫罗兰 #7C6CF0
 *   <view class="ico ico-pin wht"></view>          纯白（深底上）
 * ------------------------------------------------------------------
 */
const fs = require('fs');
const path = require('path');

/** 24 × 24 网格，统一线宽 1.7，圆头圆角 */
const PATHS = {
  // 房子：主页 tab
  home: '<path d="M4 11.2L12 4.4l8 6.8"/><path d="M6.2 9.6V19a1.2 1.2 0 0 0 1.2 1.2h9.2a1.2 1.2 0 0 0 1.2-1.2V9.6"/><path d="M10 20.2v-5h4v5"/>',

  // 柱状图：数据 tab
  chart: '<path d="M4.6 20h14.8"/><path d="M8 16.6V10.4"/><path d="M12 16.6V5.6"/><path d="M16 16.6V8.4"/>',

  // 人形：微信身份 / 账号
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c0-3.6 3.2-5.8 7.2-5.8s7.2 2.2 7.2 5.8"/>',

  // 云：云端 / 赛事库
  cloud: '<path d="M6.9 18.4h10.3a3.6 3.6 0 0 0 .3-7.18A5.1 5.1 0 0 0 7.6 10a3.8 3.8 0 0 0-.7 8.4z"/>',

  // 导入：箭头入托盘
  'import': '<path d="M12 3.6v10.3"/><path d="M8 10.2l4 4 4-4"/><path d="M4.6 17v1.4a2 2 0 0 0 2 2h10.8a2 2 0 0 0 2-2V17"/>',

  // 导出：箭头出托盘
  'export': '<path d="M12 14.2V3.9"/><path d="M8 7.7l4-4 4 4"/><path d="M4.6 17v1.4a2 2 0 0 0 2 2h10.8a2 2 0 0 0 2-2V17"/>',

  // 刷新：单圈循环 + 箭头
  refresh: '<path d="M20 11.5a8 8 0 1 1-2.6-5.9"/><path d="M20 7.4v4.2h-4.2"/>',

  // 同步：双向循环
  sync: '<path d="M4 12a8 8 0 0 1 13.3-5.9L20 8.8"/><path d="M20 4.5v4.3h-4.3"/><path d="M20 12a8 8 0 0 1-13.3 5.9L4 15.2"/><path d="M4 19.5v-4.3h4.3"/>',

  // 恢复：时钟回拨
  restore: '<path d="M3.5 12a8.5 8.5 0 1 0 2.9-6.4L3 8.5"/><path d="M3 3.9v4.8h4.8"/><path d="M12 7.8V12l3 1.8"/>',

  // 垃圾桶：清空
  trash: '<path d="M4 7h16"/><path d="M9.2 7V5.2c0-.7.6-1.2 1.2-1.2h3.2c.6 0 1.2.5 1.2 1.2V7"/><path d="M6 7l.9 11.6c.06.8.7 1.4 1.5 1.4h7.2c.8 0 1.44-.6 1.5-1.4L18 7"/><path d="M10.2 10.9v5.6M13.8 10.9v5.6"/>',

  // 信息
  info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11.2v5.2"/><path d="M12 7.9h.01"/>',

  // 图片 / 截图
  image: '<rect x="3.2" y="4.2" width="17.6" height="15.6" rx="2.4"/><circle cx="8.6" cy="9.6" r="1.5"/><path d="M3.6 17.4l4.8-4.6 3.6 3.4 3.2-3 5.2 4.8"/>',

  // 文本 / 成绩单
  doc: '<path d="M6.5 3.5h7.2l4.8 4.8v11.2a1 1 0 0 1-1 1H6.5a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z"/><path d="M13.4 3.7v4.9h4.9"/><path d="M8.6 12.4h6.8M8.6 15.8h4.6"/>',

  // 奖牌 / 官方认证
  award: '<circle cx="12" cy="9" r="5.2"/><path d="M8.4 13.2L7 21l5-2.6 5 2.6-1.4-7.8"/>',

  // 定位
  pin: '<path d="M12 21.2c3.9-3.9 6.6-7 6.6-10.4a6.6 6.6 0 0 0-13.2 0c0 3.4 2.7 6.5 6.6 10.4z"/><circle cx="12" cy="10.6" r="2.4"/>',

  // 时钟
  clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.2V12l3.4 2"/>',

  // 对勾
  check: '<path d="M4.6 12.6l4.8 4.8L19.4 7"/>',

  // 搜索：放大镜
  search: '<circle cx="10.7" cy="10.7" r="6.5"/><path d="M15.4 15.4l4.4 4.4"/>',

  // 小旗：赛事库「想跑」标记
  flag: '<path d="M5.8 21V3.8"/><path d="M5.8 4.8h11.6l-2.6 3.5 2.6 3.5H5.8"/>',

  // 箭头（列表右箭头）
  chevron: '<path d="M9.5 5l7 7-7 7"/>',

  // 月桂花环：PB 标记（替代原来「PB / 破」文字）
  laurel:
    // 左右两枝，底部收口、顶部留口
    '<path d="M11.5 20.6C7.3 19.8 4.2 16.4 4.2 12.1c0-3.2 1.4-6 3.9-7.7"/>' +
    '<path d="M12.5 20.6c4.2-.8 7.3-4.2 7.3-8.5 0-3.2-1.4-6-3.9-7.7"/>' +
    // 左枝叶片
    '<path d="M6.9 8.4C5.7 7.7 5 6.9 4.6 5.8c1.3-.2 2.3.1 3.1.9"/>' +
    '<path d="M5.5 11.9c-1.3-.2-2.2-.7-2.9-1.5 1.1-.7 2.1-.8 3.1-.3"/>' +
    '<path d="M5.6 15.4c-1.2.3-2.3 0-3.2-.6.8-1 1.7-1.4 2.8-1.2"/>' +
    '<path d="M7.2 18.4c-1 .7-2.1.9-3.2.6.5-1.1 1.2-1.8 2.3-2"/>' +
    // 右枝叶片（镜像）
    '<path d="M17.1 8.4c1.2-.7 1.9-1.5 2.3-2.6-1.3-.2-2.3.1-3.1.9"/>' +
    '<path d="M18.5 11.9c1.3-.2 2.2-.7 2.9-1.5-1.1-.7-2.1-.8-3.1-.3"/>' +
    '<path d="M18.4 15.4c1.2.3 2.3 0 3.2-.6-.8-1-1.7-1.4-2.8-1.2"/>' +
    '<path d="M16.8 18.4c1 .7 2.1.9 3.2.6-.5-1.1-1.2-1.8-2.3-2"/>'
};

// PB 徽记：花环里包着 PB 两个字母（字母是实色，所以要按颜色生成）
PATHS.pbmark = function (c) {
  return PATHS.laurel +
    '<text x="12" y="15.1" text-anchor="middle" font-family="Arial,Helvetica,sans-serif"' +
    ' font-size="7.9" font-weight="800" letter-spacing="-0.4" fill="' + c + '" stroke="none">PB</text>';
};

const COLORS = {
  '': '#8B8B82',      // 次级灰
  acc: '#7C6CF0',     // 紫罗兰
  lime: '#7E9A0A',    // 深柠檬绿（白底上画线用，浅绿会看不清）
  wht: '#FFFFFF'      // 深底白
};

// 只给个别图标补的专用色（深色卡片上用亮柠檬绿，和白底用的 lime 相反）
const EXTRA = {
  laurel: { limeb: '#D9F26B' },
  pbmark: { limeb: '#D9F26B' }
};

function svg(body, color) {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="' +
    color + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
}

function dataUri(text) {
  return 'data:image/svg+xml;base64,' + Buffer.from(text, 'utf8').toString('base64');
}

const out = [];
out.push('/* ==========================================================');
out.push('   图标（自动生成，请勿手改）');
out.push('   源码：tools/build-icons.js　→ 改完执行 node tools/build-icons.js');
out.push('   用法：<view class="ico ico-pin"></view>');
out.push('        变体：acc（紫罗兰）/ lime（深绿，白底）/ limeb（亮绿，深底）/ wht（白）');
out.push('   ========================================================== */');
out.push('');
out.push('.ico {');
out.push('  width: 34rpx;');
out.push('  height: 34rpx;');
out.push('  background-repeat: no-repeat;');
out.push('  background-position: center;');
out.push('  background-size: 100% 100%;');
out.push('  flex-shrink: 0;');
out.push('}');
out.push('');

let count = 0;
Object.keys(PATHS).forEach(function (name) {
  const pairs = Object.keys(COLORS).map(function (s) { return [s, COLORS[s]]; });
  const extra = EXTRA[name] || {};
  Object.keys(extra).forEach(function (s) { pairs.push([s, extra[s]]); });
  pairs.forEach(function (p) {
    const cls = '.ico-' + name + (p[0] ? '.' + p[0] : '');
    const body = typeof PATHS[name] === 'function' ? PATHS[name](p[1]) : PATHS[name];
    out.push(cls + ' { background-image: url("' + dataUri(svg(body, p[1])) + '"); }');
    count++;
  });
  out.push('');
});

const dir = path.join(__dirname, '..', 'miniprogram', 'styles');
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const file = path.join(dir, 'icons.wxss');
fs.writeFileSync(file, out.join('\n'), 'utf8');

console.log('图标 ' + Object.keys(PATHS).length + ' 个 × ' + Object.keys(COLORS).length + ' 色 = ' + count + ' 条规则');
console.log('输出 ' + file + '　' + (fs.statSync(file).size / 1024).toFixed(1) + ' KB');
