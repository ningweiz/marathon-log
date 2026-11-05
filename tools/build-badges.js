#!/usr/bin/env node
/**
 * 徽章生成器（彩色奖杯风 v4）
 * ------------------------------------------------------------------
 * 仿照彩色扁平奖牌：金色外环 → 渐变盘面 → 放射光纹 → 金杯 + 金色月桂
 *   → 顶部星芒（等级越高星越多）→ 中央大数字 → 缎带横幅写等级名。
 *
 * 系列靠颜色区分：全马紫蓝系、半马青绿系；百马盘面汇金、金绶最尊。
 * 配色全部来自 utils/medal-palette.js（分享图 canvas 同款数据）。
 *
 * 产出：
 *   1. miniprogram/styles/badges.wxss   10 枚徽章的 base64 背景（整份覆盖）
 *   2. shots/.tmp/badge-inline.html     人工目检页（全部徽章 · 亮/灰两态）
 *   3. preview.html                     同步替换 ⑧⑨ 屏里的徽章
 *
 * 改配色 / 文案只动这份脚本 + medal-palette.js，跑一遍即全量更新。
 * ------------------------------------------------------------------
 */
const fs = require('fs');
const path = require('path');
const { TIERS, PALETTE, RING, RING_STROKE, GOLD, GOLD_D } = require('../miniprogram/utils/medal-palette');

const ROOT = path.join(__dirname, '..');
const WXML_CSS = path.join(ROOT, 'miniprogram', 'styles', 'badges.wxss');
const PREVIEW = path.join(ROOT, 'preview.html');
const EYEBALL = path.join(ROOT, 'shots', '.tmp', 'badge-inline.html');

/* ---------------- 配色 ---------------- */

const TYPES = [
  { key: 'full', arc: 'FULL MARATHON', sub: '全马' },
  { key: 'half', arc: 'HALF MARATHON', sub: '半马' }
];

/* ---------------- SVG 绘制 ---------------- */

const ringStops = RING.map(function (s) {
  return '<stop offset="' + s.off + '" stop-color="' + s.c + '"/>';
}).join('');

function polar(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(rad), cy + r * Math.cos(rad)];
}

/** 放射光纹：N 个扇形交替两色，铺满盘面（参考图那种「光芒」感） */
function sunburst(cx, cy, r, c1, c2) {
  const N = 24;
  let out = '<g clip-path="url(#discClip)">';
  for (let i = 0; i < N; i++) {
    const a0 = i * 360 / N;
    const a1 = (i + 1) * 360 / N;
    const p1 = polar(cx, cy, r, a0);
    const p2 = polar(cx, cy, r, a1);
    out += '<path d="M' + cx + ',' + cy + ' L' + p1[0].toFixed(1) + ',' + p1[1].toFixed(1) +
      ' A' + r + ',' + r + ' 0 0 1 ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1) +
      ' Z" fill="' + (i % 2 ? c2 : c1) + '"/>';
  }
  return out + '</g>';
}

/** 金色奖杯：碗 + 柱 + 底座 + 双耳 */
function trophy(cx, ty, fill, stroke) {
  const w = 15;
  let s = '';
  // 碗
  s += '<path d="M' + (cx - w) + ',' + ty +
    ' C' + (cx - w) + ',' + (ty + 18) + ' ' + (cx + w) + ',' + (ty + 18) + ' ' + (cx + w) + ',' + ty +
    ' Z" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.4" stroke-linejoin="round"/>';
  // 柱
  s += '<rect x="' + (cx - 3) + '" y="' + (ty + 17) + '" width="6" height="9" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1"/>';
  // 底座
  s += '<rect x="' + (cx - 11) + '" y="' + (ty + 26) + '" width="22" height="5" rx="1.5" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1"/>';
  // 双耳
  s += '<path d="M' + (cx - w) + ',' + (ty + 2) + ' q-9,4 -7,13" fill="none" stroke="' + stroke + '" stroke-width="2.2" stroke-linecap="round"/>';
  s += '<path d="M' + (cx + w) + ',' + (ty + 2) + ' q9,4 7,13" fill="none" stroke="' + stroke + '" stroke-width="2.2" stroke-linecap="round"/>';
  return s;
}

/** 四角星芒 */
function star(x, y, s, fill) {
  return '<path d="M' + x + ',' + (y - s) +
    ' L' + (x + s * 0.35) + ',' + (y - s * 0.35) +
    ' L' + (x + s) + ',' + y +
    ' L' + (x + s * 0.35) + ',' + (y + s * 0.35) +
    ' L' + x + ',' + (y + s) +
    ' L' + (x - s * 0.35) + ',' + (y + s * 0.35) +
    ' L' + (x - s) + ',' + y +
    ' L' + (x - s * 0.35) + ',' + (y - s * 0.35) + ' Z" fill="' + fill + '"/>';
}

