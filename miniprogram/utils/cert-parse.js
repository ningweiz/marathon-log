/**
 * 成绩证书 / 截图文字解析
 * ------------------------------------------------------------------
 * 为什么单独一个文件：
 *   证书和成绩单是「一竖列标签」的排版，不是「一行一场」：
 *
 *     2024北京马拉松
 *     成绩证书
 *     参赛号码：A12345
 *     比赛日期：2024-11-03
 *     项目：马拉松
 *     枪声成绩：03:30:12
 *     净计时成绩：03:28:45
 *
 *   直接套「按行解析」会认错：把「净计时成绩」当成赛事名、
 *   把起跑时间 07:30:00 当成完赛成绩。
 *
 * 做法：
 *   1. 先把「标签：值」抽出来（赛事名、日期、项目、参赛号、名次、净成绩）
 *   2. 再从剩下的文字里找赛事名
 *   3. 一张证书出 1 条记录；多张证书拼在一起（≥2 个完整日期）才切段
 *
 * 输入是纯文本，所以在两条路上都能用：
 *   · 微信里长按图片「提取文字」后粘过来
 *   · OCR 云函数识别图片后自动填进来
 * ------------------------------------------------------------------
 */

const { parseText, parseLine, inferType, defaultDistance, matchRace } = require('./import-text');
const limits = require('./limits');
const fmt = require('./format');

/** 全角转半角（OCR 与中文输入法都爱输出全角冒号、括号） */
function toHalf(s) {
  return String(s || '')
    .replace(/[\uFF01-\uFF5E]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
    })
    .replace(/\u3000/g, ' ')
    .replace(/\r/g, '');
}

const DATE_G = /(20\d{2})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?/g;
const TIME_G = /(\d{1,2})\s*:\s*(\d{1,2})\s*:\s*(\d{1,2})/g;

// 净成绩最可信；枪声其次；起跑/发枪时间必须排除
const NET_LABEL = /(净计时成绩|净计时|净成绩|净时间|chip\s*time|net\s*time)\s*:?\s*(\d{1,2}\s*:\s*\d{1,2}\s*:\s*\d{1,2})/i;
const GUN_LABEL = /(枪声成绩|枪声计时|枪声时间|枪声|gun\s*time)\s*:?\s*(\d{1,2}\s*:\s*\d{1,2}\s*:\s*\d{1,2})/i;
const START_LABEL = /(起跑时间|发枪时间|出发时间|开始时间|起跑|发枪)/;

// 「标签：值」行
const LABELS = [
  { k: 'raceName', re: /^(赛事名称|比赛名称|赛事全称|赛事|比赛)\s*:\s*(.+)$/ },
  { k: 'dateText', re: /^(比赛日期|赛事日期|比赛时间|举办日期|日期)\s*:\s*(.+)$/ },
  { k: 'itemText', re: /^(参赛项目|比赛项目|项目|竞赛项目|组别)\s*:\s*(.+)$/ },
  { k: 'bib', re: /^(参赛号[码牌]?|号码布|参赛编号|bib)\s*:\s*([A-Za-z0-9\-]+)$/i },
  { k: 'rankGender', re: /^(性别排名|男子排名|女子排名)\s*:\s*(第?\s*\d+)/ },
  { k: 'rankGroup', re: /^(年龄组排名|组别名次|分组名次|年龄段排名)\s*:\s*(第?\s*\d+)/ },
  { k: 'rankOverall', re: /^(总名次|全部选手排名|总排名|名次|排名)\s*:\s*(第?\s*\d+)/ }
];

// 证书上一定有、但不属于赛事名的字
const NOISE_LINE = /^(成绩证书|完赛证书|成绩单|完赛证明|证书|成绩公示|官方成绩|马拉松成绩证书)$/;

const RACE_SUFFIX = '(?:马拉松赛|马拉松|越野挑战赛|越野赛|越野跑赛|越野跑|超级马拉松|半程马拉松|路跑赛|山径赛|百公里越野)';
const RACE_NAME_RE = new RegExp('[\\u4e00-\\u9fa5A-Za-z0-9·]{2,18}' + RACE_SUFFIX);

