/**
 * 路书自动对齐
 * ------------------------------------------------------------------
 * 以前「我的」页有个「刷新赛事路书」按钮：赛事库更新后，老记录的起终点
 * 还停在旧路线上，得手动点一下才会跟着变。现在改成自动：
 *
 *   · 赛事库换了版本（版本号变化）→ 启动时自动对齐一次
 *   · 只改「比你记录的路线版本更新」的记录，不来回抖
 *   · 你自己改过的起终点（route override）一律不动
 *   · 示例数据不动
 *
 * 对齐结果会写回记录（updatedAt 变化 → 自动推云端），所以换手机看到的
 * 也是对齐后的路书。
 * ------------------------------------------------------------------
 */

const store = require('./store');
const races = require('../data/races');

const KEY = 'marathon_route_synced_v1';

function lastVersion() {
  try { return String(wx.getStorageSync(KEY) || ''); } catch (e) { return ''; }
}

function markVersion(v) {
  try { wx.setStorageSync(KEY, String(v || '')); } catch (e) { /* 忽略 */ }
}

/**
 * 对齐所有能关联赛事库的记录
 * @param {{force?:boolean}} options force=true 时忽略「这个版本已经对齐过」
 * @returns {{ok:boolean, changed:number, version:string, skipped?:boolean}}
 */
function refresh(options) {
  const force = !!(options && options.force);
  const meta = races.getMeta();
  const version = String(meta.version || '');

  if (!force && version && lastVersion() === version) {
    return { ok: true, changed: 0, version: version, skipped: true };
  }

  let changed = 0;

  store.all().forEach(function (rec) {
    if (!rec || rec.isSeed) return;
    if (!rec.raceId || !races.RACE_MAP[rec.raceId]) return;

    const year = Number(String(rec.date || '').slice(0, 4)) || 0;
    if (!year) return;

    // 用户自己改过的路线，永远优先
    if (store.getRouteOverride(rec.raceId, year)) return;

    const r = races.resolveRoute(rec.raceId, year);
    if (!r || !r.from) return;

    const old = rec.course || {};
    // 记录的路线版本已经是新的（或更新），不用动
    if (Number(old.routeFrom) >= Number(r.from)) return;

    const course = Object.assign({}, old, {
      start: r.start,
      finish: r.finish,
      startLL: r.startLL,
      finishLL: r.finishLL,
      routeFrom: r.from,
      routeEdited: false
    });

    if (old.start === course.start && old.finish === course.finish) {
      // 起终点没变，只把版本号补上，避免下次又比一遍
      course.routeFrom = r.from;
    }

    store.save(Object.assign({}, rec, { course: course }));
    changed++;
  });

  markVersion(version);

  if (changed) {
    try { getApp().touch(); } catch (e) { /* 启动早期可能还没有页面 */ }
  }

  return { ok: true, changed: changed, version: version };
}

module.exports = { refresh, lastVersion };
