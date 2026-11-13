/**
 * 转发封面图（5:4）
 * ------------------------------------------------------------------
 * 为什么要有它：不传 imageUrl 时，微信会按 5:4 截页面首屏——经常截到
 * 半张卡或一段空白。别人收到卡片的第一印象就是这个，比文案重要得多。
 *
 * 为什么不能现画：onShareAppMessage 必须同步返回 imageUrl，
 * 而 canvas 出图是异步的。所以封面要提前生成、缓存到本机，分享时直接取路径。
 *
 * 怎么做：
 *   · 用离屏 canvas（wx.createOffscreenCanvas）画，不占页面节点，
 *     12 个页面一个都不用改结构
 *   · 设计尺寸 750×600（正好 5:4），按 2 倍导出 1500×1200
 *   · 存到 USER_DATA_PATH，重启还在；内容签名变了才重画
 *   · 任何一步失败都返回空串 —— 调用方不传 imageUrl 即可，
 *     退化成微信自动截屏，不比现在差
 *
 * 兼容性：离屏 canvas 的 2d 能力与 canvasToTempFilePath 对 Canvas 实例的
 * 支持有基础库版本要求（约 2.16.1 起，以官方文档为准）。旧版本上会静默
 * 走降级路径，不影响分享本身。
 * ------------------------------------------------------------------
 */

const W = 750;
const H = 600;          // 5:4，微信分享卡片就是这个比例
const SCALE = 2;

const CACHE_KEY = 'marathon_share_cover_v1';   // { sig, path }
const FILE_NAME = 'share_cover_v1.jpg';

const VIO_DEEP = '#2E2870';
const VIO_DARK = '#191540';
const LIME = '#D9F26B';
const WHITE = '#FFFFFF';

// 内存里也留一份，onShareAppMessage 同步取，不用碰存储
let memPath = '';
let busy = false;

function font(ctx, size, weight) {
  ctx.font = (weight || 400) + ' ' + size + 'px "PingFang SC","Microsoft YaHei",sans-serif';
}

/** 圆角矩形路径（不 fill，调用方自己 fill/stroke） */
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

/**
 * 画封面
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} m { count, fullPb, halfPb }
 */
