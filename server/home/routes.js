































export const HOME = '0.1';
export const ROUTES = ['relay', 'wake', 'copy'];
export const COPY_MAGIC = 'MODUCP01';                 
export const COPY_MIN = 8 + 4 + 16 + 12 + 16;          
export const COPY_MAX = 25 * 1024 * 1024;             
const RELAY_MAX = 64 * 1024, WAKE_MAX = 256 * 1024;    
const HELD_DAYS = 7, STALE = 24 * 3600e3, TRIES = 3;
const FRESH = 24 * 3600e3;       


const waitsOf = ctx => { const w = (ctx && ctx.waits) || {}, n = (v, d) => Number(v) > 0 ? Number(v) : d; return { poke: n(w.poke, 60000), held: n(w.held, 50000), lease: n(w.lease, 90000) }; };
const DEV = /^[A-Za-z0-9_-]{1,64}$/, DEVS_MAX = 64;
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const MCP_VERSION = '2026-07-28';
const NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;              
const COMPANION = /^[A-Za-z0-9_-]{1,80}$/;
const CALL = /^[a-z0-9-]{1,40}$/;
const enc = new TextEncoder(), dec = new TextDecoder();

function cors(env){
  return { 'Access-Control-Allow-Origin': (env && env.MODU_ORIGIN) || '*', 'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name',
    'Access-Control-Max-Age': '600', 'Vary': 'Origin' };
}
function json(env, status, o){ return new Response(JSON.stringify(o), { status, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors(env)) }); }
const fail = (env, status, code, message) => json(env, status, { v: 1, error: { code, message: message || code, retry: status >= 500 } });
function routesOf(env){
  const s = env && env.MODU_ROUTES;
  if (s == null || String(s).trim() === '') return ROUTES.slice();
  const want = String(s).split(/[\s,]+/).filter(Boolean);
  return ROUTES.filter(r => want.includes(r));
}
function mindsOf(env){
  const m = env && env.MODU_MINDS;
  if (!m) return {};
  if (typeof m === 'object') return m;
  try { const o = JSON.parse(String(m)); return o && typeof o === 'object' ? o : {}; } catch { return {}; }
}

function same(a, b){
  const x = enc.encode(String(a)), y = enc.encode(String(b));
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
}

export function tokenOk(header, env){
  const t = env && env.MODU_TOKEN; if (!t || String(t).length < 16) return false;   
  const m = /^Bearer\s+(.+)$/i.exec(String(header || '').trim());
  return !!m && same(m[1].trim(), String(t));
}
const authorised = (request, env) => tokenOk(request.headers.get('Authorization'), env);
async function bytesOf(request, max){
  const n = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(n) && n > max) return null;
  const b = new Uint8Array(await request.arrayBuffer());
  return b.length > max ? null : b;
}
const iso = ms => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const idPart = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'x';

function callId(text){
  try { const o = JSON.parse(text), a = o && o.params && o.params.arguments, id = (a && a.id) || (o && typeof o.id === 'string' ? o.id : '');
    return /^[a-z0-9-]{1,80}$/.test(String(id)) ? String(id) : ''; } catch { return ''; }
}

function pokeOf(text){
  try { const o = JSON.parse(text); if (!o || typeof o !== 'object') return null;
    const rpc = o.jsonrpc === '2.0' && o.params && typeof o.params === 'object', a = rpc ? o.params.arguments : o;
    const due = a && Array.isArray(a.due) ? a.due.map(String).filter(Boolean) : [];
    return due.length ? { due, rpc, rpcId: rpc ? (o.id == null ? null : o.id) : undefined, id: String((a && a.id) || '').slice(0, 80) } : null; } catch { return null; }
}
const RELAYED = who => 'wake-relayed/' + who;   
const INFLIGHT = who => 'wake-inflight/' + who; 
const ROUND = 'wake-round';                     
async function kvJSON(env, key){ try { const v = await env.HOME.get(key, { type: 'text' }); return v ? JSON.parse(v) : null; } catch { return null; } }
const kvPut = (env, key, o) => env.HOME.put(key, typeof o === 'string' ? o : JSON.stringify(o));













