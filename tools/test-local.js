/**
 * 降级测试：没配云开发环境时，一切照常，只是不上云
 */
const storage = {};
global.wx = {
  getStorageSync: function (k) { return storage[k] === undefined ? '' : JSON.parse(JSON.stringify(storage[k])); },
  setStorageSync: function (k, v) { storage[k] = JSON.parse(JSON.stringify(v)); },
  removeStorageSync: function (k) { delete storage[k]; },
  showToast: function () { },
  showModal: function () { },
  navigateTo: function (o) { console.log('  ⚠ 不该跳登录页，却跳了：' + o.url); }
};
global.getApp = function () { return { globalData: {}, touch: function () { }, onAuthChange: function () { } }; };

const config = require('../miniprogram/config');
config.CLOUD_ENV = '';

const store = require('../miniprogram/utils/store');
const sync = require('../miniprogram/utils/sync');
const auth = require('../miniprogram/utils/auth');

let pass = 0, fail = 0;
function check(n, c, d) {
  if (c) { pass++; console.log('  ✅ ' + n); }
  else { fail++; console.log('  ❌ ' + n + (d ? ' → ' + d : '')); }
}

(async function () {
  console.log('\n=== 没配云开发时的行为 ===');

  const st = await auth.init();
  check('识别为未开通云端', st.cloudEnabled === false);
  check('不阻塞启动，立刻 ready', st.ready === true);
  check('不当成已登录', st.loggedIn === false);

  store.init([]);
  store.save({
    id: 'x1', date: '2024-01-01', raceName: '测试马拉松', type: 'full',
    distance: 42.195, chipTime: 12000, createdAt: Date.now(), updatedAt: Date.now(), isSeed: false
  });
  check('保存照常可用', store.all().length === 1);
  check('同步引擎不启用', sync.enabled() === false);

  // 写操作不再需要登录：闸门整套拆了，保存直接落本机
  check('没有登录闸门了', typeof auth.requireLogin === 'undefined');
  check('也没有身份页计数器了', typeof auth.needIntro === 'undefined');

  const r1 = await sync.push();
  check('推送静默跳过，不报错', r1.ok === false && r1.code === 'SKIP');

  const r2 = await sync.pull();
  check('拉取也静默跳过', r2.ok === false && r2.code === 'SKIP');

  const c = sync.clearLocalCache();
  check('清缓存仍可用（本地模式下的确会清空）', c.ok === true && store.all().length === 0);

  store.init([]);
  check('清完不会又自动灌示例', store.all().length === 0);

  console.log('\n' + (fail === 0 ? '全部通过 ✅' : '有失败 ❌') + '  通过 ' + pass + ' / 失败 ' + fail + '\n');
  process.exit(fail === 0 ? 0 : 1);
})();
