/**
 * 成绩文本解析
 * ------------------------------------------------------------------
 * 支持「一行一场」的粘贴/CSV 文本，字段顺序随意，能识别的就认出来：
 *
 *   2023-11-05  北京马拉松  3:28:45
 *   2023/11/5, 上海马拉松, 半程, 1:32:10
 *   2024年3月24日 无锡马拉松 02:53:55 全马
 *   2025-07-13 崇礼168越野赛 50km 8:12:30 越野
 *
 * 识别规则（不依赖顺序）：
 *   日期   2015-11-08 / 2015/11/8 / 2015.11.8 / 2015年11月8日 / 20151108
 *   成绩   3:28:45 / 3：28：45 / 3时28分45秒 / 3h28m45s
 *   距离   42.195 / 50km / 100 公里 / 168K
 *   项目   全马 全程 / 半马 半程 / 越野 trail / 超马 / 10公里
 *   其余最长的中文片段当作赛事名
 * ------------------------------------------------------------------
 */

const { RACES } = require('../data/races');
const limits = require('./limits');
const fmt = require('./format');

const DATE_RE = /(20\d{2})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?/;
const DATE_COMPACT_RE = /(?:^|\D)(20\d{2})(\d{2})(\d{2})(?:\D|$)/;
const TIME_RE = /(\d{1,2})\s*[:：]\s*(\d{1,2})\s*[:：]\s*(\d{1,2})/;
const TIME_CN_RE = /(\d{1,2})\s*(?:小时|时)\s*(\d{1,2})\s*分(?:\s*(\d{1,2})\s*秒)?/;
const TIME_EN_RE = /(\d{1,2})\s*h\s*(\d{1,2})\s*m?(?:\s*(\d{1,2})\s*s?)?/i;
const DIST_RE = /(\d{1,3}(?:\.\d+)?)\s*(?:km|KM|Km|公里|千米|K|k)(?![a-zA-Z\u4e00-\u9fa5])/;

// 田协 / 官网成绩单里常见的表头类字样，不能当成赛事名
const NOISE = /^(序号|排名|名次|总名次|性别排名|年龄组排名|组别排名|净成绩|净计时|枪声成绩|枪声计时|成绩|用时|参赛号|号码布|证件号|项目|组别|性别|姓名|赛事名称|比赛名称|举办城市|城市|日期|比赛日期|男子|女子)$/;

const TYPE_WORDS = {
  trail: /越野|trail|utmb|天空跑|sky\s?running/i,
  half: /半马|半程|half/i,
  ultra: /超马|超级马拉松|ultra/i,
  ten: /10\s*公里|10\s*km|10k/i,
  full: /全马|全程/
};

function pad2(n) {
  return n < 10 ? '0' + n : '' + n;
}

/** 2015-11-08 这种标准格式 */
function toDateStr(y, m, d) {
  const yy = Number(y);
  const mm = Number(m);
  const dd = Number(d);
  if (!yy || !mm || !dd) return '';
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return '';
  return yy + '-' + pad2(mm) + '-' + pad2(dd);
}

/** 成绩文本 -> 秒 */
function parseTimeText(h, m, s) {
  const hh = Number(h) || 0;
  const mm = Number(m) || 0;
  const ss = Number(s) || 0;
  if (mm > 59 || ss > 59) return 0;
  const total = hh * 3600 + mm * 60 + ss;
  if (total <= 0 || total > 48 * 3600) return 0;
  return total;
}

/** 距离 -> 按项目校正后的公里数 */
function parseDistance(text) {
  const m = text.match(DIST_RE);
  if (!m) return 0;
  const v = Number(m[1]);
  if (!v || v >= 1000) return 0;
  return v;
}

/** 项目推断：先看关键词，再看距离 */
function inferType(text, distance) {
  if (TYPE_WORDS.trail.test(text)) return 'trail';
  if (TYPE_WORDS.half.test(text)) return 'half';
  if (TYPE_WORDS.ultra.test(text)) return 'ultra';
  if (TYPE_WORDS.ten.test(text)) return '10k';
  if (TYPE_WORDS.full.test(text)) return 'full';

  const d = Number(distance) || 0;
  if (d > 0) {
    if (Math.abs(d - 42.195) < 0.6) return 'full';
    if (Math.abs(d - 21.0975) < 0.4) return 'half';
    if (Math.abs(d - 10) < 0.3) return '10k';
    if (d > 43) return 'ultra';
  }
  return 'full';
}

/** 默认距离 */
function defaultDistance(type) {
  if (type === 'full') return 42.195;
  if (type === 'half') return 21.0975;
  if (type === '10k') return 10;
  if (type === 'trail') return 50;
  if (type === 'ultra') return 50;
  return 0;
}