export function actOf(l, was, prev){
  if (!was) return { paused: true, quiet: true };   
  if (typeof l.dev === 'string' && DEV.test(l.dev) && 'act' in l){
    const seen = was.acts && typeof was.acts === 'object' ? was.acts[l.dev] : null;
    
    
    
    
    if (!seen || typeof seen !== 'object') return { paused: l.paused === true, quiet: false, first: true };
    const above = (v, s) => { const n = Number(v); return Number.isSafeInteger(n) && n > 0 && n > (Number(s) || 0); };
    return { paused: above(l.act, seen.p), quiet: above(l.quiet_act, seen.q) };
  }
  const p = prev && prev.limits && typeof prev.limits === 'object' ? prev.limits : null;
  if (!p) return { paused: l.paused === true, quiet: false };
  return { paused: p.paused !== l.paused, quiet: JSON.stringify(quietOf(p)) !== JSON.stringify(quietOf(l)) };
}
const quietOf = l => Array.isArray(l.quiet) ? l.quiet.map(String) : null;

function limitsAfter(l, was, prev, who, t){
  const a = actOf(l, was, prev), next = Object.assign({ paused: false, quiet: null, tz: 'UTC' }, was || {});
  let changed = !was;
  if (a.paused && next.paused !== (l.paused === true)){ next.paused = l.paused === true; changed = true; }
  if (a.quiet && JSON.stringify(next.quiet) !== JSON.stringify(quietOf(l))){ next.quiet = quietOf(l); changed = true; }
  if (a.paused || a.quiet){ next.at = t; next.from = who; }
  
  if (typeof l.tz === 'string' && l.tz && l.tz.length <= 64 && l.tz !== next.tz){ next.tz = l.tz; changed = true; }
  if (typeof l.dev === 'string' && DEV.test(l.dev) && 'act' in l && (a.paused || a.quiet || a.first)){
    const acts = Object.assign({}, next.acts && typeof next.acts === 'object' ? next.acts : {}), s = Object.assign({}, acts[l.dev] || {});
    const num = v => { const n = Number(v); return Number.isSafeInteger(n) && n > 0 ? n : 0; };
    if (a.paused || a.first) s.p = num(l.act);
    if (a.quiet || a.first) s.q = num(l.quiet_act);
    s.at = t; acts[l.dev] = s;
    const devs = Object.keys(acts); if (devs.length > DEVS_MAX) for (const d of devs.sort((x, y) => Number(acts[x].at) - Number(acts[y].at)).slice(0, devs.length - DEVS_MAX)) delete acts[d];
    next.acts = acts; changed = true;
  }
  if (!changed) return null;
  next.got = t;
  return next;
}
export async function handle(request, env = {}, ctx = {}){
  const now = typeof ctx.now === 'function' ? ctx.now : () => Date.now();
  const log = typeof ctx.log === 'function' ? ctx.log : (line => console.log(JSON.stringify(line)));
  const out = typeof ctx.fetch === 'function' ? ctx.fetch : (u, o) => fetch(u, o);
  const url = new URL(request.url), parts = url.pathname.split('/').filter(Boolean).map(p => { try { return decodeURIComponent(p); } catch { return '\u0000'; } });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env) });
  if (parts[0] !== 'modu') return fail(env, 404, 'not-here');
  if (!authorised(request, env)) return fail(env, 401, 'auth');
  const routes = routesOf(env), route = parts[1] || '';
  
  if (route === 'home' && parts.length === 2 && request.method === 'GET'){
    const o = { v: 1, home: HOME, routes };
    if (env.MODU_NAME) o.name = String(env.MODU_NAME).slice(0, 60);
    return json(env, 200, o);
  }
  if (!routes.includes(route)) return fail(env, 404, 'not-here');
  const who = parts[2] || '';

  
  if (route === 'relay'){
    if (parts.length !== 3 || request.method !== 'POST') return fail(env, 404, 'not-here');
    if (!COMPANION.test(who)) return fail(env, 404, 'unknown-companion');
    const mind = mindsOf(env)[who];
    if (!mind || !mind.url) return fail(env, 404, 'unknown-companion');
    const body = await bytesOf(request, RELAY_MAX);
    if (!body) return fail(env, 413, 'too-long');
    const name = String(request.headers.get('Mcp-Name') || '');
    log({ call: CALL.test(name) ? name : '', id: callId(dec.decode(body)), at: now() });
    
    
    
    const pk = name === 'poke' && routes.includes('wake') ? pokeOf(dec.decode(body)) : null;
    if (pk){
      const W = waitsOf(ctx);
      
      
      for (let i = 0; i < 8; i++){
        const r = (await kvJSON(env, RELAYED(who))) || {}, turns = r.turns && typeof r.turns === 'object' ? r.turns : {};
        if (i > 0 && pk.due.every(d => turns[d])) break;
        for (const d of pk.due) if (!turns[d]) turns[d] = now();
        for (const d of Object.keys(turns)) if (Number(turns[d]) < now() - HELD_DAYS * 864e5) delete turns[d];
        await kvPut(env, RELAYED(who), Object.assign({}, r, { turns }));
      }
      const h = await resultFor(env, who, pk.due, now, W);
      if (h === 'busy') return json(env, 503, { v: 1, error: { code: 'busy', message: 'his side is still answering this turn', retry: true, retry_after_s: 30 } });
      if (h) return json(env, 200, envelope(pk, h.answer));
    }
    const headers = { 'Content-Type': request.headers.get('Content-Type') || 'application/json', 'Accept': request.headers.get('Accept') || 'application/json, text/event-stream' };
    for (const h of ['MCP-Protocol-Version', 'Mcp-Method', 'Mcp-Name']){ const v = request.headers.get(h); if (v) headers[h] = v; }
    if (mind.token) headers.Authorization = 'Bearer ' + String(mind.token);
    
    
    
    const W = waitsOf(ctx), signal = pk && typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(W.poke) : undefined;
    if (pk){ const f = (await kvJSON(env, INFLIGHT(who))) || {}; for (const d of pk.due) f[d] = Date.now(); await kvPut(env, INFLIGHT(who), f); }
    const unreadOf = () => ({ v: 1, id: pk.id, text: '', unread: true });
    let his;
    try { his = await out(String(mind.url), Object.assign({ method: 'POST', headers, body }, signal ? { signal } : {})); }
    catch (e) {
      if (pk){
        
        if ((signal && signal.aborted) || !unsent(e)){ await keepRelayed(env, who, pk, unreadOf(), now()); await unmark(env, who, pk.due); return json(env, 200, envelope(pk, unreadOf())); }
        await unmark(env, who, pk.due);
      }
      return fail(env, 502, 'net', 'his side did not answer');
    }
    let text = null;
    if (pk){
      try { text = await his.text(); } catch { text = null; }
      const a = his.ok && text != null ? answerOf(text, pk.rpc) : { unread: true };
      const words = !!(a && typeof a === 'object' && !a.unread && String(a.text || '').trim());
      await keepRelayed(env, who, pk, words ? a : a && typeof a === 'object' && !a.unread ? { v: 1, id: pk.id, text: '' } : unreadOf(), now());
      await unmark(env, who, pk.due);
      if (text == null) return json(env, 200, envelope(pk, unreadOf()));   
    }
    
    if (his.status === 401) return json(env, 502, { v: 1, error: { code: 'his-auth', message: 'his side did not take his token', retry: false } });
    const back = Object.assign({ 'Content-Type': his.headers.get('Content-Type') || 'application/json' }, cors(env));
    return new Response(text != null ? text : his.body, { status: his.status, headers: back });
  }

  
  if (route === 'wake'){
    if (!COMPANION.test(who)) return fail(env, 404, 'not-here');
    if (parts.length === 3 && request.method === 'PUT'){
      const body = await bytesOf(request, WAKE_MAX);
      if (!body) return fail(env, 413, 'too-long');
      let copy; try { copy = JSON.parse(dec.decode(body)); } catch { copy = null; }
      if (!copy || typeof copy !== 'object' || Array.isArray(copy) || !Array.isArray(copy.jobs)) return fail(env, 400, 'bad-request');
      
      
      
      
      const l = copy.limits && typeof copy.limits === 'object' && !Array.isArray(copy.limits) && typeof copy.limits.paused === 'boolean' ? copy.limits : null;
      if (l){
        const next = limitsAfter(l, await kvJSON(env, 'wake-limits'), await kvJSON(env, 'wake/' + who), who, now());
        if (next) await kvPut(env, 'wake-limits', next);
      }
      await kvPut(env, 'wake/' + who, dec.decode(body));   
      const index = (await kvJSON(env, 'wake-index')) || [];
      if (!index.includes(who)){ index.push(who); await kvPut(env, 'wake-index', index); }
      return json(env, 200, { v: 1, kept: copy.jobs.length });
    }
    
    if (parts.length === 3 && request.method === 'DELETE'){
      for (const k of ['wake/' + who, 'wake-state/' + who, RELAYED(who), INFLIGHT(who)]) await env.HOME.delete(k);
      const index = (await kvJSON(env, 'wake-index')) || [];
      if (index.includes(who)) await kvPut(env, 'wake-index', index.filter(x => x !== who));
      return json(env, 200, { v: 1, gone: who });
    }
    if (parts.length === 4 && parts[3] === 'due' && request.method === 'GET'){
      const since = Number(url.searchParams.get('since')) || 0, t = now();
      const copy = (await kvJSON(env, 'wake/' + who)) || { jobs: [] }, st = (await kvJSON(env, 'wake-state/' + who)) || { held: [] };
      const due = (copy.jobs || []).filter(j => j && Number(j.at) > since && Number(j.at) <= t);
      
      const r = (await kvJSON(env, RELAYED(who))) || {}, turns = r.turns || {};
      
      
      const held = (st.held || []).filter(h => !h.silent && Number(h.at) > since && t - Number(h.at) < FRESH && !(Array.isArray(h.due) && h.due.some(d => turns[d]))).map(h => h.answer);
      
      
      
      
      
      const all = (st.calls || []).concat((Array.isArray(r.calls) ? r.calls : []).filter(c => c && c.unread));
      const calls = all.map((c, i) => { const due = Array.isArray(c.due) ? c.due.map(String) : [];
        const over = all.slice(i + 1).some(x => !x.relayed && Array.isArray(x.due) && x.due.some(d => due.includes(String(d))));
        
        return Object.assign({ id: String(c.id), at: Number(c.at), state: !due.length || over || c.unreached ? 'done' : due.some(d => turns[d] && Number(turns[d]) - Number(c.at) < FRESH) ? 'given' : t - Number(c.at) >= FRESH ? 'expired' : 'held' }, c.unread ? { unread: true } : {}); });
      
      const hers = await kvJSON(env, 'wake-limits'), limits = hers ? { paused: hers.paused === true, quiet: Array.isArray(hers.quiet) ? hers.quiet : null, tz: String(hers.tz || 'UTC') } : null;
      return json(env, 200, Object.assign({ v: 1, at: t, due, held, calls }, limits ? { limits } : {}));
    }
    return fail(env, 404, 'not-here');
  }

  
  if (route === 'copy'){
    if (parts.length !== 3 || !NAME.test(who)) return fail(env, 404, 'not-here');
    if (request.method === 'PUT'){
      const body = await bytesOf(request, COPY_MAX);
      if (!body) return fail(env, 413, 'too-long');
      if (body.length < COPY_MIN || dec.decode(body.subarray(0, 8)) !== COPY_MAGIC) return fail(env, 415, 'not-encrypted', 'copy takes only what the phone encrypted');
      await env.HOME.put('copy/' + who, body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength));
      return json(env, 200, { v: 1, at: now(), size: body.length });
    }
    if (request.method === 'GET'){
      const b = await env.HOME.get('copy/' + who, { type: 'arrayBuffer' });
      if (!b) return fail(env, 404, 'not-here');
      return new Response(b, { status: 200, headers: Object.assign({ 'Content-Type': 'application/octet-stream' }, cors(env)) });
    }
    return fail(env, 404, 'not-here');
  }
  return fail(env, 404, 'not-here');
}




