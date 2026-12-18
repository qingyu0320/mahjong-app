// 飞书多维表格中转服务 —— 核心逻辑（服务端专用，勿在浏览器引用）
// 环境变量：FEISHU_APP_ID / FEISHU_APP_SECRET / BITABLE_APP_TOKEN
//          BITABLE_TABLE_SESSIONS / BITABLE_TABLE_HANDS / ACCESS_CODE

const BASE = 'https://open.feishu.cn/open-apis';

let runtimeEnv = null;
export function setRuntimeEnv(env) { runtimeEnv = env || null; }
function envOf() {
  const base = (typeof process !== 'undefined' && process && process.env) ? process.env : {};
  return runtimeEnv ? Object.assign({}, base, runtimeEnv) : base;
}
export const ENV = () => {
  const E = envOf();
  return {
    appId: E.FEISHU_APP_ID || '',
    appSecret: E.FEISHU_APP_SECRET || '',
    appToken: E.BITABLE_APP_TOKEN || 'C927b8lHZa83Ijs0nJhcQneBnyb',
    tSessions: E.BITABLE_TABLE_SESSIONS || 'tbllz9MieTkRhVRe',
    tHands: E.BITABLE_TABLE_HANDS || 'tblGWAsmgXNAWike',
    accessCode: E.ACCESS_CODE || ''
  };
};

/* ---------- token ---------- */
let tokenCache = { token: '', expireAt: 0 };
async function getToken() {
  if (tokenCache.token && Date.now() < tokenCache.expireAt - 60_000) return tokenCache.token;
  const { appId, appSecret } = ENV();
  if (!appId || !appSecret) throw new Error('缺少 FEISHU_APP_ID / FEISHU_APP_SECRET 环境变量');
  const res = await fetch(BASE + '/auth/v3/tenant_access_token/internal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ app_id: appId, app_secret: appSecret })
  });
  const data = await res.json();
  if (data.code !== 0) throw new Error('获取飞书令牌失败: ' + (data.msg || data.code));
  tokenCache = { token: data.tenant_access_token, expireAt: Date.now() + (data.expire || 600) * 1000 };
  return tokenCache.token;
}

async function call(method, path, body) {
  const token = await getToken();
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (data.code !== 0) {
    const err = new Error(`飞书接口 ${method} ${path} 失败: ${data.msg || ''} (code ${data.code})`);
    err.detail = data;
    throw err;
  }
  return data.data || {};
}

/* ---------- 字段映射 ---------- */
// 日期固定按 +08:00 解释，避免不同时区设备显示错一天
function dateToMs(d) {
  const t = Date.parse(String(d || '') + 'T00:00:00+08:00');
  return isNaN(t) ? Date.now() : t;
}
function msToDate(ms) {
  try {
    return new Date(Number(ms) + 8 * 3600 * 1000).toISOString().slice(0, 10);
  } catch {
    return '';
  }
}
function txt(v) {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return v.map(x => (x && x.text) || '').join('');
  return String(v);
}
function jsonTxt(v) {
  if (v == null) return '';
  return typeof v === 'string' ? v : JSON.stringify(v);
}
function parseJson(s, fallback) {
  if (!s) return fallback;
  if (typeof s !== 'string') return s;
  try { return JSON.parse(s); } catch { return fallback; }
}

function rowToSession(item) {
  const f = item.fields || {};
  return {
    id: txt(f['场次ID']),
    date: msToDate(f['日期']),
    type: txt(f['类型']) === '八幺' ? 'bayao' : 'suji',
    players: [txt(f['玩家1']), txt(f['玩家2']), txt(f['玩家3']), txt(f['玩家4'])].filter(Boolean),
    note: txt(f['备注']),
    ended: !!f['已结束'],
    updatedAt: Number(f['更新时间']) || 0
  };
}
function sessionToRow(s) {
  return {
    '场次ID': s.id,
    '日期': dateToMs(s.date),
    '类型': s.type === 'bayao' ? '八幺' : '素鸡',
    '玩家1': (s.players || [])[0] || '',
    '玩家2': (s.players || [])[1] || '',
    '玩家3': (s.players || [])[2] || '',
    '玩家4': (s.players || [])[3] || '',
    '备注': s.note || '',
    '已结束': !!s.ended,
    '更新时间': Number(s.updatedAt) || Date.now()
  };
}
function rowToHand(item) {
  const f = item.fields || {};
  return {
    id: txt(f['局ID']),
    sessionId: txt(f['场次ID']),
    scores: parseJson(jsonTxt(f['分数']), {}),
    bigs: parseJson(jsonTxt(f['标注']), []),
    note: txt(f['备注']),
    updatedAt: Number(f['更新时间']) || 0
  };
}
function handToRow(h, index) {
  return {
    '局ID': h.id,
    '场次ID': h.sessionId,
    '局序号': index,
    '分数': JSON.stringify(h.scores || {}),
    '标注': JSON.stringify(h.bigs || []),
    '备注': h.note || '',
    '更新时间': Number(h.updatedAt) || Date.now()
  };
}

