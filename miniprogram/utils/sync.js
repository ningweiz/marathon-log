/**
 * 云端同步引擎
 * ------------------------------------------------------------------
 * 数据分工：
 *   云端 = 主库（换手机、清缓存都能回来）
 *   本机 = 缓存（保证打开就渲染、地铁里没信号也能看）
 *
 * 写入策略：先写本机立刻返回，再异步推云端（不阻塞任何操作）。
 *          推失败就留在 dirty 状态，下次启动 / 切回前台 / 下次写操作时补推。
 *
 * 冲突策略：同一条记录比 updatedAt，大的赢（last-write-wins）。
 *          删除用墓碑（deleted 标记）同步，避免「这台删了那台又传回来」。
 *
 * 依赖方向：store → sync → (auth, cloud)，单向不循环。
 *          sync 不直接读 storage，由 store 通过 bind() 注入读写函数。
 * ------------------------------------------------------------------
 */
const cloud = require('./cloud');
const auth = require('./auth');
const config = require('../config');
const diag = require('./diag');

const DEL_KEY = 'marathon_pending_deletes_v1';
const REV_KEY = 'marathon_cloud_rev_v1';
const DIRTY_KEY = 'marathon_dirty_v1';

/** 允许上云的字段，与云函数白名单保持一致 */
const FIELDS = [
  'date', 'raceId', 'raceName', 'city', 'province', 'type', 'distance',
  'raceGrade',
  'chipTime', 'gunTime', 'rankOverall', 'rankGender', 'rankGroup', 'bib',
  'weather', 'temp', 'feeling', 'note', 'course',
  // 证书/照片的 fileID（图片本体在云存储，这里只存地址）
  'photos',
  'createdAt', 'updatedAt'
];

let io = null;
let busy = false;
let dirty = false;
// 写序号：每次 markDirty +1。push 出发前记一个号，回来比对——
// 期间又有新写入，就不能把 dirty 清掉，否则那次写入要等下次启动才上云。
let seq = 0;
let lastError = '';
let lastSyncAt = 0;
let timer = null;
let lastResult = null;

// ---------------- 失败自动重试 ----------------
// 推送失败后不能干等下次启动：地铁出站、路由器抽风这类临时故障，
// 过几十秒网络就好了，原地重试两三次基本都能推上去。
// 三档间隔逐次拉长；三档都用完就停（攒到下次启动 / 切前台 / 网络恢复再试），
// 不做无限重试 —— 环境没配好时无限重试只是白白耗电。
const RETRY_DELAYS = [10000, 30000, 60000];
let retryTimer = null;
let retryAttempts = 0;

function clearRetry() {
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
}

function scheduleRetry() {
  if (retryTimer || !dirty) return;
  if (retryAttempts >= RETRY_DELAYS.length) return; // 这轮重试用完了，等外部触发
  const delay = RETRY_DELAYS[retryAttempts];
  retryAttempts++;
  retryTimer = setTimeout(function () {
    retryTimer = null;
    if (!dirty || busy) return;
    push().then(function (r) {
      if (r && r.ok) {
        retryAttempts = 0;               // 成功归零，下次失败从头计
      } else if (r && r.code !== 'SKIP') {
        scheduleRetry();                 // 真失败才排下一档；SKIP 是忙，不算
      }
    });
  }, delay);
}

function userFn() { return config.USER_FUNCTION || 'user'; }

/** 由 store.js 在加载时注入 */
function bind(adapter) {
  io = adapter;
  try {
    dirty = !!wx.getStorageSync(DIRTY_KEY);
    lastSyncAt = wx.getStorageSync('marathon_last_sync_v1') || 0;
  } catch (e) { /* 忽略 */ }
}

function enabled() {
  return !!io && cloud.available() && auth.isCloud();
}

// ==================== 格式转换 ====================

function toRemote(r) {
  const o = {};
  for (let i = 0; i < FIELDS.length; i++) {
    const k = FIELDS[i];
    if (r[k] !== undefined && r[k] !== null) o[k] = r[k];
  }
  o.clientId = r.id;
  o.updatedAt = r.updatedAt || r.createdAt || 0;
  return o;
}

function toLocal(r) {
  const o = {};
  for (let i = 0; i < FIELDS.length; i++) {
    const k = FIELDS[i];
    if (r[k] !== undefined) o[k] = r[k];
  }
  o.id = r.clientId;
  o.isSeed = false;
  return o;
}

