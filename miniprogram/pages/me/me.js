const store = require('../../utils/store');
const auth = require('../../utils/auth');
const sync = require('../../utils/sync');
const fmt = require('../../utils/format');
const { analyze } = require('../../utils/pb');
const badges = require('../../utils/badges');
const raceSync = require('../../utils/race-sync');
const config = require('../../config');
const shareCover = require('../../utils/share-cover');
const privacy = require('../../utils/privacy');
const diag = require('../../utils/diag');
const account = require('../../utils/account');
const { RACES, getMeta, RACES_VERSION } = require('../../data/races');

const SOURCE_TEXT = {
  builtin: '内置赛事库（未联网更新）',
  cache: '已同步到本机',
  cloud: '刚从云端更新'
};

const TYPE_LABEL = {
  full: '全马', half: '半马', '10k': '10公里', ultra: '超马', trail: '越野', other: '其他'
};

const FEEL_LABEL = { 1: '崩了', 2: '吃力', 3: '一般', 4: '顺畅', 5: '超水平' };

function hhmm(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const p = function (n) { return n < 10 ? '0' + n : '' + n; };
  const today = new Date();
  const sameDay = d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
  if (sameDay) return '今天 ' + p(d.getHours()) + ':' + p(d.getMinutes());
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

/**
 * 写剪贴板 + 失败兜底
 * ------------------------------------------------------------------
 * 剪贴板是隐私接口：后台《用户隐私保护指引》里没声明「剪贴板」类型时，
 * 真机直接失败（setClipboardData:fail api scope is not declared，errno 112），
 * 微信自己还会弹原生报错——用户看到的就是「复制诊断信息报错」。
 * 这里把失败接住，用一句话说清楚是谁的问题、怎么解。
 */
function clipCopy(data, onOk) {
  wx.setClipboardData({
    data: data,
    success: onOk,
    fail: function (e) {
      const msg = String((e && e.errMsg) || e || '');
      try { diag.record('clip', e || '复制失败'); } catch (err) { /* 忽略 */ }
      if (/privacy|not declared|112/i.test(msg)) {
        wx.showModal({
          title: '复制没成功',
          content: '小程序后台的《用户隐私保护指引》还没声明「剪贴板」，或刚配置还没生效（需要几分钟）。声明好之后再点一次就能复制。',
          showCancel: false,
          confirmText: '知道了'
        });
      } else {
        wx.showModal({
          title: '复制没成功',
          content: msg.slice(0, 120) || '未知错误',
          showCancel: false,
          confirmText: '知道了'
        });
      }
    }
  });
}

/** CSV 单元格转义：带引号包住，内部双引号翻倍 */
function csvCell(v) {
  const s = v === undefined || v === null ? '' : String(v);
  return '"' + s.replace(/"/g, '""') + '"';
}

/** 导出 CSV 表格（Excel 直接能开，带 BOM 防中文乱码） */
function buildCsv(list) {
  const head = ['日期', '赛事', '城市', '项目', '距离(km)', '净成绩', '枪声成绩',
    '总名次', '性别名次', '年龄组名次', '参赛号', '天气', '气温', '感受', '赛记'];
  const rows = list.map(function (r) {
    const c = r.course || {};
    return [
      r.date, r.raceName, r.city, TYPE_LABEL[r.type] || r.type,
      r.distance, fmt.hms(r.chipTime), r.gunTime ? fmt.hms(r.gunTime) : '',
      r.rankOverall, r.rankGender, r.rankGroup, r.bib,
      r.weather, r.temp, FEEL_LABEL[r.feeling] || '', (r.note || '').replace(/\r?\n/g, ' ')
    ].map(csvCell).join(',');
  });
  return '\uFEFF' + head.map(csvCell).join(',') + '\n' + rows.join('\n');
}

/** 把文本写成文件并转发给好友 / 文件传输助手 */
function shareTextFile(text, fileName, ok, fail) {
  const fs = wx.getFileSystemManager();
  const filePath = wx.env.USER_DATA_PATH + '/' + fileName;
  fs.writeFile({
    filePath: filePath,
    data: text,
    encoding: 'utf8',
    success: function () {
      if (wx.shareFileMessage) {
        wx.shareFileMessage({
          filePath: filePath,
          fileName: fileName,
          success: ok,
          fail: fail
        });
      } else {
        fail && fail({ errMsg: 'shareFileMessage 不支持' });
      }
    },
    fail: function () {
      fail && fail({ errMsg: '写文件失败' });
    }
  });
}

/**
 * 版本探针：正式版看得到版本号，开发 / 体验版直接标环境
 * ------------------------------------------------------------------
 * 排「改了没生效」最快的一招：让用户看一眼这行字，
 * 就知道手机上跑的是线上正式版，还是他本地刚改的开发版。
 * getAccountInfoSync 需基础库 ≥2.2.2（本项目 3.5.5，够用；以官方文档核实）。
 */
function buildVerText() {
  let env = '';
  let ver = '';
  try {
    const info = wx.getAccountInfoSync ? wx.getAccountInfoSync() : null;
    const mp = info && info.miniProgram;
    if (mp) {
      ver = mp.version || '';
      if (mp.envVersion === 'release') env = '正式版';
      else if (mp.envVersion === 'trial') env = '体验版';
      else if (mp.envVersion === 'develop') env = '开发版';
    }
  } catch (e) { /* 拿不到就不显示，不影响功能 */ }
  const parts = [];
  if (ver) parts.push('v' + ver);
  if (env) parts.push(env);
  return parts.join(' · ');
}

Page({
  data: {
    count: 0,
    totals: null,
    showHelp: false,
    verText: buildVerText(),
    racesVersion: RACES_VERSION,
    raceCount: RACES.length,
    raceLib: { version: RACES_VERSION, count: RACES.length, sourceText: SOURCE_TEXT.builtin, autoText: '' },
    beianNo: config.BEIAN_NO || '',
    badgeStrip: [],
    badgeSummary: { unlocked: 0, total: 10, allDone: false, nextText: '' },
    acct: {
      cloudOn: false,
      loggedIn: false,
      stateText: '本地模式',
      tone: 'gray',
      idText: '',
      syncable: false
    }
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 });
    }
    this.refresh();
  },

  refresh() {
    const list = store.all();
    const a = analyze(list);
    const meta = getMeta();

    // 徽章：全马 / 半马各取「最近点亮两枚 + 下一枚」，一屏放得下
    const bv = badges.compute(list);
    const strip = [];
    bv.groups.forEach(function (g) {
      g.strip.forEach(function (b) { strip.push(b); });
    });

    this.setData({
      count: a.totals.count,
      totals: a.totals,
      badgeStrip: strip,
      badgeSummary: bv.summary,
      raceCount: meta.count,
      racesVersion: meta.version,
      diagCount: diag.list().length,
      raceLib: {
        version: meta.version,
        count: meta.count,
        updated: meta.updated,
        source: meta.source,
        sourceText: (SOURCE_TEXT[meta.source] || SOURCE_TEXT.builtin) + ' · v' + meta.version,
        autoText: raceSync.remoteEnabled()
          ? ('启动自动检查' + (raceSync.lastCheckAt() ? ' · 上次 ' + hhmm(raceSync.lastCheckAt()) : ' · 待检查'))
          : '内置版（未接云端）'
      }
    });

    this.buildAccount();
  },

  /**
   * 账号状态一句话：只用于「数据管理」右上角那行小字。
   * 同步是全自动的，这里不再展示「待上传 N 条」这类过程信息，
   * 只要还有没传完的，状态就停在「待同步」，点一下进账号页看详情。
   * 唯一的例外：同步真的失败了，要告诉用户为什么——
   * 这是错误提示，不是过程信息；藏着掖着用户只会以为功能坏了。
   */
  buildAccount() {
    const st = auth.snapshot();
    const sy = sync.status();

    let stateText = '本地模式';
    let tone = 'gray';

    if (st.cloudEnabled) {
      if (!st.loggedIn) {
        stateText = '未登录';
        tone = 'warn';
      } else if (sy.busy) {
        stateText = '同步中';
        tone = 'warn';
      } else if (sy.dirty || sy.pendingDeletes) {
        stateText = '待同步';
        tone = 'warn';
      } else {
        stateText = '已同步';
        tone = 'ok';
      }
    }

    let idText;
    if (st.loggedIn) {
      idText = auth.shortId(st.openid) || '微信身份';
    } else if (st.cloudEnabled) {
      idText = '还没连上云端';
    } else {
      idText = '本地账本';
    }

    this.setData({
      acct: {
        cloudOn: st.cloudEnabled,
        loggedIn: st.loggedIn,
        stateText: stateText,
        tone: tone,
        idText: idText,
        syncable: !!(st.cloudEnabled && st.loggedIn)
      },
      // 只在「卡在待同步 + 有具体报错」时才有值，页面上才显示那行可点的提示
      syncErr: (st.cloudEnabled && st.loggedIn && (sy.dirty || sy.pendingDeletes) && sy.lastError)
        ? sy.lastError
        : ''
    });
  },

  /** 同步出问题时的就地重试：不弹层、不跳页，成没成都把那行小字刷新 */
  onRetrySync() {
    const that = this;
    if (this._syncing) return;
    this._syncing = true;
    wx.showToast({ title: '正在重试…', icon: 'none', duration: 1200 });
    sync.flush().then(function (r) {
      that._syncing = false;
      that.buildAccount();
      if (r && r.ok !== false) {
        wx.showToast({ title: '已同步', icon: 'success' });
      } else if (r && r.message) {
        // 还是失败：错误原因已经留在 syncErr 那行里了
        that.buildAccount();
      }
    });
  },

  goAccount() {
    wx.navigateTo({ url: '/pages/login/login?scene=me' });
  },

  // 「立即同步」按钮已删：记录存好 800ms 内自动上云，启动时还会对一次账，
  // 手动按钮属于过程信息，用户点了反而容易看到网络报错。
  // 真要强制对齐，用「清除本机缓存」——清完立刻从云端拉回。

  onClearCache() {
    const that = this;

    if (!this.data.acct.syncable) {
      wx.showModal({
        title: '现在不能清',
        content: '没连上云端时清缓存，记录就真的没了。先把云开发配好，或者用下面的「导出备份」先把数据存下来。',
        showCancel: false
      });
      return;
    }

    wx.showModal({
      title: '清除本机缓存',
      content: '本机 ' + this.data.count + ' 条记录会被清空，云端不动。清完立刻从云端拉回来 —— 这就是「数据不在本地」最直接的验证。',
      // 注意：confirmText 微信限制最多 4 个汉字，超长真机上弹窗直接创建失败，
      // 表现就是「点了没反应」（开发者工具会宽容，真机不行）。
      confirmText: '确认清除',
      confirmColor: '#7C6CF0',
      success: function (r) {
        if (!r.confirm) return;

        // 先在内存里留一份，万一拉不回来还能放回去
        const backup = store.rawList();

        store.clearCache();
        that.refresh();

        wx.showLoading({ title: '从云端拉取', mask: true });
        sync.pull().then(function (res) {
          wx.hideLoading();

          if (!res || res.ok === false || !store.all().length) {
            // 拉取失败或拿回来是空的：把刚才的数据放回去，绝不让用户白清
            store.rawWrite(backup);
            getApp().touch();
            that.refresh();
            wx.showModal({
              title: '没拉到数据，已帮你放回去',
              content: (res && res.message) || '网络不通。本机数据原样恢复，云端数据也没动，等网络好了会自动重试上传。',
              showCancel: false,
              confirmText: '知道了',
              fail: function (e) { try { diag.record('modal', e); } catch (err) { /* 忽略 */ } }
            });
            return;
          }

          getApp().touch();
          that.refresh();
          wx.showToast({ title: '已从云端恢复', icon: 'success' });
        });
      },
      fail: function (e) {
        // 弹窗创建失败也要留痕（比如按钮文字超限这类问题），别再静默
        try { diag.record('modal', e); } catch (err) { /* 忽略 */ }
        wx.showToast({ title: '弹窗没弹出来：' + String((e && e.errMsg) || '').slice(0, 40), icon: 'none', duration: 2600 });
      }
    });
  },

  // ---------- 关于：隐私协议 / 诊断信息 ----------
  onPrivacy() {
    privacy.openContract();
  },

  /**
   * 把设备、版本、最近报错拼成一段文本复制走
   * 用户遇到问题时发给你，就能看到是哪一步挂的，不用再问「你什么手机」
   */
  onDiag() {
    const acct = this.data.acct || {};
    const txt = diag.text({
      cloud: !!acct.cloudOn,
      login: acct.loggedIn ? '已登录微信' : '未登录',
      count: this.data.count || 0
    });

    privacy.ensure().then(function (ok) {
      if (!ok) { privacy.toastDenied(); return; }
      clipCopy(txt, function () {
        const n = diag.list().length;
        wx.showModal({
          title: '诊断信息已复制',
          content: n
            ? '已经复制了设备、版本和最近 ' + n + ' 条错误记录，粘贴发给我就行。'
            : '已经复制了设备、版本信息。最近没有出错的记录。',
          showCancel: false,
          confirmText: '好'
        });
      });
    });
  },

  // ---------- 导出 ----------
  onExport() {
    const that = this;
    const text = store.exportAll();
    const kb = (text.length / 1024).toFixed(1);
    const list = store.all();

    wx.showActionSheet({
      itemList: ['发备份文件（可恢复）', '发 CSV 表格（Excel 能开）'],
      success: function (r) {
        if (r.tapIndex === 0) {
          const d = new Date();
          const name = '破风册备份-' + d.getFullYear() + fmt.pad(d.getMonth() + 1) + fmt.pad(d.getDate()) +
            '-' + fmt.pad(d.getHours()) + fmt.pad(d.getMinutes()) + '.json';
          shareTextFile(text, name, function () {
            wx.showToast({ title: '已发出', icon: 'success' });
          }, function () {
            // 发文件不可用 → 回落到剪贴板
            that.fallbackCopy(text, kb);
          });
        } else if (r.tapIndex === 1) {
          const d = new Date();
          const name = '破风册成绩-' + d.getFullYear() + fmt.pad(d.getMonth() + 1) + fmt.pad(d.getDate()) + '.csv';
          shareTextFile(buildCsv(list), name, function () {
            wx.showToast({ title: '已发出', icon: 'success' });
          }, function () {
            privacy.ensure().then(function (ok) {
              if (!ok) { privacy.toastDenied(); return; }
              wx.showToast({ title: '发文件不可用，已复制 CSV', icon: 'none' });
              clipCopy(buildCsv(list));
            });
          });
        }
      }
    });
  },

  /** 发文件失败时的兜底：复制纯文本备份到剪贴板 */
  fallbackCopy(text, kb) {
    wx.showModal({
      title: '改用剪贴板备份',
      content: '这台手机发文件不可用。共 ' + this.data.count + ' 条记录（约 ' + kb + ' KB）已改为复制到剪贴板，建议粘贴发给「文件传输助手」留底。',
      confirmText: '复制',
      showCancel: false,
      success: function (r) {
        if (!r.confirm) return;
        privacy.ensure().then(function (ok) {
          if (!ok) { privacy.toastDenied(); return; }
          clipCopy(text, function () {
            wx.showToast({ title: '已复制', icon: 'success' });
          });
        });
      }
    });
  },

  // ---------- 清空全部 ----------
  /** 清空是本机动作，跟登录与否无关，不再先跳登录页 */
  onClearAll() {
    this.doClearAll();
  },

  doClearAll() {
    const that = this;
    wx.showModal({
      title: '清空全部记录',
      content: '所有记录会被永久删除，无法恢复。建议先导出备份。',
      confirmText: '全部删除',
      confirmColor: '#7C6CF0',
      success: function (r) {
        if (!r.confirm) return;
        wx.showModal({
          title: '再确认一次',
          content: '真的要删除全部 ' + that.data.count + ' 条记录吗？',
          confirmText: '确认删除',
          confirmColor: '#7C6CF0',
          success: function (r2) {
            if (!r2.confirm) return;
            store.clearAll();
            getApp().touch();
            that.refresh();
            wx.showToast({ title: '已清空', icon: 'success' });
          }
        });
      }
    });
  },

  /* ---------- 注销账号 ---------- */
  onPurgeAccount() {
    const that = this;
    const s = account.summary();
    const cloudOn = account.hasCloud();

    if (!s.records && !s.photos && !cloudOn) {
      wx.showToast({ title: '没有可删除的数据', icon: 'none' });
      return;
    }

    const parts = [];
    if (s.records) parts.push(s.records + ' 条记录');
    if (s.photos) parts.push(s.photos + ' 张证书照片');
    if (s.marks) parts.push(s.marks + ' 个赛事标记');
    const scope = cloudOn ? '云端档案和本机缓存会一起删' : '当前是本机账本模式，只删本机';

    wx.showModal({
      title: '注销账号',
      content: '将删除' + (parts.join('、') || '账号缓存') + '，' + scope + '，删完无法恢复。\n\n微信身份由微信提供，小程序没有权限注销它；下次打开会按新用户重新建档。',
      confirmText: '继续',
      confirmColor: '#7C6CF0',
      success: function (r) {
        if (!r.confirm) return;
        that.confirmPurge();
      }
    });
  },

  /** 第二步：让用户手打「删除」，防手滑 */
  confirmPurge() {
    const that = this;
    wx.showModal({
      title: '最后确认一次',
      content: '这一删就找不回来了。请在下面输入「删除」两个字。',
      editable: true,
      placeholderText: '输入 删除',
      confirmText: '注销',
      confirmColor: '#7C6CF0',
      success: function (r) {
        if (!r.confirm) return;
        if (String(r.content || '').trim() !== '删除') {
          wx.showToast({ title: '文字不对，已取消', icon: 'none' });
          return;
        }
        that.doPurge();
      }
    });
  },

  doPurge() {
    const that = this;
    wx.showLoading({ title: '正在删除…', mask: true });
    account.purgeAll().then(function (res) {
      wx.hideLoading();
      getApp().touch();
      wx.showModal({
        title: '已删除',
        content: '记录、照片和账号档案都清空了。' +
          (res && res.photos ? '（含 ' + res.photos + ' 张照片）' : ''),
        showCancel: false,
        confirmText: '知道了',
        success: function () {
          wx.reLaunch({ url: '/pages/index/index' });
        }
      });
    }).catch(function (e) {
      wx.hideLoading();
      that.refresh();
      wx.showModal({
        title: '没删成',
        content: String((e && e.message) || '删除失败') + '\n\n本机数据一点没动，检查网络后再试。',
        showCancel: false
      });
    });
  },

  toggleHelp() {
    this.setData({ showHelp: !this.data.showHelp });
  },

  goAdd() {
    wx.navigateTo({ url: '/pages/record-edit/record-edit' });
  },

  goBadges() {
    wx.navigateTo({ url: '/pages/badges/badges' });
  },

  goImport() {
    wx.navigateTo({ url: '/pages/import/import' });
  },

  /* ================= 分享 ================= */

  onShareAppMessage() {
    return shareCover.withCover({ title: "破风册 · 记录每一场马拉松", path: "/pages/index/index" });
  },

  onShareTimeline() {
    return { title: "破风册 · 记录每一场马拉松" };
  }
});
