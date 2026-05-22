# HiPo Console · 部署文档

面向运维 / 评审前的环境搭建者。

---

## 1. 系统要求

| 组件 | 版本要求 | 说明 |
|---|---|---|
| Node.js | ≥ 16（推荐 18 LTS） | Next.js 13 |
| npm / pnpm | npm ≥ 8 | `pnpm-lock.yaml` 也已提交，二选一即可 |
| Python | ≥ 3.9 | Django 后端 |
| Django | 4.2 | 后端 `Mid-term-Backend/requirements.txt`（如无可参照 `views.py` 的 import 安装） |
| OpenSSH 客户端 | 任意 | 部署机需要能 `ssh user@host` 跳板到 8 个集群账户 |
| 浏览器 | Chrome / Edge 110+，Safari 16+ | 需要 `EventSource`、`DecompressionStream`（standalone 用，已不使用）和 `Web Crypto`（CryptoJS 不依赖） |

---

## 2. 后端启动（Django）

```bash
cd Mid-term-Backend

# 1) 准备 Python 环境
python -m venv .venv
source .venv/bin/activate           # Windows: .venv\Scripts\activate
pip install django paramiko pycryptodome

# 2) 关键改动 —— SSH 公钥路径
#    backend/views.py 顶部有 KEY_PATH，把它改成部署机的 ~/.ssh/id_rsa（私钥）
#    保证 ssh -i $KEY_PATH yanghailong@192.168.10.21 能免密登录

# 3) 跨域：检查 settings.py，确保以下任一存在
#    a. INSTALLED_APPS 含 'corsheaders'，MIDDLEWARE 含 'corsheaders.middleware.CorsMiddleware'，
#       且 CORS_ALLOW_ALL_ORIGINS = True (开发) 或 CORS_ALLOWED_ORIGINS=['http://your.frontend.host:3000']
#    b. 或者在反向代理层注入 CORS 头

# 4) 启动
python manage.py runserver 0.0.0.0:55001
```

后端启动后会立刻初始化 8 个 SSH 池（看 stdout 的 `[SSHConnectionPool] 正在创建连接池...` 日志）。

校验连通性：
```bash
curl http://127.0.0.1:55001/testApi
# 期望：{"errno":0,"message":"API is working correctly"}
```

---

## 3. 前端启动（Next.js）

```bash
cd Mid-term-Frontend

# 1) 安装依赖
npm install        # 或 pnpm install

# 2) 开发模式（带热更新）
npm run dev        # 监听 http://localhost:3000

# 3) 生产构建
npm run build
npm start          # 默认 3000；用 PORT=8080 npm start 自定义
```

打开 `http://localhost:3000/console` 即看到新 UI。

> Next.js 会把 `public/console/index.html` 暴露为 `/console/index.html` 静态资源；
> `src/app/console/page.tsx` 是个路由壳，访问 `/console` 时自动 `replace` 到上面那个静态 HTML。
> 旧 UI 路由 `/dashboard/*` 完全保留不动，可以共存。

---

## 4. BASE_URL 切换（前端如何找到后端）

新 UI 的后端地址由 `public/console/js/hipo-api.js` 内的 `resolveBaseURL()` 决定，优先级：

1. URL query 参数：`http://frontend.host:3000/console?api=http://backend.host:55001`
2. `localStorage`：DevTools 中 `localStorage.setItem('hipo:base_url','http://x.x.x.x:55001')`
3. 默认常量：`http://127.0.0.1:55001`（编辑 `hipo-api.js` 顶部即可改默认值）

为部署在不同环境（本地 / 内网 / 公网穿透），无需重新打包前端，刷一下 URL 就生效。

---

## 5. 反向代理（生产推荐 Nginx）

如果想让前后端走同一个域名/端口，避免跨域：

```nginx
# /etc/nginx/sites-enabled/hipo
upstream nextjs   { server 127.0.0.1:3000; }
upstream djapi    { server 127.0.0.1:55001; }

server {
  listen 80;
  server_name hipo.example.com;

  # 1) Next.js（含 /console 路由壳和 public 静态资源）
  location / {
    proxy_pass         http://nextjs;
    proxy_set_header   Host $host;
    proxy_set_header   X-Real-IP $remote_addr;
    proxy_http_version 1.1;
    proxy_set_header   Upgrade $http_upgrade;        # HMR
    proxy_set_header   Connection "upgrade";
  }

  # 2) Django API — 同域路径，无需 CORS
  location ~ ^/(excute|getImage|getText|getPageInfo|testApi) {
    proxy_pass         http://djapi;
    proxy_set_header   Host $host;
    proxy_buffering    off;                          # SSE 必须关 buffer
    proxy_read_timeout 3600s;                        # SSE 长连接
    proxy_cache        off;
    chunked_transfer_encoding on;
  }
}
```