// ==================== 删除队列 ====================

function pendingDeletes() {
  try {
    const v = wx.getStorageSync(DEL_KEY);
    return Array.isArray(v) ? v : [];
  } catch (e) { return []; }
}

function setPendingDeletes(arr) {
  try { wx.setStorageSync(DEL_KEY, arr || []); } catch (e) { /* 忽略 */ }
}

function addDelete(id) {
  if (!id) return;
  const arr = pendingDeletes();
  if (arr.indexOf(id) < 0) arr.push(id);
  setPendingDeletes(arr);
  markDirty();
}

// ==================== 标记 ====================

function markDirty() {
  seq++;
  dirty = true;
  try { wx.setStorageSync(DIRTY_KEY, 1); } catch (e) { /* 忽略 */ }

  if (timer) clearTimeout(timer);
  timer = setTimeout(function () {
    timer = null;
    flush();
  }, 250);
}

function clearDirty() {
  dirty = false;
  try { wx.removeStorageSync(DIRTY_KEY); } catch (e) { /* 忽略 */ }
}

/**
 * 注销账号后把同步状态整个归零
 * ------------------------------------------------------------------
 * 必须做这一步，否则会出两种错：
 *   1. 残留的待删队列会把「已经不存在的记录」再当墓碑推上去；
 *   2. 残留的 rev 会让下一次 push 带旧版本号，服务端直接判冲突。
 * 只在注销链路里调用，正常删除记录不要碰它。
 */
function reset() {
  dirty = false;
  busy = false;
  seq = 0;
  lastError = '';
  lastSyncAt = 0;
  lastResult = null;
  retryAttempts = 0;
  if (timer) { clearTimeout(timer); timer = null; }
  clearRetry();
  try {
    wx.removeStorageSync(DEL_KEY);
    wx.removeStorageSync(REV_KEY);
    wx.removeStorageSync(DIRTY_KEY);
    wx.removeStorageSync('marathon_last_sync_v1');
  } catch (e) { /* 忽略 */ }
}

function getRev() {
  try { return Number(wx.getStorageSync(REV_KEY)) || 0; } catch (e) { return 0; }
}

function setRev(v) {
  try { wx.setStorageSync(REV_KEY, Number(v) || 0); } catch (e) { /* 忽略 */ }
}

function setSyncedAt(ts) {
  lastSyncAt = ts || Date.now();
  try { wx.setStorageSync('marathon_last_sync_v1', lastSyncAt); } catch (e) { /* 忽略 */ }
  auth.touchSyncAt(lastSyncAt);
}

/**
 * 把本地全部非示例记录推上去
 * 几十条记录一次请求就够，不做增量，逻辑简单也不容易出错
 */
function push() {
  if (!enabled() || busy) return Promise.resolve({ ok: false, code: 'SKIP' });

  busy = true;
  const at = seq;
  const local = io.read() || [];
  const list = local.filter(function (r) { return !r.isSeed; }).map(toRemote);
  const deletes = pendingDeletes();

  return cloud.call(userFn(), {
    action: 'push',
    list: list,
    deletes: deletes,
    rev: getRev()
  }, 20000).then(function (r) {
    busy = false;

    if (r && r.ok) {
      setRev(r.rev);
      setPendingDeletes([]);
      // 推的是出发那一刻的快照。途中用户又记了一场，这次推的内容里没有它，
      // 所以 dirty 不能清，得再排一次上传（否则要等到下次启动才补上）。
      if (seq !== at) markDirty();
      else clearDirty();
      lastError = '';
      retryAttempts = 0;   // 成功就归零，下次失败从头计三档
      setSyncedAt(Date.now());
      // 云端条数实时回写，账号页「云端记录」立刻 +1，不再显得像没同步
      auth.setCloudCount(list.length);
      lastResult = { ok: true, count: r.count, accepted: r.accepted };
      return lastResult;
    }

    lastError = (r && r.message) || '上传失败';
    lastResult = { ok: false, message: lastError, code: r && r.code };
    diag.record('sync', 'push ' + lastError);
    scheduleRetry();
    return lastResult;
  }).catch(function (e) {
    busy = false;
    lastError = String((e && e.message) || e);
    diag.record('sync', 'push 异常 ' + lastError);
    scheduleRetry();
    return { ok: false, message: lastError };
  });
}

