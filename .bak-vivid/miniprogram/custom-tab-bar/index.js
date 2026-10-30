Component({
  data: {
    selected: 0,
    list: [
      { pagePath: '/pages/index/index', text: '主页' },
      { pagePath: '/pages/records/records', text: '战绩' },
      { pagePath: '/pages/stats/stats', text: '数据' },
      { pagePath: '/pages/me/me', text: '我的' }
    ]
  },

  methods: {
    switchTab(e) {
      const idx = e.currentTarget.dataset.index;
      const path = this.data.list[idx].pagePath;
      if (idx === this.data.selected) return;
      wx.switchTab({ url: path });
    }
  }
});
