/**
 * 回归测试：首启引导不能在「有数据」时挡主页
 * ------------------------------------------------------------------
 * 这条 bug 用户反馈了两轮，根因有两层，这里全部钉死：
 *
 *   A. 时序层（第 60 轮）：本机清缓存后首次打开，store 是空的，
 *      云端记录要等 auth.init → sync.reconcile 才落地。
 *      所以「这一刻本机有没有记录」不能作为唯一判据 ——
 *      启动对账还没结束时不许下结论（不先弹再收）。
 *
 *   B. 渲染层（第 64 轮）：wxml 上引导层加了 `&& !hasData`，
 *      只要有数据，无论时序怎么错都不会显示。
 *
 * 跑法：node tools/test-onboard.js
 */
const path = require('path');
const assert = require('assert');

const ONBOARD_KEY = 'marathon_onboard_v1';

// ---------- 全局 wx 桩 ----------
const mem = {};
global.wx = {
  getStorageSync: function (k) { return (k in mem) ? mem[k] : ''; },
  setStorageSync: function (k, v) { mem[k] = v; },
  getWindowInfo: function () { return { statusBarHeight: 20 }; },
  getSystemInfoSync: function () { return { statusBarHeight: 20 }; },
  getMenuButtonBoundingClientRect: function () { return { top: 20, height: 44 }; },
  showToast: function () {},
  showModal: function () {}
};

// ---------- 启动状态桩：模拟「云端对账还没跑完 / 已跑完」----------
let BOOTING = false;
let bootCbs = [];
global.getApp = function () {
  return {
    globalData: { booting: BOOTING, dataVersion: 0 },
    whenReady: function (cb) {
      if (!BOOTING) { cb(); return; }
      bootCbs.push(cb);
    },
    touch: function () {},
    onAuthChange: function () {}
  };
};
function finishBoot() {
  BOOTING = false;
  const cbs = bootCbs;
  bootCbs = [];
  cbs.forEach(function (fn) { fn(); });
}

// ---------- 加载首页（Page 桩捕获页面对象）----------
let pageObj = null;
global.Page = function (o) { pageObj = o; };
require(path.join(__dirname, '..', 'miniprogram/pages/index/index.js'));
if (!pageObj) { console.log('❌ 首页未通过 Page() 注册'); process.exit(1); }

// ---------- 控制 store.all 的返回值（模拟本机空 / 云端拉回）----------
const store = require(path.join(__dirname, '..', 'miniprogram/utils/store'));
let RECORDS = [];
store.all = function () { return RECORDS; };

// ---------- 构造一个可独立 setData 的页面实例 ----------
function makeCtx() {
  const ctx = Object.assign({}, pageObj);
  ctx.data = JSON.parse(JSON.stringify(pageObj.data));
  ctx.setData = function (patch) { Object.assign(ctx.data, patch); };
  return ctx;
}

/** 页面实例用完就清掉兜底定时器，别让测试等 1.5 秒 */
function dispose(ctx) {
  if (ctx && ctx._obTimer) {
    clearTimeout(ctx._obTimer);
    ctx._obTimer = null;
  }
}

// 一条最小有效记录（chipTime>0，触发「有记录」判定）
function validRecord() {
  return {
    id: 'seed1', date: '2025-03-15', type: 'full', chipTime: 12345, distance: 42.195,
    city: '北京', raceName: '测试马拉松', updatedAt: Date.now(), createdAt: Date.now()
  };
}

let passed = 0;
function ok(name) { passed++; console.log('  ✅ ' + name); }

try {
  /* ============ 场景一：启动已结束，本机确实空 ============ */
  BOOTING = false;
  mem[ONBOARD_KEY] = '';
  RECORDS = [];
  let ctx = makeCtx();
  ctx.onLoad();
  dispose(ctx);
  assert.strictEqual(ctx.data.showOnboard, true, '本机空 + 启动已结束 → 应弹引导');
  ok('本机空 + 启动已结束 → 弹引导');

  // 云端拉回 → app 广播 → onAppData → 收起
  RECORDS = [validRecord()];
  ctx.onAppData();
  assert.strictEqual(ctx.data.showOnboard, false, '云端拉回后引导应自动收起');
  assert.ok(mem[ONBOARD_KEY], '收起时应写入 onboard 键（避免下次再判）');
  ok('云端拉回 → onAppData → 收起并写入键');

  /* ============ 场景二：本机空但启动还没结束（关键：不许先弹） ============ */
  BOOTING = true;
  bootCbs = [];
  mem[ONBOARD_KEY] = '';
  RECORDS = [];
  let ctx2 = makeCtx();
  ctx2.onLoad();
  dispose(ctx2);
  assert.strictEqual(ctx2.data.showOnboard, false, '云端对账未结束时不应先弹引导（避免闪一下又收）');
  ok('启动未结束 → 不先弹引导');

  // 对账结束：云端也没数据 → 这时才弹
  finishBoot();
  assert.strictEqual(ctx2.data.showOnboard, true, '对账结束且确认无数据 → 才弹引导');
  ok('对账结束且无数据 → 才弹引导');

  /* ============ 场景三：启动未结束 + 云端拉回数据（最典型换机场景） ============ */
  BOOTING = true;
  bootCbs = [];
  mem[ONBOARD_KEY] = '';
  RECORDS = [];
  let ctx3 = makeCtx();
  ctx3.onLoad();
  dispose(ctx3);
  assert.strictEqual(ctx3.data.showOnboard, false, '启动中不应先弹');

  RECORDS = [validRecord()];   // 云端记录落地本机
  finishBoot();                // 对账结束，排队回调执行
  assert.strictEqual(ctx3.data.showOnboard, false, '对账结束后有数据 → 绝不显示引导');
  assert.ok(mem[ONBOARD_KEY], '有数据时应把 onboard 键补上');
  ok('换机：启动中不弹 → 云端拉回后仍不弹');

  /* ============ 场景四：本机已有记录、从没点过引导 ============ */
  BOOTING = false;
  mem[ONBOARD_KEY] = '';
  RECORDS = [validRecord()];
  let ctx4 = makeCtx();
  ctx4.onLoad();
  dispose(ctx4);
  assert.strictEqual(ctx4.data.showOnboard, false, '已经跑过的人不该被引导挡住');
  assert.ok(mem[ONBOARD_KEY], '有记录时应直接标记已看过');
  ok('已有记录 + 键没设 → 不弹并补写键');

  /* ============ 场景五：看过引导的正常用户 ============ */
  BOOTING = false;
  mem[ONBOARD_KEY] = 1;
  RECORDS = [];
  let ctx5 = makeCtx();
  ctx5.onLoad();
  dispose(ctx5);
  assert.strictEqual(ctx5.data.showOnboard, false, '看过引导的不再打扰');
  ok('看过引导 → 不再弹');

  /* ============ 场景六：wxml 兜底条件存在（渲染层最后一道闸） ============ */
  const fs = require('fs');
  const wxml = fs.readFileSync(path.join(__dirname, '..', 'miniprogram/pages/index/index.wxml'), 'utf8');
  assert.ok(/wx:if="\{\{showOnboard && !hasData\}\}"/.test(wxml),
    '引导层必须带 !hasData 兜底，否则有时序漏洞时又会挡住主页');
  ok('引导层带 !hasData 兜底（有数据永不显示）');
} catch (e) {
  console.log('  ❌ 首启引导回归 :: ' + (e && e.message));
  process.exitCode = 1;
}

console.log('\n' + (process.exitCode ? '❌ 有失败' : '✅ 全部 ' + passed + ' 项通过'));
