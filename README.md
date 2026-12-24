# 麻将记账（自用 PWA 版）

自用麻将记账网页应用：记录场次/对局、统计榜单、走势图、称号统计、数据备份导入导出。

- **纯本地**：数据只存在手机/电脑浏览器的 localStorage 中，不上传任何服务器。
- **可安装**：手机浏览器打开后"添加到主屏幕"，像 app 一样全屏使用（带独立图标）。
- **可离线**：首次打开后缓存应用，无网也能继续记账。

## 使用（手机）

1. 打开部署好的网址（见下）。
2. iOS Safari：分享 → 添加到主屏幕；Android Chrome：菜单 → 安装应用/添加到主屏幕。
3. 从桌面图标进入即是全屏 app。

## 数据安全

- 数据保存在本机浏览器中，**清浏览器缓存/换手机会丢失**，请定期在「统计 → 数据备份」中导出备份。
- 换手机时把导出的 JSON 文件传到新手机，再用「导入备份」恢复。

## 部署（GitHub Pages，与健身 app 同款）

1. 推送到 GitHub 仓库（main 分支）。
2. 仓库 Settings → Pages → Source 选择 **GitHub Actions**。
3. 每次 push 自动构建发布（见 `.github/workflows/deploy.yml`），产物只含静态网页文件，不含任何密钥。

本地预览：直接双击打开 `index.html` 即可（单文件应用）。

## 目录说明

| 文件 | 说明 |
|---|---|
| `index.html` | 应用本体（单文件，含全部功能） |
| `manifest.webmanifest` / `pwa-*.png` / `apple-touch-icon.png` | PWA 图标与配置 |
| `sw.js` | 离线缓存 Service Worker |
| `scripts/make-icons.ps1` | 图标生成脚本（改图标后重新运行） |
| `api/` `functions/` `lib/` `server.mjs` | 旧版云端共享同步的中转服务代码，**保留未启用**，纯本地使用不涉及 |
