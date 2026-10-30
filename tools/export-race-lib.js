/**
 * 把代码内置的赛事库导出成一份 JSON，用来上传到云数据库
 * ------------------------------------------------------------------
 * 用法：
 *   node tools/export-race-lib.js                 # 用 races.js 里的版本号
 *   node tools/export-race-lib.js 2026.12         # 指定新版本号（推荐）
 *
 * 产物：项目根目录 race-lib.json
 * 下一步：云开发控制台 → 数据库 → race_lib 集合 → 文档 latest → 粘贴内容
 * ------------------------------------------------------------------
 */

const fs = require('fs');
const path = require('path');

const races = require('../miniprogram/data/races');

const argVersion = process.argv[2];
const meta = races.getMeta();

const version = argVersion || meta.version;
const updated = new Date().toISOString().slice(0, 10);

if (!argVersion) {
  console.log('');
  console.log('⚠️  没有指定新版本号，将沿用 ' + meta.version + '。');
  console.log('    如果云端也是这个版本，客户端不会拉取更新。');
  console.log('    建议：node tools/export-race-lib.js ' + nextVersion(meta.version));
  console.log('');
}

function nextVersion(v) {
  const p = String(v || '1.0').split('.');
  const last = parseInt(p[p.length - 1], 10) || 0;
  p[p.length - 1] = String(last + 1);
  return p.join('.');
}

const lib = {
  version: version,
  updated: updated,
  races: races.RACES,
  routeHistory: races.ROUTE_HISTORY
};

const out = path.join(__dirname, '..', 'race-lib.json');
fs.writeFileSync(out, JSON.stringify(lib, null, 2), 'utf8');

const routes = Object.keys(races.ROUTE_HISTORY).length;
console.log('✅ 已导出 ' + lib.races.length + ' 场赛事（含 ' + routes + ' 场有历史路线）');
console.log('   版本 ' + version + ' · 更新日期 ' + updated);
console.log('   文件 ' + out);
console.log('');
console.log('下一步：把这份 JSON 整个粘到云数据库 race_lib 集合的 latest 文档里。');
