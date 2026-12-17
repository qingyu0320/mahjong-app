// 一次性迁移脚本：在个人飞书账号的多维表格里建好「场次/局」两张表
// 用法：把 .env 配好后执行  node migrate.mjs
// 幂等：表已存在则跳过，重复执行安全
import { readFile } from 'node:fs/promises';

// 轻量 .env 读取（不打印内容）
try {
  const text = await readFile(new URL('./.env', import.meta.url), 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
} catch {
  console.error('未找到 .env 文件（可从 .env.example 复制后填写）');
  process.exit(1);
}

const BASE = 'https://open.feishu.cn/open-apis';
const { FEISHU_APP_ID, FEISHU_APP_SECRET, BITABLE_APP_TOKEN } = process.env;
if (!FEISHU_APP_ID || !FEISHU_APP_SECRET || !BITABLE_APP_TOKEN) {
  console.error('.env 缺少 FEISHU_APP_ID / FEISHU_APP_SECRET / BITABLE_APP_TOKEN');
  process.exit(1);
}

const tokenRes = await fetch(BASE + '/auth/v3/tenant_access_token/internal', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ app_id: FEISHU_APP_ID, app_secret: FEISHU_APP_SECRET })
}).then(r => r.json());
if (tokenRes.code !== 0) {
  console.error('获取飞书令牌失败：' + tokenRes.msg + '（检查 App ID/Secret 是否正确、应用是否已发布）');
  process.exit(1);
}
const TOKEN = tokenRes.tenant_access_token;
console.log('✓ 已连接飞书应用');

async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
    body: body ? JSON.stringify(body) : undefined
  }).then(r => r.json());
  return res;
}

// 1) 列出现有表
const meta = await call('GET', `/bitable/v1/apps/${BITABLE_APP_TOKEN}/tables?page_size=50`);
if (meta.code !== 0) {
  console.error('读取多维表格失败：' + meta.msg);
  console.error('常见原因：应用未被「添加文档应用」到这张表（表格 ··· → 更多 → 添加文档应用）');
  process.exit(1);
}
const existing = new Map((meta.data.items || []).map(t => [t.name, t.table_id]));
console.log('✓ 已连接多维表格，现有表：' + [...existing.keys()].join('、'));

async function ensureTable(name, fields) {
  if (existing.has(name)) {
    console.log('· 「' + name + '」已存在（' + existing.get(name) + '），跳过');
    return existing.get(name);
  }
  const r = await call('POST', `/bitable/v1/apps/${BITABLE_APP_TOKEN}/tables`, {
    table: { name, fields }
  });
  if (r.code !== 0) throw new Error('建表「' + name + '」失败：' + r.msg);
  console.log('✓ 已创建「' + name + '」→ ' + r.data.table_id);
  return r.data.table_id;
}

const tSessions = await ensureTable('场次', [
  { field_name: '场次ID', type: 1 },
  { field_name: '日期', type: 5 },
  { field_name: '类型', type: 3, property: { options: [{ name: '素鸡' }, { name: '八幺' }] } },
  { field_name: '玩家1', type: 1 },
  { field_name: '玩家2', type: 1 },
  { field_name: '玩家3', type: 1 },
  { field_name: '玩家4', type: 1 },
  { field_name: '备注', type: 1 },
  { field_name: '已结束', type: 7 },
  { field_name: '更新时间', type: 2 }
]);
const tHands = await ensureTable('局', [
  { field_name: '局ID', type: 1 },
  { field_name: '场次ID', type: 1 },
  { field_name: '局序号', type: 2 },
  { field_name: '分数', type: 1 },
  { field_name: '标注', type: 1 },
  { field_name: '备注', type: 1 },
  { field_name: '更新时间', type: 2 }
]);

// 2) 写入测试记录并删除，验证读写通路
const test = await call('POST', `/bitable/v1/apps/${BITABLE_APP_TOKEN}/tables/${tSessions}/records`, {
  fields: { '场次ID': 's_migrate_test', '日期': Date.now(), '类型': '素鸡', '已结束': true, '更新时间': Date.now() }
});
if (test.code !== 0) {
  console.error('写入测试失败：' + test.msg);
  process.exit(1);
}
await call('POST', `/bitable/v1/apps/${BITABLE_APP_TOKEN}/tables/${tSessions}/records/batch_delete`, {
  records: [test.data.record.record_id]
});
console.log('✓ 读写验证通过');

console.log('\n迁移完成！请把下面两行补充进 .env：');
console.log('BITABLE_TABLE_SESSIONS=' + tSessions);
console.log('BITABLE_TABLE_HANDS=' + tHands);
