/**
 * 同步逻辑回归测试（不需要联网，不连云开发）
 * ------------------------------------------------------------------
 * 用一个内存对象扮演云端，把最容易出错的三条路径跑通：
 *   1. 本机写入 → 自动上传 → 换设备拉回来
 *   2. 删除用墓碑同步，不会「删了又从云端长回来」
 *   3. 清掉本机缓存后，能从云端完整恢复
 * 运行：node tools/test-sync.js
 * ------------------------------------------------------------------
 */

// ---------- 1. 内存里的「云」 ----------
const cloudDb = { list: [], rev: 0 };
const calls = [];
let pushShouldFail = false;   // 打开后 push 一律失败，模拟网络/环境故障

function mockUser(data) {
  const action = data.action || 'login';

  if (action === 'login') {
    return { ok: true, openid: 'o_test_user', user: { createdAt: Date.now(), recordCount: 0 } };
  }

  if (action === 'pull') {
    if (pushShouldFail) return { ok: false, code: 'SERVER', message: '模拟故障' };
    return {
      ok: true,
      list: JSON.parse(JSON.stringify(cloudDb.list)),
      rev: cloudDb.rev,
      count: cloudDb.list.filter(function (r) { return !r.deleted; }).length,
      updatedAt: Date.now()
    };
  }

  if (action === 'push') {
    if (pushShouldFail) return { ok: false, code: 'SERVER', message: '模拟故障：云端暂时不可用' };
    const map = {};
    cloudDb.list.forEach(function (r) { map[r.clientId] = r; });

    let accepted = 0;
    (data.list || []).forEach(function (r) {
      if (!r || !r.clientId) return;
      const old = map[r.clientId];
      if (!old || (r.updatedAt || 0) >= (old.updatedAt || 0)) {
        map[r.clientId] = Object.assign({}, r, { deleted: false });
        accepted++;
      }
    });

    (data.deletes || []).forEach(function (id) {
      if (map[id]) map[id] = Object.assign({}, map[id], { deleted: true, updatedAt: Date.now() });
    });

    cloudDb.list = Object.keys(map).map(function (k) { return map[k]; });
    cloudDb.rev++;

    return {
      ok: true,
      rev: cloudDb.rev,
      count: cloudDb.list.filter(function (r) { return !r.deleted; }).length,
      accepted: accepted
    };
  }

  if (action === 'stat') {
    return { ok: true, count: cloudDb.list.filter(function (r) { return !r.deleted; }).length, bytes: 0, rev: cloudDb.rev, limit: 1200 };
  }

  return { ok: false, code: 'BAD_ACTION', message: action };
}

// ---------- 2. 最小 wx 环境 ----------
const storage = {};
let navUrl = '';

global.wx = {
  getStorageSync: function (k) { return storage[k] === undefined ? '' : JSON.parse(JSON.stringify(storage[k])); },
  setStorageSync: function (k, v) { storage[k] = JSON.parse(JSON.stringify(v)); },
  removeStorageSync: function (k) { delete storage[k]; },
  cloud: {
    init: function () { },
    callFunction: function (opt) {
      const name = opt.name;
      const data = opt.data || {};
      calls.push(name + ':' + (data.action || ''));
      // 异步回调，模拟真实网络时序
      setTimeout(function () {
        try {
          const result = name === 'user' ? mockUser(data) : { ok: false, code: 'NO_FUNCTION', message: name };
          opt.success({ result: result });
        } catch (e) {
          opt.fail({ errMsg: 'callFunction:fail ' + e.message });
        }
      }, 0);
    }
  },
  navigateTo: function (o) { navUrl = o.url; if (o.success) o.success(); },
  navigateBack: function () { },
  showToast: function () { },
  showModal: function () { }
};

global.getApp = function () {
  return { globalData: {}, touch: function () { }, onAuthChange: function () { } };
};

// ---------- 3. 打开云端开关 ----------
const config = require('../miniprogram/config');
config.CLOUD_ENV = 'test-env-0001';

const store = require('../miniprogram/utils/store');
const sync = require('../miniprogram/utils/sync');
const auth = require('../miniprogram/utils/auth');

function tick(ms) {
  return new Promise(function (r) { setTimeout(r, ms || 60); });
}

function rec(id, date, name, time) {
  return {
    id: id,
    date: date,
    raceName: name,
    city: '北京',
    type: 'full',
    distance: 42.195,
    chipTime: time,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isSeed: false
  };
}

let pass = 0;
let fail = 0;

function check(name, cond, detail) {
  if (cond) {
    pass++;
    console.log('  ✅ ' + name);
  } else {
    fail++;
    console.log('  ❌ ' + name + (detail ? '  → ' + detail : ''));
  }
}

