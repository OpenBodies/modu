


















(function(){
'use strict';

const C = window.ModuCore, core = C && 'plaza' in C ? C.plaza : null;
if (!core) return;
if (window.ModuPlaza && window.ModuPlaza !== core) return;   

const LIST_FORMAT = 'modu-plaza/0.1', SOURCE_TYPE = 'plaza-source', OURS = 'modu';
const HOUR = 3600e3, PAGE_MAX = 1048576, LINES_MAX = 200, PAGES_MAX = 20;

const WAIT_MS = 15000;


const TOTAL_MS = 120000;


const STORE_LINES = 1000, STORE_CHARS = 512 * 1024, STORE_PICTURE = 16 * 1024;
const LINE_FIELDS = ['id', 'kind', 'version', 'title', 'words', 'author', 'terms', 'licence', 'fingerprint', 'size', 'min_modu', 'requires',
  'needs', 'wants', 'rating', 'with_him', 'state', 'why', 'notes', 'tags', 'added', 'changed', 'hold',
  
  
  'parts',
  
  'covers'];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*){2,5}$/;
const MAKER = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SEMVER = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/;
const FP = /^sha256:[0-9a-f]{64}$/;
const KINDS = ['look', 'play', 'app', 'game'];
const PICTURE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

const AGREE = { id: undefined, kind: undefined, version: undefined, needs: [], wants: [], requires: [], rating: 'all', with_him: null, fingerprint: undefined, size: undefined };

const here = (document.currentScript && document.currentScript.src) || location.href;
const OUR_LIST = new URL('plaza/list.json', here).href;
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
const chars = s => [...String(s)].length;
const now = () => (C.now ? C.now().getTime() : Date.now());
const langMap = (m, max, need) => plain(m) && Object.keys(m).every(k => /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(k) && typeof m[k] === 'string' && chars(m[k]) <= max) && (!need || (typeof m.zh === 'string' && !!m.zh.trim()));
const line1 = (s, max) => typeof s === 'string' && !!s.trim() && chars(s) <= max;
const fail = (code, more) => Object.assign(new Error(code), { code }, more || {});

const stable = v => Array.isArray(v) ? '[' + v.map(stable).join(',') + ']' : plain(v) ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}' : JSON.stringify(v === undefined ? null : v);


function sameOrigin(ref, list){
  if (typeof ref !== 'string' || !ref || ref.length > 2048) return '';
  let u, b;
  try { b = new URL(list); u = new URL(ref, b); } catch { return ''; }
  if (!/^https?:$/.test(u.protocol) || u.origin !== b.origin || u.username || u.password) return '';
  return u.href;
}

