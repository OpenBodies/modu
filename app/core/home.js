









(function(core){
'use strict';
const { emit, clone } = core;

const HOME_KEY = 'modu-home', TOKEN_KEY = 'modu-home-token', SEEN_KEY = 'modu-home-seen';


const MINE_KEY = 'modu-home-mine';



const HER_KEY = 'modu-home-her';
const ROUTE = /^[a-z0-9-]{1,40}$/, NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;
const COPY_MAGIC = 'MODUCP01', COPY_MAX = 25 * 1024 * 1024, ITERATIONS = 600000;
const DUE_EVERY = 5 * 60000, JOBS_MAX = 200;
const memPrefs = new Map();
function prefs(){
  if (core.env && core.env.prefs) return core.env.prefs;
  try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; } catch {}
  return { getItem: k => memPrefs.has(k) ? memPrefs.get(k) : null, setItem: (k, v) => { memPrefs.set(k, String(v)); }, removeItem: k => { memPrefs.delete(k); } };
}
const readJSON = k => { try { const v = JSON.parse(prefs().getItem(k) || 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; } };
const fail = (code, message, status) => Object.assign(new Error(message || code), { code, status: Number(status) || 0 });
const notHere = route => fail('not-here', `这个服务器没有「${route}」`);

function kept(){ const h = readJSON(HOME_KEY); return h && h.url && Array.isArray(h.routes) ? h : null; }
function token(){ try { return String(prefs().getItem(TOKEN_KEY) || ''); } catch { return ''; } }

function address(u){
  let x; try { x = new URL(String(u || '').trim()); } catch { throw fail('bad-url', '这个地址打不开'); }
  const local = /^(127\.0\.0\.1|localhost|\[::1\])$/i.test(x.hostname);
  if (!(x.protocol === 'https:' || (x.protocol === 'http:' && local))) throw fail('bad-url', '地址要以 https:// 开头');
  if (x.username || x.password) throw fail('bad-url', '地址里不能带用户名或密码');
  return (x.origin + x.pathname).replace(/\/+$/, '');
}


const WAIT_S = 15, WAIT_COPY_S = 120;
async function ask(base, tok, path, o = {}){
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  let timer = null;
  const late = new Promise((_, no) => { timer = setTimeout(() => { try { if (ctl) ctl.abort(); } catch {} no(fail('timeout', '服务器没有回答')); }, (o.wait_s || WAIT_S) * 1000); });
  const go = (async () => {
    let r;
    try { r = await core.hostFetch(base + path, Object.assign({ method: o.method || 'GET', headers: Object.assign({ Authorization: 'Bearer ' + tok }, o.type ? { 'Content-Type': o.type } : {}), body: o.body }, ctl ? { signal: ctl.signal } : {})); }
    catch(e){ throw fail('net', '连不上这个服务器'); }
    if (r.status === 401) throw fail('auth', '服务器不认这个口令', 401);
    if (r.status === 404) throw fail('none', '服务器上没有这个', 404);
    if (!r.ok) throw fail(r.status === 413 ? 'too-long' : 'server', `服务器回答 ${r.status}`, r.status);
    if (o.read === 'bytes') return new Uint8Array(await r.arrayBuffer());
    return r.json().catch(() => null);
  })();
  try { return await Promise.race([go, late]); } finally { clearTimeout(timer); }
}
const call = (path, o) => { const h = kept(); if (!h) throw fail('not-bound', '还没有连上服务器'); return ask(h.url, token(), path, o); };


async function bind(o){
  if (o == null){ forget(); return null; }
  const base = address(o.url), tok = String(o.token || '').trim();
  if (!tok) throw fail('auth', '需要服务器的口令');
  const a = await ask(base, tok, '/modu/home');
  if (!a || !Array.isArray(a.routes)) throw fail('not-home', '这不是一个家里的服务器');
  const h = { v: 1, url: base, home: String(a.home || ''), routes: a.routes.map(String).filter(r => ROUTE.test(r)), at: core.now().getTime() };
  if (a.name) h.name = String(a.name).slice(0, 60);
  try { prefs().setItem(HOME_KEY, JSON.stringify(h)); prefs().setItem(TOKEN_KEY, tok); } catch {}
  emit('home', { op: 'bound', routes: h.routes.slice() });
  return info();
}
function forget(){
  const had = !!kept();
  try { for (const k of [HOME_KEY, TOKEN_KEY, SEEN_KEY, MINE_KEY]) prefs().removeItem(k); } catch {}
  if (had) emit('home', { op: 'forgot' });
}
function info(){ const h = kept(); if (!h) return null; const o = { url: h.url, routes: h.routes.slice(), home: h.home }; if (h.name) o.name = h.name; return o; }
function has(route){ const h = kept(); return !!(h && h.routes.includes(String(route))); }


const cid = id => id == null ? String(core.currentId || '') : String(id);
const mine = () => { const m = readJSON(MINE_KEY) || {}; if (!m.wrote || typeof m.wrote !== 'object') m.wrote = {}; return m; };
const keepMine = m => { try { prefs().setItem(MINE_KEY, JSON.stringify(m)); } catch {} };


function deviceZone(){ try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } }

function hers(){ let r = {}; try { r = core.loadReach() || {}; } catch {} return { paused: !!r.paused, quiet: Array.isArray(r.quiet) ? r.quiet.map(String) : null, pausedAt: Number(r.pausedAt) || 0 }; }





function herStamp(){
  const h = hers(), t = core.now().getTime();
  let s = readJSON(HER_KEY);
  if (!s || typeof s.dev !== 'string' || !s.dev){
    let r = ''; try { const b = globalThis.crypto.getRandomValues(new Uint8Array(12)); r = Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); } catch { r = Math.random().toString(36).slice(2) + t.toString(36); }
    s = { dev: 'd-' + r, act: h.paused ? 1 : 0, quiet_act: 0, paused: h.paused, quiet: h.quiet, at: h.paused ? h.pausedAt || t : 0 };
  } else {
    if (s.paused === h.paused && JSON.stringify(s.quiet) === JSON.stringify(h.quiet)) return s;
    if (s.paused !== h.paused){ s.act = (Number(s.act) || 0) + 1; s.paused = h.paused; }
    if (JSON.stringify(s.quiet) !== JSON.stringify(h.quiet)){ s.quiet_act = (Number(s.quiet_act) || 0) + 1; s.quiet = h.quiet; }
    s.at = h.paused && h.pausedAt ? h.pausedAt : t;
  }
  try { prefs().setItem(HER_KEY, JSON.stringify(s)); } catch {}
  return s;
}
core.listeners.add((ev, d) => { if (ev === 'reach' && d && d.op === 'settings' && kept()) herStamp(); });   
async function limits(){
  const t = core.now().getTime(), reach = core.reach, her = herStamp();
  let sent = 0; try { const s = await reach.state(); sent = Number(((s.days || {})[core.isoDay(new Date(t))] || {}).sent) || 0; } catch {}
  const q = core.param('initiative.quiet_hours', ['00:30', '08:00']);
  const quiet = Array.isArray(q) && q.length === 2 ? q.map(String) : null;
  
  
  return { cap_left: Math.max(0, (reach ? reach.cap() : 0) - sent), quiet, paused: her.paused, tz: deviceZone(), at: Number(her.at) || 0, sent: t, dev: her.dev, act: Number(her.act) || 0, quiet_act: Number(her.quiet_act) || 0 };
}



