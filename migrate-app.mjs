// 一次性迁移：把数据库改为「应用拥有」的多维表格（云端可访问），并复制现有数据
// 用法：node migrate-app.mjs（读取 .env）
import { readFile } from 'node:fs/promises';

const text = await readFile(new URL('./.env', import.meta.url), 'utf8');
for (const line of text.split(/\r?\n/)) {
  const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const BASE = 'https://open.feishu.cn/open-apis';
const { FEISHU_APP_ID, FEISHU_APP_SECRET } = process.env;
const OLD_APP = process.env.BITABLE_APP_TOKEN || 'KYOAbsbwgaJsjRsN1rPcqyFU6oe';

const tok = await fetch(BASE + '/auth/v3/tenant_access_token/internal', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ app_id: FEISHU_APP_ID, app_secret: FEISHU_APP_SECRET })
}).then(r => r.json());
if (tok.code !== 0) { console.error('令牌失败: ' + tok.msg); process.exit(1); }
const T = tok.tenant_access_token;

async function call(method, path, body) {
  return fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + T },
    body: body ? JSON.stringify(body) : undefined
  }).then(r => r.json());
}

// 1) 应用自建多维表格（拥有者=应用，云端可访问）
const created = await call('POST', '/bitable/v1/apps', { name: '麻将记账-共享数据库' });
if (created.code !== 0) { console.error('创建多维表格失败: ' + created.msg); process.exit(1); }
const NEW = created.data.app.app_token;
const URL_ = created.data.app.url;
console.log('✓ 新数据库（应用拥有）: ' + NEW);
console.log('  链接: ' + URL_);

// 2) 建表
async function mkTable(name, fields) {
  const r = await call('POST', `/bitable/v1/apps/${NEW}/tables`, { table: { name, fields } });
  if (r.code !== 0) { console.error('建表 ' + name + ' 失败: ' + r.msg); process.exit(1); }
  console.log('✓ 表「' + name + '」→ ' + r.data.table_id);
  return r.data.table_id;
}
const tS = await mkTable('场次', [
  { field_name: '场次ID', type: 1 }, { field_name: '日期', type: 5 },
  { field_name: '类型', type: 3, property: { options: [{ name: '素鸡' }, { name: '八幺' }] } },
  { field_name: '玩家1', type: 1 }, { field_name: '玩家2', type: 1 }, { field_name: '玩家3', type: 1 }, { field_name: '玩家4', type: 1 },
  { field_name: '备注', type: 1 }, { field_name: '已结束', type: 7 }, { field_name: '更新时间', type: 2 }
]);
const tH = await mkTable('局', [
  { field_name: '局ID', type: 1 }, { field_name: '场次ID', type: 1 }, { field_name: '局序号', type: 2 },
  { field_name: '分数', type: 1 }, { field_name: '标注', type: 1 }, { field_name: '备注', type: 1 }, { field_name: '更新时间', type: 2 }
]);

// 3) 复制旧库数据（如有）
async function listAll(app, table) {
  const out = []; let pt = '';
  do {
    const q = '?page_size=500' + (pt ? '&page_token=' + encodeURIComponent(pt) : '');
    const r = await call('GET', `/bitable/v1/apps/${app}/tables/${table}/records${q}`);
    if (r.code !== 0) return out;
    out.push(...(r.data.items || []));
    pt = r.data.has_more ? r.data.page_token : '';
  } while (pt);
  return out;
}
let copied = 0;
for (const [oldTable, newTable, keyField] of [
  ['tblSlZUXy784WMsd', tS, '场次ID'],
  ['tblsjPZkF6wLAZoS', tH, '局ID']
]) {
  const rows = await listAll(OLD_APP, oldTable);
  const fresh = rows.map(r => ({ fields: r.fields })).filter(r => r.fields[keyField]);
  if (fresh.length) {
    const w = await call('POST', `/bitable/v1/apps/${NEW}/tables/${newTable}/records/batch_create`, { records: fresh });
    if (w.code === 0) copied += fresh.length;
    else console.log('· 复制 ' + oldTable + ' 失败: ' + w.msg);
  }
}
console.log('✓ 复制历史记录: ' + copied + ' 条');

// 4) 共享设置：需用户确认后单独执行（见对话）

// 5) 清理：删除此前的应用自建诊断表
const del = await call('DELETE', '/drive/v1/files/OmZob3UTVafCbTsBLmacc7mmnlf?type=bitable');
console.log(del.code === 0 ? '✓ 已删除诊断临时表' : '· 诊断表删除失败(' + del.msg + ')');

console.log('\n请把下面三行写入 .env（替换原值）：');
console.log('BITABLE_APP_TOKEN=' + NEW);
console.log('BITABLE_TABLE_SESSIONS=' + tS);
console.log('BITABLE_TABLE_HANDS=' + tH);
