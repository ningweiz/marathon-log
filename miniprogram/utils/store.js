/**
 * 数据层：云端主库 + 本机缓存
 * ------------------------------------------------------------------
 * 数据到底存在哪：
 *   主库在云端（微信云开发数据库），换手机、清缓存、重装都能回来。
 *   本机只留一份缓存，作用有两个：
 *     1. 打开就能渲染，不用等网络转圈
 *     2. 没信号时也能看、也能记，等联网自动补传
 *
 * 因此本文件故意「看起来还是本地存储」——所有页面照旧调 all() / save()，
 * 差别只在写完之后多了一步：标记 dirty，由 sync.js 异步推到云端。
 * 页面代码一行都不用改。
 *
 * 没配云开发环境 ID 时，sync 整体不启用，这里就退化成纯本地账本，
 * 功能照常用，只是换设备要靠「导出 / 恢复」手动搬。
 *
 * 想验证「数据真的不在本地」：我的 → 清除本机缓存，列表会空；
 * 下拉重新同步，数据从云端回来。这就是它和纯本地存储的区别。
 * ------------------------------------------------------------------
 */

const sync = require('./sync');

const KEY = 'marathon_records_v1';
const SEED_FLAG = 'marathon_seed_v1';

/** 原始列表，不排序（同步引擎用这个，避免顺序差异被误判成变更） */
function rawList() {
  try {
    const list = wx.getStorageSync(KEY);
    return Array.isArray(list) ? list : [];
  } catch (e) {
    console.error('读取失败', e);
    return [];
  }
}

function rawWrite(list) {
  try {
    wx.setStorageSync(KEY, list);
  } catch (e) {
    console.error('写入失败', e);
  }
}

/** 读取全部记录（按日期倒序） */
function all() {
  return rawList().slice().sort(function (a, b) {
    if (a.date === b.date) return (b.createdAt || 0) - (a.createdAt || 0);
    return a.date < b.date ? 1 : -1;
  });
}

/** 按日期正序（用于计算 PB 曲线） */
function allAsc() {
  return all().slice().reverse();
}

function get(id) {
  const list = all();
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id) return list[i];
  }
  return null;
}

function nextId() {
  return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/**
 * 保存（有 id 则更新，无则新增）
 * 返回 { record, isNew }
 */
function save(record) {
  const list = all();
  const now = Date.now();
  let isNew = false;

  if (!record.id) {
    record.id = nextId();
    record.createdAt = now;
    isNew = true;
    list.push(record);
  } else {
    let found = false;
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === record.id) {
        list[i] = Object.assign({}, list[i], record, { updatedAt: now });
        found = true;
        break;
      }
    }
    if (!found) {
      record.createdAt = now;
      isNew = true;
      list.push(record);
    }
  }

  rawWrite(list);
  sync.markDirty();
  return { record: record, isNew: isNew };
}

function remove(id) {
  const list = all().filter(function (r) { return r.id !== id; });
  rawWrite(list);
  // 记一笔待删除，云端也要一起删掉，否则下次同步又会长回来
  sync.addDelete(id);
  return list.length;
}

/** 是否已灌入示例数据 */
function isSeeded() {
  return !!wx.getStorageSync(SEED_FLAG);
}

function markSeeded() {
  wx.setStorageSync(SEED_FLAG, 1);
}

/** 首次启动：空数据时灌入示例 */
function init(seedRecords) {
  const list = all();
  if (list.length > 0) return { seeded: false, count: list.length };
  if (isSeeded()) return { seeded: false, count: 0 };

  if (seedRecords && seedRecords.length) {
    const now = Date.now();
    const prepared = seedRecords.map(function (r, i) {
      return Object.assign({}, r, {
        id: 'seed_' + i,
        createdAt: now + i,
        isSeed: true
      });
    });
    wx.setStorageSync(KEY, prepared);
    markSeeded();
    return { seeded: true, count: prepared.length };
  }
  return { seeded: false, count: 0 };
}

/** 清空所有数据（本机立刻空，云端随后的推送一起清） */
function clearAll() {
  const list = rawList();
  list.forEach(function (r) {
    if (r && r.id && !r.isSeed) sync.addDelete(r.id);
  });
  try { wx.removeStorageSync(KEY); } catch (e) { /* 忽略 */ }
  markSeeded(); // 避免清空后又自动灌入示例
  sync.markDirty();
}