/** 顶部星芒：等级越高越多（idx = 0..4） */
function stars(cx, topY, n, fill) {
  if (n <= 0) return '';
  const gap = 20;
  const startX = cx - (n - 1) * gap / 2;
  let out = '';
  for (let i = 0; i < n; i++) out += star(startX + i * gap, topY, 5.6, fill);
  return out;
}

/** 月桂：细枝 + 5 片叶，44°~100°（左右各一枝，金色，框住数字两侧） */
function laurel(cx, cy, leaf) {
  let out = '';
  const a1 = polar(cx, cy, 62, 42);
  const a2 = polar(cx, cy, 62, 100);
  out += '<path d="M' + a1[0].toFixed(1) + ',' + a1[1].toFixed(1) +
    ' A62,62 0 0 1 ' + a2[0].toFixed(1) + ',' + a2[1].toFixed(1) +
    '" fill="none" stroke="' + leaf + '" stroke-width="1.8" stroke-linecap="round" opacity=".9"/>';
  for (let i = 0; i < 5; i++) {
    const deg = 44 + i * 13;
    const p = polar(cx, cy, 52, deg);
    out += '<ellipse cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) +
      '" rx="3.2" ry="7.8" fill="' + leaf + '" opacity=".95" transform="rotate(' +
      (deg * 0.92).toFixed(1) + ' ' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')"/>';
  }
  return out;
}

/** 缎带尾：全马是直切燕尾，半马是圆角短尾 —— 光看剪影就能分出系列 */
function tails(typeKey, fill) {
  if (typeKey === 'half') {
    return '<path d="M62,188 L20,196 Q13,206 20,216 L62,224 Z" fill="' + fill + '"/>' +
      '<path d="M178,188 L220,196 Q227,206 220,216 L178,224 Z" fill="' + fill + '"/>';
  }
  return '<path d="M62,188 L18,195 L31,206 L18,217 L62,224 Z" fill="' + fill + '"/>' +
    '<path d="M178,188 L222,195 L209,206 L222,217 L178,224 Z" fill="' + fill + '"/>';
}

/** 缎带主体：全马 V 形缺口，半马圆弧上收 */
function ribbonShape(typeKey) {
  return typeKey === 'half'
    ? 'M56,186 H184 V224 Q120,206 56,224 Z'
    : 'M56,186 H184 V221 L120,211 L56,221 Z';
}

function badgeSvg(typeKey, tier, pal, idx) {
  const cx = 120, cy = 104;
  const dark = !!pal.dark;
  const ribbonTextY = typeKey === 'half' ? 205 : 208;

  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 250">\n' +
    '<defs>\n' +
    '<clipPath id="discClip"><circle cx="' + cx + '" cy="' + cy + '" r="83"/></clipPath>\n' +
    '<linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">' + ringStops + '</linearGradient>\n' +
    '<radialGradient id="disc" cx="0.5" cy="0.32" r="0.9">' +
    '<stop offset="0" stop-color="' + pal.c1 + '"/><stop offset="1" stop-color="' + pal.c2 + '"/></radialGradient>\n' +
    '<linearGradient id="ban" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="' + pal.b1 + '"/><stop offset="1" stop-color="' + pal.b2 + '"/></linearGradient>\n' +
    '</defs>\n' +

    // 落地投影
    '<ellipse cx="120" cy="236" rx="74" ry="7" fill="rgba(20,20,15,0.10)"/>\n' +

    // 缎带尾（压在最下面）
    tails(typeKey, pal.tail) + '\n' +

    // 金色外环 + 盘面
    '<circle cx="' + cx + '" cy="' + cy + '" r="92" fill="url(#ring)" stroke="' + RING_STROKE + '" stroke-width="2"/>\n' +
    '<circle cx="' + cx + '" cy="' + cy + '" r="84" fill="url(#disc)" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="2"/>\n' +

    // 放射光纹（铺满盘面）
    sunburst(cx, cy, 83, pal.ray1, pal.ray2) + '\n' +

    // 盘内细白环
    '<circle cx="' + cx + '" cy="' + cy + '" r="77" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.4"/>\n' +

    // 顶部星芒（等级越高越多）
    stars(cx, 36, idx, GOLD) + '\n' +

    // 月桂（左右各一枝，金）
    laurel(cx, cy, GOLD) + '\n' +
    '<g transform="translate(' + (cx * 2) + ',0) scale(-1,1)">' + laurel(cx, cy, GOLD) + '</g>\n' +

    // 金色奖杯（顶部居中）
    trophy(cx, 52, GOLD, GOLD_D) + '\n' +

    // 中央大数字
    '<text x="120" y="138" text-anchor="middle" font-family="\'DIN Alternate\',\'Arial Black\',Arial,sans-serif" font-size="52" font-weight="800" letter-spacing="-1" fill="' + pal.num + '" stroke="' + pal.numStroke + '" stroke-width="3" paint-order="stroke">' + tier.n + '</text>\n' +

    // 数字下的项目小字与两侧短线
    '<line x1="86" y1="163" x2="102" y2="163" stroke="' + pal.deep + '" stroke-width="1.4" stroke-linecap="round" opacity="0.6"/>\n' +
    '<line x1="138" y1="163" x2="154" y2="163" stroke="' + pal.deep + '" stroke-width="1.4" stroke-linecap="round" opacity="0.6"/>\n' +
    '<text x="120" y="167" text-anchor="middle" font-family="-apple-system,\'PingFang SC\',sans-serif" font-size="12" font-weight="700" letter-spacing="2.5" fill="' + pal.deep + '">' + typeSub(typeKey) + '</text>\n' +

    // 缎带 + 等级名
    '<path d="' + ribbonShape(typeKey) + '" fill="url(#ban)" stroke="rgba(20,20,15,0.10)" stroke-width="1"/>\n' +
    '<text x="120" y="' + ribbonTextY + '" text-anchor="middle" font-family="-apple-system,\'PingFang SC\',sans-serif" font-size="17" font-weight="800" letter-spacing="5" fill="' + pal.ribbonText + '">' + tier.name + '</text>\n' +
    '</svg>';
}

