// 打包部署目录 dist/：只包含网页、函数和运行库
// 绝不包含 .env（密钥）、test、README 等
import { rm, mkdir, cp, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(join(root, 'index.html'), join(dist, 'index.html'));
await mkdir(join(dist, 'lib'), { recursive: true });
await cp(join(root, 'lib', 'feishu.mjs'), join(dist, 'lib', 'feishu.mjs'));
await mkdir(join(dist, 'functions', 'api'), { recursive: true });
await cp(join(root, 'functions', 'api'), join(dist, 'functions', 'api'), { recursive: true });

const files = await readdir(dist, { recursive: true });
console.log('dist 就绪（不含 .env/密钥）：');
for (const f of files) console.log('  ' + f);