function sourceRid(address){
  if (address === OUR_LIST) return OURS;
  let h = 0x811c9dc5;
  for (const ch of String(address)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return 's' + h.toString(36);
}







function readList(j, address, o = {}){
  const out = { ok: false, why: '', format: '', source: null, updated: '', entries: [], dropped: 0, over: 0, api: {}, next: null };
  if (!plain(j)) return Object.assign(out, { why: 'shape' });
  const fm = /^modu-plaza\/(\d+)\.(\d+)$/.exec(typeof j.format === 'string' ? j.format : '');
  out.format = typeof j.format === 'string' ? j.format.slice(0, 40) : '';
  if (!fm) return Object.assign(out, { why: 'shape' });
  if (fm[1] !== '0') return Object.assign(out, { why: 'format' });
  const s = j.source;
  if (!plain(s) || typeof s.id !== 'string' || !MAKER.test(s.id) || s.id.length > 32) return Object.assign(out, { why: 'source' });
  if (!o.ours && s.id === OURS) return Object.assign(out, { why: 'pretend' });
  if (o.ours && s.id !== OURS) return Object.assign(out, { why: 'source' });
  out.source = { id: s.id, name: langMap(s.name, 40, false) && Object.keys(s.name).length ? s.name : { zh: s.id },
    by: typeof s.by === 'string' ? s.by.slice(0, 40) : '', terms: typeof s.terms === 'string' ? s.terms.slice(0, 200) : '' };
  out.updated = typeof j.updated === 'string' ? j.updated.slice(0, 40) : '';
  if (plain(j.api) && typeof j.api.search === 'string'){ const u = sameOrigin(j.api.search, address); if (u) out.api.search = u; }
  if (typeof j.next === 'string') out.next = sameOrigin(j.next, address) || null;
  const items = Array.isArray(j.items) ? j.items : [];
  if (items.length > LINES_MAX) out.over += items.length - LINES_MAX;
  const seen = new Set();
  for (const l of items.slice(0, LINES_MAX)){
    const e = readLine(l, address, !!o.ours);
    if (!e || seen.has(e.line.id)){ out.dropped++; continue; }
    seen.add(e.line.id); out.entries.push(e);
  }
  out.ok = true;
  return out;
}
function readLine(l, address, ours){
  if (!plain(l) || typeof l.id !== 'string' || !ID.test(l.id) || l.id.length > 48) return null;
  const parts = l.id.split('.');
  
  if (parts[0] === 'modu'){ if (!ours || !KINDS.includes(parts[1])) return null; }
  else if (parts[0] !== 'x') return null;
  if (l.state === 'removed') return { line: l, url: '', preview: '', removed: true, ours: parts[0] === 'modu', later: false };
  if (typeof l.kind !== 'string' || typeof l.version !== 'string' || !SEMVER.test(l.version)) return null;
  if (!langMap(l.title, 12, true) || !line1(l.author, 40) || !line1(l.terms, 120)) return null;
  if (typeof l.fingerprint !== 'string' || !FP.test(l.fingerprint) || !Number.isSafeInteger(l.size) || l.size < 0) return null;
  const url = sameOrigin(l.package_url, address);
  if (!url) return null;
  
  let preview = '';
  if (typeof l.preview === 'string' && PICTURE.test(l.preview) && l.preview.length < 90000) preview = l.preview;
  else if (typeof l.preview_url === 'string') preview = sameOrigin(l.preview_url, address);
  
  return { line: l, url, preview, removed: false, ours: parts[0] === 'modu', later: l.kind !== 'look' && !(BOX_KINDS.includes(l.kind) && boxHere() && parts[0] === 'modu') };
}


function agree(line, item){
  if (!plain(line) || !plain(item)) return ['shape'];
  return Object.keys(AGREE).filter(k => stable(k in line ? line[k] : AGREE[k]) !== stable(k in item ? item[k] : AGREE[k]));
}
const versionAbove = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };






const ownOrigin = url => {
  try { const u = new URL(url, location.href); return /^https?:$/.test(u.protocol) && location.origin !== 'null' && u.origin === location.origin; }
  catch { return false; }
};





async function getText(url, max, onProgress, o){
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  let why = 'timeout';
  const stop = w => { why = w; if (ctl) ctl.abort(); };
  let timer = setTimeout(() => stop('timeout'), WAIT_MS);
  const again = () => { clearTimeout(timer); timer = setTimeout(() => stop('timeout'), WAIT_MS); };
  const streaming = typeof onProgress === 'function';
  const within = streaming ? Math.max(1, Math.min(TOTAL_MS, Number(o && o.within) || TOTAL_MS)) : 0;
  const whole = within ? setTimeout(() => stop('timeout'), within) : 0;
  const sig = o && o.signal, onCancel = () => stop('cancel');
  if (sig){ if (sig.aborted) throw fail('cancel'); sig.addEventListener('abort', onCancel); }
  const lost = () => fail(ctl && ctl.signal.aborted ? why : typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'reach');
  try {
    let r;
    try { r = await fetch(url, { cache: 'no-cache', credentials: ownOrigin(url) ? 'same-origin' : 'omit', mode: 'cors', referrerPolicy: 'no-referrer', redirect: 'error', signal: ctl ? ctl.signal : undefined }); }
    catch { throw lost(); }
    if (!r.ok) throw fail('http', { status: r.status });
    const n = Number(r.headers.get('content-length') || 0);
    if (n > max) throw fail('too-big');
    let t;
    if (streaming && r.body && typeof r.body.getReader === 'function'){
      const rd = r.body.getReader(), parts = []; let got = 0;
      try { onProgress(0, n); } catch {}
      try {
        for (;;){
          const { done, value } = await rd.read(); if (done) break;
          again(); got += value.length; parts.push(value);
          if (got > max){ try { rd.cancel(); } catch {} throw fail('too-big'); }
          try { onProgress(got, n); } catch {}
        }
      } catch(e){ if (e && typeof e.code === 'string') throw e; throw lost(); }   
      const all = new Uint8Array(got); let at = 0; for (const p of parts){ all.set(p, at); at += p.length; }
      t = new TextDecoder().decode(all);
    } else {
      try { t = await r.text(); } catch { throw lost(); }
    }
    if (t.length > max && new TextEncoder().encode(t).length > max) throw fail('too-big');
    return t;
  } finally { clearTimeout(timer); clearTimeout(whole); if (sig) sig.removeEventListener('abort', onCancel); }
}