function typeArc(k) { return k === 'full' ? 'FULL MARATHON' : 'HALF MARATHON'; }
function typeSub(k) { return k === 'full' ? '全马完赛' : '半马完赛'; }

/* ---------------- 产出 ---------------- */

function b64(svg) {
  return Buffer.from(svg, 'utf8').toString('base64');
}

function build() {
  const keys = [];
  TYPES.forEach(function (t) {
    TIERS.forEach(function (tr) { keys.push(t.key + '-' + tr.n); });
  });

  const svgs = {};
  keys.forEach(function (k) {
    const ti = k.split('-');
    const type = TYPES.filter(function (t) { return t.key === ti[0]; })[0];
    const tier = TIERS.filter(function (t) { return t.n === Number(ti[1]); })[0];
    const idx = TIERS.indexOf(tier);
    svgs[k] = badgeSvg(type.key, tier, PALETTE[k], idx);
  });

  // 1. miniprogram/styles/badges.wxss
  let css = '/* ==========================================================\n' +
    '   徽章图形（彩色奖杯风）—— tools/build-badges.js 生成，别手改\n' +
    '   ----------------------------------------------------------\n' +
    '   一枚徽章 = 金色外环 + 放射光纹 + 金杯 + 金色月桂 + 顶部星芒 + 缎带绶。\n' +
    '   系列靠颜色分（全马紫蓝 / 半马青绿），等级靠星芒数 + 盘面深浅。\n' +
    '   类名：.bdg-{full|half}-{5|10|30|50|100}\n' +
    '   未点亮加 .dim（灰阶淡化），小号加 .bdg-sm（我的页横条用）。\n' +
    '   ========================================================== */\n\n' +
    '.bdg {\n' +
    '  width: 132rpx;\n' +
    '  height: 138rpx;\n' +
    '  background-size: contain;\n' +
    '  background-repeat: no-repeat;\n' +
    '  background-position: center bottom;\n' +
    '  flex-shrink: 0;\n' +
    '}\n\n' +
    '.bdg-sm {\n' +
    '  width: 98rpx;\n' +
    '  height: 102rpx;\n' +
    '}\n\n' +
    '/* 未点亮：灰阶淡化，保住轮廓 */\n' +
    '.bdg.dim {\n' +
    '  filter: grayscale(1);\n' +
    '  opacity: 0.38;\n' +
    '}\n\n';
  keys.forEach(function (k) {
    css += '.bdg-' + k + ' { background-image: url("data:image/svg+xml;base64,' + b64(svgs[k]) + '"); }\n\n';
  });
  fs.writeFileSync(WXML_CSS, css);

  // 2. 目检页
  let html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>' +
    'body{font-family:-apple-system,"PingFang SC",sans-serif;background:#F7F7F2;margin:20px;}' +
    '.g{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-end;}' +
    '.cell{text-align:center;font-size:12px;color:#666;}' +
    '.bdg{width:120px;height:125px;background-size:contain;background-repeat:no-repeat;background-position:center bottom;}' +
    '.bdg.dim{filter:grayscale(1);opacity:.38;}' +
    '.darkcell{background:#14140F;padding:14px;border-radius:10px;margin-top:16px;display:flex;gap:18px;align-items:flex-end;width:fit-content;}' +
    '</style></head><body><h3>全部徽章（亮）</h3><div class="g">';
  keys.forEach(function (k) {
    html += '<div class="cell"><div class="bdg" style="background-image:url(data:image/svg+xml;base64,' + b64(svgs[k]) + ')"></div>' + k + '</div>';
  });
  html += '</div><h3>灰色态（未点亮）</h3><div class="g">';
  keys.forEach(function (k) {
    html += '<div class="cell"><div class="bdg dim" style="background-image:url(data:image/svg+xml;base64,' + b64(svgs[k]) + ')"></div>' + k + '</div>';
  });
  html += '</div><div class="darkcell">';
  keys.forEach(function (k) {
    html += '<div class="cell" style="color:#999"><div class="bdg" style="background-image:url(data:image/svg+xml;base64,' + b64(svgs[k]) + ')"></div>' + k + '</div>';
  });
  html += '</div></body></html>';
  fs.mkdirSync(path.dirname(EYEBALL), { recursive: true });
  fs.writeFileSync(EYEBALL, html);

  // 3. 同步 preview.html 的 ⑧⑨ 屏
  patchPreview(svgs);

  console.log('badges.wxss：' + keys.length + ' 枚徽章已生成');
  console.log('目检页：' + EYEBALL);
  return keys.length;
}

