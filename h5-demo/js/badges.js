/**
 * H5 参赛快照 —— 复制自 miniprogram/utils/badges.js（原样复制，未改动逻辑）
 * 参赛版冻结在此快照；小程序端继续迭代不影响本文件。
 */
defineModule('./badges', function (module, exports, require) {
/**
 * 徽章系统（完赛里程碑）
 * ------------------------------------------------------------------
 * 全马、半马各 5 级：5 / 10 / 30 / 50 / 100 场
 *
 * 三条原则：
 *  1. 徽章不单独存库，全部由记录实时算出来。记录改了徽章跟着变，
 *     不会出现「记录删了徽章还亮着」的假账。
 *  2. 「第 N 场」按完赛日期升序数。解锁凭证就是第 N 场那天的日期和赛事名，
 *     所以每枚徽章都能说清是哪一场点亮的。
 *  3. 只统计有净成绩、有距离的全马 / 半马，和 PB 的统计口径保持一致。
 *     越野、超马、10K 不参与次数徽章（它们没有固定的「场次」概念）。
 * ------------------------------------------------------------------
 */

const fmt = require('./format');

/** 里程碑场次，五级 */
const MILESTONES = [5, 10, 30, 50, 100];

/** 每个等级的命名与一句话。等级越高越像奖牌成色，颜色在 badges.wxss 里 */
const TIERS = [
  { need: 5, key: 't5', name: '起跑', en: 'START', note: '五场之后，开始懂配速' },
  { need: 10, key: 't10', name: '常客', en: 'REGULAR', note: '十场，赛前不再失眠' },
  { need: 30, key: 't30', name: '老将', en: 'VETERAN', note: '三十场，身体记住了每一公里' },
  { need: 50, key: 't50', name: '铁人', en: 'IRON', note: '五十场，什么天气都跑过' },
  { need: 100, key: 't100', name: '百马', en: 'CENTURION', note: '一百场，走进百马俱乐部' }
];

/** 两个系列 */
const GROUPS = [
  { key: 'full', short: '全马', label: '全程马拉松', en: 'FULL MARATHON' },
  { key: 'half', short: '半马', label: '半程马拉松', en: 'HALF MARATHON' }
];

/** 参与统计的记录：全马 / 半马，且有净成绩和距离 */
function validList(records) {
  return (records || []).filter(function (r) {
    return r && r.chipTime > 0 && r.distance > 0 && (r.type === 'full' || r.type === 'half');
  });
}

/** 日期升序（同日按创建时间） */
function asc(a, b) {
  if (a.date === b.date) return (a.createdAt || 0) - (b.createdAt || 0);
  return a.date < b.date ? -1 : 1;
}

function ymd(date) {
  const d = fmt.parseDate(date);
  return d.y ? d.y + '.' + d.md : '';
}

/**
 * 各项目完赛次数
 * @returns {{full:number, half:number}}
 */
function counts(records) {
  const out = { full: 0, half: 0 };
  validList(records).forEach(function (r) { out[r.type]++; });
  return out;
}

/**
 * 完整徽章视图模型
 * @param {Array} records 全部记录
 */
function compute(records) {
  const list = validList(records);

  const groups = GROUPS.map(function (g) {
    const rs = list.filter(function (r) { return r.type === g.key; }).sort(asc);
    const count = rs.length;

    const badges = TIERS.map(function (t) {
      const unlocked = count >= t.need;
      // 第 N 场就是解锁那一场
      const rec = unlocked ? rs[t.need - 1] : null;
      return {
        id: g.key + '-' + t.need,
        group: g.key,
        groupShort: g.short,
        need: t.need,
        key: t.key,
        name: t.name,
        en: t.en,
        note: t.note,
        // 徽章图形类名（styles/badges.wxss，tools/build-badges.js 生成）
        img: g.key + '-' + t.need,
        unlocked: unlocked,
        date: rec ? rec.date : '',
        dateText: rec ? ymd(rec.date) : '',
        raceName: rec ? rec.raceName : '',
        city: rec ? (rec.city || '') : '',
        remain: unlocked ? 0 : t.need - count,
        // 进度条：已解锁给满，未解锁按当前场次比例
        pct: unlocked ? 100 : Math.min(99, Math.round((count / t.need) * 100))
      };
    });

    const got = badges.filter(function (b) { return b.unlocked; });
    const next = badges.filter(function (b) { return !b.unlocked; })[0] || null;

    return {
      key: g.key,
      short: g.short,
      label: g.label,
      en: g.en,
      count: count,
      badges: badges,
      unlockedCount: got.length,
      total: badges.length,
      latest: got.length ? got[got.length - 1] : null,
      next: next,
      remainToNext: next ? next.remain : 0,
      // 我的页横条：已解锁的最后两枚 + 下一枚，一屏放得下又都有意义
      strip: got.slice(-2).concat(next ? [next] : [])
    };
  });

  const allBadges = groups.reduce(function (acc, g) { return acc.concat(g.badges); }, []);
  const unlocked = allBadges.filter(function (b) { return b.unlocked; });
  const locked = allBadges.filter(function (b) { return !b.unlocked; });

  // 下一枚：跨系列里最接近的那枚（差得最少）
  const nextBadge = locked.slice().sort(function (a, b) {
    if (a.remain !== b.remain) return a.remain - b.remain;
    return a.need - b.need;
  })[0] || null;

  const summary = {
    unlocked: unlocked.length,
    total: allBadges.length,
    pct: Math.round((unlocked.length / allBadges.length) * 100),
    allDone: locked.length === 0,
    nextBadge: nextBadge,
    nextText: nextBadge
      ? nextBadge.groupShort + ' ' + nextBadge.need + ' 场还差 ' + nextBadge.remain + ' 场'
      : '',
    // 最近点亮的一枚（按解锁日期）
    latest: unlocked.slice().sort(function (a, b) {
      if (a.date === b.date) return a.need - b.need;
      return a.date < b.date ? 1 : -1;
    })[0] || null
  };

  return { groups: groups, badges: allBadges, summary: summary };
}

/**
 * 找出这次操作新点亮的徽章
 * 保存 / 导入之后调用，用来弹「解锁新徽章」
 * @param {{full:number, half:number}} before 改动前的次数
 * @param {Array} records 改动后的全部记录
 */
function newly(before, records) {
  const b = before || { full: 0, half: 0 };
  const a = counts(records);
  const hit = [];

  GROUPS.forEach(function (g) {
    const from = b[g.key] || 0;
    const to = a[g.key] || 0;
    if (to <= from) return;
    TIERS.forEach(function (t) {
      if (from < t.need && to >= t.need) {
        hit.push({
          id: g.key + '-' + t.need,
          group: g.key,
          groupShort: g.short,
          need: t.need,
          key: t.key,
          name: t.name,
          en: t.en,
          note: t.note
        });
      }
    });
  });

  return hit;
}

/** 一组新解锁徽章 -> 一句人话，给 wx.showModal 用 */
function unlockText(list) {
  const arr = list || [];
  if (!arr.length) return '';
  if (arr.length === 1) {
    const b = arr[0];
    return b.groupShort + '第 ' + b.need + ' 场 · 「' + b.name + '」徽章已点亮';
  }
  const names = arr.map(function (b) { return b.groupShort + ' ' + b.need + ' 场「' + b.name + '」'; });
  return '一次点亮 ' + arr.length + ' 枚：' + names.join('、');
}

module.exports = { MILESTONES, TIERS, GROUPS, compute, counts, newly, unlockText, validList };

});