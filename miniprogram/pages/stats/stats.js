const store = require('../../utils/store');
const { analyze } = require('../../utils/pb');
const fmt = require('../../utils/format');
const shareCover = require('../../utils/share-cover');

const TREND_TABS = [
  { key: 'full', label: '全马' },
  { key: 'half', label: '半马' }
];

Page({
  data: {
    ready: false,
    totals: null,
    pbs: {},
    yearBars: [],
    trendTabs: TREND_TABS,
    trendTab: 'full',
    trendCounts: { full: 0, half: 0 },
    trendReady: false,
    trendFoot: '',
    trendEmptyText: '',
    pbTimeline: [],
    cityStats: [],
    typeStats: [],
    trailPbs: [],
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

    const trends = a.trends || { full: a.fullTrend || [], half: [] };
    this._trends = trends;

    // 首次进入：优先展示已经有曲线的项目；之后保持用户的选择
    let tab = this.data.trendTab;
    if (!this._tabPicked) {
      if ((trends.full || []).length < 2 && (trends.half || []).length >= 2) tab = 'half';
    }

    this.setData({
      ready: true,
      totals: a.totals,
      pbs: a.pbs,
      yearBars: yearBars,
      trendTab: tab,
      trendCounts: {
        full: (trends.full || []).length,
        half: (trends.half || []).length
      },
      pbTimeline: a.pbTimeline,
      cityStats: cityStats,
      typeStats: a.typeStats,
      trailPbs: a.trailPbs || [],
      summary: {
        fullCount: a.pbs.full ? a.pbs.full.record._courseCount : 0,
        fastest: a.pbs.full ? a.pbs.full.timeText : '--',
        bestYear: yearBars.length ? yearBars[yearBars.length - 1].year : '--'
      }
    });

    this.renderTrend(tab);
  },

  /** 切换全马 / 半马曲线 */
  onTrendTab(e) {
    const key = e.currentTarget.dataset.key;
    if (!key || key === this.data.trendTab) return;
    this._tabPicked = true;
    this.setData({ trendTab: key });
    this.renderTrend(key);
  },

  /** 根据当前选中的项目，决定画图还是显示空状态 */
  renderTrend(tab) {
    const list = (this._trends && this._trends[tab]) || [];
    const label = tab === 'half' ? '半马' : '全马';
    const ready = list.length >= 2;

    let foot = '';
    let emptyText = '';
    if (list.length === 0) {
      emptyText = '还没有' + label + '成绩，记满 2 场就能画出曲线';
    } else if (list.length === 1) {
      foot = '目前只有 1 场' + label + '：' + list[0].timeText + '（' + list[0].raceName + '）';
      emptyText = '再来一场' + label + '，这里就能连成曲线';
    } else {
      const best = Math.min.apply(null, list.map(function (p) { return p.time; }));
      const first = list[0].time;
      if (first <= best) {
        foot = '首场 ' + list[0].timeText + ' 就是目前最好成绩';
      } else {
        foot = '首场 ' + list[0].timeText + ' → 现在 ' + fmt.hms(best) +
          '，快了 ' + fmt.hms(first - best);
      }
    }

    this.setData({
      trendReady: ready,
      trendFoot: foot,
      trendEmptyText: emptyText
    });

    const that = this;
    // 等 canvas 节点渲染完再画（wx:if 首次插入需要一帧）
    setTimeout(function () {
      that.drawTrend(list);
    }, 60);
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

    // 数据不足两场时只清空，页面会盖一层空状态提示
    if (!points || points.length < 2) return;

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
    ctx.strokeStyle = '#F0F0F6';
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
    ctx.strokeStyle = '#D6D6CC';
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 渐变填充
    const grad = ctx.createLinearGradient(0, padT, 0, padT + ch);
    grad.addColorStop(0, 'rgba(124,108,240,0.10)');
    grad.addColorStop(1, 'rgba(124,108,240,0)');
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
    ctx.strokeStyle = '#7C6CF0';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // ---- 数据点 ----
    points.forEach(function (p, i) {
      const x = xOf(i);
      const y = yOf(p.time);
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#D6D6CC';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });

    // ---- 最后一场高亮 ----
    const lastX = xOf(n - 1);
    const lastY = yOf(points[n - 1].time);
    ctx.beginPath();
    ctx.arc(lastX, lastY, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#7C6CF0';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    // ---- 文字 ----
    ctx.font = '10px -apple-system, sans-serif';
    ctx.fillStyle = '#A5A5B4';
    ctx.textAlign = 'left';
    ctx.fillText('最快 ' + fmt.hms(minT), padL, 14);

    ctx.textAlign = 'right';
    ctx.fillText('最慢 ' + fmt.hms(maxT), w - padR, 14);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#B5B5C4';
    ctx.fillText(String(points[0].year), padL, h - 8);

    ctx.textAlign = 'right';
    ctx.fillText(String(points[n - 1].year), w - padR, h - 8);
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/record-detail/record-detail?id=' + e.currentTarget.dataset.id });
  },

  /** 年度柱 -> 该年总结 */
  goYear(e) {
    const y = Number(e.currentTarget.dataset.year);
    if (!y) return;
    wx.navigateTo({ url: '/pages/year/year?year=' + y });
  },

  /* ================= 分享 ================= */

  onShareAppMessage() {
    const a = analyze(store.all());
    const pb = a.pbs.full || a.pbs.half;
    return shareCover.withCover({
      title: pb ? "我的" + pb.typeLabel + " PB " + pb.timeText + "，数据都在这本路书里" : "我的马拉松数据账本",
      path: "/pages/index/index"
    });
  },

  onShareTimeline() {
    const a = analyze(store.all());
    const pb = a.pbs.full || a.pbs.half;
    return { title: pb ? "破风册 · " + pb.typeLabel + " PB " + pb.timeText : "破风册 · 数据账本" };
  }
});