function compact(e){
  const c = {};
  for (const k of LINE_FIELDS) if (k in e.line) c[k] = e.line[k];
  if (e.url) c.package_url = e.url;
  if (e.preview && /^data:/.test(e.preview)){ if (e.preview.length <= STORE_PICTURE) c.preview = e.preview; }
  else if (e.preview) c.preview_url = e.preview;
  return c;
}



async function getList(address, ours){
  let page = address, first = null, dropped = 0, over = 0, chars = 0, i = 0;
  const lines = [], ids = new Set();
  for (; page && i < PAGES_MAX; i++){
    let j; try { j = JSON.parse((await getText(page, PAGE_MAX)).replace(/^\ufeff/, '')); } catch(e){ if (e && e.code) throw e; throw fail('shape'); }
    const r = readList(j, page, { ours });
    if (!r.ok) throw fail(r.why);
    if (!first) first = r;
    dropped += r.dropped; over += r.over;
    for (const e of r.entries){
      if (ids.has(e.line.id)){ dropped++; continue; }
      ids.add(e.line.id);
      const c = compact(e), n = JSON.stringify(c).length;
      if (lines.length >= STORE_LINES || chars + n > STORE_CHARS){ over++; continue; }
      lines.push(c); chars += n;
    }
    page = r.next && r.next !== page ? r.next : null;
  }
  return { format: first.format, source: first.source, updated: first.updated, api: first.api, lines, dropped, over, more: !!page };
}

function view(rec){
  const L = rec && rec.last;
  if (!L || !Array.isArray(L.lines)) return null;
  const ours = !!rec.builtIn, entries = [];
  let dropped = Number(L.dropped) || 0;
  for (const l of L.lines){ const e = readLine(l, rec.address, ours); if (e) entries.push(e); else dropped++; }
  const api = {};
  if (L.api && typeof L.api.search === 'string'){ const u = sameOrigin(L.api.search, rec.address); if (u) api.search = u; }
  return { ok: true, why: '', format: L.format || '', source: L.source || null, updated: L.updated || '', entries, dropped, over: Number(L.over) || 0, more: !!L.more, api, next: null };
}




const store = () => C.myRecords;
const ourDefault = () => ({ id: OURS, address: OUR_LIST, builtIn: true, name: { zh: 'Modu' }, last: null, tried: 0, seen: null, got: {} });
async function readSources(){
  let recs = [];
  try { recs = (await store().list(SOURCE_TYPE)) || []; } catch {}
  const ours = recs.find(r => r.id === OURS) || ourDefault();
  ours.address = OUR_LIST; ours.builtIn = true;   
  return [ours].concat(recs.filter(r => r.id !== OURS && typeof r.address === 'string'));
}



const locks = new Map();
function update(rid, fn){
  const run = (locks.get(rid) || Promise.resolve()).then(async () => {
    let rec = null;
    try { rec = await store().get(SOURCE_TYPE, rid); } catch {}
    if (!rec && rid === OURS) rec = ourDefault();
    const next = fn(rec ? Object.assign({}, rec) : null);
    if (!next) return rec;
    if (next.id === OURS){ next.address = OUR_LIST; next.builtIn = true; }
    delete next.rev;
    return await store().put(SOURCE_TYPE, next, { app: 'theme' });
  }).catch(e => { console.error('plaza: source not kept', e); return null; });
  locks.set(rid, run.then(() => {}, () => {}));
  return run;
}
async function sources(){ return readSources(); }
const due = rec => now() - Math.max((rec.last && rec.last.at) || 0, rec.tried || 0) >= HOUR;