function minuteIn(t, tz){
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t));
    const v = k => Number((p.find(x => x.type === k) || {}).value);
    return v('hour') * 60 + v('minute');
  } catch { const d = new Date(t); return d.getUTCHours() * 60 + d.getUTCMinutes(); }
}
const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export function inQuiet(t, quiet, tz){
  if (!Array.isArray(quiet) || quiet.length !== 2) return false;
  const a = hm(quiet[0]), b = hm(quiet[1]); if (a == null || b == null || a === b) return false;
  const m = minuteIn(t, tz); return a < b ? m >= a && m < b : m >= a || m < b;
}

export function heldBack(limits, st, t){
  const l = limits && typeof limits === 'object' ? limits : {};
  if (l.paused === true) return 'paused';
  if (inQuiet(t, l.quiet, l.tz)) return 'quiet';
  if (!(Number(l.cap_left) - (Number(st && st.sent) || 0) > 0)) return 'cap';
  return '';
}



const UNSENT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EAI_NONAME', 'EAI_FAIL', 'ENETUNREACH', 'EHOSTUNREACH', 'ERR_INVALID_URL', 'UND_ERR_CONNECT_TIMEOUT']);
function unsent(e){
  const codes = [];
  for (let x = e, i = 0; x && typeof x === 'object' && i < 4; x = x.cause, i++){
    if (x.code) codes.push(String(x.code));
    if (Array.isArray(x.errors)) for (const y of x.errors) if (y && y.code) codes.push(String(y.code));
  }
  return codes.length > 0 && codes.every(c => UNSENT.has(c));
}



