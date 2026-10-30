/**
 * 成绩合理性校验
 * ------------------------------------------------------------------
 * 规则（按中国田协路跑赛事常见的关门时间）：
 *   全程马拉松  不超过 6:00:00
 *   半程马拉松  不超过 3:00:00
 *
 * 为什么要卡这个：
 *   录入时手滑把 3:28 选成 8:28、或者把 4 小时 30 分选成 4 小时，
 *   都会让 PB、曲线、平均值全错。超过上限时先提醒你再决定。
 *
 * 不限制的项目：
 *   10K / 超马 / 越野 / 其他 —— 越野 100K 跑十几小时很正常，
 *   拿路跑的关门时间去卡它没有意义。
 * ------------------------------------------------------------------
 */

const TIME_LIMITS = {
  full: { seconds: 6 * 3600, text: '6:00:00', label: '全马' },
  half: { seconds: 3 * 3600, text: '3:00:00', label: '半马' }
};

/** 取某个项目的上限；没有限制的返回 null */
function forType(type) {
  return TIME_LIMITS[type] || null;
}

/**
 * 检查一条成绩是否超出上限
 * @param {string} type   full / half / ...
 * @param {number} chipTime 成绩（秒）
 * @returns {{hasLimit, ok, limit, limitText, label, over}}
 */
function check(type, chipTime) {
  const lim = forType(type);
  const t = Number(chipTime) || 0;

  if (!lim) {
    return { hasLimit: false, ok: true, limit: 0, limitText: '', label: '', over: 0 };
  }

  return {
    hasLimit: true,
    ok: !(t > lim.seconds),
    limit: lim.seconds,
    limitText: lim.text,
    label: lim.label,
    over: Math.max(0, t - lim.seconds)
  };
}

/** 给人看的一句话：'全马不超过 6:00:00' */
function hintText(type) {
  const lim = forType(type);
  return lim ? (lim.label + '不超过 ' + lim.text) : '';
}

/**
 * 批量导入时的一句话原因
 * 例：'全马 6:32:10 超过 6:00:00 上限'
 */
function reasonText(type, chipTime, fmtHms) {
  const lim = forType(type);
  if (!lim) return '';
  const t = Number(chipTime) || 0;
  const tt = typeof fmtHms === 'function' ? fmtHms(t) : String(Math.round(t / 60)) + ' 分';
  return lim.label + ' ' + tt + ' 超过 ' + lim.text + ' 上限';
}

module.exports = {
  TIME_LIMITS,
  forType,
  check,
  hintText,
  reasonText
};
