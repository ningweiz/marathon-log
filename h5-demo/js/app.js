/**
 * 破风册 H5 参赛版 —— 主逻辑
 * ------------------------------------------------------------------
 * 数据层（PB 识别 / 徽章 / 赛事库 / 示例数据）原样复用小程序同款模块，
 * 界面按 preview.html 版式实现。数据只存浏览器 localStorage。
 * ------------------------------------------------------------------
 */
(function () {
  'use strict';

  const require = window.__h5core.require;
  const fmt = require('./format');
  const races = require('../data/races');
  const pbEngine = require('./pb');
  const badgesEngine = require('./badges');
  const palette = require('./medal-palette');
  const SEED = require('./seed');

  const { TYPE_MAP, RACES, REGIONS, RACE_MAP, resolveRoute, gradeLabel } = races;

  const STORE_KEY = 'cnr_h5_records_v1';
  const YEAR = new Date().getFullYear();
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };

  /* ==================== 数据存取 ==================== */

  function all() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch (e) { return []; }
  }
  function write(list) {
    localStorage.setItem(STORE_KEY, JSON.stringify(list));
  }
  function initStore() {
    if (localStorage.getItem(STORE_KEY)) return;
    const now = Date.now();
    write(SEED.map(function (r, i) {
      return Object.assign({}, r, { id: 'seed_' + i, createdAt: now + i, isSeed: true });
    }));
  }
  function saveRecord(rec) {
    const list = all();
    list.unshift(rec);
    write(list);
  }
  function clearSeed() {
    write(all().filter(function (r) { return !r.isSeed; }));
  }
  function hasSeed() { return all().some(function (r) { return r.isSeed; }); }

  /* ==================== 小组件 ==================== */

  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2200);
  }

  function showSaved(line, sub) {
    $('sb-line').textContent = line;
    $('sb-sub').textContent = sub || '';
    $('saved-bar').hidden = false;
  }

  /** 解析 "2:58:44" / "58:44" -> 秒 */
  function parseTime(text) {
    const m = String(text || '').trim().match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
    if (!m) return 0;
    const a = parseInt(m[1], 10), b = parseInt(m[2], 10), c = m[3] ? parseInt(m[3], 10) : null;
    if (b > 59 || (c !== null && c > 59)) return 0;
    return c === null ? a * 60 + b : a * 3600 + b * 60 + c;
  }

  /* ==================== 徽章 SVG（金杯风，配色来自 medal-palette） ==================== */

  let medalSeq = 0;

  /** 四角星芒（金色） */
  function starSVG(x, y, s, fill) {
    return '<path d="M' + x + ' ' + (y - s) + ' L' + (x + s * 0.35) + ' ' + (y - s * 0.35)
      + ' L' + (x + s) + ' ' + y + ' L' + (x + s * 0.35) + ' ' + (y + s * 0.35)
      + ' L' + x + ' ' + (y + s) + ' L' + (x - s * 0.35) + ' ' + (y + s * 0.35)
      + ' L' + (x - s) + ' ' + y + ' L' + (x - s * 0.35) + ' ' + (y - s * 0.35) + ' Z" fill="' + fill + '"/>';
  }

  /** 金色奖杯（碗 + 柱 + 底座 + 双耳），f = 相对内盘缩放 */
  function trophySVG(cx, ty, f, fill, stroke) {
    const w = 15 * f;
    const sw = (1.4 * f).toFixed(2);
    const bowl = 'M' + (cx - w) + ' ' + ty + ' C' + (cx - w) + ' ' + (ty + 18 * f) + ' ' + (cx + w) + ' ' + (ty + 18 * f) + ' ' + (cx + w) + ' ' + ty + ' Z';
    const earL = 'M' + (cx - w) + ' ' + (ty + 2 * f) + ' Q' + (cx - w - 9 * f) + ' ' + (ty + 6 * f) + ' ' + (cx - w + 4 * f) + ' ' + (ty + 15 * f);
    const earR = 'M' + (cx + w) + ' ' + (ty + 2 * f) + ' Q' + (cx + w + 9 * f) + ' ' + (ty + 6 * f) + ' ' + (cx + w - 4 * f) + ' ' + (ty + 15 * f);
    return '<g fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linejoin="round">'
      + '<path d="' + bowl + '"/>'
      + '<rect x="' + (cx - 3 * f) + '" y="' + (ty + 17 * f) + '" width="' + (6 * f) + '" height="' + (9 * f) + '"/>'
      + '<rect x="' + (cx - 11 * f) + '" y="' + (ty + 26 * f) + '" width="' + (22 * f) + '" height="' + (5 * f) + '"/>'
      + '</g>'
      + '<path d="' + earL + '" fill="none" stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linecap="round"/>'
      + '<path d="' + earR + '" fill="none" stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linecap="round"/>';
  }

  function medalSVG(badge) {
    const p = palette.PALETTE[badge.img] || palette.PALETTE['full-5'];
    const uid = 'm' + (++medalSeq);
    const ring = palette.RING;
    const gold = palette.GOLD;
    const goldD = palette.GOLD_D;
    const idx = { 5: 0, 10: 1, 30: 2, 50: 3, 100: 4 }[badge.need] || 0;
    const cx = 50, cy = 76, r = 44, rd = 35;
    // 顶部星芒（等级越高越多）
    let stars = '';
    if (idx > 0) {
      const gap = 9, sx = cx - (idx - 1) * gap / 2;
      for (let i = 0; i < idx; i++) stars += starSVG(sx + i * gap, 13, 4, gold);
    }
    // 放射光纹（16 扇形，ray1/ray2 交替）
    let rays = '';
    const N = 16;
    for (let i = 0; i < N; i++) {
      const a0 = i * 2 * Math.PI / N, a1 = (i + 1) * 2 * Math.PI / N;
      const x0 = (cx + rd * Math.cos(a0)).toFixed(2), y0 = (cy + rd * Math.sin(a0)).toFixed(2);
      const x1 = (cx + rd * Math.cos(a1)).toFixed(2), y1 = (cy + rd * Math.sin(a1)).toFixed(2);
      rays += '<path d="M' + cx + ' ' + cy + ' L' + x0 + ' ' + y0
        + ' A' + rd + ' ' + rd + ' 0 0 1 ' + x1 + ' ' + y1 + ' Z" fill="'
        + (i % 2 ? p.ray2 : p.ray1) + '"/>';
    }
    const trophyTy = cy - rd * 0.42;
    return '<svg class="medal" viewBox="0 0 100 124" xmlns="http://www.w3.org/2000/svg">'
      + '<defs>'
      + '<radialGradient id="' + uid + '-ring" cx=".5" cy=".38" r=".75">'
      + ring.map(function (s) { return '<stop offset="' + s.off + '" stop-color="' + s.c + '"/>'; }).join('')
      + '</radialGradient>'
      + '<radialGradient id="' + uid + '-disc" cx=".38" cy=".3" r=".8">'
      + '<stop offset="0" stop-color="' + p.c1 + '"/><stop offset="1" stop-color="' + p.c2 + '"/>'
      + '</radialGradient>'
      + '<clipPath id="' + uid + '-clip"><circle cx="' + cx + '" cy="' + cy + '" r="' + (rd - 1) + '"/></clipPath>'
      + '</defs>'
      // 缎带
      + '<path d="M35 8 L48 34 L26 44 L16 20 Z" fill="' + p.b1 + '"/>'
      + '<path d="M65 8 L52 34 L74 44 L84 20 Z" fill="' + p.b2 + '"/>'
      + '<path d="M48 34 L52 34 L58 52 L42 52 Z" fill="' + p.tail + '"/>'
      // 外环（金色金属）
      + '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#' + uid + '-ring)" stroke="' + palette.RING_STROKE + '" stroke-width="1.4"/>'
      // 内盘
      + '<circle cx="' + cx + '" cy="' + cy + '" r="' + rd + '" fill="url(#' + uid + '-disc)"/>'
      // 放射光纹（裁剪）
      + '<g clip-path="url(#' + uid + '-clip)">' + rays + '</g>'
      // 细白环
      + '<circle cx="' + cx + '" cy="' + cy + '" r="' + (rd - 4) + '" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1"/>'
      // 金杯
      + trophySVG(cx, trophyTy, rd / 84, gold, goldD)
      // 星芒
      + stars
      // 中央数字
      + '<text x="' + cx + '" y="' + (cy + rd * 0.62).toFixed(1) + '" text-anchor="middle" font-size="20" font-weight="800" fill="' + p.num
      + '" stroke="' + p.numStroke + '" stroke-width=".8" font-family="inherit">' + badge.need + '</text>'
      + '</svg>';
  }

  /* ==================== 主页 ==================== */

  function renderHome(vm) {
    const thisYear = vm.yearStats.filter(function (y) { return y.year === YEAR; })[0];
    const counts = { 0: 0 };
    let km = 0, cities = 0;
    $('home-year-hero').textContent = YEAR;
    const hn = $('home-hero-nums');
    hn.innerHTML = '<div><div class="n">' + (thisYear ? thisYear.count : 0) + '</div><div class="l">今年完赛</div></div>'
      + '<div><div class="n">' + (thisYear ? thisYear.bestTimeText : '--') + '</div><div class="l">今年最快</div></div>';

    $('home-stats').innerHTML =
      '<div class="col"><div class="num">' + vm.totals.count + '<span class="unit">场</span></div><div class="lab">完赛</div></div>'
      + '<div class="col"><div class="num">' + vm.totals.totalDistance + '<span class="unit">km</span></div><div class="lab">累计里程</div></div>'
      + '<div class="col"><div class="num">' + vm.totals.cities + '<span class="unit">城</span></div><div class="lab">跑过的城市</div></div>'
      + '<div class="col"><div class="num">' + (vm.totals.span || '--') + '<span class="unit">年</span></div><div class="lab">坚持</div></div>';

    // 我的下一场（日期在今天之后的最近一场）
    const today = fmt.pad(new Date().getMonth() + 1) + '-' + fmt.pad(new Date().getDate());
    const todayStr = YEAR + '-' + today;
    const next = all().filter(function (r) { return false; }); // 记录都是已完赛的
    const nextRace = pickNextRace();
    const nc = $('home-next');
    if (nextRace) {
      const days = Math.round((new Date(nextRace.date.replace(/-/g, '/')) - new Date(todayStr.replace(/-/g, '/'))) / 86400000);
      nc.hidden = false;
      nc.innerHTML = '<div class="nc-lab">我 的 下 一 场</div>'
        + '<div class="nc-name">' + esc(nextRace.name) + '</div>'
        + '<div class="nc-meta">' + esc(nextRace.city) + ' · ' + nextRace.types.map(function (t) { return TYPE_MAP[t].short; }).join('/') + ' · ' + (nextRace.start || '') + ' 起跑</div>'
        + '<div class="nc-count">' + (days > 0 ? '还有 ' + days + ' 天' : (days === 0 ? '今天开跑！' : '已过去')) + '</div>';
    } else {
      nc.hidden = true;
    }

    // 最近三场
    const recent = vm.list.slice(0, 3);
    $('home-recent').innerHTML = '<div class="field-label">最近完赛</div>'
      + (recent.length ? recent.map(function (r) {
        return '<div class="ri-top"><span class="ri-name">' + esc(r.raceName) + '</span>'
          + (r._pbLabel === 'PB' ? '<span class="pb-chip cur">PB</span>' : '')
          + '<span class="ri-date">' + r._dateInfo.md + '</span></div>'
          + '<div class="ri-mid"><span class="ri-time" style="font-size:19px">' + r._timeText + '</span>'
          + '<span class="ri-pace">配速 ' + r._paceText + '</span></div>';
      }).join('<div style="height:10px"></div>') : '<div class="race-empty">还没有记录，点下面「＋」记一场</div>');

    $('home-seed-banner').hidden = !hasSeed();
  }

  /** 在赛事库里挑一个日期最近的未来赛事当「下一场」（示例固定用今年杭州） */
  function pickNextRace() {
    const now = new Date();
    const cands = RACES.filter(function (r) { return r.month && r.types[0] !== 'trail'; })
      .map(function (r) {
        let y = now.getFullYear();
        if (r.month < now.getMonth() + 1) y++;
        const d = y + '-' + fmt.pad(r.month) + '-15';
        return { r: r, d: d, t: new Date(d.replace(/-/g, '/')).getTime() };
      })
      .filter(function (x) { return x.t >= now.getTime(); })
      .sort(function (a, b) { return a.t - b.t; });
    if (!cands.length) return null;
    const c = cands[0];
    return { name: c.r.name, city: c.r.city, types: c.r.types, start: c.r.start, date: c.d };
  }

  /* ==================== 记一场 ==================== */

  const editState = { raceId: null, type: 'full', feeling: 4 };

  function renderEditStatic() {
    // 项目 chips（示例库主打全马/半马/10K/越野）
    $('type-chips').innerHTML = ['full', 'half', '10k', 'trail'].map(function (k) {
      return '<button class="chip' + (k === editState.type ? ' on' : '') + '" data-type="' + k + '">' + TYPE_MAP[k].short + '</button>';
    }).join('');
    // 快捷时间
    $('time-quick').innerHTML = [['3:30:00', 12600], ['4:00:00', 14400], ['2:00:00', 7200], ['1:30:00', 5400]].map(function (x) {
      return '<button class="chip mini" style="background:rgba(255,255,255,.12);color:#fff" data-t="' + x[1] + '">' + x[0] + '</button>';
    }).join('');
    // 感受
    $('feeling-chips').innerHTML = [1, 2, 3, 4, 5].map(function (n) {
      return '<button class="chip mini' + (n === editState.feeling ? ' on' : '') + '" data-f="' + n + '">' + n + '</button>';
    }).join('');

    if (!$('f-date').value) {
      $('f-date').value = new Date().toISOString().slice(0, 10);
    }
  }

  function renderRaceChosen() {
    const box = $('race-chosen'), empty = $('race-empty');
    if (!editState.raceId) { box.hidden = true; empty.style.display = ''; return; }
    const r = RACE_MAP[editState.raceId];
    const year = Number(($('f-date').value || String(YEAR)).slice(0, 4));
    const rt = resolveRoute(r.id, year);
    box.hidden = false;
    empty.style.display = 'none';
    box.innerHTML = esc(r.name)
      + '<div class="sub">' + esc(r.city) + ' · ' + r.types.map(function (t) { return TYPE_MAP[t].short; }).join('/')
      + ' · ' + esc(rt.start) + ' → ' + esc(rt.finish) + ' · 爬升 ' + r.gain + 'm</div>';
  }

  /* ---------- 赛事库抽屉 ---------- */

  const libState = { region: '全部', q: '' };

  function renderLib() {
    const list = RACES.filter(function (r) {
      if (libState.region !== '全部' && r.region !== libState.region) return false;
      if (libState.q) {
        const q = libState.q.toLowerCase();
        const hay = (r.name + r.alias + r.city + r.province).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    }).sort(function (a, b) { return (a.index + a.name) < (b.index + b.name) ? -1 : 1; });

    $('lib-count').textContent = list.length + ' 场';
    $('lib-regions').innerHTML = ['全部'].concat(REGIONS).map(function (g) {
      return '<button class="chip mini' + (g === libState.region ? ' on' : '') + '" data-region="' + g + '">' + g + '</button>';
    }).join('');

    $('lib-list').innerHTML = list.map(function (r) {
      return '<div class="lib-item" data-race="' + r.id + '">'
        + '<div class="li-main"><div class="li-name">' + esc(r.name) + '</div>'
        + '<div class="li-meta">' + esc(r.city) + ' · ' + r.month + ' 月 · ' + r.types.map(function (t) { return TYPE_MAP[t].short; }).join('/') + '</div></div>'
        + (r.grade ? '<span class="li-grade ' + r.grade + '">' + gradeLabel(r.grade) + '</span>' : '')
        + '</div>';
    }).join('') || '<div class="race-empty" style="padding:20px;text-align:center">没找到，换个关键词试试</div>';
  }

  /* ---------- 保存 ---------- */

  function doSave() {
    const date = $('f-date').value;
    const sec = parseTime($('f-time').value);
    if (!date) { toast('先选比赛日期'); return; }
    if (!editState.raceId) { toast('从赛事库选一场比赛'); return; }
    if (!sec) { toast('完成时间格式：h:mm:ss'); return; }

    const r = RACE_MAP[editState.raceId];
    const year = Number(date.slice(0, 4));
    const rt = resolveRoute(r.id, year);
    const type = r.types.indexOf(editState.type) >= 0 ? editState.type : r.types[0];
    const distance = type === 'half' ? 21.0975 : (type === '10k' ? 10 : (type === 'trail' ? 50 : 42.195));

    const rec = {
      id: 'u_' + Date.now(),
      createdAt: Date.now(),
      raceId: r.id, raceName: r.name, city: r.city, province: r.province,
      date: date, type: type, distance: distance, chipTime: sec,
      gunTime: sec + 60, weather: $('f-weather').value.trim(),
      temp: '', feeling: editState.feeling, note: $('f-note').value.trim(),
      course: {
        start: rt.start, finish: rt.finish, gain: r.gain,
        difficulty: r.difficulty, altitude: r.altitude, feature: r.feature,
        startLL: rt.startLL, finishLL: rt.finishLL, routeFrom: rt.from
      }
    };
    saveRecord(rec);

    // 看看是不是 PB：保存前后的当前 PB 时间对比
    const before = pbEngine.analyze(all().slice(1));
    const after = pbEngine.analyze(all());
    const key = rec._pbKey || type;
    const pbNow = after.pbs[key];
    const isPB = pbNow && pbNow.record.id === rec.id && (!before.pbs[key] || before.pbs[key].time > sec);

    // 清表单
    $('f-time').value = ''; $('f-weather').value = ''; $('f-note').value = '';
    editState.raceId = null;
    renderRaceChosen();

    showSaved(
      r.name + ' · ' + fmt.hms(sec),
      isPB ? '🎉 新的个人最好成绩！' : '已记下这一场'
    );
    setTimeout(function () { $('saved-bar').hidden = true; }, 5200);
    renderAll();
    switchTab('home');
  }

  /* ==================== 战绩 ==================== */

  const recState = { filter: 'all' };

  function renderRecords(vm) {
    // PB hero：全马 + 半马当前 PB
    const keys = ['full', 'half'].filter(function (k) { return vm.pbs[k]; });
    $('rec-pb-hero').innerHTML = keys.map(function (k) {
      const p = vm.pbs[k];
      return '<div class="pb-card"><div class="t">' + p.typeFull + ' PB</div>'
        + '<div class="v">' + p.timeText + '</div>'
        + '<div class="r">' + esc(p.raceName) + ' · ' + p.date.slice(0, 4) + '</div></div>';
    }).join('') || '';

    const types = [];
    vm.list.forEach(function (r) { if (types.indexOf(r.type) < 0) types.push(r.type); });
    $('rec-filter').innerHTML = '<button class="chip mini' + (recState.filter === 'all' ? ' on' : '') + '" data-rf="all">全部</button>'
      + types.map(function (t) {
        return '<button class="chip mini' + (recState.filter === t ? ' on' : '') + '" data-rf="' + t + '">' + (TYPE_MAP[t] || TYPE_MAP.other).short + '</button>';
      }).join('');

    const shown = vm.list.filter(function (r) { return recState.filter === 'all' || r.type === recState.filter; });
    let html = '';
    shown.forEach(function (r) {
      html += '<div class="rec-item" data-id="' + r.id + '">'
        + '<div class="ri-top"><span class="ri-name">' + esc(r.raceName) + '</span>'
        + (r._pbLabel === 'PB' ? '<span class="pb-chip cur">PB</span>' : '')
        + (r._pbLabel === 'FIRST' ? '<span class="pb-chip first">首马</span>' : '')
        + '<span class="ri-date">' + r._dateInfo.y + '.' + r._dateInfo.md + '</span></div>'
        + '<div class="ri-mid"><span class="ri-time">' + r._timeText + '</span>'
        + '<span class="ri-pace">配速 ' + r._paceText + '</span>'
        + (r._gapText ? '<span class="ri-gap">' + r._gapText + '</span>' : '')
        + '</div>'
        + '<div class="ri-detail">'
        + (r.city ? '<b>' + esc(r.city) + '</b> · ' : '')
        + fmt.humanDuration(r.chipTime) + (r.feeling ? ' · 感受 ' + r.feeling + '/5' : '')
        + (r.weather ? ' · ' + esc(r.weather) + ' ' + esc(r.temp) : '')
        + (r.course ? '<br>赛道：' + esc(r.course.start) + ' → ' + esc(r.course.finish)
          + '，爬升 ' + r.course.gain + 'm，海拔 ' + r.course.altitude + 'm' : '')
        + (r.course && r.course.feature ? '<br>' + esc(r.course.feature) : '')
        + (r.note ? '<br>「' + esc(r.note) + '」' : '')
        + '</div></div>';
    });
    $('rec-list').innerHTML = html || '<div class="race-empty" style="text-align:center;padding:30px">这个项目还没有记录</div>';
  }

  /* ==================== 徽章 ==================== */

  function renderBadges(vm) {
    const bd = badgesEngine.compute(vm.list);
    const sum = bd.summary;
    $('badge-head').innerHTML = '<div class="bh-num"><em>' + sum.unlocked + '</em> / ' + sum.total + ' 已点亮</div>'
      + '<div class="bh-sub">' + (sum.nextText ? '下一枚：' + esc(sum.nextText) : '全部点亮！') + '</div>';

    $('badge-groups').innerHTML = bd.groups.map(function (g) {
      return '<div class="badge-group"><div class="bg-title">' + g.label
        + '<span class="cnt">' + g.count + ' 场 · ' + g.unlockedCount + '/' + g.total + ' 枚</span></div>'
        + '<div class="badge-row">'
        + g.badges.map(function (b) {
          return '<div class="badge-item' + (b.unlocked ? '' : ' dim') + '">'
            + medalSVG(b)
            + '<div class="b-name">' + b.name + ' ' + b.need + '</div>'
            + (b.unlocked
              ? '<div class="b-date">' + (b.dateText || '') + '</div>'
              : '<div class="b-remain">差 ' + b.remain + ' 场</div>')
            + '</div>';
        }).join('')
        + '</div></div>';
    }).join('');
  }

  /* ==================== 年度 ==================== */

  const yearState = { year: YEAR };

  function renderYear(vm) {
    const years = vm.yearStats.map(function (y) { return y.year; });
    if (years.length && years.indexOf(yearState.year) < 0) yearState.year = years[years.length - 1];
    $('year-tabs').innerHTML = years.reverse().map(function (y) {
      return '<button class="chip mini' + (y === yearState.year ? ' on' : '') + '" data-y="' + y + '">' + y + '</button>';
    }).join('');

    const g = vm.yearStats.filter(function (y) { return y.year === yearState.year; })[0];
    if (!g) {
      $('year-nums').innerHTML = '<div class="yn-card hi"><div class="v">0</div><div class="l">这一年还没跑</div></div>';
      $('year-months').innerHTML = ''; $('year-best').innerHTML = '';
      return;
    }

    const cities = {};
    vm.list.forEach(function (r) { if (r._dateInfo.y === yearState.year && r.city) cities[r.city] = 1; });

    $('year-nums').innerHTML =
      '<div class="yn-card hi"><div class="v">' + g.count + '<span class="unit">场</span></div><div class="l">' + yearState.year + ' 完赛</div></div>'
      + '<div class="yn-card"><div class="v">' + g.distance + '<span class="unit">km</span></div><div class="l">跑过的一年</div></div>'
      + '<div class="yn-card"><div class="v">' + Object.keys(cities).length + '<span class="unit">城</span></div><div class="l">去过的地方</div></div>'
      + '<div class="yn-card"><div class="v">' + g.bestTimeText + '</div><div class="l">年度最快</div></div>';

    // 12 月柱
    const byMonth = new Array(12).fill(0);
    vm.list.forEach(function (r) { if (r._dateInfo.y === yearState.year) byMonth[r._dateInfo.m - 1]++; });
    const max = Math.max.apply(null, byMonth.concat([1]));
    const names = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
    $('year-months').innerHTML = byMonth.map(function (n, i) {
      const h = Math.max(3, Math.round(n / max * 100));
      return '<div class="mc-col"><div class="mc-bar' + (n ? '' : ' zero') + '" style="height:' + h + '%"></div><div class="mc-m">' + names[i] + '</div></div>';
    }).join('');

    const best = g.bestFull || g.bestHalf;
    $('year-best').innerHTML = best
      ? '<div class="yb-row"><div class="yb-time">' + best._timeText + '</div>'
        + '<div class="yb-info"><b>' + esc(best.raceName) + '</b> · ' + best._typeLabel
        + '<br>' + best._dateInfo.full + ' · 配速 ' + best._paceText + '</div></div>'
      : '<div class="race-empty">这一年没有可统计的成绩</div>';
  }

  /* ---------- 年度海报（canvas 1500×2000） ---------- */

  function drawPoster(vm) {
    const cv = $('poster');
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const g = vm.yearStats.filter(function (y) { return y.year === yearState.year; })[0];
    const year = yearState.year;

    // 背景：深紫渐变
    const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
    bg.addColorStop(0, '#2E2870'); bg.addColorStop(1, '#191540');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // 品牌与年份
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.font = '600 34px sans-serif';
    ctx.fillText('破 风 册 · 年 度 总 结', 90, 130);

    ctx.fillStyle = '#D9F26B';
    ctx.font = '800 170px sans-serif';
    ctx.fillText(String(year), 90, 320);

    // 四个数字
    if (g) {
      const cities = {};
      vm.list.forEach(function (r) { if (r._dateInfo.y === year && r.city) cities[r.city] = 1; });
      const best = g.bestFull || g.bestHalf;
      const cells = [
        [String(g.count), '完赛场次'],
        [String(g.distance), '累计公里'],
        [String(Object.keys(cities).length), '跑过的城市'],
        [best ? best._timeText : '--', '年度最快']
      ];
      cells.forEach(function (c, i) {
        const x = 90 + (i % 2) * 340, y = 430 + Math.floor(i / 2) * 200;
        ctx.fillStyle = '#D9F26B';
        ctx.font = '800 78px sans-serif';
        ctx.fillText(c[0], x, y);
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.font = '30px sans-serif';
        ctx.fillText(c[1], x, y + 48);
      });

      // 12 月柱
      const byMonth = new Array(12).fill(0);
      vm.list.forEach(function (r) { if (r._dateInfo.y === year) byMonth[r._dateInfo.m - 1]++; });
      const max = Math.max.apply(null, byMonth.concat([1]));
      const bx = 90, bw = (W - 180) / 12, base = 1180, bh = 300;
      byMonth.forEach(function (n, i) {
        const h = Math.max(6, Math.round(n / max * bh));
        ctx.fillStyle = n ? '#7C6CF0' : 'rgba(255,255,255,.10)';
        const r2 = 10;
        const x = bx + i * bw + 6, y = base - h, w = bw - 12;
        ctx.beginPath();
        ctx.moveTo(x, base); ctx.lineTo(x, y + r2); ctx.quadraticCurveTo(x, y, x + r2, y);
        ctx.lineTo(x + w - r2, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r2);
        ctx.lineTo(x + w, base); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        ctx.font = '24px sans-serif';
        ctx.fillText(String(i + 1), x + w / 2 - 7, base + 40);
      });

      // 年度最快
      if (best) {
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.font = '30px sans-serif';
        ctx.fillText('年 度 最 快', 90, 1400);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 92px sans-serif';
        ctx.fillText(best._timeText, 90, 1500);
        ctx.fillStyle = 'rgba(255,255,255,.65)';
        ctx.font = '32px sans-serif';
        ctx.fillText(best.raceName + ' · ' + best._typeLabel + ' · ' + best._dateInfo.md, 90, 1560);
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.font = '36px sans-serif';
      ctx.fillText(year + ' 年还没有记录', 90, 480);
      ctx.fillText('去记一场，明年这里就是你的故事', 90, 540);
    }

    // 底部落款
    ctx.fillStyle = 'rgba(255,255,255,.3)';
    ctx.font = '26px sans-serif';
    ctx.fillText('马拉松成绩账本 · 每一场都算数', 90, H - 90);

    $('poster-wrap').hidden = false;
    $('btn-download').href = cv.toDataURL('image/png');
    $('poster-wrap').scrollIntoView({ behavior: 'smooth' });
  }

  /* ==================== Tab 与事件 ==================== */

  function switchTab(name) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    $('screen-' + name).classList.add('active');
    document.querySelectorAll('.tab').forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-tab') === name);
    });
    window.scrollTo(0, 0);
  }

  function renderAll() {
    const vm = pbEngine.analyze(all());
    renderHome(vm);
    renderRecords(vm);
    renderBadges(vm);
    renderYear(vm);
  }

  function bindEvents() {
    // Tab
    document.querySelectorAll('.tab').forEach(function (t) {
      t.addEventListener('click', function () {
        if (t.getAttribute('data-tab') === 'edit') renderEditStatic();
        switchTab(t.getAttribute('data-tab'));
      });
    });

    // 项目 / 感受 / 快捷时间（事件委托）
    $('type-chips').addEventListener('click', function (e) {
      const b = e.target.closest('[data-type]');
      if (!b) return;
      editState.type = b.getAttribute('data-type');
      renderEditStatic();
    });
    $('feeling-chips').addEventListener('click', function (e) {
      const b = e.target.closest('[data-f]');
      if (!b) return;
      editState.feeling = Number(b.getAttribute('data-f'));
      renderEditStatic();
    });
    $('time-quick').addEventListener('click', function (e) {
      const b = e.target.closest('[data-t]');
      if (!b) return;
      $('f-time').value = fmt.hms(Number(b.getAttribute('data-t')));
    });

    // 赛事库
    $('btn-open-lib').addEventListener('click', function () { renderLib(); $('lib-mask').hidden = false; });
    $('btn-close-lib').addEventListener('click', function () { $('lib-mask').hidden = true; });
    $('lib-mask').addEventListener('click', function (e) { if (e.target === $('lib-mask')) $('lib-mask').hidden = true; });
    $('lib-search').addEventListener('input', function () { libState.q = this.value.trim(); renderLib(); });
    $('lib-regions').addEventListener('click', function (e) {
      const b = e.target.closest('[data-region]');
      if (!b) return;
      libState.region = b.getAttribute('data-region');
      renderLib();
    });
    $('lib-list').addEventListener('click', function (e) {
      const item = e.target.closest('[data-race]');
      if (!item) return;
      editState.raceId = item.getAttribute('data-race');
      renderRaceChosen();
      $('lib-mask').hidden = true;
    });

    $('f-date').addEventListener('change', renderRaceChosen);
    $('btn-save').addEventListener('click', doSave);
    $('sb-x').addEventListener('click', function () { $('saved-bar').hidden = true; });
    $('btn-clear-seed').addEventListener('click', function () {
      clearSeed(); renderAll();
      toast('示例已清空，这里是你的账本了');
    });

    // 战绩：筛选 + 展开
    $('rec-filter').addEventListener('click', function (e) {
      const b = e.target.closest('[data-rf]');
      if (!b) return;
      recState.filter = b.getAttribute('data-rf');
      renderRecords(pbEngine.analyze(all()));
    });
    $('rec-list').addEventListener('click', function (e) {
      const item = e.target.closest('.rec-item');
      if (item) item.classList.toggle('open');
    });

    // 年度
    $('year-tabs').addEventListener('click', function (e) {
      const b = e.target.closest('[data-y]');
      if (!b) return;
      yearState.year = Number(b.getAttribute('data-y'));
      renderYear(pbEngine.analyze(all()));
    });
    $('btn-poster').addEventListener('click', function () { drawPoster(pbEngine.analyze(all())); });
  }

  /* ==================== 启动 ==================== */

  initStore();
  bindEvents();
  renderAll();
  renderEditStatic();
})();
