// 生成软著源程序文档：前 30 页 + 后 30 页，每页 50 行代码 + 1 行页眉
// 编排顺序：app 入口 → 页面（app.json 顺序，每页 js→wxml→wxss→json）→ styles → utils → data → cloudfunctions
const fs = require('fs'), path = require('path');
const NAME = '破风册马拉松成绩管理软件 V1.0.0';
const PAGE_LINES = 50, HEAD_PAGES = 30, TAIL_PAGES = 30;

const appJson = JSON.parse(fs.readFileSync('miniprogram/app.json', 'utf8'));
const groups = [];
function add(dir) {
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir).sort().forEach(f => {
    const p = path.join(dir, f).replace(/\\/g, '/');
    if (fs.statSync(p).isDirectory()) { if (!/node_modules/.test(f)) add(p); return; }
    if (/\.(js|json|wxml|wxss)$/.test(f) && !/project\.config|project\.private/.test(f)) groups.push(p);
  });
}
add('miniprogram');
add('cloudfunctions');

// 页面四件套聚组：app.json 里 'pages/index/index' → 同目录同名 .js/.wxml/.wxss/.json
const ordered = [];
['app.js', 'app.json', 'app.wxss'].forEach(f => { if (groups.includes('miniprogram/' + f)) ordered.push('miniprogram/' + f); });
appJson.pages.forEach(pg => {
  ['js', 'wxml', 'wxss', 'json'].forEach(e => {
    const f = 'miniprogram/' + pg + '.' + e;
    if (groups.includes(f) && !ordered.includes(f)) ordered.push(f);
  });
});
// 其余文件：styles → utils → data → cloudfunctions（目录序），保证云函数在末尾
const rest = groups
  .filter(f => !ordered.includes(f))
  .sort((a, b) => {
    const rank = p => /miniprogram\/styles/.test(p) ? 0 : /miniprogram\/utils/.test(p) ? 1 : /miniprogram\/data/.test(p) ? 2 : 3;
    return rank(a) - rank(b) || a.localeCompare(b);
  });
ordered.push(...rest);

const lines = [];
ordered.forEach(f => {
  lines.push('// ===== 文件：' + f + ' =====');
  fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n').split('\n').forEach(l => lines.push(l));
});
console.log('编排文件数', ordered.length, '总行数', lines.length);

const pagesOut = [];
for (let i = 0; i < HEAD_PAGES && i * PAGE_LINES < lines.length; i++)
  pagesOut.push(lines.slice(i * PAGE_LINES, (i + 1) * PAGE_LINES));
let missed = 0;
if (lines.length > HEAD_PAGES * PAGE_LINES) {
  const tailStart = Math.max(HEAD_PAGES * PAGE_LINES, lines.length - TAIL_PAGES * PAGE_LINES);
  missed = tailStart - HEAD_PAGES * PAGE_LINES;
  for (let i = tailStart; i < lines.length; i += PAGE_LINES)
    pagesOut.push(lines.slice(i, i + PAGE_LINES));
}
const total = pagesOut.length;
const out = pagesOut.map((pl, idx) => {
  const head = NAME + '　　　　第 ' + (idx + 1) + ' 页　共 ' + total + ' 页';
  return head + '\n' + pl.join('\n');
});
fs.writeFileSync('软著申请材料/源程序-60页.txt', out.join('\f') + '\f', 'utf8');
console.log('页数', total, '省略行数', missed, '省略占比', (missed / lines.length * 100).toFixed(1) + '%');
console.log('前 30 页覆盖文件:', ordered.slice(0, 12).join(' | '));