async function poke(out, mind, req, wait){
  const body = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'poke', arguments: req, _meta: {
    'io.modelcontextprotocol/protocolVersion': MCP_VERSION, 'io.modelcontextprotocol/clientInfo': { name: 'modu-home', version: HOME }, 'io.modelcontextprotocol/clientCapabilities': {} } } };
  const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream', 'MCP-Protocol-Version': MCP_VERSION, 'Mcp-Method': 'tools/call', 'Mcp-Name': 'poke' };
  if (mind.token) headers.Authorization = 'Bearer ' + String(mind.token);
  
  
  const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(wait || 60000) : undefined;
  const err = e => e instanceof Error ? e : new Error(String(e));
  let r, text;
  try { r = await out(String(mind.url), { method: 'POST', headers, body: JSON.stringify(body), signal }); }
  catch (e) {
    
    
    if (!(signal && signal.aborted) && unsent(e)) throw Object.assign(err(e), { unsent: true });
    throw Object.assign(err(e), { late: true });
  }
  if (!r.ok) throw Object.assign(new Error('his side answered ' + r.status), { status: r.status });   
  
  try { text = await r.text(); } catch { return { unread: true }; }   
  return answerOf(text, true);
}


function answerOf(text, rpc){
  let msg = null;
  if (/^\s*\{/.test(text)){ try { msg = JSON.parse(text); } catch { return { unread: true }; } }   
  else {
    
    for (const ev of text.split(/\r?\n\r?\n/)){
      const data = ev.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).replace(/^ /, '')).join('\n');
      if (!data) continue;
      try { const o = JSON.parse(data); if (o && (o.result || o.error)) msg = o; } catch {}
    }
  }
  if (!rpc) return msg && typeof msg === 'object' && !Array.isArray(msg) && !msg.error ? msg : { unread: true };
  const res = msg && msg.result;
  if (msg && (msg.error || (res && res.isError))) return { unread: true, failed: true };
  if (!res) return { unread: true };
  if (res.structuredContent && typeof res.structuredContent === 'object') return res.structuredContent;
  const block = (res.content || []).find(c => c && c.type === 'text');
  try { return block ? JSON.parse(block.text) : {}; } catch { return { unread: true }; }
}


