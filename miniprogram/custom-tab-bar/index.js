Component({
  data: {
    selected: 0,
    list: [
      { pagePath: '/pages/index/index', text: '主页', icon: 'home' },
      { pagePath: '/pages/records/records', text: '战绩', icon: 'award' },
      { pagePath: '/pages/stats/stats', text: '数据', icon: 'chart' },
      { pagePath: '/pages/me/me', text: '我的', icon: 'user' }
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
