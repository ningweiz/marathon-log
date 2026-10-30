const store = require('../../utils/store');
const { analyze } = require('../../utils/pb');
const fmt = require('../../utils/format');

Page({
  data: {
    ready: false,
    totals: null,
    pbs: {},
    yearBars: [],
    fullTrend: [],
    pbTimeline: [],
    cityStats: [],
    typeStats: [],
    hasFull: false,
    summary: null
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
    this.refresh();
  },

  onPullDownRefresh() {
    this.refresh();
    wx.stopPullDownRefresh();
  },

  refresh() {
    const a = analyze(store.all());

    const yearBars = a.yearStats.map(function (y) {
      return {
        year: y.year,
        short: String(y.year).slice(2),
        count: y.count,
        distance: y.distance,
        barPct: y.barPct,
        bestTimeText: y.bestTimeText,
        bestTypeLabel: y.bestTypeLabel
      };
    });

    const cityStats = a.cityStats.slice(0, 10);

    this.setData({
      ready: true,
      totals: a.totals,
      pbs: a.pbs,
      yearBars: yearBars,
      fullTrend: a.fullTrend,
      pbTimeline: a.pbTimeline,
      cityStats: cityStats,
      typeStats: a.typeStats,
      hasFull: a.fullTrend.length >= 2,
      summary: {
        fullCount: a.pbs.full ? a.pbs.full.record._courseCount : 0,
        fastest: a.pbs.full ? a.pbs.full.timeText : '--',
        bestYear: yearBars.length ? yearBars[yearBars.length - 1].year : '--'
      }
    });

    if (a.fullTrend.length >= 2) {
      const that = this;
      // 等 canvas 节点渲染完再画（wx:if 首次插入需要一帧）
      setTimeout(function () {
        that.drawTrend(a.fullTrend);
      }, 80);
    }
  },

  // ==================== 成绩曲线 ====================
  drawTrend(points) {
    const that = this;
    wx.createSelectorQuery().in(this)
      .select('#trend')
      .fields({ node: true, size: true })
      .exec(function (res) {
        if (!res || !res[0] || !res[0].node) return;
        try {
          that.paint(res[0].node, res[0].width, res[0].height, points);
        } catch (e) {
          console.error('绘制失败', e);
        }
      });
  },

  paint(canvas, w, h, points) {
    const ctx = canvas.getContext('2d');
    let dpr = 2;
    try {
      const win = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      dpr = win.pixelRatio || 2;
    } catch (e) { dpr = 2; }

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const padL = 8;
    const padR = 8;
    const padT = 26;
    const padB = 26;
    const cw = w - padL - padR;
    const ch = h - padT - padB;

    const times = points.map(function (p) { return p.time; });
    let minT = Math.min.apply(null, times);
    let maxT = Math.max.apply(null, times);
    if (maxT - minT < 120) { maxT = minT + 120; }
    const span = maxT - minT;
    // 上下各留 12% 余量
    const yMin = minT - span * 0.15;
    const yMax = maxT + span * 0.15;

    const n = points.length;
    const xOf = function (i) {
      return padL + (n === 1 ? cw / 2 : (cw * i) / (n - 1));
    };
    const yOf = function (t) {
      return padT + ch * ((t - yMin) / (yMax - yMin));
    };

    // ---- 网格线 ----
    ctx.strokeStyle = '#F3EDF9';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const y = padT + (ch * i) / 3;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
    }

    // ---- 每场成绩（浅色折线 + 点）----
    ctx.beginPath();
    points.forEach(function (p, i) {
      const x = xOf(i);
      const y = yOf(p.time);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#BFAAE8';
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 渐变填充
    const grad = ctx.createLinearGradient(0, padT, 0, padT + ch);
    grad.addColorStop(0, 'rgba(255,46,99,0.20)');
    grad.addColorStop(0.55, 'rgba(255,122,0,0.07)');
    grad.addColorStop(1, 'rgba(255,122,0,0)');
    ctx.beginPath();
    points.forEach(function (p, i) {
      const x = xOf(i);
      const y = yOf(p.time);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.lineTo(xOf(n - 1), padT + ch);
    ctx.lineTo(xOf(0), padT + ch);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // ---- PB 阶梯线 ----
    ctx.beginPath();
    let best = points[0].time;
    ctx.moveTo(xOf(0), yOf(best));
    for (let i = 1; i < n; i++) {
      if (points[i].time < best) {
        ctx.lineTo(xOf(i), yOf(best));
        ctx.lineTo(xOf(i), yOf(points[i].time));
        best = points[i].time;
      } else {
        ctx.lineTo(xOf(i), yOf(best));
      }
    }
    ctx.lineTo(xOf(n - 1), yOf(best));
    const pbGrad = ctx.createLinearGradient(padL, 0, w - padR, 0);
    pbGrad.addColorStop(0, '#7B2EFF');
    pbGrad.addColorStop(0.5, '#FF2E63');
    pbGrad.addColorStop(1, '#FF7A00');
    ctx.strokeStyle = pbGrad;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(255,46,99,0.5)';
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    // ---- 数据点 ----
    points.forEach(function (p, i) {
      const x = xOf(i);
      const y = yOf(p.time);
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#C9C5D8';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });

    // ---- 最后一场高亮 ----
    const lastX = xOf(n - 1);
    const lastY = yOf(points[n - 1].time);
    ctx.beginPath();
    ctx.arc(lastX, lastY, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FF2E63';
    ctx.shadowColor = 'rgba(255,46,99,0.85)';
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    // ---- 文字 ----
    ctx.font = '10px -apple-system, sans-serif';
    ctx.fillStyle = '#A9A5C0';
    ctx.textAlign = 'left';
    ctx.fillText('最快 ' + fmt.hms(minT), padL, 14);

    ctx.textAlign = 'right';
    ctx.fillText('最慢 ' + fmt.hms(maxT), w - padR, 14);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#B9B5CB';
    ctx.fillText(String(points[0].year), padL, h - 8);

    ctx.textAlign = 'right';
    ctx.fillText(String(points[n - 1].year), w - padR, h - 8);
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/record-detail/record-detail?id=' + e.currentTarget.dataset.id });
  }
});