function pad2(n) {
  return n < 10 ? '0' + n : '' + n;
}

function toDateStr(y, m, d) {
  const yy = Number(y);
  const mm = Number(m);
  const dd = Number(d);
  if (!yy || !mm || !dd) return '';
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return '';
  return yy + '-' + pad2(mm) + '-' + pad2(dd);
}

function timeToSec(h, m, s) {
  const hh = Number(h) || 0;
  const mm = Number(m) || 0;
  const ss = Number(s) || 0;
  if (mm > 59 || ss > 59) return 0;
  const total = hh * 3600 + mm * 60 + ss;
  if (total <= 0 || total > 48 * 3600) return 0;
  return total;
}

/** 文本里所有完整日期 */
function findDates(text) {
  const out = [];
  const re = new RegExp(DATE_G.source, 'g');
  let m = re.exec(text);
  while (m !== null) {
    const d = toDateStr(m[1], m[2], m[3]);
    if (d) out.push({ date: d, at: m.index });
    m = re.exec(text);
  }
  return out;
}

/** 文本里所有 hh:mm:ss */
function findTimes(text) {
  const out = [];
  const re = new RegExp(TIME_G.source, 'g');
  let m = re.exec(text);
  while (m !== null) {
    const sec = timeToSec(m[1], m[2], m[3]);
    if (sec >= 600) out.push({ sec: sec, text: m[0], at: m.index });   // 10 分钟以内的多半是起跑时刻
    m = re.exec(text);
  }
  return out;
}

function cleanRank(v) {
  const s = String(v || '').replace(/[第\s]/g, '');
  const n = Number(s);
  return n > 0 && n < 100000 ? n : '';
}

/**
 * 一段证书文字 -> 一条记录
 * 返回结构与 import-text 的 parseLine 一致，额外带 bib / 名次
 */