/** 把 preview.html 里的徽章同步成最新图（老的 mmedal 和已替换过的 mbdg 都要认） */
function patchPreview(svgs) {
  if (!fs.existsSync(PREVIEW)) { console.log('preview.html 不存在，跳过'); return; }
  let src = fs.readFileSync(PREVIEW, 'utf8');

  // 3a. 旧标记：mmedal → mbdg（带底图）
  src = src.replace(/<div class="mmedal ([^"]*)">(\d+)<span>(全马|半马)<\/span><\/div>/g,
    function (all, cls, num, sub) {
      const parts = cls.trim().split(/\s+/);
      const size = parts.indexOf('bmedal-lg') >= 0 ? 'mbdg-lg' : '';
      const tier = parts.filter(function (p) { return /^t\d+$/.test(p); })[0];
      const state = parts.indexOf('dim') >= 0 ? 'dim' : '';
      const key = (sub === '全马' ? 'full' : 'half') + '-' + tier.slice(1);
      const svg = svgs[key];
      if (!svg) return all;
      return '<div class="mbdg ' + size + ' ' + state + '" style="background-image:url(data:image/svg+xml;base64,' + b64(svg) + ')"></div>';
    });

  // 3b. 已经换成 mbdg 的：解码旧图认出「全马/半马 + 场次」，再换成新图
  src = src.replace(/(<div class="mbdg[^"]*" style="background-image:url\(["']?data:image\/svg\+xml;base64,)([A-Za-z0-9+/=]+)(["']?\)"><\/div>)/g,
    function (all, pre, code, post) {
      let old = '';
      try { old = Buffer.from(code, 'base64').toString('utf8'); } catch (e) { return all; }
      if (old.indexOf('<svg') !== 0) return all;
      const series = old.indexOf('HALF MARATHON') >= 0 ? 'half' : 'full';
      const hit = old.match(/<text[^>]*>(\d{1,3})<\/text>/);
      if (!hit) return all;
      const svg = svgs[series + '-' + hit[1]];
      if (!svg) return all;
      return pre + b64(svg) + post;
    });

  // 3c. 样式：旧 .mmedal 段整体换成 .mbdg
  const cssStart = src.indexOf('/* 徽章本体：纯 CSS 画的奖牌圆 */');
  const cssEnd = src.indexOf('.mmsum {');
  if (cssStart >= 0 && cssEnd > cssStart) {
    const block =
      '/* 徽章本体：奖牌风 SVG（tools/build-badges.js 生成） */\n' +
      '  .mbdg {\n' +
      '    width: 44px; height: 46px; background-size: contain;\n' +
      '    background-repeat: no-repeat; background-position: center bottom;\n' +
      '  }\n' +
      '  .mbdg-lg { width: 56px; height: 58px; }\n' +
      '  .mbdg.dim { filter: grayscale(1); opacity: .38; }\n' +
      '  .mcell .mbdg { margin-top: 2px; }\n' +
      '  ';
    src = src.slice(0, cssStart) + block + src.slice(cssEnd);
  }
  fs.writeFileSync(PREVIEW, src);
}

build();
