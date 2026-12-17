// 本地/任意 Node 主机的中转服务（同时托管网页）
// 用法：node server.mjs   （需设置 FEISHU_APP_ID / FEISHU_APP_SECRET 等环境变量）
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize, sep } from 'node:path';
import { handleData, handleSave } from './lib/feishu.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 8787;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://local');
    if (url.pathname === '/api/data') return await handleData(req, res);
    if (url.pathname === '/api/save') return await handleSave(req, res);

    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const file = normalize(join(root, rel));
    if (!file.startsWith(root + sep) && file !== join(root, 'index.html')) {
      res.statusCode = 403;
      return res.end('forbidden');
    }
    const buf = await readFile(file);
    res.setHeader('Content-Type', MIME[extOf(file)] || 'application/octet-stream');
    res.end(buf);
  } catch (e) {
    if (e && e.code === 'ENOENT') {
      res.statusCode = 404;
      return res.end('not found');
    }
    res.statusCode = 500;
    res.end(String((e && e.message) || e));
  }
}).listen(PORT, () => {
  console.log('麻将记账中转服务已启动: http://localhost:' + PORT);
});

function extOf(p) {
  const i = p.lastIndexOf('.');
  return i < 0 ? '' : p.slice(i).toLowerCase();
}