function extractOne(seg) {
  const text = toHalf(seg);
  const out = {
    raw: String(seg || '').trim().slice(0, 120),
    ok: false,
    reason: '',
    date: '',
    chipTime: 0,
    gunTime: 0,
    timeText: '',
    distance: 0,
    type: 'full',
    nameText: '',
    cityText: '',
    raceId: '',
    raceName: '',
    city: '',
    province: '',
    matched: false,
    bib: '',
    rankOverall: '',
    rankGender: '',
    rankGroup: '',
    fromCert: true
  };

  if (!text.trim()) { out.reason = '空内容'; return out; }

  // ---- 1. 抽「标签：值」行 ----
  const keep = [];
  const bag = {};
  text.split(/\n/).forEach(function (line) {
    const s = line.trim();
    if (!s) return;
    for (let i = 0; i < LABELS.length; i++) {
      const L = LABELS[i];
      const m = s.match(L.re);
      if (m) {
        if (!bag[L.k]) bag[L.k] = m[2].trim();
        return;                       // 命中的行不再参与赛事名搜索
      }
    }
    if (NOISE_LINE.test(s.replace(/\s/g, ''))) return;
    keep.push(s);
  });

  const restText = keep.join('\n');

  // ---- 2. 日期 ----
  if (bag.dateText) {
    const d = findDates(toHalf(bag.dateText));
    if (d.length) out.date = d[0].date;
  }
  if (!out.date) {
    const d = findDates(text);
    if (d.length) out.date = d[0].date;
  }

  // ---- 3. 成绩：净 > 枪声 > 剩下的里最大的 ----
  let net = restText.match(NET_LABEL) || text.match(NET_LABEL);
  let gun = restText.match(GUN_LABEL) || text.match(GUN_LABEL);

  if (net) {
    out.chipTime = timeToSec(net[2].split(':')[0], net[2].split(':')[1], net[2].split(':')[2]);
  }
  if (gun) {
    out.gunTime = timeToSec(gun[2].split(':')[0], gun[2].split(':')[1], gun[2].split(':')[2]);
  }
  if (!out.chipTime) {
    // 没有「净成绩」标注：排除起跑时间附近的，取最长的那个（完赛时间一定比起跑时刻正规）
    const all = findTimes(text).filter(function (t) {
      const ctx = text.slice(Math.max(0, t.at - 24), t.at);
      return !START_LABEL.test(ctx);
    });
    if (all.length) {
      all.sort(function (a, b) { return b.sec - a.sec; });
      out.chipTime = all[0].sec;
    }
  }
  if (!out.gunTime) out.gunTime = out.chipTime;
  if (out.chipTime) out.timeText = fmt.hms(out.chipTime);

  // ---- 4. 赛事名 ----
  let name = bag.raceName || '';
  if (!name) {
    // 逐行找，不整段拼——拼接会把相邻两张证书的赛事名连成一个
    let best = '';
    keep.forEach(function (line) {
      const m = line.replace(/\s+/g, '').match(RACE_NAME_RE);
      if (m && m[0].length > best.length) best = m[0];
    });
    if (best) name = best;
  }
  if (!name) {
    // 退回到还剩的最长中文行（很多证书第一行就是赛事名，没有后缀词）
    const cands = keep
      .map(function (s) { return s.replace(/\s+/g, ''); })
      .filter(function (s) {
        if (s.length < 4 || s.length > 24) return false;
        if (/^[\d:.]+$/.test(s)) return false;
        if (!/[\u4e00-\u9fa5]/.test(s)) return false;
        return true;
      })
      .sort(function (a, b) { return b.length - a.length; });
    if (cands.length) name = cands[0];
  }

  // 「男子马拉松」「女子半程马拉松」不是赛事名
  name = String(name).replace(/^(男子|女子|男|女)/, '').replace(/^[-—·\s]+/, '').trim();
  out.nameText = name;

  // ---- 5. 项目 / 距离 ----
  const typeSrc = [bag.itemText || '', out.nameText, text].join(' ');
  out.type = inferType(typeSrc, 0);
  if (bag.itemText) {
    const dm = toHalf(bag.itemText).match(/(\d{1,3}(?:\.\d+)?)\s*(?:km|公里|千米)/i);
    if (dm) out.distance = Number(dm[1]) || 0;
  }
  if (!out.distance) {
    const dm = text.match(/(\d{1,3}(?:\.\d+)?)\s*(?:km|公里|千米)/i);
    if (dm && Number(dm[1]) < 1000) out.distance = Number(dm[1]);
  }
  if (!out.distance) out.distance = defaultDistance(out.type);

  // ---- 6. 参赛号 / 名次（顺手带上，详情页更好看） ----
  out.bib = bag.bib || '';
  out.rankOverall = cleanRank(bag.rankOverall);
  out.rankGender = cleanRank(bag.rankGender);
  out.rankGroup = cleanRank(bag.rankGroup);

  if (!out.rankOverall) {
    const m = text.match(/(?:总名次|全部选手排名|总排名)\s*:?\s*第?\s*(\d+)/);
    if (m) out.rankOverall = cleanRank(m[1]);
  }
  if (!out.rankGender) {
    const m = text.match(/(?:性别排名|男子排名|女子排名)\s*:?\s*第?\s*(\d+)/);
    if (m) out.rankGender = cleanRank(m[1]);
  }
  if (!out.rankGroup) {
    const m = text.match(/(?:年龄组排名|组别名次|分组名次)\s*:?\s*第?\s*(\d+)/);
    if (m) out.rankGroup = cleanRank(m[1]);
  }

  // ---- 7. 匹配赛事库 ----
  const hit = matchRace(out.nameText, '');
  if (hit) {
    out.matched = true;
    out.raceId = hit.id;
    out.raceName = hit.name;
    out.city = hit.city;
    out.province = hit.province;
    if (hit.types.indexOf('trail') >= 0 && !out.distance) out.distance = defaultDistance('trail');
  } else {
    out.raceName = out.nameText;
  }

  // ---- 8. 校验 ----
  if (!out.date) { out.reason = '没认出日期'; return out; }
  if (!out.chipTime) { out.reason = '没认出成绩'; return out; }
  if (!out.raceName) { out.reason = '没认出赛事名'; return out; }
  if (!out.distance) { out.reason = '没认出距离'; return out; }

  const lim = limits.check(out.type, out.chipTime);
  if (!lim.ok) {
    out.reason = limits.reasonText(out.type, out.chipTime, fmt.hms);
    return out;
  }

  out.ok = true;
  out.reason = '';
  return out;
}

