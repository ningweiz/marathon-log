/**
 * 账号页 / 账号卡回归测试
 * ------------------------------------------------------------------
 * 手机号整套拆掉之后，验证这四件事没坏：
 *   1. 身份状态里不再有 phone / phoneVerified
 *   2. 账号页在没有云开发时能正常渲染「本地账本」形态
 *   3. 账号页在配了云开发但连不上时给出错误并保留重试
 *   4. 「我的」账号卡的文案与可点击区域正确
 * 运行：node tools/test-account.js
 * ------------------------------------------------------------------
 */
const path = require('path');

// ---------- wx 模拟 ----------
const S = {};
const nav = [];

global.wx = {
  getStorageSync: function (k) { return S[k] === undefined ? '' : S[k]; },
  setStorageSync: function (k, v) { S[k] = JSON.parse(JSON.stringify(v)); },
  removeStorageSync: function (k) { delete S[k]; },
  showToast: function () {},
  showModal: function () {},
  hideLoading: function () {},
  showLoading: function () {},
  navigateTo: function (o) { nav.push(o.url); },
  navigateBack: function () {},
  switchTab: function () {},
  getClipboardData: function (o) { if (o && o.success) o.success({ data: '' }); }
};

global.getApp = function () {
  return { globalData: {}, touch: function () {}, onAuthChange: function () {} };
};

let page = null;
global.Page = function (o) { page = o; };

function loadPage(rel) {
  page = null;
  delete require.cache[require.resolve(rel)];
  require(rel);
  const p = page;
  p.data = JSON.parse(JSON.stringify(p.data));
  p.setData = function (o, cb) {
    Object.keys(o).forEach(function (k) { p.data[k] = o[k]; });
    if (typeof cb === 'function') cb.call(p);
  };
  return p;
}

let pass = 0;
let fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; console.log('  ❌ ' + name + (extra ? '  → ' + extra : '')); }
}

const root = path.join(__dirname, '..', 'miniprogram');
const config = require(path.join(root, 'config.js'));
const authPath = path.join(root, 'utils/auth.js');
const auth = require(authPath);

