/**
 * 云函数：user
 * ------------------------------------------------------------------
 * 负责「身份 + 全量数据」两件事。
 *
 * action:
 *   login     { }                      → 建档 / 更新最后登录时间，返回 openid
 *   pull      { }                      → 拉回本人全部记录（含删除墓碑）
 *   push      { list, deletes, rev }   → 合并上传，返回新 rev
 *   stat      { }                      → 条数与占用
 *   purge     { }                      → 注销：删本人的数据文档与用户档案
 *
 * 身份只有一个来源：getWXContext().OPENID。
 * 不做手机号 / 验证码，也不存任何可识别到人的信息。
 *
 * 安全要点：
 *   1. 一律用 getWXContext().OPENID 作为身份，绝不接受前端传的 openid。
 *   2. 数据库权限建议设为「仅创建者可读写」；云函数走管理员权限，所以过滤必须自己写。
 *   3. 记录字段走白名单，避免前端塞入超大或危险字段。
 *
 * 存储结构：records 集合里「一个用户一条文档」
 *   { _openid, list: [ {..., updatedAt, deleted} ], rev, count, updatedAt }
 *   这样一次请求就能拿全，几十条记录远低于单文档 1MB 上限。
 *   上限保护：单用户最多 1200 条（约 800KB），超过请拆表或改存图片/轨迹。
 * ------------------------------------------------------------------
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const C_USERS = 'users';
const C_RECORDS = 'records';

const MAX_RECORDS = 1200;
const TOMBSTONE_KEEP_DAYS = 120;

/** 允许前端写入的字段（其余丢弃） */
const RECORD_FIELDS = [
  'date', 'raceId', 'raceName', 'city', 'province', 'type', 'distance',
  'raceGrade',
  'chipTime', 'gunTime', 'rankOverall', 'rankGender', 'rankGroup', 'bib',
  'weather', 'temp', 'feeling', 'note', 'course',
  // 证书/照片的 fileID（图片本体在云存储，这里只存地址）
  'photos',
  'createdAt', 'updatedAt'
];

function pick(r) {
  const out = {};
  for (let i = 0; i < RECORD_FIELDS.length; i++) {
    const k = RECORD_FIELDS[i];
    if (r[k] !== undefined && r[k] !== null) out[k] = r[k];
  }
  return out;
}

function s(v, max) {
  return String(v === undefined || v === null ? '' : v).slice(0, max);
}

async function getUser(openid) {
  const r = await db.collection(C_USERS).where({ _openid: openid }).limit(1).get();
  return r.data[0] || null;
}

async function getDoc(openid) {
  const r = await db.collection(C_RECORDS).where({ _openid: openid }).limit(1).get();
  return r.data[0] || null;
}

/** 清掉太老的删除墓碑，避免越积越多 */
function trimTombstones(list) {
  const line = Date.now() - TOMBSTONE_KEEP_DAYS * 86400000;
  return list.filter(function (r) {
    if (!r.deleted) return true;
    return (r.updatedAt || 0) > line;
  });
}

/** 合并：同 clientId 取 updatedAt 大的；deletes 打成墓碑 */
function merge(exist, incoming, deletes) {
  const map = {};
  (exist || []).forEach(function (r) {
    if (r && r.clientId) map[r.clientId] = r;
  });

  let accepted = 0;
  (incoming || []).forEach(function (r) {
    if (!r || !r.clientId || !r.date) return;
    const clean = pick(r);
    clean.clientId = s(r.clientId, 64);
    clean.updatedAt = Number(r.updatedAt) || Date.now();
    const old = map[clean.clientId];
    if (!old || clean.updatedAt >= (old.updatedAt || 0)) {
      clean.deleted = false;
      map[clean.clientId] = clean;
      accepted++;
    }
  });

  const now = Date.now();
  (deletes || []).forEach(function (id) {
    const k = s(id, 64);
    if (!k) return;
    const old = map[k];
    if (!old) {
      map[k] = { clientId: k, date: '', updatedAt: now, deleted: true };
    } else if ((old.updatedAt || 0) <= now) {
      map[k] = Object.assign({}, old, { deleted: true, updatedAt: now });
    }
  });

  return { map: map, accepted: accepted };
}

// ==================== actions ====================

async function login(openid) {
  let u = await getUser(openid);
  const now = Date.now();
  if (!u) {
    const doc = {
      _openid: openid,
      createdAt: now,
      lastLoginAt: now,
      recordCount: 0
    };
    const add = await db.collection(C_USERS).add({ data: doc });
    u = Object.assign({ _id: add._id }, doc);
  } else {
    await db.collection(C_USERS).doc(u._id).update({ data: { lastLoginAt: now } });
  }

  const d = await getDoc(openid);
  return {
    ok: true,
    openid: openid,
    user: {
      createdAt: u.createdAt || now,
      recordCount: d ? (d.count || 0) : 0
    }
  };
}

