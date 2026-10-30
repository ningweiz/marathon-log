const store = require('./utils/store');
const seed = require('./data/seed');

App({
  globalData: {
    // 赛事库选中后暂存，供 record-edit 读取
    pendingRace: null,
    // 数据变更计数，页面 onShow 时对比决定是否重算
    dataVersion: 0
  },

  onLaunch() {
    store.init(seed);
  },

  onShow() {
    // 从后台回来时刷新版本号，保证数据一致
    this.globalData.dataVersion++;
  },

  /** 数据被写操作后调用，通知各页面刷新 */
  touch() {
    this.globalData.dataVersion++;
  }
});
