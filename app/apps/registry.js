// Modu app modules: the registry. Plain script, no build step: it defines
// window.ModuApps. Each page-2 app lives in its own folder, apps/<id>/, and registers itself here; the
// page draws its tile and gives it a screen. Apps reach the core only through window.ModuCore.
// Loaded by index.html after core.js. The list of apps to load is apps/index.json.
(function(){
'use strict';

const apps = new Map(), order = [], unmounts = new Map(), listeners = new Set();
const screens = new Map();   // apps 0.6: a screen that is not an app (the chat) and declares options: id → { id, title, icon, options, screen: true }
const CTX_AT = { card: 1, cardTap: 1, chatAction: 1, widget: 0, widgetTap: 1, watch: 0, live: 0 }, CTX_HOOKS = Object.keys(CTX_AT);   // where each hook's ctx is
const base = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, '');
function emit(ev, data){ for (const f of listeners) { try { f(ev, data); } catch(e){ console.error(e); } } }

// icons: { 'i-diary': '<path …/>' } → <symbol id="i-diary" viewBox="0 0 24 24"> in a sprite of its own
function addIcons(icons){
  if (!icons) return;
  let sprite = document.getElementById('modu-app-icons');
  if (!sprite){
    sprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    sprite.id = 'modu-app-icons'; sprite.setAttribute('aria-hidden', 'true'); sprite.style.display = 'none';
    document.body.appendChild(sprite);
  }
  for (const [id, body] of Object.entries(icons)){
    if (document.getElementById(id)) continue;   // the page's own icon wins
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'symbol');
    s.id = id; s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = body; sprite.appendChild(s);
  }
}

