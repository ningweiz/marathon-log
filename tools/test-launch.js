/**
 * 上线合规与兜底测试
 * ------------------------------------------------------------------
 * 这一组守的不是功能，是「能不能过审、出了事能不能查」：
 *
 *  1. 隐私授权：调相册 / 选文件 / 剪贴板 / 存相册之前，必须过 privacy.ensure()
 *     （漏一个，真机就 errno 112，用户点「加照片」没反应）
 *  2. 全局兜底：app.js 得有 onError / onUnhandledRejection / onPageNotFound
 *  3. 诊断信息：错误能记下来、能拼成一段可复制的文本、只留最近 20 条
 *  4. 别把开发说明写进用户能看见的地方（比如「把模板 ID 填进 config.js」）
 * ------------------------------------------------------------------
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'miniprogram');
const read = function (p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); };

// ---------- mock wx ----------
let box = {};
let privacyMode = 'agree'; // agree | deny | cancel | noconfig | unsupported
global.wx = {
  getStorageSync: function (k) { return box[k]; },
  setStorageSync: function (k, v) { box[k] = v; },
  removeStorageSync: function (k) { delete box[k]; },
  getAppBaseInfo: function () { return { SDKVersion: '3.5.5' }; },
  getDeviceInfo: function () { return { brand: 'Apple', model: 'iPhone 14', system: 'iOS 17.0', platform: 'ios' }; },
  getAccountInfoSync: function () { return { miniProgram: { version: '1.0.0', envVersion: 'release' } }; },
  requirePrivacyAuthorize: function (o) {
    if (privacyMode === 'agree') { o.success && o.success({}); return; }
    if (privacyMode === 'deny') { o.fail && o.fail({ errMsg: 'requirePrivacyAuthorize:fail privacy permission is not authorized' }); return; }
    // 用户点「取消」——最常见的拒绝姿势，errMsg 里没有 deny 字样
    if (privacyMode === 'cancel') { o.fail && o.fail({ errMsg: 'requirePrivacyAuthorize:fail cancel' }); return; }
    if (privacyMode === 'noconfig') { o.fail && o.fail({ errMsg: 'requirePrivacyAuthorize:fail api scope is not declared in the privacy agreement' }); return; }
    o.fail && o.fail({ errMsg: 'unknown' });
  },
  showToast: function () { }
};
global.getCurrentPages = function () { return [{ route: 'pages/record-detail/record-detail' }]; };

const privacy = require('../miniprogram/utils/privacy');
const diag = require('../miniprogram/utils/diag');

let pass = 0, fail = 0;
function check(n, c, d) {
  if (c) { pass++; console.log('  ✅ ' + n); }
  else { fail++; console.log('  ❌ ' + n + (d !== undefined ? ' → ' + d : '')); }
}

(async function () {
  console.log('\n【隐私授权 ensure()】');
  check('导出 supported / ensure / openContract',
    typeof privacy.supported === 'function' && typeof privacy.ensure === 'function' && typeof privacy.openContract === 'function');

  privacyMode = 'agree';
  check('用户同意 → 放行', (await privacy.ensure()) === true);

  privacyMode = 'deny';
  check('用户拒绝 → 拦住（false）', (await privacy.ensure()) === false);

  privacyMode = 'cancel';
  check('用户点取消 → 也算拒绝（false）', (await privacy.ensure()) === false,
    'cancel 是最常见的拒绝姿势，errMsg 里没有 deny 字样，不能被当成配置问题放行');

  privacyMode = 'noconfig';
  check('后台没配指引 → 放行，不把功能锁死', (await privacy.ensure()) === true,
    '否则用户会看到永远点不通的提示');

  const origin = wx.requirePrivacyAuthorize;
  delete wx.requirePrivacyAuthorize;
  check('老基础库没有这个 API → 放行', (await privacy.ensure()) === true);
  wx.requirePrivacyAuthorize = origin;

  console.log('\n【调用点都过闸】');
  // 用带左括号的形式匹配「真的调用」，避免把 if (!wx.chooseMedia) 这种特性检测算进来
  const calls = [
    ['utils/media.js', 'wx.chooseMedia({', 1],
    ['utils/ocr.js', 'wx.chooseMedia({', 1],
    ['pages/import/import.js', 'wx.getClipboardData({', 1],
    ['pages/import/import.js', 'wx.chooseMessageFile({', 1],
    ['pages/badges/badges.js', 'wx.saveImageToPhotosAlbum({', 1],
    ['pages/me/me.js', 'wx.setClipboardData({', 1]
  ];
  calls.forEach(function (c) {
    const src = read(c[0]);
    const n = src.split(c[1]).length - 1;
    check(c[0] + ' 里 ' + c[1].replace('({', '') + ' 调用 ' + c[2] + ' 处（现 ' + n + ' 处）', n === c[2], n);
  });
  // 剪贴板统一走 clipCopy 兜底（带 fail 提示），别再各写一份裸调用
  const meSrc = read('pages/me/me.js');
  check('me.js 三处复制都走 clipCopy（带失败兜底）', (meSrc.match(/clipCopy\(/g) || []).length >= 4,
    '定义 1 处 + 调用 3 处，现 ' + (meSrc.match(/clipCopy\(/g) || []).length + ' 处');
  check('clipCopy 里有 fail 处理（隐私没配置时要把话说清）',
    /clipCopy[\s\S]*?fail:\s*function/.test(meSrc));

  // ensure 必须出现在第一次真调用之前
  ['utils/media.js', 'utils/ocr.js', 'pages/import/import.js', 'pages/badges/badges.js'].forEach(function (f) {
    const src = read(f);
    const iEnsure = src.indexOf('privacy.ensure');
    const iCall = Math.min.apply(null, ['wx.chooseMedia({', 'wx.getClipboardData({', 'wx.chooseMessageFile({', 'wx.saveImageToPhotosAlbum({']
      .map(function (k) { return src.indexOf(k) < 0 ? 1e9 : src.indexOf(k); }));
    check(f + ' 的 privacy.ensure 在接口调用之前', iEnsure >= 0 && iEnsure < iCall, iEnsure + ' vs ' + iCall);
  });

  console.log('\n【app.json / 全局兜底】');
  let appJson = {};
  try { appJson = JSON.parse(read('app.json')); } catch (e) { }
  check('app.json 开了 __usePrivacyCheck__', appJson.__usePrivacyCheck__ === true);

  const app = read('app.js');
  check('有 onError', /onError\s*\(/.test(app));
  check('有 onUnhandledRejection', /onUnhandledRejection\s*\(/.test(app));
  check('有 onPageNotFound（且回首页，不死在白屏）', (function () {
    const i = app.indexOf('onPageNotFound');
    if (i < 0) return false;
    const body = app.slice(i, i + 220);
    return body.indexOf('reLaunch') >= 0;
  })());
  check('app.js 引了 diag', /require\('\.\/utils\/diag'\)/.test(app));

  console.log('\n【诊断文本】');
  diag.clear();
  check('没错误时写「最近错误：无」', diag.text({}).indexOf('最近错误：无') > 0);

  diag.record('error', 'Cannot read property time of undefined');
  diag.record('rejection', { message: 'promise 挂了' });
  let txt = diag.text({ cloud: true, login: '已绑定微信', count: 12 });
  check('含版本与基础库', txt.indexOf('1.0.0') > 0 && txt.indexOf('3.5.5') > 0);
  check('含机型', txt.indexOf('iPhone 14') > 0);
  check('含当时页面', txt.indexOf('pages/record-detail/record-detail') > 0);
  check('含两条错误', diag.list().length === 2 && txt.indexOf('最近错误（2）') > 0);
  check('错误内容进文本', txt.indexOf('Cannot read property time') > 0);
  check('状态行带上云端与记录数', txt.indexOf('记录 12 条') > 0);

  for (let i = 0; i < 30; i++) diag.record('error', 'e' + i);
  check('只留最近 20 条（不然越攒越大）', diag.list().length === 20, diag.list().length);
  check('最新的在最前', diag.list()[0].msg === 'e29', diag.list()[0].msg);

  diag.clear();
  check('clear 能清干净', diag.list().length === 0);

  console.log('\n【别把开发说明写给用户】');
  const tw = read('pages/target/target.wxml');
  const iBlock = tw.indexOf('remindTmplOk');
  const iRemind = tw.indexOf('class="tremind"');
  check('提醒开关在 remindTmplOk 条件内（没配模板就不显示）', iBlock >= 0 && iBlock < iRemind && tw.indexOf('wx:if="{{remindTmplOk}}"') >= 0);
  check('target.wxml 不再出现「后台配置订阅消息模板」', tw.indexOf('配置订阅消息模板') < 0);

  const tj = read('pages/target/target.js');
  check('target.js 不再让用户去改 config.js', tj.indexOf('填进 config.js') < 0);

  console.log('\n【弹窗按钮文字 ≤ 4 个汉字】');
  // wx.showModal 的 confirmText/cancelText 官方限制 4 个字符，超长真机上弹窗
  // 直接创建失败且无提示——「清除本机缓存点了没反应」就是这个坑。
  // 这里扫所有页面/工具脚本里的字面量，超一个字就红。
  const RE = /(confirmText|cancelText)\s*:\s*'([^']*)'/g;
  let modalBad = 0;
  (function walk(d) {
    fs.readdirSync(d, { withFileTypes: true }).forEach(function (e) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); return; }
      if (!e.name.endsWith('.js')) return;
      const src = fs.readFileSync(p, 'utf8');
      let m;
      while ((m = RE.exec(src)) !== null) {
        if (m[2].length > 4) {
          modalBad++;
          console.log('  ⚠️ ' + path.relative(ROOT, p) + ' 里 ' + m[1] + " '" + m[2] + "' 有 " + m[2].length + ' 个字');
        }
      }
    });
  })(ROOT);
  check('所有 confirmText/cancelText 都不超过 4 个字', modalBad === 0, modalBad + ' 处超限');

  console.log('\n【云函数超时】');
  const cf = path.join(__dirname, '..', 'cloudfunctions', 'user', 'config.json');
  let cfOk = false;
  try { cfOk = JSON.parse(fs.readFileSync(cf, 'utf8')).timeout >= 10; } catch (e) { cfOk = false; }
  check('user 云函数 timeout ≥ 10 秒（全量推列表够跑）', cfOk);

  console.log('\n结果：通过 ' + pass + ' / 失败 ' + fail + '  共 ' + (pass + fail) + ' 项');
  if (fail) process.exit(1);
})();
