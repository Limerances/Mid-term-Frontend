/**
 * HiPo Console · 后端适配层
 * 把现有 src/lib/{crypto,api,request}/*.js 的核心逻辑搬成浏览器原生版本
 * （避免 import / bundling），暴露到 window.HIPO_API。
 *
 * 后端 API 一览（与 Mid-term-Backend/backend/urls.py 对齐）：
 *   GET  /excute/<pool>/<aesEncryptedCmd>/   →  SSE 流，行 `[done]` / `[error]` 结束
 *   POST /getImage   {path, poolName}        →  image/* binary
 *   POST /getText    {path, poolName}        →  {errno, text}
 *   POST /getPageInfo {name}                 →  {errno, info:{pool, info, programList, description}}
 *   GET  /testApi                            →  {errno, message}
 *
 * 加密：AES-CBC + Pkcs7 + base64，key="wefhwuf284hvnien", iv="84fhwbsk109jzmlh"
 *      与 Mid-term-Backend/backend/views.py:decrypt_cmd 对齐。
 *      浏览器端通过 CryptoJS 完成（index.html 已引入）。
 */
(function () {
  'use strict';

  // ---- BASE_URL：支持 ?api=http://host:port 覆盖，否则用默认 ----
  function resolveBaseURL() {
    try {
      const q = new URLSearchParams(window.location.search);
      const fromQuery = q.get('api');
      if (fromQuery) return fromQuery.replace(/\/$/, '');
      const fromStorage = window.localStorage && window.localStorage.getItem('hipo:base_url');
      if (fromStorage) return fromStorage.replace(/\/$/, '');
    } catch (e) {}
    return 'http://127.0.0.1:55001';
  }

  const DEBUG = (() => {
    try { return window.localStorage && window.localStorage.getItem('hipo:debug') === '1'; }
    catch (e) { return false; }
  })();
  const log = DEBUG ? (...a) => console.log('[HIPO_API]', ...a) : () => {};

  // ---- AES-CBC 加密（依赖 CryptoJS）----
  const AES_KEY = 'wefhwuf284hvnien';
  const AES_IV  = '84fhwbsk109jzmlh';

  function encryptCmd(cmd) {
    if (typeof CryptoJS === 'undefined') {
      throw new Error('CryptoJS 未加载，请检查 index.html 引入顺序');
    }
    const keyUtf8 = CryptoJS.enc.Utf8.parse(AES_KEY);
    const ivUtf8  = CryptoJS.enc.Utf8.parse(AES_IV);
    const encrypted = CryptoJS.AES.encrypt(cmd, keyUtf8, {
      iv: ivUtf8,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    });
    return encrypted.toString(); // base64
  }

  // ---- 通用 fetch 包装 ----
  async function postJSON(path, body, opts) {
    opts = opts || {};
    const url = HIPO_API.BASE_URL + path;
    log('POST', url, body);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    });
    if (opts.blob) return await res.blob();
    return await res.json();
  }

  // ---- 业务 API ----
  async function getPageInfo(name) {
    const json = await postJSON('/getPageInfo', { name });
    if (json.errno !== 0) throw new Error(json.message || '获取页面信息失败');
    return json.info; // {pool, info:{title}, programList, description}
  }

  async function getImage(path, poolName) {
    const blob = await postJSON('/getImage', { path, poolName }, { blob: true });
    return URL.createObjectURL(blob);
  }

  async function getText(path, poolName) {
    const json = await postJSON('/getText', { path, poolName });
    if (json.errno !== 0) throw new Error(json.message || '获取文本失败');
    return json.text;
  }

  async function testApi() {
    const res = await fetch(HIPO_API.BASE_URL + '/testApi');
    return res.json();
  }

  // ---- SSE 包装 ----
  function streamExecute(poolName, cmd, handlers) {
    const onLine  = handlers && handlers.onLine  || (() => {});
    const onDone  = handlers && handlers.onDone  || (() => {});
    const onError = handlers && handlers.onError || (() => {});

    let enc;
    try {
      enc = encryptCmd(cmd);
    } catch (err) {
      onError('加密失败: ' + err.message);
      return () => {};
    }

    // 后端 path 形如 /excute/<pool>/<base64>/  —— 注意 base64 含 '/' 必须 encode
    const url = HIPO_API.BASE_URL + '/excute/' + encodeURIComponent(poolName) +
                '/' + encodeURIComponent(enc) + '/';
    log('SSE OPEN', url);

    const es = new EventSource(url);
    let closed = false;

    es.onmessage = (ev) => {
      const data = ev.data;
      if (data === '[done]') {
        log('SSE done');
        closed = true; es.close(); onDone();
      } else if (typeof data === 'string' && data.indexOf('[error]') === 0) {
        log('SSE error', data);
        closed = true; es.close(); onError(data);
      } else {
        onLine(data);
      }
    };

    es.onerror = (e) => {
      if (closed) return;
      log('SSE network error', e);
      closed = true; es.close(); onError('SSE 连接错误');
    };

    return () => {
      if (!closed) { closed = true; es.close(); log('SSE closed by abort'); }
    };
  }

  // ---- 后端 schema → bundle schema 适配 ----
  //   后端：{info:{title}, pool:{poolName,ssh}, programList:{[name]:{cmd, resultList:[{name,path,backPath,type}]}}, description:{考核指标,中期指标,完成指标,功能简介,演示设置}}
  //   bundle：{title, pool, platform, scale, app, desc:{考核,中期,完成,简介,演示}, programs:[{name, cmd, results:[{type, label, path, backPath}]}]}
  function adaptPageInfo(backendInfo) {
    const out = {};

    // 标题、池
    if (backendInfo.info && backendInfo.info.title) out.title = backendInfo.info.title;
    if (backendInfo.pool && backendInfo.pool.poolName) out.pool = backendInfo.pool.poolName;

    // 描述映射
    const d = backendInfo.description || {};
    const first = (arr) => Array.isArray(arr) ? (arr[0] || '') : (arr || '');
    const joinAll = (arr) => Array.isArray(arr) ? arr.join(' · ') : (arr || '');

    out.desc = {
      考核: first(d['考核指标']),
      中期: first(d['中期指标']),
      完成: first(d['完成指标']),
      简介: joinAll(d['功能简介']),
      演示: joinAll(d['演示设置']),
    };

    // 从「演示设置」里抽出 platform / scale / app
    const demo = Array.isArray(d['演示设置']) ? d['演示设置'] : [];
    const extract = (prefix) => {
      const hit = demo.find(x => typeof x === 'string' && x.indexOf(prefix) === 0);
      return hit ? hit.slice(prefix.length).replace(/^[:：\s]+/, '') : '';
    };
    const platform = extract('演示平台');
    const scale    = extract('演示规模');
    const app      = extract('演示应用');
    if (platform) out.platform = platform;
    if (scale)    out.scale    = scale;
    if (app)      out.app      = app;

    // programList(object) → programs(array)
    const pl = backendInfo.programList || {};
    out.programs = Object.keys(pl).map((name) => {
      const v = pl[name] || {};
      const results = Array.isArray(v.resultList) ? v.resultList.map((r) => ({
        type: r.type,                        // 'image' | 'text'
        label: r.name,                       // 显示名
        path: r.path,                        // 真实路径
        backPath: r.backPath || r.path,      // 回放路径（不存在时退回 path）
      })) : [];
      return { name, cmd: v.cmd, results };
    });
    if (out.programs.length === 0) {
      // 容错：保证至少有 1 个空 program，避免下游 .programs[0] 崩
      out.programs = [{ name: '(无可运行程序)', cmd: '', results: [] }];
    }

    return out;
  }

  // ---- 导出 ----
  const HIPO_API = {
    BASE_URL: resolveBaseURL(),
    DEBUG,
    encryptCmd,
    getPageInfo,
    getImage,
    getText,
    testApi,
    streamExecute,
    adaptPageInfo,
  };

  window.HIPO_API = HIPO_API;
  log('initialized · BASE_URL =', HIPO_API.BASE_URL);
})();