// writes: { records: [his folder's types], mine: [her phone's types], events: { kind: label }, chat:
// 'none' | 'summary' | 'cards' }. Missing parts come from records / myRecords, {} and 'none'. declared: the app
// said it itself (a static check holds every listed app to it).
const CHAT_WRITES = ['none', 'summary', 'cards'];
function writesOf(a){
  const w = a.writes && typeof a.writes === 'object' ? a.writes : {};
  const types = x => (Array.isArray(x) ? x : []).filter(t => typeof t === 'string');
  const ev = w.events && typeof w.events === 'object' && !Array.isArray(w.events) ? w.events : {};
  return { records: types(w.records || a.records), mine: types(w.mine || a.myRecords),
    events: Object.fromEntries(Object.entries(ev).filter(([k, v]) => k && typeof v === 'string')),
    chat: CHAT_WRITES.includes(w.chat) ? w.chat : 'none', declared: !!a.writes };
}
function register(app){
  const bad = !app || typeof app.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(app.id) ? 'id (lowercase ASCII)'
    : typeof app.mount !== 'function' ? 'mount' : apps.has(app.id) ? 'a new id (this one is taken)' : '';
  // apps 0.7: a boxed app from the 广场 (app/box.js) says box: true, takes an id `p-…` and gives its name as
  // text (`label`, at most 12 characters: it has no line in words.txt); its title is that label
  const boxBad = app && app.box === true ? (!/^p-/.test(app.id) ? 'an id that starts p- (a boxed app)' : typeof app.label !== 'string' || !app.label.trim() || [...app.label].length > 12 ? 'a label (text, 1 to 12 characters)' : '') : '';
  if (bad || boxBad){ console.error(`ModuApps.register: refused, needs ${bad || boxBad}`, app); return false; }
  const a = Object.assign({ version:'0.1', icon:'i-dots', title:'app.' + app.id, page:2, status:'building', records:[] }, app);
  if (app.box === true){ a.label = app.label.trim(); a.title = a.label; boxed.add(a.id); } else { delete a.box; delete a.label; }
  // who it is for, how it shows, what it writes; an unknown value is the default
  a.scope = a.scope === 'contact' ? 'contact' : 'phone';
  a.surface = a.surface === 'session' ? 'session' : 'screen';
  a.contactActions = (Array.isArray(a.contactActions) ? a.contactActions : []).filter(x => x && typeof x.id === 'string' && x.id);
  a.writes = writesOf(a);
  a.options = optionsOf(a.id, a.options, a.scope);   // apps 0.6: what she can set (below)
  // an id a screen declared before its app loaded: the app takes it over; the declared options stay its options when it gives none
  if (screens.has(a.id)){ const s = screens.get(a.id); screens.delete(a.id); if (!a.options.length) a.options = s.options; console.warn(`ModuApps.register: ${a.id} was declared by a screen; the app takes the id over`); }
  // every ctx the page hands an app gets ctx.options (mount's in open(); the hooks' here)
  for (const h of CTX_HOOKS) if (typeof a[h] === 'function'){ const f = a[h]; a[h] = function(...args){ withOptions(a.id, args[CTX_AT[h]], h === 'watch'); return f.apply(this, args); }; }
  addIcons(a.icons);
  apps.set(a.id, a); if (!order.includes(a.id)) order.push(a.id);
  emit('apps', list());
  return true;
}
// An app held back for this build. It registered as ready, but while held it is 'building' to everyone
// who reads it (the page draws its 开发中 tile and no screen; no ＋ action, no ··· entry, no invite from him, not on his
// phone, no watch); hold(id, false) gives it back the status it registered with (the developer switch). → true if it changed.
const held = new Map();   // id → the status it registered with
function hold(id, on = true){
  const a = apps.get(id); if (!a) return false;
  if (on && !held.has(id)){ held.set(id, a.status); a.status = 'building'; a.held = true; }
  else if (!on && held.has(id)){ a.status = held.get(id); held.delete(id); delete a.held; }
  else return false;
  emit('apps', list());
  return true;
}
// remove(id): a boxed app goes (its item was removed from the 广场). Only for box apps: a built-in app is never removed.
// Its screen, if open, is closed first. → true if it went.
const boxed = new Set();   // the ids registered with box: true (a field on the app could be set by anyone)
function remove(id){
  const a = apps.get(id); if (!a || !boxed.has(id)) return false;
  boxed.delete(id);
  close(id);
  apps.delete(id); held.delete(id);
  const i = order.indexOf(id); if (i >= 0) order.splice(i, 1);
  emit('apps', list());
  return true;
}
function list(page){ return order.filter(id => apps.has(id)).map(id => apps.get(id)).filter(a => page === undefined || a.page === page); }
function get(id){ return apps.get(id) || null; }
function open(id, el, ctx){
  const a = apps.get(id); if (!a) return false;
  close(id);
  withOptions(id, ctx, false, true);   // open's ctx is a mount's, always
  try { const u = a.mount(el, ctx); if (typeof u === 'function') unmounts.set(id, u); }
  catch(e){ console.error(`app ${id}:`, e); return false; }
  return true;
}
function close(id){ const u = unmounts.get(id); unmounts.delete(id); if (u) { try { u(); } catch(e){ console.error(`app ${id}:`, e); } } }

