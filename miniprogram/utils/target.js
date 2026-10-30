/**
 * 目标赛事（我的下一场）
 * ------------------------------------------------------------------
 * 只存一条，放本机：{ name, date, type, typeLabel, remind }
 *
 * 为什么不做复杂赛历：跑者一年真正在意的只有「下一场」。
 * 主页给一张倒计时卡，赛前能设微信订阅提醒，赛后回来记成绩 ——
 * 这条链路把「回头记账」变成「往前看」。
 * ------------------------------------------------------------------
 */

const KEY = 'marathon_target_v1';

const TYPES = [
  { key: 'full', label: '全马', distance: 42.195 },
  { key: 'half', label: '半马', distance: 21.0975 },
  { key: 'other', label: '其他', distance: 0 }
];

function get() {
  try {
    const t = wx.getStorageSync(KEY);
    if (!t || !t.date) return null;
    return t;
  } catch (e) {
    return null;
  }
}

function save(input) {
  const type = TYPES.filter(function (t) { return t.key === (input && input.type); })[0] || TYPES[0];
  const t = {
    name: String((input && input.name) || '').trim(),
    date: (input && input.date) || '',
    type: type.key,
    typeLabel: type.label,
    remind: !!(input && input.remind),
    // 从赛事库选的会带上 id：主页靠它显示「已报名 / 已中签」
    raceId: (input && input.raceId) || '',
    updatedAt: Date.now()
  };
  try { wx.setStorageSync(KEY, t); } catch (e) { /* 忽略 */ }
  return t;
}

function remove() {
  try { wx.removeStorageSync(KEY); } catch (e) { /* 忽略 */ }
}

/** 'YYYY-MM-DD' → 当天 0 点的时间戳（本地时区，避免 UTC 偏移差一天） */
function toStamp(dateStr) {
  if (!dateStr) return 0;
  const p = String(dateStr).split('-');
  if (p.length < 3) return 0;
  return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])).getTime();
}

/**
 * 距目标赛事还有几天（今天为 0，已过为负）
 * 按自然日算，不看时分秒
 */
function daysLeft(dateStr, now) {
  const target = toStamp(dateStr);
  if (!target) return 0;
  const base = now ? new Date(now) : new Date();
  const today = new Date(base.getFullYear(), base.getMonth(), base.getDate()).getTime();
  return Math.round((target - today) / 86400000);
}

/** 'YYYY-MM-DD' → '2026.11.08' */
function dateText(dateStr) {
  if (!dateStr) return '';
  return String(dateStr).replace(/-/g, '.');
}

/** 给页面用的视图模型 */
function view(t, now) {
  if (!t) return null;
  const d = daysLeft(t.date, now);
  let tone = 'future';
  let numText = String(d);
  let unitText = '天后';

  if (d === 0) { tone = 'today'; numText = '就是'; unitText = '今天'; }
  else if (d < 0) { tone = 'past'; numText = String(-d); unitText = '天前完赛'; }

  return {
    name: t.name,
    date: t.date,
    dateText: dateText(t.date),
    type: t.type,
    typeLabel: t.typeLabel,
    remind: !!t.remind,
    raceId: t.raceId || '',
    daysLeft: d,
    tone: tone,
    numText: numText,
    unitText: unitText
  };
}

module.exports = { KEY, TYPES, get, save, remove, daysLeft, dateText, view, toStamp };