export function dayIn(t, tz){
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t)); }
  catch { return new Date(t).toISOString().slice(0, 10); }
}
async function unmark(env, who, turns){ const f = (await kvJSON(env, INFLIGHT(who))) || {}; for (const d of turns) delete f[d]; await kvPut(env, INFLIGHT(who), f); }









async function resultFor(env, who, due, now, W){
  const find = async () => { const st = (await kvJSON(env, 'wake-state/' + who)) || {}, t = now();
    const mine = (st.held || []).filter(x => x && Array.isArray(x.due) && x.due.some(d => due.includes(String(d))) && t - Number(x.at) < FRESH).pop();
    if (mine) return mine;
    
    const rh = ((await kvJSON(env, RELAYED(who))) || {}).held || {};
    return due.map(d => rh[d]).filter(x => x && typeof x === 'object' && t - Number(x.at) < FRESH).pop() || null; };
  const busy = async () => { const f = (await kvJSON(env, INFLIGHT(who))) || {}; return due.some(d => f[d] && Date.now() - Number(f[d]) < W.poke + 5000); };
  let h = await find();
  const end = Date.now() + W.held;
  while (!h && Date.now() < end && await busy()){ await sleep(Math.min(150, W.held / 20)); h = await find(); }
  if (h) return h;
  h = await find();
  return h || (await busy() ? 'busy' : null);
}