/** 删除示例数据（保留自己录入的）。示例从没上过云，不需要同步删除 */
function removeSeed() {
  const list = rawList().filter(function (r) { return !r.isSeed; });
  rawWrite(list);
  return list.length;
}

/** 导出为纯 JSON 文本 */
function exportAll() {
  const list = all();
  return JSON.stringify({ app: 'marathon-log', version: 1, exportedAt: new Date().toISOString(), records: list }, null, 2);
}

/** 从 JSON 文本导入（合并，同 id 覆盖） */
function importAll(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { ok: false, message: '格式不对，请粘贴完整备份文本' };
  }
  const incoming = Array.isArray(data) ? data : (data.records || []);
  if (!Array.isArray(incoming) || !incoming.length) {
    return { ok: false, message: '没有找到任何记录' };
  }
  const list = all();
  const map = {};
  list.forEach(function (r) { map[r.id] = r; });
  let added = 0, updated = 0;
  incoming.forEach(function (r) {
    if (!r || !r.date) return;
    const id = r.id || nextId();
    r.id = id;
    if (map[id]) { updated++; } else { added++; }
    map[id] = Object.assign({}, map[id] || {}, r);
  });
  const merged = Object.keys(map).map(function (k) { return map[k]; });
  rawWrite(merged);
  markSeeded();
  sync.markDirty();
  return { ok: true, added: added, updated: updated, total: merged.length };
}

/**
 * ============================================================
 *  起终点自定义（本地覆盖）
 * ------------------------------------------------------------
 *  赛事库里的起终点来自公开资料，实际每年可能不同，也可能你记得更准。
 *  你改过的起终点按「赛事 id + 年份」记在本机，下次录同一场、同一年
 *  会自动带出你改过的版本，不再被赛事库覆盖。
 * ============================================================
 */
const ROUTE_KEY = 'marathon_route_overrides_v1';

function routeKey(raceId, year) {
  return String(raceId) + ':' + (Number(year) || 0);
}

function routeOverrides() {
  try {
    const map = wx.getStorageSync(ROUTE_KEY);
    return (map && typeof map === 'object') ? map : {};
  } catch (e) {
    return {};
  }
}

function getRouteOverride(raceId, year) {
  if (!raceId) return null;
  const map = routeOverrides();
  return map[routeKey(raceId, year)] || null;
}

function setRouteOverride(raceId, year, obj) {
  if (!raceId) return;
  const map = routeOverrides();
  map[routeKey(raceId, year)] = {
    start: (obj && obj.start) || '',
    finish: (obj && obj.finish) || '',
    at: Date.now()
  };
  wx.setStorageSync(ROUTE_KEY, map);
}

function clearRouteOverride(raceId, year) {
  if (!raceId) return;
  const map = routeOverrides();
  const k = routeKey(raceId, year);
  if (map[k]) {
    delete map[k];
    wx.setStorageSync(ROUTE_KEY, map);
  }
}

function countRouteOverrides() {
  return Object.keys(routeOverrides()).length;
}

/**
 * ============================================================
 *  赛事标记（想跑 → 已报名 → 已中签 → 已完赛 / 未完赛）
 * ------------------------------------------------------------
 *  刷赛事库的时候看到心动的比赛，先标一下，报名季再来翻。
 *  标了之后还能往下走状态：报了名、中了签、跑完了 —— 这条线
 *  比单纯的「收藏」有用，报名季一眼知道哪几场还悬着。
 *
 *  按赛事 id 记在本机（和起终点自定义一个待遇），值从早期的
 *  { at } 扩成 { at, status }，老数据没有 status 的一律当「想跑」。
 * ============================================================
 */
const RACE_MARK_KEY = 'marathon_race_marks_v1';

const RACE_STATUS = [
  { key: 'want', label: '想跑' },
  { key: 'signed', label: '已报名' },
  { key: 'won', label: '已中签' },
  { key: 'done', label: '已完赛' },
  { key: 'dnf', label: '未完赛' }
];

const STATUS_MAP = {};
RACE_STATUS.forEach(function (s) { STATUS_MAP[s.key] = s.label; });

function raceMarks() {
  try {
    const map = wx.getStorageSync(RACE_MARK_KEY);
    return (map && typeof map === 'object') ? map : {};
  } catch (e) {
    return {};
  }
}

function isRaceMarked(raceId) {
  return !!(raceId && raceMarks()[String(raceId)]);
}