function viaRelay(id){
  const h = kept(); if (!h) return false;
  let c = null; try { c = core.minds && core.minds.config ? core.minds.config(id) : null; } catch { c = null; }
  return !!(c && c.url && String(c.url).replace(/\/+$/, '') === h.url + '/modu/relay/' + encodeURIComponent(id));
}


function wakeJob(j, relay){
  const o = { id: String(j.id), at: Number(j.at), title: '', line: '', kind: String(j.kind), owner: String(j.owner) };
  if (j.expire != null) o.expire = Number(j.expire);
  if (j.owner === 'core' && j.kind === 'door-later' && j.payload && j.payload.id){ o.due = [String(j.payload.id)]; if (relay) o.poke = true; }
  return o;
}
let syncing = null, again = false;
async function syncNow(id){
  const H = core.companionOf ? core.companionOf() : null;   
  const relay = viaRelay(id);
  const jobs = (await core.jobs.list({ state: 'pending' })).filter(j => j && j.id).sort((a, b) => a.at - b.at).slice(0, JOBS_MAX).map(j => wakeJob(j, relay));
  const outside = !!(core.door && typeof core.door.outside === 'function' && core.door.outside());
  const body = JSON.stringify({ v: 1, outside, jobs, limits: await limits() });
  if (cid() !== id || (H && !H.same())) return null;   
  const m = mine(); m.wrote[id] = jobs.map(j => j.id); keepMine(m);   
  return call('/modu/wake/' + encodeURIComponent(id), { method: 'PUT', type: 'application/json', body });
}