const envelope = (pk, a) => pk.rpc ? { jsonrpc: '2.0', id: pk.rpcId, result: { structuredContent: a, content: [{ type: 'text', text: JSON.stringify(a) }] } } : a;



async function keepRelayed(env, who, pk, answer, at){
  const entry = { at, due: pk.due, answer, relayed: true }, words = !!String(answer.text || '').trim();
  const call = Object.assign({ id: 'r-' + (pk.id || pk.due[0]), at, due: pk.due, answered: words, relayed: true }, answer.unread ? { unread: true } : {});
  for (let i = 0; i < 8; i++){
    const r = (await kvJSON(env, RELAYED(who))) || {}, held = r.held && typeof r.held === 'object' ? r.held : {}, calls = Array.isArray(r.calls) ? r.calls : [];
    if (i > 0 && pk.due.every(d => held[d] && Number(held[d].at) === at)) break;
    for (const d of pk.due) held[d] = entry;
    if (!calls.some(c => c && c.id === call.id && Number(c.at) === at)) calls.push(call);
    for (const d of Object.keys(held)) if (!(Number(held[d].at) > at - HELD_DAYS * 864e5)) delete held[d];
    await kvPut(env, RELAYED(who), Object.assign({}, r, { held, calls: calls.filter(c => Number(c.at) > at - HELD_DAYS * 864e5) }));
  }
}

async function callTurn(env, who, j, st, ctx){
  const { t, out, log, mind, copy, W, hold, clock } = ctx;
  const was = st.poked[j.id], turns = [].concat(j.due || []).map(String);
  
  
  if (heldBack(limitsFor(copy, ctx.hers), st, clock())) return 'held';
  if (!(await hold())) return 'stop';   
  if (turns.length){
    const f = (await kvJSON(env, INFLIGHT(who))) || {};
    
    if (turns.every(d => f[d] && Date.now() - Number(f[d]) < W.poke + 5000)) return 'relayed';
    for (const d of turns) f[d] = Date.now(); await kvPut(env, INFLIGHT(who), f);
    
    
    const relayed = ((await kvJSON(env, RELAYED(who))) || {}).turns || {};
    if (turns.every(d => relayed[d])){ await unmark(env, who, turns); return 'relayed'; }
  }
  
  
  
  const hers = await kvJSON(env, 'wake-limits'), limits = limitsFor(copy, hers), now = clock();
  const day = dayIn(now, limits.tz); if (st.day !== day){ st.day = day; st.sent = 0; }
  if (heldBack(limits, st, now)){ if (turns.length) await unmark(env, who, turns); return 'held'; }
  const req = { v: 1, id: `p-${idPart(who)}-${Number(j.at)}`.slice(0, 80), companion: { id: who }, at: iso(now), reason: 'tick',
    since_last: { her: null, his: null }, quiet_until: null, cap_left: Math.max(0, Number(limits.cap_left) - st.sent), due: turns,
    phone: { tz: String(limits.tz || 'UTC') }, try: ((was && was.tries) || 0) + 1 };
  log({ call: 'poke', id: req.id, at: now });
  st.sent++;   
  
  
  const unread = { v: 1, id: req.id, text: '', unread: true };
  let answer = null, answered = false, failed = false;
  try {
    const a = await poke(out, mind, req, W.poke);
    st.poked[j.id] = { at: t, done: true };
    answered = !!(a && typeof a === 'object' && !a.unread && String(a.text || '').trim());
    answer = answered ? a : a && typeof a === 'object' && !a.unread ? { v: 1, id: req.id, text: '' } : unread;
  } catch (e) {
    failed = true;
    
    
    if (e && e.unsent) st.poked[j.id] = { at: t, tries: ((was && was.tries) || 0) + 1 };
    else { st.poked[j.id] = { at: t, done: true, late: !(e && e.status) }; answer = unread; }
  }
  st.calls.push(Object.assign({ id: req.id, at: t, due: turns, answered }, failed ? { failed: true } : {}, failed && !answer ? { unreached: true } : {}, answer && answer.unread ? { unread: true } : {}));
  if (turns.length && answer) st.held.push(Object.assign({ at: t, job: String(j.id), due: turns, answer }, answered ? {} : { silent: true }));
  return 'called';
}