(async function () {

  // ================= 1. 身份状态没有手机号 =================
  console.log('\n== 1. 身份状态');
  const snap = auth.snapshot();
  check('snapshot 不含 phone', !('phone' in snap), Object.keys(snap).join(','));
  check('snapshot 不含 phoneVerified', !('phoneVerified' in snap));
  check('auth 没有 sendCode', typeof auth.sendCode === 'undefined');
  check('auth 没有 bindPhone', typeof auth.bindPhone === 'undefined');
  check('auth 没有 maskPhone', typeof auth.maskPhone === 'undefined');
  check('shortId 打码正确', auth.shortId('o8KdWx9aBcDeF3fQa') === 'o8Kd****3fQa', auth.shortId('o8KdWx9aBcDeF3fQa'));
  check('shortId 对空值返回空', auth.shortId('') === '');

  // ================= 2. 没配云开发：账号页 =================
  console.log('\n== 2. 账号页（没配云开发）');
  config.CLOUD_ENV = '';
  await auth.init();
  const login = loadPage(path.join(root, 'pages/login/login.js'));
  login.onLoad({});
  check('cloudOn=false', login.data.cloudOn === false);
  check('loggedIn=false', login.data.loggedIn === false);
  check('本机记录数 0', login.data.localCount === 0, String(login.data.localCount));
  check('账号标识为空', login.data.uidText === '');
  check('booting 已结束', login.data.booting === false);
  check('本地模式不给错误', login.data.errText === '');

  // ================= 3. 配了云开发但连不上 =================
  console.log('\n== 3. 账号页（配了云但连不上）');
  config.CLOUD_ENV = 'test-env-not-exist';
  delete require.cache[require.resolve(path.join(root, 'utils/cloud.js'))];
  delete require.cache[require.resolve(authPath)];
  const auth2 = require(authPath);
  await auth2.init();
  const login2 = loadPage(path.join(root, 'pages/login/login.js'));
  login2.onLoad({});
  check('cloudOn=true', login2.data.cloudOn === true);
  check('未登录', login2.data.loggedIn === false);
  check('给出错误提示', !!login2.data.errText, login2.data.errText);

  // ================= 4. 「我的」账号卡 =================
  console.log('\n== 4. 我的页账号卡');
  config.CLOUD_ENV = '';
  delete require.cache[require.resolve(authPath)];
  const me = loadPage(path.join(root, 'pages/me/me.js'));
  me.refresh();
  check('stateText=本地模式', me.data.acct.stateText === '本地模式', me.data.acct.stateText);
  check('idText=本地账本', me.data.acct.idText === '本地账本', me.data.acct.idText);
  check('tone=gray', me.data.acct.tone === 'gray');
  check('syncable=false（没云端时不能清缓存）', me.data.acct.syncable === false);
  check('账号卡不含 phoneVerified 字段', !('phoneVerified' in me.data.acct));

  // ================= 5. 首次进入绑定微信 =================
  console.log('\n== 5. 首次绑定微信');
  Object.keys(S).forEach(function (k) { delete S[k]; });
  config.CLOUD_ENV = '';
  delete require.cache[require.resolve(authPath)];
  const auth3 = require(authPath);

  check('新用户需要绑定', auth3.needBind() === true);
  check('新用户 isBound=false', auth3.isBound() === false);
  const bindLocal = await auth3.bindWechat();
  check('没有云开发时 bindWechat 返回 LOCAL', bindLocal.ok === false && bindLocal.code === 'LOCAL', JSON.stringify(bindLocal));
  check('本地模式下不写绑定标记', auth3.needBind() === true);

  auth3.skipBind();
  check('选了先不登录后不再拦人', auth3.needBind() === false);
  check('snapshot 标出「跳过绑定」', auth3.snapshot().bindSkipped === true);
  check('跳过不等于已绑定', auth3.snapshot().bound === false);

  S['marathon_bound_v1'] = '1';
  check('绑定后 isBound=true', auth3.isBound() === true);
  check('snapshot.bound=true', auth3.snapshot().bound === true);
  check('绑定后不再要求绑定', auth3.needBind() === false);

  const loginPage = loadPage(path.join(root, 'pages/login/login.js'));
  loginPage.onLoad({ scene: 'me' });
  check('账号页不再有「首启整屏绑定」形态', !('firstMode' in loginPage.data));
  check('auth 不再有写操作登录闸门', typeof auth3.requireLogin === 'undefined');
  check('auth 不再有身份页计数器', typeof auth3.needIntro === 'undefined');

  // ================= 5.5 添加赛事时才提醒登录 =================
  console.log('\n== 5.5 添加赛事页的登录提示');
  const store = require(path.join(root, 'utils/store.js'));
  store.init([]);
  config.CLOUD_ENV = 'test-env-not-exist';
  delete S['marathon_bound_v1'];
  delete S['marathon_auth_v1'];

  const editPath = path.join(root, 'pages/record-edit/record-edit.js');

  const editNew = loadPage(editPath);
  editNew.onLoad({});
  check('没登录 + 没做过选择 → 显示登录提示', editNew.data.loginHint === true);

  editNew.onLoginLater();
  check('点「先不用」后提示立刻消失', editNew.data.loginHint === false);
  check('点「先不用」记成 skip', auth3.needBind() === false);
  check('点了「先不用」会记下时间戳', Number(S['marathon_bind_skip_at_v1'] || 0) > 0);

  const editAgain = loadPage(editPath);
  editAgain.onLoad({});
  check('选过「先不用」后再进添加页不再提示', editAgain.data.loginHint === false);

  // 静默期只有 7 天：过期后在添加页再温和提一次（不是永久闭嘴）
  S['marathon_bind_skip_at_v1'] = Date.now() - 8 * 24 * 60 * 60 * 1000;
  check('静默期过后 needBind 回到 true', auth3.needBind() === true);
  const editQuietOver = loadPage(editPath);
  editQuietOver.onLoad({});
  check('静默期过后再进添加页会重新提示', editQuietOver.data.loginHint === true);

  // 底部登录弹层：跟提示条同一条链路，点「先不用」两边一起收
  check('弹层初始收起', editQuietOver.data.loginSheet === false);
  editQuietOver.setData({ loginSheet: true });
  editQuietOver.onLoginSheetClose();
  check('点遮罩只收弹层，提示条还在', editQuietOver.data.loginSheet === false && editQuietOver.data.loginHint === true);
  editQuietOver.setData({ loginSheet: true });
  editQuietOver.onLoginSheetLater();
  check('弹层「先不用」= 收弹层 + 收提示条 + 记静默', editQuietOver.data.loginSheet === false && editQuietOver.data.loginHint === false && auth3.needBind() === false);

  // 老数据只有 skip 没有时间戳 → 当作早就过期
  delete S['marathon_bind_skip_at_v1'];
  check('老 skip 数据（无时间戳）仍会重新提示', auth3.needBind() === true);

  // 「已登录」= 内存里 loggedIn 为真（真机上由启动自动登录置位）
  S['marathon_bound_v1'] = '1';
  auth3.state.loggedIn = true;
  auth3.state.openid = 'oTEST';
  const editBound = loadPage(editPath);
  editBound.onLoad({});
  check('登录过之后不再提示', editBound.data.loginHint === false);
  // 登录态丢了（自动登录失败 / 清缓存）但绑定过 → 提示条必须回来
  auth3.state.loggedIn = false;
  check('绑定过但当前未登录 → shouldPromptLogin=true', auth3.shouldPromptLogin() === true);
  const editStale = loadPage(editPath);
  editStale.onLoad({});
  check('绑定过但登录态丢了仍会提示', editStale.data.loginHint === true);

  // 编辑老记录不该被推销登录
  delete S['marathon_bound_v1'];
  store.save({
    id: 'e1', date: '2024-01-01', raceName: '测试马拉松', type: 'full',
    distance: 42.195, chipTime: 13000, createdAt: Date.now(), updatedAt: Date.now(), isSeed: false
  });
  const editOld = loadPage(editPath);
  editOld.onLoad({ id: 'e1' });
  check('编辑老记录不弹登录提示', editOld.data.loginHint === false);

  // 没配云开发时提不出意义，不显示
  config.CLOUD_ENV = '';
  delete S['marathon_bound_v1'];
  const editLocal = loadPage(editPath);
  editLocal.onLoad({});
  check('没云端就不提示登录', editLocal.data.loginHint === false);

  // ================= 6. 源码级检查 =================
  console.log('\n== 6. 源码残留');
  const fs = require('fs');
  const userFn = fs.readFileSync(path.join(__dirname, '..', 'cloudfunctions/user/index.js'), 'utf8');
  check('云函数没有 bindPhone', userFn.indexOf('bindPhone') < 0);
  check('云函数没有 sms_codes', userFn.indexOf('sms_codes') < 0);
  check('云函数不返回手机号字段', userFn.indexOf('phoneVerified') < 0);
  check('sms 云函数目录已删除', !fs.existsSync(path.join(__dirname, '..', 'cloudfunctions/sms')));

  const iconFile = path.join(root, 'styles/icons.wxss');
  check('图标样式已生成', fs.existsSync(iconFile));

  console.log('\n' + (fail ? '❌ 失败' : '全部通过 ✅') + '  通过 ' + pass + ' / 失败 ' + fail);
  process.exit(fail ? 1 : 0);
})();