// ---------- app options (apps 0.6): what she can set, per app ----------
// An app says on register which options it has: options: [{ key, kind, title?, foot?, default, scope?, told, choices?,
// min?, max?, step?, dev? }]. A screen that is not an app (the chat) says the same with options.declare(id, list).
// Values: scope 'phone' in prefs 'modu-options' = { v: 1, apps: { <id>: { <key>: value } } }, kept whether or not she
// remembers her key (never in 'modu-settings'); scope 'contact' in the open companion's folder, the record type
// 'options' (options/<id>.json, header writer 'her'), written only here. An app reads with ctx.options.get(key) (the
// value or the default, at once) and ctx.options.on(fn); only 设置 writes (options.set). told: true = a change goes
// into his log as one line (what: 'option'), so he knows; told: false = never.
const KINDS = ['switch', 'choice', 'number', 'time-range', 'text'];
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const OPT_KEY = 'modu-options', OPT_TYPE = 'options';
const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
function optionsOf(id, list, scope){
  const out = [], seen = new Set();
  for (const o of Array.isArray(list) ? list : []){
    const why = !o || typeof o !== 'object' || typeof o.key !== 'string' || !/^[a-z0-9.-]+$/.test(o.key) ? 'a key (a-z 0-9 . -)'
      : seen.has(o.key) ? 'a key of its own (this one is taken)' : typeof o.kind !== 'string' || !o.kind ? 'a kind'
      : typeof o.told !== 'boolean' ? 'told: true or false' : !('default' in o) ? 'a default' : '';
    if (why){ console.error(`ModuApps: an option of ${id} refused, needs ${why}`, o); continue; }
    seen.add(o.key);
    const x = Object.assign({}, o, { title: typeof o.title === 'string' && o.title ? o.title : `app.${id}.opt.${o.key}`,
      scope: o.scope === 'contact' || o.scope === 'phone' ? o.scope : scope, dev: !!o.dev, default: clone(o.default) });
    if (x.kind === 'choice') x.choices = (Array.isArray(o.choices) ? o.choices : []).filter(c => c && typeof c === 'object' && 'value' in c);
    out.push(x);
  }
  return out;
}
// the value as its kind takes it, or undefined (a kind nobody knows takes nothing: its default holds)
function fit(o, v){
  if (o.kind === 'switch') return typeof v === 'boolean' ? v : undefined;
  if (o.kind === 'choice') return o.choices.some(c => c.value === v) ? v : undefined;
  if (o.kind === 'number'){
    let n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
    if (!Number.isFinite(n)) return undefined;
    const lo = Number.isFinite(o.min) ? o.min : -Infinity, hi = Number.isFinite(o.max) ? o.max : Infinity;
    if (Number.isFinite(o.step) && o.step > 0){ const b = Number.isFinite(o.min) ? o.min : 0; n = b + Math.round((n - b) / o.step) * o.step; n = Number(n.toFixed(6)); }
    return Math.min(hi, Math.max(lo, n));
  }
  if (o.kind === 'time-range') return Array.isArray(v) && v.length === 2 && HM.test(v[0]) && HM.test(v[1]) ? [v[0], v[1]] : undefined;
  if (o.kind === 'text') return typeof v === 'string' ? v.slice(0, 500) : undefined;
  return undefined;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const entryOf = id => { const a = apps.get(id); return a ? a : screens.get(id) || null; };
const optOf = (id, key) => { const e = entryOf(id); return e && e.options ? e.options.find(o => o.key === key) || null : null; };
// her phone's values: this device's prefs (a host with no localStorage passes its own: options.usePrefs)
let hostPrefs = null;
const memPrefs = (() => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; })();
function prefs(){ if (hostPrefs) return hostPrefs; try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; } catch {} return memPrefs; }
function phoneVals(){
  let r = null; try { r = JSON.parse(prefs().getItem(OPT_KEY) || 'null'); } catch { r = null; }
  return r && typeof r === 'object' && r.apps && typeof r.apps === 'object' ? r : { v: 1, apps: {} };
}
// his values: read from his folder when he is opened, kept here so get() answers at once; contact id → { <id>: values }
const core = () => window.ModuCore || null;
const nowId = () => { const M = core(); return M && M.currentId || ''; };
const hisVals = new Map();
let hisLoad = Promise.resolve(), loadingId = null;
function loadHis(){
  const M = core(); if (!M || !M.records || !M.store || !M.store.name) return hisLoad;
  const cid = nowId(); loadingId = cid;
  hisLoad = (async () => {
    let recs = []; try { recs = await M.records.list(OPT_TYPE); } catch { recs = []; }
    const m = {}; for (const r of recs) if (r && typeof r.id === 'string' && r.values && typeof r.values === 'object') m[r.id] = Object.assign({}, r.values);
    if (nowId() !== cid) return;   // she opened someone else meanwhile, or the core named him after its event: hisFor() reads when asked


    hisVals.set(cid, m); tellOpts({ contact: cid, loaded: true });
  })().catch(e => console.error(e)).then(() => { if (loadingId === cid) loadingId = null; });
  return hisLoad;
}
// his values for the one open now: read once more when asked and not read yet (the core may name the loaded companion only after
// its 'loaded' event, as a restored backup does), so nothing reads his folder unless an option of his is wanted
const lazyTried = new Set();
function hisFor(){ const M = core(), id = nowId(); if (M && M.store && M.store.name && !hisVals.has(id) && loadingId !== id && !lazyTried.has(id)){ lazyTried.add(id); return loadHis(); } return hisLoad; }
function optGet(id, key, contactId){
  const o = optOf(id, key); if (!o) return undefined;
  let v;
  if (o.scope === 'contact'){ if (!contactId || contactId === nowId()) hisFor(); const m = hisVals.get(contactId || nowId()); v = m && m[id] ? m[id][key] : undefined; }
  else { const a = phoneVals().apps[id]; v = a ? a[key] : undefined; }
  const f = v === undefined || !KINDS.includes(o.kind) ? undefined : fit(o, v);
  return f === undefined ? clone(o.default) : clone(f);
}
// the line he is told: the page's words (options.teller(fn), fn({ id, option, value, was }) → line); a host without one
// gets a plain line
let teller = null;
function toldLine(id, o, value, was){
  try { const l = teller && teller({ id, option: o, value: clone(value), was: clone(was) }); if (typeof l === 'string' && l.trim()) return l.trim().slice(0, 240); } catch(e){ console.error(e); }
  return `${id} ${o.key}: ${Array.isArray(value) ? value.join('-') : String(value)}`.slice(0, 240);
}
let writing = Promise.resolve();
// → Promise<true> when kept; false: no such option, a value its kind does not take, a contact option for someone not
// open, a write that failed, or a contact option whose companion was closed before it was written (then nothing is
// written, in his folder or anyone's). The value she had is read from his folder itself (after his read on open), so a
// change is told once and an unchanged value never.
async function optSet(id, key, value, contactId){
  const o = optOf(id, key); if (!o || !KINDS.includes(o.kind)) return false;
  const v = fit(o, value); if (v === undefined) return false;
  const M = core(), cid = nowId();
  const told = async was => {
    if (same(was, v)) return;
    if (o.told && M && typeof M.logEvent === 'function' && M.store && M.store.name && (o.scope !== 'contact' || nowId() === cid)){
      try { await M.logEvent({ app: id, who: 'her', what: 'option', line: toldLine(id, o, v, was), detail: { key, value: clone(v) } }); } catch(e){ console.error(e); }
    }
    tellOpts({ id, key, value: clone(v), scope: o.scope, contact: o.scope === 'contact' ? cid : '' });
  };
  if (o.scope !== 'contact'){
    const was = optGet(id, key), p = phoneVals(); p.v = 1; p.apps[id] = Object.assign({}, p.apps[id], { [key]: clone(v) });
    try { prefs().setItem(OPT_KEY, JSON.stringify(p)); } catch { return false; }
    await told(was);
    return true;
  }
  if (!M || !M.records || !(M.store && M.store.name) || (contactId && contactId !== cid)) return false;
  const still = () => nowId() === cid && !!(M.store && M.store.name);
  const job = writing.then(async () => {
    await hisFor();
    if (!still()) return false;
    const cur = await M.records.get(OPT_TYPE, id).catch(() => null);
    const had = cur && cur.values && typeof cur.values === 'object' && key in cur.values ? fit(o, cur.values[key]) : undefined;
    const was = had === undefined ? clone(o.default) : had;
    const rec = Object.assign({}, cur || {}, { id, app: id, values: Object.assign({}, cur && cur.values, { [key]: clone(v) }), at: M.now ? M.now().getTime() : Date.now() });
    delete rec.rev; delete rec.writer;
    if (!still()) return false;
    const r = await M.records.commit(OPT_TYPE, rec, { writer: 'her', app: OPT_TYPE });
    if (!(r && r.ok)) return false;
    // kept: only now does get() answer with it
    const m = hisVals.get(cid) || {}; hisVals.set(cid, m); m[id] = Object.assign({}, r.record && r.record.values || rec.values);
    await told(was);
    return true;
  });
  writing = job.catch(() => false);
  try { return await job; } catch(e){ console.error(e); return false; }
}const optListeners = new Set();   // { id, fn }
function tellOpts(d){
  for (const l of optListeners) if (!d.id || l.id === d.id){ try { l.fn(Object.assign({}, d)); } catch(e){ console.error(e); } }
  emit('options', d);
}
// ctx.options for an app (or a declared screen): get(key) and on(fn) → off; list() its options. Nothing that writes.
function optionsCtx(id, contactId){
  return Object.freeze({
    get: key => optGet(id, key, contactId || undefined),
    on(fn){ if (typeof fn !== 'function') return () => {}; const l = { id, fn }; optListeners.add(l); return () => optListeners.delete(l); },
    list: () => clone((entryOf(id) || {}).options || []),
  });
}
// (watch lives on while she switches person: its contact options are always the open one's)
function withOptions(id, ctx, live, mount){
  // only a ctx the page made for an app (its core and its words), never a record or anything else a host passes
  if (!ctx || typeof ctx !== 'object' || 'options' in ctx || !Object.isExtensible(ctx) || (!mount && (typeof ctx.T !== 'function' || !ctx.core || typeof ctx.core !== 'object'))) return;
  try { ctx.options = optionsCtx(id, live ? '' : ctx.contact && ctx.contact.id); } catch {}
}
// a screen that is not an app (the chat, later 记忆) declares its options here: the same shape, the same list in 设置.
// o: { title?, icon?, scope? } (title a words name, default 'app.<id>'; scope the default for its options, 'phone'). → true
function declare(id, list, o = {}){
  if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id) || apps.has(id)){ console.error(`ModuApps.options.declare: refused, needs a lowercase id that is not an app's`, id); return false; }
  o = o && typeof o === 'object' ? o : {};
  const scope = o.scope === 'contact' ? 'contact' : 'phone';
  screens.set(id, { id, title: typeof o.title === 'string' && o.title ? o.title : 'app.' + id, icon: typeof o.icon === 'string' ? o.icon : '', screen: true, scope, options: optionsOf(id, list, scope) });
  emit('options', { id, declared: true });
  return true;
}
// what 设置 → 应用 lists: every ready app with options (index.json order), then the declared screens
function optList(){
  const out = [];
  for (const a of list()) if (a.status === 'ready' && a.options.length) out.push({ id: a.id, title: a.title, icon: a.icon, screen: false, scope: a.scope, options: a.options });
  for (const s of screens.values()) if (s.options.length) out.push(s);
  return out;
}
const options = {
  version: '0.1',
  list: optList,
  get: (id, key, contactId) => optGet(id, key, contactId),
  set: optSet,
  declare,
  ctx: (id, contactId) => optionsCtx(id, contactId),
  ready: () => hisFor(),
  teller(fn){ teller = typeof fn === 'function' ? fn : null; },
  usePrefs(p){ hostPrefs = p && typeof p.getItem === 'function' && typeof p.setItem === 'function' ? p : null; },
  kinds: KINDS.slice(),
  key: OPT_KEY, type: OPT_TYPE,
};
{ const M = core(); if (M && typeof M.on === 'function'){ M.on(ev => { if (ev === 'loaded'){ lazyTried.clear(); loadHis(); } }); loadHis(); } }

