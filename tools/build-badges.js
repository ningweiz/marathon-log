#!/usr/bin/env node
/**
 * 徽章生成器（扁平奖牌风 v3）
 * ------------------------------------------------------------------
 * 跟界面同一套语言，不再画实体奖牌那种厚重金属：
 *   冷银细环 → 渐变盘面 → 弧形英文（在盘面顶部，不压环上）
 *   → 中央大数字 → 柠檬绿月桂（和 PB 花环同源）→ 缎带写等级名
 *
 * 产出：
 *   1. miniprogram/styles/badges.wxss   10 枚徽章的 base64 背景（整份覆盖）
 *   2. shots/.tmp/badge-inline.html     人工目检页（全部徽章 · 亮/灰两态）
 *   3. preview.html                     同步替换 ⑧⑨ 屏里的徽章
 *
 * 改配色 / 文案只动这份脚本，跑一遍即全量更新。
 * ------------------------------------------------------------------
 */
const fs = require('fs');
const path = require('path');
const { TIERS, PALETTE, RING, RING_STROKE } = require('../miniprogram/utils/medal-palette');

const ROOT = path.join(__dirname, '..');
const WXML_CSS = path.join(ROOT, 'miniprogram', 'styles', 'badges.wxss');
const PREVIEW = path.join(ROOT, 'preview.html');
const EYEBALL = path.join(ROOT, 'shots', '.tmp', 'badge-inline.html');

/* ---------------- 配色 ---------------- */

// 金属外环与「类型 → 项目名」映射：配色表在 utils/medal-palette.js（分享图共用）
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

/** 月桂：细枝 + 5 片叶，44°~100°（避开正下方，给中央小字让位） */
function laurel(cx, cy, leaf) {
  let out = '';
  const a1 = polar(cx, cy, 62, 42);
  const a2 = polar(cx, cy, 62, 100);
  out += '<path d="M' + a1[0].toFixed(1) + ',' + a1[1].toFixed(1) +
    ' A62,62 0 0 1 ' + a2[0].toFixed(1) + ',' + a2[1].toFixed(1) +
    '" fill="none" stroke="' + leaf + '" stroke-width="1.7" stroke-linecap="round" opacity=".8"/>';
  for (let i = 0; i < 5; i++) {
    const deg = 44 + i * 13;
    const p = polar(cx, cy, 52, deg);
    out += '<ellipse cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) +
      '" rx="3.2" ry="7.6" fill="' + leaf + '" opacity=".9" transform="rotate(' +
      (deg * 0.92).toFixed(1) + ' ' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')"/>';
  }
  return out;
}

/** 四角星芒（深色盘才用，点缀一下） */
function sparkle(x, y, s, fill, op) {
  return '<path d="M' + x + ',' + (y - s * 2.4) +
    ' L' + (x + s * 0.75) + ',' + (y - s * 0.75) +
    ' L' + (x + s * 2.4) + ',' + y +
    ' L' + (x + s * 0.75) + ',' + (y + s * 0.75) +
    ' L' + x + ',' + (y + s * 2.4) +
    ' L' + (x - s * 0.75) + ',' + (y + s * 0.75) +
    ' L' + (x - s * 2.4) + ',' + y +
    ' L' + (x - s * 0.75) + ',' + (y - s * 0.75) + ' Z" fill="' + fill + '" opacity="' + op + '"/>';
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

function badgeSvg(typeKey, tier, pal) {
  const cx = 120, cy = 104;
  const dark = !!pal.dark;
  const ribbonTextY = typeKey === 'half' ? 205 : 208;

  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 250">\n' +
    '<defs>\n' +
    '<linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">' + ringStops + '</linearGradient>\n' +
    '<radialGradient id="disc" cx="0.5" cy="0.34" r="0.86">' +
    '<stop offset="0" stop-color="' + pal.c1 + '"/><stop offset="1" stop-color="' + pal.c2 + '"/></radialGradient>\n' +
    '<linearGradient id="ban" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="' + pal.b1 + '"/><stop offset="1" stop-color="' + pal.b2 + '"/></linearGradient>\n' +
    '</defs>\n' +

    // 落地投影
    '<ellipse cx="120" cy="236" rx="74" ry="7" fill="rgba(20,20,15,0.10)"/>\n' +

    // 缎带尾（压在最下面）
    tails(typeKey, pal.tail) + '\n' +

    // 冷银外环 + 盘面
    '<circle cx="' + cx + '" cy="' + cy + '" r="96" fill="url(#ring)" stroke="' + RING_STROKE + '" stroke-width="1.6"/>\n' +
    '<circle cx="' + cx + '" cy="' + cy + '" r="88" fill="url(#disc)" stroke="#FFFFFF" stroke-opacity="0.8" stroke-width="2"/>\n' +

    // 盘面顶部的弧形英文（写在盘内，不压在环上，看着更干净）
    '<path id="at" d="M46,' + cy + ' A74,74 0 0 1 194,' + cy + '" fill="none"/>\n' +
    '<text font-family="Arial, sans-serif" font-size="8.6" font-weight="700" letter-spacing="2.6" fill="' + pal.arc + '">' +
    '<textPath href="#at" startOffset="50%" text-anchor="middle">' + typeArc(typeKey) + '</textPath></text>\n' +

    // 月桂（左右各一枝）
    laurel(cx, cy, pal.leaf) + '\n' +
    '<g transform="translate(' + (cx * 2) + ',0) scale(-1,1)">' + laurel(cx, cy, pal.leaf) + '</g>\n' +

    (dark ? sparkle(84, 86, 3.6, '#FFFFFF', 0.5) + '\n' + sparkle(158, 80, 2.6, '#FFFFFF', 0.4) + '\n' : '') +

    // 中央大数字
    '<text x="120" y="124" text-anchor="middle" font-family="\'DIN Alternate\',\'Arial Black\',Arial,sans-serif" font-size="52" font-weight="800" letter-spacing="-1" fill="' + pal.num + '" stroke="' + pal.numStroke + '" stroke-width="3" paint-order="stroke">' + tier.n + '</text>\n' +

    // 数字下的项目小字与两侧短线
    '<line x1="88" y1="160" x2="104" y2="160" stroke="' + pal.deep + '" stroke-width="1.4" stroke-linecap="round" opacity="0.55"/>\n' +
    '<line x1="136" y1="160" x2="152" y2="160" stroke="' + pal.deep + '" stroke-width="1.4" stroke-linecap="round" opacity="0.55"/>\n' +
    '<text x="120" y="164" text-anchor="middle" font-family="-apple-system,\'PingFang SC\',sans-serif" font-size="12" font-weight="600" letter-spacing="2.5" fill="' + pal.deep + '">' + typeSub(typeKey) + '</text>\n' +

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
    svgs[k] = badgeSvg(type.key, tier, PALETTE[k]);
  });

  // 1. miniprogram/styles/badges.wxss
  let css = '/* ==========================================================\n' +
    '   徽章图形（奖牌风）—— tools/build-badges.js 生成，别手改\n' +
    '   ----------------------------------------------------------\n' +
    '   一枚徽章 = 金属外环 + 弧形英文环带 + 渐变内盘 + 月桂 + 缎带绶。\n' +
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
      const parts = cls.trim().split(/\s+/); // e.g. ["t5","lit"] / ["bmedal-lg","t30","dim"]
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

  // 3b. 样式：旧 .mmedal 段整体换成 .mbdg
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