async function fetchList(rid, o = {}){
  rid = rid || OURS;
  const rec = (await readSources()).find(r => r.id === rid);
  if (!rec) return { source: null, list: null, fresh: false, error: 'none' };
  if (!o.force && !due(rec)) return { source: rec, list: view(rec), fresh: false, error: '' };
  let got = null, error = '';
  try { got = await getList(rec.address, !!rec.builtIn); } catch(e){ error = (e && e.code) || 'reach'; }
  const saved = await update(rid, r => {
    if (!r) return false;   
    r.tried = now();
    if (got){ r.last = Object.assign({ at: now() }, got); if (got.source && langMap(got.source.name, 40, false) && Object.keys(got.source.name).length) r.name = got.source.name; }
    return r;
  });
  const s = saved || rec;
  return { source: s, list: view(s), fresh: !error, error };
}

const LOCAL = ['localhost', '127.0.0.1', '[::1]'];

async function addSource(address){
  let u;
  try { u = new URL(String(address || '').trim()); } catch { throw fail('address'); }
  const ok = u.protocol === 'https:' || (u.protocol === 'http:' && LOCAL.includes(u.hostname));
  if (!ok || u.username || u.password || u.href.length > 2048) throw fail('address');
  if (u.href === OUR_LIST) throw fail('ours');
  const rid = sourceRid(u.href), all = await readSources();
  if (all.some(r => r.id === rid)) throw fail('have');
  const got = await getList(u.href, false);
  const rec = { id: rid, address: u.href, name: got.source && langMap(got.source.name, 40, false) && Object.keys(got.source.name).length ? got.source.name : { zh: u.host }, last: Object.assign({ at: now() }, got), tried: now(), seen: null, got: {} };
  let have = false;
  const saved = await update(rid, r => { if (r){ have = true; return false; } return rec; });
  if (have) throw fail('have');
  return saved || rec;
}
async function removeSource(rid){
  if (!rid || rid === OURS) return false;
  let done = false;
  const run = (locks.get(rid) || Promise.resolve()).then(async () => { try { await store().remove(SOURCE_TYPE, rid); done = true; } catch {} });
  locks.set(rid, run);
  await run;
  return done;
}

async function search(rid, q, kind){
  const rec = (await readSources()).find(r => r.id === rid);
  const r0 = rec && view(rec);
  if (!r0 || !r0.api.search) return [];
  const u = new URL(r0.api.search);
  u.searchParams.set('q', String(q || '').slice(0, 60));
  if (kind) u.searchParams.set('kind', String(kind).slice(0, 12));
  let j; try { j = JSON.parse(await getText(u.href, PAGE_MAX)); } catch(e){ throw fail((e && e.code) || 'shape'); }
  const r = readList(j, rec.address, { ours: !!rec.builtIn });
  if (!r.ok) throw fail(r.why);
  return r.entries;
}







async function fetchItem(entry, opts){
  if (!entry || entry.removed) throw fail('removed');
  const cap = (core.CAP[entry.line.kind] || Math.max(...Object.values(core.CAP))) + core.LABEL_CAP;
  const text = await getText(entry.url, cap, opts && opts.progress, { within: opts && opts.within, signal: opts && opts.signal });
  let item; try { item = core.parse(text); } catch(e){ throw fail((e && e.code) || 'shape'); }
  if (!core.isItem(item)) throw fail('notitem');
  const bad = agree(entry.line, item);
  if (bad.length) throw fail('line', { fields: bad });
  const name = `${item.id}-${item.version}.modu.json`;
  return { item, file: new File([text], name, { type: 'application/json' }) };
}

async function markGot(rid, id, version){
  await update(rid, r => { if (!r) return false; r.got = Object.assign({}, r.got, { [id]: String(version) }); return r; });
}


function state(entry, rec, installed){
  const mine = installed.find(r => r && r.item && r.item.id === entry.line.id) || null;
  const from = rec && rec.got && rec.got[entry.line.id];
  const update = !!(mine && from && !entry.removed && versionAbove(entry.line.version, mine.item.version) && entry.line.fingerprint !== mine.item.fingerprint);
  return { installed: from ? mine : null, update, elsewhere: !from && mine ? mine : null };
}


