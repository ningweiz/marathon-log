/**
 * 照片迁移 + 分享封面 回归测试
 * ------------------------------------------------------------------
 * 这两件事都碰本机文件，出错不报错、只表现为「照片没了」「封面没生效」，
 * 靠肉眼很难发现。所以这里把关键行为钉死：
 *
 *  1. migratePhotos：跳过云文件、文件不在不删引用、上传失败不改原值、幂等
 *  2. share-cover：5:4、签名变了才重画、没有 canvas 时安静降级
 * ------------------------------------------------------------------
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'miniprogram');
const read = function (p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); };

// ---------- mock wx ----------
let box = {};
let files = {};          // 存在本机的路径（模拟 USER_DATA_PATH 里的文件）
let uploadFails = false;
let uploadCount = 0;
let exportCount = 0;
let drawTexts = [];

const gradient = { addColorStop: function () { } };

/** 画布上下文：任何方法都当空实现，只把 fillText 的文案记下来 */
function mockCtx() {
  return new Proxy({}, {
    get: function (t, k) {
      if (k === 'fillText') return function (s) { drawTexts.push(String(s)); };
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return function () { return gradient; };
      if (k in t) return t[k];
      return function () { };
    },
    set: function (t, k, v) { t[k] = v; return true; }
  });
}

global.wx = {
  env: { USER_DATA_PATH: '/user' },
  getStorageSync: function (k) { return box[k]; },
  setStorageSync: function (k, v) { box[k] = v; },
  removeStorageSync: function (k) { delete box[k]; },
  getFileSystemManager: function () {
    return {
      access: function (o) {
        if (files[o.path]) { o.success && o.success(); }
        else { o.fail && o.fail(); }
      },
      accessSync: function (p) {
        if (!files[p]) throw new Error('no such file');
      },
      copyFile: function (o) {
        files[o.destPath] = true;
        o.success && o.success();
      }
    };
  },
  cloud: {
    uploadFile: function (o) {
      uploadCount++;
      if (uploadFails) return Promise.reject(new Error('upload fail'));
      return Promise.resolve({ fileID: 'cloud://env/cert/' + o.cloudPath });
    }
  },
  createOffscreenCanvas: function (o) {
    return {
      width: o.width,
      height: o.height,
      getContext: function () { return mockCtx(); }
    };
  },
  canvasToTempFilePath: function (o) {
    exportCount++;
    o.success && o.success({ tempFilePath: '/tmp/cover.jpg' });
  },
  showToast: function () { },
  showLoading: function () { },
  hideLoading: function () { }
};

const config = require('../miniprogram/config');
const media = require('../miniprogram/utils/media');
const cover = require('../miniprogram/utils/share-cover');

let pass = 0, fail = 0;
function check(n, c, d) {
  if (c) { pass++; console.log('  ✅ ' + n); }
  else { fail++; console.log('  ❌ ' + n + (d !== undefined ? ' → ' + JSON.stringify(d) : '')); }
}

