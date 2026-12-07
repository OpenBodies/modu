


(function(core){
'use strict';
const { emit, store, now, clone, isoDay, records } = core;







const DOORS = Object.freeze(['0.1']);
const NAME = /^[a-z0-9-]{1,40}$/;

const PHONE_KEYS = Object.freeze(['tz', 'lang', 'her_name', 'screen', 'session', 'since_last', 'cap_left', 'quiet_until', 'events', 'shared']);
const CODES = Object.freeze(['busy', 'too-long', 'bad-request', 'unknown-companion', 'auth', 'not-supported', 'internal']);
const LEAD = ['modu', 'theirs', 'off'];

function table(what, check){
  const rows = new Map();
  return Object.freeze({
    add(name, row){
      const n = String(name == null ? '' : name);
      if (!NAME.test(n)) throw new Error(`door: the ${what} name "${n}" takes a-z 0-9 - only, at most 40`);
      if (rows.has(n)) throw new Error(`door: the ${what} "${n}" is in the table already`);
      const r = Object.freeze(Object.assign({}, row || {}));
      if (check) check(n, r, rows);
      rows.set(n, r);
      return n;
    },
    names(){ return [...rows.keys()]; },
    get(name){ const r = rows.get(String(name)); return r ? Object.assign({}, r) : null; },
  });
}
const calls = table('door call', (n, r, rows) => {
  const p = String(r.prefix || '');
  if (!/^[a-z]{1,8}$/.test(p)) throw new Error(`door: the call "${n}" needs an id prefix (a-z, at most 8)`);
  for (const [k, o] of rows) if (o.prefix === p) throw new Error(`door: the prefix "${p}" of "${n}" is the prefix of "${k}" already`);
});
const asks = table('kind of ask', (n, r) => {
  if (!['phone', 'her'].includes(r.by)) throw new Error(`door: the ask "${n}" needs by: 'phone' or 'her'`);
  if (!Array.isArray(r.context)) throw new Error(`door: the ask "${n}" needs its context keys`);
});





calls.add('manifest', { prefix: 'm', wait_s: 10, bare: true });
calls.add('turn', { prefix: 't', wait_s: 120, needs: ['from', 'text', 'phone'], chat: true });   
calls.add('poke', { prefix: 'p', wait_s: 60, needs: ['reason', 'since_last', 'cap_left'] });
calls.add('ask', { prefix: 'a', wait_s: 120, needs: ['what', 'context'] });
asks.add('day', { by: 'phone', context: ['day'], once: 'day', life: 'sketch' });
asks.add('post', { by: 'phone', context: ['day', 'slot'], life: 'post' });
asks.add('comment', { by: 'her', context: ['post', 'thread'], life: 'reaction' });
asks.add('letter', { by: 'her', context: ['letter', 'earlier'] });
asks.add('likes', { by: 'phone', context: ['app', 'shelf'], once: 'day' });



const MODU = Object.freeze({ id: 'modu', outside: false,
  manifest: async () => ({ v: 1, doors: DOORS.slice(), name: store.name || '', calls: calls.names(), asks: asks.names(), has: { memory: true, day: true, mood: true, later: true } }),
  call: (name, req, own) => own() });
const kinds = new Map([['modu', () => MODU]]);
const bound = new Map();   
const CONFIG = { type: 'mind', id: 'config' };
const cid = id => id == null ? String(core.currentId || '') : String(id);


const unreachable = kind => Object.freeze({ id: String(kind), outside: true, missing: true,
  manifest: async () => { throw Object.assign(new Error(`door: no way to "${kind}" on this phone`), { code: 'net', retry: true }); },
  call: async () => { throw Object.assign(new Error(`door: no way to "${kind}" on this phone`), { code: 'net', retry: true }); } });
function of(contactId){
  const b = bound.get(cid(contactId));
  if (!b || !b.config || b.config.mind === 'modu') return MODU;
  if (!b.mind){
    const make = kinds.get(b.config.mind);
    if (!make) return unreachable(b.config.mind);
    const m = make(clone(b.config));
    if (!m || typeof m.call !== 'function' || typeof m.manifest !== 'function') throw new Error(`door: the kind "${b.config.mind}" made no mind`);
    b.mind = m.outside === false && m !== MODU ? Object.assign({}, m, { outside: true }) : m;
  }
  return b.mind;
}
const outside = contactId => { try { return of(contactId).outside === true; } catch { return false; } };
const minds = Object.freeze({
  
  add(kind, make){
    const k = String(kind || '');
    if (!NAME.test(k)) throw new Error(`door: the kind "${k}" takes a-z 0-9 - only`);
    if (kinds.has(k)) throw new Error(`door: the kind "${k}" is there already`);
    if (typeof make !== 'function') throw new Error('door: minds.add needs make(config)');
    kinds.set(k, make);
    for (const b of bound.values()) if (b.config && b.config.mind === k) b.mind = null;
    return k;
  },
  
  
  async bind(contactId, o = {}){
    const id = cid(contactId), mind = String((o && o.mind) || 'modu');
    if (!NAME.test(mind)) throw new Error(`door: the kind "${mind}" takes a-z 0-9 - only`);
    const lead = {};
    for (const [k, v] of Object.entries((o && o.lead) || {})) if (NAME.test(k) && LEAD.includes(v)) lead[k] = v;
    const config = Object.assign({}, clone(o || {}), { mind, lead });
    if (config.url != null) config.url = String(config.url);
    delete config.token;   
    
    if (config.url && /^[a-z][\w+.-]*:\/\/[^/?#]*@/i.test(config.url)) throw new Error('door: an address with a name or password in it is not kept in his folder');
    const secret = Object.keys(config).filter(k => /^(?:headers?|auth|authorization|key|api[_-]?key|secret|password|passwd|cookies?|bearer|credentials?|token)$/i.test(k));
    if (secret.length) throw new Error('door: these are not kept in his folder: ' + secret.join(', '));
    bound.set(id, { config, mind: null });
    devicePut(id, config);
    manifests.delete(id); notKnown.delete(id);
    if (id === cid() && store.name){ try { await records.commit(CONFIG.type, Object.assign({ id: CONFIG.id }, config, { rev: undefined }), { writer: 'door', app: 'door' }); } catch(e){ console.error(e); } }
    syncMemory();
    emit('door', { op: 'bound', companion: id, mind });
    return clone(config);
  },
  of,
  
  config(contactId){ const b = bound.get(cid(contactId)); return b ? clone(b.config) : null; },
  get kinds(){ return [...kinds.keys()]; },
});



const deviceLead = core.lead;
function lead(part, ...rest){
  const b = bound.get(cid()), v = b && b.config && b.config.lead ? b.config.lead[part] : undefined;
  if (outside()) return v === 'off' ? 'off' : 'theirs';
  if (LEAD.includes(v)) return v;
  return typeof deviceLead === 'function' ? deviceLead(part, ...rest) : 'modu';
}


const ownSideCall = core.sideCall, ownCalls = core.calls, refusedHere = [];


async function sideCall(name, ...rest){
  const moved = core.requestMoved ? core.requestMoved(rest[1]) : null; if (moved) throw moved;
  if (outside()){
    refusedHere.push({ name: String(name || 'side'), at: now().getTime(), refused: true, door: true });
    if (refusedHere.length > 500) refusedHere.splice(0, refusedHere.length - 500);
    const e = new Error('他的脑子在外面'); e.code = 'door'; throw e;
  }
  return ownSideCall(name, ...rest);
}


const ownCallModel = core.callModel;
function callModel(settings, messages, extra){
  const moved = core.requestMoved ? core.requestMoved(extra) : null; if (moved) return Promise.reject(moved);
  if (extra && typeof extra === 'object' && 'for' in extra){ extra = Object.assign({}, extra); delete extra.for; }
  return ownCallModel(settings, messages, extra);
}


const callsMine = {
  list(o = {}, ...rest){
    const mine = refusedHere.filter(c => (!o.since || c.at >= o.since) && (!o.name || c.name === o.name));
    if (!mine.length) return ownCalls.list(o, ...rest);
    return ownCalls.list(o, ...rest).concat(mine.map(c => Object.assign({}, c))).sort((a, b) => a.at - b.at);
  },
  clear(...rest){ refusedHere.length = 0; return ownCalls.clear(...rest); },
};
const counted = ownCalls && typeof Proxy === 'function'
  ? new Proxy(ownCalls, { get: (o, k) => Object.prototype.hasOwnProperty.call(callsMine, k) ? callsMine[k] : Reflect.get(o, k) }) : ownCalls;


const manifests = new Map(), notKnown = new Map();
function phoneBase(){
  const o = {};
  try { const s = core.currentSettings ? core.currentSettings() : null; o.tz = (s && s.timezone) || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { o.tz = 'UTC'; }
  try { const l = core.chatLanguage ? core.chatLanguage(store.msgs || []) : ''; o.lang = l === 'en' ? 'en' : l === 'other' ? 'other' : 'zh'; } catch { o.lang = 'zh'; }
  try { const u = core.userName ? core.userName() : ''; if (u && u !== 'You') o.her_name = String(u); } catch {}
  return o;
}

function phoneFacts(p, name, base){
  const all = Object.assign(base || phoneBase(), p && typeof p === 'object' ? p : {}), out = {}, dropped = [];
  for (const [k, v] of Object.entries(all)){ if (PHONE_KEYS.includes(k)){ if (v !== undefined) out[k] = clone(v); } else dropped.push(k); }
  if (Array.isArray(out.events)) out.events = out.events.slice(-20);
  if (dropped.length){ console.warn(`door: phone keys not allowed, dropped from ${name}: ${dropped.join(', ')}`); emit('door', { op: 'dropped', call: name, keys: dropped }); }
  return out;
}
const pad = n => String(n).padStart(2, '0');
function isoAt(d){
  const off = -d.getTimezoneOffset(), s = off >= 0 ? '+' : '-', a = Math.abs(off);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${s}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}
const companion = (w = null) => w ? { id: w.id, name: w.name } : { id: cid(), name: store.name || '' };


const bindWho = () => { const id = cid(); return { id, name: store.name || '', H: core.companionOf ? core.companionOf() : null, base: outside(id) ? phoneBase() : null }; };


const whoFor = o => { const H = o && o.for; if (!H || typeof H.same !== 'function') return bindWho(); const id = String(H.id || cid()); return { id, name: H.name || '', H, strict: true, base: outside(id) ? phoneBase() : null }; };
const refuse = w => { const m = w && w.strict && core.requestMoved ? core.requestMoved({ for: w.H }) : null; if (m) throw m; };
const idPart = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'x';
const makeId = (prefix, key, cidOf) => `${prefix}-${idPart(cidOf != null ? cidOf : cid())}-${idPart(key)}`.slice(0, 80);

function shared(theirs){ const mine = new Set(DOORS); const both = [].concat(theirs || []).map(String).filter(v => mine.has(v)); return both.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).pop() || ''; }
async function manifest(o = {}){ const m = await readManifest(o); return Object.defineProperty(clone(m), 'door', { value: m.door, enumerable: false }); }

async function readManifest(o = {}, w = null){
  const id = w ? w.id : cid(), mind = of(id);
  if (!mind.outside){ const m = await mind.manifest(); return Object.defineProperty(m, 'door', { value: shared(m.doors), enumerable: false }); }
  if (!o.fresh && manifests.has(id)) return manifests.get(id);
  const req = { v: 1, companion: companion(w), at: isoAt(now()), phone: { app: 'modu', version: String(core.CORE_VERSION || ''), doors: DOORS.slice() } };
  let m;
  try { m = await waited(mind.manifest(clone(req)), 10); }
  catch(e){ manifests.delete(id); emit('door', { op: 'failed', call: 'manifest', id: '' }); throw asError(e); }
  m = m && typeof m === 'object' ? clone(m) : {};
  for (const k of ['calls', 'asks', 'doors']) if (!Array.isArray(m[k])) m[k] = [];
  if (!m.has || typeof m.has !== 'object') m.has = {};
  const door = shared(m.doors);
  Object.defineProperty(m, 'door', { value: door, enumerable: false });
  manifests.set(id, m); notKnown.delete(id);
  emit('door', { op: 'manifest', call: 'manifest', id: '', door });
  return m;
}




function asError(e){
  if (e instanceof Error && e.code && (CODES.includes(e.code) || ['net', 'server', 'version', 'paused', 'door', 'timeout'].includes(e.code))) return e;
  const x = e && e.error && typeof e.error === 'object' ? e.error : e;
  const code = x && CODES.includes(x.code) ? x.code : x && ['net', 'server'].includes(x.code) ? x.code : 'internal';
  const err = new Error(String((x && x.message) || (e && e.message) || code));
  err.code = code; err.status = Number(x && x.status) || 0; err.retry = x && x.retry != null ? !!x.retry : ['net', 'server', 'busy'].includes(code);
  if (x && x.retry_after_s != null) err.retry_after_s = Number(x.retry_after_s) || 0;
  return err;
}
function waited(p, s){
  let timer = null;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(Object.assign(new Error('door: no answer in time'), { code: 'timeout', retry: true })), Math.max(1, Number(s) || 120) * 1000); });
  return Promise.race([Promise.resolve(p), late]).finally(() => clearTimeout(timer));
}
function unsupported(name, what, cidOf){
  const id = cidOf != null ? String(cidOf) : cid(); if (!notKnown.has(id)) notKnown.set(id, new Set());
  notKnown.get(id).add(what ? `${name}:${what}` : name);
  emit('door', Object.assign({ op: 'unsupported', call: name }, what ? { what } : {}));
  return { unsupported: true };
}
const known = (name, what, cidOf) => { const s = notKnown.get(cidOf != null ? String(cidOf) : cid()); return !(s && s.has(what ? `${name}:${what}` : name)); };


const pending = new Map();   


async function call(name, req, own, w = bindWho()){
  await reading;   
  const mind = of(w.id);
  if (!mind.outside){ refuse(w); return mind.call(name, req, own); }
  const row = calls.get(name);
  if (!row || row.bare) return unsupported(String(name), '', w.id);
  const man = await readManifest({}, w);
  if (!man.door){ const e = new Error('door: no door version both sides speak'); e.code = 'version'; e.retry = false; emit('door', { op: 'failed', call: name, id: '', code: 'version' }); throw e; }
  const r = typeof req === 'function' ? (req() || {}) : (req || {});
  const what = r.what != null ? String(r.what) : '';
  if (!man.calls.includes(name) || !known(name, undefined, w.id)) return unsupported(name, '', w.id);
  let body;
  const id = r.id ? String(r.id) : makeId(row.prefix, r.key != null ? r.key : now().getTime(), w.id);
  const wait = Number(r.wait_s) || row.wait_s;
  if (pending.has(id)){ const k = pending.get(id); body = Object.assign(clone(k), { try: r.try != null ? Number(r.try) : (Number(k.try) || 1) + 1 }); }
  else {
    
    body = Object.assign(clone(Object.assign({}, r, { key: undefined, wait_s: undefined, atMs: undefined })), { v: 1, id, companion: companion(w), at: r.at || isoAt(Number(r.atMs) ? new Date(Number(r.atMs)) : now()) });
    delete body.key; delete body.wait_s; delete body.atMs;
    body.phone = phoneFacts(r.phone, name, w.base);
    if (body.try == null) body.try = 1;
    if (typeof body.text === 'string' && body.text.length > 8000){ const e = new Error('door: her text is over 8000 characters'); e.code = 'too-long'; e.retry = false; throw e; }
    if (body.event && body.event.what != null) body.event.what = String(body.event.what).slice(0, 2000);
    if (JSON.stringify(body).length > 32768){ const e = new Error('door: the request is over 32 KB'); e.code = 'too-long'; e.retry = false; throw e; }
  }
  refuse(w);   
  emit('door', Object.assign({ op: 'sent', call: name, id }, what ? { what } : {}));
  const heard = counted && counted.note ? counted.note('door-' + name, [{ role: 'user', content: String(body.text || body.what || body.reason || '') }], { turn: !!row.chat && body.from === 'chat' }) : (x => x);
  let a;
  try { a = await waited(mind.call(name, clone(body)), wait); if (a && a.error) throw a; }
  catch(e){
    const err = asError(e);
    if (err.code === 'not-supported'){ pending.delete(id); return unsupported(name, what, w.id); }
    if (err.retry !== false){ pending.set(id, body); if (pending.size > 50) pending.delete(pending.keys().next().value); }
    else pending.delete(id);
    manifests.delete(w.id);   
    emit('door', { op: 'failed', call: name, id, code: err.code });
    throw err;
  }
  pending.delete(id);
  a = a && typeof a === 'object' ? a : { v: 1, id };
  heard(String(a.text || '') || JSON.stringify(a.answer || ''));
  return a;
}


const TAGLIKE = /[[【][^\][【】\n:：]{1,20}[:：][^\][【】\n]*[\]】]/g;
const NOREPLY = /[[【]\s*(?:no[ _-]?reply|不回|已读不回|skip|silent)\s*[\]】]/gi;
const quiet = s => s.replace(/^\[/, '［').replace(/\]$/, '］').replace(/^【/, '〖').replace(/】$/, '〗');


function written(a){
  
  const text = String((a && a.text) || '').slice(0, 4000).trim().replace(TAGLIKE, quiet).replace(NOREPLY, quiet);
  if (!text) return '';
  const lines = [text], flat = (v, n) => String(v).replace(/[[\]【】()（）\r\n]+/g, ' ').trim().slice(0, n);
  for (const [k, v] of Object.entries((a && a.tags && typeof a.tags === 'object') ? a.tags : {})) if (k && v != null && flat(k, 20)) lines.push(`[${flat(k, 20)}: ${flat(v, 60)}]`);
  if (a.inner) lines.push(`[心声: ${flat(String(a.inner).replace(/\s+/g, ' '), 1000)}]`);
  lines.push(`[emotion: ${String(a.mood || 'neutral').replace(/[^\w-]/g, '') || 'neutral'}]`);
  return lines.join('\n');
}

async function later(a, w = null){
  const at = Date.parse(String((a && a.later && a.later.at) || '')), t = now().getTime();
  if (!isFinite(at) || at < t + 5 * 60000 - 1000 || at > t + 7 * 864e5 || !core.jobs) return null;
  const H = w && w.H; if (H && H.gone()) return null;   
  try { return await (H && !H.live() ? H.jobs : core.jobs).add({ id: ('door-later-' + idPart(a.id)).slice(0, 64), owner: 'core', kind: 'door-later', at, payload: { id: String(a.id || '') } }); } catch(e){ console.error(e); return null; }
}
async function turn(req, own, o){
  const w = whoFor(o);
  await reading;
  if (!outside(w.id)){ refuse(w); return of(w.id).call('turn', req, own); }
  const a = await call('turn', req, own, w);
  if (a.unsupported) return '';
  if (a.refused){ emit('door', { op: 'refused', call: 'turn', id: a.id || '', why: String(a.why || '').slice(0, 200) }); return ''; }   
  if (a.later) await later(a, w);
  return written(a);
}
async function poke(req, own, o){
  const w = whoFor(o);
  await reading;
  if (!outside(w.id)){ refuse(w); return of(w.id).call('poke', req, own); }
  const a = await call('poke', req, own, w);
  return a.unsupported ? '' : written(a);
}


const ASKED = { type: 'door', id: 'asked' };


const keyOf = (what, context) => {
  const c = context || {}, row = asks.get(what) || {};
  if (c.key != null) return String(c.key);
  if (row.once === 'day') return String(c.day != null ? c.day : isoDay(now()));
  if (c.letter && c.letter.id != null) return String(c.letter.id);
  if (c.post && c.post.id != null) return `${c.post.id}-${Array.isArray(c.thread) ? c.thread.length : 0}`;
  return (c.day != null ? c.day + '-' : '') + now().getTime();
};
const recOf = w => w && w.H ? w.H.records : records;
async function askedList(w = null){ try { const r = await recOf(w).get(ASKED.type, ASKED.id); return r && Array.isArray(r.items) ? r : { items: [] }; } catch { return { items: [] }; } }
async function asked(what, key, w = null){ const l = await askedList(w); return clone(l.items.filter(x => x.what === String(what) && x.key === String(key)).pop() || null); }
async function keep(item, w = null){
  if (w && w.H && w.H.gone()) return;   
  const l = await askedList(w), items = l.items.filter(x => !(x.what === item.what && x.key === item.key)).concat(item).slice(-60);
  try { await recOf(w).commit(ASKED.type, Object.assign({}, l, { id: ASKED.id, items, rev: undefined }), { writer: 'door', app: 'door' }); } catch(e){ if (!(e && e.code === 'moved')) console.error(e); }
}
async function ask(what, context, own, o){
  const who = whoFor(o);
  await reading;
  if (!outside(who.id)){ refuse(who); return { answer: await of(who.id).call('ask', { what, context }, own) }; }
  const w = String(what || ''), row = asks.get(w);
  if (!row) return unsupported('ask', w, who.id);
  if (row.by === 'phone' && core.paused && core.paused()){ const e = new Error('暂停中'); e.code = 'paused'; throw e; }
  const key = keyOf(w, context), kept = await asked(w, key, who);
  if (kept && kept.refused && row.by === 'phone') return { refused: true, why: kept.why || '', kept: true };
  const man = await readManifest({}, who);
  if (!man.asks.includes(w) || !known('ask', w, who.id)) return unsupported('ask', w, who.id);
  const ctx = {}; for (const k of row.context) if (context && context[k] !== undefined) ctx[k] = clone(context[k]);
  const a = await call('ask', { what: w, context: ctx, key: `${w}-${key}`, phone: {}, wait_s: row.wait_s }, own, who);
  if (a.unsupported) return a;
  if (a.refused){
    const why = String(a.why || '').slice(0, 200);
    await keep({ what: w, key, at: now().getTime(), refused: true, why }, who);
    emit('door', { op: 'refused', call: 'ask', id: a.id || '', what: w });
    return { refused: true, why };
  }
  return { answer: a.answer === undefined ? null : a.answer };
}


let resending = null;
function resend(){
  if (!outside() || typeof core.resendTurns !== 'function') return Promise.resolve(0);
  if (!resending) resending = Promise.resolve().then(() => core.resendTurns()).finally(() => { resending = null; });
  return resending;
}




let setMemory = false;
function syncMemory(){
  const ms = core.memorySource; if (!ms) return;
  if (outside()){ if (!ms.outside){ ms.use({ id: 'door', recall: () => '' }); setMemory = true; } }
  else if (setMemory && ms.id === 'door'){ ms.use(null); setMemory = false; }
}




const DEVICE = 'modu-mind-';
const memPrefs = new Map();
function prefs(){ if (core.env && core.env.prefs) return core.env.prefs; try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; } catch {} return { getItem: k => memPrefs.has(k) ? memPrefs.get(k) : null, setItem: (k, v) => { memPrefs.set(k, String(v)); }, removeItem: k => { memPrefs.delete(k); } }; }
function devicePut(id, config){ try { if (config && config.mind !== 'modu') prefs().setItem(DEVICE + id, JSON.stringify(config)); else prefs().removeItem(DEVICE + id); } catch {} }
function deviceGet(id){ try { const c = JSON.parse(prefs().getItem(DEVICE + id) || 'null'); return c && c.mind ? c : null; } catch { return null; } }
let reading = Promise.resolve();

