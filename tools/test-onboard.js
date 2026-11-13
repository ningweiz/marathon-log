/**
 * 回归测试：换机 / 清缓存后打开首页，首启引导应自动收起
 * ------------------------------------------------------------------
 * 场景（对应第 60 轮修复）：
 *   用户本机清缓存（store 空）首次打开 → 弹引导；
 *   云端 reconcile 把记录拉回本机后，app 通过 broadcastData →
 *   首页 onAppData → refresh，其中的「引导补查」应自动收起引导，
 *   不再卡在引导页（此前 bug：app 只 dataVersion++，首页不刷新）。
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
  getMenuButtonBoundingClientRect: function () { return { top: 20, height: 44 }; }
};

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
  // 1) 清缓存首次打开：本机空 → 应弹引导
  mem[ONBOARD_KEY] = '';
  RECORDS = [];
  let ctx = makeCtx();
  ctx.onLoad();
  assert.strictEqual(ctx.data.showOnboard, true, '清缓存首次打开应弹引导');
  ok('清缓存打开 → showOnboard=true');

  // 2) 云端拉回记录后，app 广播 → 首页 onAppData → 应自动收起
  RECORDS = [validRecord()];
  ctx.onAppData();
  assert.strictEqual(ctx.data.showOnboard, false, '云端拉回后引导应自动收起');
  assert.ok(mem[ONBOARD_KEY], '收起时应写入 onboard 键（避免下次再判）');
  ok('云端拉回 → onAppData → showOnboard=false，并写入键');

  // 3) 边界：始终无数据时不误收起（补查不误杀正常弹窗）
  mem[ONBOARD_KEY] = '';
  RECORDS = [];
  let ctx2 = makeCtx();
  ctx2.onLoad();
  ctx2.onAppData();
  assert.strictEqual(ctx2.data.showOnboard, true, '本机始终无数据时不应收起引导');
  ok('无数据 → onAppData 不误收起');

  // 4) 全新零记录用户仍弹引导（正常路径不变）
  assert.strictEqual(ctx2.data.showOnboard, true, '全新零记录用户仍应弹引导');
  ok('全新零记录用户仍弹引导（正常路径不变）');
} catch (e) {
  console.log('  ❌ 引导自动收起回归 :: ' + (e && e.message));
  process.exitCode = 1;
}

console.log('\n' + (process.exitCode ? '❌ 有失败' : '✅ 全部 ' + passed + ' 项通过'));
