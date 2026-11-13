const store = require('../../utils/store');
const badges = require('../../utils/badges');
const poster = require('../../utils/share-poster');
const privacy = require('../../utils/privacy');
const shareCover = require('../../utils/share-cover');

Page({
  data: {
    ready: false,
    groups: [],
    summary: { unlocked: 0, total: 10, pct: 0, allDone: false, nextText: '' },
    counts: { full: 0, half: 0 },
    // 分享图
    shareBusy: false,
    sharing: false,
    sharePath: ''
  },

  onLoad() {
    this.refresh();
  },

  onShow() {
    // 从录入页返回时记录可能变了，重算一次
    this.refresh();
  },

  refresh() {
    const list = store.all();
    const vm = badges.compute(list);
    this.setData({
      ready: true,
      groups: vm.groups,
      summary: vm.summary,
      counts: badges.counts(list)
    });
  },

  /** 点已点亮的徽章：说清是哪一场拿到的 */
  onBadgeTap(e) {
    const gKey = e.currentTarget.dataset.group;
    const need = Number(e.currentTarget.dataset.need);
    const groups = this.data.groups;
    let hit = null;
    for (let i = 0; i < groups.length; i++) {
      if (groups[i].key !== gKey) continue;
      for (let j = 0; j < groups[i].badges.length; j++) {
        if (groups[i].badges[j].need === need) { hit = groups[i].badges[j]; break; }
      }
    }
    if (!hit) return;

    if (hit.unlocked) {
      wx.showModal({
        title: hit.name + ' · ' + hit.groupShort + ' ' + hit.need + ' 场',
        content: hit.dateText + '，' + hit.raceName + '，你的第 ' + hit.need + ' 场' + hit.groupShort + '。\n\n' + hit.note + '。',
        showCancel: false,
        confirmText: '知道了'
      });
    } else {
      wx.showModal({
        title: '还没点亮',
        content: '再完成 ' + hit.remain + ' 场' + hit.groupShort + '就能拿到这枚「' + hit.name + '」。\n\n' +
          '现在 ' + this.data.counts[hit.group] + ' 场，需要 ' + hit.need + ' 场。',
        showCancel: false,
        confirmText: '继续跑'
      });
    }
  },

  goAdd() {
    wx.navigateTo({ url: '/pages/record-edit/record-edit' });
  },

  /* ================= 分享图 ================= */

  /** 生成一张海报：十枚徽章 + 当前进度 */
  makePoster() {
    if (this.data.shareBusy) return;
    this.setData({ shareBusy: true });

    const that = this;
    const vm = badges.compute(store.all());
    const now = new Date();
    const dateText = now.getFullYear() + '.' +
      ('0' + (now.getMonth() + 1)).slice(-2) + '.' + ('0' + now.getDate()).slice(-2);

    poster.make(this, 'shareCanvas', {
      unlocked: vm.summary.unlocked,
      total: vm.summary.total,
      groups: vm.groups,
      dateText: dateText
    }).then(function (path) {
      that.setData({ shareBusy: false, sharing: true, sharePath: path });
    }).catch(function (err) {
      console.error('生成分享图失败', err);
      that.setData({ shareBusy: false });
      wx.showToast({ title: '生成失败，请重试', icon: 'none' });
    });
  },

  savePoster() {
    const path = this.data.sharePath;
    if (!path) return;
    privacy.ensure().then(function (ok) {
      if (!ok) { privacy.toastDenied(); return; }
      wx.saveImageToPhotosAlbum({
        filePath: path,
        success: function () { wx.showToast({ title: '已保存到相册', icon: 'success' }); },
        fail: function (e) {
          if (String(e.errMsg || '').indexOf('auth deny') >= 0 ||
              String(e.errMsg || '').indexOf('authorize') >= 0) {
            wx.showModal({
              title: '需要相册权限',
              content: '保存图片需要「保存到相册」权限，去设置里打开就能存了。',
              confirmText: '去设置',
              success: function (r) { if (r.confirm) wx.openSetting(); }
            });
          } else {
            wx.showToast({ title: '保存失败，可长按图片保存', icon: 'none' });
          }
        }
      });
    });
  },

  /** 直接调起微信的图片分享面板（发给朋友） */
  sendPoster() {
    const path = this.data.sharePath;
    if (!path) return;
    if (wx.showShareImageMenu) {
      wx.showShareImageMenu({
        path: path,
        fail: function () { wx.previewImage({ urls: [path] }); }
      });
    } else {
      wx.previewImage({ urls: [path] });
    }
  },

  closeShare() {
    this.setData({ sharing: false });
  },

  noop() {},

  /* ================= 分享 ================= */

  onShareAppMessage() {
    const s = this.data.summary;
    return shareCover.withCover({
      title: '我的马拉松徽章点亮了 ' + s.unlocked + '/' + s.total + ' 枚',
      path: '/pages/badges/badges'
    });
  },

  onShareTimeline() {
    const s = this.data.summary;
    return {
      title: '破风册 · 全马半马各五级，我的徽章点亮了 ' + s.unlocked + '/' + s.total + ' 枚'
    };
  }
});
