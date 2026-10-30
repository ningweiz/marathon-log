/**
 * 数据层：本地 Storage 存储
 * ------------------------------------------------------------------
 * 为什么用本地存储而不是服务器：
 *   1. 不需要备案域名、不需要买服务器、零成本
 *   2. 数据完全属于你自己，不联网也能看
 *   3. 单机跑 100 年马拉松记录也就几十 KB，Storage 上限 10MB 完全够
 * 需要换手机时，用「我的 → 导出数据」生成备份文本，粘到新手机导入即可。
 * ------------------------------------------------------------------
 */

const KEY = 'marathon_records_v1';
const SEED_FLAG = 'marathon_seed_v1';

/** 读取全部记录（按日期倒序） */
function all() {
  try {
    const list = wx.getStorageSync(KEY);
    if (!Array.isArray(list)) return [];
    return list.slice().sort(function (a, b) {
      if (a.date === b.date) return (b.createdAt || 0) - (a.createdAt || 0);
      return a.date < b.date ? 1 : -1;
    });
  } catch (e) {
    console.error('读取失败', e);
    return [];
  }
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

  wx.setStorageSync(KEY, list);
  return { record: record, isNew: isNew };
}

function remove(id) {
  const list = all().filter(function (r) { return r.id !== id; });
  wx.setStorageSync(KEY, list);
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

/** 清空所有数据 */
function clearAll() {
  wx.removeStorageSync(KEY);
  markSeeded(); // 避免清空后又自动灌入示例
}

/** 删除示例数据（保留自己录入的） */
function removeSeed() {
  const list = all().filter(function (r) { return !r.isSeed; });
  wx.setStorageSync(KEY, list);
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
  wx.setStorageSync(KEY, merged);
  markSeeded();
  return { ok: true, added: added, updated: updated, total: merged.length };
}

module.exports = {
  all, allAsc, get, save, remove,
  init, clearAll, removeSeed, exportAll, importAll,
  isSeeded
};
