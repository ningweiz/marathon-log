/**
 * 分享图（canvas 2d）
 * ------------------------------------------------------------------
 * 徽章页「生成分享图」用它：把十枚徽章画成一张海报，导出临时 PNG，
 * 用户可保存相册或直接发给朋友。
 *
 * 为什么不用 <image> 贴 SVG：小程序 canvas 对 SVG 支持不稳（尤其安卓），
 * 所以奖牌全部用 canvas 路径现画 —— 配色仍取 utils/medal-palette.js，
 * 和小程序界面里那张 SVG 徽章是同一份数据，不会走样。
 *
 * 设计尺寸 750×1000，导出时按 2 倍放大（1500×2000），保证小图也清晰。
 * ------------------------------------------------------------------
 */

const palette = require('./medal-palette');

const W = 750;
const H = 1000;
const SCALE = 2;

/** 未点亮用这套灰阶，和小程序里 .dim 的观感一致 */
const GRAY = {
  c1: '#F1F1F6', c2: '#CFCFC4', deep: '#A8A89E',
  b1: '#C9C9D6', b2: '#B2B2A8', tail: '#9E9E94', leaf: '#DEDED4', dark: false
};

const INK = '#14140F';
const MUTED = '#8B8B9C';
const FAINT = '#A5A5B4';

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

/** 一枚奖牌：绶带尾 → 金属环 → 内盘 → 虚线环 → 数字 → 缎带 */
function drawMedal(ctx, cx, cy, r, badge) {
  const pal = badge.unlocked ? palette.PALETTE[badge.img] : GRAY;
  const ringStops = palette.RING;

  ctx.save();
  if (!badge.unlocked) ctx.globalAlpha = 0.55;

  // 绶带尾（压在圆后面）
  ctx.fillStyle = pal.tail;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.64, cy + r * 0.58);
  ctx.lineTo(cx - r * 1.04, cy + r * 0.67);
  ctx.lineTo(cx - r * 0.9, cy + r * 0.79);
  ctx.lineTo(cx - r * 1.04, cy + r * 0.91);
  ctx.lineTo(cx - r * 0.62, cy + r * 0.97);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.64, cy + r * 0.58);
  ctx.lineTo(cx + r * 1.04, cy + r * 0.67);
  ctx.lineTo(cx + r * 0.9, cy + r * 0.79);
  ctx.lineTo(cx + r * 1.04, cy + r * 0.91);
  ctx.lineTo(cx + r * 0.62, cy + r * 0.97);
  ctx.closePath();
  ctx.fill();

  // 金属外环
  const rg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  ringStops.forEach(function (s) {
    rg.addColorStop(s.off, badge.unlocked ? s.c : '#E4E4DA');
  });
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.lineWidth = r * 0.028;
  ctx.strokeStyle = badge.unlocked ? (palette.RING_STROKE || '#D9DDEE') : '#B7B7AD';
  ctx.stroke();

  // 内盘
  const dg = ctx.createRadialGradient(cx, cy - r * 0.28, r * 0.05, cx, cy, r * 1.02);
  dg.addColorStop(0, pal.c1);
  dg.addColorStop(1, pal.c2);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.83, 0, Math.PI * 2);
  ctx.fillStyle = dg;
  ctx.fill();
  ctx.lineWidth = r * 0.03;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.stroke();

  // 盘内细白环（和 SVG 版一个调子）
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
  ctx.lineWidth = r * 0.018;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.stroke();

  // 中央数字
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  font(ctx, r * 0.86, 800);
  ctx.lineWidth = r * 0.07;
  ctx.strokeStyle = pal.numStroke || pal.deep;
  ctx.lineJoin = 'round';
  ctx.strokeText(String(badge.need), cx, cy - r * 0.06);
  ctx.fillStyle = pal.num || '#FFFFFF';
  ctx.fillText(String(badge.need), cx, cy - r * 0.06);

  // 项目小字
  font(ctx, r * 0.24, 600);
  ctx.fillStyle = pal.deep;
  ctx.fillText(badge.groupShort + '完赛', cx, cy + r * 0.5);

  // 缎带绶
  const bw = r * 1.34;
  const bh = r * 0.34;
  const by = cy + r * 0.72;
  const bg = ctx.createLinearGradient(cx, by, cx, by + bh);
  bg.addColorStop(0, pal.b1);
  bg.addColorStop(1, pal.b2);
  ctx.beginPath();
  ctx.moveTo(cx - bw / 2, by);
  ctx.lineTo(cx + bw / 2, by);
  ctx.lineTo(cx + bw / 2 - r * 0.05, by + bh);
  ctx.lineTo(cx - bw / 2 + r * 0.05, by + bh);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = r * 0.02;
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.stroke();

  font(ctx, r * 0.3, 800);
  ctx.fillStyle = pal.ribbonText || '#FFF6DE';
  ctx.fillText(badge.name, cx, by + bh * 0.55);

  ctx.restore();
}