const idsOf = rec => { const r = view(rec); return r ? r.entries.filter(e => !e.removed).map(e => e.line.id) : []; };

async function unseen(){
  const out = {};
  for (const rec of await readSources()){ const seen = new Set(rec.seen || []); out[rec.id] = idsOf(rec).filter(i => !seen.has(i)); }
  return out;
}

async function markSeen(){
  for (const s of await readSources()) await update(s.id, r => {
    if (!r || !r.last) return false;
    const ids = idsOf(r);
    if (r.seen && ids.every(i => r.seen.includes(i))) return false;
    r.seen = [...new Set((r.seen || []).concat(ids))];
    return r;
  });
}





const BOX_KINDS = ['app', 'game'];
const boxHere = () => !!window.ModuBox;

const BOX_SPEAKS = { box: [0, 1], door: [0, 1] };

const BOX_NEEDS = ['store', 'words', 'say-as-him', 'ask-him', 'tell-him', 'chat-line', 'notify'];
const SEATS = ['plays', 'helps', 'watches'];


const BOX_OFF = ['say-as-him'];




const oursId = id => typeof id === 'string' && id.split('.')[0] === 'modu';
const DATA_TYPE = 'plaza-data';
const ICON_D = /^[MmLlHhVvCcSsQqTtAaZz0-9 ,.\-]{1,4000}$/;

const coreSpeaks = new Map();
function speaks(r){
  const m = /^([a-z][a-z0-9-]*)\/(\d+)\.(\d+)$/.exec(String(r));
  if (!m) return false;
  const s = BOX_SPEAKS[m[1]];
  if (s) return +m[2] === s[0] && +m[3] <= s[1];
  if (!coreSpeaks.has(r)){
    const probe = { format: 'modu-item/0.1', id: 'x.probe.look.probe', kind: 'look', version: '1.0.0', title: { zh: 'p' }, author: 'p', terms: 'p',
      fingerprint: 'sha256:44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a', size: 2, requires: [String(r)], package: {} };
    let ok = false; try { ok = !core.check(probe).why.includes('requires'); } catch {}
    coreSpeaks.set(r, ok);
  }
  return coreSpeaks.get(r);
}
const base = n => String(n).split(':')[0];





function checkBox(item, o = {}){
  const c = core.check(item, o);
  if (!plain(item) || !BOX_KINDS.includes(item.kind)) return Object.assign({}, c, { ok: false, why: [...new Set(c.why.concat(['kind']))] });
  const why = c.why.filter(w => w !== 'kind-later' && w !== 'requires');
  const req = item.requires == null ? [] : item.requires;
  if (!Array.isArray(req) || !req.every(speaks)) why.push('requires');
  const needs = Array.isArray(item.needs) ? item.needs.map(String) : [], wants = Array.isArray(item.wants) ? item.wants.map(String) : [];
  if (needs.some(n => base(n) === 'net')) why.push('net');
  if (needs.some(n => BOX_OFF.includes(n))) why.push('off');
  if (!oursId(item.id)) why.unshift('not-ours');   
  if (wants.some(n => typeof n !== 'string')) why.push('wants');
  const p = item.package;
  if (plain(p)){
    if (typeof p.html !== 'string' || !p.html.trim()) why.push('package');
    if (p.icon != null && !(plain(p.icon) && typeof p.icon.d === 'string' && ICON_D.test(p.icon.d) && (p.icon.view == null || (Number.isSafeInteger(p.icon.view) && p.icon.view >= 1 && p.icon.view <= 256)))) why.push('package');
  }
  const w = item.with_him;
  if (w == null){ if (item.kind === 'game') why.push('with-him'); }
  else if (!plain(w) || typeof w.seat !== 'string') why.push('with-him');
  else if (!SEATS.includes(w.seat)) why.push('seat');
  else if (w.seat === 'watches'){ if (!needs.includes('tell-him')) why.push('with-him'); }
  else {
    
    
    const without = typeof w.without === 'string' && !!w.without;
    if (typeof w.ask !== 'string' || !w.ask || !without || !needs.includes('ask-him')) why.push('with-him');
    else if (!/^[a-z0-9-]{1,40}$/.test(w.ask)) why.push('ask');
  }
  const uniq = [...new Set(why)];
  return { ok: !uniq.length, why: uniq, kind: item.kind, mature: c.mature, preview: c.preview };
}

