# HiPo Console · 开发文档

面向接手维护 `/console` 这套新 UI 的前端开发者。

> 旧版 `/dashboard` 路由（基于 MUI 的 `PageContent.jsx`）完全保留不动，本文不涉及。

---

## 1. 项目背景

`HiPo Console_standalone_.html` 是 Claude Design 生成的 **自包含 React SPA 原型**：把 React/ReactDOM dev build、Babel standalone、IBM Plex Mono 字体和 7 个业务模块全部 base64+gzip 嵌入单个 HTML 文件，运行时通过 `<script type="__bundler/manifest">` 解包成 Blob URL 注入。

它的「原始版」存在两个不能直接生产的硬伤：

1. 内置 `window.HIPO_DATA` 是 **mock 数据**，与后端 `pageinfo/*.json` 字段命名不一致。
2. Terminal 的 SSE 输出是 `setTimeout` 链生成的 **假流**；结果展示用 SVG 在前端绘制 **fakeViz**，完全不调后端。

`final` 分支做的事是：拆包 → 落地成 `public/console/{index.html, js/, fonts/}` → 在 `data.js` 加 `loadPage()` 异步走真实后端 → 在 `page-template.js` 把 `buildScript()` 替换成真 `EventSource` + `getImage` + `getText`。后端零改动。

---

## 2. 目录结构

```
public/console/
├── index.html                # 宿主页（含三主题 CSS、字体 @font-face、script 装载顺序）
├── fonts/                    # 21 个 IBM Plex Mono woff2，对应 unicode-range 分片
└── js/
    ├── vendor/
    │   ├── react.development.js
    │   ├── react-dom.development.js
    │   └── babel.standalone.js
    ├── hipo-api.js           # ★ 新增：window.HIPO_API 适配层
    ├── data.js               # ★ 改：HIPO_DATA.loadPage(id) 异步合并后端数据
    ├── icons.js              # SVG icon 集
    ├── tweaks-panel.jsx      # 右下角 Tweaks 控制面板（主题/大屏/快捷跳转）
    ├── sidebar.js            # 左侧栏（搜索、分组折叠、运行状态指示）
    ├── home-page.js          # 首页总览看板（KPI、模块进度、最近运行）
    ├── page-template.js      # ★ 改：35 子页共用模板（真 SSE + 真 image/text）
    └── app.js                # ★ 改：SPA 路由 + hash 同步 + loadPage 触发

src/app/console/page.tsx       # Next.js 路由壳：location.replace('/console/index.html')
docs/console/                  # 你正在看的三份文档
```

`★` 表示在 `final` 分支被改动或新增的文件。

---

## 3. 数据流时序图

```
┌─ 用户 ──────────┐
│ 访问 /console   │
└─────────────────┘
        ▼
┌─────────────────────────────────────────────────────────────┐
│ Next.js src/app/console/page.tsx                            │
│   useEffect → window.location.replace('/console/index.html')│
└─────────────────────────────────────────────────────────────┘
        ▼
┌─────────────────────────────────────────────────────────────┐
│ 浏览器加载 public/console/index.html                         │
│   1. <style> 内联三主题 CSS + 字体 @font-face                 │
│   2. <script> React → ReactDOM → Babel → CryptoJS            │
│   3. <script> hipo-api.js  → window.HIPO_API                 │
│   4. <script> data.js      → window.HIPO_DATA                │
│   5. <script type=text/babel> icons/tweaks/sidebar/home/     │
│                              page-template/app（JSX 即时编译）│
│   6. ReactDOM.createRoot(#root).render(<App />)              │
└─────────────────────────────────────────────────────────────┘
        ▼
┌──────────────── App ─────────────────┐
│ route='home' or 'part1_sub3' (hash)  │
│ navigate(id):                        │
│   setRoute(id)                       │
│   uE([route]):                       │
│     1. history.replaceState '#/' + id│
│     2. data.loadPage(id) ───────────┐│
│           setLoadTick → 强刷 crumbs ││
└──────────────────────────────────────┘
                                      ▼
                       ┌───── data.js loadPage ─────┐
                       │ HIPO_API.getPageInfo(id)   │
                       │   POST /getPageInfo {name} │
                       │ HIPO_API.adaptPageInfo     │
                       │   {desc,programs,...}      │
                       │ Object.assign(ref.page,    │
                       │   adapted) // in place     │
                       └────────────────────────────┘
        ▼
┌─────────── PageTemplate ──────────────┐
│ 用户点「运行」                          │
│   HIPO_API.streamExecute(pool,cmd,{   │
│     onLine → 终端追加                  │
│     onDone → fetchResults('path')     │
│     onError → 设 failed                │
│   })                                  │
│                                       │
│ 用户点「结果展示」                       │
│   fetchResults('backPath')            │
│     image → HIPO_API.getImage → Blob URL │
│     text  → HIPO_API.getText  → 字符串  │
│   setResolvedResults(...) → ResultCard│
└───────────────────────────────────────┘
```

---

## 4. 字段映射（后端 → bundle）

后端 `pageinfo/<id>.json` 的 schema 是历史遗留，bundle 用的字段名更紧凑。`HIPO_API.adaptPageInfo(backendInfo)` 完成转换：