/* ---------- 读写 ---------- */
export async function listAll(tableId) {
  const out = [];
  let pageToken = '';
  do {
    const q = '?page_size=500' + (pageToken ? '&page_token=' + encodeURIComponent(pageToken) : '');
    const data = await call('GET', `/bitable/v1/apps/${ENV().appToken}/tables/${tableId}/records${q}`);
    out.push(...(data.items || []));
    pageToken = data.has_more ? (data.page_token || '') : '';
  } while (pageToken);
  return out;
}

export async function fetchData() {
  const { tSessions, tHands } = ENV();
  const [sRows, hRows] = await Promise.all([listAll(tSessions), listAll(tHands)]);
  return {
    sessions: sRows.map(rowToSession).filter(s => s.id),
    hands: hRows.map(rowToHand).filter(h => h.id)
  };
}

export async function applySave({ upserts = {}, deletes = {} }) {
  const { tSessions, tHands } = ENV();
  const [existS, existH] = await Promise.all([listAll(tSessions), listAll(tHands)]);
  const idMapS = new Map(existS.map(r => [txt(r.fields['场次ID']), r.record_id]));
  const idMapH = new Map(existH.map(r => [txt(r.fields['局ID']), r.record_id]));

  const newS = [], updS = [], newH = [], updH = [];
  (upserts.sessions || []).forEach(s => {
    const rid = idMapS.get(s.id);
    if (rid) updS.push({ record_id: rid, fields: sessionToRow(s) });
    else newS.push({ fields: sessionToRow(s) });
  });
  // 局序号：按其在本场所有待写记录中的顺序给出（仅用于表格浏览）
  (upserts.hands || []).forEach(h => {
    const rid = idMapH.get(h.id);
    const row = handToRow(h, Number(h.index) || 0);
    if (rid) updH.push({ record_id: rid, fields: row });
    else newH.push({ fields: row });
  });

  const batch = (table, path, records) =>
    records.length ? call('POST', `/bitable/v1/apps/${ENV().appToken}/tables/${table}/records/${path}`, { records }) : null;

  await batch(tSessions, 'batch_create', newS);
  await batch(tSessions, 'batch_update', updS);
  await batch(tHands, 'batch_create', newH);
  await batch(tHands, 'batch_update', updH);

  const delS = (deletes.sessions || []).map(id => idMapS.get(id)).filter(Boolean);
  const delH = (deletes.hands || []).map(id => idMapH.get(id)).filter(Boolean);
  await batch(tSessions, 'batch_delete', delS);
  await batch(tHands, 'batch_delete', delH);

  return {
    created: newS.length + newH.length,
    updated: updS.length + updH.length,
    deleted: delS.length + delH.length
  };
}

/* ---------- HTTP 处理器（Vercel / 任意 Node 复用） ---------- */
export function setCORS(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,X-Access-Code');
}
export function json(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}
export function checkAuth(req, url) {
  const code = ENV().accessCode;
  if (!code) return true;
  const given =
    (req.headers && (req.headers['x-access-code'] || req.headers['X-Access-Code'])) ||
    (url && url.searchParams.get('code'));
  return given === code;
}
export async function readBody(req) {
  // Edge 运行时（Request 对象）
  if (typeof req.text === 'function') {
    return JSON.parse((await req.text()) || '{}');
  }
  // Vercel 预解析的 body
  if (req.body != null) {
    return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
  }
  // 原生 Node 流（不依赖 Buffer，兼容 Edge）
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const total = chunks.reduce((a, c) => a + c.length, 0);
  const buf = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.length; }
  return JSON.parse(new TextDecoder().decode(buf) || '{}');
}

export async function handleData(req, res) {
  setCORS(res);
  const url = new URL(req.url, 'http://local');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (!checkAuth(req, url)) return json(res, 401, { ok: false, error: '访问口令错误' });
  try {
    const data = await fetchData();
    return json(res, 200, { ok: true, serverTime: Date.now(), ...data });
  } catch (e) {
    return json(res, 500, { ok: false, error: String((e && e.message) || e) });
  }
}
export async function handleSave(req, res) {
  setCORS(res);
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const url = new URL(req.url, 'http://local');
  if (!checkAuth(req, url)) return json(res, 401, { ok: false, error: '访问口令错误' });
  try {
    const body = await readBody(req);
    const result = await applySave(body || {});
    return json(res, 200, { ok: true, serverTime: Date.now(), ...result });
  } catch (e) {
    return json(res, 500, { ok: false, error: String((e && e.message) || e) });
  }
}

/* ---------- Edge 运行时（EdgeOne Pages / Cloudflare Pages Functions） ---------- */
export async function edgeHandle(kind, request, env) {
  setRuntimeEnv(env);
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-Access-Code'
  };
  const j = (status, obj) => new Response(JSON.stringify(obj), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors)
  });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const url = new URL(request.url);
  const headers = {};
  request.headers.forEach((v, k) => { headers[k] = v; });
  if (!checkAuth({ headers }, url)) return j(401, { ok: false, error: '访问口令错误' });
  try {
    if (kind === 'data') {
      const data = await fetchData();
      return j(200, Object.assign({ ok: true, serverTime: Date.now() }, data));
    }
    const body = await readBody(request);
    const result = await applySave(body || {});
    return j(200, Object.assign({ ok: true, serverTime: Date.now() }, result));
  } catch (e) {
    return j(500, { ok: false, error: String((e && e.message) || e) });
  }
}