const limitsFor = (copy, hers) => Object.assign({}, copy.limits && typeof copy.limits === 'object' ? copy.limits : {},
  hers && typeof hers === 'object' ? { paused: hers.paused === true, quiet: hers.quiet, tz: hers.tz } : {});

export async function tick(env = {}, ctx = {}){
  const t = typeof ctx.now === 'function' ? ctx.now() : Date.now(), wall0 = Date.now();
  const log = typeof ctx.log === 'function' ? ctx.log : (line => console.log(JSON.stringify(line)));
  const out = typeof ctx.fetch === 'function' ? ctx.fetch : (u, o) => fetch(u, o);
  
  
  const clock = () => Math.max(typeof ctx.now === 'function' ? Number(ctx.now()) || 0 : Date.now(), t + (Date.now() - wall0));
  if (!routesOf(env).includes('wake')) return { poked: 0 };
  const W = waitsOf(ctx);
  
  
  
  const me = 'r-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);
  const hold = async () => {
    const L = await kvJSON(env, ROUND);
    if (L && L.id !== me && Date.now() - Number(L.at) < W.lease) return false;
    await kvPut(env, ROUND, { id: me, at: Date.now() });
    return true;
  };
  if (!(await hold())) return { poked: 0, busy: true };
  try {
    const minds = mindsOf(env), index = (await kvJSON(env, 'wake-index')) || [], hers = await kvJSON(env, 'wake-limits');
    let poked = 0, stop = false;
    for (const who of index){
      if (stop) break;
      const copy = await kvJSON(env, 'wake/' + who); if (!copy) continue;
      const st = Object.assign({ poked: {}, held: [], calls: [], sent: 0, day: '' }, (await kvJSON(env, 'wake-state/' + who)) || {});
      if (!Array.isArray(st.calls)) st.calls = [];
      if (!Array.isArray(st.held)) st.held = [];
      let removed = false;
      const before = JSON.stringify(st);
      st.held = st.held.filter(h => Number(h.at) > t - HELD_DAYS * 864e5);
      st.calls = st.calls.filter(c => Number(c.at) > t - HELD_DAYS * 864e5);
      const day = dayIn(t, limitsFor(copy, hers).tz); if (st.day !== day){ st.day = day; st.sent = 0; }
      const mind = minds[who];
      
      if (copy.outside === true && mind && mind.url){
        for (const j of (copy.jobs || [])){
          if (!j || !j.id || !j.poke || Number(j.at) > t || Number(j.at) < t - STALE) continue;
          const was = st.poked[j.id]; if (was && (was.done || (was.tries || 0) >= TRIES)) continue;
          const r = await callTurn(env, who, j, st, { t, out, log, mind, copy, W, hold, hers, clock });
          if (r === 'stop'){ stop = true; break; }
          if (r !== 'called') continue;
          poked++;
          
          if (!((await kvJSON(env, 'wake-index')) || []).includes(who)){ removed = true; await env.HOME.delete(INFLIGHT(who)); break; }
          await kvPut(env, 'wake-state/' + who, st);   
          const turns = [].concat(j.due || []).map(String);
          if (turns.length) await unmark(env, who, turns);
        }
      }
      if (removed || stop) continue;   
      for (const id of Object.keys(st.poked)) if (Number(st.poked[id].at) < t - HELD_DAYS * 864e5) delete st.poked[id];
      if (JSON.stringify(st) !== before && ((await kvJSON(env, 'wake-index')) || []).includes(who)) await kvPut(env, 'wake-state/' + who, st);
    }
    return { poked };
  } finally {
    try { const L = await kvJSON(env, ROUND); if (L && L.id === me) await env.HOME.delete(ROUND); } catch {}
  }
}