function sync(contactId){
  if (!has('wake')) return Promise.resolve(null);
  retryGone();
  const id = cid(contactId);
  if (!id || id !== cid()) return Promise.resolve(null);   
  if (syncing){ if (syncing.id === id){ again = true; return syncing; } return syncing.then(() => sync(contactId), () => sync(contactId)); }   
  syncing = (async () => { let r = null; do { again = false; r = await syncNow(id); } while (again); return r; })().finally(() => { syncing = null; });
  syncing.id = id;
  return syncing;
}
const lastDue = new Map(), dueing = new Map();   
function due(contactId, o = {}){
  if (!has('wake')) return Promise.resolve({ due: [], held: [] });
  const id = cid(contactId), t = core.now().getTime();
  if (!id) return Promise.resolve({ due: [], held: [] });
  retryGone();
  if (dueing.has(id)) return dueing.get(id);
  if (!o.force && t - (lastDue.get(id) || 0) < DUE_EVERY) return Promise.resolve({ due: [], held: [] });
  lastDue.set(id, t);
  
  
  const J = id === cid() ? (core.companionOf ? core.companionOf().jobs : core.jobs) : null, held0 = (mine().wrote[id] || []).map(String), p = (async () => {
    const all = readJSON(SEEN_KEY) || {}, seen = Object.assign({ since: t - 864e5, rung: [], heard: [], counted: [], unread: [] }, all[id] || {});
    if (!Array.isArray(seen.counted)) seen.counted = [];
    if (!Array.isArray(seen.unread)) seen.unread = [];
    const a = await call(`/modu/wake/${encodeURIComponent(id)}/due?since=${Math.max(0, Number(seen.since) || 0)}`);
    const out = { due: [], held: [], unread: [] };
    for (const n of (a && a.due) || []){
      if (!n || !n.id || seen.rung.includes(String(n.id))) continue;
      seen.rung.push(String(n.id));
      
      if (held0.includes(String(n.id)) || (J && await J.get(n.id))) continue;
      out.due.push(clone(n));
    }
    
    
    for (const h of (a && a.held) || []){
      if (!h || !h.id || seen.heard.includes(String(h.id))) continue;
      seen.heard.push(String(h.id)); out.held.push(clone(h));
    }
    
    
    
    for (const c of (a && a.calls) || []){
      if (!c || !c.id || seen.counted.includes(String(c.id)) || !['done', 'expired'].includes(c.state)) continue;
      seen.counted.push(String(c.id));
      try { if (core.calls && core.calls.note) core.calls.note('door-poke', [{ role: 'user', content: '' }], {})(''); } catch {}
    }
    
    
    
    for (const c of (a && a.calls) || []){
      if (!c || !c.id || c.unread !== true || seen.unread.includes(String(c.id))) continue;
      seen.unread.push(String(c.id)); out.unread.push({ id: String(c.id), at: Number(c.at) || 0 });
    }
    seen.rung = seen.rung.slice(-200); seen.heard = seen.heard.slice(-200); seen.counted = seen.counted.slice(-400); seen.unread = seen.unread.slice(-200);
    
    if (a && a.limits && typeof a.limits === 'object') out.limits = { paused: a.limits.paused === true, quiet: Array.isArray(a.limits.quiet) ? a.limits.quiet.map(String) : null, tz: String(a.limits.tz || '') };
    if (Number(a && a.at)) seen.since = Number(a.at);
    all[id] = seen; try { prefs().setItem(SEEN_KEY, JSON.stringify(all)); } catch {}
    if (out.held.length) emit('home', { op: 'held', companion: id, held: out.held.length });
    return out;
  })().finally(() => { dueing.delete(id); });
  dueing.set(id, p);
  return p;
}


const enc = new TextEncoder(), dec = new TextDecoder();
function subtle(){ const c = globalThis.crypto; if (!c || !c.subtle || !c.getRandomValues) throw fail('no-crypto', '这个浏览器不能加密'); return c; }
async function keyOf(c, pass, salt, n){
  const base = await c.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return c.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: n }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function bytesOf(blob){
  if (blob instanceof Uint8Array) return blob;
  if (blob instanceof ArrayBuffer) return new Uint8Array(blob);
  if (blob && typeof blob.arrayBuffer === 'function') return new Uint8Array(await blob.arrayBuffer());
  if (typeof blob === 'string') return enc.encode(blob);
  throw fail('bad-request', '要存的东西读不出来');
}
async function put(name, blob, pass){
  if (!has('copy')) throw notHere('copy');
  if (!NAME.test(String(name || ''))) throw fail('bad-request', '名字只能用 a-z 0-9 -');
  if (!pass || typeof pass !== 'string') throw fail('pass', '需要一个密码');
  const c = subtle(), data = await bytesOf(blob);
  if (data.length > COPY_MAX - 64) throw fail('too-long', '超过 25 MB 了');
  const salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12));
  
  const ct = new Uint8Array(await c.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(name) }, await keyOf(c, pass, salt, ITERATIONS), data));
  const box = new Uint8Array(8 + 4 + 16 + 12 + ct.length);
  box.set(enc.encode(COPY_MAGIC), 0); new DataView(box.buffer).setUint32(8, ITERATIONS); box.set(salt, 12); box.set(iv, 28); box.set(ct, 40);
  return call('/modu/copy/' + name, { method: 'PUT', type: 'application/octet-stream', body: box, wait_s: WAIT_COPY_S });
}
const aad = name => enc.encode('modu-copy/0.1|' + name);