(async function () {
  /* ============================================================
   * 一、照片跨模式迁移
   * ============================================================ */
  console.log('\n【照片迁移 migratePhotos()】');

  // 1. 全是云文件
  let r = await media.migratePhotos([{ id: 'a', photos: ['cloud://env/1.jpg'] }]);
  check('全是云文件 → 一张都不传', r.ok && r.total === 0 && r.uploaded === 0, r);

  // 2. 没有 photos 字段也不能崩
  r = await media.migratePhotos([{ id: 'b' }, {}, null]);
  check('记录没有 photos 字段 → 安全跳过', r.ok && r.total === 0, r);

  // 3. 混合：2 张在、1 张不在、1 张已是云文件
  files = { '/user/a1.jpg': true, '/user/a2.jpg': true };
  uploadCount = 0;
  r = await media.migratePhotos([{
    id: 'r1',
    photos: ['/user/a1.jpg', '/user/a2.jpg', '/user/a3.jpg', 'cloud://env/keep.jpg']
  }]);

  check('上传成功 2 张', r.uploaded === 2, r.uploaded);
  check('文件不存在 1 张', r.missing === 1, r.missing);
  check('只回写这一条记录', r.changed.length === 1 && r.changed[0].id === 'r1', r.changed.length);

  const ph = (r.changed[0] || {}).photos || [];
  check('成功的两张变成 cloud:// 地址', /^cloud:\/\//.test(ph[0]) && /^cloud:\/\//.test(ph[1]), ph);
  check('找不到的那张保持原值（绝不删引用）', ph[2] === '/user/a3.jpg', ph[2]);
  check('原本就是云文件的不动', ph[3] === 'cloud://env/keep.jpg', ph[3]);
  check('照片顺序不变（下标就是顺序）', ph.length === 4, ph.length);

  // 4. 幂等：拿回写后的结果再跑一次
  const after = [{ id: 'r1', photos: ph.slice(0, 1).concat([ph[1]]) }];  // 只留两张已上云的
  r = await media.migratePhotos(after);
  check('已上云的再跑一次 → 不做任何事（幂等）', r.total === 0, r.total);

  // 5. 上传失败：不写回、不改原值
  files = { '/user/b1.jpg': true };
  uploadFails = true;
  r = await media.migratePhotos([{ id: 'r2', photos: ['/user/b1.jpg'] }]);
  check('上传失败 → uploaded 0', r.uploaded === 0, r.uploaded);
  check('上传失败 → 不回写（changed 为空）', r.changed.length === 0, r.changed.length);
  uploadFails = false;

  // 6. 没配云开发
  const env = config.CLOUD_ENV;
  config.CLOUD_ENV = '';
  r = await media.migratePhotos([{ id: 'r3', photos: ['/user/x.jpg'] }]);
  check('没配云开发 → ok:false, reason:local（不瞎传）', r.ok === false && r.reason === 'local', r);
  config.CLOUD_ENV = env;

  // 7. isLocalFile 判定
  check('isLocalFile 认本机路径', media.isLocalFile('/user/a.jpg') === true);
  check('isLocalFile 不认云 fileID', media.isLocalFile('cloud://a/b.jpg') === false);
  check('isLocalFile 空值安全', media.isLocalFile('') === false && media.isLocalFile(null) === false);

  /* ============================================================
   * 二、分享封面
   * ============================================================ */
  console.log('\n【分享封面 share-cover】');

  check('比例是 5:4（微信卡片比例）', Math.abs(cover.W / cover.H - 1.25) < 0.001, cover.W + 'x' + cover.H);

  // 初始：没有缓存
  check('还没生成时 url() 返回空串（不传 imageUrl）', cover.url() === '', cover.url());

  const noCover = cover.withCover({ title: 't', path: '/pages/index/index' });
  check('withCover 没封面时不加 imageUrl 字段', !('imageUrl' in noCover), noCover);
  check('withCover 保留原有 title / path', noCover.title === 't' && noCover.path === '/pages/index/index', noCover);

  // 有数据 → 生成
  drawTexts = [];
  exportCount = 0;
  let p = await cover.refresh({ count: 12, fullPb: '3:42:18', halfPb: '1:38:02' });
  check('生成成功拿到路径', !!p, p);
  check('确实导出过一次', exportCount === 1, exportCount);
  check('画面里写了主标题「超能跑」', drawTexts.indexOf('超能跑') >= 0, drawTexts);
  check('画面里写了场次（已跑 12 场…）', drawTexts.some(function (t) { return t.indexOf('已跑 12 场') >= 0; }), drawTexts);
  check('画面里带上了全马 PB', drawTexts.some(function (t) { return t.indexOf('3:42:18') >= 0; }), drawTexts);

  // 第二次：签名没变，不该重画
  exportCount = 0;
  await cover.refresh({ count: 12, fullPb: '3:42:18', halfPb: '1:38:02' });
  check('数据没变 → 复用缓存，不重画', exportCount === 0, exportCount);

  // 签名变了要重画
  exportCount = 0;
  await cover.refresh({ count: 13, fullPb: '3:42:18', halfPb: '1:38:02' });
  check('场次变了 → 重新生成', exportCount === 1, exportCount);

  // 有了封面之后 withCover 要带上
  const withC = cover.withCover({ title: 't', path: '/pages/index/index' });
  check('有封面时自动带 imageUrl', typeof withC.imageUrl === 'string' && withC.imageUrl.length > 0, withC.imageUrl);

  // 无数据（新用户）
  drawTexts = [];
  box = {};
  await cover.refresh({ count: 0, fullPb: '', halfPb: '' });
  check('零记录时说「记录每一场马拉松」', drawTexts.indexOf('记录每一场马拉松') >= 0, drawTexts);
  check('零记录时标题照样在', drawTexts.indexOf('超能跑') >= 0, drawTexts);

  // 降级：没有离屏 canvas 的基础库
  const canvasApi = wx.createOffscreenCanvas;
  delete wx.createOffscreenCanvas;
  box = {};
  const none = await cover.refresh({ count: 5, fullPb: '3:00:00', halfPb: '' });
  check('没有离屏 canvas → 安静返回空串（不抛错）', none === '', none);
  wx.createOffscreenCanvas = canvasApi;

  // 导不出图（部分机型 canvasToTempFilePath 对离屏实例不支持）
  const toFile = wx.canvasToTempFilePath;
  wx.canvasToTempFilePath = function (o) { o.fail && o.fail({ errMsg: 'fail' }); };
  box = {};
  const failed = await cover.refresh({ count: 7, fullPb: '', halfPb: '1:30:00' });
  check('导出失败 → 返回空串，分享退化成微信截屏', failed === '', failed);
  wx.canvasToTempFilePath = toFile;

  /* ============================================================
   * 三、接入检查（代码层面确认真的接上了）
   * ============================================================ */
  console.log('\n【接入检查】');

  const PAGES = ['index', 'records', 'stats', 'year', 'record-detail', 'badges', 'me'];
  PAGES.forEach(function (p2) {
    const src = read('pages/' + p2 + '/' + p2 + '.js');
    check(p2 + ' 的分享走了 withCover', src.indexOf('shareCover.withCover') >= 0);
  });

  // 七个页面都要 require，少一个运行时就报 undefined
  PAGES.forEach(function (p2) {
    const src = read('pages/' + p2 + '/' + p2 + '.js');
    check(p2 + ' 已 require share-cover', /require\('\.\.\/\.\.\/utils\/share-cover'\)/.test(src));
  });

  const appSrc = read('app.js');
  check('app.js 启动后刷新封面', appSrc.indexOf('refreshShareCover') >= 0 && appSrc.indexOf('setTimeout') >= 0);
  check('app.js 写操作后也会刷新（touch 里带节流）', /touch\(\)[\s\S]{0,300}_coverTimer/.test(appSrc));
  check('app.js 有启动兜底的照片补传', appSrc.indexOf('migrateLocalPhotos') >= 0);

  // 照片补传从登录页搬到了 utils/signin.js（账号页和添加赛事页共用一套）
  const signinSrc = read('utils/signin.js');
  check('一键登录后补传本机照片', signinSrc.indexOf('uploadLocalPhotos') >= 0 && signinSrc.indexOf('migratePhotos') >= 0);
  check('补传带 loading 提示（不静默卡住）', signinSrc.indexOf('showLoading') >= 0);
  const loginSrc = read('pages/login/login.js');
  check('账号页走 signin 那套（不自己写一份）', loginSrc.indexOf('signin.signIn') >= 0);
  const editSrc = read('pages/record-edit/record-edit.js');
  check('添加赛事页也用同一套登录', editSrc.indexOf('signin.signIn') >= 0);

  // 云函数白名单里必须有 photos，否则回写的 fileID 推不上去
  const cf = fs.readFileSync(path.join(__dirname, '..', 'cloudfunctions', 'user', 'index.js'), 'utf8');
  check('云函数 RECORD_FIELDS 含 photos', cf.indexOf("'photos'") >= 0 || cf.indexOf('"photos"') >= 0);

  const syncSrc = read('utils/sync.js');
  check('同步白名单 FIELDS 含 photos', syncSrc.indexOf("'photos'") >= 0);

  console.log('\n结果：通过 ' + pass + ' / 失败 ' + fail + '  共 ' + (pass + fail) + ' 项');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.log('\n测试自身出错：' + ((e && e.stack) || e));
  process.exit(1);
});