core.listeners.add(ev => {
  if (ev !== 'loaded') return;
  const id = cid();
  manifests.delete(id); notKnown.delete(id);
  if (!bound.has(id)){ const d = deviceGet(id); if (d) bound.set(id, { config: d, mind: null }); }
  syncMemory();
  reading = Promise.resolve().then(() => records.get(CONFIG.type, CONFIG.id)).then(r => {
    if (cid() !== id || !r || !r.mind) return;
    
    const b = bound.get(id), same = b && b.config && b.config.mind === r.mind;
    bound.set(id, { config: clone(r), mind: same ? b.mind : null }); devicePut(id, r);
    syncMemory();
  }).catch(() => {});
});

const ready = () => reading;

if (core.ticker && typeof core.ticker.before === 'function') core.ticker.before(() => outside() ? resend().catch(e => console.error(e)) : null);


const callFor = (name, req, own, o) => call(name, req, own, whoFor(o));
const door = Object.freeze({
  calls, asks, call: callFor, turn, poke, ask, manifest, resend,
  
  
  forget: id => pending.delete(String(id == null ? '' : id)),
  outside: () => outside(),
  asked,
  
  turnId: sendDate => makeId('t', sendDate),
  
  later,
  
  ready,
  DOORS, PHONE_KEYS,
});

const ownRemove = core.removeContact;
if (typeof ownRemove === 'function') core.removeContact = async (id, ...rest) => { const r = await ownRemove(id, ...rest); bound.delete(String(id)); devicePut(String(id), null); return r; };
core.listeners.add((ev, list) => {
  if (ev !== 'contacts' || !Array.isArray(list)) return;
  const here = new Set(list.map(c => String(c && c.id)));
  for (const id of [...bound.keys()]) if (id && !here.has(id)){ bound.delete(id); devicePut(id, null); }
});
core.lead = lead;
core.sideCall = sideCall;
core.callModel = callModel;
if (counted) core.calls = counted;
Object.assign(core, { door, minds });
})(globalThis[Symbol.for('modu.core')]);
