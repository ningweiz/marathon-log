const store = require('../../utils/store');
const fmt = require('../../utils/format');
const { parseSmart } = require('../../utils/cert-parse');
const ocr = require('../../utils/ocr');
const badges = require('../../utils/badges');
const privacy = require('../../utils/privacy');
const { RACE_MAP, resolveRoute, TYPE_MAP } = require('../../data/races');

const SAMPLE = [
  '2023-11-05  北京马拉松  3:28:45',
  '2024-03-24  无锡马拉松  2:53:55  全马',
  '2024-11-17  上海马拉松  半程  1:32:10',
  '2025-07-13  崇礼168越野赛  50km  8:12:30  越野',
  '2026-04-19  武汉马拉松  3:02:31'
].join('\n');

// 田协 / 中国马拉松平台成绩列表复制出来长这样（枪声、净成绩两列，取净成绩）
const SAMPLE_TJ = [
  '2024-11-03\t2024北京马拉松\t男子马拉松\t枪声成绩 03:30:12\t净成绩 03:28:45',
  '2024-03-24\t2024无锡马拉松\t男子半程马拉松\t枪声成绩 01:35:20\t净成绩 01:34:58'
].join('\n');

// 成绩证书长这样（竖排标签），用来演示「截图 / 证书」这条路
const SAMPLE_CERT = [
  '2024北京马拉松',
  '成绩证书',
  '参赛号码：A12345',
  '姓名：张三',
  '比赛日期：2024-11-03',
  '项目：马拉松',
  '枪声成绩：03:30:12',
  '净计时成绩：03:28:45'
].join('\n');