/** 状态：'' 未标记 / want / signed / won / done / dnf */
function raceStatus(raceId) {
  if (!raceId) return '';
  const m = raceMarks()[String(raceId)];
  if (!m) return '';
  return m.status || 'want'; // 第 32 轮的老数据只有 { at }
}

function raceStatusText(raceId) {
  return STATUS_MAP[raceStatus(raceId)] || '';
}

/** 设状态；传空表示取消标记 */
function setRaceStatus(raceId, status) {
  if (!raceId) return { status: '', count: countRaceMarks() };
  const map = raceMarks();
  const k = String(raceId);

  if (!status) {
    delete map[k];
    wx.setStorageSync(RACE_MARK_KEY, map);
    return { status: '', count: Object.keys(map).length };
  }

  map[k] = { at: (map[k] && map[k].at) || Date.now(), status: status };
  wx.setStorageSync(RACE_MARK_KEY, map);
  return { status: status, count: Object.keys(map).length };
}

/** 切换标记，返回 { marked, count }（老接口，等价于「想跑」） */
function toggleRaceMark(raceId) {
  if (!raceId) return { marked: false, count: countRaceMarks() };
  const cur = raceStatus(raceId);
  const res = setRaceStatus(raceId, cur ? '' : 'want');
  return { marked: !!res.status, count: res.count };
}

function countRaceMarks() {
  return Object.keys(raceMarks()).length;
}

/** 按状态统计：{ want: 3, won: 1 } */
function countRaceByStatus() {
  const map = raceMarks();
  const out = {};
  RACE_STATUS.forEach(function (s) { out[s.key] = 0; });
  Object.keys(map).forEach(function (k) {
    const st = map[k].status || 'want';
    if (out[st] === undefined) out[st] = 0;
    out[st]++;
  });
  return out;
}

/**
 * 批量写入（导入成绩用）
 * 同一天 + 同一赛事 + 同一成绩 + 同一距离 视为重复，跳过
 */
function dupKey(r) {
  return [
    r.date || '',
    String(r.raceName || '').replace(/\s/g, ''),
    r.chipTime || 0,
    Math.round((r.distance || 0) * 10)
  ].join('|');
}

function addMany(records) {
  const list = all();
  const seen = {};
  list.forEach(function (r) { seen[dupKey(r)] = 1; });

  const now = Date.now();
  let added = 0;
  let skipped = 0;

  (records || []).forEach(function (r, i) {
    if (!r || !r.date) { skipped++; return; }
    const k = dupKey(r);
    if (seen[k]) { skipped++; return; }
    seen[k] = 1;
    r.id = r.id || nextId();
    r.createdAt = now + i;
    r.updatedAt = now + i;
    r.isSeed = false;
    list.push(r);
    added++;
  });

  rawWrite(list);
  sync.markDirty();
  return { added: added, skipped: skipped, total: list.length };
}

/**
 * 只清本机缓存，云端一条不动。
 * 清完列表是空的，一同步就从云端全回来 —— 这是「数据不在本地」最直接的证明。
 */
function clearCache() {
  // 本机模式存下来的照片（wxfile:// 那种）也一起删，别在手机里留孤儿文件
  const locals = [];
  rawList().forEach(function (r) {
    (r.photos || []).forEach(function (f) {
      if (f && String(f).indexOf('cloud://') !== 0) locals.push(f);
    });
  });

  const res = sync.clearLocalCache();

  if (wx.getFileSystemManager) {
    locals.forEach(function (f) {
      try {
        wx.getFileSystemManager().unlink({ filePath: f, success: function () { }, fail: function () { } });
      } catch (e) { /* 忽略 */ }
    });
  }
  return res;
}

module.exports = {
  all, allAsc, get, save, remove,
  init, clearAll, removeSeed, exportAll, importAll,
  addMany, dupKey,
  getRouteOverride, setRouteOverride, clearRouteOverride, countRouteOverrides,
  raceMarks, isRaceMarked, toggleRaceMark, countRaceMarks,
  RACE_STATUS, STATUS_MAP, raceStatus, raceStatusText, setRaceStatus, countRaceByStatus,
  isSeeded, markSeeded, clearCache, rawList, rawWrite
};

/**
 * 把读写能力交给同步引擎
 * 放在最后执行：sync 单方面依赖 store 注入的函数，自己不 require store，
 * 所以不存在循环依赖。
 */
sync.bind({ read: rawList, write: rawWrite });