/** 去空格与标点，用于赛事名匹配 */
function normalizeName(s) {
  return String(s || '')
    .replace(/\s+/g, '')
    .replace(/[·・\-—_/\\（）()【】\[\]「」『』"'"'*,，。.]/g, '')
    .replace(/^\d{4}/, '')
    .replace(/第[一二三四五六七八九十百\d]+届/g, '')
    .replace(/^\d+(?:km|公里|k)/i, '');
}

// 城市集合：赛事库可能被云端更新，所以按库的指纹懒重建
let CITY_SET = {};
let CITY_STAMP = '';

function citySet() {
  const stamp = RACES.length + '|' + (RACES[0] ? RACES[0].id : '') +
    '|' + (RACES[RACES.length - 1] ? RACES[RACES.length - 1].id : '');
  if (stamp === CITY_STAMP) return CITY_SET;
  CITY_STAMP = stamp;
  CITY_SET = {};
  RACES.forEach(function (r) { if (r.city) CITY_SET[r.city] = 1; });
  return CITY_SET;
}

/** 城市名列表（按长度倒序，优先匹配长名，如「呼和浩特」先于「浩特」） */
function cityNames() {
  return Object.keys(citySet());
}

/** 从一行里拆出字段 */
function parseLine(line) {
  const raw = String(line || '').trim();
  const out = {
    raw: raw,
    ok: false,
    reason: '',
    date: '',
    chipTime: 0,
    timeText: '',
    distance: 0,
    type: 'full',
    nameText: '',
    cityText: '',
    raceId: '',
    raceName: '',
    city: '',
    province: '',
    matched: false
  };

  if (!raw) { out.reason = '空行'; return out; }
  if (/^#/.test(raw)) { out.reason = '注释'; return out; }
  // 表头
  if (/日期/.test(raw) && /(赛事|比赛|成绩|用时)/.test(raw)) { out.reason = '表头'; return out; }

  let rest = raw;

  // ---- 日期 ----
  let dm = rest.match(DATE_RE);
  if (dm) {
    out.date = toDateStr(dm[1], dm[2], dm[3]);
    rest = rest.replace(dm[0], ' ');
  } else {
    dm = rest.match(DATE_COMPACT_RE);
    if (dm) {
      out.date = toDateStr(dm[1], dm[2], dm[3]);
      rest = rest.replace(dm[0], ' ');
    }
  }

  // ---- 成绩 ----
  // 田协成绩单/个人成绩列表常同时给「枪声成绩」和「净成绩」两列，
  // 这里把所有时间都找出来，优先取标了「净」的那个，否则取最后一个。
  const hits = [];
  const tre = new RegExp(TIME_RE.source, 'g');
  let tm = tre.exec(rest);
  while (tm !== null) {
    hits.push({ text: tm[0], at: tm.index, sec: parseTimeText(tm[1], tm[2], tm[3]) });
    tm = tre.exec(rest);
  }
  if (!hits.length) {
    tm = rest.match(TIME_CN_RE) || rest.match(TIME_EN_RE);
    if (tm) hits.push({ text: tm[0], at: tm.index, sec: parseTimeText(tm[1], tm[2], tm[3]) });
  }

  let pick = null;
  if (hits.length === 1) {
    pick = hits[0];
  } else if (hits.length > 1) {
    const netAt = rest.search(/净成绩|净计时|chip|net/i);
    if (netAt >= 0) {
      hits.forEach(function (h) {
        if (h.at >= netAt && (!pick || h.at - netAt < pick.at - netAt)) pick = h;
      });
    }
    if (!pick) pick = hits[hits.length - 1];
  }
  if (pick) {
    out.chipTime = pick.sec;
    hits.forEach(function (h) { rest = rest.replace(h.text, ' '); });
  }

  // ---- 距离 ----
  out.distance = parseDistance(rest);
  if (out.distance) {
    const dm2 = rest.match(DIST_RE);
    if (dm2) rest = rest.replace(dm2[0], ' ');
  }

  // ---- 剩余字段 ----
  const parts = rest
    .split(/[\t,;|，；]+|\s{2,}/)
    .map(function (x) { return x.trim(); })
    .filter(function (x) { return x.length > 0; });

  let nameCandidates = [];
  parts.forEach(function (p) {
    const clean = p.replace(/^[-—:：\s]+|[-—:：\s]+$/g, '');
    if (!clean) return;
    if (/^\d+(?:\.\d+)?$/.test(clean)) return;              // 纯数字（序号 / 名次 / 编号），忽略
    if (NOISE.test(clean)) return;                           // 表头字样，忽略
    if (cityNames().indexOf(clean) >= 0) {                    // 城市名
      out.cityText = out.cityText || clean;
      return;
    }
    if (/^(全马|全程|半马|半程|越野|超马|10k|10公里|马拉松)$/i.test(clean)) return;
    nameCandidates.push(clean);
  });

  // 没有分隔符时（单空格分词），用剩余整段当名字
  if (!nameCandidates.length) {
    const whole = rest.replace(/\s+/g, ' ').trim();
    if (whole) {
      // 拆出可能是城市的词
      cityNames().forEach(function (c) {
        if (whole === c) { out.cityText = out.cityText || c; }
      });
      if (whole !== out.cityText) nameCandidates.push(whole);
    }
  }

  if (nameCandidates.length) {
    nameCandidates.sort(function (a, b) { return b.length - a.length; });
    out.nameText = nameCandidates[0];
  }

  out.type = inferType(raw, out.distance);
  if (!out.distance) out.distance = defaultDistance(out.type);

  // ---- 匹配赛事库 ----
  const hit = matchRace(out.nameText, out.cityText);
  if (hit) {
    out.matched = true;
    out.raceId = hit.id;
    out.raceName = hit.name;
    out.city = hit.city;
    out.province = hit.province;
    // 越野的距离以你填的为准
    if (hit.types.indexOf('trail') >= 0 && !out.distance) out.distance = defaultDistance('trail');
  } else {
    out.raceName = out.nameText;
    out.city = out.cityText;
  }

  // ---- 校验 ----
  if (!out.date) { out.reason = '没认出日期'; return out; }
  if (!out.chipTime) { out.reason = '没认出成绩'; return out; }
  if (!out.raceName) { out.reason = '没认出赛事名'; return out; }
  if (!out.distance) { out.reason = '没认出距离'; return out; }

  // 全马 6 小时、半马 3 小时上限：批量导入没人核对，超限的直接拦下
  const lim = limits.check(out.type, out.chipTime);
  if (!lim.ok) {
    out.reason = limits.reasonText(out.type, out.chipTime, fmt.hms);
    return out;
  }

  out.ok = true;
  out.reason = '';
  return out;
}

/** 赛事名匹配赛事库 */
function matchRace(nameText, cityText) {
  const key = normalizeName(nameText);
  if (!key) return null;

  let best = null;
  let bestScore = 0;

  RACES.forEach(function (r) {
    const names = [r.name, r.alias || ''].map(normalizeName).filter(Boolean);
    let score = 0;

    names.forEach(function (n) {
      if (n === key) score = Math.max(score, 100);
      else if (n.length >= 3 && key.indexOf(n) >= 0) score = Math.max(score, 80 + n.length);
      else if (key.length >= 3 && n.indexOf(key) >= 0) score = Math.max(score, 70 + key.length);
    });

    if (score > 0 && cityText && r.city === cityText) score += 10;
    if (score > bestScore) { bestScore = score; best = r; }
  });

  // 分数太低不要，宁可不匹配让用户手动选
  return bestScore >= 70 ? best : null;
}

/** 单独占一行的日期（从网页表格按行复制时，一格一行） */
function isDateOnly(line) {
  const s = String(line || '').trim();
  if (!s) return false;
  if (/^20\d{6}$/.test(s)) return true;
  const m = s.match(DATE_RE);
  return !!(m && m[0].replace(/\s/g, '') === s.replace(/\s/g, ''));
}

/**
 * 碎片合并
 * ------------------------------------------------------------------
 * 田协官网 / 中国马拉松 App 的成绩列表，直接框选复制常常是「一格一行」：
 *   2024-11-03
 *   2024北京马拉松
 *   男子马拉松
 *   03:30:12
 *   03:28:45
 * 用日期行作为一条记录的分界，把后面的碎片拼回一行再解析。
 * 正常「一行一场」的文本不会被改动（没有独占一行的日期）。
 * ------------------------------------------------------------------
 */
function mergeFragments(lines) {
  const out = [];
  let buf = '';
  lines.forEach(function (line) {
    const s = String(line || '').trim();
    if (!s) return;
    if (isDateOnly(s)) {
      if (buf) out.push(buf);
      buf = s;
    } else if (buf) {
      buf += ' ' + s;
    } else if (!/^\d+$/.test(s)) {
      // 第一条记录之前的碎片：孤零零的序号（1、2、3）直接丢掉，其他原样保留
      out.push(s);   // 多为表头 / 注释，后面 parseLine 会跳过
    }
  });
  if (buf) out.push(buf);
  return out;
}

/** 多行文本 -> 解析结果数组 */
function parseText(text) {
  const lines = String(text || '').split(/\r?\n/);
  const merged = mergeFragments(lines);
  const items = [];
  merged.forEach(function (line) {
    if (!line || !line.trim()) return;
    const it = parseLine(line);
    if (it.reason === '注释' || it.reason === '表头' || it.reason === '空行') return;
    items.push(it);
  });
  return items;
}

module.exports = {
  parseText: parseText,
  parseLine: parseLine,
  matchRace: matchRace,
  normalizeName: normalizeName,
  defaultDistance: defaultDistance,
  inferType: inferType,
  mergeFragments: mergeFragments
};