async function main() {
  console.log('\n=== ① 云端身份 ===');
  const st = await auth.init();
  await tick();
  check('静默拿到微信身份', st.loggedIn === true, JSON.stringify(st));
  check('识别为云端模式', auth.isCloud() === true);

  console.log('\n=== ② 本机写入自动上传 ===');
  store.save(rec('r1', '2024-03-24', '无锡马拉松', 10435));
  store.save(rec('r2', '2024-11-03', '北京马拉松', 10692));
  store.save(rec('r3', '2025-04-20', '上海半程马拉松', 5100));
  check('本机 3 条', store.all().length === 3);
  check('写入后标记为待同步', sync.status().dirty === true);

  await sync.push();
  await tick();
  check('云端收到 3 条', cloudDb.list.filter(function (r) { return !r.deleted; }).length === 3);
  check('上传后清除待同步标记', sync.status().dirty === false);
  // 真机教训：这个数字以前只在登录那一刻定死，推完也不动，看起来就像「没同步上」
  check('推送成功后云端条数实时回写', auth.state.cloudCount === 3, '实际 ' + auth.state.cloudCount);

  console.log('\n=== ③ 换一台手机（模拟云端多出一条）===');
  cloudDb.list.push({
    clientId: 'r9', date: '2026-03-22', raceName: '重庆马拉松', city: '重庆',
    type: 'full', distance: 42.195, chipTime: 10724, createdAt: Date.now(), updatedAt: Date.now(), deleted: false
  });
  const pulled = await sync.pull();
  check('拉回新增 1 条', pulled.added === 1, JSON.stringify(pulled));
  check('本机变成 4 条', store.all().length === 4);

  console.log('\n=== ④ 删除不复活 ===');
  store.remove('r2');
  check('本机剩 3 条', store.all().length === 3);
  check('删除进入待同步队列', sync.pendingDeletes().length === 1);

  await sync.push();
  await tick();
  check('云端也删掉了（剩 3 条）', cloudDb.list.filter(function (r) { return !r.deleted; }).length === 3);
  check('云端保留墓碑', cloudDb.list.filter(function (r) { return r.deleted; }).length === 1);

  const afterDel = await sync.pull();
  check('再拉一次不会复活', store.all().length === 3, '实际 ' + store.all().length);
  check('本次拉取无新增', afterDel.added === 0);

  console.log('\n=== ⑤ 清掉本机缓存再从云端恢复 ===');
  sync.clearLocalCache();
  check('本机缓存已清空', store.all().length === 0);

  const restored = await sync.pull();
  check('从云端恢复 3 条', store.all().length === 3, JSON.stringify(restored));
  // 第 ④ 步删掉的是 r2 北京马拉松，所以恢复后应该是这三场
  check('恢复的赛事名正确', store.all().map(function (r) { return r.raceName; }).sort().join(',') ===
    '上海半程马拉松,无锡马拉松,重庆马拉松', store.all().map(function (r) { return r.raceName; }).join(','));
  check('恢复后字段完整（成绩没丢）', store.all().every(function (r) { return r.chipTime > 0 && r.date; }));

  console.log('\n=== ⑥ 冲突：两端都改同一条 ===');
  const local = store.get('r1');
  store.save(Object.assign({}, local, { chipTime: 9999, updatedAt: Date.now() + 5000 }));
  // 云端那条故意设成更早的更新时间
  cloudDb.list.forEach(function (r) {
    if (r.clientId === 'r1') { r.chipTime = 8888; r.updatedAt = 1; }
  });
  await sync.pull();
  check('新的一方赢（本机 9999 保留）', store.get('r1').chipTime === 9999, '实际 ' + store.get('r1').chipTime);

  console.log('\n=== ⑦ 上传途中又记一场（竞态）===');
  // push 出发时抓的是当时的快照，这之后写入的记录不在这次请求里。
  // 如果回来就把 dirty 清掉，这条记录要等下次启动才上云 —— 换手机正好卡在这个窗口就丢了。
  const inflight = sync.push();
  store.save(Object.assign(rec('r11', '2026-04-12', '武汉马拉松', 10900), {
    raceGrade: 'A',
    photos: ['cloud://demo.abc/cert/r11/1.jpg', 'cloud://demo.abc/cert/r11/2.jpg']
  }));
  check('新写入立刻标记待同步', sync.status().dirty === true);
  await inflight;
  check('旧快照推成功后 dirty 不被清掉', sync.status().dirty === true,
    '实际 dirty=' + sync.status().dirty);
  await tick(1100); // 等 250ms 防抖那一跳把补推跑完
  check('自动补推：云端有这场武汉马拉松', cloudDb.list.some(function (r) {
    return r.clientId === 'r11' && !r.deleted;
  }), '云端 ' + cloudDb.list.length + ' 条');
  check('补推成功后 dirty 归零', sync.status().dirty === false);
  check('赛事等级跟着上云（raceGrade 在白名单里）', (function () {
    const r = cloudDb.list.filter(function (x) { return x.clientId === 'r11'; })[0];
    return !!r && r.raceGrade === 'A';
  })(), JSON.stringify(cloudDb.list.filter(function (x) { return x.clientId === 'r11'; })[0]));
  check('证书照片地址跟着上云（换手机能看回照片）', (function () {
    const r = cloudDb.list.filter(function (x) { return x.clientId === 'r11'; })[0];
    return !!r && Array.isArray(r.photos) && r.photos.length === 2;
  })());

  console.log('\n=== ⑧ 登录不再是写操作的前置条件 ===');
  check('auth 里没有 requireLogin（闸门已拆）', typeof auth.requireLogin === 'undefined');
  check('auth 里没有 needIntro', typeof auth.needIntro === 'undefined');
  const editSrc = require('fs').readFileSync(
    require('path').join(__dirname, '..', 'miniprogram/pages/record-edit/record-edit.js'), 'utf8');
  check('保存路径不再调 requireLogin', editSrc.indexOf('requireLogin') < 0);
  check('导入路径也不再调 requireLogin', (function () {
    const src = require('fs').readFileSync(
      require('path').join(__dirname, '..', 'miniprogram/pages/import/import.js'), 'utf8');
    return src.indexOf('requireLogin') < 0;
  })());

  console.log('\n=== ⑨ 选了「先不用」就别再拦 ===');
  auth.skipBind();
  check('刚点过「先不用」（静默期内）不再要求绑定', auth.needBind() === false);
  storage['marathon_bind_skip_at_v1'] = Date.now() - 8 * 24 * 60 * 60 * 1000;
  check('静默期过后会再温和提一次', auth.needBind() === true);
  auth.skipBind();
  auth.logout(); // 模拟「没绑定、也没登录」的本机账本用户
  check('退出后不是登录态', auth.isLoggedIn() === false);
  check('未登录也能继续保存（保存路径不依赖 gate）', editSrc.indexOf('auth.requireLogin') < 0);

  console.log('\n=== ⑩ 推送失败：留痕、可见、自动重试（真机「待同步」卡死的教训）===');
  const diag = require('../miniprogram/utils/diag');
  // ⑨ 里退出了登录，先恢复登录态（同步只在登录后跑）
  await auth.bindWechat();
  await tick();
  check('重新登录成功（同步的前置条件）', auth.isCloud() === true);
  // 把三档重试间隔改成毫秒级，不然回归要等一分半
  sync.RETRY_DELAYS.length = 0;
  sync.RETRY_DELAYS.push(30, 30, 30);

  pushShouldFail = true;
  store.save(rec('r20', '2026-05-17', '大连马拉松', 11500));
  await tick(1200); // 等 250ms 防抖把首次推送跑完（会失败），重试档也该烧完
  check('推送失败后 dirty 保持（不能假装同步成功）', sync.status().dirty === true);
  check('失败原因留在了 lastError 里（界面要显示它）', sync.status().lastError.indexOf('模拟故障') >= 0,
    sync.status().lastError);
  check('失败写进了诊断记录（复制诊断信息能看到）', diag.list().some(function (d) {
    return d.kind === 'sync' && d.msg.indexOf('模拟故障') >= 0;
  }), JSON.stringify(diag.list().slice(0, 2)));

  const stFail = sync.status();
  check('三档重试都试过（不是只试一次就放弃）', stFail.retryAttempts === 3,
    '实际 ' + stFail.retryAttempts);
  check('重试档用完后不再排新的（环境没配好时不空转）', stFail.retryScheduled === false);

  pushShouldFail = false;
  const fixed = await sync.flush();
  await tick();
  check('故障恢复后手动触发能推上去', fixed && fixed.ok === true, JSON.stringify(fixed));
  check('推送成功 dirty 归零（界面显示「已同步」）', sync.status().dirty === false);
  check('成功后重试计数归零（下次失败还能自动重试）', sync.status().retryAttempts === 0);

  // 再来一轮失败：这次不等重试烧完，故障一恢复就该自己爬起来
  // （档距 600ms：1100ms 的等待期内只会烧掉第一档，断言时必有重试排着 —— 400ms 档在机器慢时会全烧完，偶发红）
  sync.RETRY_DELAYS.length = 0;
  sync.RETRY_DELAYS.push(600, 600, 600);
  pushShouldFail = true;
  store.save(rec('r21', '2026-09-20', '太原马拉松', 11800));
  await tick(1100);
  check('第二轮失败后仍保持待同步', sync.status().dirty === true);
  check('重试已排上（不是失败一次就躺平）', sync.status().retryScheduled === true);
  pushShouldFail = false;
  await tick(800); // 等第二档 600ms 的重试自己跑
  check('重试机制自己恢复：太原马拉松上了云', cloudDb.list.some(function (r) {
    return r.clientId === 'r21' && !r.deleted;
  }));
  check('恢复后 dirty 归零', sync.status().dirty === false);

  console.log('\n=== ⑪ 调用记录 ===');
  console.log('  云端调用序列：' + calls.slice(0, 14).join(' → ') + (calls.length > 14 ? ' …' : ''));
  check('没有出现重复拉取风暴（≤ 40 次）', calls.length <= 40, '实际 ' + calls.length + ' 次');

  console.log('\n' + (fail === 0 ? '全部通过 ✅' : '有失败 ❌') + '  通过 ' + pass + ' / 失败 ' + fail + '\n');
  process.exit(fail === 0 ? 0 : 1);
}

main().catch(function (e) {
  console.error('测试崩了：', e);
  process.exit(1);
});