| 后端字段 | bundle 字段 | 转换规则 |
|---|---|---|
| `info.title` | `page.title` | 直接 |
| `pool.poolName` | `page.pool` | 直接（如 `pool_th_xjtu_cx`） |
| `description.考核指标[0]` | `page.desc.考核` | 取数组第 1 项 |
| `description.中期指标[0]` | `page.desc.中期` | 同上 |
| `description.完成指标[0]` | `page.desc.完成` | 同上 |
| `description.功能简介` | `page.desc.简介` | `.join(' · ')` |
| `description.演示设置` | `page.desc.演示` & `page.platform/scale/app` | 整体 `join(' · ')` + 提取「演示平台:」「演示规模:」「演示应用:」前缀 |
| `programList`（object） | `page.programs[]` | `Object.entries` 展开为数组，键=名称 |
| `programList[k].cmd` | `programs[i].cmd` | 直接（用于 AES 加密后发 `/excute/`） |
| `programList[k].resultList[]` | `programs[i].results[]` | 映射 `{type, label=name, path, backPath}` |

如未来后端 schema 调整，**只改 `hipo-api.js` 的 `adaptPageInfo` 即可**，前端组件感知不到。

---

## 5. 修改/新增子页面

**情况 A — 修改某个子页面的描述、命令、结果路径：**
- 改后端 `Mid-term-Backend/pageinfo/<id>.json`（前端会在下次进入该页时自动重新拉取）
- 注：`HIPO_DATA._loaded[id]` 缓存了已加载页，调试可在控制台 `delete HIPO_DATA._loaded['part1_sub3']` 后刷新该页强制重拉。

**情况 B — 想改侧栏标题/平台/规模等元数据（不需要重启后端）：**
- 改 `public/console/js/data.js` 里 `part1 / part2 / part3` 数组对应项
- 注意 `id` 必须与 backend JSON 文件名（去 `.json`）一致

**情况 C — 新增子页面：**
1. 后端：新建 `Mid-term-Backend/pageinfo/partX_subY.json`
2. 前端：在 `data.js` 的 `partX` 数组追加一项，至少包含 `{id, title, platform, app, scale, pool}`
3. 前端：在 `data.js` 末尾的 `today` 数组里可选追加一条示例运行历史
4. 不需要改其他文件

---

## 6. 主题 / Tweaks 扩展

- 三套主题（`operator` 默认深色、`aurora` 浅色 + 深侧栏、`mono` 学术海报黑白）写在 `public/console/index.html` 的第二个 `<style>` 块里，通过 `:root[data-theme="..."]` 切换 CSS 变量
- 默认主题：`app.js` 顶部 `TWEAK_DEFAULTS.theme = 'mono'`
- Tweaks 面板源码在 `tweaks-panel.jsx`，配合 `useTweaks` hook 使用
- 新增可调项：在 `TWEAK_DEFAULTS` 加键，在 `<TweaksPanel>` 内加对应 `<TweakRadio/TweakToggle/...>`，组件里 `t.<key>` 读值

---

## 7. 调试 Tips

| 场景 | 方法 |
|---|---|
| 看 API 请求 | `localStorage.setItem('hipo:debug','1')` 然后刷新，`HIPO_API` 会 `console.log` 每次请求 |
| 改后端地址（不重发布前端） | URL 加 `?api=http://x.x.x.x:55001` 或 `localStorage.setItem('hipo:base_url','http://x:55001')` |
| 跳过执行只看结果 | 点「结果展示」 → 走 `backPath`，立即回放 |
| 强制重拉某页 | DevTools console: `delete HIPO_DATA._loaded['part1_sub3']` |
| Babel 报错难定位行号 | 报错指向编译后位置；用 `?babelDebug=1`（自行加）或换 production 流程预编译 |
| SSE 不动 | 直接访问 `http://host:55001/testApi` 检查后端；再看 Django 控制台是否进了 `[excute]` 日志 |

---

## 8. 后续可选优化

1. **预编译 JSX 去 Babel**：当前 Babel standalone 是 3 MB，移动端冷启动慢。可用 `esbuild --loader=jsx` 提前把 `*.js`/`*.jsx` 编译成纯 JS，把 `babel.standalone.js` 从 `index.html` 移除。
2. **React 切到 production 构建**：当前用 dev build 是为了报错信息可读，正式演示前可换 `react.production.min.js` + `react-dom.production.min.js`。
3. **统一加载态**：目前 `loadPage` 失败后页面只有占位 desc，没有显式错误条幅。可在 `App.tsx` 顶部加全局错误 Toast。
4. **结果缓存**：image 的 Blob URL 在切页/重运行时未 `URL.revokeObjectURL()`，长时间使用会持有内存。可在 `PageTemplate.cleanup()` 里 revoke 上一组 resolvedResults。
5. **可视化离线 fallback**：当 `/getImage` 失败时，可选退到原来的 `<FakeViz>`（组件代码已保留），让评审现场仍有看头。

---

## 9. 与现有 `src/lib/` 工具的关系

| 现有 src 工具 | 新 console 对应物 | 备注 |
|---|---|---|
| `src/lib/crypto/crypto.js` (CryptoJS import) | `hipo-api.js` 内 `encryptCmd`（CDN CryptoJS） | 算法、密钥、IV 完全一致 |
| `src/lib/api/user.js` (`getPageInfo`/`getImageResult`/`getTextResult`) | `HIPO_API.getPageInfo` / `getImage` / `getText` | 行为对齐 |
| `src/lib/request/request.js` (`BASE_URL`) | `HIPO_API.BASE_URL` + `?api=` 覆盖 | 默认值一致 |

> **不要** 让 `public/console/*.js` `import` `src/lib/*`：`public/` 下的文件是浏览器直接加载的静态资源，没有打包步骤；`src/` 下的是 Next.js 编译过的 TypeScript/JSX。两边是独立世界，重复实现是为了避免引入打包链。