/** 宽松解析成绩：3:28:45 / 32845 / 3时28分 → 秒 */
function parseTimeLoose(str) {
  if (!str) return 0;
  const s = String(str).trim().toLowerCase();
  if (!s) return 0;

  if (/[:：]/.test(s)) {
    const parts = s.split(/[:：]/).map(function (x) { return parseInt(x, 10) || 0; });
    if (parts.length >= 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return parts[0] || 0;
  }
  if (/[a-z\u4e00-\u9fa5]/.test(s)) {
    const nums = (s.match(/\d+/g) || []).map(Number);
    if (!nums.length) return 0;
    if (/时|小时|h/.test(s)) return (nums[0] || 0) * 3600 + (nums[1] || 0) * 60 + (nums[2] || 0);
    if (/分|m(?!s)/.test(s)) return (nums[0] || 0) * 60 + (nums[1] || 0);
    return nums[0] || 0;
  }
  const d = s.replace(/\D/g, '');
  if (!d) return 0;
  if (d.length >= 3) {
    const m = parseInt(d.slice(0, d.length - 2), 10) || 0;
    const sec = parseInt(d.slice(d.length - 2), 10) || 0;
    return m * 60 + sec;
  }
  return (parseInt(d, 10) || 0) * 60;
}

Page({
  data: {
    raw: '',
    items: [],
    stats: null,
    parsed: false,
    importing: false,
    fileName: '',
    helpOpen: false,
    editingKey: '',
    // ---- 截图识别 ----
    ocrReady: false,
    ocrBusy: false,
    ocrProgress: ''
  },

  onLoad() {
    this.setData({ ocrReady: ocr.ready() });

    // 从「我的 → 恢复备份 → 选了非备份文件」带过来的成绩清单
    const app = getApp();
    if (app.globalData.pendingImportRaw) {
      const text = app.globalData.pendingImportRaw;
      app.globalData.pendingImportRaw = null;
      this.setData({ raw: text });
      this.onParse(true);
    }
  },

  toggleHelp() {
    this.setData({ helpOpen: !this.data.helpOpen });
  },

  onFillTjSample() {
    this.setData({ raw: SAMPLE_TJ, parsed: false, items: [], stats: null }, this.onParse.bind(this, true));
  },

  onFillCertSample() {
    this.setData({ raw: SAMPLE_CERT, parsed: false, items: [], stats: null }, this.onParse.bind(this, true));
  },

  // ---------- 截图 / 证书 ----------
  onPickImages() {
    const that = this;

    if (!ocr.ready()) {
      wx.showModal({
        title: '一键识别还没开通',
        content: '可以先用微信自带的「提取文字」，效果一样：长按图片 → 提取文字 → 复制 → 回到这里点「从剪贴板粘贴」。\n\n想开一键识别，看「格式帮助」里的说明。',
        confirmText: '知道了',
        showCancel: false
      });
      return;
    }

    if (this.data.ocrBusy) return;

    ocr.chooseImages().then(function (picked) {
      if (!picked.ok) return;

      that.setData({
        ocrBusy: true,
        ocrProgress: '准备中 0/' + picked.paths.length
      });

      return ocr.recognize(picked.paths, function (done, total) {
        that.setData({ ocrProgress: '识别中 ' + (done + 1) + '/' + total });
      }).then(function (res) {
        that.setData({ ocrBusy: false, ocrProgress: '' });

        if (!res.ok || !res.texts.length) {
          wx.showModal({
            title: '没认出来',
            content: (res.errors && res.errors[0]) || '这几张图里没找到文字，试试拍清楚一点，或者用微信「提取文字」。',
            showCancel: false
          });
          return;
        }

        const text = res.texts.join('\n\n');
        that.setData({ raw: text, parsed: false, items: [], stats: null });
        that.onParse(true);

        if (res.errors.length) {
          wx.showToast({ title: res.errors.length + ' 张没认出来', icon: 'none' });
        }
      });
    });
  },

  // ---------- 输入：防抖 500ms 实时解析 ----------
  onInput(e) {
    this.setData({ raw: e.detail.value });
    this.scheduleParse();
  },

  scheduleParse() {
    const that = this;
    if (this._pt) clearTimeout(this._pt);
    this._pt = setTimeout(function () {
      that.onParse(true);
    }, 500);
  },

  onFillSample() {
    this.setData({ raw: SAMPLE, parsed: false, items: [], stats: null }, this.onParse.bind(this, true));
  },

  onClear() {
    if (this._pt) clearTimeout(this._pt);
    this.setData({ raw: '', items: [], stats: null, parsed: false, fileName: '', editingKey: '' });
  },

  // ---------- 从剪贴板粘贴 ----------
  onPaste() {
    const that = this;
    privacy.ensure().then(function (ok) {
      if (!ok) { privacy.toastDenied(); return; }
      wx.getClipboardData({
        success: function (res) {
          const text = (res.data || '').trim();
          if (!text) {
            wx.showToast({ title: '剪贴板是空的', icon: 'none' });
            return;
          }
          // 剪贴板里是 App 自己导出的备份 JSON，走「我的 → 恢复备份」
          if (text.indexOf('marathon-log') >= 0 && text.indexOf('"records"') >= 0) {
            wx.showModal({
              title: '这是备份文件',
              content: '完整备份请到「我的 → 恢复备份」，这里用来导入一行一场的成绩清单。',
              showCancel: false
            });
            return;
          }
          that.setData({ raw: text, parsed: false, items: [], stats: null }, that.onParse.bind(that, true));
        },
        fail: function () {
          wx.showToast({ title: '读不到剪贴板', icon: 'none' });
        }
      });
    });
  },

  // ---------- 从微信聊天记录里选 CSV / TXT ----------
  onChooseFile() {
    const that = this;
    if (!wx.chooseMessageFile) {
      wx.showToast({ title: '当前微信版本不支持选文件', icon: 'none' });
      return;
    }
    privacy.ensure().then(function (ok) {
      if (!ok) { privacy.toastDenied(); return; }
      wx.chooseMessageFile({
        count: 1,
        type: 'file',
        extension: ['csv', 'txt', 'text', 'md'],
        success: function (res) {
          const f = (res.tempFiles && res.tempFiles[0]) || null;
          if (!f) return;
          wx.getFileSystemManager().readFile({
            filePath: f.path,
            encoding: 'utf8',
            success: function (r) {
              let text = String(r.data || '');
              if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
              const bad = (text.match(/\uFFFD/g) || []).length;
              if (bad > 10) {
                wx.showModal({
                  title: '文件编码不对',
                  content: '这个文件像是 GBK 编码（Excel 直接导出的 CSV 常见）。请在 Excel 里「另存为 → CSV UTF-8」再试，或者直接把表格内容复制粘贴到上面的输入框。',
                  showCancel: false
                });
                return;
              }
              that.setData({ raw: text, fileName: f.name || '', parsed: false, items: [], stats: null }, that.onParse.bind(that, true));
            },
            fail: function () {
              wx.showToast({ title: '读文件失败', icon: 'none' });
            }
          });
        },
        fail: function () {}
      });
    });
  },

  // ---------- 解析 ----------
  onParse(silent) {
    const raw = (this.data.raw || '').trim();
    if (!raw) {
      this.setData({ parsed: false, items: [], stats: null, editingKey: '' });
      return;
    }

    const list = parseSmart(raw);
    if (!list.length) {
      this.setData({ parsed: true, items: [], stats: { total: 0, ok: 0, bad: 0, dup: 0 }, editingKey: '' });
      return;
    }

    // 与已有记录去重
    const existing = {};
    store.all().forEach(function (r) { existing[store.dupKey(r)] = 1; });

    const seen = {};
    let ok = 0;
    let bad = 0;
    let dup = 0;

    const items = list.map(function (it, i) {
      const info = TYPE_MAP[it.type] || TYPE_MAP.other;
      let status = 'bad';
      let statusText = it.reason || '无法识别';

      if (it.ok) {
        const key = store.dupKey({
          date: it.date,
          raceName: it.raceName,
          chipTime: it.chipTime,
          distance: it.distance
        });
        if (existing[key]) {
          status = 'dup';
          statusText = '已经有了';
          dup++;
        } else if (seen[key]) {
          status = 'dup';
          statusText = '清单内重复';
          dup++;
        } else {
          seen[key] = 1;
          status = 'ok';
          statusText = it.matched ? '赛事库匹配' : '自定义赛事';
          ok++;
        }
      } else {
        bad++;
      }

      return {
        key: 'i' + i,
        raw: it.raw,
        date: it.date,
        raceId: it.raceId,
        raceName: it.raceName,
        city: it.city,
        province: it.province,
        type: it.type,
        typeLabel: it.type === 'trail'
          ? '越野' + Math.round(it.distance) + 'K'
          : info.short,
        distance: it.distance,
        chipTime: it.chipTime,
        timeText: it.chipTime ? fmt.hms(it.chipTime) : '',
        bib: it.bib || '',
        rankOverall: it.rankOverall || '',
        rankGender: it.rankGender || '',
        rankGroup: it.rankGroup || '',
        edited: false,
        fromCert: !!it.fromCert,
        status: status,
        statusText: statusText
      };
    });

    this.setData({
      items: items,
      parsed: true,
      stats: { total: items.length, ok: ok, bad: bad, dup: dup },
      editingKey: ''
    });
  },

  // ---------- 预览行就地修改 ----------
  noop() {},

  findIdx(key) {
    const items = this.data.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].key === key) return i;
    }
    return -1;
  },

  onItemTap(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ editingKey: this.data.editingKey === key ? '' : key });
  },

  onEditDate(e) {
    const key = e.currentTarget.dataset.key;
    const idx = this.findIdx(key);
    if (idx < 0) return;
    const patch = {};
    patch['items[' + idx + '].date'] = e.detail.value;
    patch['items[' + idx + '].edited'] = true;
    this.setData(patch, this.revalidate.bind(this));
  },

  onEditName(e) {
    const key = e.currentTarget.dataset.key;
    const idx = this.findIdx(key);
    if (idx < 0) return;
    const patch = {};
    patch['items[' + idx + '].raceName'] = e.detail.value;
    patch['items[' + idx + '].edited'] = true;
    this.setData(patch, this.revalidate.bind(this));
  },

  onEditTime(e) {
    const key = e.currentTarget.dataset.key;
    const idx = this.findIdx(key);
    if (idx < 0) return;
    const patch = {};
    patch['items[' + idx + '].timeText'] = e.detail.value;
    this.setData(patch);
  },

  onEditTimeDone(e) {
    const key = e.currentTarget.dataset.key;
    const idx = this.findIdx(key);
    if (idx < 0) return;
    const it = this.data.items[idx];
    const raw = (e.detail.value || it.timeText || '').trim();
    const t = parseTimeLoose(raw);

    const patch = {};
    if (t > 0) {
      patch['items[' + idx + '].timeText'] = fmt.hms(t);
      patch['items[' + idx + '].chipTime'] = t;
      patch['items[' + idx + '].edited'] = true;
    } else if (raw.replace(/\D/g, '')) {
      wx.showToast({ title: '没认出这个成绩', icon: 'none' });
      patch['items[' + idx + '].timeText'] = it.chipTime ? fmt.hms(it.chipTime) : '';
    } else {
      patch['items[' + idx + '].timeText'] = it.chipTime ? fmt.hms(it.chipTime) : '';
    }
    this.setData(patch, this.revalidate.bind(this));
  },

  onEditDelete(e) {
    const key = e.currentTarget.dataset.key;
    const idx = this.findIdx(key);
    if (idx < 0) return;
    const items = this.data.items.slice();
    items.splice(idx, 1);
    this.setData({ items: items, editingKey: '' }, this.revalidate.bind(this));
  },

  /** 改过之后重算每行的状态（重复 / 可导入） */
  revalidate() {
    const existing = {};
    store.all().forEach(function (r) { existing[store.dupKey(r)] = 1; });

    const seen = {};
    let ok = 0;
    let bad = 0;
    let dup = 0;

    const items = this.data.items.map(function (it) {
      let status;
      let statusText;
      const valid = it.date && it.chipTime > 0 && it.raceName;

      if (valid) {
        const k = store.dupKey({
          date: it.date,
          raceName: it.raceName,
          chipTime: it.chipTime,
          distance: it.distance
        });
        if (existing[k]) {
          status = 'dup';
          statusText = '已经有了';
          dup++;
        } else if (seen[k]) {
          status = 'dup';
          statusText = '清单内重复';
          dup++;
        } else {
          seen[k] = 1;
          status = 'ok';
          statusText = it.edited ? '已修改' : (it.raceId ? '赛事库匹配' : '自定义赛事');
          ok++;
        }
      } else {
        status = 'bad';
        statusText = it.date ? (it.chipTime > 0 ? '缺赛事名' : '缺成绩') : '缺日期';
        bad++;
      }
      return Object.assign({}, it, { status: status, statusText: statusText });
    });

    this.setData({
      items: items,
      stats: { total: items.length, ok: ok, bad: bad, dup: dup }
    });
  },

  // ---------- 写入 ----------
  buildCourse(raceId, year) {
    const race = RACE_MAP[raceId];
    if (!race) return null;
    const rt = resolveRoute(raceId, year);
    const ov = store.getRouteOverride(raceId, year);
    return {
      start: (ov && ov.start) || rt.start,
      finish: (ov && ov.finish) || rt.finish,
      gain: race.gain,
      difficulty: race.difficulty,
      altitude: race.altitude,
      feature: race.feature,
      startLL: rt.startLL,
      finishLL: rt.finishLL,
      routeFrom: rt.from,
      routeEdited: !!ov
    };
  },

  /** 导入：不拦登录，直接导。没登录就只落本机，跟手记一条路 */
  onImport() {
    this.doImport();
  },

  doImport() {
    const that = this;
    const items = (this.data.items || []).filter(function (i) { return i.status === 'ok'; });
    if (!items.length) {
      wx.showToast({ title: '没有可导入的行', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认导入',
      content: '将写入 ' + items.length + ' 条记录，已存在或无法识别的会自动跳过。导入后可以逐条再改。',
      confirmText: '导入',
      confirmColor: '#7C6CF0',
      success: function (r) {
        if (!r.confirm) return;

        that.setData({ importing: true });

        const records = items.map(function (it) {
          const year = Number(String(it.date).slice(0, 4)) || 0;
          return {
            raceId: it.raceId || '',
            raceName: it.raceName,
            city: it.city || '',
            province: it.province || '',
            date: it.date,
            type: it.type,
            distance: it.distance,
            chipTime: it.chipTime,
            gunTime: it.chipTime,
            rankOverall: it.rankOverall || '',
            rankGender: it.rankGender || '',
            rankGroup: it.rankGroup || '',
            bib: it.bib || '',
            weather: '',
            temp: '',
            feeling: 4,
            note: '',
            course: it.raceId ? that.buildCourse(it.raceId, year) : null,
            source: 'import',
            isSeed: false
          };
        });

        const before = badges.counts(store.all());
        const res = store.addMany(records);
        getApp().touch();
        const newBadges = badges.newly(before, store.all());

        that.setData({ importing: false });

        wx.showModal({
          title: '导入完成',
          content: '新增 ' + res.added + ' 条' + (res.skipped ? '，跳过 ' + res.skipped + ' 条' : '') +
            '，现在共 ' + res.total + ' 条记录。' +
            (newBadges.length ? '\n\n' + badges.unlockText(newBadges) + '。' : ''),
          confirmText: '去看战绩',
          cancelText: '留在这',
          success: function (r2) {
            if (r2.confirm) {
              wx.switchTab({ url: '/pages/records/records' });
            } else {
              that.setData({ raw: '', items: [], stats: null, parsed: false, fileName: '', editingKey: '' });
            }
          }
        });
      }
    });
  },

  goManual() {
    wx.navigateTo({ url: '/pages/record-edit/record-edit' });
  }
});
