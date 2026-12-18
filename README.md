# 麻将记账 · 共享版部署指南

改造后的架构：

```
手机/电脑浏览器 ──► 静态网站（index.html）
                      │
                      └──► /api/data、/api/save（中转服务，密钥只存云端）
                                │
                                └──► 飞书多维表格（共享数据库）
```

- 使用者：**点开网址即用**，不用装飞书、不用登录。
- 数据：所有人的记录实时共享（约 8 秒内自动同步），你也可直接在飞书里查看/修改这张多维表格。
- 已建好的数据库（应用拥有，云端可稳定访问）：<https://pcnwvkeez0hp.feishu.cn/base/C927b8lHZa83Ijs0nJhcQneBnyb>
  - 场次表 `tbllz9MieTkRhVRe`、局表 `tblGWAsmgXNAWike`（app_token `C927b8lHZa83Ijs0nJhcQneBnyb`）
- 网页端默认连接**同域** `/api` 接口，朋友打开网址即自动共享，无需任何配置

---

## 一、创建飞书应用（一次性，约 5 分钟）

1. 打开 <https://open.feishu.cn/app> → 登录 → **创建企业自建应用**（名字随意，如「麻将记账」）。
2. 在应用页面 → **权限管理** → 开通权限：`bitable:app`（查看、评论、编辑和管理多维表格）。
3. 在应用页面 → **版本管理与发布** → 创建版本并发布（企业自建应用发布后立即可用）。
4. 记下 **凭证与基础信息** 里的 `App ID` 和 `App Secret`（下一步要用）。
5. 打开多维表格 <https://mi.feishu.cn/base/MJ6dbYrKOaGGTtsruv2c2xitnAe> → 右上角 `···` → **···更多 → 添加文档应用** → 搜索你刚建的应用名 → 添加（这一步给应用表格权限）。

> 如果想复用已有的飞书应用也可以，只要它有 `bitable:app` 权限并被添加为该表的文档应用即可。

## 二、部署（二选一，推荐 Vercel）

### 方案 A：Vercel（一个账号同时托管网站和接口，免费）

1. 注册 <https://vercel.com>（可用 GitHub 账号登录）。
2. 本机安装 CLI 并登录：
   ```
   npm i -g vercel
   vercel login
   ```
3. 在本目录（`D:\ma_app`）执行：
   ```
   vercel --prod
   ```
   环境变量（部署时或 Vercel 后台 Settings → Environment Variables 里填）：
   | 变量 | 值 |
   |---|---|
   | `FEISHU_APP_ID` | 上一步的 App ID |
   | `FEISHU_APP_SECRET` | 上一步的 App Secret |
   | `BITABLE_APP_TOKEN` | `C927b8lHZa83Ijs0nJhcQneBnyb` |
   | `BITABLE_TABLE_SESSIONS` | `tbllz9MieTkRhVRe` |
   | `BITABLE_TABLE_HANDS` | `tblGWAsmgXNAWike` |
   | `ACCESS_CODE` | 自定一个访问口令（建议） |
4. 完成后得到网址 `https://xxx.vercel.app` —— 分享即用。

> 备注：`*.vercel.app` 域名在国内偶尔被干扰；如打不开，换方案 B 或绑定自定义域名。

### 方案 B：任意支持 Node 的主机

本项目自带中转服务 `server.mjs`（同时托管网页和接口）：

```
set FEISHU_APP_ID=cli_xxx        （Linux/Mac 用 export）
set FEISHU_APP_SECRET=xxx
set ACCESS_CODE=xxx
node server.mjs                  # 默认 http://localhost:8787
```

任何能跑 Node 的主机（腾讯云 SCF / 云服务器 / 内网穿透等）都可以用这个方式。

### 方案 C：只部署网页，接口另放

`index.html` 可单独放任何静态托管；网页里「共享同步」填中转服务地址即可，两者可以不同域名。

## 三、使用

1. 打开网址 → **统计 → 共享同步** → 填服务器地址（如 `https://xxx.vercel.app`）和访问口令 → **连接并同步**。
2. 本机已有的记录会自动上传合并；此后所有人自动共享。
3. 单文件版（直接发 `index.html`）仍然有效——不连接共享就是纯本地模式，两种用法并存。

## 四、安全说明

- 飞书密钥只存在云端环境变量中，网页端看不到。
- 建议设置 `ACCESS_CODE`，否则任何拿到网址的人都能读写记录。
- 数据明文存于你们自己的多维表格，飞书之外不经过任何第三方。
