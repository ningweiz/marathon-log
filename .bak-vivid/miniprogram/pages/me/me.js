const store = require('../../utils/store');
const { analyze } = require('../../utils/pb');

Page({
  data: {
    count: 0,
    seedCount: 0,
    totals: null,
    showHelp: false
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
    this.setData({
      count: a.totals.count,
      seedCount: list.filter(function (r) { return r.isSeed; }).length,
      totals: a.totals
    });
  },

  // ---------- 导出 ----------
  onExport() {
    const text = store.exportAll();
    const kb = (text.length / 1024).toFixed(1);
    const that = this;
    wx.showModal({
      title: '导出备份',
      content: '共 ' + this.data.count + ' 条记录（约 ' + kb + ' KB），将复制到剪贴板。建议发给「文件传输助手」保存。',
      confirmText: '复制',
      success: function (r) {
        if (!r.confirm) return;
        wx.setClipboardData({
          data: text,
          success: function () {
            wx.showToast({ title: '已复制', icon: 'success' });
          }
        });
      }
    });
  },

  // ---------- 导入 ----------
  onImport() {
    const that = this;
    wx.getClipboardData({
      success: function (res) {
        const text = res.data || '';
        if (text.indexOf('marathon-log') < 0 && text.indexOf('records') < 0) {
          wx.showModal({
            title: '剪贴板里没有备份',
            content: '请先复制备份文本，再来恢复。',
            showCancel: false
          });
          return;
        }
        wx.showModal({
          title: '恢复备份',
          content: '将把剪贴板里的记录合并进来，同一条会以新的为准。继续吗？',
          confirmText: '恢复',
          success: function (r) {
            if (!r.confirm) return;
            const result = store.importAll(text);
            if (!result.ok) {
              wx.showModal({ title: '恢复失败', content: result.message, showCancel: false });
              return;
            }
            getApp().touch();
            that.refresh();
            wx.showModal({
              title: '已恢复',
              content: '新增 ' + result.added + ' 条，更新 ' + result.updated + ' 条，现在共 ' + result.total + ' 条。',
              showCancel: false
            });
          }
        });
      },
      fail: function () {
        wx.showToast({ title: '读不到剪贴板', icon: 'none' });
      }
    });
  },

  // ---------- 清空示例 ----------
  onRemoveSeed() {
    const that = this;
    if (this.data.seedCount === 0) {
      wx.showToast({ title: '没有示例数据了', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '清空示例数据',
      content: '将删除 ' + this.data.seedCount + ' 条示例记录，你自己添加的会保留。',
      confirmText: '清空',
      confirmColor: '#FF2E63',
      success: function (r) {
        if (!r.confirm) return;
        store.removeSeed();
        getApp().touch();
        that.refresh();
        wx.showToast({ title: '已清空', icon: 'success' });
      }
    });
  },

  // ---------- 清空全部 ----------
  onClearAll() {
    const that = this;
    wx.showModal({
      title: '清空全部记录',
      content: '所有记录会被永久删除，无法恢复。建议先导出备份。',
      confirmText: '全部删除',
      confirmColor: '#FF2E63',
      success: function (r) {
        if (!r.confirm) return;
        wx.showModal({
          title: '再确认一次',
          content: '真的要删除全部 ' + that.data.count + ' 条记录吗？',
          confirmText: '确认删除',
          confirmColor: '#FF2E63',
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

  toggleHelp() {
    this.setData({ showHelp: !this.data.showHelp });
  },

  goAdd() {
    wx.navigateTo({ url: '/pages/record-edit/record-edit' });
  }
});