function grantable(item){
  const all = [].concat(Array.isArray(item && item.needs) ? item.needs : [], Array.isArray(item && item.wants) ? item.wants : []).map(String);
  return [...new Set(all.filter(n => BOX_NEEDS.includes(n) && !BOX_OFF.includes(n)))];
}




async function installBox(given, o = {}){
  let item; try { item = JSON.parse(JSON.stringify(given)); } catch { throw fail('refused', { why: ['shape'] }); }
  const c = checkBox(item, o);
  if (!c.ok) throw fail('refused', { why: c.why });
  const rid = core.recordId(item.id);
  const old = await C.myRecords.get(core.TYPE, rid).catch(() => null);
  if (old && old.item && !BOX_KINDS.includes(old.item.kind)) throw fail('kind');
  const asked = grantable(item);
  if (old && o.asked !== true){
    const had = Array.isArray(old.asked) ? old.asked : grantable(old.item);
    const names = asked.filter(n => !had.includes(n));
    if (names.length) throw fail('ask', { names });
  }
  const want = Array.isArray(o.granted) ? o.granted.map(String) : old && Array.isArray(old.granted) ? old.granted : [];
  const granted = asked.filter(n => want.includes(n));
  const from = plain(o.from) ? { source: String(o.from.source || 'file'), way: String(o.from.way || 'file') } : old && old.from ? old.from : { source: 'file', way: 'file' };
  let r;
  try { r = await C.myRecords.commit(core.TYPE, { id: rid, item, from, on: old ? old.on !== false : true, granted, asked: o.asked === true || !old ? asked : (old.asked || asked), before: '', contacts: [] }, { writer: 'plaza', app: 'plaza' }); }
  catch(e){ throw fail('store', { cause: e }); }
  if (!r || !r.ok) throw fail('store');
  return r.record;
}
const boxRec = async id => { const r = await core.get(id).catch(() => null); return r && plain(r.item) && BOX_KINDS.includes(r.item.kind) ? r : null; };

async function setGranted(id, names){
  const rec = await boxRec(id); if (!rec) return null;
  const asked = Array.isArray(rec.asked) ? rec.asked : grantable(rec.item), want = (Array.isArray(names) ? names : []).map(String);
  const r = await C.myRecords.commit(core.TYPE, Object.assign({}, rec, { granted: asked.filter(n => want.includes(n)), rev: undefined }), { writer: 'plaza', app: 'plaza' });
  return r && r.record;
}


async function removeBox(id, o = {}){
  const rec = await boxRec(id);
  if (!rec) return { removed: false, restored: false, data: false };
  await C.myRecords.remove(core.TYPE, core.recordId(id));
  let data = false;
  if (o && o.data){ try { await C.myRecords.remove(DATA_TYPE, core.recordId(id)); data = true; } catch {} }
  return { removed: true, restored: false, data };
}
async function setOnBox(id, on){
  const rec = await boxRec(id);
  if (!rec) return null;
  if (!!on === (rec.on !== false)) return rec;
  const r = await C.myRecords.commit(core.TYPE, Object.assign({}, rec, { on: !!on, rev: undefined }), { writer: 'plaza', app: 'plaza' });
  return r && r.record;
}

window.ModuPlaza = Object.freeze(Object.assign({}, core, {
  LIST_FORMAT, SOURCE_TYPE, OUR_LIST, WAIT_MS, STORE_LINES, STORE_CHARS, lists: '0.1',
  
  TOTAL_MS,
  readList, view, agree, sources, fetchList, due, addSource, removeSource, search, fetchItem, markGot, state, unseen, markSeen,
  
  boxes: '0.1', BOX_KINDS, BOX_NEEDS, BOX_OFF, DATA_TYPE, checkBox, grantable, installBox, removeBox, setOnBox, setGranted,
}));
})();