/**
 * 拉取云端并与本地合并
 * @return {Promise<{ok, added, updated, removed, total}>}
 */
function pull() {
  if (!enabled() || busy) return Promise.resolve({ ok: false, code: 'SKIP' });

  busy = true;
  return cloud.call(userFn(), { action: 'pull' }, 15000).then(function (r) {
    busy = false;

    if (!r || !r.ok) {
      lastError = (r && r.message) || '拉取失败';
      return { ok: false, message: lastError, code: r && r.code };
    }

    const remote = Array.isArray(r.list) ? r.list : [];
    setRev(r.rev);

    if (!remote.length) {
      // 云端是空的：本地要是有真实记录，就整批推上去（首次登录场景）
      const localList = io.read() || [];
      const real = localList.filter(function (x) { return !x.isSeed; });
      lastSyncAt = Date.now();
      if (real.length && !dirty) markDirty();
      return { ok: true, added: 0, updated: 0, removed: 0, total: localList.length, empty: true };
    }

    const local = io.read() || [];
    const map = {};
    local.forEach(function (x) { map[x.id] = x; });

    let added = 0, updated = 0, removed = 0;

    remote.forEach(function (rm) {
      if (!rm || !rm.clientId) return;

      if (rm.deleted) {
        if (map[rm.clientId]) { delete map[rm.clientId]; removed++; }
        return;
      }

      const old = map[rm.clientId];
      const rt = Number(rm.updatedAt) || 0;

      if (!old) {
        map[rm.clientId] = toLocal(rm);
        added++;
        return;
      }

      const lt = Number(old.updatedAt || old.createdAt) || 0;
      if (rt > lt) {
        map[rm.clientId] = toLocal(rm);
        updated++;
      }
      // 本地更新：保留本地，稍后由 push 覆盖云端
    });

    let merged = Object.keys(map).map(function (k) { return map[k]; });

    // 云端已经有真实数据了，本机那份示例数据就该退场
    const hasReal = merged.some(function (x) { return !x.isSeed; });
    if (hasReal) {
      merged = merged.filter(function (x) { return !x.isSeed; });
    }

    if (added || updated || removed || merged.length !== local.length) {
      io.write(merged);
    }

    lastError = '';
    setSyncedAt(Date.now());
    // 拉下来的条数也回写，换手机场景下账号页数字第一次就是对的
    auth.setCloudCount(merged.filter(function (x) { return !x.isSeed; }).length);
    return { ok: true, added: added, updated: updated, removed: removed, total: merged.length };
  }).catch(function (e) {
    busy = false;
    lastError = String((e && e.message) || e);
    return { ok: false, message: lastError };
  });
}

/** 补推：有脏数据就推，否则只拉 */
function flush() {
  if (!enabled()) return Promise.resolve({ ok: false, code: 'SKIP' });
  if (dirty) return push();
  return Promise.resolve({ ok: true, noop: true });
}

/** 登录后第一次对齐：先拉（合并云端），再推（补齐本地独有的） */
function reconcile() {
  if (!enabled()) return Promise.resolve({ ok: false, code: 'SKIP' });
  return pull().then(function (r) {
    return push().then(function (p) {
      return { pull: r, push: p, ok: r.ok !== false };
    });
  });
}

/**
 * 只清本机缓存，云端一条不动。
 * 这是「数据不在本地」这句承诺的实证入口。
 */
function clearLocalCache() {
  if (!io) return { ok: false, message: '数据层还没准备好' };
  io.write([]);
  try { wx.setStorageSync('marathon_seed_v1', 1); } catch (e) { /* 别再自动灌示例 */ }
  return { ok: true };
}

function status() {
  return {
    enabled: enabled(),
    busy: busy,
    dirty: dirty,
    pendingDeletes: pendingDeletes().length,
    lastSyncAt: lastSyncAt,
    lastError: lastError,
    last: lastResult,
    retryScheduled: !!retryTimer,
    retryAttempts: retryAttempts
  };
}

module.exports = {
  bind: bind,
  enabled: enabled,
  markDirty: markDirty,
  addDelete: addDelete,
  push: push,
  pull: pull,
  flush: flush,
  reconcile: reconcile,
  clearLocalCache: clearLocalCache,
  reset: reset,
  status: status,
  pendingDeletes: pendingDeletes,
  // 测试钩子：把重试间隔改成毫秒级，不然回归要等一分钟
  RETRY_DELAYS: RETRY_DELAYS
};
