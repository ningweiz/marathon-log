/**
 * 浏览器版 CommonJS 微壳
 * ------------------------------------------------------------------
 * 让小程序里复制过来的模块（require / module.exports 写法）原样跑在
 * 浏览器里，不需要打包器。每个模块文件用 defineModule(key, factory)
 * 注册，factory 内部照旧写 require('...')。
 * ------------------------------------------------------------------
 */
(function (global) {
  'use strict';

  const defs = {};
  const cache = {};

  /** 注册模块（同名 key 可注册多次，指向同一份工厂，先注册先命中） */
  function defineModule(key, factory) {
    if (!defs[key]) defs[key] = factory;
  }

  /** 按注册 key 取模块，带缓存 */
  function require(key) {
    if (cache[key]) return cache[key];
    const factory = defs[key];
    if (!factory) throw new Error('module not found: ' + key);
    const module = { exports: {} };
    cache[key] = module.exports; // 先占位，防循环引用死循环
    factory(module, module.exports, require);
    cache[key] = module.exports;
    return module.exports;
  }

  global.defineModule = defineModule;
  global.__h5core = { defineModule: defineModule, require: require };
})(window);
