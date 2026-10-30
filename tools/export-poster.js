#!/usr/bin/env node
/**
 * 徽章图鉴海报导出（单张 PNG）
 * ------------------------------------------------------------------
 * 把 styles/badges.wxss 里的十枚徽章 base64 取出来，排成一张海报，
 * 再用本机 Edge 无头模式渲染成 2 倍图：
 *   node tools/export-poster.js  →  shots/badges-poster.png（2160×2800）
 *
 * 想改海报文案 / 排版，只动这份脚本。
 * ------------------------------------------------------------------
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const WXSS = path.join(ROOT, 'miniprogram', 'styles', 'badges.wxss');
const TMP = path.join(ROOT, 'shots', '.tmp');
const OUT = path.join(ROOT, 'shots', 'badges-poster.png');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const FULL = [
  { n: 5, name: '起跑', en: 'START' },
  { n: 10, name: '常客', en: 'REGULAR' },
  { n: 30, name: '老将', en: 'VETERAN' },
  { n: 50, name: '铁人', en: 'IRON' },
  { n: 100, name: '百马', en: 'CENTURION' }
];

/* 从生成好的 wxss 里取 base64，避免和构建脚本重复维护配色表 */
function readBadges() {
  const css = fs.readFileSync(WXSS, 'utf8');
  const map = {};
  const re = /\.bdg-([a-z0-9]+-\d+) \{ background-image: url\("data:image\/svg\+xml;base64,([^"]+)"\)/g;
  let m;
  while ((m = re.exec(css))) map[m[1]] = m[2];
  return map;
}

function build() {
  const badges = readBadges();
  const W = 1080, H = 1140;

  function row2(type, label, en) {
    const cells = FULL.map(function (t) {
      const b64 = badges[type + '-' + t.n] || '';
      return '<div class="cell">' +
        '<div class="b" style="background-image:url(data:image/svg+xml;base64,' + b64 + ')"></div>' +
        '<div class="nm">' + t.name + '</div>' +
        '<div class="ct">' + t.n + ' 场</div>' +
        '</div>';
    }).join('');
    return '<div class="card"><div class="chead"><div class="ctitle">' + label +
      '</div><div class="cen">' + en + '</div></div><div class="grid">' + cells + '</div></div>';
  }

  const html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><style>\n' +
    '* { margin:0; padding:0; box-sizing:border-box; }\n' +
    'html,body { width:' + W + 'px; height:' + H + 'px; }\n' +
    'body {\n' +
    '  background:#F4F4F1;\n' +
    '  font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;\n' +
    '  color:#14140F; padding:58px 64px 0; position:relative; overflow:hidden;\n' +
    '}\n' +
    /* 纸上淡淡的竖排水印，和主页一个语言 */
    '.wm { position:absolute; right:40px; top:120px; display:flex; flex-direction:column;\n' +
    '  align-items:center; font-size:56px; line-height:70px; font-weight:700;\n' +
    '  color:rgba(20,20,15,.045); letter-spacing:2px; }\n' +
    '.eyebrow { font-size:14px; letter-spacing:7px; color:#A5A59C; font-weight:600; }\n' +
    'h1 { font-size:66px; font-weight:800; letter-spacing:-1px; margin-top:18px; }\n' +
    '.sub { font-size:21px; color:#6F6F66; margin-top:14px; letter-spacing:.5px; }\n' +
    '.rule { width:92px; height:5px; background:#7C6CF0; border-radius:3px; margin-top:24px; }\n' +
    '.meta { display:flex; gap:34px; margin-top:26px; }\n' +
    '.meta div { font-size:15px; color:#8B8B82; }\n' +
    '.meta b { display:block; font-size:30px; font-weight:800; color:#14140F; line-height:1.2; }\n' +
    '.card { background:#FFFFFF; border-radius:26px; padding:26px 28px 22px;\n' +
    '  margin-top:26px; box-shadow:0 10px 30px rgba(20,20,15,.055); }\n' +
    '.chead { display:flex; align-items:baseline; justify-content:space-between; padding:0 4px 6px; }\n' +
    '.ctitle { font-size:24px; font-weight:800; letter-spacing:.5px; }\n' +
    '.cen { font-size:12px; letter-spacing:3.5px; color:#C5C5BC; font-weight:600; }\n' +
    '.grid { display:flex; justify-content:space-between; }\n' +
    '.cell { width:178px; display:flex; flex-direction:column; align-items:center; }\n' +
    '.b { width:168px; height:175px; background-size:contain; background-repeat:no-repeat;\n' +
    '  background-position:center bottom; }\n' +
    '.nm { font-size:20px; font-weight:700; margin-top:10px; letter-spacing:1px; }\n' +
    '.ct { font-size:14px; color:#A5A59C; margin-top:5px; letter-spacing:1px; }\n' +
    '.foot { position:absolute; left:64px; right:64px; bottom:44px; display:flex;\n' +
    '  align-items:center; justify-content:space-between; border-top:2px solid #E7E7DE;\n' +
    '  padding-top:22px; font-size:15px; color:#8B8B82; letter-spacing:.5px; }\n' +
    '.foot .brand { display:flex; align-items:baseline; gap:10px; }\n' +
    '.foot .brand b { font-size:20px; font-weight:800; color:#14140F; letter-spacing:1px; }\n' +
    '.dot { width:7px; height:7px; border-radius:50%; background:#7C6CF0; }\n' +
    '</style></head><body>\n' +
    '<div class="wm"><span>里</span><span>程</span><span>碑</span></div>\n' +
    '<div class="eyebrow">MARATHON LOG · ACHIEVEMENTS</div>\n' +
    '<h1>成就徽章</h1>\n' +
    '<div class="sub">全马、半马各五级，按完赛次数点亮 · 第几场拿到的，徽章上写着</div>\n' +
    '<div class="rule"></div>\n' +
    '<div class="meta">' +
    '<div><b>10</b>枚徽章</div>' +
    '<div><b>5 / 10 / 30 / 50 / 100</b>场里程碑</div>' +
    '<div><b>5</b>场点亮第一枚</div>' +
    '</div>\n' +
    row2('full', '全程马拉松', 'FULL MARATHON') + '\n' +
    row2('half', '半程马拉松', 'HALF MARATHON') + '\n' +
    '<div class="foot"><div class="brand"><span class="dot"></span><b>超能跑</b>' +
    '<span>记录你的每一场，哪一年开始都行</span></div><div>徽章图鉴 · 全亮态</div></div>\n' +
    '</body></html>\n';

  fs.mkdirSync(TMP, { recursive: true });
  const page = path.join(TMP, 'poster.html');
  fs.writeFileSync(page, html);

  execFileSync(EDGE, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--force-device-scale-factor=2',
    '--window-size=' + W + ',' + H,
    '--virtual-time-budget=4000',
    '--user-data-dir=' + path.join(TMP, 'profile-poster'),
    '--screenshot=' + OUT,
    'file:///' + page.replace(/\\/g, '/')
  ], { stdio: 'ignore' });

  const kb = Math.round(fs.statSync(OUT).size / 1024);
  console.log('✅ 单张海报：' + OUT + '（' + W * 2 + '×' + H * 2 + '，' + kb + ' KB）');
}

build();