同时把前端的 `BASE_URL` 设为空字符串或域名根（让请求走相对路径同源）：

```js
// public/console/js/hipo-api.js   修改默认值
return '';        // 同源同端口
// 或者保留 http://127.0.0.1:55001 并在 URL ?api= 覆盖
```

---

## 6. 端口表

| 服务 | 默认端口 | 改的话 |
|---|---|---|
| Next.js dev/prod | 3000 | `PORT=8080 npm run dev/start` |
| Django runserver | 55001 | `manage.py runserver 0.0.0.0:9000` |
| 前端找后端用的 URL | `127.0.0.1:55001` | `hipo-api.js` 默认值 / `?api=` / `localStorage` |
| 旧版前端找后端 | `127.0.0.1:55001` | `src/lib/request/request.js` 的 `BASE_URL` |

如果改后端端口，**两个地方都要改**（旧 dashboard 和新 console 都吃同一个后端，但配置分散）。

---

## 7. SSH 密钥 / 集群准入

后端 `views.py` 顶部硬编码了 8 个连接池：

```python
pool_th_yanghailong  → 192.168.10.21 :22 :yanghailong
pool_th_xjtu_cx      → 192.168.10.21 :22 :xjtu_cx
pool_th_penglin_lxx  → 192.168.10.21 :22 :penglin_lxx
pool_gpu7            → 10.254.46.25 :22 :huoda
pool_hg_buaa_hipo    → 60.245.128.14 :65010 :buaa_hipo
pool_hg_dtune        → 60.245.128.14 :65010 :dtune
pool_hg_wangxg       → 60.245.128.14 :65010 :wangxg
pool_hg_wangjh       → 60.245.128.14 :65010 :wangjh
```

部署机上必须：

1. 有一份私钥（`KEY_PATH` 指向）
2. 私钥对应的公钥已在 **每个** 上述 user@host 的 `~/.ssh/authorized_keys` 中
3. 部署机出网到这些 IP/端口畅通（特别注意 60.245.128.14:65010 走的是外网，公司防火墙可能拦）

校验：手工 `ssh -i ~/.ssh/id_rsa -p 65010 buaa_hipo@60.245.128.14 'echo ok'`，能进就行。

---

## 8. 端到端冒烟测试

跑完下面 4 步说明部署完整：

```bash
# 1) 后端可达
curl -s http://127.0.0.1:55001/testApi | grep '"errno":0'

# 2) 前端可达，/console 跳转生效
curl -sI http://localhost:3000/console            # 302 或返回 HTML
curl -sI http://localhost:3000/console/index.html # 200

# 3) /getPageInfo 在线
curl -s -X POST http://127.0.0.1:55001/getPageInfo \
     -H 'Content-Type: application/json' \
     -d '{"name":"part1_sub1"}' | head -c 200

# 4) 浏览器打开
open http://localhost:3000/console         # macOS
# 或 start chrome http://localhost:3000/console    # Windows
```

预期：浏览器看到深色侧栏 + 总览看板。点 `第一部分 → 性能事件采样` → 描述卡显示「采集国产超算系统上应用的性能事件数据…」（来自 backend）。点「运行」→ Terminal 出现真实 SSH 流（注意：会真的去远端跑 `mid_run.sh`，请确认目标账户权限）。

---

## 9. 回滚 / 隔离演示

- **完全回滚到旧版**：`git checkout main`，新增的 `public/console/`、`src/app/console/`、`docs/console/` 都在 `final` 分支，main 分支看不到。
- **保留新版但隐藏入口**：删 `src/app/console/page.tsx`（`/console` 路由 404），用户只能通过 `/console/index.html` 直链进入（不会被普通用户发现）。
- **临时切回 mock 数据演示**：浏览器 DevTools 中 `window.HIPO_API.BASE_URL = '/non-existent'` → 所有后端调用失败 → page-template 落入 fallback：desc 用 bundle 占位文案，结果卡显示错误提示。

---

## 10. 监控建议

- 后端 Django 控制台已经会打印 `[excute] 执行命令`、`[get_image] 收到请求数据`、`[get_page_info] 错误` 等关键日志，演示前先 `tail -f` 一份
- SSE 连接长时间不释放可能耗尽 `SSHConnectionPool(max_connections=5)`；如出现「池满」错误，重启 Django 即可（无状态）
- 前端 DevTools Network 面板看 `excute/*` 的 EventSource 行为，正常会持续打字直到 `[done]`