/**
 * 画整张海报
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} model {
 *   unlocked, total, groups: [{ label, en, count, badges: [{ need, name, groupShort, img, unlocked }] }]
 * }
 */
function draw(ctx, model) {
  // 纸底
  ctx.fillStyle = '#F6F6FA';
  ctx.fillRect(0, 0, W, H);

  // 页眉
  font(ctx, 22, 600);
  ctx.fillStyle = FAINT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('MARATHON LOG · ACHIEVEMENTS', 64, 92);

  font(ctx, 58, 800);
  ctx.fillStyle = INK;
  ctx.fillText('成就徽章', 64, 178);

  const g0 = model.groups[0] || { count: 0 };
  const g1 = model.groups[1] || { count: 0 };
  font(ctx, 21, 400);
  ctx.fillStyle = MUTED;
  ctx.fillText('已点亮 ' + model.unlocked + ' / ' + model.total +
    ' · 全马 ' + g0.count + ' 场 · 半马 ' + g1.count + ' 场', 64, 224);

  // 橙线
  ctx.fillStyle = '#7C6CF0';
  roundRect(ctx, 64, 252, 92, 6, 3);
  ctx.fill();

  // 两组各 5 枚
  const rows = [
    { top: 330, cy: 424 },
    { top: 600, cy: 694 }
  ];

  model.groups.forEach(function (g, gi) {
    const row = rows[gi];
    if (!row) return;

    font(ctx, 25, 800);
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.fillText(g.label, 64, row.top);

    font(ctx, 13, 600);
    ctx.fillStyle = '#C6C6D4';
    ctx.textAlign = 'right';
    ctx.fillText(g.en, 686, row.top - 2);

    const cell = (686 - 64) / 5;
    g.badges.forEach(function (b, i) {
      const cx = 64 + cell * (i + 0.5);
      const r = 46;
      drawMedal(ctx, cx, row.cy, r, b);

      font(ctx, 17, 400);
      ctx.textAlign = 'center';
      ctx.fillStyle = FAINT;
      ctx.fillText(b.need + ' 场', cx, row.cy + r * 1.5);
    });
  });

  // 页脚
  ctx.strokeStyle = '#E8E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 878);
  ctx.lineTo(686, 878);
  ctx.stroke();

  font(ctx, 22, 700);
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.fillText('超能跑', 64, 918);

  font(ctx, 19, 400);
  ctx.fillStyle = MUTED;
  ctx.fillText('微信搜索 · 记录每一场', 178, 918);

  ctx.textAlign = 'right';
  ctx.fillStyle = FAINT;
  ctx.fillText(model.dateText || '', 686, 918);
}

/**
 * 在小程序里渲染并导出临时图片
 * @param {Object} page 页面实例（用来做 SelectorQuery）
 * @param {String} canvasId 画布节点 id
 * @param {Object} model 同上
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
          x: 0,
          y: 0,
          width: W * SCALE,
          height: H * SCALE,
          destWidth: W * SCALE,
          destHeight: H * SCALE,
          fileType: 'png',
          success: function (r) { resolve(r.tempFilePath); },
          fail: function (e) { reject(e); }
        });
      });
  });
}

module.exports = { W, H, SCALE, draw, make, drawMedal };