/** 这段文字像不像证书（而不是「一行一场」的清单） */
function looksLikeCert(text) {
  const t = toHalf(text);
  if (/(净计时成绩|净成绩|枪声成绩|成绩证书|完赛证书|参赛号|号码布)/.test(t)) return true;
  const lines = t.split(/\n/).filter(function (s) { return s.trim(); });
  if (lines.length >= 4) {
    const short = lines.filter(function (s) { return s.trim().length <= 14; }).length;
    if (short / lines.length > 0.7) return true;     // 全是短行，典型竖排标签
  }
  return false;
}

/**
 * 一条记录的起点
 * ------------------------------------------------------------------
 * 证书的排版是「赛事名 → 证书标题 → 参赛号 → 比赛日期 → 成绩」，日期在中间，
 * 所以以日期位置切段会把这一段的赛事名切到上一段去。
 * 从日期所在行往上回看，碰到赛事名就把起点移过去；
 * 碰到时间（说明已经跨到上一段的成绩了）或空行就停，避免把上一段吃进来。
 * ------------------------------------------------------------------
 */
function segStart(text, pos) {
  const lineStart = text.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
  let cursor = lineStart;

  for (let k = 0; k < 5; k++) {
    if (cursor <= 0) break;
    const prevEnd = cursor - 1;
    const prevStart = text.lastIndexOf('\n', prevEnd - 1) + 1;
    const line = text.slice(prevStart, prevEnd).trim();
    if (!line) break;
    if (new RegExp(RACE_SUFFIX).test(line)) return prevStart;
    if (/\d{1,2}\s*:\s*\d{1,2}\s*:\s*\d{1,2}/.test(line)) break;
    cursor = prevStart;
  }
  return lineStart;
}

/**
 * 主入口：一段文字 -> 记录数组
 * 单张证书 / 一段截图文字 -> 1 条；多张证书拼在一起（≥2 个完整日期）才切成多条
 */
function parseCertificate(text) {
  const raw = toHalf(text).trim();
  if (!raw) return [];

  const dates = findDates(raw);
  let segs = [];

  if (dates.length >= 2) {
    const bounds = dates.map(function (d) { return segStart(raw, d.at); });
    for (let i = 0; i < dates.length; i++) {
      const start = i === 0 ? 0 : bounds[i];
      const end = i === dates.length - 1 ? raw.length : bounds[i + 1];
      const seg = raw.slice(start, end).trim();
      if (seg) segs.push(seg);
    }
  } else {
    segs = [raw];
  }

  const items = [];
  segs.forEach(function (seg) {
    const one = extractOne(seg);
    // 证书解析不成，退回「一行一场」的通用解析（有人把证书抄成了一行）
    if (!one.ok && !one.nameText) {
      seg.split(/\r?\n/).forEach(function (line) {
        if (!line.trim()) return;
        const it = parseLine(line);
        if (it.reason === '注释' || it.reason === '表头' || it.reason === '空行') return;
        items.push(it);
      });
      return;
    }
    items.push(one);
  });

  return items;
}

/**
 * 智能入口：不猜格式，两条解析都试一遍，谁认得多用谁
 * 导入页只调这一个，用户不需要知道「我贴的是证书还是清单」。
 */
function parseSmart(text) {
  const raw = toHalf(text).trim();
  if (!raw) return [];

  if (looksLikeCert(raw)) {
    const cert = parseCertificate(raw);
    if (cert.some(function (i) { return i.ok; })) return cert;
  }

  const lines = parseText(raw);
  if (lines.some(function (i) { return i.ok; })) return lines;

  // 清单认不出，可能是没被 looksLikeCert 命中的证书
  const cert = parseCertificate(raw);
  return cert.length ? cert : lines;
}

module.exports = {
  parseCertificate: parseCertificate,
  parseSmart: parseSmart,
  extractOne: extractOne,
  looksLikeCert: looksLikeCert,
  findDates: findDates
};
