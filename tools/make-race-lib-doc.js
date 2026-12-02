/**
 * 生成云端赛事库文档（race_lib/latest）
 * ------------------------------------------------------------------
 * 用途：**不发版更新赛事库**。
 *   1. 跑一次本脚本：  node tools/make-race-lib-doc.js
 *   2. 得到 tools/out/race_lib_latest.json（一行 JSON，即一个云数据库文档）
 *   3. 微信开发者工具 → 云开发控制台 → 数据库 → 集合 race_lib
 *      （没有就先建集合，权限设「所有用户可读」——启动时每个用户都要拉取）
 *      → 找到 doc id 为 latest 的记录：删除旧记录 → 导入本 JSON（docId 保持 latest）
 *   4. version 字段必须比线上当前版本高（脚本已自动取内置版本号+1 个小位）。
 *      用户下次启动小程序会静默比对版本，云端更高就整体覆盖本机赛事库。
 *
 * 注意：
 *   - 文档结构 = { _id: "latest", version, updated, races: [...], routeHistory: {} }
 *   - races 内容取自 miniprogram/data/races.js 的内置库（即当前最新数据）
 *   - 导入 JSON 时云控制台要求每行一个文档，本脚本输出的就是单行格式
 * ------------------------------------------------------------------
 */
const fs = require('fs');
const path = require('path');
const races = require('../miniprogram/data/races');

function bumpVersion(v) {
  const m = String(v).match(/^(\d+)\.(\d+)$/);
  if (m) return m[1] + '.' + (Number(m[2]) + 1);
  return String(v) + '.1';
}

const meta = races.getMeta ? races.getMeta() : {};
const version = bumpVersion(meta.version || '2026.17');
const today = new Date().toISOString().slice(0, 10);

const doc = {
  _id: 'latest',
  version: version,
  updated: today,
  races: races.RACES,
  routeHistory: (races.ROUTE_HISTORY || {})
};

const outDir = path.join(__dirname, 'out');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, 'race_lib_latest.json');
// 云数据库导入格式：每行一个 JSON 文档 → 这里只有一个文档，压成一行
fs.writeFileSync(out, JSON.stringify(doc) + '\n', 'utf8');
console.log('已生成 ' + out);
console.log('version=' + version + ' updated=' + today + ' races=' + races.RACES.length + ' 场');
console.log('提醒：导入前确认云数据库集合 race_lib 权限为「所有用户可读」。');
