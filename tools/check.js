// 一次性校验：JS 语法 / JSON / WXML 标签 / WXSS 括号 / WXML 事件绑定是否存在
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', 'miniprogram');
let errors = [];
let stats = { js: 0, json: 0, wxml: 0, wxss: 0, bind: 0 };

function walk(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (d) {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) walk(p, out);
    else out.push(p);
  });
  return out;
}

const files = walk(ROOT, []);

files.forEach(function (f) {
  const ext = path.extname(f);
  const src = fs.readFileSync(f, 'utf8');

  if (ext === '.js') {
    stats.js++;
    try { new vm.Script(src, { filename: f }); }
    catch (e) { errors.push('JS 语法 ' + path.relative(ROOT, f) + ' :: ' + e.message); }
  }

  if (ext === '.json') {
    stats.json++;
    try { JSON.parse(src); }
    catch (e) { errors.push('JSON ' + path.relative(ROOT, f) + ' :: ' + e.message); }
  }

  if (ext === '.wxss') {
    stats.wxss++;
    let depth = 0;
    for (let i = 0; i < src.length; i++) {
      if (src[i] === '{') depth++;
      if (src[i] === '}') depth--;
      if (depth < 0) break;
    }
    if (depth !== 0) errors.push('WXSS 括号 ' + path.relative(ROOT, f) + ' :: depth=' + depth);
  }

  if (ext === '.wxml') {
    stats.wxml++;
    const rel = path.relative(ROOT, f);
    // 标签栈
    const stack = [];
    const re = /<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      const closing = m[1] === '/';
      const tag = m[2];
      const selfClose = m[4] === '/';
      const voidTag = ['image', 'input', 'icon', 'import', 'include', 'progress', 'slot', 'wxs'].indexOf(tag) >= 0;
      if (closing) {
        if (!stack.length) { errors.push('WXML 多余闭合 </' + tag + '> ' + rel); continue; }
        const top = stack.pop();
        if (top !== tag) errors.push('WXML 标签不匹配 ' + rel + ' :: 期望 </' + top + '> 实际 </' + tag + '>');
      } else if (!selfClose && !voidTag) {
        stack.push(tag);
      }
    }
    if (stack.length) errors.push('WXML 未闭合 ' + rel + ' :: ' + stack.join(' > '));

    // 事件绑定
    const jsFile = f.replace(/\.wxml$/, '.js');
    if (fs.existsSync(jsFile)) {
      const js = fs.readFileSync(jsFile, 'utf8');
      const bindRe = /\b(?:bind|catch)(?::)?(?:tap|input|change|confirm|blur|focus|scroll|longpress|load|error)\s*=\s*"([^"{}]+)"/g;
      let b;
      while ((b = bindRe.exec(src)) !== null) {
        stats.bind++;
        const fn = b[1].trim();
        if (!fn) continue;
        const has = new RegExp('(^|[^\\w])' + fn + '\\s*[:(]').test(js);
        if (!has) errors.push('事件未定义 ' + rel + ' :: ' + fn);
      }
    }
  }
});

console.log('检查文件：', stats);

// 图标类名必须都在 styles/icons.wxss 里有定义，避免改名后忘记重新生成
const iconFile = path.join(ROOT, 'styles', 'icons.wxss');
if (fs.existsSync(iconFile)) {
  const icons = fs.readFileSync(iconFile, 'utf8');
  const defined = {};
  let d;
  const defRe = /\.ico-([a-z0-9]+)\s*\{/g;
  while ((d = defRe.exec(icons)) !== null) defined[d[1]] = 1;

  const used = {};
  files.filter(function (f) { return path.extname(f) === '.wxml'; }).forEach(function (f) {
    const src = fs.readFileSync(f, 'utf8');
    const re = /class="[^"]*\bico-([a-z0-9]+)\b[^"]*"/g;
    let m;
    while ((m = re.exec(src)) !== null) used[m[1]] = 1;
  });

  Object.keys(used).forEach(function (name) {
    if (!defined[name]) {
      errors.push('图标未定义 ico-' + name + '（改完 tools/build-icons.js 后要重新生成 icons.wxss）');
    }
  });
  console.log('图标：定义 ' + Object.keys(defined).length + ' 个，页面用到 ' + Object.keys(used).length + ' 个');
}
if (errors.length) {
  console.log('\n❌ 发现 ' + errors.length + ' 个问题：');
  errors.forEach(function (e) { console.log('  - ' + e); });
  process.exit(1);
} else {
  console.log('\n✅ 全部通过');
}
