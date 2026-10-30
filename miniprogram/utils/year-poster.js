/**
 * 年度总结海报（canvas 2d）
 * ------------------------------------------------------------------
 * 徽章页那张海报是「十枚奖牌的清单」，年度页要的是另一种东西：
 * 一张能直接发给跑友群的成绩单 —— 大年份、四个数字、十二个月。
 *
 * 设计尺寸 750×1000（3:4），导出 1500×2000。
 * 配色沿用全站：深紫 hero + 柠檬绿点睛 + 冷灰纸底，和界面同一套色值。
 *
 * 刻意不用图片资源：小程序 canvas 对 SVG 支持不稳（尤其安卓），
 * 所有图形都是路径现画，不会出现「别人手机上是空白」的情况。
 * ------------------------------------------------------------------
 */

const W = 750;
const H = 1000;
const SCALE = 2;

const INK = '#14140F';
const MUTED = '#8B8B9C';
const FAINT = '#A5A5B4';
const LINE = '#E4E4EE';
const VIOLET = '#7C6CF0';
const LIME = '#D9F26B';
const PAPER = '#F6F6FA';
const DEEP_1 = '#2E2870';
const DEEP_2 = '#191540';

function font(ctx, size, weight) {
  ctx.font = (weight || 400) + ' ' + size + 'px "PingFang SC","Microsoft YaHei",sans-serif';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** 按最大宽度裁字，超出用省略号（赛事名有长有短，不能靠运气） */
function clip(ctx, text, maxWidth) {
  const s = String(text || '');
  if (ctx.measureText(s).width <= maxWidth) return s;
  let cut = s;
  while (cut.length > 1 && ctx.measureText(cut + '…').width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return cut + '…';
}

/** 顶部深紫块：年份 + 一句话 */
function drawHero(ctx, model) {
  const g = ctx.createLinearGradient(0, 0, W, 392);
  g.addColorStop(0, DEEP_1);
  g.addColorStop(1, DEEP_2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 392);

  // 右上角一圈淡淡的光，避免整块死板
  const glow = ctx.createRadialGradient(612, 92, 20, 612, 92, 260);
  glow.addColorStop(0, 'rgba(124,108,240,0.55)');
  glow.addColorStop(1, 'rgba(124,108,240,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 392);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  font(ctx, 19, 600);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillText('MARATHON LOG · ANNUAL REPORT', 64, 84);

  // 年份：主视觉，字重拉到顶
  font(ctx, 116, 800);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(String(model.year), 64, 212);

  font(ctx, 28, 600);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(clip(ctx, model.headline || '这一年还没有完赛记录', 622), 64, 264);

  // 柠檬绿短线（全站的「成就色」）
  ctx.fillStyle = LIME;
  roundRect(ctx, 64, 292, 84, 7, 3.5);
  ctx.fill();

  font(ctx, 20, 400);
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fillText(model.count > 0 ? '每一场都算数' : '路还长，明年见', 64, 344);
}

/** 四个数字：场次 / 公里 / 在跑时间 / 城市 */
function drawStats(ctx, model) {
  const cells = [
    { v: String(model.count), k: '完赛（场）' },
    { v: String(model.totalDistance), k: '里程（km）' },
    { v: String(model.totalTimeText || '0'), k: '在跑时间' },
    { v: String(model.cities), k: '城市' }
  ];
  const left = 64;
  const span = 686 - 64;
  const cellW = span / cells.length;
  const top = 428;

  cells.forEach(function (c, i) {
    const x = left + cellW * i;
    if (i > 0) {
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, top - 4);
      ctx.lineTo(x, top + 74);
      ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    let vs = c.v;
    font(ctx, 46, 800);
    // 时间文本最长（如 12:34:56），单独缩一档，别顶到分隔线
    if (ctx.measureText(vs).width > cellW - 30) font(ctx, 30, 800);
    ctx.fillStyle = INK;
    ctx.fillText(vs, x + 22, top + 46);

    font(ctx, 18, 400);
    ctx.fillStyle = MUTED;
    ctx.fillText(c.k, x + 22, top + 76);
  });
}

/** 12 根柱子：每月的场次 */
function drawMonths(ctx, model) {
  const left = 64;
  const span = 686 - 64;
  const top = 556;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  font(ctx, 21, 700);
  ctx.fillStyle = INK;
  ctx.fillText('每月的场次', left, top);

  const months = model.months || [];
  const maxCount = months.reduce(function (m, x) { return Math.max(m, x.count || 0); }, 0);

  const gap = 8;
  const barW = (span - gap * 11) / 12;
  const baseY = top + 132;
  const maxH = 84;

  months.forEach(function (m, i) {
    const x = left + (barW + gap) * i;
    const c = m.count || 0;

    // 空月份留一条浅轨，视觉上「这里没跑」比空白更好读
    ctx.fillStyle = '#EAEAF2';
    roundRect(ctx, x, baseY - 8, barW, 8, 4);
    ctx.fill();

    if (c > 0) {
      const h = maxH * (c / Math.max(1, maxCount));
      ctx.fillStyle = LIME;
      roundRect(ctx, x, baseY - h, barW, h, Math.min(6, barW / 2));
      ctx.fill();
      // 底部压一层深绿边，浅色底上也能看清柱脚
      ctx.fillStyle = 'rgba(42,51,6,0.12)';
      roundRect(ctx, x, baseY - 8, barW, 8, 4);
      ctx.fill();
    }

    font(ctx, 15, c > 0 ? 700 : 400);
    ctx.fillStyle = c > 0 ? INK : FAINT;
    ctx.textAlign = 'center';
    ctx.fillText(String(m.m), x + barW / 2, baseY + 24);
  });
}

/** 年度最快两行：全马 / 半马 */
function drawBest(ctx, model) {
  const left = 64;
  const top = 740;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  font(ctx, 21, 700);
  ctx.fillStyle = INK;
  ctx.fillText('年度最快', left, top);

  const rows = [];
  if (model.bestFull) rows.push({ tag: '全马', b: model.bestFull, color: VIOLET });
  if (model.bestHalf) rows.push({ tag: '半马', b: model.bestHalf, color: '#7E9A0A' });

  if (!rows.length) {
    font(ctx, 20, 400);
    ctx.fillStyle = FAINT;
    ctx.fillText('这一年还没有全马或半马完赛记录', left, top + 46);
    return;
  }

  rows.forEach(function (row, i) {
    const y = top + 24 + i * 54;

    // 项目小标签
    ctx.fillStyle = row.color;
    roundRect(ctx, left, y + 2, 62, 30, 8);
    ctx.fill();
    font(ctx, 18, 700);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(row.tag, left + 31, y + 23);

    // 赛事名 + 城市
    ctx.textAlign = 'left';
    font(ctx, 22, 600);
    ctx.fillStyle = INK;
    const name = clip(ctx, row.b.raceName + (row.b.city ? ' · ' + row.b.city : ''), 396);
    ctx.fillText(name, left + 78, y + 24);

    // 成绩靠右
    font(ctx, 26, 800);
    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    ctx.fillText(String(row.b.timeText || ''), 686, y + 25);
  });
}

/** 页脚：品牌 + 日期 */
function drawFoot(ctx, model) {
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 890);
  ctx.lineTo(686, 890);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  font(ctx, 22, 700);
  ctx.fillStyle = INK;
  ctx.fillText('超能跑', 64, 930);

  font(ctx, 18, 400);
  ctx.fillStyle = MUTED;
  ctx.fillText('微信搜索 · 记录每一场', 178, 930);

  ctx.textAlign = 'right';
  ctx.fillStyle = FAINT;
  ctx.fillText(model.dateText || '', 686, 930);
}

/**
 * 画整张
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} model 见 year.js 里的 buildModel
 */
function draw(ctx, model) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  drawHero(ctx, model);
  drawStats(ctx, model);
  drawMonths(ctx, model);
  drawBest(ctx, model);
  drawFoot(ctx, model);
}

/**
 * 渲染并导出临时图片
 * @returns {Promise<String>} 临时文件路径
 */
function make(page, canvasId, model) {
  return new Promise(function (resolve, reject) {
    wx.createSelectorQuery().in(page).select('#' + canvasId)
      .fields({ node: true, size: true })
      .exec(function (res) {
        const node = res && res[0] && res[0].node;
        if (!node) { reject(new Error('canvas 未就绪')); return; }

        node.width = W * SCALE;
        node.height = H * SCALE;

        const ctx = node.getContext('2d');
        ctx.scale(SCALE, SCALE);

        draw(ctx, model);

        wx.canvasToTempFilePath({
          canvas: node,
          x: 0, y: 0,
          width: W * SCALE, height: H * SCALE,
          destWidth: W * SCALE, destHeight: H * SCALE,
          fileType: 'png',
          success: function (r) { resolve(r.tempFilePath); },
          fail: function (e) { reject(e); }
        });
      });
  });
}

module.exports = { W, H, SCALE, draw, make };