function draw(ctx, m) {
  const model = m || {};
  const count = Number(model.count || 0);

  // ---------- 底：深紫斜向渐变 ----------
  const bg = ctx.createLinearGradient(0, 0, W * 0.75, H);
  bg.addColorStop(0, VIO_DEEP);
  bg.addColorStop(1, VIO_DARK);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // ---------- 装饰：右上两个同心环 + 一点柔光 ----------
  ctx.save();
  ctx.strokeStyle = 'rgba(217,242,107,0.20)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W - 92, 96, 176, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(217,242,107,0.10)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(W - 92, 96, 122, 0, Math.PI * 2);
  ctx.stroke();

  const glow = ctx.createRadialGradient(W - 60, H - 40, 10, W - 60, H - 40, 260);
  glow.addColorStop(0, 'rgba(124,108,240,0.55)');
  glow.addColorStop(1, 'rgba(124,108,240,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  const PAD = 64;

  // ---------- 页眉 ----------
  font(ctx, 21, 600);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('MARATHON LOG', PAD, 132);

  // ---------- 主标题 ----------
  font(ctx, 76, 800);
  ctx.fillStyle = WHITE;
  ctx.fillText('破风册', PAD, 236);

  // ---------- 副标题（有数据就晒数据） ----------
  let sub = '记录每一场马拉松';
  if (count > 0) {
    sub = '已跑 ' + count + ' 场';
    if (model.fullPb) sub += ' · 全马 PB ' + model.fullPb;
    else if (model.halfPb) sub += ' · 半马 PB ' + model.halfPb;
  }

  font(ctx, 28, 600);
  ctx.fillStyle = count > 0 ? LIME : 'rgba(255,255,255,0.72)';
  ctx.fillText(sub, PAD, 300);

  // ---------- 柠檬绿短线 ----------
  ctx.fillStyle = LIME;
  roundRect(ctx, PAD, 348, 96, 6, 3);
  ctx.fill();

  // ---------- 底部 ----------
  font(ctx, 22, 500);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('微信搜索 · 记录每一场', PAD, H - 62);

  // 右下角一个很淡的场次数字，只有真有数据时出现
  if (count > 0) {
    ctx.textAlign = 'right';
    font(ctx, 96, 800);
    ctx.fillStyle = 'rgba(217,242,107,0.13)';
    ctx.fillText(String(count), W - PAD, H - 42);
  }
}

/** 内容签名：只有这些变了才需要重画 */
function makeSig(m) {
  const model = m || {};
  return [Number(model.count || 0), model.fullPb || '', model.halfPb || ''].join('|');
}

/** 目标文件路径（用户目录，重启还在） */
function destPath() {
  try {
    return wx.env.USER_DATA_PATH + '/' + FILE_NAME;
  } catch (e) { return ''; }
}

/** 文件在不在 */
function fileExists(path, cb) {
  if (!path) { cb(false); return; }
  try {
    wx.getFileSystemManager().access({
      path: path,
      success: function () { cb(true); },
      fail: function () { cb(false); }
    });
  } catch (e) { cb(false); }
}

function readCache() {
  try {
    const v = wx.getStorageSync(CACHE_KEY);
    return (v && typeof v === 'object') ? v : null;
  } catch (e) { return null; }
}

function writeCache(sig, path) {
  try { wx.setStorageSync(CACHE_KEY, { sig: sig, path: path }); } catch (e) { /* 忽略 */ }
}

/**
 * 生成封面（离屏 canvas → 临时文件 → 拷进用户目录）
 * @returns {Promise<string>} 成功返回本机路径，失败返回空串
 */
function render(model) {
  return new Promise(function (resolve) {
    if (typeof wx.createOffscreenCanvas !== 'function') { resolve(''); return; }

    let canvas;
    try {
      canvas = wx.createOffscreenCanvas({ type: '2d', width: W * SCALE, height: H * SCALE });
    } catch (e) { resolve(''); return; }

    if (!canvas || typeof canvas.getContext !== 'function') { resolve(''); return; }

    // 先定尺寸再取上下文：设 canvas.width 会重置 2d 上下文的状态，
    // 顺序反了会把后面 scale 的效果冲掉
    let ctx;
    try {
      canvas.width = W * SCALE;
      canvas.height = H * SCALE;
      ctx = canvas.getContext('2d');
    } catch (e) { resolve(''); return; }
    if (!ctx) { resolve(''); return; }

    try {
      ctx.scale(SCALE, SCALE);
      draw(ctx, model);
    } catch (e) { resolve(''); return; }

    wx.canvasToTempFilePath({
      canvas: canvas,
      x: 0,
      y: 0,
      width: W * SCALE,
      height: H * SCALE,
      destWidth: W * SCALE,
      destHeight: H * SCALE,
      fileType: 'jpg',
      quality: 0.92,
      success: function (r) {
        const tmp = r && r.tempFilePath;
        if (!tmp) { resolve(''); return; }
        const dest = destPath();
        if (!dest) { resolve(tmp); return; }
        try {
          wx.getFileSystemManager().copyFile({
            srcPath: tmp,
            destPath: dest,
            success: function () { resolve(dest); },
            fail: function () { resolve(tmp); }
          });
        } catch (e) { resolve(tmp); }
      },
      fail: function () { resolve(''); }
    });
  });
}

/**
 * 后台刷新：签名没变就不重画
 * 启动后、数据变更后各调一次即可，不要放在 onShareAppMessage 里
 * @returns {Promise<string>}
 */
function refresh(model) {
  const sig = makeSig(model);

  // 已经有一张对得上的，直接复用
  const cached = readCache();
  if (cached && cached.sig === sig && cached.path) {
    return new Promise(function (resolve) {
      fileExists(cached.path, function (ok) {
        if (ok) { memPath = cached.path; resolve(memPath); }
        else {
          // 文件被系统清了，重画
          render(model).then(function (p) {
            if (p) { memPath = p; writeCache(sig, p); }
            resolve(p);
          });
        }
      });
    });
  }

  // 上一次还没画完就别叠加（启动时容易连点两次）
  if (busy) {
    return new Promise(function (resolve) { resolve(memPath); });
  }
  busy = true;

  return render(model).then(function (p) {
    busy = false;
    if (p) {
      memPath = p;
      writeCache(sig, p);
    }
    return p;
  }).catch(function () {
    busy = false;
    return '';
  });
}

/**
 * 同步取当前封面路径 —— 给 onShareAppMessage 用
 * 没生成好就返回空串，调用方据此决定传不传 imageUrl
 */
function url() {
  if (memPath && stillThere(memPath)) return memPath;
  // 冷启动时页面可能先于 app 的 refresh 就触发了分享，这里补一次读缓存
  const cached = readCache();
  if (cached && cached.path && stillThere(cached.path)) {
    memPath = cached.path;
    return memPath;
  }
  return '';
}

/** 同步确认文件还在（分享是一瞬间的事，异步检查来不及） */
function stillThere(p) {
  try {
    wx.getFileSystemManager().accessSync(p);
    return true;
  } catch (e) {
    return false;
  }
}

/** 分享时统一拼参数：有封面就带上，没有就不传（微信自动截屏） */
function withCover(info) {
  const base = info || {};
  const p = url();
  if (p) base.imageUrl = p;
  return base;
}

module.exports = { W, H, SCALE, draw, refresh, url, withCover, makeSig };
