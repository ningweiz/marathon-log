/**
 * 界面导出：preview.html -> 一张一张的手机截图 PNG
 * ------------------------------------------------------------------
 * 做法：把 preview.html 里每一屏的 HTML 拆出来，配同一份 CSS，
 * 生成一个 390×844 的独立页面，再用 Edge 无头模式渲染成图。
 * 相比整页截一张长图，这样每屏都是一张干净的真机比例截图。
 *
 *     node tools/export-shots.js
 *
 * 输出：
 *     shots/01-home.png … 09-badges.png   （780×1688，2 倍图）
 *     shots/manifest.json                  （文件名与屏名对照）
 *
 * 依赖：本机 Edge（Windows 默认路径），不需要装 puppeteer。
 * ------------------------------------------------------------------
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const PREVIEW = path.join(ROOT, 'preview.html');
const OUT = path.join(ROOT, 'shots');
const TMP = path.join(OUT, '.tmp');

const EDGE_CANDIDATES = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
];

/** 每屏的文件名。preview 里增删屏时要同步改这里，数量不一致会直接报错 */
const SLUGS = [
  '01-home',
  '02-records',
  '03-stats',
  '04-detail',
  '05-races',
  '06-import',
  '07-login',
  '08-me',
  '09-badges',
  '10-year',
  '11-share',
  '12-yposter'
];

const WIDTH = 390;
const HEIGHT = 844;
const SCALE = 2;

function findBrowser() {
  for (let i = 0; i < EDGE_CANDIDATES.length; i++) {
    if (fs.existsSync(EDGE_CANDIDATES[i])) return EDGE_CANDIDATES[i];
  }
  throw new Error('没找到 Edge / Chrome，请手动指定浏览器路径');
}

/** 从 <div class="frame"> 开始，按 div 深度切出整块 */
function sliceFrames(html) {
  const frames = [];
  const openRe = /<div class="frame">/g;
  let m;
  while ((m = openRe.exec(html)) !== null) {
    const start = m.index;
    const tagRe = /<div\b|<\/div>/g;
    tagRe.lastIndex = start;
    let depth = 0;
    let t;
    while ((t = tagRe.exec(html)) !== null) {
      if (t[0] === '</div>') {
        depth--;
        if (depth === 0) {
          frames.push(html.slice(start, t.index + 6));
          break;
        }
      } else {
        depth++;
      }
    }
  }
  return frames;
}

/** 屏名：frame 里最后一个 <b>① 主页</b> */
function titleOf(frame) {
  const all = frame.match(/<b>([^<]+)<\/b>/g) || [];
  if (!all.length) return '';
  return all[all.length - 1].replace(/<\/?b>/g, '').trim();
}

function main() {
  const browser = findBrowser();
  const src = fs.readFileSync(PREVIEW, 'utf8');

  const styleMatch = src.match(/<style>([\s\S]*?)<\/style>/);
  if (!styleMatch) throw new Error('preview.html 里没找到 <style>');
  const css = styleMatch[1];

  // 数据页的曲线是页面底部一段脚本现画的，拆屏时脚本要跟过去
  const scriptMatch = src.match(/<script>([\s\S]*?)<\/script>/);
  const pageJs = scriptMatch ? scriptMatch[1] : '';

  const frames = sliceFrames(src);
  console.log('preview.html 里找到 ' + frames.length + ' 屏');
  if (frames.length !== SLUGS.length) {
    throw new Error('屏数 ' + frames.length + ' 与 SLUGS 列表 ' + SLUGS.length + ' 项不一致，请更新 tools/export-shots.js 里的 SLUGS');
  }

  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(TMP, { recursive: true });

  // 独立页面只留手机本体，去掉演示页的留白、外框阴影和屏下说明
  const override = [
    'html, body { margin: 0; padding: 0; background: #F4F4F1; overflow: hidden; }',
    '.frame { width: ' + WIDTH + 'px; flex: none; }',
    '.phone { width: ' + WIDTH + 'px; height: ' + HEIGHT + 'px; border-radius: 0; box-shadow: none; }',
    '.caption { display: none; }'
  ].join('\n  ');

  const manifest = [];
  const profileDir = path.join(TMP, 'profile');

  frames.forEach(function (frame, i) {
    const slug = SLUGS[i];
    const title = titleOf(frame);
    const htmlFile = path.join(TMP, slug + '.html');
    const pngFile = path.join(OUT, slug + '.png');

    const needsJs = pageJs && frame.indexOf('id="chart"') >= 0;
    const html = '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<title>' + title + '</title>\n<style>\n  ' + css + '\n\n  /* --- 导出覆盖 --- */\n  ' + override +
      '\n</style>\n</head>\n<body>\n' + frame +
      (needsJs ? '\n<script>' + pageJs + '</script>' : '') + '\n</body>\n</html>\n';
    fs.writeFileSync(htmlFile, html, 'utf8');

    if (fs.existsSync(htmlFile)) fs.unlinkSync(htmlFile);
    fs.writeFileSync(htmlFile, html, 'utf8');

    // 先截到 .tmp，确认出图了才替换旧图——浏览器起不来时旧截图不会被删
    const tmpPng = path.join(TMP, slug + '.png');
    if (fs.existsSync(tmpPng)) fs.unlinkSync(tmpPng);

    const url = 'file:///' + htmlFile.replace(/\\/g, '/');
    try {
      execFileSync(browser, [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--no-first-run',
        '--disable-extensions',
        '--force-device-scale-factor=' + SCALE,
        '--window-size=' + WIDTH + ',' + HEIGHT,
        '--virtual-time-budget=3000',
        '--user-data-dir=' + profileDir.replace(/\\/g, '/'),
        '--screenshot=' + tmpPng.replace(/\\/g, '/'),
        url
      ], { stdio: 'pipe' });
    } catch (e) {
      throw new Error(slug + ' 渲染失败（浏览器没跑起来？旧图已保留）：' + (e.message || e));
    }

    if (!fs.existsSync(tmpPng) || !fs.statSync(tmpPng).size) {
      throw new Error(slug + ' 没生成图片（旧图已保留）。本机 Edge 无头模式异常时，换一台有图形环境的机器再跑');
    }
    if (fs.existsSync(pngFile)) fs.unlinkSync(pngFile);
    fs.renameSync(tmpPng, pngFile);

    const kb = Math.round(fs.statSync(pngFile).size / 1024);
    console.log('  ' + (i + 1) + '. ' + slug.padEnd(11) + title.padEnd(12) + kb + ' KB');
    if (!kb) throw new Error(slug + ' 没生成图片');

    manifest.push({ index: i + 1, file: slug + '.png', title: title, width: WIDTH * SCALE, height: HEIGHT * SCALE });
  });

  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({
    generatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    source: 'preview.html',
    screens: manifest
  }, null, 2), 'utf8');

  console.log('\n✅ ' + frames.length + ' 张截图已输出到 shots/');
}

main();