async function pull(openid) {
  const d = await getDoc(openid);
  if (!d) return { ok: true, list: [], rev: 0, count: 0, updatedAt: 0 };
  return {
    ok: true,
    list: Array.isArray(d.list) ? d.list : [],
    rev: d.rev || 0,
    count: d.count || 0,
    updatedAt: d.updatedAt || 0
  };
}

/** 写回文档（没有就新建），带 rev 乐观锁 */
async function putDoc(openid, list, oldDoc) {
  const now = Date.now();
  const payload = {
    list: list,
    count: list.filter(function (r) { return !r.deleted; }).length,
    rev: ((oldDoc && oldDoc.rev) || 0) + 1,
    updatedAt: now
  };

  if (oldDoc) {
    const res = await db.collection(C_RECORDS)
      .where({ _id: oldDoc._id, rev: oldDoc.rev || 0 })
      .update({ data: payload });
    if (!res.stats || res.stats.updated === 0) {
      return { conflict: true };
    }
    return { conflict: false, rev: payload.rev, count: payload.count };
  }

  await db.collection(C_RECORDS).add({
    data: Object.assign({ _openid: openid }, payload)
  });
  return { conflict: false, rev: payload.rev, count: payload.count };
}

async function push(openid, incoming, deletes, baseRev) {
  let attempt = 0;
  let last = null;

  while (attempt < 2) {
    const d = await getDoc(openid);
    const exist = d ? (Array.isArray(d.list) ? d.list : []) : [];

    const m = merge(exist, incoming, deletes);
    let list = Object.keys(m.map).map(function (k) { return m.map[k]; });

    const alive = list.filter(function (r) { return !r.deleted; });
    if (alive.length > MAX_RECORDS) {
      return {
        ok: false,
        code: 'TOO_MANY',
        message: '记录超过 ' + MAX_RECORDS + ' 条，云端单文档放不下了，需要拆分存储。'
      };
    }

    list = trimTombstones(list);

    const res = await putDoc(openid, list, d);
    if (!res.conflict) {
      const u = await getUser(openid);
      if (u) {
        await db.collection(C_USERS).doc(u._id).update({
          data: { recordCount: res.count, lastSyncAt: Date.now() }
        });
      }
      return {
        ok: true,
        rev: res.rev,
        count: res.count,
        accepted: m.accepted,
        serverUpdatedAt: Date.now()
      };
    }

    last = res;
    attempt++;
  }

  return {
    ok: false,
    code: 'CONFLICT',
    message: '另一端刚刚也在改，稍后会自动重试',
    rev: last && last.rev
  };
}

async function stat(openid) {
  const d = await getDoc(openid);
  const raw = JSON.stringify(d || {});
  return {
    ok: true,
    count: d ? (d.count || 0) : 0,
    tombstone: d ? (d.list || []).filter(function (r) { return r.deleted; }).length : 0,
    bytes: Buffer.byteLength(raw, 'utf8'),
    rev: d ? (d.rev || 0) : 0,
    limit: MAX_RECORDS
  };
}

/**
 * 注销：删掉本人的数据文档 + 用户档案
 * ------------------------------------------------------------------
 * 只认 getWXContext().OPENID —— 前端传什么 openid 都不看，
 * 所以谁也没法删别人的数据。
 *
 * 云存储里的照片不在这里删：删除要逐个 fileID，而端上才知道每条记录
 * 存了哪些图，所以由小程序先删文件、再调这里。这里删失败会返回 ok:false，
 * 端上据此中止（不动机数据），避免「云端还在、本机却清了」的错乱。
 */
async function purge(openid) {
  const d = await getDoc(openid);
  let removed = 0;
  if (d) {
    await db.collection(C_RECORDS).doc(d._id).remove();
    removed = d.count || 0;
  }

  const u = await getUser(openid);
  if (u) {
    await db.collection(C_USERS).doc(u._id).remove();
  }

  return { ok: true, removed: removed };
}

exports.main = async function (event) {
  const ctx = cloud.getWXContext();
  const openid = ctx.OPENID;
  if (!openid) {
    return { ok: false, code: 'NO_OPENID', message: '拿不到微信身份，请在真机或开发者工具内调用' };
  }

  const action = event.action || 'login';
  try {
    if (action === 'login') return await login(openid);
        if (action === 'pull') return await pull(openid);
    if (action === 'push') return await push(openid, event.list, event.deletes, event.rev);
    if (action === 'stat') return await stat(openid);
    if (action === 'purge') return await purge(openid);
    return { ok: false, code: 'BAD_ACTION', message: '不认识的动作：' + action };
  } catch (e) {
    console.error('[user]', action, e);
    if (e && /collection not exists/i.test(String(e.message || e))) {
      return {
        ok: false,
        code: 'NO_COLLECTION',
        message: '数据库集合还没建：请按 DEPLOY.md 建 users / records 两个集合'
      };
    }
    return { ok: false, code: 'SERVER', message: String((e && e.message) || e) };
  }
};
