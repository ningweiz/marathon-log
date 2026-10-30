/**
 * 注销账号 + 年度海报 回归测试
 * ------------------------------------------------------------------
 * 这两件事的共同点是「错了不容易发现」：
 *   · 注销错了 → 数据没了、或者没删干净、或者下次打开示例数据又回来
 *   · 海报错了 → 图上出现 NaN、文字顶出画布、月份柱子全是 0
 *
 * 所以这里钉的是行为，不是结构：
 *  1. 顺序：云端失败就整体中止，本机一个字节都不动
 *  2. 彻底：本机 marathon_* 全清，只留公共缓存与微信绑定标记
 *  3. 不诈尸：注销后要补 markSeeded，否则示例数据会重新灌进来
 *  4. 海报：所有绘制坐标必须有限、该有的文案都在
 * 运行：node tools/test-purge.js
 * ------------------------------------------------------------------
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'miniprogram');
const read = function (p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); };

// ---------- 状态 ----------
let box = {};
let unlinked = [];
let delCalls = [];
let callArgs = [];
let cloudMode = 'ok';      // ok | fail
let drawTexts = [];

// ---------- mock 画布 ----------
const gradient = { addColorStop: function () { } };
const badNumbers = [];

function noteNum(v) {
  if (typeof v === 'number' && !isFinite(v)) badNumbers.push(v);
}

function mockCtx() {
  const store = {};
  return new Proxy(store, {
    get: function (t, k) {
      if (k === 'fillText') {
        return function (s) { drawTexts.push(String(s)); };
      }
      if (k === 'measureText') {
        return function (s) { return { width: String(s).length * 12 }; };
      }
      if (k === 'createLinearGradient' || k === 'createRadialGradient') {
        return function () {
          for (let i = 0; i < arguments.length; i++) noteNum(arguments[i]);
          return gradient;
        };
      }
      if (k in t) return t[k];
      return function () {
        for (let i = 0; i < arguments.length; i++) noteNum(arguments[i]);
      };
    },
    set: function (t, k, v) { t[k] = v; return true; }
  });
}

// ---------- mock wx ----------
global.wx = {
  env: { USER_DATA_PATH: '/user' },
  getStorageSync: function (k) { return box[k]; },
  setStorageSync: function (k, v) { box[k] = v; },
  removeStorageSync: function (k) { delete box[k]; },
  getStorageInfoSync: function () { return { keys: Object.keys(box) }; },
  getFileSystemManager: function () {
    return {
      unlink: function (o) { unlinked.push(o.filePath); o.success && o.success(); },
      access: function (o) { o.fail && o.fail(); },
      accessSync: function () { throw new Error('missing'); }
    };
  },
  cloud: {
    init: function () { },
    callFunction: function (o) {
      callArgs.push(o.data);
      if (cloudMode === 'fail') {
        o.success && o.success({ result: { ok: false, code: 'SERVER', message: '云端没删成功' } });
        return;
      }
      o.success && o.success({ result: { ok: true, removed: 3 } });
    },
    deleteFile: function (o) {
      delCalls.push(o.fileList.slice());
      o.success && o.success({
        fileList: o.fileList.map(function (id) { return { fileID: id, status: 0 }; })
      });
    }
  },
  showToast: function () { },
  showModal: function () { },
  showLoading: function () { },
  hideLoading: function () { },
  reLaunch: function () { },
  createSelectorQuery: function () {
    return {
      in: function () { return this; },
      select: function () { return this; },
      fields: function () { return this; },
      exec: function (cb) {
        cb([{ node: { width: 0, height: 0, getContext: function () { return mockCtx(); } } }]);
      }
    };
  },
  canvasToTempFilePath: function (o) { o.success && o.success({ tempFilePath: '/tmp/y.png' }); }
};

// 必须在 require 之前打开云能力，否则 account 会走「本机模式」分支
const config = require('../miniprogram/config');
config.CLOUD_ENV = 'test-env';

const account = require('../miniprogram/utils/account');
const yearPoster = require('../miniprogram/utils/year-poster');

let pass = 0, fail = 0;
function check(n, c, d) {
  if (c) { pass++; console.log('  ✅ ' + n); }
  else { fail++; console.log('  ❌ ' + n + (d !== undefined ? ' → ' + JSON.stringify(d) : '')); }
}

function seedStorage() {
  box = {};
  const many = [];
  for (let i = 0; i < 120; i++) many.push('cloud://env/cert/r' + i + '/a.jpg');

  box['marathon_records_v1'] = [
    { id: 'r1', clientId: 'r1', date: '2026-03-01', raceName: '无锡马拉松', city: '无锡',
      type: 'full', distance: 42.195, chipTime: 10800, updatedAt: 1,
      photos: ['cloud://env/cert/r1/a.jpg', '/user/cert/r1/b.jpg'] },
    { id: 'r2', clientId: 'r2', date: '2026-09-01', raceName: '杭州马拉松', city: '杭州',
      type: 'half', distance: 21.0975, chipTime: 5400, updatedAt: 2,
      photos: many }
  ];
  box['marathon_race_marks_v1'] = { wuxi: { at: 1, status: 'signed' } };
  box['marathon_target_v1'] = { raceId: 'wuxi', date: '2026-03-01' };
  box['marathon_year_goal_v1'] = 3;
  box['marathon_route_overrides_v1'] = { wuxi: { start: 'A' } };
  box['marathon_auth_v1'] = { openid: 'oABC' };
  box['marathon_intro_v1'] = 1;
  box['marathon_dirty_v1'] = 1;
  box['marathon_pending_deletes_v1'] = ['x1'];
  box['marathon_cloud_rev_v1'] = 7;
  box['marathon_share_cover_v1'] = { sig: 'a|b|c', path: '/user/cover.jpg' };
  box['marathon_diag_v1'] = [{ msg: 'boom' }];
  // 要保留的
  box['marathon_race_lib_v1'] = { version: '2026.14' };
  box['marathon_race_check_v1'] = 123;
  box['marathon_route_synced_v1'] = '2026.14';
  box['marathon_onboard_v1'] = 1;
  box['marathon_bound_v1'] = '1';
}

(async function run() {

  console.log('\n【注销：云端失败不动机数据】');
  seedStorage();
  cloudMode = 'fail';
  let err = null;
  try { await account.purgeAll(); } catch (e) { err = e; }
  check('云端失败时整条流程 reject', !!err, err && err.message);
  check('记录还在（没被清）', (box['marathon_records_v1'] || []).length === 2);
  check('没删云文件（云端都失败了，不该再动存储）', delCalls.length === 0, delCalls.length);
  check('本机照片也没删', unlinked.length === 0, unlinked.length);
  check('同步队列没被动过', box['marathon_pending_deletes_v1'].length === 1);

  console.log('\n【注销：成功路径】');
  seedStorage();
  cloudMode = 'ok';
  delCalls = []; unlinked = []; callArgs = [];
  const res = await account.purgeAll();

  check('调的是 purge 动作', callArgs.length === 1 && callArgs[0].action === 'purge', callArgs);
  check('前端不传 openid（身份只认云端上下文）', !('openid' in (callArgs[0] || {})));
  check('122 张照片全部算进结果', res.photos === 122, res.photos);
  check('云文件分批删（每批 ≤50）', delCalls.length === 3 && delCalls.every(function (g) { return g.length <= 50; }),
    delCalls.map(function (g) { return g.length; }));
  check('只删 cloud:// 开头的', delCalls.every(function (g) {
    return g.every(function (f) { return f.indexOf('cloud://') === 0; });
  }));
  check('本机照片用 unlink 删掉', unlinked.length === 1 && unlinked[0] === '/user/cert/r1/b.jpg', unlinked);

  console.log('\n【注销：本机清干净且不诈尸】');
  const left = Object.keys(box);
  check('记录键已清', !('marathon_records_v1' in box));
  check('赛事标记已清', !('marathon_race_marks_v1' in box));
  check('目标已清', !('marathon_target_v1' in box));
  check('年度目标已清', !('marathon_year_goal_v1' in box));
  check('路书覆盖已清', !('marathon_route_overrides_v1' in box));
  check('身份缓存已清', !('marathon_auth_v1' in box));
  check('同步 rev/队列已清', !('marathon_cloud_rev_v1' in box) && !('marathon_pending_deletes_v1' in box));
  check('分享封面缓存已清', !('marathon_share_cover_v1' in box));
  check('诊断日志已清', !('marathon_diag_v1' in box));

  check('赛事库缓存保留', box['marathon_race_lib_v1'] && box['marathon_race_lib_v1'].version === '2026.14');
  check('微信绑定标记保留（身份删不掉，别再弹绑定页）', box['marathon_bound_v1'] === '1');
  check('首启引导标记保留', box['marathon_onboard_v1'] === 1);

  check('补了「示例已灌过」标记（否则示例会重新出现）', box['marathon_seed_v1'] === 1, box['marathon_seed_v1']);
  check('残留键只有白名单里的', left.every(function (k) {
    return account.KEEP[k] === 1 || k === 'marathon_seed_v1';
  }), left);

  console.log('\n【注销：本机模式下也能用】');
  seedStorage();
  config.CLOUD_ENV = '';
  delCalls = []; callArgs = [];
  let localErr = null;
  try { await account.purgeAll(); } catch (e) { localErr = e; }
  check('没配云开发时不报错（只清本机）', !localErr, localErr && localErr.message);
  check('没调云函数', callArgs.length === 0);
  check('本机记录照样清掉', !('marathon_records_v1' in box));
  config.CLOUD_ENV = 'test-env';

  console.log('\n【注销：确认弹窗与入口】');
  const meWxml = read('pages/me/me.wxml');
  const meJs = read('pages/me/me.js');
  check('我的页有「注销账号」入口', meWxml.indexOf('注销账号') > 0);
  check('入口挂在 onPurgeAccount 上', meWxml.indexOf('bindtap="onPurgeAccount"') > 0);
  check('有手打「删除」的二次确认', meJs.indexOf('editable: true') > 0 && meJs.indexOf("!== '删除'") > 0);
  check('文案说明「微信身份无法注销」', meJs.indexOf('没有权限注销') > 0);
  check('失败时明确告诉用户「本机数据没动」', meJs.indexOf('本机数据一点没动') > 0);

  console.log('\n【云函数 purge】');
  const fn = fs.readFileSync(path.join(__dirname, '..', 'cloudfunctions', 'user', 'index.js'), 'utf8');
  check('有 purge 实现', /async function purge\(openid\)/.test(fn));
  check('purge 用 openid 定位，不接受前端传参', /purge\(openid\)/.test(fn) && !/event\.openid/.test(fn));
  check('动作已注册', /action === 'purge'/.test(fn));
  check('删了 records 与 users 两个文档',
    /C_RECORDS\)\.doc\(d\._id\)\.remove/.test(fn) && /C_USERS\)\.doc\(u\._id\)\.remove/.test(fn));

  console.log('\n【年度海报：坐标与文案】');
  drawTexts = []; badNumbers.length = 0;
  yearPoster.draw(mockCtx(), {
    year: 2026,
    count: 12,
    totalDistance: 512.6,
    totalTimeText: '48:20:11',
    cities: 9,
    months: [{ m: 1, count: 0, pct: 0 }, { m: 2, count: 1, pct: 20 }, { m: 3, count: 3, pct: 100 },
      { m: 4, count: 2, pct: 66 }, { m: 5, count: 0, pct: 0 }, { m: 6, count: 1, pct: 20 },
      { m: 7, count: 0, pct: 0 }, { m: 8, count: 0, pct: 0 }, { m: 9, count: 2, pct: 66 },
      { m: 10, count: 1, pct: 20 }, { m: 11, count: 2, pct: 66 }, { m: 12, count: 0, pct: 0 }],
    bestFull: { raceName: '无锡马拉松', city: '无锡', timeText: '3:12:08' },
    bestHalf: { raceName: '杭州马拉松', city: '杭州', timeText: '1:28:40' },
    headline: '跑了 12 场 · 512.6 公里',
    dateText: '2026.10.27'
  });

  const all = drawTexts.join(' | ');
  check('有年份大字', drawTexts.indexOf('2026') >= 0);
  check('有一句话总结', all.indexOf('跑了 12 场') >= 0);
  check('四个数字都在', all.indexOf('12') >= 0 && all.indexOf('512.6') >= 0 &&
    all.indexOf('48:20:11') >= 0 && all.indexOf('9') >= 0);
  check('12 个月份刻度都画了', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].every(function (m) {
    return drawTexts.indexOf(String(m)) >= 0;
  }));
  check('全马/半马成绩都在', all.indexOf('3:12:08') >= 0 && all.indexOf('1:28:40') >= 0);
  check('页脚品牌在', all.indexOf('超能跑') >= 0);
  check('没有 NaN / Infinity 坐标', badNumbers.length === 0, badNumbers.slice(0, 5));

  console.log('\n【年度海报：空年份不崩】');
  drawTexts = []; badNumbers.length = 0;
  yearPoster.draw(mockCtx(), {
    year: 2025, count: 0, totalDistance: 0, totalTimeText: '0', cities: 0,
    months: [], bestFull: null, bestHalf: null, headline: '', dateText: '2026.10.27'
  });
  check('空年份也画得出来', drawTexts.length > 0);
  check('空年份没有 NaN', badNumbers.length === 0, badNumbers.slice(0, 5));
  check('空年份给一句人话', drawTexts.join(' ').indexOf('还没有全马或半马') >= 0);

  console.log('\n【年度页接入】');
  const yWxml = read('pages/year/year.wxml');
  const yJs = read('pages/year/year.js');
  const yWxss = read('pages/year/year.wxss');
  check('年度页有海报按钮', yWxml.indexOf('生成年度海报') > 0);
  check('有离屏画布节点', yWxml.indexOf('id="yearCanvas"') > 0);
  check('有预览层', yWxml.indexOf('share-mask') > 0 && yWxml.indexOf('share-img') > 0);
  check('空年份不显示海报按钮', /wx:if="\{\{!rep\.empty\}\}" bindtap="makePoster"/.test(yWxml));
  check('四个处理函数都在', ['makePoster', 'savePoster', 'sendPoster', 'closeShare'].every(function (m) {
    return new RegExp(m + '\\s*\\(').test(yJs);
  }));
  check('保存相册过了隐私闸门', yJs.indexOf('privacy.ensure') >= 0 && yJs.indexOf('saveImageToPhotosAlbum') >= 0);
  check('换年份会作废旧海报', /onYearTap[\s\S]{0,260}sharePath: ''/.test(yJs));
  check('样式齐全', ['.yposter', '.share-canvas', '.share-mask', '.share-img', '.share-act'].every(function (c) {
    return yWxss.indexOf(c) >= 0;
  }));

  console.log('\n----------------------------------------');
  console.log((fail === 0 ? '全部通过' : '有失败') + '：通过 ' + pass + ' 项，失败 ' + fail + ' 项');
  process.exit(fail === 0 ? 0 : 1);
})();