// a draft build names its commit, so a browser never pairs a new page with old apps
const build = document.querySelector('meta[name="modu-build"]');
const fresh = build ? `?v=${encodeURIComponent(build.content)}` : '';
// Load apps/index.json, then each app's app.js (and app.css if it says so). A missing or broken app is
// skipped; the rest still load.
function load(){
  return fetch(base + 'index.json', { cache:'no-cache' }).then(r => r.ok ? r.json() : []).catch(() => []).then(ids => {
    ids = Array.isArray(ids) ? ids.filter(x => typeof x === 'string') : [];
    for (const id of ids) if (!order.includes(id)) order.push(id);
    return Promise.all(ids.map(id => new Promise(res => {
      const s = document.createElement('script'); s.src = `${base}${id}/app.js${fresh}`;
      s.onload = () => { const a = apps.get(id); if (a && a.css){ const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `${base}${id}/app.css${fresh}`; document.head.appendChild(l); } res(); };
      s.onerror = () => { console.error(`app ${id}: apps/${id}/app.js did not load`); res(); };
      document.head.appendChild(s);
    })));
  }).then(() => list());
}

window.ModuApps = {
  version: '0.1', register, list, get, open, close, hold, remove, options,
  on(f){ listeners.add(f); return () => listeners.delete(f); },
  ready: load(),
};
})();
