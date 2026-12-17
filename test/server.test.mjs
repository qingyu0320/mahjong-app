// 服务端逻辑测试：mock fetch，验证飞书字段映射与增删改查编排
process.env.FEISHU_APP_ID = 'cli_test';
process.env.FEISHU_APP_SECRET = 'sec_test';
process.env.ACCESS_CODE = 'pw123';
process.env.BITABLE_TABLE_SESSIONS = 'tblS';
process.env.BITABLE_TABLE_HANDS = 'tblH';

const calls = [];
let store = { sessions: [], hands: [] };

global.fetch = async (url, opts = {}) => {
  const method = opts.method || 'GET';
  const body = opts.body ? JSON.parse(opts.body) : null;
  calls.push({ method, url: String(url), body });
  const ok = data => ({ json: async () => ({ code: 0, msg: 'ok', data }) });

  if (String(url).includes('/auth/v3/tenant_access_token/internal')) {
    return { json: async () => ({ code: 0, tenant_access_token: 'tok_abc', expire: 7200 }) };
  }
  if (method === 'GET' && /\/records\?/.test(String(url))) {
    const tableId = String(url).split('/tables/')[1].split('/')[0];
    const rows = tableId === 'tblS' ? store.sessions : store.hands;
    return ok({ items: rows, has_more: false });
  }
  if (String(url).includes('batch_create')) {
    const tableId = String(url).split('/tables/')[1].split('/')[0];
    const rows = tableId === 'tblS' ? store.sessions : store.hands;
    (body.records || []).forEach((r, i) => rows.push({ record_id: 'rec_new' + rows.length + i, fields: r.fields }));
    return ok({});
  }
  if (String(url).includes('batch_update')) {
    const tableId = String(url).split('/tables/')[1].split('/')[0];
    const rows = tableId === 'tblS' ? store.sessions : store.hands;
    (body.records || []).forEach(r => {
      const row = rows.find(x => x.record_id === r.record_id);
      if (row) row.fields = { ...row.fields, ...r.fields };
    });
    return ok({});
  }
  if (String(url).includes('batch_delete')) {
    const tableId = String(url).split('/tables/')[1].split('/')[0];
    const key = tableId === 'tblS' ? 'sessions' : 'hands';
    store[key] = store[key].filter(r => !(body.records || []).includes(r.record_id));
    return ok({});
  }
  return { json: async () => ({ code: 999, msg: 'unexpected ' + url }) };
};

const { fetchData, applySave, handleData, handleSave } = await import('../lib/feishu.mjs');

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, '\n  got ', g, '\n  want', w); }
};

// 1) 推送一场两局
const now = Date.now();
const r1 = await applySave({
  upserts: {
    sessions: [{ id: 's1', date: '2026-12-17', type: 'suji', players: ['张三', '李四', '王五', '赵六'], note: '测试', ended: true, updatedAt: now }],
    hands: [
      { id: 'h1', sessionId: 's1', scores: { 张三: 300, 李四: -100 }, bigs: [{ type: 'xi', winner: '张三', level: 3 }], note: '', updatedAt: now, index: 1 },
      { id: 'h2', sessionId: 's1', scores: { 王五: 100, 赵六: -100 }, bigs: [], note: '点炮', updatedAt: now, index: 2 }
    ]
  }
});
eq('create counts', r1, { created: 3, updated: 0, deleted: 0 });

// 2) 读回映射
const data = await fetchData();
eq('sessions roundtrip', data.sessions, [{ id: 's1', date: '2026-12-17', type: 'suji', players: ['张三', '李四', '王五', '赵六'], note: '测试', ended: true, updatedAt: now }]);
eq('hands scores json', data.hands.find(h => h.id === 'h1').scores, { 张三: 300, 李四: -100 });
eq('hands bigs json', data.hands.find(h => h.id === 'h1').bigs, [{ type: 'xi', winner: '张三', level: 3 }]);
eq('hand note', data.hands.find(h => h.id === 'h2').note, '点炮');

// 3) 更新 + 删除
const r2 = await applySave({
  upserts: {
    sessions: [{ id: 's1', date: '2026-12-18', type: 'bayao', players: ['张三', '李四', '王五', '赵六'], note: '改', ended: true, updatedAt: now + 5 }],
    hands: []
  },
  deletes: { sessions: [], hands: ['h2'] }
});
eq('update+delete counts', r2, { created: 0, updated: 1, deleted: 1 });
const data2 = await fetchData();
eq('after update', data2.sessions[0].date, '2026-12-18');
eq('after update type', data2.sessions[0].type, 'bayao');
eq('after delete', data2.hands.length, 1);

// 4) HTTP 处理器：口令校验
const mkRes = () => {
  const r = { headers: {}, statusCode: 0, body: '' };
  r.setHeader = (k, v) => { r.headers[k] = v; };
  r.end = (s) => { r.body = s; };
  return r;
};
let res = mkRes();
await handleData({ method: 'GET', url: '/api/data', headers: { 'x-access-code': 'wrong' } }, res);
eq('auth reject', res.statusCode, 401);
res = mkRes();
await handleData({ method: 'GET', url: '/api/data', headers: { 'x-access-code': 'pw123' } }, res);
eq('auth accept', res.statusCode, 200);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