const ROUNDS_MIN = 100000, ROUNDS_MAX = 5000000;
async function get(name, pass){
  if (!has('copy')) throw notHere('copy');
  if (!NAME.test(String(name || ''))) throw fail('bad-request', '名字只能用 a-z 0-9 -');
  const c = subtle(), box = await call('/modu/copy/' + name, { read: 'bytes', wait_s: WAIT_COPY_S });
  if (box.length < 56 || dec.decode(box.subarray(0, 8)) !== COPY_MAGIC) throw fail('server', '服务器给回来的不是加密的副本');
  const n = new DataView(box.buffer, box.byteOffset).getUint32(8);
  if (!(n >= ROUNDS_MIN && n <= ROUNDS_MAX)) throw fail('server', '这份副本的格式不对');
  let data;
  try { data = await c.subtle.decrypt({ name: 'AES-GCM', iv: box.subarray(28, 40), additionalData: aad(name) }, await keyOf(c, String(pass || ''), box.subarray(12, 28), n), box.subarray(40)); }
  catch { throw fail('pass', '密码不对，打不开这份副本'); }
  return typeof Blob === 'function' ? new Blob([data]) : new Uint8Array(data);
}




function headersFor(url){
  const h = kept(); if (!h) return {};
  let x, b; try { x = new URL(String(url || '')); b = new URL(h.url); } catch { return {}; }
  const base = b.pathname.replace(/\/+$/, '') + '/modu/';
  if (x.origin !== b.origin || !x.pathname.startsWith(base) || x.username || x.password) return {};
  const tok = token(); return tok ? { Authorization: 'Bearer ' + tok } : {};
}







async function gone(id){
  const m = mine(); if (!Array.isArray(m.gone)) m.gone = []; if (!m.gone.includes(id)) m.gone.push(id); delete m.wrote[id]; keepMine(m);
  const all = readJSON(SEEN_KEY); if (all && all[id]){ delete all[id]; try { prefs().setItem(SEEN_KEY, JSON.stringify(all)); } catch {} }
  lastDue.delete(id);
  const path = '/modu/wake/' + encodeURIComponent(id);
  await call(path, { method: 'PUT', type: 'application/json', body: JSON.stringify({ v: 1, outside: false, jobs: [], limits: await limits() }) });
  const m2 = mine(); m2.gone = (m2.gone || []).filter(x => x !== id); keepMine(m2);
  try { return await call(path, { method: 'DELETE' }); } catch { return null; }   
}
let retrying = false;
function retryGone(){
  if (retrying) return; const ids = (readJSON(MINE_KEY) || {}).gone; if (!Array.isArray(ids) || !ids.length) return;
  retrying = true;
  Promise.all(ids.map(id => removed(id))).finally(() => { retrying = false; });
}
const going = new Map();   
function removed(id){
  id = String(id || ''); if (!id || !has('wake')) return Promise.resolve(null);
  if (going.has(id)) return going.get(id);
  const p = gone(id).catch(e => { console.error(e); return null; }).finally(() => { going.delete(id); });
  going.set(id, p); return p;
}
const ownRemove = core.removeContact;
if (typeof ownRemove === 'function') core.removeContact = async (id, ...rest) => { const r = await ownRemove(id, ...rest); await removed(id); return r; };


let listedHere = null;
core.listeners.add((ev, list) => {
  if (ev !== 'contacts' || !Array.isArray(list)) return;
  const here = new Set(list.map(c => String(c && c.id)).filter(Boolean));
  if (listedHere && has('wake')) for (const id of listedHere) if (!here.has(id)) removed(id);
  listedHere = here;
});

const home = Object.freeze({ bind, forget, info, has, headersFor, wake: Object.freeze({ sync, due }), copy: Object.freeze({ put, get }), HOME: '0.1' });
Object.assign(core, { home });
})(globalThis[Symbol.for('modu.core')]);
