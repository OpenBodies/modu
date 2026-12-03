// app/core.js: Modu's core (window.ModuCore) in one file, for every page and outside app that loads it.
// It is the files in app/core/ joined, in the order of app/core/index.json. Do not edit it here: edit the
// file in app/core/ and join the files again the same way.
// app/core/kernel.js: the event bus every part talks through (on / emit), the product defaults, small text helpers.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
//
// ModuCore, the core of Modu 小手机: all of the logic, so a UI can sit on top without holding any.
// Plain script, no build step: it defines window.ModuCore. Nothing here touches the DOM except the
// File System Access pickers the browser itself draws.
//
// Modules: Import (card PNG/JSON + 酒馆 chat JSONL) · Store (a folder the user owns; on phones, with no
// folder picker, a folder inside the browser's own storage) · Contacts (several companions) · Memory
// (Markdown + front matter, written in his voice) · Persona assembly · Brain link (OpenAI-style, the user's
// own key; the reply carries a closed-set emotion label) · Body seam (BroadcastChannel "modu-body" +
// optional device bridge).
(function(core){
'use strict';

// Product choices are settings, not code. The core alone is neutral: no pronoun is assumed for a
// card that is silent (they/them), memories are written in the language of the chat, and no words are
// banned. Modu's page sets its own choices at boot with setDefaults(MODU_DEFAULTS); another UI that adopts
// the core sets its own, or none. While the card says nothing, pronouns() reads the default. Only when a
// UI asks (writePronouns: true) does stageImport also write the default into a silent card: Modu does
// (so card.json says it too); the bare core never does.
const NEUTRAL_DEFAULTS = Object.freeze({ pronouns:'', memoryLanguage:'', bannedWords:[], writePronouns:false });
const MODU_DEFAULTS = Object.freeze({ pronouns:'he/him', memoryLanguage:'Simplified Chinese', bannedWords:Object.freeze(['陪伴', '接住', '温柔']), writePronouns:true });
core.defaults = Object.assign({}, NEUTRAL_DEFAULTS);
function setDefaults(d){
  const o = Object.assign({}, NEUTRAL_DEFAULTS, d || {});
  core.defaults = { pronouns: /^(he|she|they)\//i.test(o.pronouns || '') ? o.pronouns : '', memoryLanguage: String(o.memoryLanguage || ''),
               bannedWords: [].concat(o.bannedWords || []).map(String).map(s => s.trim()).filter(Boolean), writePronouns: o.writePronouns === true };
  emit('defaults', getDefaults());
  return getDefaults();
}
function getDefaults(){ return { pronouns: core.defaults.pronouns, memoryLanguage: core.defaults.memoryLanguage, bannedWords: core.defaults.bannedWords.slice(), writePronouns: core.defaults.writePronouns }; }
const listeners = new Set();
function emit(ev, data){ for (const f of listeners) { try { f(ev, data); } catch(e){ console.error(e); } } }

// --- The host: what the core needs from wherever it runs, passed in, never reached for ---
// The core reads nothing from the browser while it loads. A page gets the browser's own by default, each
// thing looked up when it is first used; a Node backend, a worker or a test passes its own with setEnv:
//   fetch(url, opts)  the brain link, the bundled samples, first run          default: the runtime's fetch
//   clock() → Date    "now" for presence, the prompt, records (as setClock)   default: new Date()
//   storage           this device's storage: get(table, key) / put(table, key, value) / del(table, keys) /
//                     keys(table), each a Promise; tables 'kv' (contacts, first run, his body model) and
//                     'vfs' (the in-browser folder)                         default: IndexedDB, else memory
//   prefs             where settings are remembered: getItem / setItem / removeItem   default: localStorage, else memory
//   channel           the body seam's in-browser channel: postMessage / addEventListener   default: BroadcastChannel 'modu-body', if any
//   socket(url)       a WebSocket to the device bridge                       default: new WebSocket(url)
//   thumb(url) → Promise<string>  a contact's small picture as a data URL   default: a canvas when there is a document, else ''
// null or undefined puts a thing back to its default. Returns what is in use ('host' or the default's kind).
const env = {};
const ENV_KEYS = ['fetch', 'clock', 'storage', 'prefs', 'channel', 'socket', 'thumb'];
function setEnv(patch){
  const p = patch || {};
  const unknown = Object.keys(p).filter(k => !ENV_KEYS.includes(k));
  if (unknown.length) throw new Error(`setEnv: unknown ${unknown.join(', ')} (it takes ${ENV_KEYS.join(', ')})`);
  for (const k of Object.keys(p)) { if (p[k] == null) delete env[k]; else env[k] = p[k]; }
  if ('clock' in p) core.setClock(env.clock);
  if ('channel' in p) core.openChannel(env.channel);
  return envInfo();
}
function envInfo(){
  const o = {}; for (const k of ENV_KEYS) o[k] = env[k] ? 'host' : 'default';
  if (!env.storage) o.storage = core.storage().kind;
  return o;
}
// fetch through the host's, else the runtime's own, looked up at the moment of the call (a page or a test may swap it)
function hostFetch(url, opts){ const f = env.fetch || globalThis.fetch; return f(url, opts); }

// ---------------------------------------------------------------------------------------------
// Store: the companion currently loaded. One at a time.
const store = { dir:null, name:'', card:null, cardSource:null, meta:{}, msgs:[], memory:[], writable:false,
                avatarURL:'', source:'', folderName:'', importedAt:0, seeded:false };
const clone = o => JSON.parse(JSON.stringify(o));
// Fill a list of strings into a budget, in order; returns the ones that fit.
function fit(items, budget, sep = 1){ const out = []; let n = 0; for (const s of items){ if (n + s.length + sep > budget) continue; out.push(s); n += s.length + sep; } return out; }
function clip(s, budget){ s = String(s || ''); return s.length <= budget ? s : s.slice(0, Math.max(0, budget - 1)) + '…'; }

Object.assign(core, { NEUTRAL_DEFAULTS, MODU_DEFAULTS, setDefaults, getDefaults, listeners, emit, store,
  clone, fit, clip, env, setEnv, hostFetch });
})(globalThis[Symbol.for('modu.core')] = globalThis[Symbol.for('modu.core')] || {});
// app/core/time.js: the clock (now / setClock), a message's time (timeOf, msgDate), days and time in words.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';

// --- Import: a message's time -----------------------------------------------------------------
// send_date as the apps write it: seconds or milliseconds (a number, or a number in a string); an ISO
// time; 酒馆's own "October 27, 2026 8:06pm" and older "2026-3-14 @20h 06m 05s 123ms". Anything else
// is no time at all: the message is undated, never given one.
const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function timeOf(v){
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  if (typeof v === 'number' || (typeof v === 'string' && v.trim() && !isNaN(n))){
    if (!n) return null; const t = n < 1e12 ? n * 1000 : n; return isNaN(new Date(t)) ? null : t;
  }
  if (typeof v !== 'string') return null;
  const s = v.trim();
  let m = s.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?:[ ,@]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m\.?)?)?$/i);
  if (m && MONTHS.includes(m[1].toLowerCase())){
    let h = Number(m[4] || 0); const pm = m[7] && /p/i.test(m[7]); if (m[7]) h = h % 12 + (pm ? 12 : 0);
    return new Date(Number(m[3]), MONTHS.indexOf(m[1].toLowerCase()), Number(m[2]), h, Number(m[5] || 0), Number(m[6] || 0)).getTime();
  }
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s*@\s*(\d{1,2})h\s*(\d{1,2})m(?:\s*(\d{1,2})s)?/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0)).getTime();
  if (/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(s)){ const t = Date.parse(s.replace(' ', 'T')); return isNaN(t) ? null : t; }
  return null;
}
// Messages whose time is after the moment they were imported: a time that cannot be true. Kept in her
// file exactly as exported; Modu treats them as undated (msgDate → null), so no future date is shown.
const untimely = new WeakSet();
function markUntimely(msgs, at, count){
  let n = 0;
  for (const m of msgs.slice(0, count == null ? msgs.length : count)){ const t = timeOf(m && m.send_date); if (t && t > at + 60000){ untimely.add(m); n++; } }
  return n;
}
function aheadWords(ms){ const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `in about ${m} minute${m > 1 ? 's' : ''}` : `in about ${Math.round(m / 60)} hour${m >= 90 ? 's' : ''}`; }
function today(){ const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
// A message's date, or null when it has none, or only one that cannot be true (after its import).
function msgDate(m){ if (!m || untimely.has(m)) return null; const t = timeOf(m.send_date); return t == null ? null : new Date(t); }
function isoDay(d){ return d ? `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` : ''; }

// --- Time, in words ---------------------------------------------------------------------------
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function band(h){ return h < 5 ? 'late at night' : h < 9 ? 'early morning' : h < 12 ? 'morning' : h < 14 ? 'midday' : h < 18 ? 'afternoon' : h < 22 ? 'evening' : 'late at night'; }
function clockIn(d, tz){
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, weekday:'long', year:'numeric', month:'long', day:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(d).map(x => [x.type, x.value]));
    return { text: `${p.weekday} ${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}`, hour: Number(p.hour) };
  } catch { return { text: `${WEEK[d.getDay()]} ${isoDay(d)}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, hour: d.getHours() }; }
}
// calendar days from a to b (times or Dates): local midnights, so the 24th to the 30th is 6 whatever the hours. The one
// way Modu counts days away (the gap line, the absence memory, 暂停's absence), so his words and his memory agree
function calendarDays(a, b){
  const mid = t => { const d = new Date(+t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  return Math.round((mid(b) - mid(a)) / 864e5);
}
// gapWords(ms, end = now()): a gap of a day or more is told in calendar days (the gap ended at `end`)
function gapWords(ms, end){
  const m = Math.round(ms / 60000);
  if (m < 2) return 'just now'; if (m < 60) return `${m} minutes ago`;
  const h = Math.round(m / 60); if (h < 24) return `about ${h} hour${h > 1 ? 's' : ''} ago`;
  const e = end != null ? +end : +now(), d = Math.max(1, calendarDays(e - ms, e));
  return d < 14 ? `${d} day${d > 1 ? 's' : ''} ago` : `about ${Math.round(d / 7)} weeks ago`;
}
// The clock presence reads. setClock(fn) lets a demo or a screenshot pin the time (index.html ?at=).
core.clock = () => new Date();
function now(){ return core.clock(); }
function setClock(fn){ core.clock = fn || (() => new Date()); core.updatePresence(); }

Object.assign(core, { timeOf, markUntimely, aheadWords, today, msgDate, isoDay, band, clockIn, gapWords, calendarDays, now,
  setClock });
})(globalThis[Symbol.for('modu.core')]);
// app/core/local.js: what this device keeps for the core: a small key-value store and the in-browser folder (phone storage).
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { env } = core;

// A file in any folder handle (a real folder, the in-browser folder, a host's own): write it, read it.
async function writeFile(dir, path, content){
  const parts = path.split('/'); let d = dir;
  for (const p of parts.slice(0,-1)) d = await d.getDirectoryHandle(p, { create:true });
  const fh = await d.getFileHandle(parts[parts.length - 1], { create:true });
  const w = await fh.createWritable(); await w.write(content); await w.close();
}
async function readText(dir, n){ try { return await (await (await dir.getFileHandle(n)).getFile()).text(); } catch { return null; } }
async function readBlob(dir, n){ try { return await (await dir.getFileHandle(n)).getFile(); } catch { return null; } }
// The same read when the answer matters: a file that is not there is null; one that is there and would not read throws.
// readText cannot tell them apart, and a card that failed to read must never look like a companion with no card.
async function readKept(dir, n){
  try { return await (await (await dir.getFileHandle(n)).getFile()).text(); }
  catch(e){ if (e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError')) return null; throw e; }
}

// --- This browser's own storage (IndexedDB) ----------------------------------------------
// One connection, kept (one per get / put costs thousands of opens for a big import); opened again when the
// browser closes it (another tab upgrading, Safari dropping it after the tab was in the background). A transaction
// that aborts (storage full: the put succeeds, then the commit aborts) rejects; it never hangs. steady(), below, tries
// such a call again on a fresh connection.
// Nothing here waits for ever (some in-app browsers, 卓易通's Chrome among the suspects, leave an open or a commit
// Waiting is honest: nothing here gives up on a transaction (once a commit has begun nobody can tell whether it lands, so
// a clock there could only guess). What may end a wait is the save's first step, storageReady(): before anything of his is
// written, one small read must answer within SAVE_WAIT. If it does not (an open no answer comes for, or one another tab
// blocks), the save stops with nothing written, which is then true; that open is let go (the next save opens afresh), and
// a late answer to it serves whoever was already waiting and is not kept. A blocked open itself is never given up here:
// it waits while the other tab lets go.
const SAVE_WAIT = 10000;
let dbOpen = null, openBlocked = false;
function idb(){
  if (dbOpen) return dbOpen;
  openBlocked = false;
  const p = new Promise((res, rej) => {
    const r = indexedDB.open('modu', 2);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv'); if (!db.objectStoreNames.contains('vfs')) db.createObjectStore('vfs'); };
    r.onsuccess = () => { const db = r.result; openBlocked = false; const mine = () => dbOpen === p; db.onclose = () => { if (mine()) dbOpen = null; }; db.onversionchange = () => { if (mine()) dbOpen = null; db.close(); }; res(db); };
    r.onerror = () => { if (dbOpen === p) dbOpen = null; rej(r.error); };
    r.onblocked = () => { openBlocked = true; };
  });
  p.pending = true; p.then(() => { p.pending = false; }, () => { p.pending = false; });
  return dbOpen = p;
}
function tx(name, mode, fn, again){ return idb().then(db => new Promise((res, rej) => {
  let t; try { t = db.transaction(name, mode); }
  catch(e){ dbOpen = null; try { db.close(); } catch {} return again ? rej(e) : tx(name, mode, fn, true).then(res, rej); }
  let out; try { out = fn(t.objectStore(name)); } catch(e){ try { t.abort(); } catch {} return rej(e); }
  t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
  t.onerror = e => rej((e && e.target && e.target.error) || t.error);
  t.onabort = () => rej(t.error || new DOMException('the write was cut off', 'AbortError'));
})); }
// Before a save writes anything: does the storage answer at all? One small read within ms (SAVE_WAIT). → resolves, or
// rejects with storageError's 'storage-lost' ('no-answer', or 'blocked' when another tab holds the database), nothing
// written. Only the save asks this; a page's own reads (her list at start) wait as long as the browser takes.
async function storageReady(ms = SAVE_WAIT){
  let timer = null;
  const late = new Promise(r => { timer = setTimeout(() => r('late'), ms); });
  const read = (async () => { await storage().get('kv', '.modu-ready'); return 'ok'; })().catch(e => e);
  const r = await Promise.race([read, late]); clearTimeout(timer);
  if (r === 'ok') return;
  if (r !== 'late') throw storageError(r, 'write');
  const blocked = openBlocked;
  if (dbOpen && dbOpen.pending) dbOpen = null;   // let that open go: the next save opens afresh
  const e = blocked ? Object.assign(new Error('another tab holds the storage open'), { name: 'BlockedError' }) : new DOMException('the storage gave no answer in ' + ms + ' ms', 'TimeoutError');
  throw storageError(e, 'write');
}
// The device's storage is one small interface, so a host with no IndexedDB can pass its own
// (setEnv({ storage })): get / put / del / keys on a table ('kv' or 'vfs'), each a Promise. The default is
// IndexedDB when the runtime has it, else memory (kept for as long as the core runs). Optional:
// putMany(table, [[key, value], …]) writes them all or none (one transaction); keys(table, prefix) may list only the
// keys that start with prefix (callers still check, so a host's keys(table) that lists all of them is fine);
// reopen() drops the connection, so the next call makes a fresh one (asked for before a call is tried again).
const idbStorage = { kind:'indexeddb',
  get: (t, k) => tx(t, 'readonly', s => s.get(k)),
  put: (t, k, v) => tx(t, 'readwrite', s => { s.put(v, k); }),
  putMany: (t, entries) => tx(t, 'readwrite', s => { for (const [k, v] of entries) s.put(v, k); }),
  del: (t, keys) => tx(t, 'readwrite', s => { for (const k of keys) s.delete(k); }),
  keys: (t, pre) => tx(t, 'readonly', s => s.getAllKeys(pre ? IDBKeyRange.bound(pre, pre + '\uffff') : undefined)),
  reopen: () => { const was = dbOpen; dbOpen = null; return was ? was.then(db => db.close(), () => {}) : undefined; } };
function memoryStorage(){
  const T = new Map(), m = t => { if (!T.has(t)) T.set(t, new Map()); return T.get(t); };
  return { kind:'memory', get: async (t, k) => m(t).get(k), put: async (t, k, v) => { m(t).set(k, v); },
           putMany: async (t, entries) => { for (const [k, v] of entries) m(t).set(k, v); },
           del: async (t, keys) => { for (const k of keys) m(t).delete(k); }, keys: async t => [...m(t).keys()].sort() };
}
// A call the browser cut off goes again by itself, on a fresh connection (AGAIN: the waits before the 2nd and 3rd try).
// Safe to repeat: every call sets keys to values or reads them, so nothing is doubled even when the commit had landed
// and was still reported lost. A full phone is not tried again: that cannot help. err.tries says how many were made.
const CUT_OFF = ['AbortError', 'UnknownError', 'InvalidStateError', 'TransactionInactiveError'];
const isFull = e => !!e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));
const AGAIN = [80, 400];
const REPEATABLE = new Set(['get', 'put', 'putMany', 'del', 'keys']);
const pause = ms => new Promise(r => setTimeout(r, ms));
async function again(s, f, args){
  for (let i = 0; ; i++){
    try { return await f.apply(s, args); }
    catch(e){
      if (i >= AGAIN.length || isFull(e) || !e || !CUT_OFF.includes(e.name)){ try { e.tries = i + 1; } catch {} throw e; }
      console.warn('storage cut off, trying again:', e.name);
      if (s.reopen){ try { await s.reopen(); } catch {} }
      await pause(AGAIN[i]);
    }
  }
}
const steadied = new WeakMap();
function steady(s){
  if (!steadied.has(s)) steadied.set(s, new Proxy(s, { get: (t, k) => REPEATABLE.has(k) && typeof t[k] === 'function' ? (...a) => again(t, t[k], a) : t[k] }));
  return steadied.get(s);
}
let ownStorage = null;
// indexedDB can be missing, null (some in-app browsers) or throw when touched (storage blocked): each is memory, and
// storageCheck says so
function hasIdb(){ try { return !!globalThis.indexedDB; } catch { return false; } }
function storage(){ return steady(env.storage || (ownStorage = ownStorage || (hasIdb() ? idbStorage : memoryStorage()))); }
const kvSet = (k, v) => storage().put('kv', k, v);
// A write the browser refused, in plain words (err.code says which, for a page with its own words). step says how far
// it got: 'write', 'read-back', 'list', 'read', 'fetch' (STEP_WORDS); saveFailure(err) makes the line she can copy.
function storageError(e, step){
  if (!e) return e;
  const mark = x => { if (step && !x.step){ try { x.step = step; } catch {} } return x; };
  if (e.code === 'storage-full' || e.code === 'storage-lost' || e.code === 'storage-read') return mark(e);
  const full = isFull(e), blocked = !full && e.name === 'BlockedError', late = !full && e.name === 'TimeoutError', lost = !full && (blocked || late || CUT_OFF.includes(e.name));
  if (!full && !lost) return mark(e);
  // what happened and what to do, claiming no more than is known: 'no-answer' and 'blocked' come only from storageReady,
  // before anything was written. err.reason says which ('full', 'cut-off', 'no-answer', 'blocked'), for a page's own words
  const reason = full ? 'full' : blocked ? 'blocked' : late ? 'no-answer' : 'cut-off';
  const out = new Error(SAVE_WORDS[reason]);
  out.code = full ? 'storage-full' : 'storage-lost'; out.reason = reason; out.cause = e;
  return mark(out);
}
const SAVE_WORDS = {
  full: '手机的存储空间不够了，没有存上。清理一些空间后再试一次',
  'cut-off': '没有存上（这次保存被打断了）。请再试一次；还是不行，请在 设置 › 问题报告 里发给我们。这部手机上已有的联系人都还在',
  'no-answer': '没有存上：手机的存储一直没有回应，这次还什么都没有写。请等一会儿再试一次；还是不行，请在 设置 › 问题报告 里发给我们。这部手机上已有的联系人都还在',
  blocked: '没有存上：另一个打开着的小手机页面挡住了保存，这次还什么都没有写。请关掉其他小手机页面，再试一次',
};
// What is there and would not read (never "no such companion"): her files stay, and the words say to try again
function readError(e){
  if (!e || e.code === 'storage-read') return e;
  return Object.assign(new Error('这次读不出来（手机的存储没有回应），资料还在，请再试一次'), { code: 'storage-read', cause: e, step: 'read' });
}
// One line for a tester to copy, in place of a guess: the step, the file and its size, the error the browser really gave,
// how many tries, this browser and its storage. Nothing of hers: no card, no chat, no name. The err may be any error.
const STEP_WORDS = { write:'写入', 'read-back':'写完读回', list:'写联系人名单', read:'读取', fetch:'取默认角色', open:'打开' };
function saveFailure(e){
  if (!e) return '';
  let r = e; for (let i = 0; i < 5 && r.cause; i++) r = r.cause;
  const find = k => { let x = e; for (let i = 0; i < 6 && x; i++, x = x.cause) if (x[k] != null) return x[k]; return null; };
  const step = find('step'), file = find('file'), size = find('size'), tries = find('tries');
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  const browser = (ua.match(/(?:EdgA?|HuaweiBrowser|HBPC|Quark|UCBrowser|MiuiBrowser|VivoBrowser|HeyTapBrowser|SamsungBrowser|Firefox|CriOS|Chrome|Version)\/[\d.]+/g) || []).slice(-1)[0] || '';
  return ['出错记录', STEP_WORDS[step] || step, file && (file + (size != null ? ' ' + (size / 1048576).toFixed(1) + 'MB' : '')), r.name || 'Error', r.message && String(r.message).slice(0, 80),
    tries > 1 && `试了${tries}次`, browser.replace(/\.\d+\.\d+$/, ''), storage().kind].filter(Boolean).join(' · ');
}
// Can this browser keep anything? Tries a small write and a picture-sized one (Chromium keeps a value over 64 KB as a file
// of its own beside its database, a different path), then takes them away.
// → { ok, kind, why, small, big }: small and big are 'ok', the error's name or 'no-answer'; why is 'no-indexeddb'
// (memory: gone when the page closes), 'writes' or 'big-writes'. Never throws. { wait } in ms is how long an answer may take.
const CHECK_KEY = '.modu-check', CHECK_SIZE = 256 * 1024;
async function storageCheck(o = {}){
  const s = storage(), kind = s.kind || 'host';
  if (kind === 'memory' && !env.storage) return { ok: false, kind, why: 'no-indexeddb', small: 'ok', big: 'ok' };
  const wait = Number(o.wait) || 6000;
  const attempt = async (t, v) => {
    let timer = null;
    const late = new Promise(r => { timer = setTimeout(() => r('no-answer'), wait); });
    const done = (async () => { await s.put(t, CHECK_KEY, v); await s.get(t, CHECK_KEY); await s.del(t, [CHECK_KEY]); return 'ok'; })().catch(e => (e && e.name) || 'Error');
    const r = await Promise.race([done, late]); clearTimeout(timer); return r;
  };
  const small = await attempt('kv', 1);
  const big = small === 'ok' ? await attempt('vfs', { kind:'file', data: new ArrayBuffer(CHECK_SIZE) }) : small;
  return { ok: small === 'ok' && big === 'ok', kind, why: small !== 'ok' ? 'writes' : big !== 'ok' ? 'big-writes' : '', small, big };
}
const kvGet = k => storage().get('kv', k);

// --- Phone storage: a folder kept inside this browser --------------------------------------------
// Phones have no folder picker (that is desktop Chrome / Edge only), so there the companion's folder
// lives in the browser's own storage, with the same files and the same interface as a real folder:
// the rest of the core cannot tell the difference. Lost if she clears the browser's site data.
const SAVE_PIECE = 1 << 20;
class VFile {
  constructor(path, name){ this.kind = 'file'; this.path = path; this.name = name; }
  async getFile(){ const v = await storage().get('vfs', this.path); if (!v || v.kind !== 'file') throw new DOMException('not found', 'NotFoundError'); return new File([v.data], this.name); }
  async createWritable(){
    const parts = [], path = this.path;
    return { write: async d => { parts.push(d instanceof Blob ? await d.arrayBuffer() : d); },
             close: async () => { const data = await new Blob(parts).arrayBuffer(); await storage().put('vfs', path, { kind:'file', data }); } };
  }
}
class VDir {
  constructor(path){ this.kind = 'directory'; this.path = path; this.name = path.split('/').pop(); }
  async _get(n, kind, create){
    const p = this.path + '/' + n, v = await storage().get('vfs', p);
    if (v && v.kind !== kind) throw new DOMException('wrong kind', 'TypeMismatchError');
    if (!v && !create) throw new DOMException('not found', 'NotFoundError');
    if (!v) await storage().put('vfs', p, kind === 'file' ? { kind, data:new ArrayBuffer(0) } : { kind });
    return p;
  }
  async getFileHandle(n, o = {}){ return new VFile(await this._get(n, 'file', o.create), n); }
  async getDirectoryHandle(n, o = {}){ return new VDir(await this._get(n, 'directory', o.create)); }
  async *entries(){
    const pre = this.path + '/', keys = await storage().keys('vfs', pre);
    for (const k of keys) if (k.startsWith(pre) && !k.slice(pre.length).includes('/')) {
      const v = await storage().get('vfs', k), n = k.slice(pre.length);
      yield [n, v.kind === 'directory' ? new VDir(k) : new VFile(k, n)];
    }
  }
  async removeEntry(n){ const p = this.path + '/' + n, keys = await storage().keys('vfs', p); await storage().del('vfs', keys.filter(k => k === p || k.startsWith(p + '/'))); }
  // A whole new folder <name> inside this one, all there or not there at all (a closed tab, a full phone), in ONE write.
  // files: { 'path/in/folder': text | ArrayBuffer | Uint8Array | Blob }. → the new VDir, or null when the storage cannot
  // write many at once (a host's own without putMany; the caller writes one by one).
  // o.saving = { file, text }: a save note. Then a folder over SAVE_PIECE goes in pieces: `text` (state 'saving') first,
  // text before pictures, no piece over SAVE_PIECE but a file alone, and files[file] (state 'saved') alone at the very
  // end. A long transaction is what a backgrounded tab or a big value loses, and a retry then repeats one piece, not all
  // of him. The note keeps it all or nothing: a save cut off between pieces is 'saving', which the next start clears.
  async writeFolder(name, files, o = {}){
    const s = storage(); if (!s.putMany) return null;
    const top = this.path + '/' + name, out = new Map([[top, { kind:'directory' }]]);
    for (const [p, c] of Object.entries(files)){
      const parts = p.split('/');
      for (let i = 1; i < parts.length; i++) out.set(top + '/' + parts.slice(0, i).join('/'), { kind:'directory' });
      out.set(top + '/' + p, { kind:'file', data: await new Blob([c]).arrayBuffer() });
    }
    const size = [...out.values()].reduce((a, v) => a + (v.data ? v.data.byteLength : 0), 0);
    if (!o.saving || size <= SAVE_PIECE){ await s.putMany('vfs', [...out]); return new VDir(top); }
    const noteKey = top + '/' + o.saving.file, last = out.get(noteKey); out.delete(noteKey);
    const first = await new Blob([o.saving.text]).arrayBuffer();
    const all = [...out], dirs = all.filter(e => !e[1].data), rest = all.filter(e => e[1].data).sort((a, b) => a[1].data.byteLength - b[1].data.byteLength);
    await s.putMany('vfs', dirs.concat([[noteKey, { kind:'file', data: first }]]));
    for (let i = 0; i < rest.length;){
      const piece = [rest[i]]; let n = rest[i++][1].data.byteLength;
      while (i < rest.length && n + rest[i][1].data.byteLength <= SAVE_PIECE){ n += rest[i][1].data.byteLength; piece.push(rest[i++]); }
      await s.putMany('vfs', piece);
    }
    await s.putMany('vfs', [[noteKey, last]]);
    return new VDir(top);
  }
  async queryPermission(){ return 'granted'; }
  async requestPermission(){ return 'granted'; }
}
const phoneRoot = () => new VDir('modu');
const canPickFolder = () => !!globalThis.showDirectoryPicker;

Object.assign(core, { storageReady, writeFile, readText, readBlob, readKept, storage, kvSet, kvGet, storageError, readError, saveFailure, storageCheck, VDir, phoneRoot, canPickFolder });
})(globalThis[Symbol.for('modu.core')]);
// app/core/lore.js: 世界书 (lorebook) entries: read both card shapes, match keys against the chat, and the timing set (chance, groups, sticky / cooldown / delay, recursion).
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';

// --- 世界书 (lorebook) entries, V2 character_book and 酒馆 world-info shapes ---------------------------
// A character_book keeps 酒馆's own fields in the entry's `extensions`; a world-info file keeps them on the entry.
// The timing set is read too (probability, group, sticky, cooldown, delay, recursion flags), and `raw` is the
// entry as written (its extensions.modu.when holds the unlock and time rules).
function loreEntries(book){
  if (!book) return [];
  const raw = Array.isArray(book.entries) ? book.entries : Object.values(book.entries || {});
  return raw.filter(e => e && typeof e.content === 'string' && e.content.trim()).map((e, i) => {
    // a V2 character_book keeps these in `extensions` in snake_case (prevent_recursion, group_override, use_probability),
    // a world-info file on the entry in camelCase. Only camelCase was read, so a traded card's recursion, group and chance
    // settings were silently ignored: an author's "prevent recursion" on every entry still recursed. Both names now
    const snake = k => k.replace(/[A-Z]/g, c => '_' + c.toLowerCase());
    const x = e.extensions || {}, pick = k => [x[k], x[snake(k)], e[k], e[snake(k)]].find(v => v !== undefined);
    const pos = pick('position');   // 0 before char, 1 after, 4 at depth; or 'before_char' / 'after_char'
    const keys = [].concat(e.keys || e.key || []).map(String).map(s => s.trim()).filter(Boolean);
    const sec = [].concat(e.secondary_keys || e.keysecondary || []).map(String).map(s => s.trim()).filter(Boolean);
    const n = (v, d) => { const k = Number(v); return v !== null && v !== '' && v !== undefined && isFinite(k) ? k : d; };
    return {
      i, comment: e.comment || '', content: e.content.trim(), keys, sec,
      constant: !!e.constant, enabled: e.enabled !== false && !e.disable,
      selective: e.selective !== false, logic: Number(x.selectiveLogic != null ? x.selectiveLogic : e.selectiveLogic) || 0,
      order: Number(e.insertion_order != null ? e.insertion_order : e.order) || 100,
      atDepth: Number(pos) === 4, depth: Math.max(0, Number(x.depth != null ? x.depth : e.depth) || 4),
      scanDepth: Number(x.scan_depth != null ? x.scan_depth : e.scanDepth) || 0,
      caseSensitive: !!(x.case_sensitive != null ? x.case_sensitive : e.caseSensitive),
      // the timing set, as 酒馆 documents it (useProbability left out = on, as 酒馆 does)
      prob: Math.max(0, Math.min(100, n(pick('probability'), 100))), useProb: pick('useProbability') !== false,
      group: String(pick('group') || '').split(',').map(s => s.trim()).filter(Boolean),
      groupOverride: !!pick('groupOverride'), groupWeight: Math.max(0, n(pick('groupWeight'), 100)),
      sticky: Math.max(0, n(pick('sticky'), 0)), cooldown: Math.max(0, n(pick('cooldown'), 0)), delay: Math.max(0, n(pick('delay'), 0)),
      excludeRecursion: !!pick('excludeRecursion'), preventRecursion: !!pick('preventRecursion'), delayUntilRecursion: !!pick('delayUntilRecursion'),
      raw: e,
    };
  }).filter(e => e.enabled);
}
// His card's own 世界书 (character_book: may hold his persona) plus world books she brought on their own
// (card.extensions.modu.lore: world lore only, never his persona, never her memories).
// A 世界书 file beside the open card (his folder, core.folderData.lore) counts too, once: a book of the same
// name already in the card (an import before this) is not read twice.
function cardLore(card){
  const c = card || {}, own = loreEntries(c.character_book).map(e => Object.assign(e, { own:true }));
  const inCard = [].concat((c.extensions && c.extensions.modu && c.extensions.modu.lore) || []);
  const names = new Set(inCard.map(b => String((b && b.name) || '')));
  const beside = card && card === core.store.card && core.folderData && Array.isArray(core.folderData.lore) ? core.folderData.lore.filter(b => b && !names.has(String(b.name || ''))) : [];
  const more = inCard.flatMap((b, k) => loreEntries(b).map(e => Object.assign(e, { i: `x${k}-${e.i}`, own:false })))
    .concat(beside.flatMap((b, k) => loreEntries(b).map(e => Object.assign(e, { i: `y${k}-${e.i}`, own:false }))));
  return { own, all: own.concat(more) };
}
// A key matches the scanned text: /regex/flags, or a plain key (case-insensitive unless the entry says
// so). Latin keys match whole words; CJK keys match anywhere (Chinese has no spaces).
function keyHit(key, text, cs){
  const re = key.match(/^\/(.+)\/([a-z]*)$/);
  // a /regex/ key runs only once the sandbox has passed it (core.regex.loreKey), never unchecked
  if (re){ const rx = core.regex && core.regex.loreKey(re[1], re[2]); return rx ? rx.test(text) : false; }
  const k = cs ? key : key.toLowerCase(), t = cs ? text : text.toLowerCase();
  if (/^[\x00-\x7f]+$/.test(k) && /^\w/.test(k)) return new RegExp('(^|[^A-Za-z0-9_])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-z0-9_])').test(t);
  return t.includes(k);
}
function loreActive(e, text){
  if (e.constant) return true;
  if (!e.keys.length || !e.keys.some(k => keyHit(k, text, e.caseSensitive))) return false;
  if (!e.selective || !e.sec.length) return true;
  const hits = e.sec.map(k => keyHit(k, text, e.caseSensitive));
  return [hits.some(Boolean), !hits.every(Boolean), !hits.some(Boolean), hits.every(Boolean)][e.logic] ?? hits.some(Boolean);
}

// --- The timing set: 酒馆's documented World Info behaviour, as pure functions ------------------
//   probability   an entry that triggers goes in only with its chance (useProbability; 100 = always). The roll is
//                 seeded by the entry and the chat length, so the same prompt built twice comes out the same
//   group         of the entries that went in with the same group label, one stays: a sticky one first, else the
//                 highest order among those with groupOverride, else one drawn by groupWeight
//   sticky N      once in, it stays in for the next N messages, keys or not (no new roll)
//   cooldown N    after it went in (after its sticky time, if any) it cannot go in for N messages
//   delay N       it cannot go in until the chat has at least N messages
//   recursion     what went in is scanned for the keys of the others (preventRecursion: its text triggers nothing;
//                 excludeRecursion: only the chat can trigger it; delayUntilRecursion: only another entry can), at
//                 most `depth` rounds (default 3)
// `count` is the chat's length in messages (both sides, her latest included), as 酒馆 counts it. `timing` is
// { <hash>: { at } }: the chat length when that entry last went in fresh; loreSelect gives back the new one.
const hashText = s => { let x = 2166136261; for (const c of String(s)) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x.toString(36); };
const roll = (...parts) => parseInt(hashText(parts.join('|')), 36) / 4294967296;
function loreHash(e){ return hashText((e.own === false ? 'x' : '') + e.i + '|' + e.content.slice(0, 200)); }
function loreTimed(e, t, count){
  const at = t && Number.isFinite(Number(t.at)) ? Number(t.at) : null;
  if (at == null || count <= at) return { sticky: false, cooling: false };
  const sticky = e.sticky > 0 && count < at + e.sticky;
  const from = at + (e.sticky || 0), cooling = !sticky && e.cooldown > 0 && count >= from && count < from + e.cooldown;
  return { sticky, cooling };
}
// o: { scan(e) → text (the chat the entry scans), count, timing, gate(e) → bool (time and state rules), seed, depth }
// → { on: [entry] (in the order they went in), timing, why: { hash: 'sticky'|'key'|'constant'|'recursion'|'chance'|'group'|'cooldown'|'delay'|'gate' } }
function loreSelect(entries, o = {}){
  const count = Math.max(0, Number(o.count) || 0), timing = Object.assign({}, o.timing || {}), seed = String(o.seed || '');
  const why = {}, on = [], onSet = new Set(), failed = new Set(), depth = Math.max(0, o.depth == null ? 3 : Number(o.depth) || 0);
  const pool = (entries || []).filter(e => {
    const h = loreHash(e);
    if (o.gate && !o.gate(e)){ why[h] = 'gate'; return false; }
    if (e.delay && count < e.delay){ why[h] = 'delay'; return false; }
    return true;
  });
  const timed = new Map(pool.map(e => [e, loreTimed(e, timing[loreHash(e)], count)]));
  let buffer = '';
  for (let level = 0; level <= depth; level++){
    const now = [];
    for (const e of pool){
      const h = loreHash(e);
      if (onSet.has(e) || failed.has(e)) continue;
      const tm = timed.get(e);
      if (tm.sticky){ if (level === 0){ now.push(e); why[h] = 'sticky'; } continue; }
      if (tm.cooling){ why[h] = 'cooldown'; continue; }
      if (level === 0 && e.delayUntilRecursion) continue;
      if (level > 0 && e.excludeRecursion) continue;
      let hit = false;
      if (e.constant) hit = level === 0;
      else { const text = (o.scan ? o.scan(e) : '') + (level > 0 ? '\n' + buffer : ''); hit = loreActive(e, text); }
      if (!hit) continue;
      now.push(e); why[h] = e.constant ? 'constant' : level ? 'recursion' : 'key';
    }
    // inclusion groups first, as 酒馆 does: a group that already has an entry in takes no more; else one candidate stays
    // (a sticky one, else the highest order with groupOverride, else drawn by groupWeight). Then the chance is rolled for
    // what is left: a group winner that fails its roll leaves the group empty this time.
    const drop = (e, w) => { const i = now.indexOf(e); if (i >= 0) now.splice(i, 1); failed.add(e); why[loreHash(e)] = w; };
    for (const g of new Set(now.flatMap(e => e.group))){
      const members = now.filter(e => e.group.includes(g));
      if (on.some(e => e.group.includes(g))){ for (const e of members) if (!timed.get(e).sticky) drop(e, 'group'); continue; }
      if (members.length < 2) continue;
      const stick = members.filter(e => timed.get(e).sticky), over = members.filter(e => e.groupOverride);
      let keep;
      if (stick.length) keep = stick.sort((a, b) => b.order - a.order)[0];
      else if (over.length) keep = over.sort((a, b) => b.order - a.order)[0];
      else {
        const total = members.reduce((s, e) => s + e.groupWeight, 0); let r = roll(seed, g, count, 'g') * (total || members.length);
        keep = members.find(e => (r -= (total ? e.groupWeight : 1)) < 0) || members[members.length - 1];
      }
      for (const e of members) if (e !== keep) drop(e, 'group');
    }
    for (const e of now.slice()) if (!timed.get(e).sticky && e.useProb && e.prob < 100 && !(roll(seed, loreHash(e), count, 'p') * 100 < e.prob)) drop(e, 'chance');
    for (const e of now) { onSet.add(e); on.push(e); }
    const fresh = now.filter(e => !e.preventRecursion);
    if (!fresh.length) break;
    buffer += '\n' + fresh.map(e => e.content).join('\n');
  }
  // the new timing: an entry that went in fresh (not by its sticky time) starts its sticky / cooldown from now;
  // effects that are over are dropped
  for (const e of on){ const h = loreHash(e); if ((e.sticky || e.cooldown) && !timed.get(e).sticky) timing[h] = { at: count }; }
  const known = new Map((entries || []).map(e => [loreHash(e), e]));
  for (const h of Object.keys(timing)){
    const e = known.get(h), at = Number(timing[h] && timing[h].at);
    if (!e || !Number.isFinite(at) || (count > at && count >= at + (e.sticky || 0) + (e.cooldown || 0))) delete timing[h];
  }
  return { on, timing, why };
}

// --- Calendar gates for the 世界书's time rules (lunar / solar_term) -----------------------------
// The lunar date comes from the browser's own Chinese calendar (Intl, 'zh-u-ca-chinese'); where it is missing the
// lunar gates stay off. → { md: 'MM-DD', leap, eve } | null; eve = the day before the lunar new year.
function lunarDate(t){
  try {
    const f = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'numeric', day: 'numeric' });
    const read = d => { const p = f.formatToParts(d), m = (p.find(x => x.type === 'month') || {}).value || '', dd = (p.find(x => x.type === 'day') || {}).value || '';
      const mm = parseInt(String(m).replace(/\D/g, ''), 10), day = parseInt(String(dd).replace(/\D/g, ''), 10); if (!mm || !day) return null;
      return { md: String(mm).padStart(2, '0') + '-' + String(day).padStart(2, '0'), leap: /闰|bis/i.test(m) }; };
    const d = new Date(t), today = read(d), next = read(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12));
    if (!today) return null;
    return Object.assign(today, { eve: !!(next && next.md === '01-01' && !next.leap) });
  } catch { return null; }
}
// The 24 solar terms by the usual 21st-century formula (day = floor(Y·0.2422 + C) − leap years, counted to Y−1 for
// 小寒 … 雨水), good to a day; names in pinyin, as the 世界书 time rules write them (qingming).
const TERMS = [['xiaohan', 0, 5.4055], ['dahan', 0, 20.12], ['lichun', 1, 3.87], ['yushui', 1, 18.73], ['jingzhe', 2, 5.63], ['chunfen', 2, 20.646],
  ['qingming', 3, 4.81], ['guyu', 3, 20.1], ['lixia', 4, 5.52], ['xiaoman', 4, 21.04], ['mangzhong', 5, 5.678], ['xiazhi', 5, 21.37],
  ['xiaoshu', 6, 7.108], ['dashu', 6, 22.83], ['liqiu', 7, 7.5], ['chushu', 7, 23.13], ['bailu', 8, 7.646], ['qiufen', 8, 23.042],
  ['hanlu', 9, 8.318], ['shuangjiang', 9, 23.438], ['lidong', 10, 7.438], ['xiaoxue', 10, 22.36], ['daxue', 11, 7.18], ['dongzhi', 11, 21.94]];
function solarTerm(t){
  const d = new Date(t), y = d.getFullYear() % 100;
  for (const [name, m, c] of TERMS){
    if (m !== d.getMonth()) continue;
    const leaps = m < 2 ? Math.floor((y - 1) / 4) : Math.floor(y / 4);
    if (Math.floor(y * 0.2422 + c) - leaps === d.getDate()) return name;
  }
  return '';
}

// the 世界书 Modu reads for the open companion, for a reader (档案): [{ from: 'card' | 'hers' | 'folder', name, entries: [{ title, keys, content }] }]
function loreBooks(){
  const c = core.store.card || {}, inCard = [].concat((c.extensions && c.extensions.modu && c.extensions.modu.lore) || []).filter(b => b && typeof b === 'object');
  const names = new Set(inCard.map(b => String(b.name || ''))), beside = core.folderData && Array.isArray(core.folderData.lore) ? core.folderData.lore.filter(b => b && !names.has(String(b.name || ''))) : [];
  const read = (from, b) => ({ from, name: String(b.name || ''), entries: loreEntries(b).map(e => ({ title: e.comment, keys: e.keys.slice(), content: e.content })) });
  return [].concat(c.character_book ? [read('card', c.character_book)] : [], inCard.map(b => read('hers', b)), beside.map(b => read('folder', b))).filter(b => b.entries.length);
}

Object.assign(core, { loreEntries, cardLore, loreActive, loreSelect, loreHash, lunarDate, solarTerm, loreBooks });
})(globalThis[Symbol.for('modu.core')]);
// app/core/reply.js: his reply: the reply format and its tags, bubbles and action lines, punctuation.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';

const EMOTIONS = ['joy', 'sadness', 'anger', 'surprise', 'relief', 'neutral'];
function splitBubbles(text){
  const lines = String(text || '').split(/\r?\n+/).map(l => l.trim()).filter(Boolean);
  const out = [];
  for (const l of lines){
    if (l.length <= 40) { out.push(l); continue; }
    // a long line: cut after Chinese sentence ends, never inside *actions*
    const parts = l.split(/(\*[^*]+\*)/), pieces = [''];
    for (const part of parts){
      if (/^\*[^*]+\*$/.test(part)) { pieces[pieces.length - 1] += part; continue; }
      const sent = part.split(/(?<=[。！？!?…~～]+[”"」]?)/);
      sent.forEach((x, i) => { if (i && pieces[pieces.length - 1].trim().length > 12) pieces.push(''); pieces[pieces.length - 1] += x; });
    }
    out.push(...pieces.map(x => x.trim()).filter(Boolean));
  }
  // at most six bubbles: the rest joins the last one
  return out.length > 6 ? out.slice(0, 5).concat(out.slice(5).join(' ')) : out;
}
// A chat message drops its final 。 (only a trailing 。; ？！… and everything inside stay). Not for
// letters, diaries or posts: those are written text and keep theirs.
function dropFinalStop(line){ const s = String(line == null ? '' : line), t = s.replace(/。+\s*$/, ''); return t.trim() ? t : s; }
// The same over a whole reply, line by line, leaving action lines (*…*) alone. His chat file keeps what the
// model wrote; the chat shows it without (splitParts), and his past replies reach the prompt without, so the
// history does not teach the 。 back.
function chatStops(text){ return String(text == null ? '' : text).split('\n').map(l => /\*\s*$/.test(l) ? l : dropFinalStop(l)).join('\n'); }
// Some models head his lines with his name, as in a script ("Alex(小明)" on a line of its own, or "小明：…"), most of all when
// the card's name is long, and each one came out as a bubble of its own. → the text with those heads gone: a line that is
// only his name (the card's whole name, or either half of "Alex(小明)"), when more follows, and a name with a colon in
// front of a line. What he says about himself stays. For the screen and his prompt: his chat file keeps what the model wrote.
const squeeze = s => String(s).replace(/\s+/g, '').replace(/（/g, '(').replace(/）/g, ')').toLowerCase();
function nameForms(name){
  const n = String(name || '').trim(), m = n.match(/^(.*?)\s*[(（]\s*(.*?)\s*[)）]\s*$/);
  return [n].concat(m ? [m[1], m[2]] : []).map(squeeze).filter((x, i) => x.length >= 2 || (i === 0 && x));
}
function dropNames(text, name){
  const forms = nameForms(name), t = String(text == null ? '' : text);
  if (!forms.length) return t;
  const lines = t.split('\n'), bare = l => squeeze(l).replace(/^[*【\[「]+|[*】\]」:：]+$/g, '');
  const headed = l => { const s = l.replace(/^[\s*]+/, ''), c = s.search(/[:：]/); return c > 0 && forms.includes(bare(s.slice(0, c))) ? s.slice(c + 1).replace(/^[\s*]+/, '') : null; };
  return lines.map((l, i) => {
    if (forms.includes(bare(l)) && lines.slice(i + 1).some(x => x.trim())) return null;
    const rest = headed(l); return rest ? rest : l;
  }).filter(l => l !== null).join('\n');
}
// His reply as the chat shows it: [{ kind: 'say' | 'act', text }]. 'say' is a bubble (its final 。
// dropped); 'act' is what he does (between asterisks, or （…）/(…) as a whole line; or a first line
// that narrates him in the third person, "他刚收了碗。", when more lines follow), shown as a quiet line
// with no bubble. opts: { name, pronoun ('他'/'她'/'TA'), actions: false → the 'act' parts are left out }.
// Known limit: a first line about someone else that starts with his pronoun and has no 我/你 in it
// ("他又迟到了。" about a colleague, followed by more lines) is read as narration.
function splitParts(text, opts = {}){
  const out = [], name = String(opts.name || ''), pro = String(opts.pronoun || '');
  const bubbles = splitBubbles(dropNames(text, name));
  bubbles.forEach((b, bi) => {
    if (/^[（(][^（）()]+[)）]$/.test(b)) { out.push({ kind:'act', text: b.slice(1, -1).trim() }); return; }
    for (const part of b.split(/(\*[^*]+\*)/)){
      const p = part.trim(); if (!p) continue;
      if (/^\*[^*]+\*$/.test(p)) { const a = p.slice(1, -1).trim(); if (a) out.push({ kind:'act', text: a }); continue; }
      const third = bi === 0 && bubbles.length > 1 && p === b.trim() && !/[我你咱？?！!吗呢吧啊嘛]/.test(p) &&
        ((name && p.startsWith(name)) || (pro && pro !== 'TA' && p.startsWith(pro)));
      out.push(third ? { kind:'act', text: p } : { kind:'say', text: dropFinalStop(p) });
    }
  });
  return opts.actions === false ? out.filter(x => x.kind !== 'act') : out;
}
// A photo he "sends" is a tag in his text ([照片：…], 【图片: …】, 〔照片〕, [photo: …]). A preview (the
// lock screen, the chat list) shows it as `label`; 相册 keeps what each one shows (his words for it). → { text, photos }
const PHOTO = /[\[【〔]\s*(?:照片|图片|相片|photo|picture|image)\s*(?:[:：]\s*([^\]】〕\n]*?))?\s*[\]】〕]/gi;
function photoTags(text, label = '[照片]'){
  const photos = [];
  const t = String(text == null ? '' : text).replace(PHOTO, (m, cap) => { photos.push(String(cap || '').trim()); return label; });
  return { text: t, photos };
}
// Models often write ASCII punctuation inside Chinese ("记得呀,你说…?"); a Chinese chat app shows full-width.
const FW = { ',':'，', '?':'？', '!':'！', ':':'：', ';':'；' };
function tidyCJK(t){ return t.replace(/([一-鿿“”])([,?!:;])(?=\s*[一-鿿“”"*]|\s*$)|([,?!:;])(?=[一-鿿])/g, (m, a, p, q) => a ? a + FW[p] : FW[q]); }
// --- Reply format: what he says, plus optional trailing tags -----------------------------------------
// The reply is plain text (one line per bubble), then, at the very end and in any order, optional tags:
//   [emotion: joy]        his mood, one of EMOTIONS (also 情绪 / mood; a Chinese word such as 开心 maps)
//   [心声: 其实有点想她]     inner voice, shown only if she taps (also inner / os / 内心)
//   [no-reply]            he read it and chose not to answer (also 不回 / 已读不回 / skip / silent)
//   [next: 30]            minutes until he would like to write again (also 下次联系 / next-contact)
//   [promise: 明早叫你起床]  something he said he will do later; a job may be booked for it
//   [state: trust+1 她记得]  a change he proposes to a key his card declares; state.nudge decides
// A promise or state tag is taken wherever it stands (it is never meant to be seen), and one that cannot be
// read (no key, no number, an empty promise) is dropped quietly: never shown, never an error.
// Brackets [] 【】 () （） and : or ： are all taken, any case. Nothing is required: a tag that is
// missing, unknown or malformed is left alone or dropped, and the reply degrades to plain text with mood
// neutral. Never an error. Also taken: a <think>…</think> block (dropped), a whole reply written as JSON
// ({"reply"|"text"|"content"|"message", "emotion", "inner", …}), code fences around it, and a tag cut
// off at the end by the token limit (dropped).
const MOOD_WORDS = { '开心':'joy', '高兴':'joy', '快乐':'joy', '喜悦':'joy', '难过':'sadness', '伤心':'sadness', '悲伤':'sadness', '低落':'sadness',
  '生气':'anger', '愤怒':'anger', '恼火':'anger', '惊讶':'surprise', '吃惊':'surprise', '意外':'surprise', '安心':'relief', '释然':'relief', '放松':'relief',
  '平静':'neutral', '中性':'neutral', '一般':'neutral', 'happy':'joy', 'sad':'sadness', 'angry':'anger', 'surprised':'surprise', 'relieved':'relief', 'calm':'neutral' };
function moodOf(v){ const k = String(v || '').trim().toLowerCase(); if (EMOTIONS.includes(k)) return k; return MOOD_WORDS[k] || MOOD_WORDS[String(v || '').trim()] || ''; }
const TAG_KEYS = [
  ['emotion', /^(?:emotion|情绪|mood|心情)$/i],
  ['inner', /^(?:inner(?:[ _-]?voice)?|心声|内心|os|inner thoughts?)$/i],
  ['noReply', /^(?:no[ _-]?reply|不回|已读不回|skip|silent|silence)$/i],
  ['next', /^(?:next(?:[ _-]?contact)?|下次联系|下次)$/i],
  ['promise', /^(?:promise|承诺|约定|答应)$/i],
  ['state', /^(?:state|状态)$/i],
];
// [state: key+n reason] → { key, delta, why } or null (malformed: dropped). The key is any text a
// card author wrote (信任, trust level), up to the first sign a number follows; state.nudge matches it to the card's own key
function stateTag(v){
  const m = String(v || '').trim().match(/^([^\n]{1,64}?)\s*([+\-−＋－])\s*(\d+(?:\.\d+)?)\s*[,，:：]?\s*([\s\S]*)$/);
  if (!m || !m[1].trim()) return null;
  const n = parseFloat(m[3]); if (!isFinite(n) || !n) return null;
  return { key: m[1].trim(), raw: String(v).trim(), delta: /[\-−－]/.test(m[2]) ? -n : n, why: m[4].trim().slice(0, 120) };
}
function addTag(out, key, v){
  if (key === 'promise'){ const p = String(v || '').trim(); if (p) out.promises.push(p.slice(0, 200)); }
  else if (key === 'state'){ const st = stateTag(v); if (st) out.state.push(st); }
}
// promise and state tags anywhere in the text (also one cut off at the very end); the text closes up around them
const PROMISE_OR_STATE = /[\[【]\s*(promise|承诺|约定|答应|state|状态)\s*[:：]\s*([^\[\]【】\n]*)[\]】]/gi;
const PROMISE_OR_STATE_CUT = /[\[【]\s*(?:promise|承诺|约定|答应|state|状态)\s*[:：][^\[\]【】\n]*$/i;
function takeTags(t, out){
  return t.replace(PROMISE_OR_STATE, (all, k, v) => { addTag(out, tagKey(k), v); return ''; }).replace(PROMISE_OR_STATE_CUT, '')
    .replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n');
}
const TAG_AT_END = /[\[【(（]\s*([^\[\]【】()（）:：\n]{1,24}?)\s*(?:[:：]\s*([^\[\]【】\n]*?))?\s*[\]】)）]\s*$/;
const TAG_CUT = /\n?\s*[\[【(（]\s*(?:emotion|情绪|mood|心情|inner|心声|内心|os|no[ _-]?reply|不回|next|下次)[^\]】)）\n]*$/i;
function tagKey(k){ for (const [name, re] of TAG_KEYS) if (re.test(k.trim())) return name; return ''; }
function minutesOf(v){
  const t = String(v || '').trim(), n = parseFloat(t.replace(/[^\d.]/g, ''));
  if (!isFinite(n) || n < 0) return null;
  return Math.round(/小时|hour|h\b/i.test(t) ? n * 60 : /天|day|d\b/i.test(t) ? n * 1440 : n);
}
function parseReply(raw){
  const out = { text:'', emotion:'neutral', labelled:false, inner:'', noReply:false, nextContact:null, promises:[], state:[] };
  let t = String(raw == null ? '' : raw).replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^\s*<think>[\s\S]*$/i, '').trim();
  // a whole reply as JSON (some models do this when asked for any structure), fences or not
  const fenced = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i); if (fenced) t = fenced[1].trim();
  if (/^\{[\s\S]*\}$/.test(t)){
    try {
      const j = JSON.parse(t), body = [j.reply, j.text, j.content, j.message, j.say].find(x => typeof x === 'string' || Array.isArray(x));
      if (j && typeof j === 'object' && body !== undefined){
        out.text = Array.isArray(body) ? body.join('\n') : body;
        const mood = moodOf(j.emotion || j.mood || j['情绪']); if (mood){ out.emotion = mood; out.labelled = true; }
        const inner = j.inner || j.inner_voice || j['心声'] || j.os; if (typeof inner === 'string') out.inner = inner.trim();
        out.noReply = j.no_reply === true || j.noReply === true;
        const nx = minutesOf(j.next_contact != null ? j.next_contact : j.next); if (nx != null && (j.next_contact != null || j.next != null)) out.nextContact = nx;
        [].concat(j.promise || j.promises || []).forEach(x => addTag(out, 'promise', x));
        [].concat(j.state || []).forEach(x => addTag(out, 'state', typeof x === 'string' ? x : x && x.key != null ? `${x.key}${Number(x.delta) < 0 ? '-' : '+'}${Math.abs(Number(x.delta))} ${x.why || ''}` : ''));
        out.text = takeTags(out.text, out).trim(); if (out.noReply && out.text) out.noReply = false;
        return out;
      }
    } catch {}
  }
  t = takeTags(t, out).trim();
  t = t.replace(TAG_CUT, (m) => /[\]】)）]/.test(m) ? m : '').trim();
  // peel tags off the end, one at a time; the first one that is not ours stops the peeling
  for (let guard = 0; guard < 8; guard++){
    let m = t.match(TAG_AT_END), key = m && tagKey(m[1]), val = m ? (m[2] || '') : '';
    if (!m || !key){
      // a bare last line "emotion: joy" (no brackets)
      const b = t.match(/(?:^|\n)\s*(emotion|情绪|mood|心声|inner|next)\s*[:：]\s*([^\n]*)\s*$/i);
      if (!b) break; m = b; key = tagKey(b[1]); val = b[2];
      if (key === 'emotion' && !moodOf(val)) break;
    }
    t = t.slice(0, m.index).trim();
    if (key === 'emotion'){ if (!out.labelled){ const mood = moodOf(val); if (mood){ out.emotion = mood; out.labelled = true; } } }
    else if (key === 'inner'){ if (!out.inner) out.inner = val.trim(); }
    else if (key === 'noReply') out.noReply = true;
    else if (key === 'next'){ const n = minutesOf(val); if (n != null && out.nextContact == null) out.nextContact = n; }
    else addTag(out, key, val);
  }
  out.text = t;
  if (out.noReply && out.text) out.noReply = false;   // he said something after all: the words win
  return out;
}
// Split the model's text into what he says and the label he gave. A missing or unknown label → neutral.
// It reads through parseReply, so the other optional tags are cut from the text too.
function splitEmotion(text){ const r = parseReply(text); return { text: r.text, emotion: r.emotion, labelled: r.labelled }; }

Object.assign(core, { EMOTIONS, splitBubbles, dropFinalStop, chatStops, dropNames, splitParts, tidyCJK, parseReply,
  splitEmotion, photoTags });
})(globalThis[Symbol.for('modu.core')]);
// app/core/memory.js: memory files: memory/*.md with front matter, read, written, added, edited, pinned, deleted by hand.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, today, writeFile } = core;

// --- Memory: memory/<date>-<kind>-<slug>.md, front matter {kind, date, to?, source, confidence} ---
// The front matter is YAML, as Obsidian, site generators and other memory tools read it.
// A small subset, no library: flat `key: value` lines; plain, 'single' and "double" quoted values; [a, b]
// and `- a` lists. Modu quotes a value whenever YAML would read it otherwise, and when it writes a file again
// it keeps every line it did not write (other keys, comments) where it was and as it was. Older files load
// as before: a plain value with ": " in it is read whole.
// Memory 0.4: optional Ombre-shaped keys that are INPUTS only: importance (1-5), valence (-1..1),
// arousal (0..1), threads (open threads, a list), closed (the day its threads closed), last_seen, reinforced (times
// brought back), faded (the day a tidy marked it overtaken). How strongly he still holds it (the fading score) is
// worked out from these when read (memory-engine.js), never stored, so another tool's edit can never leave it wrong.
// A 0.3 file reads as before (no such keys: it never fades); a file Modu writes again says 0.4.
const MEMORY_FORMAT = 'modu-xiaoshouji-memory/0.4';
const MODU_KEYS = ['kind', 'date', 'to', 'source', 'confidence', 'voice', 'pinned'];
const OMBRE_NUM = ['importance', 'valence', 'arousal', 'reinforced'], OMBRE_DAY = ['closed', 'last_seen', 'faded'];
const front = new WeakMap();   // a memory read from a file → its front-matter lines, for writing it again
function fmSplit(s){   // a flow list's items, split at the commas outside quotes
  const out = []; let cur = '', q = '';
  for (const ch of s){
    if (q){ cur += ch; if (ch === q) q = ''; continue; }
    if (ch === '"' || ch === "'"){ q = ch; cur += ch; continue; }
    if (ch === ','){ out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur); return out.map(x => x.trim()).filter(Boolean);
}
function fmScalar(v){
  const t = String(v == null ? '' : v).trim();
  let m = t.match(/^"((?:[^"\\]|\\.)*)"\s*(?:#.*)?$/);
  if (m){ try { return JSON.parse('"' + m[1] + '"'); } catch { return m[1]; } }
  m = t.match(/^'((?:[^']|'')*)'\s*(?:#.*)?$/); if (m) return m[1].replace(/''/g, "'");
  m = t.match(/^\[(.*)\]\s*(?:#.*)?$/); if (m) return fmSplit(m[1]).map(fmScalar);
  if (/: /.test(t)) return t;   // not YAML (an older Modu file): the whole value, as before
  return t.replace(/\s+#.*$/, '');
}
// → [{ key, rest, value, lines }] in file order; a line that is no key (a comment, a blank line) has key ''
function fmRead(src){
  const out = [];
  for (const line of String(src).split(/\r?\n/)){
    const last = out[out.length - 1];
    if (/^[\s-]/.test(line) && line.trim() && last && last.key){ last.lines.push(line); continue; }   // a list item or an indented line
    const i = line.indexOf(':');
    if (i > 0 && !/^#/.test(line)){ out.push({ key: line.slice(0, i).trim(), rest: line.slice(i + 1).trim(), lines: [line] }); continue; }
    out.push({ key: '', rest: '', lines: [line] });
  }
  for (const e of out) if (e.key){
    const items = e.lines.slice(1).map(l => l.match(/^\s*-\s+(.*)$/)).filter(Boolean);
    e.value = !e.rest && items.length ? items.map(x => fmScalar(x[1])) : fmScalar(e.rest);
  }
  return out;
}
// a value as YAML: plain when YAML reads it back as the same string, else in double quotes
function fmWrite(v){
  if (v === true || v === false) return String(v);
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return '[' + v.map(x => fmWrite(String(x))).join(', ') + ']';
  const s = String(v);
  const plain = s !== '' && s === s.trim() && !/[\n\r\t]/.test(s) && !/^[-?:,\[\]{}#&*!|>'"%@`]/.test(s) && !/: |\s#|:$/.test(s) &&
    !/^(?:true|false|yes|no|on|off|y|n|null|~)$/i.test(s) && !/^[-+]?(?:\d[\d_]*(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(s) && !/^0[xo]/i.test(s) && !/^[-+]?\.(?:inf|nan)$/i.test(s);
  return plain ? s : JSON.stringify(s);
}
function parseMemoryFile(name, text){
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const entries = m ? fmRead(m[1]) : [], fm = {};
  for (const e of entries) if (e.key && !(e.key in fm)) fm[e.key] = Array.isArray(e.value) ? e.value.join(', ') : String(e.value);
  const it = { file:name, kind: fm.kind || 'fact', date: fm.date || '', to: fm.to || '', source: fm.source || '', confidence: fm.confidence || '', voice: fm.voice || '', text: (m ? m[2] : text).trim() };
  if (fm.pinned === 'true') it.pinned = true;   // pinned to the top of 记忆
  if (fm.format) it.format = fm.format;   // whose format the file says it is (Modu's own, or none)
  // memory 0.4: the inputs of the fading score, when the file has them (any tool may write them)
  for (const k of OMBRE_NUM) if (fm[k] != null && String(fm[k]).trim() !== '' && isFinite(Number(fm[k]))) it[k] = Number(fm[k]);
  for (const k of OMBRE_DAY) if (fm[k]) it[k] = String(fm[k]);
  { const th = entries.find(e => e.key === 'threads'); if (th) it.threads = [].concat(th.value).map(x => String(x).trim()).filter(Boolean); }
  if (entries.length) front.set(it, entries);
  return it;
}
async function readMemory(dir){
  const out = [];
  try {
    const md = await dir.getDirectoryHandle('memory');
    for await (const [name, h] of md.entries()) if (h.kind === 'file' && name.endsWith('.md') && name !== 'README.md') out.push(parseMemoryFile(name, await (await h.getFile()).text()));
  } catch {}
  return out.sort((a,b) => (a.date + a.file).localeCompare(b.date + b.file));
}
function slug(t){ return t.toLowerCase().replace(/[^a-z0-9一-鿿]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'memory'; }
function memoryBody(it, opts = {}){
  const want = [['kind', it.kind], ['date', it.date], ['to', it.to || ''], ['source', it.source || 'chat.jsonl'], ['confidence', it.confidence || 'medium'],
                ['voice', it.voice || 'his'], ['pinned', it.pinned ? true : '']]
    .concat(OMBRE_NUM.slice(0, 3).map(k => [k, isFinite(it[k]) && it[k] !== null && it[k] !== '' ? Number(it[k]) : '']),
            [['threads', Array.isArray(it.threads) && it.threads.length ? it.threads : ''], ['closed', it.closed || ''],
             ['last_seen', it.last_seen || ''], ['reinforced', Number(it.reinforced) > 0 ? Number(it.reinforced) : ''], ['faded', it.faded || '']]);
  const old = front.get(it), mine = new Map(want), done = new Set(), lines = [];
  if (!old){
    for (const [k, v] of want) if (v !== '' && v != null) lines.push(`${k}: ${fmWrite(v)}`);
    lines.push(`format: ${MEMORY_FORMAT}`);
  } else {
    for (const e of old){
      if (e.key === 'format' && /^modu-xiaoshouji-memory\//.test(String(e.value))){ lines.push(`format: ${MEMORY_FORMAT}`); continue; }   // Modu's own format line: now 0.4
      if (!e.key || !mine.has(e.key)){ lines.push(...e.lines); continue; }   // not Modu's (their keys, a comment): as it was
      if (done.has(e.key)) continue;                                         // the same key twice: once is enough
      done.add(e.key); const v = mine.get(e.key);
      if (v === '' || v == null) continue;                                   // `to` or `pinned` no longer set
      const same = String(e.value) === String(v) && (/^["'\[]/.test(e.rest) || Array.isArray(e.value) || fmWrite(v) === e.rest.replace(/\s+#.*$/, ''));
      if (same) lines.push(...e.lines); else lines.push(`${e.key}: ${fmWrite(v)}`);
    }
    // a key the file never had is added only when it was really set (an edit's source, a pin), never as a default: another
    // tool's file does not gain Modu's kind, source, confidence or voice by being written again
    const defaulted = k => (k === 'kind') || ((k === 'source' || k === 'confidence' || k === 'voice') && !it[k]);
    for (const [k, v] of want) if (!done.has(k) && v !== '' && v != null && !defaulted(k)) lines.push(`${k}: ${fmWrite(v)}`);
    if (opts.format && !old.some(e => e.key === 'format')) lines.push(`format: ${MEMORY_FORMAT}`);   // an older Modu file, migrated
  }
  return `---\n${lines.join('\n')}\n---\n${it.text}\n`;
}
// Memory 0.4 migration on open: an older Modu file (no format line, a plain value YAML would read otherwise, such as
// `source: imported: notes.md`) is written again as YAML, every value the same, and says 0.4. → true when it needs it.
function memoryNeedsMigration(it){
  const old = front.get(it); if (!old || old.some(e => e.key === 'format')) return false;
  return old.some(e => MODU_KEYS.includes(e.key) && /: |:$/.test(e.rest) && !/^["'\[]/.test(e.rest));   // what older Modu wrote unquoted, in its own keys
}
// A memory he writes says real dates, never 今天 / 明天 / 后天 / 昨天 / 前天 (they go stale: 「她明天11月5日
// 要去看牙」 read a week later). Each is read against the item's own day (`date`, the day it is from): beside a date it
// is dropped (明天11月5日 → 11月5日), alone it becomes that date (明天早上 → 11月5日早上; 明晚 → 11月5日晚上).
// Only for his own items (never hers, a pinned or hand-written one, an imported one); Chinese only.
const REL_DAY = { 前天: -2, 昨天: -1, 昨晚: -1, 今天: 0, 今早: 0, 今晚: 0, 明天: 1, 明早: 1, 明晚: 1, 后天: 2 };
const REL_PART = { 晚: '晚上', 早: '早上' };
const MD = /(?:\d{4}年)?\d{1,2}月\d{1,2}[日号]/.source, REL = /(前天|昨天|昨晚|今天|今早|今晚|明天|明早|明晚|后天)/.source;
const DATE_THEN_REL = new RegExp(String.raw`(${MD})\s*[（(]\s*${REL}\s*[）)]`, 'g');
const REL_THEN_DATE = new RegExp(String.raw`${REL}\s*[（(]?\s*(?:也就是|就是|是)?\s*(${MD})\s*[）)]?`, 'g');
function datedWords(text, day){
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(day || '')), t = String(text || '');
  if (!m || !/[一-鿿]/.test(t)) return t;
  return t.replace(DATE_THEN_REL, '$1').replace(REL_THEN_DATE, (a, w, d) => d + (REL_PART[w[1]] || ''))
    .replace(new RegExp(REL, 'g'), w => { const d = new Date(+m[1], m[2] - 1, +m[3] + REL_DAY[w]); return `${d.getMonth() + 1}月${d.getDate()}日` + (REL_PART[w[1]] || ''); });
}
// which load of the store is in: one more on every 'loaded', before any other part hears it (this file is loaded
// early). A loop that writes his memory notes it when it starts and stops once it has moved: currentId changes only after
// the next companion's store is already in, so it cannot tell the two apart in between
core.storeGen = 0;
core.listeners.add(ev => { if (ev === 'loaded') core.storeGen++; });
const hisOwn = it => !!it && it.voice === 'his' && !it.pinned && !/by hand/.test(it.source || '');
async function saveMemoryItem(it, opts = {}){
  if (hisOwn(it) && it.date){ const t = datedWords(it.text, it.date); if (t !== it.text) it.text = t; }
  if (!store.writable) return;
  const md = await store.dir.getDirectoryHandle('memory', { create:true });
  await writeFile(md, it.file, memoryBody(it, opts));
}
// Whose words they are. 'his' (the default): "我" is him, "你" is her. 'hers': she wrote it
// as herself, "我" is her; he reads it that way round (the memory block says so).
const HAND_VOICES = ['his', 'hers'];
async function addMemory(text, kind='fact', opts={}){
  const voice = HAND_VOICES.includes(opts && opts.voice) ? opts.voice : 'his';
  const it = { kind, date: today(), source:'written by hand', confidence:'high', voice, text: text.trim() };
  it.file = `${it.date}-${kind}-${slug(it.text)}-${Date.now().toString(36).slice(-4)}.md`;
  const who = core.storeGen; await saveMemoryItem(it); if (core.storeGen === who){ store.memory.push(it); emit('memory', store.memory); } return it;   // Written in his folder; never put into another's list
}
const ownMemory = it => store.memory.find(m => m === it) || (it && it.file && store.memory.find(m => m.file === it.file)) || it;
// opts.voice: 'his' | 'hers', to turn round a memory written from the wrong side
async function editMemory(it, text, opts={}){
  it = ownMemory(it);
  it.text = text.trim(); { const was = (it.source || '').replace(/,? ?edited by hand$/, ''); it.source = was ? was + ', edited by hand' : 'edited by hand'; } it.confidence = 'high';
  if (opts && HAND_VOICES.includes(opts.voice)) it.voice = opts.voice;
  await saveMemoryItem(it); emit('memory', store.memory);
}
// Pinned memories come first in 记忆. Only the list order; what he is given is unchanged.
async function pinMemory(it, on = true){
  it = ownMemory(it);
  if (on) it.pinned = true; else delete it.pinned;
  await saveMemoryItem(it); emit('memory', store.memory);
}
async function deleteMemory(it){
  if (store.writable){ try { const md = await store.dir.getDirectoryHandle('memory'); await md.removeEntry(it.file); } catch(e){ if (e.name !== 'NotFoundError') throw e; } }
  store.memory = store.memory.filter(m => m !== it); emit('memory', store.memory);
}

// a said fact that is a moment, not a state (今晚, 刚, 正在, now): the memory job keeps no new one, and one kept before ends
// with its day in the current state
const MOMENT = /今晚|今天|刚才|刚刚|刚[^好才]|正在|现在|此刻|这会儿|tonight|today|right now|just now/i;

Object.assign(core, { MOMENT, MEMORY_FORMAT, memoryNeedsMigration, parseMemoryFile, readMemory, slug, memoryBody, saveMemoryItem, addMemory, editMemory,
  pinMemory, deleteMemory, datedWords });
})(globalThis[Symbol.for('modu.core')]);
// app/core/import.js: import: a card (PNG / JSON), a 酒馆 chat, memories she already has, the c.ai app export, staged before saving.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { timeOf, markUntimely, today, msgDate, isoDay, now, loreEntries, parseMemoryFile } = core;

// --- Import: card --------------------------------------------------------------------------
function readPngTexts(buf){
  const d = new DataView(buf), u8 = new Uint8Array(buf), out = {};
  const sig = [137,80,78,71,13,10,26,10];
  for (let i=0;i<8;i++) if (u8[i]!==sig[i]) throw new Error('不是 png 文件');
  let p = 8;
  // Chunks are decoded with TextDecoder, never String.fromCharCode(...bytes): spreading a big chunk
  // (a card with a large 世界书 or V3 assets, 100 KB and up) overflows the call stack.
  const latin1 = new TextDecoder('latin1');
  while (p + 8 <= u8.length){
    const len = d.getUint32(p), type = latin1.decode(u8.subarray(p+4,p+8));
    const body = u8.subarray(p+8, p+8+len);
    if (type === 'tEXt'){
      const z = body.indexOf(0);
      out[latin1.decode(body.subarray(0,z))] = latin1.decode(body.subarray(z+1)); // latin1, base64 payload
    }
    p += 12 + len;
    if (type === 'IEND') break;
  }
  return out;
}
function b64ToUtf8(b64){
  const bin = atob(b64.replace(/\s/g,''));
  return new TextDecoder('utf-8').decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}
// the card's text chunks as some editors and re-savers write them too: tEXt, iTXt (UTF-8, maybe
// compressed) and zTXt (compressed), keyword in any case → [{ key (lower case), bytes }] in file order. A chunk that cannot be
// inflated (no DecompressionStream, or it is broken) is left out. A file cut short keeps what it has.
async function inflate(bytes){
  if (typeof DecompressionStream !== 'function') return null;
  try { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); } catch { return null; }
}
async function pngTextChunks(buf){
  const d = new DataView(buf), u8 = new Uint8Array(buf), out = [], latin1 = new TextDecoder('latin1');
  let p = 8;
  while (p + 8 <= u8.length){
    const len = d.getUint32(p), type = latin1.decode(u8.subarray(p+4,p+8)), body = u8.subarray(p+8, Math.min(u8.length, p+8+len));
    const z = body.indexOf(0), key = z > 0 ? latin1.decode(body.subarray(0, z)).toLowerCase() : '';
    if (key && type === 'tEXt') out.push({ key, bytes: body.subarray(z+1) });
    else if (key && type === 'zTXt'){ const b = await inflate(body.subarray(z+2)); if (b) out.push({ key, bytes: b }); }
    else if (key && type === 'iTXt'){
      const flag = body[z+1]; let q = z + 3;
      for (let i = 0; i < 2 && q <= body.length; i++){ const e = body.indexOf(0, q); q = e < 0 ? body.length + 1 : e + 1; }   // language, translated keyword
      if (q <= body.length){ const b = flag ? await inflate(body.subarray(q)) : body.subarray(q); if (b) out.push({ key, bytes: b }); }
    }
    p += 12 + len;
    if (type === 'IEND') break;
  }
  return out;
}
// a chunk's payload → the card JSON: base64 (as 酒馆 writes it), or the JSON itself; throws when neither reads
function chunkJson(bytes){
  const s = new TextDecoder('latin1').decode(bytes).trim();
  if (/^[A-Za-z0-9+/=\s]+$/.test(s)) return JSON.parse(b64ToUtf8(s));
  return JSON.parse(new TextDecoder('utf-8').decode(bytes).replace(/^﻿/, ''));
}
// her text files as they come: UTF-8 (with or without BOM) or UTF-16 (Notepad's "Unicode", by its BOM)
async function readTextFile(f){
  const b = new Uint8Array(await f.arrayBuffer());
  const enc = b[0] === 0xFF && b[1] === 0xFE ? 'utf-16le' : b[0] === 0xFE && b[1] === 0xFF ? 'utf-16be' : 'utf-8';
  return new TextDecoder(enc).decode(b).replace(/^﻿/, '');
}
// what a file is by its first bytes, never by its name alone (WeChat and Drive rename files, some Android
// pickers drop the extension, 相册 gives a JPEG / HEIC) → 'empty' | 'png' | 'zip' | 'jpeg' | 'heic' | 'webp' | 'gif' | 'binary' | 'text'
async function sniff(f){
  if (!f.size) return 'empty';
  const b = new Uint8Array(await f.slice(0, 512).arrayBuffer()), at = (i, s) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b[0] === 0x89 && at(1, 'PNG')) return 'png';
  if (at(0, 'PK') && b[2] === 3 && b[3] === 4) return 'zip';
  if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'jpeg';
  if (at(4, 'ftyp') && /^(heic|heix|hevc|mif1|msf1|heis)$/.test(String.fromCharCode(...b.subarray(8, 12)))) return 'heic';
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'webp';
  if (at(0, 'GIF8')) return 'gif';
  const utf16 = (b[0] === 0xFF && b[1] === 0xFE) || (b[0] === 0xFE && b[1] === 0xFF);
  return !utf16 && b.includes(0) ? 'binary' : 'text';
}
// the name she sees, and its kind once a rename's ".txt" (WeChat, Drive) or a "(1)" is looked past:
// 'chat.jsonl.txt' → '.jsonl', 'card (1).json' → '.json', 'IMG_1' → ''
const baseName = n => String(n || '').split(/[\\/]/).pop();
function extOf(n){
  const b = baseName(n).toLowerCase().replace(/\s*\(\d+\)(?=\.|$)/g, '');
  const m = b.match(/\.(jsonl|json)\.txt$/) || b.match(/\.([a-z0-9]{1,8})$/);
  return m ? '.' + m[1] : '';
}
// a .json that is a card: spec / data, or the card's own fields (an instruct or context template, a persona or a settings
// file has a name too, never these): its name and one of them, or two of them
const CARD_FIELDS = ['description', 'first_mes', 'personality', 'scenario', 'mes_example'];
function looksLikeCard(j){
  if (!j || typeof j !== 'object' || Array.isArray(j)) return false;
  const d = j.data && typeof j.data === 'object' && !Array.isArray(j.data) ? j.data : j;
  if (d !== j && /chara_card/i.test(String(j.spec || '')) && typeof d.name === 'string') return true;
  const n = CARD_FIELDS.filter(k => typeof d[k] === 'string' && d[k].trim()).length;
  return n >= 2 || (n >= 1 && typeof d.name === 'string' && !!d.name.trim());
}
// a plain error for her: the page words it by `code` (import.why.<code>, with the file's name); the message is the same in plain Chinese
const failure = (code, file, msg) => Object.assign(new Error(msg), { code, file });
// Normalise V1 (flat), V2 ({spec, data}) and V3 ({spec:"chara_card_v3", data}) to the V2 "data" shape.
function normaliseCard(j){
  const data = (j && j.data && typeof j.data === 'object') ? j.data : j;
  const spec = (j && j.spec) ? `${j.spec} ${j.spec_version||''}`.trim() : 'v1 (flat fields)';
  const pick = (k, dflt='') => (data[k] !== undefined && data[k] !== null) ? data[k] : dflt;
  return {
    spec_seen: spec,
    name: pick('name'), description: pick('description'), personality: pick('personality'),
    scenario: pick('scenario'), first_mes: pick('first_mes'), mes_example: pick('mes_example'),
    creator_notes: pick('creator_notes'), system_prompt: pick('system_prompt'),
    post_history_instructions: pick('post_history_instructions'),
    alternate_greetings: pick('alternate_greetings', []), tags: pick('tags', []),
    creator: pick('creator'), character_version: pick('character_version'),
    character_book: pick('character_book', null), extensions: pick('extensions', {}),
  };
}
// file: a File (png or json). Returns { data, source, image } where image is the png Blob, if any.
// a PNG card's ccv3, else its chara (a broken ccv3 beside a good chara is not the end); errors carry a code:
// 'not-png', 'no-card' (no card data: often a picture from 相册, which strips it), 'broken-card' (cut short, not readable)
async function readCardFile(file){
  let j, source;
  const name = baseName(file.name);
  if ((await sniff(file)) !== 'png'){
    if (!/\.png$/i.test(file.name)){
      try { j = JSON.parse(await readTextFile(file)); } catch { throw failure('broken-card', name, `「${name}」里的角色数据坏了`); }
      return { data: normaliseCard(j), source: { chunk:'json', json:j }, image: null };
    }
    throw failure('not-png', name, `「${name}」不是 png 文件`);
  }
  // the last chunk of each key wins, as readPngTexts always did (an editor that appends a new card without dropping the old)
  const last = {}; for (const c of await pngTextChunks(await file.arrayBuffer())) if (c.key === 'ccv3' || c.key === 'chara') last[c.key] = c;
  const chunks = [last.ccv3, last.chara].filter(Boolean);
  if (!chunks.length) throw failure('no-card', name, `「${name}」这张图片里没有角色数据`);
  for (const c of chunks){ try { j = chunkJson(c.bytes); source = { chunk: c.key, json: j }; break; } catch {} }
  if (!source) throw failure('broken-card', name, `「${name}」里的角色数据坏了`);
  return { data: normaliseCard(j), source, image: file };
}

// --- Import: 酒馆 chat JSONL (line 1 = metadata, then one message per line) -------------------
// Every line that is a message is kept. A line that cannot be read, or is not a message, is
// skipped and counted (`skipped: { broken, notMessage }`), never silently: 搬家 says how many and why.
// A file where no line could be read at all is refused.
function parseChat(text){
  const lines = text.split(/\r\n|\r|\n/).filter(l => l.trim());   // an old Mac's CR-only file too
  const skipped = { broken:0, notMessage:0 };
  if (!lines.length) return { meta:{}, msgs:[], skipped };
  const rows = lines.map(l => { try { return JSON.parse(l); } catch { return undefined; } });
  const first = rows[0];
  const isMeta = !!(first && typeof first === 'object' && first.mes === undefined);
  const msgs = [];
  for (const r of isMeta ? rows.slice(1) : rows){
    if (r === undefined) skipped.broken++;
    else if (r && typeof r === 'object' && typeof r.mes === 'string') msgs.push(r);
    else skipped.notMessage++;
  }
  if (!msgs.length && skipped.broken && skipped.broken === rows.length) throw new Error('这个文件里没有能读的聊天记录');
  return { meta: isMeta ? first : {}, msgs, skipped };
}
async function readChatFile(file){ return parseChat(await readTextFile(file)); }

// Where an export came from, for the contact card. c.ai exports through cai-tools carry no source
// field; a 酒馆 export carries chat_metadata, or messages only 酒馆 writes (swipes, generation times,
// the api / model it used, its own written-out send_date). A card with no chat beside it is a 酒馆
// card: c.ai has no card file of its own. Otherwise (a chat with none of these) → c.ai.
function guessSource(meta, cardSource, msgs){
  if (meta && (meta.chat_metadata || meta.integrity)) return '酒馆';
  if (cardSource && cardSource.json && cardSource.json.data && cardSource.json.data.extensions && cardSource.json.data.extensions.chub) return '酒馆';
  const stOnly = m => Array.isArray(m.swipes) || m.gen_started || m.gen_finished || (m.extra && (m.extra.api || m.extra.model)) ||
    (typeof m.send_date === 'string' && m.send_date.trim() && isNaN(Number(m.send_date)));
  if ((msgs || []).some(stOnly)) return '酒馆';
  if (!(msgs && msgs.length) && cardSource) return '酒馆';
  return 'c.ai';
}

// --- Import: memories she already has --------------------------------------------------------
// No platform exports "memory", but 酒馆 users keep it in three plain-file forms, and all three are
// taken here:
//   1. Markdown / text notes (酒馆's Data Bank files, Ombre Brain, Obsidian; Modu's own memory/*.md
//      with front matter): one memory per list item or paragraph, or the file's front matter as is;
//   2. a lorebook (世界书) JSON {"entries": {uid: {content, comment, key}}}, which memory extensions
//      such as MemoryBooks write: one memory per entry;
//   3. the Summarize extension's rolling summary, if the chat file carries one: one summary.
// Imported memories keep their wording (hers or her old app's), marked source and voice "imported".
// A memory keeps its own date where the file gives one: a list item, paragraph or 世界书 entry that
// starts with a date (2026-03-14 · 2026/3/14 · 2026.3.14 · 2026年3月14日 · 3月14日, the last read as
// the latest such day not after today), or a Markdown heading that is a date, for the items under it.
// The date is taken off the front of the text. A date after today is no date. Undated → the import day.
const LEAD_DATE = /^\s*(?:(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?|(\d{1,2})\s*月\s*(\d{1,2})\s*[日号])(?:\s*[:：,，、—–\-]+\s*|\s+|$)/;
function leadDate(s){
  const m = String(s || '').match(LEAD_DATE); if (!m) return null;
  const pad = n => String(n).padStart(2, '0'), t = today();
  let y = Number(m[1]), mo = Number(m[2] || m[4]), d = Number(m[3] || m[5]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  if (!m[1]){ y = Number(t.slice(0, 4)); if (`${y}-${pad(mo)}-${pad(d)}` > t) y--; }
  const iso = `${y}-${pad(mo)}-${pad(d)}`, dt = new Date(y, mo - 1, d);
  if (dt.getMonth() !== mo - 1 || iso > t) return null;
  return { date: iso, rest: String(s).slice(m[0].length).trim() };
}
function memoryFromText(name, text){
  const day = today();
  if (/^---\r?\n/.test(text)){ const m = parseMemoryFile(name, text); return m.text ? [Object.assign(m, { date: m.date || day, source: m.source || 'imported: ' + name })] : []; }
  const lines = text.split(/\r?\n/), items = [];
  const item = (s, under) => { const ld = leadDate(s); const it = { kind:'fact', text: ld && ld.rest ? ld.rest : s, date: (ld && ld.rest && ld.date) || under || day, source: 'imported: ' + name, confidence:'high', voice:'imported' }; if ((ld && ld.rest) || under) it.dated = true; return it; };
  let under = '', bullets = 0;
  for (const l of lines){
    const h = l.match(/^\s*#+\s+(.*)$/); if (h){ const ld = leadDate(h[1]); under = ld ? ld.date : ''; continue; }
    const b = l.match(/^\s*(?:[-*•]|\d+[.、)])\s+(.+)$/); if (b){ items.push(item(b[1].trim(), under)); bullets++; }
  }
  if (bullets) return items;
  // no list: one memory per paragraph (a heading that is a date dates the paragraphs after it)
  under = '';
  for (const para of text.split(/\r?\n\s*\r?\n/)){
    const hs = para.match(/^\s*#+\s+(.*)$/gm); if (hs) for (const h of hs){ const ld = leadDate(h.replace(/^\s*#+\s+/, '')); under = ld ? ld.date : ''; }
    const s = para.replace(/^#+\s.*$/gm, '').trim(); if (s) items.push(item(s, under));
  }
  return items;
}
function memoryFromLorebook(name, j){
  const day = today();
  return Object.values(j.entries || {}).filter(e => e && typeof e.content === 'string' && e.content.trim() && !e.disable)
    .map(e => {
      const fromComment = leadDate(e.comment), fromText = leadDate(e.content.trim());
      const date = (fromText && fromText.rest && fromText.date) || (fromComment && fromComment.date) || '';
      const it = { kind:'fact', text: fromText && fromText.rest ? fromText.rest : e.content.trim(), date: date || day, source: `imported: ${name} (世界书${e.comment ? '：' + e.comment : ''})`, confidence:'high', voice:'imported' };
      if (date) it.dated = true; return it;
    });
}
// A 世界书 she drops in is either memories (what a memory extension such as MemoryBooks or the
// Summarize extension wrote, or her own notes about the two of them) or his world (places, people, rules
// of his story). World lore stays lore: it goes into the prompt as background (context block 'lore'),
// never as "she told you". In this order:
//   1. a memory book (its name, or most of its entries, speak of memory / summary / 记忆 / 回忆 / 总结 /
//      摘要 / 日记) → memories;
//   2. the card's own bundled 世界书, exported on its own (same name as the card's book or the card, or
//      most of its entries are in the card's book) → lore;
//   3. most entries speak of her (她 / 你 / 用户 / {{user}} / the user / she) → memories;
//   4. a card came with it → lore; 5. otherwise (her notes from an old app) → memories.
const MEMORY_BOOK = /memor|summar|recap|journal|diary|chat ?log|记忆|回忆|总结|摘要|日记|前情|剧情回顾/i;
const ABOUT_HER = /\{\{user\}\}|<user>|用户|她|\bshe\b|\bher\b|the user/i;
function bookKind(name, j, card){
  const es = Object.values((j && j.entries) || {}).filter(e => e && typeof e.content === 'string' && e.content.trim());
  const most = f => es.length && es.filter(f).length * 2 >= es.length;
  if (MEMORY_BOOK.test(String(name || '')) || MEMORY_BOOK.test(String(j && j.name || '')) ||
      most(e => MEMORY_BOOK.test(String(e.comment || '')) || MEMORY_BOOK.test([].concat(e.key || e.keys || []).join(' ')))) return 'memory';
  if (card){
    const own = card.character_book, ownTexts = new Set(loreEntries(own).map(e => e.content));
    const bn = String(j && j.name || String(name || '').replace(/\.json$/i, '')).trim();
    if ((bn && (bn === String(own && own.name || '').trim() || bn === String(card.name || '').trim())) || (ownTexts.size && most(e => ownTexts.has(e.content.trim())))) return 'lore';
  }
  if (most(e => ABOUT_HER.test(e.content))) return 'memory';
  return card ? 'lore' : 'memory';
}
function memoryFromChat(meta, msgs){
  const found = [];
  const cm = meta && meta.chat_metadata;
  if (cm) for (const [k, v] of Object.entries(cm)) if (/summary|memory/i.test(k) && typeof v === 'string' && v.trim()) found.push(v.trim());
  const last = [...msgs].reverse().find(m => m.extra && typeof m.extra.memory === 'string' && m.extra.memory.trim());
  if (last) found.push(last.extra.memory.trim());
  if (!found.length) return [];
  const dates = msgs.map(msgDate).filter(Boolean), iso = isoDay;
  const it = { kind:'summary', text: found[found.length - 1], date: dates.length ? iso(new Date(lowest(dates))) : today(),
            to: dates.length ? iso(new Date(highest(dates))) : '', source:'imported: 酒馆 summary', confidence:'high', voice:'imported' };
  if (dates.length) it.dated = true;
  return [it];
}

// --- Import: the official c.ai app's data export ----------------------------------------
// A password zip (unzipped by her first) holding <user>/data/character.json (the characters she made:
// [{created, updated, title, name, description, greeting, definition}]), data/user.json (her account:
// never read, kept or shown), data/message.json ([{chat_id, candidate_id, raw_content, create_time,
// tti_image_rel_path}], unsorted, many chats, NO author and NO link from a chat to a character) and
// images/avatars_uploaded_<date>_<id>.webp. So: the chats are grouped by chat_id and sorted by time, she
// picks the chat and who he is, and the speakers are guessed (alternation, greeting first, nudged by
// *actions* and 「」), which the receipt says, with a swap.
// what chooseCaiChat works from, by staged.caiApp.key (so a remote UI's JSON copy of Staged still works):
// { chats: {id: rows[]}, chars: [], pics: [File] }; the last few imports only
const caiRaw = new Map();
function keepCai(raw){ const key = 'cai-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); caiRaw.set(key, raw); while (caiRaw.size > 4) caiRaw.delete(caiRaw.keys().next().value); return key; }
// the c.ai app's message.json, also when a few rows lack a field: most rows have chat_id and raw_content → those rows
// (with their place in the file, _i), else null
function caiMessages(j){
  if (!Array.isArray(j) || !j.length) return null;
  const ok = [];
  j.forEach((r, i) => { if (r && typeof r === 'object' && 'chat_id' in r && 'raw_content' in r) ok.push(Object.assign({ _i: i }, r)); });
  return ok.length * 5 >= j.length * 4 ? ok : null;
}
// Math.min / Math.max over a long list without spreading it (a spread of 125k+ items throws)
const lowest = a => a.length ? a.reduce((x, y) => y < x ? y : x) : null, highest = a => a.length ? a.reduce((x, y) => y > x ? y : x) : null;
const isCaiCharacters = j => Array.isArray(j) && j.length > 0 && j.every(r => r && typeof r === 'object' && typeof r.name === 'string' && ('greeting' in r || 'definition' in r || 'title' in r));
const isAccount = (name, j) => /(^|[\\/])user\.json$/i.test(name) || !!(j && !Array.isArray(j) && typeof j === 'object' && ('email' in j || 'date_joined' in j) && !j.data && !j.entries);
const PICTURE = /\.(webp|jpe?g|gif|avif)$/i;
// a zip: Modu cannot open one; an encrypted one (general purpose flag bit 0) needs her to unzip it first
async function zipLocked(f){ try { const b = new Uint8Array(await f.slice(0, 8).arrayBuffer()); return b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4 && !!(b[6] & 1); } catch { return false; } }
const oneLine = t => String(t || '').replace(/\s+/g, ' ').trim();
// how much a message looks like his: an *action* or 「dialogue」 / “quotes” is the character's habit in c.ai
// (0 none, 1 one of the two, 2 both: an action and quoted speech, which users seldom write)
function caiCue(t){ const s = String(t || ''); return (/\*[^*\n]{1,400}\*/.test(s) ? 1 : 0) + (/「[^」]*」|『[^』]*』|“[^”]*”/.test(s) ? 1 : 0); }
// Speakers by alternation, his first, refined by the cue (a small Viterbi: breaking the turn order costs
// more than one message that does not look its part, so cues mostly pick the phase and fix a regenerate).
// Returns is_user per message. `hisFirst` true forces message 0 to be his (it is his card's greeting).
function caiSpeakers(rows, hisFirst){
  const n = rows.length; if (!n) return [];
  const SAME = 2.5, cost = (cue, user) => user ? cue * 1.2 : (cue ? 0 : 0.4);
  const c0 = caiCue(rows[0].raw_content);
  const best = [[cost(c0, false), hisFirst ? Infinity : 0.3 + cost(c0, true)]], from = [[0, 0]];
  for (let i = 1; i < n; i++){
    const cue = caiCue(rows[i].raw_content), b = [], f = [];
    for (const u of [0, 1]){
      const stay = best[i-1][u] + SAME, sw = best[i-1][1-u];
      f[u] = stay < sw ? u : 1 - u; b[u] = Math.min(stay, sw) + cost(cue, !!u);
    }
    best.push(b); from.push(f);
  }
  const out = new Array(n); let u = best[n-1][1] < best[n-1][0] ? 1 : 0;
  for (let i = n - 1; i >= 0; i--){ out[i] = !!u; u = from[i][u]; }
  return out;
}
function caiCard(c){
  const card = normaliseCard({ name: c.name, description: c.description || '', first_mes: c.greeting || '', system_prompt: c.definition || '', creator_notes: c.title || '' });
  card.spec_seen = 'c.ai app export (character.json)';
  return card;
}
// The overview she chooses from: JSON only (no files), on staged.caiApp.
function caiOverview(raw){
  const chats = Object.entries(raw.chats).map(([id, rows]) => {
    const ts = rows.map(r => timeOf(r.create_time)).filter(Boolean);
    const first = rows[0] ? oneLine(rows[0].raw_content) : '';
    const ch = raw.chars.findIndex(c => c.greeting && oneLine(c.greeting) === first);
    return { id, n: rows.length, first: ts.length ? lowest(ts) : null, last: ts.length ? highest(ts) : null,
             firstLine: first.slice(0, 60), character: ch >= 0 ? ch : null };
  }).sort((a, b) => (b.last || 0) - (a.last || 0));
  return { chats, characters: raw.chars.map(c => ({ name: c.name, title: c.title || '' })), pictures: raw.pics.map(p => p.name) };
}
// Apply her choice to a staged c.ai app import: a new Staged with his card, picture and their chat.
// choice = { chat?: id, character?: index | null, name?: string, picture?: index, swap?: boolean }; what is
// left out keeps the staged choice (at first: the only chat, and the character whose greeting opens it).
async function chooseCaiChat(st, choice = {}){
  const raw = st && st.caiApp && caiRaw.get(st.caiApp.key); if (!raw) return st;
  const c = Object.assign({}, st.caiApp.choice, choice);
  const view = caiOverview(raw);
  if (c.chat == null && view.chats.length === 1) c.chat = view.chats[0].id;
  const chat = view.chats.find(x => String(x.id) === String(c.chat)) || null;
  // who he is: what she picked or typed wins; otherwise the character whose greeting opens the chat
  // (c.linked: the character was set that way, so another chat takes its own, or none)
  const said = (choice.name !== undefined && String(choice.name).trim()) || choice.character != null;
  if (choice.name !== undefined && String(choice.name).trim()){ c.character = null; c.linked = false; }
  else if (choice.character != null){ c.name = ''; c.linked = false; }
  else if (choice.name !== undefined && !String(choice.name).trim() && c.character == null) c.linked = false;
  if (chat && !said && (choice.chat != null || (c.character == null && !String(c.name || '').trim()))){
    if (chat.character != null && (c.linked || (c.character == null && !String(c.name || '').trim()))){ c.character = chat.character; c.name = ''; c.linked = true; }
    else if (chat.character == null && c.linked){ c.character = null; c.linked = false; }
  }
  const ch = c.character != null ? raw.chars[c.character] || null : null;
  const name = ch ? ch.name : String(c.name || '').trim();
  if (c.picture == null && raw.pics.length) c.picture = 0;
  const out = Object.assign({}, st, { caiApp: Object.assign({}, view, { key: st.caiApp.key, user: st.caiApp.user, choice: c, needs: [] }) });
  out.card = ch ? caiCard(ch) : name ? Object.assign(normaliseCard({ name }), { spec_seen: 'c.ai app export (a name she typed)' }) : null;
  out.cardSource = ch ? { chunk:'c.ai app', json: ch } : null;
  out.image = raw.pics[c.picture] || null;
  out.name = name; out.source = 'c.ai';
  const rows = chat ? raw.chats[chat.id] : [];
  const users = caiSpeakers(rows, !!(ch && ch.greeting && rows[0] && oneLine(ch.greeting) === oneLine(rows[0].raw_content)));
  out.msgs = rows.map((r, i) => {
    const isUser = c.swap ? !users[i] : users[i], t = timeOf(r.create_time);
    return { name: isUser ? 'You' : (name || 'TA'), is_user: isUser, is_name: true, send_date: t || '', mes: String(r.raw_content || ''), extra: { modu_speaker: 'guessed' } };
  });
  out.meta = { user_name: 'You', character_name: name, create_date: (chat && chat.first) || '' };
  if (!chat) out.caiApp.needs.push('chat');
  if (!name) out.caiApp.needs.push('name');
  finishCard(out);
  const future = markUntimely(out.msgs, out.importedAt);
  const times = out.msgs.map(msgDate).filter(Boolean).map(d => d.getTime());
  out.report = Object.assign({}, st.report, {
    card: !!out.card, picture: !!out.image,
    chat: chat ? { file: 'message.json', msgs: out.msgs.length, skipped: { broken:0, notMessage:0 }, undated: out.msgs.filter(m => !msgDate(m)).length - future, future,
                   first: times.length ? lowest(times) : null, last: times.length ? highest(times) : null } : null,
    cardLore: out.card ? loreEntries(out.card.character_book).length : 0,
    caiApp: { chats: view.chats.length, guessed: out.msgs.length > 0, swapped: !!c.swap, user: !!st.caiApp.user },
  });
  return out;
}
// the UI's default pronoun, as stageImport does it. Nothing in Modu edits a card (card.json stays byte-identical): a 世界书
// that came with his card is not merged into the card. It is kept beside the card as the file it came as (a card folder's
// lore: every such book is staged into out.folder), and read from there (core.folderData.lore). A book with no card beside
// it is her memories. Older folders may hold a card.json with the book merged into card.extensions.modu.lore: it is kept as
// it is (taking it out would write the card again); a book of the same name is read once (cardLore).
function finishCard(out){
  // nothing in Modu edits a card: his pronoun is never written into the card. A UI that asks
  // (writePronouns) gets a note to keep beside the card: what the card says or clearly uses (from: 'card'), else its
  // default with the question asked once in 搬家 (from: 'default', ask: true; answerPronoun gives her answer).
  out.pronoun = null;
  // the card folder says it already: her own pronouns.json (kept as she wrote it, no question) or her params'
  // character.pronouns (read from params as ever, so no note is written: note false)
  const fp = out.folder && out.folder.pronoun, pp = out.params && out.params.character && String(out.params.character.pronouns || '').trim();
  if (out.card && fp) out.pronoun = { pronouns: fp, from: 'folder', ask: false };
  else if (out.card && /^(he\/him|she\/her|they\/them)$/.test(pp || '')) out.pronoun = { pronouns: pp, from: 'params', ask: false, note: false };
  else if (out.card && core.defaults.writePronouns && !(out.card.extensions && out.card.extensions.modu && out.card.extensions.modu.pronouns)){
    const g = core.guessPronoun(out.card);
    out.pronoun = g ? { pronouns: g, from: 'card', ask: false } : core.defaults.pronouns ? { pronouns: core.defaults.pronouns, from: 'default', ask: true } : null;
  }
}
// her answer to the pronoun question in 搬家: 'he/him' | 'she/her' | 'they/them' → the staged import, changed
function answerPronoun(st, p){
  if (!st || !/^(he\/him|she\/her|they\/them)$/.test(String(p))) return st;
  return Object.assign({}, st, { pronoun: { pronouns: String(p), from: 'her', ask: false } });
}

// A staged import: what the dropped files said, before anything is saved.
// Returns { card, cardSource, image, meta, msgs, memory, name, source, report, importedAt }.
// `report` is what 搬家 shows back to her: what came in, what was skipped and why.
// Files above this size are refused with a plain message instead of hanging the tab.
const MAX_IMPORT_BYTES = 50 * 1024 * 1024;
// the c.ai app's message.json holds every chat she ever had in one file, read once and grouped: a larger cap
// (150 MB on a computer; on a phone, or a device with 4 GB or less, it stays 50 MB: parsing it whole takes several times its size)
const MAX_CAI_BYTES = 150 * 1024 * 1024;
function caiCap(){
  const n = globalThis.navigator;
  return n && (/Android|iPhone|iPad|iPod|Mobile/i.test(String(n.userAgent || '')) || (n.deviceMemory && n.deviceMemory <= 4)) ? MAX_IMPORT_BYTES : MAX_CAI_BYTES;
}
// what each refusal says (the page words it from words.txt by code, import.why.<code>; this is the same in plain Chinese)
const WHY = { big: '太大了，无法导入', empty: '是空的', zip: '是压缩包，请先解压', 'zip-locked': '是加密的压缩包，请先解压', backup: '是小手机的备份，请在 设置 → 导入备份 里打开',
  photo: '是照片，里面没有角色卡', 'no-card': '这张图片里没有角色数据', 'not-png': '不是 png 文件', 'broken-card': '里的角色数据坏了', 'broken-json': '坏了，读不出来',
  'no-chat': '里没有能读的聊天记录', unknown: '不是能导入的文件', docx: '是 Word 文件，但这里读不出里面的文字，请在 Word 或 WPS 里把文字另存为 .txt，再选那个 .txt', 'docx-big': '里的文字太多了，不像一份人设，请只把人设那部分另存为 .txt 再选', mixed: '是酒馆的角色卡：c.ai 的导出和酒馆的角色卡要分开搬，一次搬一种' };
// a zip: a password one, a Modu backup (导出备份's own: a manifest.json beside card.json / chat.jsonl, for 导入备份), or any other
async function zipKind(f){
  if (await zipLocked(f)) return 'zip-locked';
  try {
    const tail = new Uint8Array(await f.slice(Math.max(0, f.size - 65558)).arrayBuffer()), dv = new DataView(tail.buffer);
    let e = -1; for (let i = tail.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50){ e = i; break; }
    if (e >= 0){
      const size = dv.getUint32(e + 12, true), off = dv.getUint32(e + 16, true), names = [];
      const cd = new Uint8Array(await f.slice(off, off + size).arrayBuffer()), cv = new DataView(cd.buffer), dec = new TextDecoder();
      for (let p = 0; p + 46 <= cd.length && cv.getUint32(p, true) === 0x02014b50; ){
        const n = cv.getUint16(p + 28, true), x = cv.getUint16(p + 30, true), c = cv.getUint16(p + 32, true);
        names.push(dec.decode(cd.subarray(p + 46, p + 46 + n)).replace(/\\/g, '/')); p += 46 + n + x + c;
      }
      if (names.some(n => /(^|\/)manifest\.json$/i.test(n)) && names.some(n => /(^|\/)(card\.json|chat\.jsonl)$/i.test(n))) return 'backup';
    }
  } catch {}
  return 'zip';
}
// a text that is a chat however it is named: two or more lines, most of them JSON objects, some of them messages
function jsonLines(text){
  const ls = text.split(/\r\n|\r|\n/).filter(l => l.trim()); if (ls.length < 2) return false;
  let obj = 0, mes = 0;
  for (const l of ls.slice(0, 200)){ try { const r = JSON.parse(l); if (r && typeof r === 'object'){ obj++; if (typeof r.mes === 'string') mes++; } } catch {} }
  return mes > 0 && obj * 2 >= Math.min(ls.length, 200);
}
// two names that are clearly not one companion: neither holds the other once case, spaces and marks are gone
const bareName = n => String(n || '').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
function otherName(a, b){ const x = bareName(a), y = bareName(b); return !!(x && y && !x.includes(y) && !y.includes(x)); }
const chatShaped = j => !!(j && typeof j === 'object' && !Array.isArray(j) && (typeof j.mes === 'string' || j.chat_metadata || (j.user_name !== undefined && j.character_name !== undefined)));
// --- Another module's file kind (the importer hook, `stageImport.addKind`) ----------------
// A module that owns a kind of file (the 美化包 file, later the 广场's items) adds it here, so the file comes in through
// 搬家 like any card: recognised, staged with what the confirmation screen says came in, applied only on her yes. Formats
// enter only here. The built-in kinds are untouched: with no kind added, stageImport reads exactly as before. An added
// kind is asked first (before card, chat, memory), in the order added, for every file that is not empty, a zip, too big
// or her c.ai account file; the first whose match says yes takes the file, and no built-in kind reads it.
//   addKind({ kind, match(peek), stage(file, peek), apply(data, { file, title }), button? }) → remove()
//     kind    a name, [a-z][a-z0-9.-]*, not a built-in one; one module per name (a second add of a name throws)
//     match   (peek) → boolean | Promise<boolean>; peek = { name, ext, size, sniff, text(), json(), bytes(), pngTexts() }
//             (each read is done once and shared; json() is null when the text is not a JSON object; pngTexts() is
//             { key: latin1 text } of a png's text chunks, {} for any other file). A throw is a no.
//     stage   (file, peek) → Promise<{ title?, lines?: string[], data? }>: reads, saves nothing. `lines` are what 搬家
//             says came in (her words, one line each). A throw refuses the file: report.failed gets { file, why: err.code
//             || 'kind', kind, said: err.message } and 搬家 shows `said`, so the message says what happened and what to do
//     apply   (data, { file, title }) → Promise<{ lines?: string[] } | void>: on her yes (stageImport.apply)
//     button  optional words for 搬家's button when only such files came (else 导入)
const MATCH_WAIT = 1500;
const KINDS = new Map(), KIND_NAME =/^[a-z][a-z0-9.-]{0,39}$/;
const BUILT_IN_KINDS = new Set(['card', 'chat', 'memory', 'lore', 'folder', 'cai', 'picture', 'backup', 'zip']);
function addKind(k){
  const name = String((k && k.kind) || '');
  if (!KIND_NAME.test(name) || BUILT_IN_KINDS.has(name)) throw failure('bad-kind', '', `导入的种类名「${name}」不能用`);
  if (KINDS.has(name)) throw failure('kind-taken', '', `导入的种类「${name}」已经有了`);
  for (const f of ['match', 'stage', 'apply']) if (typeof k[f] !== 'function') throw failure('bad-kind', '', `导入的种类「${name}」缺少 ${f}`);
  const own = Object.freeze({ kind: name, match: k.match, stage: k.stage, apply: k.apply, button: typeof k.button === 'string' ? k.button : '' });
  KINDS.set(name, own);
  return () => { if (KINDS.get(name) === own) KINDS.delete(name); };
}
const kinds = () => [...KINDS.keys()];
// what an added kind may look at, read lazily and once. The reads count how many are in flight (busy), so the match clock
// below runs only while the kind decides, never while the importer reads a big file for it (a 美化包 png on a slow phone)
function peekOf(f, name, ext, sniffed){
  let text, json, bytes, png;
  const meter = { busy: 0 }, timed = pr => { meter.busy++; const done = () => { meter.busy--; }; pr.then(done, done); return pr; };
  const p = { name, ext, size: f.size, sniff: sniffed,
    bytes: () => bytes = bytes || timed(f.arrayBuffer()),
    text: () => text = text || (sniffed === 'text' ? timed(readTextFile(f)) : Promise.resolve(null)),
    json: () => json = json || p.text().then(t => { try { const j = JSON.parse(t); return j && typeof j === 'object' ? j : null; } catch { return null; } }),
    pngTexts: () => png = png || (sniffed !== 'png' ? Promise.resolve({}) : timed(p.bytes().then(pngTextChunks)).then(cs => { const o = {}; for (const c of cs) o[c.key] = new TextDecoder('latin1').decode(c.bytes); return o; }, () => ({}))) };
  return { peek: Object.freeze(p), meter };
}
// a clock that runs only while no peek read is in flight: → a Promise of false after `ms` of the kind's own time
function decideClock(meter, ms, kind, hold){
  let used = 0, last = Date.now();
  return new Promise(r => { const tick = () => { const t = Date.now(); if (!meter.busy) used += t - last; last = t; if (used >= ms){ console.warn('import kind ' + kind + ': match took too long, read as no'); r(false); } else hold.timer = setTimeout(tick, 50); }; hold.timer = setTimeout(tick, 50); });
}
// → { kind, item } when an added kind takes the file; { kind, failed } when it took it and refused it; { late: [kinds] } when
// none took it and one did not answer in time (said in 搬家, never silent); null otherwise
async function addedKind(f, name, ext, sniffed){
  if (!KINDS.size) return null;
  const { peek, meter } = peekOf(f, name, ext, sniffed), late = [];
  for (const k of [...KINDS.values()]){
    // match must be narrow and fast: MATCH_WAIT of its own time (reading the file it asked for does not count), else a no
    let yes = false; const hold = { timer: null };
    try {
      const said = Promise.resolve(k.match(peek)).then(v => v ? 'yes' : 'no');
      const r = await Promise.race([said, decideClock(meter, MATCH_WAIT, k.kind, hold).then(() => 'late')]);
      yes = r === 'yes'; if (r === 'late') late.push(k.kind);
    } catch {}
    clearTimeout(hold.timer);
    if (!yes) continue;
    try {
      const r = (await k.stage(f, peek)) || {};
      const lines = Array.isArray(r.lines) ? r.lines.map(String) : [];
      return { kind: k.kind, item: { kind: k.kind, file: name, title: String(r.title || ''), lines, button: k.button, data: r.data } };
    } catch(e){ return { kind: k.kind, failed: { file: name, why: (e && typeof e.code === 'string' && e.code) || 'kind', kind: k.kind, said: String((e && e.message) || '') } }; }
  }
  return late.length ? { late } : null;
}
// Her yes for the staged files of added kinds: each kind's apply, one after another. Never throws: each comes back as
// { kind, file, ok, lines } or { kind, file, ok: false, code, said } (a kind no longer there: code 'no-kind').
async function applyItems(st){
  const out = [];
  for (const it of (st && st.items) || []){
    const k = KINDS.get(it.kind);
    if (!k){ out.push({ kind: it.kind, file: it.file, ok: false, code: 'no-kind', said: `「${it.file}」现在没有能接收它的地方，请刷新页面后再试一次` }); continue; }
    try { const r = (await k.apply(it.data, { file: it.file, title: it.title })) || {}; out.push({ kind: it.kind, file: it.file, ok: true, lines: Array.isArray(r.lines) ? r.lines.map(String) : [] }); }
    catch(e){ out.push({ kind: it.kind, file: it.file, ok: false, code: (e && e.code) || 'apply', said: String((e && e.message) || '') }); }
  }
  return out;
}

// --- Import: his 人设 as she wrote it (a .txt, a Word .docx, a plain .json) -------------------------------------
// Many bring him as a text: 人设 notes in a .txt or a Word file, or a JSON that is not a card (the old Pygmalion /
// TavernAI fields char_name, char_persona, …, or { name, persona }). With no card and no chat in the pick, such a file
// becomes his card (made here, like 新建一个: nothing added to what she wrote; the card says it came from her file); beside
// a card it stays what it always was (a .txt / .docx her memories, a .json not used). A .txt is his 人设 only when it
// reads like one (labelled lines such as 姓名：/性格：, or 人设 / 设定 / persona in its name); else her memories, as before.
// She can switch either way in 搬家 (opts.pick.as = { [file]: 'persona' | 'memory' }).
const PERSONA_LABEL = /^\s*[【\[]?\s*(姓名|名字|名称|角色名|角色|年龄|性别|性格|外貌|长相|身份|职业|背景|设定|人设|爱好|喜好|口癖|说话方式|语气|身高|生日|关系|简介|name|age|gender|personality|appearance|background|occupation)\s*[】\]]?\s*[：:]/gim;
const PERSONA_NAME = /人设|设定|角色|persona|character|\bchar\b|\boc\b/i;
// the most of her text that may become his 设定: a longer file is not a 人设 (a .txt stays memories, a .docx is refused)
const PERSONA_MAX = 60000;
function personaShaped(name, text){
  if (/^---\r?\n/.test(text) || String(text).length > PERSONA_MAX) return false;   // Modu's own memory file; too long
  const labels = new Set((String(text).slice(0, 20000).match(PERSONA_LABEL) || []).map(s => s.replace(/[\s【】\[\]：:]/g, '').toLowerCase()));
  // two labelled lines, or a name line; a file name that says 人设 needs one labelled line too (a name alone is not enough)
  return labels.size >= 2 || labels.has('姓名') || labels.has('名字') || labels.has('角色名') || (labels.size >= 1 && PERSONA_NAME.test(String(name).replace(/\.[a-z0-9]+$/i, '')));
}
// a JSON that is a 人设 and not a card: the old Pygmalion / TavernAI fields, or a name with a persona text (a bare
// "prompt" is not one: many settings files have a name and a prompt)
const PERSONA_KEYS = ['char_persona', 'persona', 'description', '人设', '设定', 'personality'];
function personaJson(j){
  if (!j || typeof j !== 'object' || Array.isArray(j)) return false;
  if (typeof j.char_persona === 'string' && j.char_persona.trim()) return true;
  const named = ['char_name', 'name', '名字', '姓名'].some(k => typeof j[k] === 'string' && j[k].trim());
  return named && PERSONA_KEYS.some(k => typeof j[k] === 'string' && j[k].trim().length >= 8);
}
const labelled = (text, re) => { const m = String(text).match(re); return m ? m[1].trim() : ''; };
function personaCard(p){
  let name, description, first_mes = '', scenario = '', mes_example = '', personality = '';
  if (p.json){
    const j = p.json, s = (...ks) => { for (const k of ks) if (typeof j[k] === 'string' && j[k].trim()) return j[k].trim(); return ''; };
    name = s('char_name', 'name', '名字', '姓名'); description = s('char_persona', 'persona', 'description', '人设', '设定');
    personality = description === s('personality') ? '' : s('personality', '性格'); first_mes = s('char_greeting', 'greeting', 'first_mes', '开场白');
    scenario = s('world_scenario', 'scenario', '场景'); mes_example = s('example_dialogue', 'mes_example', '对话示例');
  } else {
    const t = String(p.text).replace(/\r\n?/g, '\n').trim();
    name = labelled(t, /^\s*[【\[]?\s*(?:姓名|名字|名称|角色名|name)\s*[】\]]?\s*[：:]\s*([^\n，,。；;（(]{1,30})/im);
    // a short first line can be his name, never a date or a number
    if (!name){ const first = (t.split('\n').find(l => l.trim()) || '').trim(); if (first.length <= 16 && !/[：:。，,.!?！？]/.test(first) && !/\d/.test(first) && !leadDate(first)) name = first.replace(/^#+\s*/, ''); }
    if (!name){ const stem = baseName(p.file).replace(/\.[a-z0-9]+(\.txt)?$/i, '').replace(/\s*\(\d+\)$/, '').replace(/人设|设定|角色卡?|persona|character|[的_\-\s]+/gi, ''); if (stem.length <= 16 && !/\d/.test(stem)) name = stem; }
    description = t;
    first_mes = labelled(t, /^\s*[【\[]?\s*(?:开场白|开场|第一句话?|greeting|first message)\s*[】\]]?\s*[：:]\s*(.+)$/im);
  }
  const card = normaliseCard({ name: String(name || '').slice(0, 60), description, personality, scenario, first_mes, mes_example });
  card.spec_seen = `persona file (${p.from})`;
  return card;
}
// a Word file: the paragraphs of word/document.xml, one line each. → { text } | { why: 'docx' } (a Word file this browser
// cannot read: encrypted, or no DecompressionStream 'deflate-raw') | { why: 'docx-big' } (its text unpacks past DOCX_XML_MAX,
// or comes to more than PERSONA_MAX: the unpacking stops there, a small file cannot swell into hundreds of MB) | null (not a
// Word file: any other zip, refused as a zip)
const DOCX_XML_MAX = 8 * 1024 * 1024;
async function inflateRawCapped(raw, max){
  const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [];
  let n = 0;
  for (;;){
    const { done, value } = await reader.read(); if (done) break;
    n += value.byteLength; if (n > max){ try { await reader.cancel(); } catch {} return null; }
    parts.push(value);
  }
  const out = new Uint8Array(n); let o = 0; for (const v of parts){ out.set(v, o); o += v.byteLength; } return out;
}
async function docxText(f){
  let u8, dv;
  try { u8 = new Uint8Array(await f.arrayBuffer()); dv = new DataView(u8.buffer); } catch { return null; }
  let e = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) if (dv.getUint32(i, true) === 0x06054b50){ e = i; break; }
  if (e < 0) return null;
  const size = dv.getUint32(e + 12, true), off = dv.getUint32(e + 16, true), dec = new TextDecoder();
  for (let p = off; p + 46 <= Math.min(u8.length, off + size) && dv.getUint32(p, true) === 0x02014b50; ){
    const flag = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true), comp = dv.getUint32(p + 20, true), full = dv.getUint32(p + 24, true);
    const n = dv.getUint16(p + 28, true), x = dv.getUint16(p + 30, true), c = dv.getUint16(p + 32, true), at = dv.getUint32(p + 42, true);
    if (dec.decode(u8.subarray(p + 46, p + 46 + n)) === 'word/document.xml'){
      if (flag & 1) return { why: 'docx' };
      if (full > DOCX_XML_MAX) return { why: 'docx-big' };
      let bytes;
      try {
        const start = at + 30 + dv.getUint16(at + 26, true) + dv.getUint16(at + 28, true), raw = u8.subarray(start, start + comp);
        if (method === 0) bytes = raw.byteLength > DOCX_XML_MAX ? null : raw;
        else if (method === 8 && typeof DecompressionStream === 'function') bytes = await inflateRawCapped(raw, DOCX_XML_MAX);
        else return { why: 'docx' };
      } catch { return { why: 'docx' }; }
      if (!bytes) return { why: 'docx-big' };
      const ent = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
      const text = dec.decode(bytes).replace(/<w:tab\/>/g, '\t').replace(/<w:br[^>]*\/>|<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')
        .replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi, (m, k) => { try { return k[0] === '#' ? String.fromCodePoint(k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : Number(k.slice(1))) : ent[k.toLowerCase()]; } catch { return ''; } })
        .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      return text.length > PERSONA_MAX ? { why: 'docx-big' } : { text };
    }
    p += 46 + n + x + c;
  }
  return null;
}

// the card's parts his prompt is built from (context.js), in the order 搬家 names them
const USED_PARTS = ['description', 'personality', 'scenario', 'mes_example', 'system_prompt', 'post_history_instructions', 'first_mes'];
// opts.pick = { card?: file, chat?: file, opening?: n }: her choice among two cards or chats in the pick (the picker stays,
// she can switch back); without it the png card and the longest chat are taken
async function stageImport(files, opts = {}){
  const want = (opts && opts.pick) || {};
  const out = { card:null, cardSource:null, image:null, meta:{}, msgs:[], memory:[], lore:[], name:'', source:'' };
  const books = [];   // 世界书 files, sorted into memories or lore once we know whether a card came too
  const folder = [];  // the other files of a card folder
  // every file is read on its own; one that cannot be used is named with why (report.failed) and the others go on.
  // Two cards or two chats are both kept for her to choose (report.pick).
  const cards = [], chats = [], failed = [];
  const cai = { chats: null, chars: [], pics: [], user: false };
  let plainPng = null;   // a picture with no card in it (refused when nothing else came)
  const unknown = [];    // a .json that is none of the kinds above and not a card: named in 搬家, never read as a chat
  const kindLate = [];   // files an added kind did not decide about in time ([{ file, kinds }]): read as usual, and said
  const items = [];      // files an added kind took (addKind): staged by that kind, applied on her yes
  const texts = [];      // his 人设 as she wrote it (.txt, .docx, a plain .json): his card when no card or chat came
  const asText = [];     // a .txt / .docx she can say is the other thing ([{ file, as: 'persona' | 'memory' }])
  const asOf = n => { const a = want.as && typeof want.as === 'object' ? want.as[n] : ''; return a === 'persona' || a === 'memory' ? a : ''; };
  for (const f of files){
    const name = baseName(f.name), ext = extOf(f.name), kept = name.replace(/\.(jsonl?)\.txt$/i, '.$1');
    try {
      const cap = /^message(\s*\(\d+\))?\.json$/i.test(name) ? caiCap() : MAX_IMPORT_BYTES;
      if (f.size > cap) { failed.push({ file: name, why: 'big', max: Math.round(cap / 1048576) }); continue; }
      // her c.ai account file is never read, kept or shown
      if (isAccount(f.name)) { cai.user = true; continue; }
      const kind = await sniff(f);
      if (kind === 'empty') { failed.push({ file: name, why: 'empty' }); continue; }
      if (kind === 'zip'){
        // a Word file is a zip: its text is his 人设 (or, beside a card, her memories), decided once the pick is read
        // (a zip holding word/document.xml is read as a Word file whatever its name; added kinds are never asked about zips)
        const dt = await docxText(f);
        if (dt && dt.why){ failed.push({ file: name, why: dt.why }); continue; }
        if (dt){ if (dt.text.trim()) texts.push({ file: name, text: dt.text, from: 'docx' }); else failed.push({ file: name, why: 'empty' }); continue; }
        failed.push({ file: name, why: await zipKind(f) }); continue;
      }
      const added = await addedKind(f, name, ext, kind);
      if (added && added.late) kindLate.push({ file: name, kinds: added.late });
      else if (added){ if (added.item) items.push(added.item); else failed.push(added.failed); continue; }
      if (kind === 'heic') { failed.push({ file: name, why: 'photo' }); continue; }
      if (kind === 'jpeg' || kind === 'webp' || kind === 'gif') { cai.pics.push(f); continue; }
      if (kind === 'png'){
        try { const c = await readCardFile(f); if (c.data && (c.data.name || c.data.description)) { cards.push(Object.assign({ file: name, png: true }, c)); continue; } }
        catch(e){ if (e.code !== 'no-card') throw e; }
        // a .png with no card in it, beside other files (a c.ai export's picture), is a picture; on its own it is refused
        cai.pics.push(f); plainPng = plainPng || f; continue;
      }
      if (kind === 'binary' || ext === '.png' || PICTURE.test(name)) { failed.push({ file: name, why: ext === '.png' ? 'not-png' : 'unknown' }); continue; }
      const text = await readTextFile(f);
      if (!text.trim()) { failed.push({ file: name, why: 'empty' }); continue; }
      let j = null;
      if (ext !== '.jsonl'){ try { j = JSON.parse(text); } catch {} if (!j || typeof j !== 'object') j = null; }
      if (!j || (ext !== '.json' && chatShaped(j))){
        if (ext === '.jsonl' || jsonLines(text) || j){
          const c = parseChat(text);
          if (!c.msgs.length) { failed.push({ file: name, why: c.skipped.broken || c.skipped.notMessage ? 'no-chat' : 'empty' }); continue; }
          chats.push(Object.assign({ file: name }, c)); continue;
        }
        if (ext === '.json') { failed.push({ file: name, why: /"(first_mes|spec|char_name|description)"\s*:/.test(text) ? 'broken-card' : 'broken-json' }); continue; }
        // a .txt (or a file with no extension) that reads like his 人设, or one she said is: decided once the pick is read
        const as = asOf(name);
        if ((!ext || ext === '.txt') && as !== 'memory' && text.length <= PERSONA_MAX && (as === 'persona' || personaShaped(name, text))){ texts.push({ file: name, text, from: 'txt' }); continue; }
        if (!ext || /^\.(md|markdown|txt)$/.test(ext)){ const m = memoryFromText(name, text); if (m.length){ out.memory.push(...m); if (ext !== '.md' && ext !== '.markdown' && text.length <= PERSONA_MAX) asText.push({ file: name, as: 'memory' }); /* a text too long to be a 人设 is offered no switch */ } else failed.push({ file: name, why: 'empty' }); continue; }
        unknown.push(name); continue;
      }
      // a whole JSON: a card, a 世界书, a card folder's file, the c.ai app's files (never a chat)
      if (isAccount(f.name, j)) { cai.user = true; continue; }
      const rows = caiMessages(j);
      if (rows) { cai.chats = cai.chats || {}; for (const r of rows){ const k = String(r.chat_id); (cai.chats[k] = cai.chats[k] || []).push(r); } continue; }
      if (isCaiCharacters(j)) { cai.chars.push(...j); continue; }
      if (j.entries && typeof j.entries === 'object' && !j.data) { books.push([kept, j, text]); continue; }
      // a card folder's own files beside the card (preset, regex, params, contacts), kept as they came
      const fk = core.folderKind(kept, j);
      if (fk) { folder.push({ name: kept, kind: fk, json: j, text }); continue; }
      // 酒馆's export of ONE regex script is that script's object: kept byte for byte as it came, and read
      // as one script (cards.js scriptsOf)
      if (!Array.isArray(j) && typeof j.findRegex === 'string') { folder.push({ name: kept, kind: 'regex', json: [j], text }); continue; }
      if (looksLikeCard(j)) { cards.push({ file: name, png: false, data: normaliseCard(j), source: { chunk:'json', json:j }, image: null }); continue; }
      if (personaJson(j)) { texts.push({ file: name, json: j, from: 'json' }); continue; }
      unknown.push(name);
    } catch(e){ failed.push({ file: name, why: WHY[e.code] ? e.code : ext === '.json' ? 'broken-json' : ext === '.jsonl' ? 'no-chat' : 'unknown' }); }
  }
  // one card: the same card twice (its png and its json: same name and description) is one; two different ones, even of the
  // same name, → she chooses (the png ones first)
  const cardList = [], same = (a, b) => String(a.name) === String(b.name) && String(a.description) === String(b.description);
  for (const c of cards.filter(c => c.png).concat(cards.filter(c => !c.png))) if (!cardList.some(x => same(x.data, c.data))) cardList.push(c);
  const wantCard = cardList.find(c => want.card && c.file === want.card);
  if (cardList.length){ const c = wantCard || cardList[0]; out.card = c.data; out.cardSource = c.source; out.image = c.image; }
  // one chat: the longest; she chooses when there were more
  const byLength = chats.slice().sort((a, b) => b.msgs.length - a.msgs.length);
  const chat = byLength.find(c => want.chat && c.file === want.chat) || byLength[0] || null;
  if (chat){ out.meta = chat.meta; out.msgs = chat.msgs; }
  // his 人设 as she wrote it: his card when no card, chat or c.ai export came (the first such file); every other one is
  // what it always was (a .txt / .docx her memories, a .json not used)
  const alone = !cardList.length && !chats.length && !cai.chats && !cai.chars.length;
  const persona = alone ? texts.find(t => asOf(t.file) !== 'memory') || null : null;
  for (const t of texts){
    if (t === persona) continue;
    if (t.json){ unknown.push(t.file); continue; }
    const m = memoryFromText(t.file, t.text);
    if (m.length){ out.memory.push(...m); asText.push({ file: t.file, as: 'memory' }); } else failed.push({ file: t.file, why: 'empty' });
  }
  if (persona){
    out.card = personaCard(persona); out.cardSource = { chunk: 'persona', json: persona.json || null, file: persona.file, from: persona.from };
    out.persona = { file: persona.file, from: persona.from };
    if (!persona.json) asText.push({ file: persona.file, as: 'persona' });
  }
  const skipped = chat ? chat.skipped || { broken:0, notMessage:0 } : { broken:0, notMessage:0 }, chatFile = chat ? chat.file : '';
  // nothing in this pick can be used: refused as one, with why (the first file's reason, all of them on e.failed)
  const got = out.card || chat || cai.chats || cai.chars.length || out.memory.length || books.length || folder.length || unknown.length || items.length;
  // a picture with no card in it that came before (or with) the broken file is named too (e.pictures), so the
  // page keeps it for the card or chat that comes next
  if (!got && failed.length){ const w = failed[0]; throw Object.assign(failure(w.why, w.file, `「${w.file}」${WHY[w.why]}`), { failed, pictures: cai.pics.map(f => baseName(f.name)), kindLate }); }
  // a png with no card in it, alone, is refused (no-card); a photo alone (jpg, webp, gif) is staged as his picture:
  // a card or chat may come in the next pick (report.photo says it has no card in it)
  if (!got && plainPng) { const p = baseName(plainPng.name); throw Object.assign(failure('no-card', p, `「${p}」${WHY['no-card']}`), { kindLate }); }
  // a time after this moment cannot be true: the message stays as exported and is shown undated
  out.importedAt = now().getTime();
  const future = markUntimely(out.msgs, out.importedAt);
  // no card and no chat in this pick, but files a card folder brings, while a companion is open: they are for
  // beside HIS card (out.addOn, saved by addBesideCard), and a 世界书 that comes with them is read against his card (a
  // 世界书 picked on its own is her memories)
  // a 世界书 picked on its own while a saved companion is open (his folder, where addBesideCard can put it) is
  // read against his card the same way: his lore goes beside his card (a book about her stays her memories)
  const open = !out.card && !out.msgs.length && !cai.chats && !cai.chars.length && (folder.length || (books.length && core.store.writable)) && core.store.card ? core.store.card : null;
  const loreBooks = [];
  // a card folder (a card with its params, preset, regex, contacts or pronoun file beside it): every 世界书 in it is
  // the card's 世界书, whatever its name or how often it speaks of her; never her memories
  const inFolder = !!(out.card && folder.length);
  for (const [n, j, raw] of books){
    if (!inFolder && bookKind(n, j, out.card || open) === 'memory') out.memory.push(...memoryFromLorebook(n, j));
    else if (open) folder.push({ name: n, kind: 'lore', json: j, text: raw });
    else { const b = Object.assign({ name: j.name || n.replace(/\.json$/i, '') }, j); out.lore.push(b); loreBooks.push({ name: b.name, file: n, entries: loreEntries(b).length });
      if (out.card) folder.push({ name: n, kind: 'lore', json: j, text: raw }); }
  }
  // a card folder: its files are kept beside the card, byte for byte; a hand params.json is used as is
  if (out.card && folder.length){ const fo = core.stageFolder(folder); out.folder = fo; if (fo.params) out.params = fo.params; }
  else if (open && folder.length && core.stageFolder) out.addOn = core.stageFolder(folder);
  out.memory.push(...memoryFromChat(out.meta, out.msgs));
  // a picture on its own (a .webp, .jpg) is his picture when no card brought one
  if (!out.image && cai.pics.length && !cai.chats && !cai.chars.length) out.image = cai.pics[0];
  // a chat with no first line about itself is named by his messages, never "companion"
  const his = out.msgs.find(m => !m.is_user && typeof m.name === 'string' && m.name.trim() && m.name !== out.meta.user_name);
  out.name = (out.card && out.card.name) || out.meta.character_name || (his ? his.name.trim() : '');
  out.source = out.persona ? 'Modu' : guessSource(out.meta, out.cardSource, out.msgs);   // a card made here from her 人设 file
  // a chat that names someone else than the card (周野's chat, 温叙's card): said, so 搬家 can ask before they
  // move in together. A chat that names nobody cannot be told apart.
  const chatName = String(out.meta.character_name || (his ? his.name : '') || '').trim();
  const mismatch = out.card && chat && otherName(out.card.name, chatName) ? { card: String(out.card.name), chat: chatName, file: chatFile } : null;
  // world lore that came with his card is kept beside the card, as the file it came as (out.folder), never in it.
  // Nothing writes a pronoun into the card. A UI that asks for it (Modu, MODU_DEFAULTS) gets a note
  // to keep beside the card (out.pronoun): the card's own, or the one its text clearly uses, else the default and
  // the question asked once. She can change it in 设置 → 人称.
  finishCard(out);
  // the card's openings (first_mes, then alternate_greetings, by their place in the card): with no chat beside it she
  // picks the one he starts with (opts.pick.opening = that place). Every opening stays in the card as it came; 0, the
  // card's own first_mes, is as before (written to no file, his time-of-day greeting may stand in for it)
  const opens = out.card && !out.msgs.length && !cai.chats && !cai.chars.length ? [out.card.first_mes].concat(Array.isArray(out.card.alternate_greetings) ? out.card.alternate_greetings : []).map(t => typeof t === 'string' ? t : '') : [];
  const openList = opens.map((text, i) => ({ i, text })).filter(o => o.text.trim());
  const oi = Number(want.opening);
  if (Number.isInteger(oi) && oi > 0 && openList.some(o => o.i === oi)) out.opening = { i: oi, text: opens[oi] };
  // a card whose first_mes is empty starts with its first opening that has words (what 搬家 shows as taken is what is used)
  else if (!(Number.isInteger(oi) && oi === 0 && openList.some(o => o.i === 0)) && openList.length && openList[0].i > 0) out.opening = { i: openList[0].i, text: opens[openList[0].i] };
  const times = out.msgs.map(msgDate).filter(Boolean).map(d => d.getTime());
  const dp = out.card && out.card.extensions && out.card.extensions.depth_prompt;
  out.report = {
    card: !!out.card, picture: !!out.image,
    chat: chatFile ? { file: chatFile, msgs: out.msgs.length, skipped, undated: out.msgs.filter(m => !msgDate(m)).length - future, future,
                       first: lowest(times), last: highest(times) } : null,
    lore: loreBooks,
    cardLore: out.card ? loreEntries(out.card.character_book).length : 0,
    memory: { n: out.memory.length, dated: out.memory.filter(m => m.dated).length },
    // what is kept but never run here, the card folder's files, the pronoun question
    unused: out.card ? core.unusedParts(out.card, out.folder && out.folder.data) : null,
    folder: out.folder ? Object.keys(out.folder.files) : [],
    // each file of the card folder and what it became ([{ file, kind, n }], counts only); files not used at all
    folderParts: out.folder ? out.folder.summary : [],
    addOn: out.addOn ? out.addOn.summary : null,
    unknown,
    loose: out.card || out.addOn ? 0 : folder.length,   // card-folder files with no card and nobody open to put them beside
    pronoun: out.pronoun ? { ask: out.pronoun.ask, pronouns: out.pronoun.pronouns } : null,
    // hidden states declared inside the card (extensions.modu.state) that cannot be used (counted, never named)
    stateBad: out.card ? core.stateProblems(out.card, null) : 0,
    // files that could not be used and why ([{ file, why }], why = a key of WHY); two cards or two chats she chooses
    // from (pick: null, or { cards: [{ file, name }], chats: [{ file, msgs }] }, the one taken first); a picture with no
    // card in it and no card beside it (相册 strips the card: she is told to pick the file from 文件); the card's
    // Character's Note (extensions.depth_prompt), kept in the card and not used here
    failed,
    // the list keeps its order (png cards first, the longest chat first) whatever she chooses; `taken` is the file used
    pick: cardList.length > 1 || chats.length > 1 ? {
      cards: cardList.length > 1 ? cardList.map(c => ({ file: c.file, name: String(c.data.name || '') })) : [],
      chats: chats.length > 1 ? byLength.map(c => ({ file: c.file, msgs: c.msgs.length })) : [],
      taken: cardList.length > 1 ? (wantCard || cardList[0]).file : chat.file } : null,
    mismatch,
    photo: !out.card && !cai.chars.length && cai.pics.length > 0,
    depthPrompt: !!(dp && typeof dp === 'object' && String(dp.prompt || '').trim()),
  };
  // his 人设 file made into his card ({ file, from: 'txt' | 'docx' | 'json' }); a .txt / .docx she can say is the other
  // thing ([{ file, as }], only when no card or chat came)
  if (out.persona) out.report.persona = Object.assign({}, out.persona);
  if (alone && asText.length) out.report.asText = asText;
  // the openings she chooses from (two or more): { n, taken, list: [{ i, text }] } (text as the card has it), else absent
  if (openList.length > 1) out.report.openings = { n: openList.length, taken: out.opening ? out.opening.i : openList[0].i, list: openList };
  // which of the card's own parts go into his prompt here (the ones the card fills in); the rest is report.unused
  if (out.card) out.report.used = USED_PARTS.filter(k => typeof out.card[k] === 'string' && out.card[k].trim());
  // files an added kind took (addKind): only when there are some, so a pick with none stages exactly as before
  if (kindLate.length) out.report.kindLate = kindLate;   // an added kind that did not decide in time, said in 搬家
  if (items.length){ out.items = items; out.report.items = items.map(({ kind, file, title, lines, button }) => ({ kind, file, title, lines, button })); }
  // the c.ai app's export: she chooses the chat and who he is (chooseCaiChat); the first guess now
  if (cai.chats || cai.chars.length){
    // a 酒馆 card beside the c.ai export is not used: said, never dropped without a word
    for (const c of cards) if (!failed.some(x => x.file === c.file)) failed.push({ file: c.file, why: 'mixed' });
    const chats = cai.chats || {};
    for (const k of Object.keys(chats)) chats[k].sort((a, b) => ((timeOf(a.create_time) || 0) - (timeOf(b.create_time) || 0)) || (a._i - b._i));
    out.caiApp = { key: keepCai({ chats, chars: cai.chars, pics: cai.pics }), user: cai.user, choice: {} };
    return chooseCaiChat(out, {});
  }
  return out;
}

// 搬家 → 新建一个. A companion from what she typed: his name, one line about him, an optional greeting and a few
// lines of personality, made into a V2 card ({ spec: 'chara_card_v2', data }) as a .json File. The page stages it with
// stageImport like any card she picks, so it is saved the same way a PNG card is (card.json, manifest, memory). Nothing here
// adds to what she typed. → File; throws { code: 'no-name' } with no name.
function newCard(o = {}){
  const t = k => String((o && o[k]) || '').replace(/\r\n?/g, '\n').trim();
  const name = t('name').replace(/\s+/g, ' ').slice(0, 60);
  if (!name) throw failure('no-name', '', '没有名字');
  const card = { spec: 'chara_card_v2', spec_version: '2.0', data: {
    name, description: t('description'), personality: t('personality'), scenario: '', first_mes: t('first_mes'), mes_example: '',
    creator_notes: '', system_prompt: '', post_history_instructions: '', alternate_greetings: [], tags: [], creator: '',
    character_version: '', extensions: {} } };
  return new File([JSON.stringify(card, null, 2)], name.replace(/[\\/:*?"<>|]+/g, '_') + '.json', { type: 'application/json' });
}

// the hook rides on stageImport itself (stageImport.addKind on the page's core), so the core's face gains no member: a core
// of her own without it simply has none, and a module checks for addKind before adding
Object.assign(stageImport, { addKind, kinds, apply: applyItems });
Object.assign(core, { readPngTexts, normaliseCard, readCardFile, parseChat, chooseCaiChat, stageImport, answerPronoun, newCard });
})(globalThis[Symbol.for('modu.core')]);
// app/core/store.js: the store: the companion currently loaded, his folder (read, written back), the bundled samples.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, hostFetch, markUntimely, now, writeFile, readText, readBlob, VDir, readMemory, slug, memoryBody, MEMORY_FORMAT,
  parseChat, stageImport, storageError, readError, readKept, kvGet } = core;

// The store folder's files.
function buildStoreFiles(st){
  const name = st.name || 'companion';
  const files = {};
  if (st.card) files['card.json'] = JSON.stringify({ store:'modu-xiaoshouji-card/0.1', data: st.card, source: st.cardSource }, null, 2);
  // the opening she picked in 搬家 (st.opening): his first message, in a chat of its own; the card keeps every opening
  const msgs = st.msgs.length ? st.msgs : openingMsgs(st);
  if (msgs.length){
    const meta = Object.assign({ user_name:'You', character_name:name, create_date: Date.now() }, st.meta || {});
    files['chat.jsonl'] = [JSON.stringify(meta), ...msgs.map(x => JSON.stringify(x))].join('\n') + '\n';
  }
  files['memory/README.md'] = `# memory/\n\n${name} 的记忆放这里，一条一个 Markdown 文件，开头一小段 front matter。\n导入时带来的记忆（md / txt、世界书、酒馆的总结）也放在这里；其余的从 chat.jsonl 里整理出来。\n`;
  (st.memory || []).forEach((it, i) => { files[`memory/${it.date}-${it.kind}-${slug(it.text)}-${i}.md`] = memoryBody(it); });
  // a card folder's own files, beside the card as they came; his pronoun as a note, never in the card
  const folder = st.folder && st.folder.files ? st.folder.files : {};
  for (const [n, text] of Object.entries(folder)) if (!files[n]) files[n] = text;
  // her own pronouns.json from the folder stays hers, byte for byte; a pronoun her params give needs no note
  if (st.pronoun && st.pronoun.pronouns && st.pronoun.note !== false && !(st.pronoun.from === 'folder' && folder[PRONOUNS_NOTE])) files[PRONOUNS_NOTE] = JSON.stringify({ v: 1, pronouns: st.pronoun.pronouns, writer: 'import', rev: 1, at: st.importedAt || now().getTime() }, null, 2);
  files['manifest.json'] = JSON.stringify({
    store: STORE_FORMAT, name, imported_from: st.persona ? `made in Modu (人设文件 ${st.persona.from})` : st.made || st.source === 'Modu' ? 'made in Modu (新建一个)' : st.source === '酒馆' ? 'SillyTavern files' : st.caiApp ? 'c.ai export (c.ai app)' : 'c.ai export (cai tools)',
    imported_at: new Date(st.importedAt || now().getTime()).toISOString(), imported_msgs: st.msgs.length, files: Object.keys(files).concat(st.image ? ['card.png'] : []), records: {}, memory_format: MEMORY_FORMAT,
    card_folder: st.folder && st.folder.list && Object.keys(st.folder.list).length ? st.folder.list : undefined,
    seeded: st.seeded ? true : undefined,   // the default companion a fresh install put here (firstRun), not one she brought
    note: 'Modu 小手机'
  }, null, 2);
  return files;
}
// st.opening = { i, text } (stageImport's pick.opening, never 0): the message he starts with, marked extra.modu_opening = i
function openingMsgs(st){
  const o = st && !st.msgs.length && st.card && st.opening;
  if (!o || !Number.isInteger(o.i) || o.i < 1 || typeof o.text !== 'string' || !o.text.trim()) return [];
  return [{ name: st.name || 'TA', is_user: false, is_name: true, send_date: st.importedAt || now().getTime(), mes: o.text, extra: { modu_opening: o.i } }];
}
// Save a staged import into a folder named after him inside `root`, then load it. A second
// companion with the same name gets "name-2" so nobody is overwritten.
// The folder's name is safe on every system (a real folder on Windows / macOS, and the in-browser one,
// where a "/" made a folder inside a folder); store.name stays the card's own name.
function folderName(s){
  let n = String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, '_').replace(/^[\s.]+|[\s.]+$/g, '');
  n = Array.from(n).slice(0, 60).join('').replace(/[\s.]+$/, '') || 'TA';
  return /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(n) ? '_' + n : n;
}
// A save is never half there. A folder being saved holds SAVING ({ v, writer, state, at });
// in the in-browser folder a small companion goes in ONE write (VDir.writeFolder), state 'saved', so a closed tab leaves
// all of him or nothing; a big one goes there in pieces, and in a real folder (and a host's storage that cannot write many
// at once) file by file: it says 'saving' first, then the files, then 'saved'. loadFromDir takes the note away once he is in her contacts. At boot, loadContacts
// gives back a 'saved' folder that never reached her contacts and clears a 'saving' one (recoverSaves, contacts.js);
// in a real folder the next save of that name clears it (freeName), and 打开已有的文件夹 says it was not finished.
const SAVING = '.modu-saving.json';
async function savingNote(dir, read = readText){
  const t = await read(dir, SAVING); if (t === null) return null;
  try { const j = JSON.parse(t); if (j && typeof j === 'object') return j; } catch {}
  return { state:'saving' };   // cut short while it was written: not finished
}
async function writeFolder(root, name, files){
  const note = state => JSON.stringify({ v: 1, writer: 'modu', state, at: now().getTime() });
  let one = null;
  // a save the browser keeps aborting (tried again already) for any reason but a full phone goes again file by file,
  // between the save notes: slower, still put right after a closed tab, and it names the file that would not go in
  try { one = root.writeFolder ? await root.writeFolder(name, Object.assign({ [SAVING]: note('saved') }, files), { saving: { file: SAVING, text: note('saving') } }) : null; }
  catch(e){ if (storageError(e).code === 'storage-full') throw e; console.error('one write refused, file by file:', e); await dropFolder(root, name); }
  if (one) return one;
  const dir = await root.getDirectoryHandle(name, { create:true });
  await writeFile(dir, SAVING, note('saving'));
  for (const [p, c] of Object.entries(files)){
    try { await writeFile(dir, p, c); }
    catch(e){ try { e.file = p; e.size = new Blob([c]).size; } catch {} throw e; }
  }
  await writeFile(dir, SAVING, note('saved'));
  return dir;
}
async function dropFolder(root, name){ try { await root.removeEntry(name, { recursive:true }); } catch {} }
// one save at a time across her tabs (a closed tab lets go by itself); recoverSaves only looks when nobody is saving
function saveLock(fn, o = {}){
  const L = typeof navigator !== 'undefined' && navigator.locks;
  if (!L || !L.request) return fn(true);
  return L.request('modu-save', o.ifAvailable ? { ifAvailable: true } : {}, lock => fn(!!lock));
}
// An existing folder is never taken over (it may be hers); an empty one is used, and one an unfinished save of ours
// left is cleared and used
async function freeName(root, name){
  for (let i = 1; ; i++){
    const n = i === 1 ? name : `${name}-${i}`;
    let d; try { d = await root.getDirectoryHandle(n); } catch { return n; }
    const note = await savingNote(d);
    if (note && note.state !== 'saved'){ await dropFolder(root, n); return n; }
    let empty = true; try { for await (const x of d.entries()){ void x; empty = false; break; } } catch { empty = false; }
    if (empty) return n;
  }
}
// opts.remove = [{ id }]: companions she said yes to losing (替换's old one), gone once he is safely in. Kept in her kv
// ('removeAfter') BEFORE the save, done after it, and finished at the next start (finishRemovals) when a reload cut in
// between; nothing is removed unless the new companion is in, whole. An entry with ifUnused is a guess, not her yes: it
// removes nobody, so no caller can take a companion away quietly through a save.
async function saveImport(st, root, opts = {}){
  const remove = ((opts && opts.remove) || []).filter(x => x && x.id && !x.ifUnused).map(x => ({ id: String(x.id) }));
  if (!remove.length) return saveInto(st, root, false);
  await core.planRemoval(st.name || 'companion', remove);
  let dir;
  try { dir = await saveInto(st, root, false); }
  catch(e){ await core.planRemoval(null); throw e; }
  await core.finishRemovals();
  return dir;
}
// core-only (firstRun, which already holds the save lock); never on ModuCore, so a host cannot skip the lock
function saveImportLocked(st, root){ return saveInto(st, root, true); }
async function saveInto(st, root, locked){
  const files = buildStoreFiles(st);
  if (st.image) files['card.png'] = await st.image.arrayBuffer();
  // she may open someone else while a big save runs; then he is only added to her contacts and she
  // stays where she is (he opens from 聊天). The companion open at the start is the one that may be switched away from.
  // the in-browser folder: before anything of his is written, the storage must answer at all (core storageReady). A save
  // that cannot start says so with nothing written; once it has started it is waited for, however slow (nothing guesses)
  if (root instanceof VDir && core.storageReady) await core.storageReady();
  const was = core.currentId, wasName = store.name;
  let stayed = true;
  const dir = await (locked ? f => f(true) : saveLock)(async () => {
    const name = await freeName(root, folderName(st.name));
    let dir;
    try { dir = await writeFolder(root, name, files); }
    catch(e){ await dropFolder(root, name); throw storageError(e, 'write'); }
    stayed = !was || !wasName || (core.currentId === was && store.name === wasName);   // nobody was open: he opens
    // what we just wrote cannot be read back (another tab's start removed it, on a phone with no Web Locks):
    // the save was cut off, said as that (never "no companion in this folder"), and what is left of it goes
    try { if (stayed) await loadFromDir(dir); else await listOnly(dir, st); }
    catch(e){ await dropFolder(root, name); throw storageError(Object.assign(new DOMException('the folder was taken away while it was saved', 'AbortError'), { cause: e }), 'read-back'); }
    return dir;
  });
  // her own companion in the in-browser folder: ask the browser to keep it (Safari's 7 days, Android's clean-up)
  if (dir instanceof VDir && core.storage().kind === 'memory') emit('storage', { persisted: false, where: 'memory' });
  else if (dir instanceof VDir && !st.seeded && !st.sample) keepStorage().then(persisted => emit('storage', { persisted }), () => {});
  if (stayed) await queueImported(st);   // the memory job works on the open companion: not when she is with someone else
  return dir;
}
// a saved folder put in her contacts without opening him (the open companion stays), then the save note goes
async function listOnly(dir, st){
  const where = dir instanceof VDir ? { where:'phone', vpath: dir.path } : { where:'folder', dir };
  const ok = await core.addContact(where, st.name || dir.name);
  if (ok){ try { await dir.removeEntry(SAVING); } catch {} }
}
// → true when the browser keeps this site's storage until she clears it (asks once if not yet); null when it cannot say
async function keepStorage(){
  const s = typeof navigator !== 'undefined' && navigator.storage;
  if (!s || !s.persist) return null;
  try { return (s.persisted && await s.persisted()) || !!(await s.persist()); } catch { return false; }
}
// A chat she brought (with some of her own words) is queued for the memory job, so she never has to find 整理记忆
async function queueImported(st){
  if (st.sample || !core.queueImportMemory || !(st.msgs || []).some(m => m && m.is_user)) return;
  try { await core.queueImportMemory(st.msgs.length); } catch(e){ console.error(e); }
}
// Load a staged import without a folder (browsers with no folder access, and the demo).
function loadStaged(st){
  core.stash(); resetStore();
  store.card = st.card; store.cardSource = st.cardSource; store.meta = st.meta || {}; store.msgs = st.msgs.length ? st.msgs.slice() : openingMsgs(st);
  store.name = st.name || 'TA'; store.source = st.source; store.writable = false; store.importedAt = st.importedAt || 0; store.seeded = !!st.seeded;
  store.avatarURL = st.image ? URL.createObjectURL(st.image) : '';
  store.memory = (st.memory || []).map((it, i) => Object.assign({ file:`${it.date}-${it.kind}-${i}.md` }, it));
  // what came beside the card, his params and the pronoun note, held for the visit
  store.cardFolder = st.folder && st.folder.list && Object.keys(st.folder.list).length ? st.folder.list : null;
  core.folderData = st.folder ? Object.assign({}, st.folder.data) : null;
  store.params = st.params || null;
  store.pronounNote = st.pronoun && st.pronoun.pronouns && st.pronoun.note !== false ? { v: 1, pronouns: st.pronoun.pronouns, writer: 'import', rev: 1, at: st.importedAt || now().getTime() } : null;
  if (st.pronoun && st.pronoun.from === 'folder'){ try { store.pronounNote = JSON.parse(st.folder.files[PRONOUNS_NOTE]); } catch {} }
  afterLoad();   // a demo kept in memory: its id is still set by register
  const r = core.register({ where:'demo' });
  Promise.resolve(r).then(() => queueImported(st));
  return r;
}
// 人称: 'he/him' | 'she/her' | 'they/them'. Nothing in Modu edits a card, so it is
// kept in a note beside the card, pronouns.json = { v, pronouns, writer, rev, at }, never in card.json. A
// pronoun already inside an older card.json is still read (pronouns(), below).
const PRONOUNS_NOTE = 'pronouns.json';
// A pronouns.json the card folder brought is the author's (manifest card_folder.pronoun =
// { file: 'pronouns.json' }). Before anything writes hers over it (setPronouns; a pronouns.json she adds later, cards.js), the
// author's bytes are kept once as pronouns.card.json and card_folder.pronoun.file says so; hers is then pronouns.json, which
// every reader reads. Old folders with no card_folder.pronoun are left as they are. list: card_folder (changed in place)
// → true when the copy was made now (the caller writes the manifest and lists the file).
const PRONOUNS_CARD = 'pronouns.card.json';
async function keepCardPronoun(dir, list){
  const own = list && list.pronoun;
  if (!own || own.file !== PRONOUNS_NOTE || own.by === 'her') return false;
  const b = await readBlob(dir, PRONOUNS_NOTE); if (!b) return false;
  await writeFile(dir, PRONOUNS_CARD, await b.arrayBuffer());
  list.pronoun = Object.assign({}, own, { file: PRONOUNS_CARD });
  return true;
}
async function setPronouns(p, o = {}){
  const was = store.pronounNote || null;
  const note = store.pronounNote = { v: 1, pronouns: String(p || ''), writer: String(o.writer || 'her'), rev: (was ? Number(was.rev) || 0 : 0) + 1, at: now().getTime() };
  // His folder, taken now: the reads and writes below stay in it whoever is open when they land (deleted: none)
  const H = companionOf(), dir = store.dir;
  if (store.writable){
    let man = null; try { man = JSON.parse(await readText(dir, 'manifest.json') || 'null'); } catch {}
    if (H.gone()) return;
    if (man && man.card_folder && await keepCardPronoun(dir, man.card_folder)){
      man.files = [...new Set([].concat(man.files || [], [PRONOUNS_CARD]))]; if (H.live()) store.cardFolder = man.card_folder;
      await writeFile(dir, 'manifest.json', JSON.stringify(man, null, 2));
    }
    if (H.gone()) return;
    await writeFile(dir, PRONOUNS_NOTE, JSON.stringify(note, null, 2));
  }
  if (!H.live()) return;
  emit('pronouns', p);
}

// --- Store: read a folder ------------------------------------------------------------------
function resetStore(){
  core.folderData = null;
  Object.assign(store, { dir:null, name:'', card:null, cardSource:null, meta:{}, msgs:[], memory:[], writable:false, avatarURL:'', source:'', folderName:'', importedAt:0, seeded:false, pronounNote:null, cardFolder:null, params:null });
}
// Everything is read and checked first; the open companion is left as he was until then. A file that is there and would
// not read stops it (err.code 'storage-read'): he never opens as a name with no card, answering as a bare model.
// o.seq (openContact's own): a later open asked for meanwhile supersedes this one (code 'superseded'), so a quick A, B, A ends on A
async function loadFromDir(dir, o = {}){
  let note, cardJ, chatRaw, man;
  const k0 = awayKey(dir); let seen = awayCount.get(k0) || 0;   // His chat written away while it is read here: read again below
  try { note = await savingNote(dir, readKept); cardJ = await readKept(dir, 'card.json'); chatRaw = await readKept(dir, 'chat.jsonl'); man = await readKept(dir, 'manifest.json'); }
  catch(e){ throw readError(e); }
  if (note && note.state !== 'saved') throw Object.assign(new Error('这个文件夹没有搬完（上次被打断了），请重新搬家'), { code: 'unfinished' });
  // an empty chat.jsonl counts as no file
  const chatT = chatRaw && chatRaw.trim() ? chatRaw : null;
  if (!cardJ && !chatT) throw Object.assign(new Error('这个文件夹里没有角色'), { code: 'no-companion' });
  let cj = null;
  if (cardJ){ try { cj = JSON.parse(cardJ); } catch {} if (!cj || typeof cj !== 'object') throw Object.assign(new Error('这个文件夹里的角色卡坏了，打不开'), { code: 'broken-card' }); }
  let c; try { c = chatT ? parseChat(chatT) : { meta:{}, msgs:[] }; } catch { throw Object.assign(new Error('这个文件夹里的聊天记录坏了，打不开'), { code: 'broken-chat' }); }
  let mj = null; try { mj = JSON.parse(man); } catch {}
  // his manifest says a card was saved and it is not here: a chat with nobody behind it. Refused, his chat left as it is
  if (!cardJ && mj && Array.isArray(mj.files) && mj.files.includes('card.json')) throw Object.assign(new Error('角色卡不见了，打不开。聊天记录还在，可以从备份恢复，或者重新导入角色卡'), { code: 'card-missing' });
  // when he moved in. Imported messages dated after that moment are shown undated (a folder
  // from before imported_msgs: every message dated after now); and his move-in counts as a moment they
  // were together, so he is not 睡着了 in the middle of it.
  const at = mj && Date.parse(mj.imported_at), importedAt = at && !isNaN(at) ? at : 0;
  if (mj && Number.isInteger(mj.imported_msgs) && importedAt) markUntimely(c.msgs, importedAt, mj.imported_msgs);
  else markUntimely(c.msgs, now().getTime());
  const av = (await readBlob(dir, 'avatar.png')) || (await readBlob(dir, 'card.png'));
  const memory = await readMemory(dir);
  let pronounNote = null; try { const n = JSON.parse(await readText(dir, PRONOUNS_NOTE) || 'null'); pronounNote = n && typeof n === 'object' && n.pronouns ? n : null; } catch {}
  const where = dir instanceof VDir ? { where:'phone', vpath: dir.path } : { where:'folder', dir };
  const id = await contactIdFor(where);
  // A prompt of the companion open now that is being built is let finish first (the lease; bounded)
  if (held(core.currentId)) await holdsDone(core.currentId);
  if (o.seq != null && o.seq !== openSeq.n && openSeq.id !== o.id) throw Object.assign(new Error('another companion was opened meanwhile'), { code: 'superseded' });
  // an answer of his written into his chat.jsonl away since it was read above: read again, so the list kept on screen has it
  for (let i = 0; i < 3 && (awayCount.get(k0) || 0) !== seen; i++){
    seen = awayCount.get(k0) || 0;
    let again = null; try { again = await readKept(dir, 'chat.jsonl'); } catch(e){ throw readError(e); }
    if (again && again.trim()){ try { const c2 = parseChat(again); if (mj && Number.isInteger(mj.imported_msgs) && importedAt) markUntimely(c2.msgs, importedAt, mj.imported_msgs); else markUntimely(c2.msgs, now().getTime()); c = c2; } catch {} }
  }
  core.stash(); resetStore();
  store.dir = dir; store.writable = true; store.folderName = dir.name;
  store.card = cj ? cj.data : null; store.cardSource = cj ? cj.source : null;
  store.meta = c.meta; store.msgs = c.msgs;
  store.name = (store.card && store.card.name) || c.meta.character_name || dir.name;
  store.source = mj && /SillyTavern/i.test(mj.imported_from) ? '酒馆' : mj && /made in Modu/.test(mj.imported_from) ? 'Modu' : 'c.ai';   // 'Modu': made in 新建一个
  store.importedAt = importedAt;
  store.seeded = !!(mj && mj.seeded);   // firstRun's default companion: his arrival is not a moment they were together
  store.avatarURL = av ? URL.createObjectURL(av) : '';
  store.memory = memory; store.pronounNote = pronounNote;
  core.currentId = id;   // Whose store this is, before anyone hears 'loaded' (register below finds or adds his contact)
  afterLoad();
  await core.register(Object.assign(where, { id }));
  // the save is over once he is in her contacts (read back for the in-browser folder: a full phone may have refused them)
  if (note){
    let listed = where.where !== 'phone' || core.ephemeral;
    if (!listed){ try { listed = ((await kvGet('contacts')) || []).some(x => x.vpath === where.vpath); } catch {} }
    if (listed){ try { await dir.removeEntry(SAVING); } catch {} }
  }
}
// The bundled samples: 'char_zh' (char, the default companion in Chinese, with a sample chat and memories),
// 'char_en' (char in English, card only).
const DEMOS = { char_zh: ['char_zh.png', 'char_zh_chat.jsonl', 'char_zh_memory.md'], char_en: ['char_en.png'] };
async function loadDemo(base, who = 'char_zh'){
  const [cardName, chatName, memName] = DEMOS[who] || DEMOS.char_zh;
  const get = n => hostFetch(base + n).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); });
  const files = [new File([await get(cardName)], cardName, { type:'image/png' })];
  if (chatName) files.push(new File([await get(chatName)], chatName));
  if (memName) files.push(new File([await get(memName)], memName));
  // a bundled sample, not her import: no move-in moment, and 搬家 can say 示例
  const st = await stageImport(files); st.importedAt = 0; st.sample = true;
  return st;
}
// The id the companion being loaded has, or will have once register adds him: found as register finds him (the same
// folder, or a demo of the same name), else a new one that register then takes (where.id). Set as currentId before
// 'loaded', so currentId and the store never point at two different companions in between
const newContactId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
async function contactIdFor(where){
  for (const x of core.contacts){
    if (where.where === 'phone' && x.vpath === where.vpath) return x.id;
    if (where.where === 'folder' && x.where === 'folder' && x.dir && x.dir.isSameEntry){ try { if (await x.dir.isSameEntry(where.dir)) return x.id; } catch {} }
  }
  return newContactId();
}
function afterLoad(){
  const hello = store.card && (greetingFor(store.card, core.clock()) || store.card.first_mes);
  if (!store.msgs.length && hello)
    store.msgs.push({ name: store.name, is_user:false, is_name:true, send_date: +core.clock(), mes: hello });
  emit('loaded', store);
}
// A card's first line by the time of day: card.extensions.modu.greetings = { morning (05–11),
// noon (11–13), afternoon (13–18), evening (18–23), night (23–05) }; any one may be missing (noon falls back to afternoon).
function greetingFor(card, d){
  const g = card && card.extensions && card.extensions.modu && card.extensions.modu.greetings;
  if (!g || typeof g !== 'object') return '';
  const h = (d || new Date()).getHours(), k = h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 13 ? 'noon' : h >= 13 && h < 18 ? 'afternoon' : h >= 18 && h < 23 ? 'evening' : 'night';
  const line = g[k] || (k === 'noon' ? g.afternoon : '');
  return typeof line === 'string' ? line : '';
}

// --- Store: write back ---------------------------------------------------------------------
// opts.announce: also emit `message`, so an app's message (a 红包 card, his
// answer to it) shows in an open chat like one from send(). Without it, send() emits its own.
// ONE bound context for a companion, taken when a turn, a reach or an app's answer starts (companionOf, also as
// chatOf), and used for everything after the model's await. It holds his folder, his name, his records (records.bound),
// and the load it was taken in. live(): he is still, or again, the one open (then the ordinary paths run on the open
// store). gone(): he has been removed from her contacts (then nothing is written for him: no folder comes back).
// Away (neither): his chat.jsonl is read as it is NOW, the changed or new lines put in, every other line kept byte for
// byte (酒馆 lines as always); a companion kept in memory (a demo) gets it in his kept snapshot. His row in 聊天 takes his
// line as its last; nothing is drawn in the chat she has open (no `message` event).
// msg(m): the copy of her message m in his chat now (the same object while he is open in the same load; else found by
// who, time and words). put(m): her message's extra written onto that copy. append(m, opts): a message into his chat.
// update(pred, fn): fn on each of his messages pred takes. msgs(): his messages now (async).
const awayLocks = new Map();   // one away edit of a companion's chat at a time (two answers landing together: both kept)
// How many times each folder's chat.jsonl was written away (loadFromDir reads his chat again when it moved meanwhile)
const awayCount = new Map(), awayKey = d => d && typeof d.path === 'string' ? d.path : d;
// --- the lease: a prompt is built from the open store, so while one is being built for him the store is not
// swapped. hold() is taken when a turn or job is created and given back once its prompt is built (or it fails, or it is
// cancelled); it covers local reads only, never a model call. Each hold gives itself back after HOLD_MS, and an open waits
// at most OPEN_WAIT_MS for the holds of the companion it leaves: a stuck build can never block opening anyone.
const HOLD_MS = 2000, OPEN_WAIT_MS = 2000, holds = new Map();   // contact id → Set of holds
function takeHold(id){
  if (!id) return () => {};
  let done = false, res; const p = new Promise(r => { res = r; });
  const h = { p }, give = () => { if (done) return; done = true; clearTimeout(h.t); const s = holds.get(id); if (s){ s.delete(h); if (!s.size) holds.delete(id); } res(); };
  h.t = setTimeout(give, HOLD_MS);
  if (!holds.has(id)) holds.set(id, new Set());
  holds.get(id).add(h);
  return give;
}
const held = id => !!id && holds.has(String(id));
function holdsDone(id){
  const s = id && holds.get(String(id)); if (!s || !s.size) return Promise.resolve();
  let t; return Promise.race([Promise.all([...s].map(h => h.p)), new Promise(r => { t = setTimeout(r, OPEN_WAIT_MS); })]).finally(() => clearTimeout(t));
}
const openSeq = { n: 0 };   // openContact's count: the open asked for last wins
// Whose store this is, as a count that grows only when ANOTHER companion is loaded (his id, his folder,
// whether it is written): a reload or a restore of the same companion is not a switch; A, then B, then A again is two
let owners = 0, ownerKey = null;
core.listeners.add(ev => { if (ev !== 'loaded') return; const k = (core.currentId || '') + '|' + String(awayKey(store.dir) || '') + '|' + !!store.writable; if (k !== ownerKey){ ownerKey = k; owners++; } });
// requestMoved(o) → an Error (code 'moved', lease: true) when o.for is a handle (companionOf) that is no longer the very
// companion open since it was taken (same() false: she opened another, or he was removed); null when it still is, or when no
// `for` is passed (the caller is not bound: exactly as before). Every request that leaves for him checks it at the sink
const leaseMoved = () => Object.assign(new Error('她打开了别人，这次没有发出去'), { code: 'moved', lease: true });
function requestMoved(o){ const H = o && o.for; return H && typeof H.same === 'function' && !H.same() ? leaseMoved() : null; }
const sameMsg = a => b => !!b && !!a && b.is_user === a.is_user && b.send_date === a.send_date && b.mes === a.mes;
function companionOf(){
  const gen = core.storeGen, own = owners, id = core.currentId || '', name = store.name, writable = !!store.writable, dir = store.dir, meta = store.meta;
  const R = core.records.bound();
  const live = () => gen === core.storeGen || (!!id && id === core.currentId);
  const gone = () => !!id && !(core.contacts || []).some(c => c && c.id === id);
  // same(): no other companion loaded since (a reload of his own is not a switch; A, B, A is), and still in her contacts:
  // a prompt built now is his
  const same = () => own === owners && !gone() && (!id || id === (core.currentId || ''));
  let J = null;
  const snap = () => { const c = (core.contacts || []).find(x => x && x.id === id); return c && c.snap ? c.snap : null; };
  // away: his chat as raw lines and parsed messages; write(lines) puts it back (a changed line re-serialised, others as read)
  async function readAway(){
    if (!writable){ const s = snap(); return s ? { mem: s.msgs || (s.msgs = []) } : null; }
    let text = null; try { text = await readText(dir, 'chat.jsonl'); } catch { text = null; }
    const raw = String(text || '').split('\n').filter(l => l.trim()), head = raw.length ? raw[0] : JSON.stringify(Object.assign({ user_name:'You', character_name: name, create_date: Date.now() }, meta || {}));
    const rows = raw.slice(1).map(l => { let m = null; try { m = JSON.parse(l); } catch {} return { raw: l, m }; });
    return { head, rows };
  }
  async function writeAway(c){
    if (gone()) return false;   // removed meanwhile: never write his folder back into being
    if (c.mem) return true;     // a demo's snapshot was changed in place
    try { await writeFile(dir, 'chat.jsonl', [c.head, ...c.rows.map(r => r.raw)].join('\n') + '\n'); const k = awayKey(dir); awayCount.set(k, (awayCount.get(k) || 0) + 1); return true; }
    catch(e){ emit('error', chatUnsaved(storageError(e))); return false; }
  }
  const awayList = c => c.mem ? c.mem : c.rows.map(r => r.m).filter(Boolean);
  const one = fn => { const k = id || (dir && dir.path) || name; const p = (awayLocks.get(k) || Promise.resolve()).then(fn, fn); awayLocks.set(k, p.catch(() => {})); return p; };
  const self = {
    gen, id, name, writable, dir, records: R, live, gone, same,
    // his jobs (jobs.bound over his records): a follow-up booked for him lands in his folder whoever is open
    get jobs(){ return J || (J = core.jobs.bound(R)); },
    // the lease: → give(), called once his prompt is built (idempotent; it also gives itself back after HOLD_MS)
    hold(){ return takeHold(id); },
    async msgs(){ if (live()) return store.msgs; if (gone()) return []; const c = await readAway(); return c ? awayList(c) : []; },
    msg(m){ return live() ? (store.msgs.includes(m) ? m : store.msgs.find(sameMsg(m)) || null) : null; },
    async append(m, opts = {}){
      if (live()) return appendToChat(m, Object.assign({}, opts, { to: null }));
      if (gone()) return false;
      const ok = await one(async () => { const c = await readAway(); if (!c) return false;
        if (c.mem) c.mem.push(m); else c.rows.push({ raw: JSON.stringify(m), m });
        return writeAway(c); });
      const row = (core.contacts || []).find(x => x && x.id === id);
      if (ok && row && !m.is_user && !(core.chatCardKind && core.chatCardKind(m))){ row.last = m.mes; const d = core.msgDate(m); row.lastAt = d ? d.getTime() : Date.now(); core.saveContacts(); emit('contacts', core.contacts); }
      return ok;
    },
    async update(pred, fn){
      if (live()){ let n = 0; for (const m of store.msgs) if (pred(m)){ fn(m); n++; } if (n) await writeChat(); return n; }
      if (gone()) return 0;
      return one(async () => { const c = await readAway(); if (!c) return 0;
        let n = 0;
        if (c.mem){ for (const m of c.mem) if (pred(m)){ fn(m); n++; } return n; }
        for (const r of c.rows) if (r.m && pred(r.m)){ fn(r.m); r.raw = JSON.stringify(r.m); n++; }
        if (n) await writeAway(c);
        return n; });
    },
    async put(m){
      const same = sameMsg(m), ex = () => m.extra ? JSON.parse(JSON.stringify(m.extra)) : undefined;
      if (live()){ const c = store.msgs.includes(m) ? m : store.msgs.find(same); if (c && c !== m){ if (m.extra) c.extra = ex(); else delete c.extra; } await writeChat(); return !!c; }
      return (await self.update(same, x => { if (m.extra) x.extra = ex(); else delete x.extra; })) > 0;
    },
  };
  return Object.freeze(self);
}
const chatOf = companionOf;
const chatHere = b => !b || (typeof b.live === 'function' ? b.live() : true);
async function appendToChat(m, opts = {}){
  if (opts && opts.to && !chatHere(opts.to)) return opts.to.append(m, opts);
  store.msgs.push(m); core.updatePresence();
  const c = core.current(); if (c && !m.is_user){ core.touch(c); core.saveContacts(); emit('contacts', core.contacts); }
  await writeChat();
  if (opts && opts.announce) emit('message', m);
}
// a chat line that did not go in: the chat is still on her screen and the whole chat is written again with the next
// message, so she is told that (never the import's 再试一次: there is nothing to tap)
const chatUnsaved = e => e && e.code === 'storage-full' ? '聊天记录没存上：手机的存储空间不够了。清理一些空间后，下一条消息会把整段聊天再存一次'
  : '聊天记录这次没存上（手机的存储没有回应）。聊天还在屏幕上，下一条消息会把整段聊天再存一次；一直这样的话，请在 设置 › 问题报告 里发给我们';
async function writeChat(to){
  if (to && !chatHere(to)) return;   // away: his context writes his chat itself (companionOf)
  if (!store.writable) return;
  try {
    const meta = Object.assign({ user_name:'You', character_name: store.name, create_date: Date.now() }, store.meta || {});
    await writeFile(store.dir, 'chat.jsonl', [JSON.stringify(meta), ...store.msgs.map(x => JSON.stringify(x))].join('\n') + '\n');
  } catch(e){ emit('error', chatUnsaved(storageError(e))); }
}
// His folder and his contact row are taken when she sets it; she may open someone else while it is written
async function setAvatar(file){
  const H = companionOf(), dir = store.dir, writable = store.writable, c = core.current();
  if (writable){ const bytes = await file.arrayBuffer(); if (H.gone()) return; await writeFile(dir, 'avatar.png', bytes); }
  if (H.live()){ if (store.avatarURL && store.avatarURL.startsWith('blob:')) URL.revokeObjectURL(store.avatarURL); store.avatarURL = URL.createObjectURL(file); emit('avatar', store.avatarURL); }
  if (c){ c.avatar = await core.thumb(H.live() ? store.avatarURL : URL.createObjectURL(file)); if (!H.gone()){ await core.saveContacts(); emit('contacts', core.contacts); } }
}

// --- Records: one folder per record type, one JSON file per record ------------------------------
// A new kind of thing (a diary entry, a
// transfer, a moment) never goes into chat.jsonl: it is <type>/<id>.json in his folder, and the type is
// listed in manifest.json `records` (store 0.2). Old folders with no version and no `records` still
// load; the field is added the first time a record is written. With no folder (demo), records live in
// memory for the visit, one set per contact. Unknown types in a folder are never touched.
const STORE_FORMAT = 'modu-xiaoshouji-store/0.2';

// --- Persona assembly --------------------------------------------------------------------
// Order borrowed from 酒馆's chat-completion defaults: system prompt (card or a plain default),
// description, personality, scenario, example dialogue; then the recent history. Works with no card.
// His pronoun, first found: the note beside the card (she chose it, or the import asked), his params
// (character.pronouns, a card set's own), the card's own extensions.modu.pronouns (an older card.json, or a card
// that names it), then the default from setDefaults.
function pronouns(){
  const pf = core.paramsFile ? core.paramsFile() : null;
  const p = (store.pronounNote && store.pronounNote.pronouns) || (pf && pf.character && pf.character.pronouns) ||
    store.card && store.card.extensions && store.card.extensions.modu && store.card.extensions.modu.pronouns || core.defaults.pronouns || '';
  return { raw:p, en: /^she/i.test(p) ? 'she/her' : /^he/i.test(p) ? 'he/him' : 'they/them', zh: /^she/i.test(p) ? '她' : /^he/i.test(p) ? '他' : 'TA' };
}

Object.assign(core, { buildStoreFiles, saveImport, saveImportLocked, folderName, SAVING, savingNote, saveLock, keepStorage, loadStaged, setPronouns, resetStore, loadFromDir, loadDemo,
  greetingFor, appendToChat, writeChat, chatOf, companionOf, chatHere, openSeq, requestMoved, held, holdsDone, HOLD_MS, OPEN_WAIT_MS, sameMsg, setAvatar, STORE_FORMAT, pronouns, PRONOUNS_NOTE, PRONOUNS_CARD, keepCardPronoun });
})(globalThis[Symbol.for('modu.core')]);
// app/core/contacts.js: contacts: every companion this browser knows, switching between them, first run.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, env, hostFetch, msgDate, storage, storageError, saveFailure, kvSet, kvGet, VDir, phoneRoot, stageImport, saveImport, resetStore,
  loadFromDir, readText, SAVING, savingNote, saveLock, parseChat } = core;

// --- Contacts: every companion this browser knows, newest first ----------------------------------
// Kept in IndexedDB as {id, name, where: 'folder' | 'phone' | 'demo', dir (a folder handle) | vpath,
// last, lastAt, avatar (a small picture)}. Demo contacts live only while the page is open.
core.contacts = []; core.currentId = null; core.ephemeral = false;
async function loadContacts(){
  if (core.ephemeral) return core.contacts;
  // a list the browser could not read (Safari's "connection lost") is tried once more; if it still fails, the
  // page works with nobody listed and NOTHING is written over her list or done to her folders this visit (unread)
  const read = async () => {
    for (let i = 0; i < 2; i++){
      try { const list = (await kvGet('contacts')) || [], cur = (await kvGet('currentId')) || null; core.contacts = list; core.currentId = cur; unread = false; return true; }
      catch(e){ console.error('contacts:', e); }
    }
    unread = true; core.contacts = [];
    return false;
  };
  // recovery reads and writes the list itself; every call (two at once too) then reads the list it left
  // then a removal a reload cut off (替换's old one) is finished, once the new companion is in
  if (!recovering) recovering = read().then(ok => ok ? recoverSaves().then(async back => { await finishRemovals(); return back; }) : []).catch(e => console.error('recover:', e));
  await recovering;
  await read();
  await markMissing();
  return core.contacts;
}
// A contact in the in-browser folder with neither card nor chat there: said on his row (filesMissing, for this visit, never
// saved) and when she taps him. Her list is not changed: a companion leaves only on her own yes.
async function markMissing(){
  if (unread) return;
  let has; try { has = new Set((await storage().keys('vfs', 'modu/')).map(String)); } catch(e){ console.error(e); return; }
  for (const c of core.contacts) if (c.where === 'phone' && c.vpath) c.filesMissing = !has.has(c.vpath + '/card.json') && !has.has(c.vpath + '/chat.jsonl');
}
let unread = false;   // true after her list could not be read: saveContacts writes nothing over it until a read works
// Once a visit, before anyone reads the contacts: a save a closed tab cut off is never left hidden.
// In the in-browser folder, a companion's folder that is not in her contacts is
//   - removed only when its save did not finish (SAVING says anything but 'saved'), or when it holds neither a card nor
//     a chat (nothing she could open);
//   - else given back as a contact: a finished save, and any folder with a card.json or a chat.jsonl in it, manifest or
//     not (a folder brought from a computer has none; one written over by another tab's list; a manifest that does not
//     parse is no reason). Her companions are her data: what she could open is never deleted.
// One she forgot without deleting (removeContact(id) with no files) is left alone. Nothing is done while another tab
// of hers is saving (saveLock), or when her list or the forgotten list could not be read. → given back.
let recovering = null;
async function recoverSaves(){
  const back = [];
  await saveLock(async free => {
    if (!free) return;
    const keys = (await storage().keys('vfs', 'modu/')).map(String).filter(k => k.startsWith('modu/'));
    const has = new Set(keys), tops = [...new Set(keys.map(k => k.split('/')[1]))];
    let forgot; try { forgot = new Set((await kvGet('forgotten')) || []); } catch(e){ console.error('forgotten:', e); return; }
    let changed = false;
    for (const n of tops){
      const path = 'modu/' + n, dir = new VDir(path);
      if (forgot.has(path) || core.contacts.some(c => c.vpath && c.vpath.startsWith(path + '/'))) continue;
      const mine = core.contacts.find(c => c.vpath === path);
      const note = has.has(path + '/' + SAVING) ? await savingNote(dir) : null;
      if (mine){ if (note && note.state === 'saved'){ try { await dir.removeEntry(SAVING); } catch {} } continue; }
      const cardT = has.has(path + '/card.json') ? await readText(dir, 'card.json') : null;
      const chatT = has.has(path + '/chat.jsonl') ? await readText(dir, 'chat.jsonl') : null;
      const something = !!((cardT && cardT.trim()) || (chatT && chatT.trim()));
      // the browser's own storage with no Web Locks (iOS before 15.4): another tab may be saving this very
      // folder, so an unfinished save only minutes old is left for that tab (the next save of the name, or a later start,
      // clears it if it was cut off). A host's storage (one app, no tabs) clears it at once.
      if (note && note.state !== 'saved' && tabsUnlocked() && !(now() - (Number(note.at) || 0) > YOUNG_SAVE)) continue;
      if ((note && note.state !== 'saved') || !something){
        try { await phoneRoot().removeEntry(n, { recursive:true }); } catch(e){ console.error(e); }
        continue;
      }
      let name = '';
      try { const cj = JSON.parse(cardT || 'null'); name = cj && cj.data && cj.data.name || ''; } catch {}
      if (!name){ try { name = JSON.parse(await readText(dir, 'manifest.json') || 'null').name || ''; } catch {} }
      if (!name){ try { name = parseChat(chatT || '').meta.character_name || ''; } catch {} }
      const c = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), where:'phone', vpath: path, name: name || n, avatar:'' };
      core.contacts.push(c); back.push(c); changed = true;
    }
    if (changed){
      await saveContacts(); emit('contacts', core.contacts);
      // the save note goes only once the list that holds him is kept (a full phone may have refused it: next start again)
      let kept = []; try { kept = ((await kvGet('contacts')) || []).map(c => c.vpath); } catch {}
      for (const c of back) if (kept.includes(c.vpath)){ try { await new VDir(c.vpath).removeEntry(SAVING); } catch {} }
    }
  }, { ifAvailable: true });
  return back;
}
const YOUNG_SAVE = 10 * 60 * 1000;
const tabsUnlocked = () => storage().kind === 'indexeddb' && !(typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request);
const now = () => core.now().getTime();
// --- A removal that waits for a save -------------------------------------------------------------------------------
// planRemoval(name, [{ id }]) keeps in her kv ('removeAfter' { v, writer, rev, at, name, before, remove }) who goes
// once a companion called `name` that was not here before is in her contacts; planRemoval(null) forgets it. finishRemovals()
// does it then (saveImport right after its save; loadContacts at the next start, when a reload cut in): a new companion
// listed → each one goes (never one she has open; at the next start, one that was open hands that place to the new one);
// none → nothing is removed. Either way the note goes. An entry marked ifUnused, which a plan an older build saved may
// still hold, was never her yes: it stays.
// an ephemeral core (a host's, a test's) keeps the plan for this run only
let planHere = null;
async function planRemoval(name, remove){
  if (name === null){ planHere = null; if (core.ephemeral) return; try { await storage().del('kv', ['removeAfter']); } catch(e){ console.error(e); } return; }
  const before = core.contacts.flatMap(c => [c.id].concat(c.vpath ? [c.vpath] : []));
  const p = { v: 1, writer: 'core', rev: 1, at: now(), name: String(name), before, remove };
  if (core.ephemeral) { planHere = p; return; }
  await kvSet('removeAfter', p);
}
async function finishRemovals(){
  let p = planHere; if (!p && !core.ephemeral){ try { p = await kvGet('removeAfter'); } catch(e){ console.error(e); return; } }
  if (!p || !Array.isArray(p.remove)) return;
  const before = new Set(p.before || []);
  const arrived = core.contacts.find(c => c.name === p.name && !before.has(c.id) && !(c.vpath && before.has(c.vpath)));
  if (arrived) for (const x of p.remove){
    const c = core.contacts.find(y => y.id === x.id);
    if (!c || (c.id === core.currentId && store.name)) continue;
    if (x.ifUnused) continue;
    if (c.id === core.currentId) core.currentId = arrived.id;
    try { await removeContact(c.id, { files: true }); } catch(e){ console.error(e); }
  }
  await planRemoval(null);
}
// she has written to him (a message of hers in his chat)
async function usedBy(c){
  let msgs = c.id === core.currentId && store.name ? store.msgs : null;
  if (!msgs && c.vpath){ try { msgs = parseChat(await readText(new VDir(c.vpath), 'chat.jsonl') || '').msgs; } catch { msgs = []; } }
  return (msgs || []).some(m => m && m.is_user);
}
// → false when the list could not be kept. Said once, not at every message; a save it failed for has its folder and
// its note, so the next start gives him back (recoverSaves).
let listRefused = false;
async function saveContacts(){
  if (core.ephemeral || unread) return true;
  try {
    await kvSet('contacts', core.contacts.filter(c => c.where !== 'demo').map(c => { const o = Object.assign({}, c); delete o.snap; delete o.filesMissing; return o; }));
    await kvSet('currentId', core.currentId);
    listRefused = false; return true;
  } catch(e){
    console.error(e);
    if (!listRefused){ listRefused = true; emit('error', '联系人名单没存上，下次打开时会再放回去：' + saveFailure(storageError(e, 'list'))); }
    return false;
  }
}
// a contact's small picture: the host's own (setEnv thumb), else a canvas; with no document (a backend), none
// a tall picture is cut toward its top (where the face is), as the round .av shows it (center 22%)
function thumb(url){
  if (env.thumb) return Promise.resolve().then(() => env.thumb(url)).then(s => String(s || ''), () => '');
  return new Promise(res => {
    if (!url || typeof Image === 'undefined' || typeof document === 'undefined') return res('');
    const img = new Image();
    img.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 96; const k = Math.max(96 / img.width, 96 / img.height); c.getContext('2d').drawImage(img, (96 - img.width * k) / 2, (96 - img.height * k) * 0.22, img.width * k, img.height * k); res(c.toDataURL('image/jpeg', .85)); } catch { res(''); } };
    img.onerror = () => res(''); img.src = url;
  });
}
async function sameDir(a, b){ try { return !!(a && b && a.isSameEntry && await a.isSameEntry(b)); } catch { return false; } }
// from the end, without a copy of the whole chat for every message of his
function touch(c){ let last = null; for (let i = store.msgs.length - 1; i >= 0 && !last; i--){ const m = store.msgs[i]; if (m && !m.is_user && !core.chatCardKind(m)) last = m; } if (last){ c.last = last.mes; const d = msgDate(last); c.lastAt = d ? d.getTime() : Date.now(); } }
// A demo contact lives only in memory: keep a copy of him before another companion takes the screen.
function stash(){ const was = current(); if (was && was.where === 'demo' && store.name) was.snap = Object.assign({}, store); }
function current(){ return core.contacts.find(c => c.id === core.currentId) || null; }
// Called after a companion is loaded: find or add his contact, put him first, remember him as current.
async function register(where){
  let c = null;
  for (const x of core.contacts){
    if (where.where === 'phone' && x.vpath === where.vpath) c = x;
    else if (where.where === 'folder' && x.where === 'folder' && await sameDir(x.dir, where.dir)) c = x;
    // a demo companion staged again (a second tap on 开始聊天, the page staging him again) is the
    // same contact, never a second copy that drifts apart from the first
    else if (where.where === 'demo' && x.where === 'demo' && x.name === store.name) c = x;
    if (c) break;
  }
  if (!c) { c = Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }, where); core.contacts.unshift(c); }
  c.name = store.name; c.avatar = (await thumb(store.avatarURL)) || c.avatar || '';
  touch(c); core.currentId = c.id;
  core.contacts = [c].concat(core.contacts.filter(x => x !== c));
  await saveContacts(); emit('contacts', core.contacts);
  return c;
}
// Add a companion to her contacts without opening him (a save that finished while she was with someone else);
// the open companion and currentId stay. → true once the list is kept (read back for the in-browser folder).
async function addContact(where, name){
  if (core.contacts.some(x => (where.vpath && x.vpath === where.vpath))) return true;
  for (const x of core.contacts) if (where.where === 'folder' && x.where === 'folder' && await sameDir(x.dir, where.dir)) return true;
  const c = Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name || ''), avatar:'' }, where);
  core.contacts.push(c);
  await saveContacts(); emit('contacts', core.contacts);
  if (where.where !== 'phone' || core.ephemeral) return true;
  try { return ((await kvGet('contacts')) || []).some(x => x.vpath === where.vpath); } catch { return false; }
}
// Switch to another contact. A folder on a computer may need her one click to allow it again.
async function openContact(id){
  const c = core.contacts.find(x => x.id === id); if (!c) return false;
  const seq = ++core.openSeq.n; core.openSeq.id = id;   // The open asked for last wins (an earlier one for someone else gives way)
  if (c.id === core.currentId && store.name) return true;
  if (c.where === 'demo' && core.held(core.currentId)){ await core.holdsDone(core.currentId); if (seq !== core.openSeq.n && core.openSeq.id !== id) return false; }
  stash();
  if (c.where === 'demo'){ if (!c.snap) return false; resetStore(); Object.assign(store, c.snap); core.currentId = c.id; emit('loaded', store); return true; }
  const dir = c.where === 'phone' ? new VDir(c.vpath) : c.dir;
  if (c.where === 'folder' && (await dir.queryPermission({ mode:'readwrite' })) !== 'granted' && (await dir.requestPermission({ mode:'readwrite' })) !== 'granted') return false;
  try { await loadFromDir(dir, { seq, id }); }
  catch(e){
    if (e && e.code === 'superseded') return false;
    if (c.where !== 'phone' || (e && e.code) !== 'no-companion') throw e;
    c.filesMissing = true; emit('contacts', core.contacts);
    throw Object.assign(new Error(`${c.name}的资料不在这部手机上了，打不开。有备份的话可以从备份恢复；也可以长按把这一行删掉`), { code: 'files-missing', cause: e });
  }
  return true;
}
async function canOpenWithoutAsking(c){
  if (!c) return false; if (c.where === 'phone') return true; if (c.where !== 'folder') return false;
  try { return (await c.dir.queryPermission({ mode:'readwrite' })) === 'granted'; } catch { return false; }
}
// removeContact(id) forgets him and leaves his folder; removeContact(id, {files:true}) also
// deletes his folder when it lives in this browser (where 'phone'). A folder on her computer is never deleted.
async function removeContact(id, opts = {}){
  const c = core.contacts.find(x => x.id === id);
  if (c && opts && opts.files && c.where === 'phone' && c.vpath){
    const at = c.vpath.lastIndexOf('/');
    try { await new VDir(c.vpath.slice(0, at)).removeEntry(c.vpath.slice(at + 1), { recursive:true }); }
    catch(e){ console.error(e); try { const f = (await kvGet('forgotten')) || []; if (!f.includes(c.vpath)) await kvSet('forgotten', f.concat(c.vpath)); } catch {} }   // not removed: at least never back
  } else if (c && c.where === 'phone' && c.vpath && !core.ephemeral){
    // forgotten, his folder kept: remembered, so recoverSaves never gives him back
    try { const f = (await kvGet('forgotten')) || []; if (!f.includes(c.vpath)) await kvSet('forgotten', f.concat(c.vpath)); } catch(e){ console.error(e); }
  }
  core.contacts = core.contacts.filter(x => x.id !== id);
  // with {files:true} he also leaves the screen (the store is emptied, then 'loaded'); without it, he stays on it
  if (core.currentId === id){ core.currentId = null; if (opts && opts.files){ resetStore(); emit('loaded', store); } }
  await saveContacts(); emit('contacts', core.contacts);
}

// --- First run: a fresh install finds the default companion char in 聊天 ---------------------------------
// Only a browser that has never held a companion gets him: no contacts and nothing in the in-browser folder.
// The answer is remembered (kv 'firstRun'), so an existing user never sees him forced in, and deleting him
// never brings him back. The demo (ephemeral) never seeds.
// char_zh.png in Chinese mode, char_en.png with { lang:'en' }.
const FIRST_COMPANION = { zh: 'char_zh.png', en: 'char_en.png' };
// a first run that failed leaves its reason in core.firstRunError ('' when it did not fail) and the line to copy in
// core.firstRunDetail, so the phone can say it instead of opening with nobody and no word why
core.firstRunError = ''; core.firstRunDetail = '';
// somebody she could open in the in-browser folder. A folder with no card and no chat, or one a failed save left (not
// 'saved'), is nobody: counting it wrote the firstRun note and left a phone empty for good
async function someoneInFolder(){
  const keys = (await storage().keys('vfs', 'modu/')).map(String).filter(k => k.startsWith('modu/')), has = new Set(keys);
  for (const n of new Set(keys.map(k => k.split('/')[1]))){
    const path = 'modu/' + n;
    if (!has.has(path + '/card.json') && !has.has(path + '/chat.jsonl')) continue;
    const note = has.has(path + '/' + SAVING) ? await savingNote(new VDir(path)) : null;
    if (!note || note.state === 'saved') return true;
  }
  return false;
}
async function firstRun(base = '../samples/', { lang = 'zh' } = {}){
  const first = FIRST_COMPANION[lang] || FIRST_COMPANION.zh;
  if (core.ephemeral) return null;
  core.firstRunError = ''; core.firstRunDetail = '';
  try {
    { const note = await kvGet('firstRun'); if (note){ await newSeedPicture(base, note); return null; } }
    await loadContacts();
    const someone = async () => core.contacts.length || ((await kvGet('contacts')) || []).length || await someoneInFolder();
    if (await someone()){
      // the default companion saved, then the tab closed before this note: he is still the one firstRun seeded
      let seeded = null;
      for (const c of core.contacts) if (!seeded && c.where === 'phone' && c.vpath){ try { if (JSON.parse(await readText(new VDir(c.vpath), 'manifest.json') || 'null').seeded) seeded = c; } catch {} }
      await kvSet('firstRun', seeded ? { at: core.now().getTime(), seeded: seeded.name, id: seeded.id } : { at: core.now().getTime(), seeded:'' }); return null;
    }
    const r = await hostFetch(base + first); if (!r.ok) throw Object.assign(new Error(r.status), { step: 'fetch', file: first });
    const st = await stageImport([new File([await r.blob()], first, { type:'image/png' })]);
    st.seeded = true;   // put here by Modu, not brought by her: no "he just arrived" (seam presence)
    // looked at again inside the save lock, so a companion she is moving in at this moment (another tab, or 搬家
    // before the phone finished starting) comes first and char is not seeded beside him
    const seeded = await saveLock(async () => {
      if (await kvGet('firstRun') || await someone()){ if (!(await kvGet('firstRun'))) await kvSet('firstRun', { at: core.now().getTime(), seeded:'' }); return false; }
      if (await saveWaiting()) return false;   // she is moving one in right now: no note, so a failed move gets char next time
      await core.saveImportLocked(st, phoneRoot());   // core-only: this caller already holds the save lock
      await kvSet('firstRun', { at: core.now().getTime(), seeded: st.name, id: (current() || {}).id || '' });
      return true;
    });
    return seeded ? current() : null;
  } catch(e){ console.error('first run:', e); core.firstRunError = String((e && (e.message || e.name)) || e || '?').slice(0, 200); core.firstRunDetail = saveFailure(e); return null; }   // tried again next time
}
// The default companion's old picture (a flat dark cap, read as a 锅盖头) was seeded once, so a phone that has
// him keeps it. Once, at a later firstRun: the companion firstRun seeded, still in her in-browser folder, whose picture is
// still the old default (card.png's bytes match one of these SHA-256 hashes, and no avatar.png of hers beside it), gets the
// new default as avatar.png (card.png itself is never touched) and a new small copy in 聊天. A picture she chose is never
// touched. Remembered in the firstRun note (picture: 2), so it is looked at once.
const OLD_SEED_PICTURES = { e9ec564abc82f2f1931e87bfefd8bdca6336b6022be07a63a47323fcb0bec24b: 'char_zh.png', ffd02138b60bb54bc0d545b6ca129a05a3b15ccdfe842eda84b54b7b7ed96f37: 'char_en.png' };
async function newSeedPicture(base, note){
  if (!note || !note.seeded || note.picture >= 2) return;
  const done = () => kvSet('firstRun', Object.assign({}, note, { picture: 2 }));
  try {
    if (!core.contacts.length) await loadContacts();
    const c = core.contacts.find(x => note.id ? x.id === note.id : x.where === 'phone' && x.name === note.seeded);
    if (!c || c.where !== 'phone' || !c.vpath) return done();
    const dir = new VDir(c.vpath);
    if (!(JSON.parse(await readText(dir, 'manifest.json') || 'null') || {}).seeded || await core.readBlob(dir, 'avatar.png')) return done();
    const card = await core.readBlob(dir, 'card.png'), subtle = globalThis.crypto && globalThis.crypto.subtle;
    if (!card || !subtle) return;   // no way to tell here (a page not on https): looked at again next time
    const hash = [...new Uint8Array(await subtle.digest('SHA-256', await card.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
    const file = OLD_SEED_PICTURES[hash]; if (!file) return done();   // not the old default: hers, or already new
    const r = await hostFetch(base + file); if (!r.ok) return;   // tried again next time
    const pic = await r.blob();
    await core.writeFile(dir, 'avatar.png', await pic.arrayBuffer());
    const url = URL.createObjectURL(pic);
    c.avatar = (await thumb(url)) || c.avatar;
    if (core.currentId === c.id && store.dir && store.dir.path === c.vpath){ if (store.avatarURL && store.avatarURL.startsWith('blob:')) URL.revokeObjectURL(store.avatarURL); store.avatarURL = url; emit('avatar', url); }
    else URL.revokeObjectURL(url);
    await saveContacts(); emit('contacts', core.contacts);
    await done();
  } catch(e){ console.error('new default picture:', e); }
}
// another save is waiting for the save lock (her own companion, moving in at this very moment)
async function saveWaiting(){
  const L = typeof navigator !== 'undefined' && navigator.locks;
  try { return !!(L && L.query && (await L.query()).pending.some(x => x.name === 'modu-save')); } catch { return false; }
}
// The default companion once she moves her own in. → { id, name, used } while the one firstRun seeded is still
// here, else null. `used`: she has written to him (a message of hers in his chat). The page leaves an unused one in 聊天
// and asks (as deleting a contact does) when she used him. firstCompanion({ keep: true }) is her answer "keep him":
// remembered (kv 'firstRun'), so he is not asked about again.
async function firstCompanion(o = {}){
  let note = null; try { note = await kvGet('firstRun'); } catch {}
  if (!note || !note.seeded || note.kept) return null;
  if (o && o.keep){ await kvSet('firstRun', Object.assign({}, note, { kept: true })); return null; }
  const c = core.contacts.find(x => note.id ? x.id === note.id : x.where === 'phone' && x.name === note.seeded && String(x.vpath || '').endsWith('/' + note.seeded));
  if (!c) return null;
  return { id: c.id, name: c.name, used: await usedBy(c) };
}

Object.assign(core, { loadContacts, saveContacts, thumb, touch, stash, current, register, openContact,
  canOpenWithoutAsking, removeContact, firstRun, firstCompanion, recoverSaves, addContact, planRemoval, finishRemovals,
  isUnread: () => unread });
})(globalThis[Symbol.for('modu.core')]);
// app/core/records.js: records: one folder per record type, one JSON file per record, for every app.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, clone, isoDay, now, writeFile, readText, STORE_FORMAT } = core;

const RECORD_TYPE = /^[a-z][a-z0-9-]{0,31}$/, RECORD_ID = /^[A-Za-z0-9_-]{1,64}$/;
const RESERVED_TYPES = ['memory'];
const memRecords = new Map();   // contact id → Map(type → Map(id → record)), for stores that are not writable
function checkType(type){
  if (typeof type !== 'string' || !RECORD_TYPE.test(type) || RESERVED_TYPES.includes(type)) throw new Error(`记录类型「${type}」无法使用`);
}
function checkId(id){ if (typeof id !== 'string' || !RECORD_ID.test(id)) throw new Error(`记录编号「${id}」无法使用`); }
// One record API for every store: `side()` says, at the moment of each call, which store
// it is: { owner, writable, dir, mem() (type → Map(id → record), for a store kept in memory), format, fill(man) }.
// His folder (`records`) and her phone (`myRecords`, below) are the same code over a different side.
function makeRecords(side){
  const memType = (s, type) => { const m = s.mem(); if (!m.has(type)) m.set(type, new Map()); return m.get(type); };
  const recDir = async (s, type, create) => { try { return await s.dir.getDirectoryHandle(type, { create:!!create }); } catch { return null; } };
  async function registerRecordType(s, type, app){
    let man = {};
    try { man = JSON.parse(await readText(s.dir, 'manifest.json') || '{}') || {}; } catch { man = {}; }
    if (man.records && man.records[type]) return;
    gone(s);   // Removed while his manifest was read: never write it back (his folder would come back)
    man.records = Object.assign({}, man.records, { [type]: { app: app || type, v: 1 } });
    man.store = s.format;
    s.fill(man);
    await writeFile(s.dir, 'manifest.json', JSON.stringify(man, null, 2));
  }
  // his store's events are { type, id, op }; her store's carry owner: 'her'
  const said = (s, d) => emit('records', s.owner === 'her' ? Object.assign(d, { owner:'her' }) : d);
  // A write is made in the folder that was open when the call was made (`s`, taken once at its start). If she has opened
  // someone else since, it still goes into that companion's own folder, never the one open now; if he has been removed
  // from her contacts meanwhile (his folder may be gone), nothing is written and the call throws code 'moved'
  function gone(s){
    if (s.owner !== 'him' || s.who == null || s.who === (core.currentId || '')) return;
    if (!(core.contacts || []).some(c => c && c.id === s.who)){ const e = new Error('他已经不在联系人里了，这条没有写下'); e.code = 'moved'; throw e; }
  }
  async function getIn(s, type, id){
    checkType(type); checkId(id);
    if (!s.writable){ const r = memType(s, type).get(id); return r ? clone(r) : null; }
    const d = await recDir(s, type); if (!d) return null;
    try { return JSON.parse(await (await (await d.getFileHandle(id + '.json')).getFile()).text()); } catch { return null; }
  }
  async function putIn(s, type, rec, opts = {}){
    checkType(type);
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) throw new Error('记录必须是一个对象');
    const at = Number(rec.at) || now().getTime();
    const r = Object.assign({}, clone(rec), { type, v: rec.v || 1, id: rec.id || (at.toString(36) + Math.random().toString(36).slice(2, 6)), at });
    if (!r.date) r.date = isoDay(new Date(at));
    checkId(r.id);
    gone(s);
    if (s.writable){
      const d = await recDir(s, type, true);
      gone(s);   // Removed while his folder was found: nothing written
      await writeFile(d, r.id + '.json', JSON.stringify(r, null, 2));
      await registerRecordType(s, type, opts.app);
    } else memType(s, type).set(r.id, clone(r));
    said(s, { type, id: r.id, op:'put' });
    return r;
  }
  async function removeIn(s, type, id){
    checkType(type); checkId(id);
    gone(s);
    if (s.writable){ const d = await recDir(s, type); if (d) { try { await d.removeEntry(id + '.json'); } catch(e){ if (e.name !== 'NotFoundError') throw e; } } }
    else memType(s, type).delete(id);
    said(s, { type, id, op:'remove' });
  }
  async function commitIn(s, type, rec, opts = {}){
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) throw new Error('记录必须是一个对象');
    const writer = String(opts.writer || rec.writer || '');
    if (!writer) throw new Error('记录需要写入者 (writer)');
    const old = rec.id ? await getIn(s, type, String(rec.id)) : null, was = old ? Number(old.rev) || 0 : 0;
    const rev = rec.rev != null ? Number(rec.rev) : was + 1;
    if (!(rev > was)) return { ok: false, record: old };
    return { ok: true, record: await putIn(s, type, Object.assign({}, rec, { v: rec.v || 1, writer, rev }), opts) };
  }
  // the inner call's own promise, with no async wrapper of its own: the same number of steps as before the split, so the
  // order of writes against other work is as it was (a check's timing, and every app's, unchanged)
  const call = f => { try { return f(); } catch(e){ return Promise.reject(e); } };
  const api = {
    // → record[] sorted by `at` (oldest first). A file that is not valid JSON is skipped, never fatal.
    async list(type){
      checkType(type); const s = side();
      if (!s.writable) return [...memType(s, type).values()].map(clone).sort((a, b) => (a.at || 0) - (b.at || 0));
      const d = await recDir(s, type); if (!d) return [];
      const out = [];
      for await (const [n, h] of d.entries()){
        if (h.kind !== 'file' || !n.endsWith('.json')) continue;
        try { const r = JSON.parse(await (await h.getFile()).text()); if (r && typeof r === 'object') out.push(r); } catch {}
      }
      return out.sort((a, b) => (a.at || 0) - (b.at || 0));
    },
    get(type, id){ return call(() => getIn(side(), type, id)); },
    // Fills type, v, id, at and date if missing; writes <type>/<id>.json when writable. opts.app names the
    // app that owns the type (manifest `records`), default the type itself.
    put(type, rec, opts = {}){ return call(() => putIn(side(), type, rec, opts)); },
    remove(type, id){ return call(() => removeIn(side(), type, id)); },
    // The record header: { v, writer, rev, at } on every new record. commit writes `rec` as the next
    // revision of what is stored: rev = the stored rev + 1 unless given; a rec whose rev is not above the stored
    // one lost a race (two writers read the same rev), so the first writer wins and nothing is written.
    // → { ok, record } (record: what is stored now). opts: { writer (required: 'core', 'life', 'her', an app's id,
    // 'model', 'calibration', 'hand'), app? }. The read and the write are in one folder: the one open when commit was
    // called, never the one open when the write lands.
    commit(type, rec, opts = {}){ return call(() => commitIn(side(), type, rec, opts)); },
    // → the same record API bound to the folder open now (his: the companion open now), for a write that is queued or
    // made after an await: it reads and writes that companion's own folder whoever is open when it runs (see gone)
    bound(){ const s = side(); return makeRecords(() => s); },
    // → whose folder a call made now reaches: his contact id ('' with none open), null for her own phone
    get companion(){ const s = side(); return s.owner === 'him' ? String(s.who || '') : null; },
    // → the record types this store has: those in manifest `records` plus folders holding .json files.
    async types(){
      const s = side();
      if (!s.writable){ const m = s.mem(); return [...m.keys()].filter(t => m.get(t).size).sort(); }
      const out = new Set();
      try { Object.keys(JSON.parse(await readText(s.dir, 'manifest.json') || '{}').records || {}).forEach(t => out.add(t)); } catch {}
      for await (const [n, h] of s.dir.entries()){
        if (h.kind !== 'directory' || !RECORD_TYPE.test(n) || RESERVED_TYPES.includes(n)) continue;
        for await (const [f] of h.entries()) if (f.endsWith('.json')) { out.add(n); break; }
      }
      return [...out].sort();
    },
  };
  return api;
}
// His folder: the companion open when the call is made (in memory per contact when he has no folder). Everything the
// side says is taken at that moment (who, the folder, the in-memory map, his name for the manifest), so a call that
// lands after she opened someone else never reaches the other's folder
const records = makeRecords(() => {
  const who = core.currentId || '', name = store.name;
  return { owner:'him', who, writable: store.writable, dir: store.dir, format: STORE_FORMAT,
    mem: () => { if (!memRecords.has(who)) memRecords.set(who, new Map()); return memRecords.get(who); },
    fill: man => { if (!man.name) man.name = name; } };
});
Object.assign(core, { RECORD_TYPE, RESERVED_TYPES, makeRecords, records });
})(globalThis[Symbol.for('modu.core')]);
// app/core/her-store.js: her phone: the user's own store beside his folders, the same record API, her backup.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { readText, VDir, RESERVED_TYPES, makeRecords, emit, store } = core;

// --- Her phone: the user's own store, beside his folders ---
// What is on HER phone (her 日历, her 清单, her own 朋友圈 posts) is hers, not any companion's: it lives here,
// once, whoever is open, and survives adding or switching companions. Same record API as `records`. Kept in
// this browser (the in-browser folder `modu-her`, beside `modu/<his name>`), or in memory for the visit when
// the core is ephemeral (the demo, tests). A companion never reads it: the core puts none of it in his prompt.
// He knows something of hers only through a knowledge path (shareWith, below).
const MY_ROOT = 'modu-her', MY_FORMAT = 'modu-her-store/0.1';
const myMem = new Map();
const mySide = () => ({ owner:'her', writable: !core.ephemeral, dir: new VDir(MY_ROOT), format: MY_FORMAT, mem: () => myMem, fill: man => { man.owner = 'her'; } });
const myRecords = makeRecords(mySide);
function myStoreInfo(){ return { owner:'her', where: core.ephemeral ? 'memory' : 'phone', format: MY_FORMAT }; }
// → Promise<{ path: text }>: her store as files (manifest.json, <type>/<id>.json), for the backup
async function myStoreFiles(){
  const out = {}, s = mySide(), man = { store: MY_FORMAT, owner:'her', records:{} };
  if (s.writable){
    const t = await readText(s.dir, 'manifest.json'); if (t) out['manifest.json'] = t;
    for (const type of await myRecords.types()){
      let d = null; try { d = await s.dir.getDirectoryHandle(type); } catch {}
      if (d) for await (const [n, h] of d.entries()) if (h.kind === 'file' && n.endsWith('.json')) out[type + '/' + n] = await (await h.getFile()).text();
    }
  } else {
    for (const [type, m] of myMem) if (m.size){ man.records[type] = { app: type, v: 1 }; for (const [id, r] of m) out[type + '/' + id + '.json'] = JSON.stringify(r, null, 2); }
  }
  if (Object.keys(out).length && !out['manifest.json']) out['manifest.json'] = JSON.stringify(man, null, 2);
  return out;
}
// { path: text } (as myStoreFiles gives) → Promise<{ added, kept }>. A record she already has (same type and
// id) is kept as it is on her phone now: a backup never writes over her phone.
async function restoreMyStore(files = {}){
  let man = {}; try { man = JSON.parse(files['manifest.json'] || '{}') || {}; } catch {}
  let added = 0, kept = 0, profileBack = false;
  for (const [p, text] of Object.entries(files || {})){
    const m = /^([a-z][a-z0-9-]{0,31})\/([A-Za-z0-9_-]{1,64})\.json$/.exec(p); if (!m || RESERVED_TYPES.includes(m[1])) continue;
    let r = null; try { r = JSON.parse(typeof text === 'string' ? text : new TextDecoder().decode(text)); } catch {}
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    if (await myRecords.get(m[1], m[2])) { kept++; continue; }
    await myRecords.put(m[1], Object.assign(r, { id: m[2] }), { app: man.records && man.records[m[1]] && man.records[m[1]].app });
    added++; if (p === PROFILE.join('/') + '.json') profileBack = true;
  }
  // her name, picture and pronoun from the backup apply at once, not after a reload (read through
  // tidyProfile like any other: a hostile picture in a backup is dropped)
  if (profileBack) await loadHerProfile();
  return { added, kept };
}

// --- Her own name, picture and pronoun: one record in her store, profile/me ---------------------------
// { name, avatar (a small picture, a data: address), pronouns ('she/her' | 'he/him' | 'they/them') }. Hers, on her phone,
// whoever is open (and in her backup with the rest of her store); never in his folder. Her name is the one his prompt
// uses for her (userName); her pronoun is the one he uses for her (context.js herPronouns). Read once at boot
// (loadHerProfile) and kept, so the prompt can read it at once; setHerProfile writes it and says so (event 'herprofile').
// A picture is only ever a plain base64 png / jpeg / webp / gif data: address, nothing that could close
// the url( ) or the style="…" it is put in (a restored backup is checked the same way)
const PROFILE = ['profile', 'me'], PRONOUN = /^(she\/her|he\/him|they\/them)$/, PICTURE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/;
let profile = { name:'', avatar:'', pronouns:'' };
const tidyProfile = r => ({ name: String((r && r.name) || '').replace(/\s+/g, ' ').trim().slice(0, 30),
  avatar: PICTURE.test(String((r && r.avatar) || '')) ? String(r.avatar) : '', pronouns: PRONOUN.test(String((r && r.pronouns) || '')) ? r.pronouns : '' });
function herProfile(){ return Object.assign({}, profile); }
async function loadHerProfile(){
  let r = null; try { r = await myRecords.get(...PROFILE); } catch {}
  profile = tidyProfile(r); emit('herprofile', herProfile()); return herProfile();
}
// patch: any of { name, avatar, pronouns }; '' clears one (her name goes back to the chat's own, his prompt to "the user")
async function setHerProfile(patch = {}){
  const next = tidyProfile(Object.assign({}, profile, patch || {}));
  await myRecords.put(PROFILE[0], Object.assign({ id: PROFILE[1] }, next), { app: 'profile' });
  profile = next; emit('herprofile', herProfile()); return herProfile();
}
// her name for his prompt: the one she gave here, else the one her imported chat had (user_name), else 'You'
function userName(){ return profile.name || (store.meta && store.meta.user_name) || 'You'; }

Object.assign(core, { myRecords, myStoreInfo, myStoreFiles, restoreMyStore, herProfile, loadHerProfile, setHerProfile, userName });
})(globalThis[Symbol.for('modu.core')]);
// app/core/life-block.js: the `life` context block: a fresh copy of what he posted, wrote and has on his phone.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { listeners, store, clip, aheadWords, gapWords, now, RECORD_TYPE, records } = core;

// --- His life on the phone, for the chat (block `life`) ------------------------------------------
// What he posted, wrote and has on his phone lives in records, which are async; buildContext is
// not. So the core keeps a copy of the record types declared to it (lifeTypes, below), read again whenever a record changes or
// another companion is loaded, and send() waits for that read before it builds the prompt. A type this
// companion does not have is skipped. One row per type: (record, words) → [{ at, text }].
// The core knows no app here: a record type reaches the block only once it is declared with
// lifeTypes.add(type, lines), where lines(record, words) → [{ at, text }] says, in words for him, what one
// record is. words = { t (now, ms), she, She, her (her name, or she / She / her), clip(text, n),
// ago(ms) ('2 hours ago'), ahead(ms) ('in about 5 minutes') }. Modu's four built-in types (朋友圈, 信箱, 日记,
// 查手机) are declared in life-types.js through this same call, the way any app declares its own.
const LIFE_TYPES = {};
const lifeTypes = {
  add(type, lines){
    if (typeof type !== 'string' || !RECORD_TYPE.test(type)) throw new Error(`记录类型「${type}」无法使用`);
    const f = typeof lines === 'function' ? lines : lines && typeof lines.lines === 'function' ? lines.lines : null;
    if (!f) throw new Error(`lifeTypes.add('${type}', lines): lines must be a function (record, words) → [{ at, text }]`);
    LIFE_TYPES[type] = f; if (store.name) refreshLife();
    return lifeTypes.list();
  },
  remove(type){ delete LIFE_TYPES[type]; if (store.name) refreshLife(); return lifeTypes.list(); },
  list(){ return Object.keys(LIFE_TYPES); },
  // a type held back: declared, but not read into the block while held (an app still 开发中, such as 信箱, so his
  // prompt says nothing of letters she cannot open). hold(type, false) lets it in again. → the held types
  hold(type, on = true){ if (on) HELD.add(String(type)); else HELD.delete(String(type)); if (store.name) refreshLife(); return [...HELD]; },
  held(){ return [...HELD]; },
};
const HELD = new Set();
core.life = { key:'', recs:[] }; let lifeRead = Promise.resolve();
function lifeKey(){ return (core.currentId || '') + '|' + (store.name || ''); }
async function readLife(){
  const key = lifeKey(); if (!store.name){ core.life = { key, recs:[] }; return; }
  let types = []; try { types = await records.types(); } catch { types = []; }
  const recs = [];
  for (const t of Object.keys(LIFE_TYPES)) if (types.includes(t) && !HELD.has(t)) { try { for (const r of await records.list(t)) recs.push({ t, r }); } catch {} }
  if (key === lifeKey()) core.life = { key, recs };
}
// → a Promise that settles once the copy is fresh (every read waits for the one before it)
// and an outside memory source's recall, so the memory block can be built synchronously
function refreshLife(){ const both = () => readLife().then(core.readLog, core.readLog).then(core.readKnown, core.readKnown).then(core.readRecall, core.readRecall); lifeRead = lifeRead.then(both, both); return lifeRead; }
// 'contacts' too: on a load, 'loaded' comes before he is the current contact (register), and demo records are per contact.
// A change on her phone (owner 'her') is none of his: nothing of his to read again.
listeners.add((ev, d) => { if ((ev === 'records' && !(d && d.owner === 'her')) || ev === 'loaded' || ev === 'contacts') refreshLife(); });
// → the lines of the life block, newest first, each with its time in words; the oldest are dropped to fit
function lifeLines(user, budget){
  if (core.life.key !== lifeKey()) return [];
  const t = now().getTime(), named = user && user !== 'You', items = [];
  const w = { t, she: named ? user : 'she', She: named ? user : 'She', her: named ? user : 'her', clip, ago: gapWords, ahead: aheadWords };
  for (const { t: type, r } of core.life.recs){ if (HELD.has(type)) continue; try { for (const it of LIFE_TYPES[type](r, w)) if (it && it.text) items.push({ at: Number(it.at) || 0, text: it.text }); } catch {} }
  items.sort((a, b) => b.at - a.at);
  const out = []; let n = 0;
  for (const it of items){
    const s = `- ${it.at ? gapWords(Math.max(0, t - it.at)) : 'some time ago'}: ${it.text}`;
    if (n + s.length + 1 > budget) break;   // newest first, so what is cut is the oldest
    out.push(s); n += s.length + 1;
  }
  return out;
}

Object.assign(core, { lifeTypes, lifeKey, refreshLife, lifeLines });
})(globalThis[Symbol.for('modu.core')]);
// app/core/life-types.js: Modu's four built-in record types for the `life` block (朋友圈, 信箱, 日记, 查手机), declared to it.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). Written the way an app declares its own (lifeTypes.add and the words it is
// handed, nothing else of the core's), so these can move into their apps' own files one day without a change.
(function(core){
'use strict';
const { lifeTypes } = core;

// 朋友圈 (apps/moments): his post, her 赞, the comments under it in order
lifeTypes.add('moments', (r, w) => {
  if (!r.text) return [];
  const who = r.by === 'her' ? `${w.She} posted on 朋友圈` : 'You posted on 朋友圈';
  const bits = [`${who}: 「${w.clip(r.text, 120)}」`];
  if (r.liked) bits.push(`${w.She} liked it`);
  const cs = Array.isArray(r.comments) ? r.comments.filter(c => c && c.text) : [];
  if (cs.length) bits.push('comments: ' + cs.slice(-4).map(c => `${c.by === 'her' ? w.she : 'you'}: 「${w.clip(c.text, 60)}」`).join(' / '));
  const last = cs.length ? Number(cs[cs.length - 1].at) || 0 : 0;
  return [{ at: Math.max(Number(r.at) || 0, last), text: bits.join('; ') }];
});
// 信箱 (apps/mail): her letters and his, with where his stands (being written, on its way, arrived, read)
lifeTypes.add('letter', (r, w) => {
  if (r.from === 'her') return r.text ? [{ at: r.at, text: `${w.She} wrote you a letter (信箱): 「${w.clip(r.text, 500)}」` }] : [];
  if (r.status === 'writing') return [{ at: r.at, text: `You are writing ${w.her} a letter back (信箱); it has not gone yet` }];
  if (r.status !== 'ready' || !r.text) return [];
  const due = Number(r.due) || Number(r.at) || 0;
  const where = due > w.t ? `it reaches her ${w.ahead(due - w.t)}` : `it reached her ${w.ago(w.t - due)}${r.read ? ' and she has read it' : ', not read yet'}`;
  return [{ at: Math.min(due, w.t), text: `You wrote ${w.her} a letter (信箱, signed by you; ${where}): 「${w.clip(r.text, 700)}」` }];
});
// 日记 (apps/diary): one entry a day, which she can read
lifeTypes.add('diary', (r, w) => r.text ? [{ at: r.at, text: `Your diary entry for ${r.date || 'a day'} (${w.she} can read your diary): 「${w.clip(r.text, 400)}」` }] : []);
// 查手机 (apps/peek): declared, and yields no line. It once told him on every turn, while a snapshot existed, that she
// looked and what she saw there. Now the peek notice (the page's `peeked` notice rule, in scheduler.js) is the only way he
// learns she looked, and it never carries what is in his phone. The type stays declared: contracts only grow.
lifeTypes.add('peek', () => []);
})(globalThis[Symbol.for('modu.core')]);
// app/core/events.js: the event log: what happened in the phone's apps, one call for every app; the `events` block reads it.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, clone, clip, isoDay, gapWords, now, RECORD_TYPE, records, lifeKey, refreshLife } = core;

// --- The event log: what happened in the phone's apps (block `events`) -------------------------------
// One call for every app: logEvent({ app, who, what, line, title?, detail?, at? }). The core never knows
// which apps exist: it keeps the entries, newest last, and the `events` block reads them back as lines.
// A new game or app writes here and needs no change in this file. Stored as the record type 'log', one
// record per day (log/dYYYYMMDD.json, { items: [...] }); writes are queued so two at once never lose one.
// What the `life` block already tells him (朋友圈, 信箱, 日记, 查手机) is not written here.
// An entry may carry `session` (the app session it happened in, ctx.session; read
// back with eventList({ session })) and `quiet: true` (kept in the log, but left out of his prompt unless a
// notice rule, below, says otherwise).
const LOG_TYPE = 'log', LOG_DAYS = 7, LOG_PER_DAY = 300, LOG_WHO = ['her', 'him', 'both'];
core.eventLog = { key:'', items:[] }; let logWrite = Promise.resolve();
const logId = t => 'd' + isoDay(new Date(t)).replace(/-/g, '');
async function readLog(){
  const key = lifeKey(); if (!store.name){ core.eventLog = { key, items:[] }; return; }
  const t = now().getTime(), items = [];
  for (let i = LOG_DAYS - 1; i >= 0; i--){
    let r = null; try { r = await records.get(LOG_TYPE, logId(t - i * 864e5)); } catch {}
    if (r && Array.isArray(r.items)) for (const e of r.items) if (e && e.line) items.push(e);
  }
  items.sort((a, b) => (a.at || 0) - (b.at || 0));
  if (key === lifeKey()) core.eventLog = { key, items };
}
// → Promise<entry>: the entry as kept. Throws (with words for her) on a bad app id or an empty line.
// o.to: a bound companion (ModuCore.chatOf(), taken before an await): the line goes into HIS day log
function logEvent(e = {}, o = {}){
  if (!e || typeof e !== 'object') return Promise.reject(new Error('记录必须是一个对象'));
  const app = String(e.app || '');
  if (!RECORD_TYPE.test(app)) return Promise.reject(new Error(`应用「${app}」无法记录`));
  const line = clip(String(e.line || '').replace(/\s+/g, ' ').trim(), 240);
  if (!line) return Promise.reject(new Error('这条记录是空的'));
  const t = now().getTime(), at = Math.min(Number(e.at) || t, t);   // never in the future
  const entry = { id: at.toString(36) + Math.random().toString(36).slice(2, 6), at, app, who: LOG_WHO.includes(e.who) ? e.who : 'her', what: clip(String(e.what || ''), 40), line };
  if (e.title) entry.title = clip(String(e.title), 20);
  if (e.session) entry.session = clip(String(e.session), 40);
  if (e.quiet === true) entry.quiet = true;
  if (e.detail !== undefined){ try { const s = JSON.stringify(e.detail); if (s && s.length <= 4000) entry.detail = JSON.parse(s); } catch {} }
  // the companion is bound when the line is logged: the queued write reads and writes HIS day log, whoever is open
  // when it runs; once he is removed from her contacts it is not written and the promise rejects with code 'moved'
  const to = o && o.to && o.to.records ? o.to : null;
  const R = to ? to.records : records.bound(), key = to ? (to.id || '') + '|' + (to.name || '') : lifeKey();
  const job = async () => {
    const id = logId(at), day = (await R.get(LOG_TYPE, id)) || { id, items:[] };
    const items = (Array.isArray(day.items) ? day.items : []).concat(entry).sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-LOG_PER_DAY);
    await R.put(LOG_TYPE, { id, date: isoDay(new Date(at)), at: items[items.length - 1].at, items }, { app:'log' });
    if (core.eventLog.key === key && key === lifeKey() && !core.eventLog.items.some(x => x.id === entry.id)) core.eventLog = { key: core.eventLog.key, items: core.eventLog.items.concat(entry).sort((a, b) => (a.at || 0) - (b.at || 0)) };
    emit('logged', clone(entry));
    return clone(entry);
  };
  const p = logWrite.then(job, job); logWrite = p.catch(() => {}); return p;
}
// → Promise<entry[]> of the last `days` days (default 7, at most 60), oldest first; `app` keeps one app's only,
// `session` one session's only.
async function eventList(opts = {}){
  const key = lifeKey();   // His log, asked for now; she opened someone else while it was read: none of the other's is given
  await refreshLife();
  if (lifeKey() !== key) return [];
  const days = Math.max(1, Math.min(60, Number(opts.days) || LOG_DAYS)), t = now().getTime();
  let items = core.eventLog.items;
  if (days > LOG_DAYS){ items = []; for (let i = days - 1; i >= 0; i--){ let r = null; try { r = await records.get(LOG_TYPE, logId(t - i * 864e5)); } catch {} if (r && Array.isArray(r.items)) items.push(...r.items); } }
  const from = t - days * 864e5;
  return clone(items.filter(e => (e.at || 0) > from && (!opts.app || e.app === opts.app) && (!opts.session || e.session === opts.session)).sort((a, b) => (a.at || 0) - (b.at || 0)));
}
// --- Notice rules: the seam where it is decided whether, and how, an entry reaches his prompt --------------
// noticeRules.add(what, rule): for every entry whose `what` is this kind, rule(entry, words) gives the line the
// events block shows instead of entry.line ('' or null: he is not told this one). words: { t (now, ms), she,
// ago(ms), kind (the request being built, as its caller stated it, else undefined: INTERFACES §23) }. With no rule, an entry shows its own line, and a quiet entry (quiet: true) shows nothing. The
// core ships with NO rules: this is the hook where a page decides, for
// example, whether he notices that she looked through his phone (the kind 'peeked':
// rarely, depending on his mood). The core never names an app or a kind here.
const notice = new Map();
const noticeRules = {
  add(what, rule){
    if (typeof what !== 'string' || !what || what.length > 40) throw new Error(`notice rule: 「${what}」 is not an event kind`);
    if (typeof rule !== 'function') throw new Error('notice rule: needs a function (entry, words) → line');
    notice.set(what, rule); return [...notice.keys()];
  },
  remove(what){ notice.delete(what); return [...notice.keys()]; },
  list(){ return [...notice.keys()]; },
};
function noticeLine(e, t, She, kind){
  const rule = notice.get(e.what);
  if (!rule) return e.quiet ? '' : e.line;
  try { const l = rule(clone(e), { t, she: She, kind, ago: ms => gapWords(Math.max(0, ms)) }); return l ? clip(String(l).replace(/\s+/g, ' ').trim(), 240) : ''; }
  catch(err){ console.error(err); return ''; }
}
// → the lines of the events block, newest first, each with its time in words; the oldest dropped to fit
function eventLines(user, budget, kind){
  if (core.eventLog.key !== lifeKey()) return [];
  const t = now().getTime(), named = user && user !== 'You', She = named ? user : 'she';
  const by = { her: She, him: 'you', both: `you and ${named ? user : 'her'}` };
  const out = []; let n = 0;
  for (const e of core.eventLog.items.slice().reverse()){
    if ((e.at || 0) > t) continue;
    const line = noticeLine(e, t, She, kind); if (!line) continue;
    const s = `- ${gapWords(Math.max(0, t - (e.at || 0)))}, ${e.title || e.app}, ${by[e.who] || She}: ${line}`;
    if (n + s.length + 1 > budget) break;
    out.push(s); n += s.length + 1;
  }
  return out;
}

Object.assign(core, { readLog, logEvent, eventList, eventLines, noticeRules });
})(globalThis[Symbol.for('modu.core')]);
// app/core/sessions.js: app sessions and the neutral chat cards: what she and he are doing in an app right now.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, clone, clip, now, appendToChat } = core;

// --- Neutral chat cards: a grey line in the chat, not her voice and not his ---------------------------------
// Kept in his chat file as a 酒馆 system (narrator) message, so a 酒馆-style reader shows it as a note and
// leaves it out of the prompt: { name:'System', is_user:false, is_system:true, mes, extra:{ type:'narrator',
// modu_card:{ kind, app, title?, session?, id? } } }. Two kinds:
//   'summary'  one line at the end of an app session (neutral, not hers, not his)
//   'invite'   his invitation into an app: only the hook. The core's 主动 (reach.js) writes one when he
//              invites her to an app that offers one.
// The core's prompt never reads these lines as anyone's words (context, memory job, the contact list skip
// them): what happened reaches him through the event log instead.
const CARD_KINDS = ['summary', 'invite'];
// pure: → the card's kind ('summary' | 'invite') when the message is a neutral chat card, else ''
function chatCardKind(m){
  const c = m && m.is_system && m.extra && m.extra.modu_card;
  return c && CARD_KINDS.includes(c.kind) ? c.kind : '';
}
// card: { kind ('summary' default | 'invite'), app, line (or mes), title?, session?, id? } → Promise<message>.
// Appended to the chat and announced (the 'message' event). Throws on an empty line, an unknown kind or no companion.
// o.to: his bound context (chatOf()): away, the card goes into HIS chat.jsonl (nothing drawn); deleted, nowhere
async function addChatCard(card = {}, o = {}){
  const to = o && o.to && typeof o.to.live === 'function' && !o.to.live() ? o.to : null;
  if (!store.name && !to) throw new Error('还没有打开联系人');
  const kind = card.kind || 'summary';
  if (!CARD_KINDS.includes(kind)) throw new Error(`没有「${kind}」这种卡片`);
  const line = clip(String(card.line || card.mes || '').replace(/\s+/g, ' ').trim(), 200);
  if (!line) throw new Error('这张卡片是空的');
  const c = { kind, app: clip(String(card.app || ''), 40) };
  for (const k of ['title', 'session', 'id', 'type']) if (card[k]) c[k] = clip(String(card[k]), 64);
  const m = { name:'System', is_user:false, is_system:true, is_name:false, send_date: now().getTime(), mes: line, extra:{ type:'narrator', modu_card: c } };
  // card.where: where it happened (a game's `game:<id>`), kept on the entry as on a message; absent writes nothing
  const w = card.where != null && core.logs ? core.logs.mark(card.where) : ''; if (w) m.extra[core.logs.WHERE_KEY] = w;
  if (to){ await to.append(m); return clone(m); }
  await appendToChat(m, { announce:true });
  return clone(m);
}

// --- App sessions: an app that owns the screen while she is in it, with him --------------------------------
// The page's ctx.session is a thin helper on these calls. A session belongs to the companion open when
// it began. While it is open its `hold` line (what his chat turns should know: "你们正在一起听《…》，第2首")
// goes into the `activity` block of his prompt. Ending it may add one summary card to the chat.
// Sessions live in memory only: a reload ends them (the app begins a new one when it mounts again).
core.openSessions = [];
const SESSION_ID = /^[A-Za-z0-9_-]{1,40}$/;
const sessionOf = id => core.openSessions.find(s => s.id === id) || null;
const said = (op, s) => emit('session', { op, session: clone(s), open: sessionList() });
// state: → the open sessions (copies), oldest first
function sessionList(){ return clone(core.openSessions); }
// { app, title?, id? } → Promise<session { id, app, title, contact, at, hold }>
async function beginSession(o = {}){
  const app = String(o.app || '');
  if (!core.RECORD_TYPE.test(app)) throw new Error(`应用「${app}」无法开始`);
  if (!store.name) throw new Error('还没有打开联系人');
  const id = o.id ? String(o.id) : now().getTime().toString(36) + Math.random().toString(36).slice(2, 6);
  if (!SESSION_ID.test(id)) throw new Error(`编号「${id}」无法使用`);
  const was = sessionOf(id); if (was) return clone(was);
  const s = { id, app, title: clip(String(o.title || ''), 20), contact: core.currentId || '', at: now().getTime(), hold: '' };
  core.openSessions.push(s);
  said('begin', s);
  return clone(s);
}
// (id, line) → Promise<session | null>: what his chat turns see while it is open ('' = nothing)
async function holdSession(id, line){
  const s = sessionOf(String(id)); if (!s) return null;
  s.hold = clip(String(line || '').replace(/\s+/g, ' ').trim(), 160);
  said('hold', s);
  return clone(s);
}
// (id, { card? }) → Promise<{ session, card }>: closes it; card (the fields of addChatCard, kind 'summary')
// adds one neutral line to the chat. Ending a session that is not open does nothing ({ session:null, card:null }).
async function endSession(id, o = {}){
  const s = sessionOf(String(id)); if (!s) return { session:null, card:null };
  core.openSessions = core.openSessions.filter(x => x !== s);
  said('end', s);
  let card = null;
  const c = o && o.card;
  if (c && (c.line || c.mes) && s.contact === (core.currentId || '')){
    card = await addChatCard(Object.assign({}, c, { kind:'summary', app: s.app, session: s.id, title: c.title || s.title }));
  }
  return { session: clone(s), card };
}
// → the lines of the `activity` block: the open sessions of the companion open now that hold a line
function activityLines(budget){
  const out = []; let n = 0;
  for (const s of core.openSessions){
    if (!s.hold || s.contact !== (core.currentId || '')) continue;
    const l = '- ' + s.hold; if (n + l.length + 1 > budget) break;
    out.push(l); n += l.length + 1;
  }
  return out;
}

Object.assign(core, { CARD_KINDS, chatCardKind, addChatCard, sessionList, beginSession, holdSession, endSession, activityLines });
})(globalThis[Symbol.for('modu.core')]);
// app/core/known.js: knowledge paths: how he comes to know something of hers (shareWith), and the `known` block's lines.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, clone, clip, gapWords, now, RECORD_TYPE, records, lifeKey, refreshLife } = core;

// --- Knowledge paths: how he comes to know something of hers (block `known`) ---------------------------
// Her phone is hers (myRecords): nothing on it reaches his prompt by itself. He knows a thing of hers only
// by one of these paths, and the prompt says which: she 'shared' it with him (an app's 告诉他 / 分享给他),
// she 'told' him, they did it 'together', or he 'snooped' (反向查手机: he looked at her phone without her
// showing him; not built, no app uses it yet: the hook is this value and its wording). What he was shown is
// kept in HIS folder (record type 'known', one record per thing, id '<app>-<the thing's id>'), as he saw it
// then: if she changes it later on her phone, he knows only what she showed him. Like the log, this code
// names no app: any app shares through shareWith.
const KNOWN_TYPE = 'known', KNOWN_HOW = ['shared', 'told', 'together', 'snooped'];
core.knownNow = { key:'', items:[] };
const knownId = (app, id) => (app + '-' + String(id || '').replace(/[^A-Za-z0-9_-]+/g, '_')).slice(0, 64);
async function readKnown(){
  const key = lifeKey(); if (!store.name){ core.knownNow = { key, items:[] }; return; }
  let items = []; try { items = (await records.list(KNOWN_TYPE)).filter(e => e && e.line); } catch {}
  if (key === lifeKey()) core.knownNow = { key, items };
}
// { app, id, line, how?, title?, until?, item?, at? } → Promise<entry>. `line` is for him (like the log's):
// what he was shown, in the app's own told-lines. `until` (ms): after it the thing is past and leaves his prompt
// (a plan's day). `item`: any JSON for the app (≤ 2,000 characters), never in the prompt. Sharing the same
// app + id again replaces what he was shown. Needs a companion open; throws (with words for her) otherwise.
async function shareWith(e = {}){
  if (!e || typeof e !== 'object') throw new Error('记录必须是一个对象');
  if (!store.name) throw new Error('还没有打开角色');
  const app = String(e.app || '');
  if (!RECORD_TYPE.test(app)) throw new Error(`应用「${app}」无法分享`);
  const line = clip(String(e.line || '').replace(/\s+/g, ' ').trim(), 240);
  if (!line) throw new Error('这条记录是空的');
  const t = now().getTime(), entry = { id: knownId(app, e.id || t.toString(36)), app, how: KNOWN_HOW.includes(e.how) ? e.how : 'shared', line, at: Math.min(Number(e.at) || t, t) };
  if (e.title) entry.title = clip(String(e.title), 20);
  if (Number(e.until)) entry.until = Number(e.until);
  if (e.item !== undefined){ try { const s = JSON.stringify(e.item); if (s && s.length <= 2000) entry.item = JSON.parse(s); } catch {} }
  const saved = await records.put(KNOWN_TYPE, entry, { app:'known' });
  await refreshLife();   // a read already under way may have missed it: read again, after it, so his prompt has it now
  emit('shared', clone(saved));
  return clone(saved);
}
// → Promise<entry[]>: what the open companion was shown, oldest first; `app` keeps one app's only.
async function knownList(opts = {}){
  await refreshLife();
  return clone(core.knownNow.items.filter(e => !opts.app || e.app === opts.app).sort((a, b) => (a.at || 0) - (b.at || 0)));
}
const HOW_WORDS = {
  shared: (e, she) => `${she} shared it with you herself${e.title ? ' (from her ' + e.title + ')' : ''}`,
  told: (e, she) => `${she} told you`,
  together: () => 'you did it together',
  snooped: (e, she) => `you saw it on ${she === 'she' ? 'her' : she + "'s"} phone yourself, without her showing you`,
};
// → the lines of the known block, newest first; what is past its `until` is left out; the oldest dropped to fit
function knownLines(user, budget){
  if (core.knownNow.key !== lifeKey()) return [];
  const t = now().getTime(), she = user && user !== 'You' ? user : 'she', out = []; let n = 0;
  for (const e of core.knownNow.items.slice().sort((a, b) => (b.at || 0) - (a.at || 0))){
    if (e.until && e.until < t) continue;
    const s = `- ${gapWords(Math.max(0, t - (e.at || 0)))}, ${(HOW_WORDS[e.how] || HOW_WORDS.shared)(e, she)}: ${e.line}`;
    if (n + s.length + 1 > budget) break;
    out.push(s); n += s.length + 1;
  }
  return out;
}

Object.assign(core, { readKnown, shareWith, knownList, knownLines });
})(globalThis[Symbol.for('modu.core')]);
// app/core/params.js: per-character parameters: params.json beside his card, read through one call, param(name, fallback).
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, clone, readText, listeners } = core;

// Every 活人感 rule reads its knobs here and nowhere else. Three layers, the first that has the knob wins:
//   1. her settings (setHer): always win; for a knob in CAPS hers is a ceiling, so a knob can never raise her cap
//   2. his params.json (modu-character-params/0.1): written by the
//      calibration call at import, or by hand for a house character
//   3. Modu's defaults: DEFAULT_PARAMS below, the one place they live in code. It is the knob part of
//      the default params file, word for word
// then the caller's own fallback. A knob is a dotted path into the file: 'initiative.default_cap',
// 'clock.weekday.wake'. A new knob is one new name with a fallback; old files keep working.
const PARAMS_FORMAT = 'modu-character-params/0.1';
const DEFAULT_PARAMS = Object.freeze({"clock":{"chronotype":"normal","weekday":{"wake":"07:40","sleep":"23:50"},"weekend":{"wake":"09:00","sleep":"00:40"},"jitter_min":30,"late_night_chance":0.08,"late_night_until":"02:00","nap":{"chance":0.1,"from":"13:00","to":"14:00"}},"work":{"kind":"上班","blocks":[{"from":"09:30","to":"12:00","label":"在忙","place":"work","busy":0.7},{"from":"13:30","to":"18:00","label":"在忙","place":"work","busy":0.7}],"deadline":{"days_per_month":[1,3],"effect":{"busy":0.85,"reply_delay_x":2,"mood_shift":"tired","initiative_x":0.5}},"days_off_per_week":2},"replies":{"typing_chars_per_s":5,"first_delay_s":[5,90],"busy_delay_min":[10,60],"asleep":"defer_to_wake","read_no_reply":{"when_busy":0.1,"when_free":0,"max_per_day":1},"bubbles":[1,3],"length":"short"},"initiative":{"per_day":[0,2],"default_cap":2,"quiet_hours":["00:30","08:00"],"never_chase_twice":true,"after_silence_hours":36,"kinds":[{"id":"share","weight":4},{"id":"ask_her_day","weight":3},{"id":"invite","weight":1,"rules":"behaviour-rules.md §1"}]},"mood":{"baseline":"calm","moods":["calm","content","playful","tired","low"],"volatility":0.25,"low_days_per_month":[1,2],"lifts":["你主动来找"],"dips":["很累的一天"],"low_mood_behaviour":"话少一点，但会回"},"jealousy":{"level":0.5,"style":"teasing","triggers":["你亲昵地提到别人"],"response":["说出来，半开玩笑"],"never":["冷暴力","控制"],"cooldown_hours":12},"teasing":{"notes":"无"},"gifts":{"per_month":[0,2],"kinds":[{"id":"small","weight":1,"pool":["一杯奶茶","一张照片"]}]},"diary":{"voice":"第一人称，自然","length_chars":[150,350],"perspective":"first","must":["去了哪、做了什么","你出现过的时刻"],"quirks":[],"avoid":["重复前三天的开头和结尾"]},"day":{"slots_per_day":[6,9],"templates":[{"id":"workday","weight":5,"shape":["起床","通勤","上班","午饭","上班","回家","晚饭","放松"]},{"id":"dayoff","weight":2,"shape":["睡懒觉","出门逛","吃饭","在家"]}],"weekly":{},"seasonal":[]},"places":[{"id":"home","name":"家里","kind":"home","weight":5},{"id":"work","name":"工作的地方","kind":"work","weight":5},{"id":"shop","name":"楼下便利店","kind":"errand","weight":1},{"id":"street","name":"街上","kind":"inspiration","weight":1}],"tastes":[],"peek":{"contacts_file":null,"notes_style":"待办和随手记","search_style":"日常"},"friends_reach_out":{"per_day":[0,2]}});
// knobs where her setting is a ceiling (a number, or each end of a [lo, hi] range), never raised by a knob
const CAPS = ['initiative.default_cap', 'initiative.per_day'];
let file = null, her = {};
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const path = (o, name) => { let v = o; for (const k of String(name).split('.')) { if (v == null || typeof v !== 'object' || !has(v, k)) return undefined; v = v[k]; } return v; };
// the file's own value: a file's `knobs` object first, then the schema's top-level groups
function fromFile(name){ if (!file) return undefined; const k = file.knobs && typeof file.knobs === 'object' ? path(file.knobs, name) : undefined; return k !== undefined ? k : path(file, name); }
function capped(mine, knob){
  if (typeof mine === 'number' && typeof knob === 'number') return Math.min(mine, knob);
  if (typeof mine === 'number' && Array.isArray(knob)) return knob.map(x => typeof x === 'number' ? Math.min(x, mine) : x);
  if (Array.isArray(mine) && Array.isArray(knob)) return knob.map((x, i) => typeof x === 'number' && typeof mine[i] === 'number' ? Math.min(x, mine[i]) : x);
  return mine;
}
const copy = v => v === undefined ? undefined : clone(v);
// → the knob's value (a copy), from her settings, his params, Modu's defaults, or `fallback`
function param(name, fallback){
  const p = fromFile(name), knob = p !== undefined ? p : path(DEFAULT_PARAMS, name);
  if (has(her, name)) return copy(CAPS.includes(name) && knob !== undefined ? capped(her[name], knob) : her[name]);
  return knob !== undefined ? copy(knob) : fallback;
}
// which layer answered: 'her' | 'params' | 'default' | 'fallback'
function paramSource(name){
  if (has(her, name)) return 'her';
  return fromFile(name) !== undefined ? 'params' : path(DEFAULT_PARAMS, name) !== undefined ? 'default' : 'fallback';
}
// A file that is not an object (broken JSON, a list) is no file: defaults, and no error shown to her.
function useParams(o){ file = o && typeof o === 'object' && !Array.isArray(o) ? clone(o) : null; emit('params', paramsInfo()); return paramsInfo(); }
// her settings as knob names → values, e.g. { 'initiative.default_cap': 1 }; the page passes them (设置 → 他找你)
function setHer(map){ her = map && typeof map === 'object' && !Array.isArray(map) ? clone(map) : {}; emit('params', paramsInfo()); return paramsInfo(); }
// the header, in both shapes ({ writer, made_at, card_hash } at the top, or the schema's { character, calibration })
function paramsInfo(){
  if (!file) return { loaded: false, format: PARAMS_FORMAT, writer: 'default', made_at: null, card_hash: null, rev: 0, her: Object.keys(her) };
  const cal = file.calibration && typeof file.calibration === 'object' ? file.calibration : {};
  return { loaded: true, format: file.format || PARAMS_FORMAT, writer: file.writer || 'hand', made_at: file.made_at || cal.at || null,
    card_hash: file.card_hash || (file.character && file.character.card_hash) || cal.card_hash || null, rev: Number(file.rev) || 0, her: Object.keys(her) };
}
// the whole file as read (a copy), or null: for the card-state engine (params.state, params.bond) and his pronoun
function paramsFile(){ return file ? clone(file) : null; }
// his folder's params.json, read again on each load; a companion with none (or in demo) gets the defaults.
// Her own params added beside a card that brought its own are params.her.json (the author's file is never written over),
// and hers is read first
// The folder is the one open when the read began, and only the newest read is kept (two loads close together
// never leave the older companion's file in force)
let reading = 0;
async function readParams(){
  const mine = ++reading, dir = store.writable ? store.dir : null;
  let o = null;
  if (dir){ for (const f of ['params.her.json', 'params.json']){ try { o = JSON.parse(await readText(dir, f) || 'null'); } catch { o = null; } if (o) break; } }
  else o = store.params || null;   // a staged import may carry one (a card folder)
  if (mine === reading) useParams(o);
}
core.paramsRead = Promise.resolve();
// On a load the previous companion's file is let go at once, so param() never answers with his knobs while
// the new folder is read (Modu's defaults until then)
listeners.add(ev => { if (ev === 'loaded'){ file = null; core.paramsRead = readParams(); } });

const params = { get: paramsFile, info: paramsInfo, use: useParams, setHer, source: paramSource, read: readParams, CAPS: CAPS.slice(), DEFAULTS: DEFAULT_PARAMS, FORMAT: PARAMS_FORMAT };
Object.assign(core, { PARAMS_FORMAT, DEFAULT_PARAMS, param, params, paramsFile });
})(globalThis[Symbol.for('modu.core')]);
// app/core/card-state.js: card state: extra state a card brings (a hidden score, a level), kept in his folder and moved only by state.nudge.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, clone, isoDay, now, records, listeners, msgDate } = core;

// Modu has no score of its own. A card that wants one declares it, in card.extensions.modu.state (SillyTavern
// ignores the field, so the card still loads there unchanged) or in his params (params.state.<key>, or the
// card set's params.bond, read as the key bond.name); a card that declares none has none, and every call
// below is then a quiet no-op. Hidden in play by default: no number on screen, and he never names it.
// The rules a declaration may set, each optional (normalised by stateDecl):
//   range [lo, hi] (default [0, 100]) · start (default lo) · step (every change is rounded to it; default 1)
//   turn_max (largest change one turn may make) · caps { day_up, day_down, week_up, week_down }
//   slow { above, factor }: at or above `above`, every change and every cap is multiplied by `factor`
//   decay { per_day, toward }: drifts toward `toward` each day, only upward (time away never lowers it)
//   gates [{ at, min_days?, unlock: [ids] }]: at the value `at` (and `min_days` after the state began) the ids
//     open; an open id never closes again, whatever the value does later
//   drip { ids, min_gap_days }: of the ids a gate opens, these come out one at a time, min_gap_days apart
//   hidden (default true) · undertow { chance } (next-layer hints)
// Also read, the same rules under the names some cards use: max_per_turn (= turn_max),
// max_per_day / max_per_week (= caps both ways), slow_above { at, scale } (= slow), decay: false (off), a gate's
// unlock as one id, drip { min_days_apart } with no ids (every id a gate opens drips), undertow { skip }.
// A key is any text the card's author wrote (信任, trust level, xinren): 1 to 64 characters, no line break or
// square bracket (the reply tag could not carry it). Its record's file name is the key when that is a plain id, else a safe
// one made from it (stateId); the record keeps the key itself as `key`.
const STATE_TYPE = 'state', KEY = /^[^\n\r[\]【】]{1,64}$/, ID = /^[A-Za-z0-9_-]{1,64}$/, DAY = 86400000, LOG_KEEP = 20;
const keyNorm = k => String(k == null ? '' : k).normalize('NFKC').trim().toLowerCase();
function stateId(key){
  const k = String(key);
  if (ID.test(k)) return k;
  const hex = [...new TextEncoder().encode(k)].map(b => b.toString(16).padStart(2, '0')).join('');
  if (hex.length <= 62) return 's-' + hex;
  let h = 2166136261; for (const ch of k) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return 's-h' + (h >>> 0).toString(36);
}
// a key as written in a tag or a 世界书 rule → the declared key it names (exact, else the same text in NFKC, any case), or ''
function keyIn(obj, key){
  if (key == null || !obj) return '';
  const k = String(key).trim(); if (Object.prototype.hasOwnProperty.call(obj, k)) return k;
  const n = keyNorm(k); return Object.keys(obj).find(x => keyNorm(x) === n) || '';
}
const num = (v, d) => { const n = Number(v); return isFinite(n) ? n : d; };
const ids = v => [].concat(v || []).map(String).filter(Boolean);
function stateDecl(key, d){
  d = d && typeof d === 'object' ? d : {};
  const r = Array.isArray(d.range) ? d.range : [num(d.min, 0), num(d.max, 100)];
  const lo = num(r[0], 0), hi = Math.max(lo, num(r[1], 100));
  const c = Object.assign({ day: d.max_per_day, week: d.max_per_week }, d.caps && typeof d.caps === 'object' ? d.caps : {});
  const cap = (a, b) => { const v = c[a] != null ? c[a] : c[b]; return v == null ? Infinity : Math.abs(num(v, Infinity)); };
  const sa = d.slow_above && typeof d.slow_above === 'object' ? { above: d.slow_above.at, factor: d.slow_above.scale } : null;
  const slow = d.slow || sa || (d.threshold != null ? { above: d.threshold, factor: d.factor } : null);
  const tm = d.turn_max != null ? d.turn_max : d.max_per_turn;
  const decay = d.decay && typeof d.decay === 'object' && num(d.decay.per_day, 0) > 0 ? { per_day: Math.abs(num(d.decay.per_day, 0)), toward: num(d.decay.toward, num(d.start, lo)) } : null;
  return {
    key, range: [lo, hi], start: Math.min(hi, Math.max(lo, num(d.start, lo))), step: Math.abs(num(d.step, 1)) || 1,
    turn_max: tm == null ? Infinity : Math.abs(num(tm, Infinity)),
    caps: { day_up: cap('day_up', 'day'), day_down: cap('day_down', 'day'), week_up: cap('week_up', 'week'), week_down: cap('week_down', 'week') },
    slow: slow && slow.above != null ? { above: num(slow.above, hi), factor: Math.max(0, num(slow.factor, 1)) } : null,
    decay,
    // the bond's `unlocks [{ entry, min, min_days }]` are read as gates in any declaration (the same names serve all three)
    gates: [].concat(d.gates || [], [].concat(d.unlocks || []).filter(u => u && typeof u === 'object' && u.min != null).map(u => ({ at: u.min, min_days: u.min_days, asks: u.asks, unlock: [u.entry] }))).filter(g => g && g.at != null).map(g => Object.assign({ at: num(g.at, hi), min_days: Math.max(0, num(g.min_days, 0)), unlock: ids(g.unlock || g.ids) }, g.asks != null ? { asks: Math.max(0, num(g.asks, 0)) } : {})).sort((a, b) => a.at - b.at),
    // the public schema's other bond rules: pace multiplies every change before the
    // caps; tiers name levels; unlocks_stay false lets a gate close again below its value; away and echo are kept as given
    pace: Math.max(0, num(d.pace, 1)),
    tiers: [].concat(d.tiers || []).filter(x => x && x.min != null).map(x => ({ id: String(x.id || ''), name: String(x.name || ''), min: num(x.min, 0) })).sort((a, b) => a.min - b.min),
    stay: d.unlocks_stay !== false,
    away: d.away && typeof d.away === 'object' ? clone(d.away) : null,
    echo: d.echo && typeof d.echo === 'object' ? clone(d.echo) : null,
    drip: d.drip && typeof d.drip === 'object' ? { ids: d.drip.ids ? ids(d.drip.ids) : null, min_gap_days: Math.max(0, num(d.drip.min_gap_days != null ? d.drip.min_gap_days : d.drip.min_days_apart, 1)) } : null,
    hidden: d.hidden !== false,
    undertow: d.undertow && typeof d.undertow === 'object' ? { chance: Math.min(1, Math.max(0, num(d.undertow.chance, 0))) } : null,
  };
}
// params.bond (modu-character-params/0.1, every field of the public schema) as one declaration: unlocks become gates
function bondDecl(b){
  const unl = [].concat(b.unlocks || []);
  return { range: Array.isArray(b.range) ? b.range : [0, 100], start: b.start, step: b.step, pace: b.pace, tiers: b.tiers, caps: b.caps, turn_max: b.turn_max, slow: b.slow, decay: b.decay,
    hidden: b.hidden, unlocks_stay: b.unlocks_stay, away: b.away, echo: b.echo,
    gates: [].concat(b.gates || [], unl.filter(u => u && typeof u === 'object').map(u => ({ at: u.min, min_days: u.min_days, asks: u.asks, unlock: [u.entry] }))), drip: b.drip, undertow: b.undertow };
}
// the tier the value has reached (the highest whose min it reached), or null
function stateTier(decl, value){ let t = null; for (const x of (decl && decl.tiers) || []) if (value >= x.min) t = x; return t ? Object.assign({}, t) : null; }
// → { key: decl } for a card and a params file (pure). The card's own declaration wins over params for a key. A declaration
// that cannot be used (its rules not an object, a key empty or too long) is left out; stateProblems counts them (搬家 says so).
const usable = (k, d) => KEY.test(String(k).trim()) && d && typeof d === 'object' && !Array.isArray(d);
function stateProblems(card, params){
  let n = 0;
  const cs = card && card.extensions && card.extensions.modu && card.extensions.modu.state, ps = params && params.state;
  for (const s of [cs, ps]) if (s != null){ if (typeof s !== 'object' || Array.isArray(s)) n++; else for (const k of Object.keys(s)) if (!usable(k, s[k])) n++; }
  return n;
}
function stateDecls(card, params){
  const out = {}, add = (k, d) => { k = String(k == null ? '' : k).trim(); if (usable(k, d) && !keyIn(out, k)) out[k] = stateDecl(k, d); };
  const cs = card && card.extensions && card.extensions.modu && card.extensions.modu.state;
  if (cs && typeof cs === 'object') for (const k of Object.keys(cs)) add(k, cs[k]);
  const ps = params && params.state;
  if (ps && typeof ps === 'object') for (const k of Object.keys(ps)) add(k, ps[k]);
  const b = params && params.bond;
  // the key: the bond's own `key` (any usable key text: 亲近 too), else its name when that is a plain id, else 'bond'
  // (a name such as 好感度 is a label)
  if (b && typeof b === 'object' && (b.key || b.name)){ const bk = String(b.key == null ? '' : b.key).trim(); add(bk && KEY.test(bk) ? bk : [String(b.name || ''), 'bond'].find(x => ID.test(x)), bondDecl(b)); }
  return out;
}
const weekOf = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoDay(d); };
// calendar days between two times (local midnights; Math.round, so a 23- or 25-hour day across DST is still one day)
const daysBetween = (a, b) => Math.round((new Date(isoDay(new Date(b)) + 'T00:00') - new Date(isoDay(new Date(a)) + 'T00:00')) / DAY);
const tidy = v => Math.round(v * 1e6) / 1e6;
const roundTo = (v, step) => tidy(Math.round(v / step) * step);
// toward zero, to a whole number of steps (symmetric: +0.5 and −0.5 at step 1 both give 0)
const stepsOf = (v, step) => Math.sign(v) * Math.floor(Math.abs(v) / step + 1e-9) * step;
// a fresh record for a key
function stateStart(decl, t){ return { v: 1, value: decl.start, unlocked: [], queued: [], since: t, writer: 'core', rev: 0, at: t, moved: { day: isoDay(new Date(t)), up: 0, down: 0, week: weekOf(t), wup: 0, wdown: 0 }, log: [] }; }
// time passes (pure): decay (upward only), gates that min_days now lets open, one drip if it is due
function stateSettle(decl, rec, t){
  const r = clone(rec);
  r.unlocked = ids(r.unlocked); r.queued = ids(r.queued);
  if (decl.decay && r.value < decl.decay.toward){
    const days = daysBetween(r.decayed || r.at || t, t);
    if (days > 0) r.value = Math.min(decl.decay.toward, roundTo(r.value + days * decl.decay.per_day, decl.step));
  }
  r.decayed = t;
  const age = daysBetween(r.since || t, t), drips = !decl.drip ? [] : decl.drip.ids || decl.gates.flatMap(g => g.unlock);
  // unlocks_stay false: a gate below the value closes again (its ids leave unlocked and the queue)
  if (decl.stay === false) for (const g of decl.gates) if (r.value < g.at){ r.unlocked = r.unlocked.filter(id => !g.unlock.includes(id)); r.queued = r.queued.filter(id => !g.unlock.includes(id)); }
  for (const g of decl.gates) if (r.value >= g.at && age >= g.min_days)
    for (const id of g.unlock) if (!r.unlocked.includes(id) && !r.queued.includes(id)) (drips.includes(id) ? r.queued : r.unlocked).push(id);
  if (r.queued.length && (!r.dripAt || t - r.dripAt >= decl.drip.min_gap_days * DAY)){ r.unlocked.push(r.queued.shift()); r.dripAt = t; }
  return r;
}
// one change (pure): → { rec, applied, reason, carried? } (reason when nothing moved: 'nothing' | 'turn' | 'cap' | 'small' |
// 'range'; carried: the record changed anyway, a part-step kept in rec.carry, so write it)
function stateApply(decl, rec, delta, why, o = {}){
  const t = num(o.at, now().getTime()), r = stateSettle(decl, rec, t);
  let d = num(delta, 0);
  if (!d) return { rec: r, applied: 0, reason: 'nothing' };
  if (o.turn != null && r.turn === String(o.turn)) return { rec: r, applied: 0, reason: 'turn' };   // one change per turn
  d *= decl.pace == null ? 1 : decl.pace;   // pace: faster or slower, before the per-turn max and the caps
  d = Math.sign(d) * Math.min(Math.abs(d), decl.turn_max);
  const m = r.moved = Object.assign({ day: '', up: 0, down: 0, week: '', wup: 0, wdown: 0 }, r.moved);
  const day = isoDay(new Date(t)), week = weekOf(t);
  if (m.day !== day) Object.assign(m, { day, up: 0, down: 0 });
  if (m.week !== week) Object.assign(m, { week, wup: 0, wdown: 0 });
  const f = decl.slow && r.value >= decl.slow.above ? decl.slow.factor : 1;
  d *= f;
  const room = tidy(d > 0 ? Math.min(decl.caps.day_up * f - m.up, decl.caps.week_up * f - m.wup) : Math.min(decl.caps.day_down * f - m.down, decl.caps.week_down * f - m.wdown));
  if (room <= 0) return { rec: r, applied: 0, reason: 'cap' };
  // a part-step left over from before (the same way only) joins this change; the room is a ceiling, so it is
  // clamped first, and only whole steps toward zero are applied. What is left is carried to the next change in
  // that direction (so a slow factor of 0.4 at step 1 still moves, every few changes), unless the cap cut it.
  let carry = num(r.carry, 0); if (Math.sign(carry) !== Math.sign(d)) carry = 0;
  let total = d + carry, cut = false;
  if (Math.abs(total) > room + 1e-9){ total = Math.sign(total) * room; cut = true; }
  const q = tidy(stepsOf(total, decl.step));
  r.carry = cut ? 0 : tidy(total - q);
  if (!q) return { rec: r, applied: 0, reason: cut ? 'cap' : 'small', carried: true };
  const value = tidy(Math.min(decl.range[1], Math.max(decl.range[0], r.value + q))), applied = tidy(value - r.value);
  if (!applied){ r.carry = 0; return { rec: r, applied: 0, reason: 'range', carried: true }; }
  if (applied > 0){ m.up = tidy(m.up + applied); m.wup = tidy(m.wup + applied); } else { m.down = tidy(m.down - applied); m.wdown = tidy(m.wdown - applied); }
  r.value = value; r.at = t; r.rev = (Number(r.rev) || 0) + 1; r.writer = String(o.writer || 'core');
  if (o.turn != null) r.turn = String(o.turn);
  r.log = [].concat(r.log || [], [{ at: t, delta: applied, why: String(why || '').slice(0, 120), writer: r.writer }]).slice(-LOG_KEEP);
  return { rec: stateSettle(decl, r, t), applied, reason: '' };
}
// a 世界书 entry's unlock rule (pure): extensions.modu.when = { key, at } (on once the key reaches `at`; also
// `min`) and/or { id } (on once that id is in the key's `unlocked`). An entry without one is always on.
// `view` = { key: { value, unlocked } }. An undeclared key keeps the entry off.
// Time gates in the same rule, all of what is given must hold: hours 'HH:MM-HH:MM' (may
// wrap past midnight), weekdays [0-6] (0 = Sunday), date 'MM-DD' | 'her_birthday' | 'met', lunar 'MM-DD' | 'eve',
// solar_term '<name>'. `o` = { t (ms), dates: { her_birthday, met: 'MM-DD' }, lunar(t) → { md, eve }, term(t) → name }:
// a gate whose answer is not given (no t, no lunar calendar) keeps the entry off. `state` is read as `key`.
function timeOk(w, o){
  const has = k => w[k] != null;
  if (!['hours', 'weekdays', 'date', 'lunar', 'solar_term'].some(has)) return true;
  if (!o || o.t == null) return false;
  const d = new Date(o.t), pad = n => String(n).padStart(2, '0'), md = `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (has('hours')){
    const m = String(w.hours).match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/); if (!m) return false;
    const now = d.getHours() * 60 + d.getMinutes(), a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4];
    if (!(a <= b ? now >= a && now <= b : now >= a || now <= b)) return false;
  }
  if (has('weekdays') && ![].concat(w.weekdays).map(Number).includes(d.getDay())) return false;
  if (has('date')){ const want = /^\d{2}-\d{2}$/.test(w.date) ? w.date : o.dates && o.dates[w.date]; if (!want || want !== md) return false; }
  if (has('lunar')){ const l = typeof o.lunar === 'function' ? o.lunar(o.t) : null; if (!l || !(w.lunar === 'eve' ? l.eve : l.md === w.lunar)) return false; }
  if (has('solar_term')){ const n = typeof o.term === 'function' ? o.term(o.t) : null; if (!n || n !== w.solar_term) return false; }
  return true;
}
// a 世界书 entry's own id, as a gate's `unlock` / a bond's `unlocks[].entry` names it: extensions.modu.id when the card
// gives one (酒馆's own uid is a number it may renumber), else its id / uid
const entryId = e => { const m = e && e.extensions && e.extensions.modu; const v = m && m.id != null ? m.id : e ? (e.id != null ? e.id : e.uid) : null; return v == null ? null : String(v); };
function loreWhen(entry, view, o){
  const ext = entry && entry.extensions && entry.extensions.modu, w0 = ext && ext.when;
  if (!w0 || typeof w0 !== 'object') return true;
  const w = Object.assign({}, w0, { key: w0.key != null ? w0.key : w0.state });
  if (!timeOk(w, o)) return false;
  if (w.key == null) return true;
  const s = view ? view[keyIn(view, w.key)] : null;
  if (!s) return false;
  const at = w.at != null ? w.at : w.min, u = ids(s.unlocked);
  if (at == null && w.id == null) return true;
  if (at != null && s.value >= num(at, Infinity)) return true;
  // an id once opened stays open (gates never re-lock): the rule's id, or the entry's own id
  return (w.id != null && u.includes(String(w.id))) || (entryId(entry) != null && u.includes(entryId(entry)));
}
// next-layer hints ("undertow", pure): on a given day, with the key's undertow chance, one line from the next
// gate above the value: a 世界书 entry whose when.key is this key and whose when.at is that gate, with a line
// in extensions.modu.undertow; entries flagged st_only (extensions.modu.st_only, or a comment with ~undertow)
// are skipped. The draw is the same all day (seeded by day and key). → { key, at, line, entry } | null.
// The line goes into the day record's hints and that day's context as "known, never said", never his words.
function undertowFor(decl, value, entries, day){
  if (!decl || !decl.undertow || !decl.undertow.chance) return null;
  const next = decl.gates.find(g => g.at > value); if (!next) return null;
  const seed = h => { let x = 2166136261; for (const c of String(h)) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x / 4294967296; };
  if (seed(day + '|' + decl.key) >= decl.undertow.chance) return null;
  const pool = [].concat(entries || []).filter(e => {
    const m = e && e.extensions && e.extensions.modu; if (!m || typeof m.undertow !== 'string' || !m.undertow.trim()) return false;
    if (m.st_only || /~undertow/.test(String(e.comment || ''))) return false;
    const w = m.when || {}, at = w.at != null ? w.at : w.min, id = entryId(e);
    // in the next gate: the gate opens this entry (by its id), or its when rule names this key at that gate
    if (id != null && next.unlock.includes(id)) return true;
    return keyNorm(w.key != null ? w.key : w.state) === keyNorm(decl.key) && (num(at, NaN) === next.at || (w.id != null && next.unlock.includes(String(w.id))));
  });
  if (!pool.length) return null;
  const e = pool[Math.floor(seed(day + '#' + decl.key) * pool.length)];
  return { key: decl.key, at: next.at, line: e.extensions.modu.undertow.trim(), entry: entryId(e) != null ? entryId(e) : (e.comment || '') };
}
// the away effect (pure; mood only, never the value): away = { after_days, mood, recover_days } from params;
// herDays = the days she was with him ('YYYY-MM-DD', any order); today = 'YYYY-MM-DD'. After a gap of at least
// after_days, his mood on return is `mood`, fading over recover_days consecutive days with her; a gap of a day or
// more before that resets the recovery (counted again from the new return) and the mood stays. → { mood, strength (1 → 0), since } | null
function awayEffect(away, herDays, today){
  if (!away || typeof away !== 'object' || !(num(away.after_days, 0) > 0)) return null;
  if (!away.mood) away = Object.assign({}, away, { mood: 'low' });   // an away block that names no mood means 'low'
  const N = num(away.after_days, 0), M = Math.max(1, num(away.recover_days, 1));
  const days = [...new Set(ids(herDays))].filter(d => d <= today).sort();
  const gap = (a, b) => daysBetween(new Date(a + 'T12:00'), new Date(b + 'T12:00'));
  if (!days.length) return null;
  // walk her days in order: a long gap starts it (from the return), each next day with her counts toward recovery,
  // any other gap while it lasts restarts the count from the new return (the mood stays), M days done ends it
  let since = null, done = 0;
  for (let i = 1; i < days.length; i++){
    const g = gap(days[i - 1], days[i]);
    if (g >= N){ since = days[i]; done = 0; }
    else if (since){ if (g === 1) done++; else { since = days[i]; done = 0; } }
    if (since && done >= M){ since = null; done = 0; }
  }
  const last = days[days.length - 1], g = gap(last, today);
  if (g >= N) return { mood: String(away.mood), strength: 1, since: last };   // away now: how he will be when she comes
  if (!since) return null;
  if (g > 1) return { mood: String(away.mood), strength: 1, since };         // she left again mid-recovery: it starts over when she is back
  return { mood: String(away.mood), strength: Math.round((1 - done / M) * 100) / 100, since };
}

// --- the open companion's state, through records (state/<key>.json) ---------------------------------------
// a sync copy { key: { value, unlocked } } for the 世界书 rule (loreWhen) and the context, read on load and after each change
core.stateView = {}; let stateRead = Promise.resolve();
function declared(){ return stateDecls(store.card, core.paramsFile ? core.paramsFile() : null); }
// `since` = the first time Modu saw this key declared for this companion (his first load with the card); the start
// record is written then, so min_days counts from it (days of a chat imported from elsewhere do not count).
// Settling (decay, gates that min_days now opens, a due drip) is written back, so it advances on a quiet card too.
const sameRec = (a, b) => a && b && a.value === b.value && JSON.stringify(a.unlocked) === JSON.stringify(b.unlocked) && JSON.stringify(a.queued || []) === JSON.stringify(b.queued || []) && (a.dripAt || 0) === (b.dripAt || 0);
async function settleKey(k, d, t, R = records){
  let r = null; try { r = await R.get(STATE_TYPE, stateId(k)); } catch {}
  const s = stateSettle(d, r || stateStart(d, t), t);
  if (!r || !sameRec(r, s)){
    s.rev = (r ? Number(r.rev) || 0 : 0) + 1;
    const w = await R.commit(STATE_TYPE, Object.assign(s, { id: stateId(k), key: k, at: r ? (r.at || t) : t }), { writer: 'core', app: 'state' });
    return w.ok ? w.record : (w.record || s);
  }
  return r;
}
async function readState(t){
  // His keys, his folder and his load, taken now: a read that ends after she opened someone else writes only his records
  const ds = declared(), view = {}, ms = t == null ? now().getTime() : +t, R = records.bound ? records.bound() : records, gen = core.storeGen;
  for (const k of Object.keys(ds)){ if (gen !== core.storeGen) break; let r; try { r = await settleKey(k, ds[k], ms, R); } catch(e){ console.error(e); r = stateStart(ds[k], ms); } view[k] = { value: r.value, unlocked: ids(r.unlocked), hidden: ds[k].hidden }; }
  if (gen === core.storeGen) core.stateView = view;
  return clone(view);
}
function refreshState(t){ const go = () => readState(t); stateRead = stateRead.then(go, go); return stateRead; }
listeners.add(ev => { if (ev === 'params' || ev === 'loaded') refreshState(); });
// the away effect for the open companion at t (default now): params away, else params bond.away, else a declared
// key's own away; her days from the chat. → { mood, strength, since, gap, day, how, never } | null (gap: the days she was gone
// before `since`; day = which day of her return this is (1 = the day she came back), how = the card's own words
// for that day when its away block has them (on_return.day1, day2 … , else on_return.after once they run out), never = its
// `never` list as one line ('' when the card gives none)
function awayNow(t){
  const p = core.paramsFile ? core.paramsFile() : null, ds = declared(), pa = core.param ? core.param('away', null) : null;
  const away = (pa && typeof pa === 'object' ? pa : null) || (p && p.bond && p.bond.away) || (Object.values(ds).find(d => d.away) || {}).away || null;
  if (!away) return null;
  const ms = t == null ? now().getTime() : +t, today = isoDay(new Date(ms));
  const days = [...new Set((store.msgs || []).filter(m => m && m.is_user).map(m => msgDate(m)).filter(d => d && d.getTime() <= ms).map(d => isoDay(d)))].sort();
  const e = awayEffect(away, days, today); if (!e) return null;
  const i = days.indexOf(e.since), before = i > 0 ? days[i - 1] : null;
  const day = Math.max(1, days.filter(d => d >= e.since).length + (days.includes(today) ? 0 : 1));
  const ret = away.on_return && typeof away.on_return === 'object' ? away.on_return : {}, word = v => typeof v === 'string' ? v.trim() : '';
  const how = word(ret['day' + day]) || (Object.keys(ret).some(k => /^day\d+$/.test(k)) ? word(ret.after) : '');
  const never = [].concat(away.never || ret.never || []).filter(x => typeof x === 'string' && x.trim()).join('；');
  return Object.assign(e, { gap: before ? daysBetween(new Date(before + 'T12:00'), new Date(e.since + 'T12:00')) : 0, day, how, never });
}
// the reply-tag rule for the open companion's declared keys ('' with none). The model learns each key's name and
// how far one turn may move it, never its value; hidden as ever: never named to her, never a number.
function stateRule(){
  // hidden (default true): he never names it or hints at it; hidden false: he may speak of it in his own words. Either way
  // no number: Modu shows none on screen and he never says one (no form, no bar for any card state)
  const ds = declared(), keys = Object.keys(ds); if (!keys.length) return '';
  const one = k => { const d = ds[k]; return `「${k}」 (in steps of ${d.step}${isFinite(d.turn_max) ? `, at most ${d.turn_max} in one reply` : ''})`; };
  const hid = keys.filter(k => ds[k].hidden), open = keys.filter(k => !ds[k].hidden);
  return `${store.name || 'You'} keeps ${keys.length > 1 ? 'some quiet measures' : 'a quiet measure'} of how things stand between you: ${keys.map(one).join(', ')}. When something in this exchange really moves one, add on its own line after your reply [state: ${keys[0]}+${ds[keys[0]].step} a few words why] (or −); at most one such line, and most replies need none. She never sees the tag or any number, and you never say a number.` +
    (hid.length ? ` Never name ${hid.map(k => `「${k}」`).join(', ')} or hint at ${hid.length > 1 ? 'them' : 'it'} in your words.` : '') +
    (open.length ? ` ${open.map(k => `「${k}」`).join(', ')} you may speak of in your own words when it fits.` : '');
}
// a [state: …] tag read against the declared keys, longest first (NFKC, any case), so a key holding a sign
// or a digit (stage-2) is never cut short; → { key, delta, why } | null (no declared key starts it: the plain parse stands)
function stateFromTag(raw){
  const s = String(raw == null ? '' : raw).normalize('NFKC').trim(), low = s.toLowerCase();
  for (const k of Object.keys(declared()).sort((a, b) => b.length - a.length)){
    const n = keyNorm(k); if (!low.startsWith(n)) continue;
    const m = s.slice(n.length).match(/^\s*([+\-−])\s*(\d+(?:\.\d+)?)\s*[,，:：]?\s*([\s\S]*)$/); if (!m) continue;
    const v = parseFloat(m[2]); if (!isFinite(v) || !v) continue;
    return { key: k, delta: /[\-−]/.test(m[1]) ? -v : v, why: m[3].trim().slice(0, 120) };
  }
  return null;
}
const state = {
  // → { key: decl } for the open companion (copies); {} for a card with no state
  declared(){ return clone(declared()); },
  // → { value, unlocked, hidden, rev } or null (an undeclared key)
  async get(key){
    const ds = declared(); key = keyIn(ds, key); const d = ds[key]; if (!d) return null;
    const t = now().getTime(); let r = null; try { r = await records.get(STATE_TYPE, stateId(key)); } catch {}
    r = stateSettle(d, r || stateStart(d, t), t);
    return { value: r.value, unlocked: r.unlocked.slice(), hidden: d.hidden, rev: r.rev || 0, tier: stateTier(d, r.value) };
  },
  // the only way a value moves: → { ok, value, applied, reason }. An undeclared key is refused (reason 'undeclared')
  // and nothing is written. o: { writer ('model' for a reply tag, an app's id, 'her'), turn (one change per turn) }
  async nudge(key, delta, why, o = {}){
    const ds = declared(); key = keyIn(ds, key) || String(key); const d = ds[key]; if (!d) return { ok: false, value: null, applied: 0, reason: 'undeclared' };
    const R = records.bound ? records.bound() : records, gen = core.storeGen;   // His record, bound at the call
    await stateRead.catch(() => {});   // the start record (written on load) first, so the two never race
    if (gen !== core.storeGen) return { ok: false, value: null, applied: 0, reason: 'moved' };
    const t = now().getTime(); let r = null; try { r = await R.get(STATE_TYPE, stateId(key)); } catch {}
    const res = stateApply(d, r || stateStart(d, t), delta, why, Object.assign({}, o, { at: t }));
    const opened = !r || !sameRec(r, res.rec) || res.carried;
    if (res.applied || opened){
      if (!res.applied) res.rec.rev = (Number(r.rev) || 0) + 1;
      const w = await R.commit(STATE_TYPE, Object.assign(res.rec, { id: stateId(key), key, at: t }), { writer: res.applied ? res.rec.writer : 'core', app: 'state' });
      if (!w.ok) return { ok: false, value: w.record ? w.record.value : res.rec.value, applied: 0, reason: 'clash' };
    }
    await refreshState();
    if (res.applied) emit('state', { key, value: res.rec.value, applied: res.applied });
    return { ok: !!res.applied, value: res.rec.value, applied: res.applied, reason: res.reason };
  },
  // sync, from the copy: is this 世界书 entry on? (an entry with no when is)
  // o: the time gates' { t, dates, lunar, term } (t defaults to now())
  when(entry, o){ return loreWhen(entry, core.stateView, Object.assign({ t: now().getTime() }, o)); },
  view(){ return clone(core.stateView); },
  refresh: () => refreshState(),
  // once a day (the scheduler's daily job), or any time: settle every declared key at t (default now) and write it
  // back: decay, min_days gates, the next drip. → the view { key: { value, unlocked, hidden } }
  settle: t => refreshState(t),
  // the day's next-layer hints for the open companion, from his card's 世界书 (lore books and character_book)
  undertow(day){
    const ds = declared(), card = store.card || {}, inCard = (card.extensions && card.extensions.modu && card.extensions.modu.lore) || [];
    // the 世界书 files beside his card count too (a book of the same name already in an older card, once)
    const names = new Set([].concat(inCard).map(b => String((b && b.name) || ''))), beside = core.folderData && Array.isArray(core.folderData.lore) ? core.folderData.lore.filter(b => b && !names.has(String(b.name || ''))) : [];
    const books = [].concat(card.character_book || [], inCard, beside);
    const entries = []; for (const b of books){ const e = b && b.entries; if (Array.isArray(e)) entries.push(...e); else if (e && typeof e === 'object') entries.push(...Object.values(e)); }
    return Object.keys(ds).map(k => undertowFor(ds[k], (core.stateView[k] || {}).value != null ? core.stateView[k].value : ds[k].start, entries, day || isoDay(now()))).filter(Boolean);
  },
  away: awayEffect,
  // the away effect now, for the open companion; the reply-tag rule; the record id of a key
  awayNow, rule: stateRule, id: stateId, fromTag: stateFromTag,
  // the pure engine, for hosts and tests
  engine: { decl: stateDecl, decls: stateDecls, start: stateStart, settle: stateSettle, apply: stateApply, when: loreWhen, undertow: undertowFor, away: awayEffect, tier: stateTier, problems: stateProblems, id: stateId },
};

Object.assign(core, { STATE_TYPE, stateDecls, stateProblems, stateApply, loreWhen, undertowFor, awayEffect, state, refreshState });
})(globalThis[Symbol.for('modu.core')]);
// app/core/jobs.js: jobs: everything that should happen later (a kept promise, an order arriving, his post), booked through the core; and the bell, how a due job reaches her.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, clone, now, records, RECORD_TYPE } = core;

// A job is a record in his folder, job/<id>.json, so it survives a reload, a backup and another host:
//   { v, id, kind, at (ms: when it is due), expire? (ms: after it, it is dropped, never run late), force? (true:
//     due even in her quiet hours / over the day's cap; the scheduler decides what that means), owner (an app's
//     id, or 'core' / 'life'), payload (the owner's own JSON), state: 'pending' | 'done' | 'dropped', writer, rev }
// Apps book jobs only here (never their own timers for his life), and say the kinds they book when they register
// (`jobs: { kinds: [...] }`); the core never reads a payload and never knows an app.
// Running them: each owner says once how its jobs are done
// (handle(owner, fn)), and run(t) (called by the one clock, app/core/clock.js; never a timer here) takes the due
// jobs soonest first, drops the expired ones, and runs each through its owner exactly once.
const JOB_TYPE = 'job', STATES = ['pending', 'done', 'dropped'];
const OWNER = /^(?:core|life|[a-z][a-z0-9-]{0,31})$/;
function checkJob(j){
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('任务必须是一个对象');
  if (!RECORD_TYPE.test(String(j.kind || ''))) throw new Error(`任务种类「${j.kind}」无法使用`);
  if (!OWNER.test(String(j.owner || ''))) throw new Error(`任务的主人「${j.owner}」无法使用`);
  if (!isFinite(Number(j.at))) throw new Error('任务需要一个时间');
}
// A job with the id of one already booked is never booked again: the stored one comes back unchanged (a done or
// dropped job is never revived, so a job runs once whoever books or runs it). Writes go through records.commit.
// Every function below reads and writes through R, the records of one companion; the plain jobs binds R when each
// call is made (records.bound()), so a call's read and its write are in one folder; jobs.bound(R) keeps one companion's for good
function makeJobs(R0){
const Rof = () => R0 || records.bound();
// whose job it is: the companion whose folder holds it, on every job event (a shell files its alarm under him)
const whose = R => R && R.companion != null ? String(R.companion) : String(core.currentId || '');
async function add(job, R = Rof()){
  checkJob(job);
  if (job.id){ const had = await get(job.id, R); if (had) return had; }
  const t = now().getTime(), j = { v: 1, kind: String(job.kind), at: Number(job.at), owner: String(job.owner), payload: job.payload == null ? null : clone(job.payload),
    state: 'pending', writer: String(job.writer || job.owner), rev: 1, made: t };
  if (job.id) j.id = String(job.id);
  if (job.expire != null && isFinite(Number(job.expire))) j.expire = Number(job.expire);
  if (job.force === true) j.force = true;
  const w = await R.commit(JOB_TYPE, j, { writer: j.writer, app: 'job' });
  if (!w.ok) return w.record;   // another writer booked the same id first
  emit('job', { op: 'add', job: w.record, companion: whose(R) });
  return w.record;
}
async function get(id, R = Rof()){ try { return await R.get(JOB_TYPE, String(id)); } catch { return null; } }
async function mark(id, state, writer, why, R = Rof()){
  const j = await get(id, R); if (!j) return null;
  if (j.state !== 'pending') return j;   // a job ends once: the first writer wins
  const w = await R.commit(JOB_TYPE, Object.assign({}, j, { state, rev: (Number(j.rev) || 0) + 1, ended: now().getTime() }, why ? { why: String(why).slice(0, 40) } : {}), { writer: String(writer || j.writer), app: 'job' });
  if (!w.ok) return w.record;            // someone ended it in between: theirs stands
  emit('job', { op: state === 'done' ? 'done' : 'drop', job: w.record, companion: whose(R) });
  return w.record;
}
// a pending job moved to a later time (its owner said "not yet": her quiet hours, he is asleep); `at` only grows
async function move(id, at, writer, R = Rof()){
  const j = await get(id, R); if (!j || j.state !== 'pending' || !isFinite(Number(at))) return j;
  const w = await R.commit(JOB_TYPE, Object.assign({}, j, { at: Math.max(Number(at), j.at), rev: (Number(j.rev) || 0) + 1 }), { writer: String(writer || j.owner), app: 'job' });
  if (w.ok) emit('job', { op: 'move', job: w.record, companion: whose(R) });
  return w.record;
}
// → job[] by `at` (soonest first); o: { owner?, kind?, state? }
async function list(o = {}, R = Rof()){
  let all = []; try { all = await R.list(JOB_TYPE); } catch { all = []; }
  return all.filter(j => (!o.owner || j.owner === o.owner) && (!o.kind || j.kind === o.kind) && (!o.state || j.state === o.state));
}
// → the pending jobs whose time has come (at ≤ t) and not past their expire, soonest first. A read: it changes nothing.
async function due(t, R = Rof()){
  const ms = t == null ? now().getTime() : +t;
  return (await list({ state: 'pending' }, R)).filter(j => j.at <= ms && !(j.expire != null && j.expire < ms));
}

// --- running them ---------------------------------------------------------------------------------------------
// handle(owner, fn): how this owner's jobs are done. fn(job, { t, late, batch }) may return 'drop' (or { drop: why }),
// { at } (not yet: moved to a later time), 'wait' (left as it is, tried on the next run), or anything else (done).
// A job whose owner has not said yet (an app still loading) waits. A handler that throws is tried again later
// (1, 5, 15, 60 minutes), then dropped as 'failed': never a loop.
const handlers = new Map(), inflight = new Set(), RETRY = [1, 5, 15, 60];
// Before its handler runs, a job is claimed ({ by: this realm, at }) with a rev-checked write, so two pages on one store
// (two tabs) never both run it: the loser of the write, or anyone seeing a fresh claim of another's, skips it. A claim
// older than CLAIM_MS (its page went away mid-run) may be taken over.
const ME = Math.random().toString(36).slice(2, 10), CLAIM_MS = 2 * 60000;
function handle(owner, fn){
  if (!OWNER.test(String(owner || ''))) throw new Error(`任务的主人「${owner}」无法使用`);
  if (typeof fn === 'function') handlers.set(String(owner), fn); else handlers.delete(String(owner));
  return [...handlers.keys()];
}
// run(t?, { cap? }) → { ran: [job], dropped: [{ job, why }], waiting }: one round. The expired ones are dropped
// (why 'expired'); then at most `cap` due jobs (default 20) run, soonest first, each once (a job another run or
// another writer has ended is skipped). `batch` tells a handler what else is due in this round (the scheduler's
// flood cap on catch-up reads it). One round at a time: a second call waits for the first.
let round = null;
function run(t, o = {}){
  if (round) return round;
  round = (async () => {
    // The round's jobs are the folder open when it began (R): every read, claim and end in it goes there, whoever is open later
    // ctx.companion (H): the round's companion, bound once here (companionOf): a handler takes him from it, and is called only
    // while he is still the one open; a job whose companion she has left meanwhile stays pending as it was (its claim given back)
    // for his next open, never run on another's state; one of a companion she deleted is left alone (nothing is written)
    const H = core.companionOf ? core.companionOf() : null, R = H ? H.records : records.bound();
    const ms = t == null ? now().getTime() : +t, cap = Math.max(1, Number(o.cap) || 20), ran = [], dropped = [];
    const pending = await list({ state: 'pending' }, R);
    for (const j of pending) if (j.expire != null && j.expire < ms){ const r = await mark(j.id, 'dropped', 'core', 'expired', R); if (r) dropped.push({ job: r, why: 'expired' }); }
    const due = pending.filter(j => j.at <= ms && !(j.expire != null && j.expire < ms)).sort((a, b) => a.at - b.at || (a.made || 0) - (b.made || 0));
    const batch = due.map(j => clone(j));
    for (const j of due.slice(0, cap)){
      const fn = handlers.get(j.owner);
      if (!fn || inflight.has(j.id)) continue;
      inflight.add(j.id);
      try {
        const fresh = await get(j.id, R); if (!fresh || fresh.state !== 'pending' || fresh.at > ms) continue;
        const wall = Date.now();
        if (fresh.claimed && fresh.claimed.by !== ME && wall - (Number(fresh.claimed.wall) || 0) < CLAIM_MS) continue;
        const cl = await R.commit(JOB_TYPE, Object.assign({}, fresh, { claimed: { by: ME, at: ms, wall }, rev: (Number(fresh.rev) || 0) + 1 }), { writer: String(fresh.writer || 'core'), app: 'job' });
        if (!cl.ok) continue;   // another page claimed it first
        // two pages may both pass the rev check on a store with no transaction: wait a moment and read the claim back;
        // the claim that stands runs the job
        if (typeof setTimeout === 'function') await new Promise(res => setTimeout(res, 30));
        const back = await get(j.id, R); if (!back || back.state !== 'pending' || !back.claimed || back.claimed.by !== ME) continue;
        let r;
        if (H && H.gone()) break;
        if (H && !H.live()) r = 'wait';   // she opened someone else between the claim and now: his, for his next open
        else try { r = await fn(clone(cl.record), Object.assign({ t: ms, late: Math.max(0, ms - fresh.at), batch }, H ? { companion: H } : {})); }
        catch(e){
          console.error(e);
          const now2 = await get(j.id, R) || cl.record, tries = (Number(now2.tries) || 0) + 1;
          if (tries > RETRY.length){ const d = await mark(j.id, 'dropped', 'core', 'failed', R); if (d) dropped.push({ job: d, why: 'failed' }); }
          else { await R.commit(JOB_TYPE, Object.assign({}, now2, { tries, claimed: null, rev: (Number(now2.rev) || 0) + 1 }), { writer: 'core', app: 'job' }); await move(j.id, ms + RETRY[tries - 1] * 60000, 'core', R); }
          continue;
        }
        if (H && H.gone()) break;   // deleted while his job ran: nothing more is written for him
        if (r === 'wait'){ const w2 = await get(j.id, R); if (w2 && w2.state === 'pending') await R.commit(JOB_TYPE, Object.assign({}, w2, { claimed: null, rev: (Number(w2.rev) || 0) + 1 }), { writer: 'core', app: 'job' }); continue; }
        if (r === 'drop' || (r && r.drop)){ const d = await mark(j.id, 'dropped', j.owner, r.drop || 'owner', R); if (d) dropped.push({ job: d, why: r.drop || 'owner' }); }
        else if (r && isFinite(Number(r.at)) && Number(r.at) > ms) await move(j.id, Number(r.at), j.owner, R);
        else { const d = await mark(j.id, 'done', j.owner, undefined, R); if (d) ran.push(d); }
      } finally { inflight.delete(j.id); }
    }
    return { ran, dropped, waiting: Math.max(0, due.length - cap) };
  })().finally(() => { round = null; });
  return round;
}
// the soonest time any pending job is due (or expires), or null: the clock skips rounds until then
async function next(){
  let t = null;
  for (const j of await list({ state: 'pending' }, Rof())) for (const x of [j.at, j.expire]) if (x != null && isFinite(x) && (t == null || x < t)) t = x;
  return t;
}
// ended jobs older than `days` (default 14) are removed from his folder: they did their work
async function prune(days = 14){
  const before = now().getTime() - days * 864e5; let n = 0;
  const R = Rof(); for (const j of await list({}, R)) if (j.state !== 'pending' && (j.ended || j.at) < before){ try { await R.remove(JOB_TYPE, j.id); n++; } catch {} }
  return n;
}
return { add: j => add(j), get: id => get(id), list: o => list(o), due: t => due(t), cancel: id => mark(id, 'dropped', 'her'), done: (id, writer) => mark(id, 'done', writer), drop: (id, writer, why) => mark(id, 'dropped', writer, why),
  move: (id, at, writer) => move(id, at, writer), run, next, prune, handle, ownersNow: () => [...handlers.keys()], records: R0 || records };
}
const base = makeJobs(null);
const jobs = Object.assign(base, { STATES: STATES.slice(),
  // The same jobs, fixed to one companion's records (a bound records from records.bound() or companionOf().records)
  bound: R => { const b = makeJobs(R); delete b.run; delete b.handle; delete b.ownersNow; return b; } });
Object.defineProperty(jobs, 'owners', { get(){ return base.ownersNow(); }, enumerable: true });

// --- the bell: how a due job reaches her (a named seam) ------------------------------------------------------
// ring(note) with note = { title, line, app?, job?, at?, tag? }: the core emits `bell` with it, and calls the host's
// ringer when one is set. The page shows it as an in-page notice (a toast; the system notification only if she
// already allowed it, as watch's notify). A native shell can set a ringer that posts a local notification
// while the phone is locked. The bell decides nothing (whether to ring is the scheduler's and her settings').
let ringer = null;
const bell = {
  set(fn){ ringer = typeof fn === 'function' ? fn : null; return !!ringer; },
  async ring(note){
    const n = Object.assign({ at: now().getTime() }, clone(note || {}));
    if (!n.line && !n.title) throw new Error('铃声需要一句话');
    emit('bell', n);
    if (ringer){ try { await ringer(n); } catch(e){ console.error(e); } }
    return n;
  },
  get host(){ return !!ringer; },
};

Object.assign(core, { JOB_TYPE, jobs, bell });
})(globalThis[Symbol.for('modu.core')]);
// app/core/day.js: his day record: what he does today, slot by slot, written ahead and shown only as each slot's time comes.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { clone, now, isoDay, records } = core;

// day/<YYYY-MM-DD>.json in his folder (records are one folder deep):
//   { v, id = day, day, slots: [{ at, until, where, doing, why, busy, kind, mood }], her: [{ at, app, line, what }],
//     entry (his evening line about the day, '' until written), hints? ([{ key, line }]: known, never said),
//     writer, rev, at }
// `slots` are written ahead (one sketch a day) and are hidden until their time: every read for her or
// for his prompt goes through visible(day, t), which keeps only the slots that have begun. `kind` is one
// of the doings an app offered (takes and offers) or '' for an ordinary slot; a past slot of an
// offered kind is handed to the apps that take it. `her` is her part of the day, from each app's today(day)
// hook (and the event log), never by a model call. `mood` is the slot's mood word; `what` an
// app's own short kind for a line of hers. A slot may carry `said` (his own words in chat
// that set it: a plan he stated for that time) and `said_at` (when he said it), only when there are some. life.js also keeps `from` ('sketch' | 'skeleton'), `aged` (ms: told to
// the memory source) and `line` (a skeleton day's one-liner); a reader keeps fields it does not know. The sketch,
// the status, her part, the evening and the age-out are app/life.js's.
const DAY_TYPE = 'day', DAY_ID = /^\d{4}-\d{2}-\d{2}$/;
function dayShape(r){
  r = r && typeof r === 'object' ? r : {};
  const slot = s => ({ at: Number(s.at) || 0, until: Number(s.until) || 0, where: String(s.where || ''), doing: String(s.doing || ''), why: String(s.why || ''), busy: s.busy === true, kind: String(s.kind || ''), mood: String(s.mood || ''), ...(s.said ? { said: String(s.said) } : {}), ...(s.said && Number(s.said_at) ? { said_at: Number(s.said_at) } : {}) });
  return Object.assign({}, r, { v: r.v || 1, day: String(r.day || r.id || ''), slots: [].concat(r.slots || []).filter(s => s && typeof s === 'object').map(slot).sort((a, b) => a.at - b.at),
    her: [].concat(r.her || []).filter(h => h && h.line).map(h => ({ at: Number(h.at) || 0, app: String(h.app || ''), line: String(h.line), what: String(h.what || '') })),
    entry: String(r.entry || ''), hints: [].concat(r.hints || []).filter(h => h && h.line) });
}
// pure: the record as it may be seen at time t: slots that have not begun are left out
function visible(rec, t){
  const r = dayShape(rec), ms = t == null ? now().getTime() : +t;
  r.slots = r.slots.filter(s => s.at <= ms);
  return r;
}
// pure: the slot he is in at time t, or null
function slotAt(rec, t){ const ms = +t; return dayShape(rec).slots.filter(s => s.at <= ms && (!s.until || ms < s.until)).pop() || null; }
const day = {
  // → the record (whole, slots ahead included: for the scheduler and his prompt-side code; draw only visible()) or null
  async get(d){ d = d || isoDay(now()); if (!DAY_ID.test(d)) throw new Error(`日期「${d}」无法使用`); try { const r = await records.get(DAY_TYPE, d); return r ? dayShape(r) : null; } catch { return null; } },
  // writes it with the header (first writer wins on a rev clash) → { ok, record }
  async put(rec, o = {}){
    const r = dayShape(rec); if (!DAY_ID.test(r.day)) throw new Error(`日期「${r.day}」无法使用`);
    return records.commit(DAY_TYPE, Object.assign(r, { id: r.day, at: Number(rec.at) || new Date(r.day + 'T00:00').getTime() }), { writer: o.writer || rec.writer || 'life', app: 'life' });
  },
  visible, slotAt, shape: dayShape, TYPE: DAY_TYPE,
};

Object.assign(core, { DAY_TYPE, day });
})(globalThis[Symbol.for('modu.core')]);
// app/core/logs.js: logs: where each chat message came from (`where`), and how his memory treats each source (`memory.treat`).
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
//
// Apps write logs, and logs are logs; each entry says where it came
// from. Memory is made in one place, at consolidation, and the difference between sources is taken into account there,
// by a table per companion with Modu's recommendations as defaults that she may overwrite.
(function(core){
'use strict';
const { store, isoDay, msgDate, records } = core;

// --- where: on a chat message ----------------------------------------------------------------------------
// A chat message (酒馆 format, unchanged) may carry extra.modu_where. Absent means texting ('chat'), so an old chat
// reads as texting. Values: scene (线下), call, game:<id>, app:<id>; the field is open: any other value is kept
// as it came and treated as 'as-happened' (a new app never needs a change here). 'chat' itself is never written.
const WHERE_KEY = 'modu_where';
// a value as it is written: a string of 1 to 64 characters with no line breaks or control characters; '' = texting
function mark(v){
  if (typeof v !== 'string') return '';
  const s = v.trim();
  if (!s || s === 'chat' || s.length > 64 || /[\u0000-\u001f\u007f]/.test(s)) return '';
  return s;
}
// → where a message came from: its mark, or 'chat'
function where(m){ const v = m && m.extra && mark(m.extra[WHERE_KEY]); return v || 'chat'; }
// the count of her turns of a day by where: { chat: 12, scene: 3 } (a turn begins with her message; chat cards left out)
function turns(day, msgs){
  const out = {};
  for (const m of msgs || store.msgs || []){
    if (!m || !m.is_user || m.is_system || (core.chatCardKind && core.chatCardKind(m))) continue;
    const d = msgDate(m); if (!d || isoDay(d) !== day) continue;
    const w = where(m); out[w] = (out[w] || 0) + 1;
  }
  return out;
}

// --- memory.treat: source → treatment, per companion -------------------------------------------------------
// as-happened: kept as it happened; as-story: kept marked as a story; not-kept: left out of memory.
const TREATMENTS = Object.freeze(['as-happened', 'as-story', 'not-kept']);
// Modu's recommendations. A key is a where value or its kind before the ':' (game:chess →
// game); '*' is any other source. 'story' is kept for 小剧场 and 番外, which are not built yet.
const DEFAULTS = Object.freeze({ chat: 'as-happened', scene: 'as-happened', game: 'as-happened', call: 'as-happened', story: 'as-story', '*': 'as-happened' });
const KEY = /^(?:\*|[a-z][a-z0-9-]{0,31}(?::[A-Za-z0-9_-]{1,31})?)$/;
// the treatment of a where value under a table: the value itself, then its kind, then '*'; never anything but the three
function treatment(w, table){
  const t = table && typeof table === 'object' ? table : DEFAULTS, v = mark(String(w == null ? '' : w)) || 'chat', kind = v.split(':')[0];
  for (const k of [v, kind, '*']) if (Object.prototype.hasOwnProperty.call(t, k) && TREATMENTS.includes(t[k])) return t[k];
  return 'as-happened';
}
// her choices live in his folder: the record memory-treat/table { v, treat: { <key>: <treatment> } }
const TTYPE = 'memory-treat', TID = 'table';
function clean(o){
  const out = {};
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (KEY.test(k) && TREATMENTS.includes(v)) out[k] = v;
  return out;
}
const treat = {
  defaults: DEFAULTS, treatments: TREATMENTS,
  // → the table for the companion open now: the defaults with her own rows over them
  async get(){
    let r = null; try { r = await records.get(TTYPE, TID); } catch {}
    return Object.assign({}, DEFAULTS, clean(r && r.treat));
  },
  // set({ scene: 'not-kept' }) adds or changes her rows (a row with an unknown treatment or key is left out);
  // a row set to null goes back to the default; set(null) puts every row back. → the table now
  async set(rows){
    const R = records.bound();   // read and written in the folder open now, whoever is open when it lands
    let r = null; try { r = await R.get(TTYPE, TID); } catch {}
    let mine = rows === null ? {} : Object.assign({}, clean(r && r.treat));
    if (rows && typeof rows === 'object') for (const [k, v] of Object.entries(rows)){ if (v === null) delete mine[k]; }
    mine = Object.assign(mine, clean(rows));
    if (!Object.keys(mine).length){ if (r) { try { await R.remove(TTYPE, TID); } catch {} } }
    else await R.commit(TTYPE, { id: TID, v: 1, treat: mine, at: core.now().getTime() }, { writer: 'her', app: 'memory' });
    return Object.assign({}, DEFAULTS, mine);
  },
  of: treatment,
};

// --- at consolidation (Modu's own engine) -----------------------------------------------------------------
// forMemory(msgs) → { msgs, marks, table }: the messages his memory may read under her table (not-kept left out), each
// message's mark for the line the model reads (marks.get(m): '' for texting, so an old chat reads exactly as before),
// and the note that tells the model how to keep a scene, a game or a story. A chat with no mark is not looked at further
// (no record read, the same list back).
async function forMemory(msgs){
  const list = [].concat(msgs || []), marks = new Map();
  if (!list.some(m => m && m.extra && mark(m.extra[WHERE_KEY]))) return { msgs: list, marks, note: '', table: DEFAULTS };
  const table = await treat.get(), kept = [], seen = new Set();
  for (const m of list){
    const w = where(m), how = treatment(w, table);
    if (how === 'not-kept') continue;
    kept.push(m);
    if (w !== 'chat'){ marks.set(m, how === 'as-story' ? `${w}, a story` : w); seen.add(how === 'as-story' ? 'story' : w.split(':')[0]); }
  }
  const note = Object.keys(NOTES).filter(k => seen.has(k)).map(k => NOTES[k]).join(' ');
  return { msgs: kept, marks, note, table };
}
// what the memory model is told about a marked line, by the kind of its where (a source with no note is read as it came)
const NOTES = Object.freeze({
  scene: 'Lines marked "scene" are a scene the two of them played in person (线下): keep at most one short line of what happened in it, never its prose.',
  game: 'Lines marked "game:…" are a game: keep one line of what was played and how it went; the game\'s fiction is not his past.',
  story: 'Lines marked "a story" are a story they told together, not what happened: keep it only as a story.',
});
// a day's chat line may go into his memory: false only when every turn of that day came from a not-kept source
function keepsDay(counts, table){
  const ws = Object.keys(counts || {}).filter(w => counts[w] > 0);
  return !ws.length || ws.some(w => treatment(w, table) !== 'not-kept');
}

const logs = Object.freeze({ WHERE_KEY, mark, where, turns, treat: Object.freeze(treat), forMemory, keepsDay });
Object.assign(core, { logs });
})(globalThis[Symbol.for('modu.core')]);
// app/core/memory-source.js: the memory source: where his memory block comes from: Modu's own engine by default, or her own (an outside agent, another tool).
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { store, clone, now } = core;

// Modu's memory is a replaceable default. A source is plain text out and events in:
//   { id, recall({ recent, status, budget }) → text (or a Promise of it), tell?(event) }
//   recent: her and his last messages [{ who: 'her' | 'him', text, at }]; status: personaState(); budget: characters;
//   companion: { id, name } (whose memory: one outside memory may serve several companions; also on every event).
//   A recall that fails or takes longer than the knob memory.recall_timeout_ms (default 4000) counts as none this
//   turn: Modu's own block is used instead, and it is logged.
//   The text is placed where the memory block goes, as it comes. '' = nothing to say this turn.
//   event = { kind: 'chat' | 'day' | 'app' | 'absence', at, … }: chat { msgs: [{ who, text, at, where }] } after each turn;
//   day { day, record } when a day ages out (record.turns: her turns that day by where); app { app, line } (kept in the
//   seam, not for new apps: apps write logs, memory is made at consolidation); absence { from, to, days }.
// Nothing here assumes files, YAML, scores or fading: those are Modu's own engine's business, behind the seam.
// Modu's own source is the default: its engine (memory-engine.js: fading, threads, BM25, age-out, facts) builds
// the memory block itself and takes the same events; `memorySource.own` is that engine.
const companion = () => ({ id: core.currentId || '', name: store.name || '' });
const MODU = Object.freeze({ id: 'modu', recall: o => core.memoryOwn ? core.memoryOwn.recall(o) : null, tell: e => core.memoryOwn ? core.memoryOwn.tell(e) : undefined });
let source = MODU;
const LATE = Symbol('late');
core.recalled = null;   // { key, text }: the last recall of an outside source, for the synchronous memory block
const memorySource = {
  // use(source) → its id; use(null) puts Modu's own back. A source without recall is refused.
  use(s){
    if (s == null){ source = MODU; core.recalled = null; prime(); return source.id; }
    if (typeof s !== 'object' || typeof s.recall !== 'function') throw new Error('记忆来源需要 recall');
    source = Object.freeze({ id: String(s.id || 'outside'), recall: s.recall.bind(s), tell: typeof s.tell === 'function' ? s.tell.bind(s) : () => {},
      url: /^https?:\/\//.test(String(s.url || '')) ? String(s.url) : '' });
    core.recalled = null; prime(); return source.id;
  },
  get id(){ return source.id; },
  get outside(){ return source !== MODU; },
  // for the 记忆 page: where her own memory can be read and edited (an http(s) address the source gives as `url`), and
  // the text its last recall gave (what 记忆 shows, "the few he recalled lately")
  get link(){ return source.url || ''; },
  get last(){ return source !== MODU && core.recalled ? core.recalled.text : ''; },
  async recall(o = {}){ const v = await source.recall(Object.assign({ companion: companion() }, clone(o))); return v == null ? null : String(v); },
  // Modu's own: told at once, true when it took it. An outside source: an event it could not
  // take (its tell threw) waits in his folder, in order, and so does every event after it until the queue is handed over,
  // oldest first; true when it took the event or the event waits for it. A day keeps the retry it always had: while he is
  // away it is not taken (false), and his life tells it again at a later wake (life.js marks a day only once it was taken).
  // With nothing waiting, the source is told at once, as before. Modu's engine never steps in for him.
  async tell(e){
    if (!e || typeof e !== 'object' || !e.kind) return false;
    const ev = Object.assign({ at: now().getTime(), companion: companion() }, clone(e));
    if (ev.kind === 'day') countTurns(ev);
    // An event told for a companion other than the one open now (his answer that landed after she switched): Modu's
    // own engine works on the open store, so it is not told; an outside source is told once, with no queue (his queue is in
    // his folder, which is not the open one)
    if (String((ev.companion && ev.companion.id) || '') !== String(core.currentId || '')){
      if (source === MODU) return false;
      try { await told(source, ev); return true; } catch(err){ away(source, err); return false; }
    }
    if (source === MODU){ try { await source.tell(ev); return true; } catch(err){ console.error(err); return false; } }
    const keeps = ev.kind !== 'day';
    if (held.gen === core.storeGen && held.src === source && held.n === 0 && !ops) return direct(ev, keeps);
    try { return await withWait(() => tellOutside(ev, keeps)); } catch(err){ console.error(err); return false; }
  },
  // how many events wait for the outside source in use (kind: only those of that kind, e.g. 'chat' for her turns)
  // → Promise<number>; 0 for Modu's own, which never waits
  async waiting(kind){ if (source === MODU) return 0; const q = await waitQueue(source); return kind ? q.events.filter(x => x && x.kind === kind).length : q.events.length; },
  // hands the waiting events to the outside source now, oldest first → how many it took (each leaves the queue on its answer)
  flush(){ return source === MODU ? Promise.resolve(0) : withWait(() => handOver()); },
};
// a day event's record gains her turns of that day by where (logs.js): record.turns = { chat: 12, scene: 3 }
function countTurns(ev){
  if (!core.logs) return;
  const add = (day, rec) => { if (rec && typeof rec === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(String(day || ''))) rec.turns = core.logs.turns(String(day)); };
  add(ev.day, ev.record);
  for (const d of Array.isArray(ev.days) ? ev.days : []) if (d) add(d.day, d.record);
}
// --- the queue while he is away: one record per outside source in his folder, memory-wait/<the source's key> ----------
// { source: its id, events: [event…] }. The key is the source's id made safe for a record id (a short hash of it), so what
// waits for one outside source is never handed to another she chose later: it waits until that one is in use again.
const WTYPE = 'memory-wait';
function wid(src){ let h = 5381; for (const c of String(src.id)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return 's-' + h.toString(36); }
let wlock = Promise.resolve(), ops = 0;   // every change to a queue, one after another; how many are on their way
function withWait(fn){ ops++; const r = wlock.then(fn, fn), d = r.finally(() => { ops--; }); wlock = d.catch(() => {}); return d; }
// what is known of the open companion's queue without reading it: { who, src, n } (n null until read, after an open or a use)
let held = { who: null, gen: -1, src: null, n: null };
function prime(){
  const who = core.currentId, gen = core.storeGen, src = source; held = { who, gen, src, n: null }; if (src === MODU) return;
  withWait(async () => { const q = await waitQueue(src); if (held.gen === gen && held.src === src && core.storeGen === gen) held.n = q.events.length; }).catch(() => {});
}
core.listeners.add(ev => { if (ev === 'loaded') prime(); });
async function waitQueue(src){ try { const q = await core.records.get(WTYPE, wid(src)); return q && Array.isArray(q.events) ? q : { events: [] }; } catch { return { events: [] }; } }
async function putWait(src, events){
  if (!events.length){ try { await core.records.remove(WTYPE, wid(src)); } catch {} }
  else await core.records.commit(WTYPE, { id: wid(src), v: 1, source: src.id, events, at: now().getTime() }, { writer: 'core', app: 'memory' });
  held = { who: core.currentId, gen: core.storeGen, src, n: events.length };
  core.emit('memorywait', { id: src.id, waiting: events.length });
}
// his answer to one event, within the knob memory.tell_timeout_ms (default 8000): a tell that throws or does not settle in
// time counts as not taken, so the event waits on disk and nothing behind it waits for ever (his life's wake goes on).
// The source is told in this tick. A late answer may still arrive: an event can then reach him twice (at least once)
function told(src, ev){
  const ms = Math.max(100, Number(core.param ? core.param('memory.tell_timeout_ms', 8000) : 8000) || 8000);
  let timer = null, p;
  try { p = Promise.resolve(src.tell(ev)); } catch(err){ p = Promise.reject(err); }
  const late = new Promise((res, rej) => { timer = setTimeout(() => { const e = new Error(`memory source ${src.id}: no answer in ${ms} ms`); e.code = 'late'; rej(e); }, ms); });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}
const away = (src, err) => console.warn(`memory source ${src.id}: not reached, the event waits for it`, err);
// nothing waits and nothing is on its way: the source is told now, in this tick; if it cannot take it, it is the first to wait
function direct(ev, keeps){
  const who = core.currentId, gen = core.storeGen, src = source; ops++;
  const d = told(src, ev).then(() => true, async err => { away(src, err); if (!keeps || core.storeGen !== gen) return false; await putWait(src, [ev]); return true; })
    .finally(() => { ops--; });
  wlock = d.catch(() => {});
  return d.catch(err => { console.error(err); return false; });
}
async function tellOutside(ev, keeps){
  const who = core.currentId, gen = core.storeGen, src = source;
  if (String((ev.companion && ev.companion.id) || '') !== String(who || '')) return false;   // told for another companion than the one open now: not into his folder
  const q = await waitQueue(src);
  if (core.storeGen !== gen) return false;
  if (!q.events.length){
    try { await told(src, ev); return true; }
    catch(err){ away(src, err); }
    if (!keeps || core.storeGen !== gen) return false;   // a day keeps its own retry; never into another's folder
    await putWait(src, [ev]); return true;
  }
  if (!keeps) return false;   // a day never overtakes what waits: his life tells it again later
  await putWait(src, q.events.concat([ev]));   // behind the ones that already wait, then they all go in order
  await handOver();
  return true;
}
// oldest first, to the source in use and only its own queue; each leaves the queue only when the source answered it; the
// first that fails (or is late) stops the round
async function handOver(){
  if (source === MODU) return 0;
  const gen = core.storeGen, src = source, q = await waitQueue(src);
  let n = 0;
  for (let i = 0; i < q.events.length; i++){
    if (core.storeGen !== gen || source !== src) break;
    try { await told(src, clone(q.events[i])); } catch(err){ break; }
    if (core.storeGen !== gen) break;   // his queue is in his folder only: it is taken off the next time he is open
    n++; await putWait(src, q.events.slice(i + 1));
  }
  return n;
}
// before a turn (refreshLife waits for it): an outside source is asked once, so the block can be built synchronously
let asked = '';   // what the last recall was asked for (the companion and the chat's length): asked again only when it moves
async function readRecall(){
  if (!memorySource.outside || !store.name){
    core.recalled = null; asked = '';
    if (store.name && core.memoryOwn){ try { await core.memoryOwn.prepare(); } catch(e){ console.error(e); } }   // Modu's own: waiting days, the tidy, meaning search
    return;
  }
  const key = core.lifeKey(), at = source.id + '|' + key + '|' + store.msgs.length;
  if (at === asked && core.recalled && core.recalled.key === key) return;
  asked = at;
  const recent = store.msgs.filter(m => !(core.chatCardKind && core.chatCardKind(m))).slice(-8).map(m => ({ who: m.is_user ? 'her' : 'him', text: String(m.mes || ''), at: (core.msgDate(m) || now()).getTime() }));
  let text = null, timer = null;
  const ms = Math.max(100, Number(core.param ? core.param('memory.recall_timeout_ms', 4000) : 4000) || 4000);
  const late = new Promise(res => { timer = setTimeout(() => res(LATE), ms); });
  try { text = await Promise.race([memorySource.recall({ recent, status: core.personaState(), budget: 3500 }), late]); }
  catch(e){ console.warn(`memory source ${source.id}: recall failed, Modu's own memory this turn`, e); text = null; core.emit('memorysource', { ok: false, id: source.id }); }
  finally { clearTimeout(timer); }
  if (text === LATE){ console.warn(`memory source ${source.id}: no answer in ${ms} ms, Modu's own memory this turn`); text = null; asked = ''; core.emit('memorysource', { ok: false, id: source.id, late: true }); }
  core.recalled = text == null ? null : { key, text };
  // he answered: what waited for him is handed over now, oldest first (never waited for here)
  if (text != null) memorySource.flush().catch(e => console.error(e));
}

Object.assign(core, { memorySource, readRecall });
})(globalThis[Symbol.for('modu.core')]);
// app/core/prompts.js: side-call prompts: the text of every side call lives in app/prompts/<name>.txt, never in code.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { hostFetch } = core;

// app/prompts/<name>.txt: leading lines that start with "# " are the header, never sent: `# <name> v<n>` (or
// `# version: <v>`) and `# vars: a, b` (the vars it reads); then the prompt. {{var}} is
// filled from vars ({{char}}, {{user}}, anything the caller passes); an unknown {{var}} stays as written.
// prompt(name, vars) fetches the file once (through the host's fetch, so it works in the page and headless) and
// keeps it; a missing file (or no fetch) falls back to the built-in text given with prompts.fallback(name, text),
// else ''. Never throws for a missing prompt.
const NAME = /^[a-z][a-z0-9_-]{0,63}$/;
const cache = new Map(), fallbacks = new Map();
// where app/prompts/ is: beside core.js in a page (its own script address), else 'prompts/'; a host or test sets it
let base = (() => {
  try {
    const s = typeof document !== 'undefined' && document.currentScript && document.currentScript.src;
    if (s) return new URL(/\/core\/[^/]+\.js(\?.*)?$/.test(s) ? '../prompts/' : 'prompts/', s).href;
  } catch {}
  return 'prompts/';
})();
function parsePrompt(text){
  const lines = String(text == null ? '' : text).replace(/^﻿/, '').replace(/\r\n/g, '\n').split('\n');
  let version = '', vars = [], i = 0;
  for (; i < lines.length && /^#(\s|$)/.test(lines[i]); i++){
    const h = lines[i].replace(/^#\s*/, ''); let m;
    if ((m = h.match(/^version\s*:\s*(.*)$/i))) version = m[1].trim();
    else if ((m = h.match(/^vars\s*:\s*(.*)$/i))) vars = m[1].split(/[,，\s]+/).filter(Boolean);
    else if (!version && (m = h.match(/^\S+\s+v(\S+)\s*$/))) version = m[1];
  }
  return { version, vars, text: lines.slice(i).join('\n').replace(/\s+$/, '') };
}
function fill(text, vars){ const v = vars || {}; return text.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (all, k) => Object.prototype.hasOwnProperty.call(v, k) && v[k] != null ? String(v[k]) : all); }
async function load(name){
  if (!NAME.test(String(name))) throw new Error(`提示「${name}」无法使用`);
  if (cache.has(name)) return cache.get(name);
  let p = null;
  try { const r = await hostFetch(base + name + '.txt'); if (r && r.ok) p = Object.assign(parsePrompt(await r.text()), { from: 'file' }); } catch {}
  if (!p) p = fallbacks.has(name) ? Object.assign(parsePrompt(fallbacks.get(name)), { from: 'fallback' }) : { version: '', vars: [], text: '', from: 'none' };
  if (p.from === 'file') cache.set(name, p);
  return p;
}
async function prompt(name, vars){ return fill((await load(name)).text, vars); }
const prompts = {
  base(url){ if (url != null){ base = String(url); if (base && !base.endsWith('/')) base += '/'; cache.clear(); } return base; },
  fallback(name, text){ if (!NAME.test(String(name))) throw new Error(`提示「${name}」无法使用`); fallbacks.set(name, String(text)); cache.delete(name); },
  // → { version, vars, text, from: 'file' | 'fallback' | 'none' }, unfilled
  info: load,
  parse: parsePrompt, fill,
  forget(){ cache.clear(); },
};

Object.assign(core, { prompt, prompts });
})(globalThis[Symbol.for('modu.core')]);
// app/core/layers.js: the layer list: which part of his prompt comes from where (Modu, her card, a card folder, or Modu's default filling in).
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { store } = core;

// One prompt, built from layers, top to bottom. A layer the card brings is used; a layer it lacks is filled from
// Modu's own default; base rules and his life, status and memory are always Modu's.
//   [{ layer, source, name }]  layer: 'base' | 'preset' | 'card' | 'lore' | 'life' | 'chat' | 'regex-prompt' | 'regex-display'
//   source: 'modu' (always ours) | 'hers' (inside the card she brought) | 'card-folder' (a file beside the card in
//   the folder she brought: preset.json, a 世界书 .json, regex .json, contacts.json) | 'default' (Modu's, filling in)
// A card folder is imported like any card, with no name checks. What came beside the card is kept on the store as
// store.cardFolder = { preset?: { name }, lore?: [{ name }], regex?: [{ name, placement: 'prompt' | 'display' }],
// contacts?: { name } } (the import fills it; nothing in Modu edits those files). The list only says where each
// layer comes from, from what the store holds; preset.js and regex.js use them.
const LAYERS = ['base', 'preset', 'card', 'lore', 'life', 'chat', 'regex-prompt', 'regex-display'];
function layers(){
  const card = store.card || null, ext = (card && card.extensions) || {}, modu = ext.modu || {}, f = store.cardFolder || {};
  const regex = [].concat(ext.regex_scripts || []), fRegex = [].concat(f.regex || []);
  const regexFor = place => {
    const mine = fRegex.filter(r => (r.placement || 'display') === place);
    if (mine.length) return { source: 'card-folder', name: mine.map(r => r.name || '').filter(Boolean).join(', ') || 'regex' };
    // 酒馆 regex: placement 1 = her input, 2 = his output; promptOnly / markdownOnly say which side it touches
    const ok = regex.filter(r => r && !r.disabled && (place === 'prompt' ? r.promptOnly || !r.markdownOnly : r.markdownOnly || !r.promptOnly));
    return ok.length ? { source: 'hers', name: ok.map(r => r.scriptName || '').filter(Boolean).join(', ') || 'regex' } : { source: 'default', name: 'Modu default' };
  };
  const lore = (card && card.character_book) || (modu.lore && modu.lore.length);
  return [
    { layer: 'base', source: 'modu', name: 'Modu base' },
    f.preset ? { layer: 'preset', source: 'card-folder', name: f.preset.name || 'preset' } : modu.preset ? { layer: 'preset', source: 'hers', name: modu.preset.name || 'preset' } : { layer: 'preset', source: 'default', name: 'Modu default' },
    card ? { layer: 'card', source: 'hers', name: card.name || store.name || '' } : { layer: 'card', source: 'default', name: store.name || '' },
    f.lore && f.lore.length ? { layer: 'lore', source: 'card-folder', name: f.lore.map(b => b.name || '').join(', ') } : lore ? { layer: 'lore', source: 'hers', name: (card.character_book && card.character_book.name) || 'lore' } : { layer: 'lore', source: 'default', name: 'Modu default' },
    { layer: 'life', source: 'modu', name: 'Modu' },
    { layer: 'chat', source: 'modu', name: 'chat.jsonl' },
    Object.assign({ layer: 'regex-prompt' }, regexFor('prompt')),
    Object.assign({ layer: 'regex-display' }, regexFor('display')),
  ];
}

Object.assign(core, { LAYERS, layers });
})(globalThis[Symbol.for('modu.core')]);
// app/core/preset.js: presets: her SillyTavern preset read as text blocks in her order, and Modu's own defaults (app/defaults/: preset, 世界书, regex) that fill a layer the card does not bring.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { store, hostFetch, listeners, clone } = core;

// --- Modu's defaults: app/defaults/preset.json, lorebook.json, regex.json ----------------------------------
// Read once through the host's fetch (the page and a headless host alike) from `defaults/` beside core.js; until
// they arrive (or where they cannot be read) the layer is simply empty. A host or a test sets the folder with
// moduDefaults.base(url). The prompt is built synchronously, so the files are read when a companion loads.
const DEFAULT_FILES = { preset: 'preset.json', lore: 'lorebook.json', regex: 'regex.json' };
let dBase = (() => {
  try {
    const s = typeof document !== 'undefined' && document.currentScript && document.currentScript.src;
    if (s) return new URL(/\/core\/[^/]+\.js(\?.*)?$/.test(s) ? '../defaults/' : 'defaults/', s).href;
  } catch {}
  return 'defaults/';
})();
const dflt = { preset: null, lore: null, regex: null }; let dRead = null;
function readDefaults(){
  if (dRead) return dRead;
  dRead = (async () => {
    for (const [k, f] of Object.entries(DEFAULT_FILES)){
      try { const r = await hostFetch(dBase + f); if (r && r.ok) dflt[k] = JSON.parse(await r.text()); } catch { dflt[k] = null; }
    }
  })();
  return dRead;
}
listeners.add(ev => { if (ev === 'loaded') core.defaultsRead = readDefaults(); });
core.defaultsRead = Promise.resolve();
const moduDefaults = {
  base(url){ if (url != null){ dBase = String(url); if (dBase && !dBase.endsWith('/')) dBase += '/'; dRead = null; dflt.preset = dflt.lore = dflt.regex = null; } return dBase; },
  read(){ core.defaultsRead = readDefaults(); return core.defaultsRead; },
  // → { preset, lore, regex } as read (copies; null where missing)
  get(){ return clone(dflt); },
  raw: dflt,
};

// --- A SillyTavern preset (chat completion): its text blocks in her order --------------------------------------
// prompts: [{ identifier, name, role, content, system_prompt?, marker?, enabled? }]; prompt_order: [{ character_id,
// order: [{ identifier, enabled }] }] (the global order is character_id 100001; else the longest). A marker (chat
// history, the card's fields, 世界书 placement) has no text of its own: Modu fills those places itself. Blocks after the
// chat-history marker are hers to come after the chat. Sampling (temperature, top_p, …) is never applied: it is kept
// as suggestions only (her model settings decide). A block may carry `modu_when`, the name of a chat signal (chatSignals,
// context.js): it then goes in only on the turns that signal is up, so a habit's words live in the preset, swappable with it.
// → { name, blocks: [{ id, name, role, text, on, after, when? }], sampling, markers } or null for something that is not a preset.
const SAMPLING = ['temperature', 'top_p', 'top_k', 'top_a', 'min_p', 'frequency_penalty', 'presence_penalty', 'repetition_penalty', 'openai_max_tokens', 'openai_max_context', 'max_tokens', 'seed'];
function parsePreset(j){
  if (!j || typeof j !== 'object' || !Array.isArray(j.prompts)) return null;
  const byId = new Map(j.prompts.filter(p => p && p.identifier).map(p => [String(p.identifier), p]));
  const orders = [].concat(j.prompt_order || []).filter(o => o && Array.isArray(o.order));
  const ord = orders.find(o => Number(o.character_id) === 100001) || orders.sort((a, b) => b.order.length - a.order.length)[0];
  const seq = ord ? ord.order.map(o => ({ id: String(o.identifier), on: o.enabled !== false })) : j.prompts.filter(p => p && p.identifier).map(p => ({ id: String(p.identifier), on: p.enabled !== false }));
  const blocks = [], markers = []; let after = false;
  for (const s of seq){
    const p = byId.get(s.id); if (!p) continue;
    if (s.id === 'chatHistory'){ after = true; markers.push(s.id); continue; }
    const text = typeof p.content === 'string' ? p.content.trim() : '';
    if (p.marker || !text){ markers.push(s.id); continue; }
    blocks.push(Object.assign({ id: s.id, name: String(p.name || s.id), role: p.role === 'user' || p.role === 'assistant' ? p.role : 'system', text, on: s.on && p.enabled !== false, after }, p.modu_when ? { when: String(p.modu_when) } : {}));
  }
  const sampling = {}; for (const k of SAMPLING) if (j[k] != null && typeof j[k] !== 'object') sampling[k] = j[k];
  return { name: String(j.name || j.preset_name || ''), blocks, sampling, markers };
}
// The preset layer for the open companion: a preset beside the card in the folder she brought (card-folder), the
// card's own (extensions.modu.preset, hers), else Modu's default. → { source, name, preset, mine } (preset null until read)
// `mine` is true only for a preset she added herself later (搬家, addBesideCard: card_folder.preset.by 'her').
// Only that one has switches (presetSwitch), kept as her record preset/switches.json = { blocks: { id: on } }; a card's own
// preset (in its folder or inside the card) is the card's settings: never switched, and 设置 does not list its blocks.
const switches = { key: '', blocks: {} };
async function readSwitches(){
  const key = core.cardKey ? core.cardKey() : '';
  let r = null; try { r = await core.records.get('preset', 'switches'); } catch {}
  switches.key = key; switches.blocks = r && r.blocks && typeof r.blocks === 'object' ? Object.assign({}, r.blocks) : {};
}
listeners.add(ev => { if (ev === 'loaded') core.switchesRead = readSwitches().catch(() => {}); });
core.switchesRead = Promise.resolve();
function presetLayer(){
  const f = core.folderData || null, cf = store.cardFolder && store.cardFolder.preset;
  if (f && f.preset){
    const mine = !!(cf && cf.by === 'her'), on = mine && core.cardKey && switches.key === core.cardKey() ? switches.blocks : {};
    const preset = mine ? Object.assign({}, f.preset, { blocks: f.preset.blocks.map(b => b.id in on ? Object.assign({}, b, { on: !!on[b.id] }) : b) }) : f.preset;
    return { source: 'card-folder', name: (cf && cf.name) || f.preset.name || 'preset', preset, mine };
  }
  const own = store.card && store.card.extensions && store.card.extensions.modu && parsePreset(store.card.extensions.modu.preset);
  if (own) return { source: 'hers', name: own.name || 'preset', preset: own, mine: false };
  const d = parsePreset(dflt.preset);
  return { source: 'default', name: 'Modu default', preset: d, mine: false };
}
// one block of her own preset on or off → true; false for anything else (a card's preset, Modu's, a block it lacks)
async function presetSwitch(id, on){
  const P = presetLayer(); id = String(id);
  if (!P.mine || !P.preset || !P.preset.blocks.some(b => b.id === id)) return false;
  const key = core.cardKey ? core.cardKey() : '';
  if (switches.key !== key) { switches.key = key; switches.blocks = {}; }
  switches.blocks = Object.assign({}, switches.blocks, { [id]: !!on });
  await core.records.commit('preset', { id: 'switches', blocks: switches.blocks, at: core.now().getTime() }, { writer: 'her', app: 'preset' });
  return true;
}

Object.assign(core, { moduDefaults, parsePreset, presetLayer, presetSwitch, readDefaults });
})(globalThis[Symbol.for('modu.core')]);
// app/core/regex.js: regex: SillyTavern regex scripts run on the prompt side and the display side, guarded, never on the stored chat.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { store } = core;

// 酒馆 regex scripts: { scriptName, findRegex ('/pattern/flags'), replaceString ({{match}}, $1 …), trimStrings,
// placement ([1] her message, [2] his reply), disabled, markdownOnly (display), promptOnly (prompt), minDepth, maxDepth }.
// A script with neither flag would change the stored chat in 酒馆; Modu never changes the stored chat (chat.jsonl
// stays as it is), so such a script runs on both sides instead. Which scripts: the regex beside the card in the folder
// she brought, else the card's own (extensions.regex_scripts), else Modu's default (app/defaults/regex.json).
// Guarded. A regex cannot be stopped once it runs on the page's own thread, so a pattern from a card or from her
// never runs there before it has been tried where it can be stopped:
//   1. a plain screen of the pattern's text refuses what can run away (a quantified group holding a quantifier; a
//      quantified choice whose branches repeat, nest as prefixes, or include '.' beside another character; a
//      back-reference with a quantifier; over 2,000 characters);
//   2. the rest is tried once in a Worker (the browser's own sandbox) on runs of its own characters, and the Worker is
//      terminated after VET_MS: a pattern that does not finish is stopped for good. The verdict is kept per pattern.
//      The Worker is started first and the time limit counts from when it says it is ready (starting
//      a Worker on a slow phone can take longer than any pattern); at most VET_LANES Workers at a time, each trying one
//      pattern after another and started again only after one that ran out of time; a slow device (the Worker's own
//      reference run is slow) gets more time, up to VET_MAX; and a pattern that ran out of time is tried once more, with
//      twice the time, before it is called slow. A 世界书 key written as /pattern/ is screened and tried the same way. Where
//      there is no Worker (a headless host) a host may give its own sandbox with regex.vetWith(fn); with none, a card's
//      pattern is skipped (never run), Modu's own default scripts still run;
//   3. until its verdict is in, a new pattern is skipped (its message shows as it is), never waited for;
//   4. a text longer than MAX_TEXT is not run at all; a script whose run takes over SLOW_MS twice is stopped for the visit
//      (once can be a pause of the phone's own), one whose single run takes over CALL_MS at once (never a second
//      freeze); a call stops after CALL_MS.
// Display output is text only: markup a script writes is taken out (a <br> becomes a new line); the two markers
// ⟦face:x⟧ / ⟦sticker:x⟧ are the only things the chat view draws from it.
const MAX_TEXT = 20000, SLOW_MS = 20, CALL_MS = 60, VET_MS = 250, VET_MAX = 3000, VET_LANES = 2, VET_START_MS = 15000;
const stopped = new Map();   // script key → why (for 设置 and the tests)
const strikes = new Map();   // script key → its runs over SLOW_MS so far
const clock = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
// the branches of each quantified group: `(a|b)*`, `(?:a|b)+`, `(?<n>a|b){2,}`, innermost groups only
function quantifiedChoices(s){
  const out = [], re = /\((?:\?(?::|<[A-Za-z_]\w*>|=|!|<=|<!))?((?:\\.|\[(?:\\.|[^\]])*\]|[^()\\[])*)\)\s*(?:[+*]|\{\d*,\d*\})/g;
  let m; while ((m = re.exec(s))){
    const body = m[1], br = []; let cur = '', depth = 0;
    for (let i = 0; i < body.length; i++){ const c = body[i];
      if (c === '\\'){ cur += c + (body[i + 1] || ''); i++; continue; }
      if (c === '[') depth++; else if (c === ']') depth = Math.max(0, depth - 1);
      if (c === '|' && !depth){ br.push(cur); cur = ''; } else cur += c; }
    br.push(cur); if (br.length > 1) out.push(br);
  }
  return out;
}
// → a reason it may run away, or '' (a plain screen of the pattern's text, before anything runs)
function regexRisk(src){
  const s = String(src || '');
  if (s.length > 2000) return 'long';
  // strip escapes and character classes, group openers' ?: / ?<name>, then look for a quantified group holding a quantifier
  const flat = s.replace(/\\./g, 'x').replace(/\[[^\]]*\]/g, 'x').replace(/\(\?(?::|<[A-Za-z_]\w*>|=|!|<=|<!)/g, '(');
  if (/\((?:[^()]*[+*]|[^()]*\{\d*,\d*\})[^()]*\)\s*(?:[+*]|\{\d*,\d*\})/.test(flat)) return 'nested';
  for (const br of quantifiedChoices(s)){
    if (new Set(br).size < br.length) return 'overlap';                                             // (a|a)*
    if (br.some((x, i) => br.some((y, j) => i !== j && x && y.startsWith(x)))) return 'overlap';     // (a|ab)*
    if (br.includes('.') && br.some(x => x !== '.' && !/^\\[nr]$/.test(x))) return 'overlap';       // (.|a)*; (.|\n)* is fine
  }
  if (/\\\d/.test(s) && /[+*}]/.test(s)) return 'backref';
  return '';
}
// what a new pattern is tried on: runs of the characters it names (and a few common ones), short and long, each ending
// in a character it will not expect, and pairs of them
function vetInputs(src){
  const chars = ['a', '1', ' ', 'x', '。', '\n', '<', '*'];
  for (const ch of String(src).replace(/\\[dDwWsSbBnrt]/g, '').replace(/[\\^$.*+?()[\]{}|,-]/g, '')) { if (chars.length >= 16) break; if (!chars.includes(ch)) chars.push(ch); }
  const out = [];
  for (const c of chars) for (const n of [30, 400, 3000]) out.push(c.repeat(n) + '\u0001');
  for (let i = 0; i + 1 < chars.length && i < 8; i++) out.push((chars[i] + chars[i + 1]).repeat(30) + '\u0001');
  return out;
}
const verdicts = new Map(), pending = new Map();
let vetter = null, workerURL = '';
// the browser's sandbox: up to VET_LANES Workers, each reused for one pattern after another. A Worker first runs a
// reference pattern and says how long that took ('ready'); the time limit starts then, never while it starts up, and is the
// reference time × VET_SCALE when that is more than VET_MS (a slow device gets more time, up to VET_MAX), times ms / VET_MS
// (the retry's twice is twice that scaled time). A Worker that runs out of time is terminated (a regex cannot be stopped any
// other way); the next pattern gets a fresh one.
// → '' (fine) | 'slow' | 'broken' | 'no-sandbox'
const VET_SCALE = 40;
const WORKER_SRC = "const ref = () => { const r = /\\[N(.*?)\\]/g, t0 = performance.now(); for (const c of ['a', ' ', '\\u3002']) for (const n of [30, 400, 3000]) (c.repeat(n) + '\\u0001').replace(r, ''); return performance.now() - t0; };"
  + " postMessage({ ready: ref() }); onmessage = e => { const d = e.data; try { const r = new RegExp(d.src, d.flags); for (const s of d.inputs){ r.lastIndex = 0; s.replace(r, ''); } postMessage({ v: '' }); } catch (x) { postMessage({ v: 'broken' }); } };";
// the time a pattern gets in a Worker whose reference run took `ref` ms, on a try given `ms` (VET_MS, or twice it on the retry)
const vetTime = (ref, ms) => Math.min(VET_MAX, Math.max(VET_MS, (Number(ref) || 0) * VET_SCALE)) * (ms / VET_MS);
const vetQueue = [], idleWorkers = []; let vetRunning = 0, idleTimer = null;
function startWorker(){
  return new Promise(res => {
    let w; try { w = new globalThis.Worker(workerURL); } catch { res(null); return; }
    const t = setTimeout(() => { try { w.terminate(); } catch {} res(null); }, VET_START_MS);
    w.onmessage = e => { clearTimeout(t); res({ w, ref: Number(e.data && e.data.ready) || 0 }); };
    w.onerror = () => { clearTimeout(t); try { w.terminate(); } catch {} res(null); };
  });
}
async function vetOne(job){
  const sb = idleWorkers.pop() || await startWorker();
  if (!sb) return 'no-sandbox';
  const ms = vetTime(sb.ref, job.ms);
  const v = await new Promise(res => {
    const t = setTimeout(() => res('slow'), ms);
    sb.w.onmessage = e => { clearTimeout(t); res(String((e.data && e.data.v) || '')); };
    sb.w.onerror = () => { clearTimeout(t); res('lost'); };
    sb.w.postMessage({ src: job.src, flags: job.flags, inputs: job.inputs });
  });
  if (v === 'slow' || v === 'lost'){ try { sb.w.terminate(); } catch {} return v === 'slow' ? 'slow' : 'broken'; }
  idleWorkers.push(sb);
  return v;
}
function pumpVet(){
  while (vetRunning < VET_LANES && vetQueue.length){
    const job = vetQueue.shift(); vetRunning++;
    vetOne(job).catch(() => 'broken').then(v => { vetRunning--; job.res(v); pumpVet(); });
  }
  // nothing left to try: the idle Workers are let go after a moment (a new card's patterns start new ones)
  clearTimeout(idleTimer);
  if (!vetQueue.length && !vetRunning) idleTimer = setTimeout(() => { if (!vetQueue.length && !vetRunning) for (const sb of idleWorkers.splice(0)) { try { sb.w.terminate(); } catch {} } }, 3000);
}
function workerVet(src, flags, inputs, ms){
  const W = globalThis.Worker, U = globalThis.URL;
  if (typeof W !== 'function' || typeof Blob === 'undefined' || !U || !U.createObjectURL) return Promise.resolve('no-sandbox');
  if (!workerURL) workerURL = U.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
  return new Promise(res => { vetQueue.push({ src, flags, inputs, ms, res }); pumpVet(); });
}
const patKey = (src, flags) => flags + '/' + src;
// → Promise<verdict> for one pattern (kept: a pattern is tried once per visit)
function vetPattern(src, flags){
  const k = patKey(src, flags);
  if (verdicts.has(k)) return Promise.resolve(verdicts.get(k));
  if (pending.has(k)) return pending.get(k);
  const inputs = vetInputs(src), f = String(flags || '').replace('y', '');
  const once = ms => Promise.resolve(vetter ? vetter(src, f, inputs, ms) : workerVet(src, f, inputs, ms)).catch(() => 'broken').then(v => String(v || ''));
  // a pattern that ran out of time gets one more try, with twice the time, before it is called slow
  const p = once(VET_MS).then(v => v === 'slow' ? once(VET_MS * 2) : v)
    .then(v => { verdicts.set(k, v); pending.delete(k); keyRes.delete(k); return v; });
  pending.set(k, p);
  return p;
}
// every script the layers would run now (a card folder's, the card's own); Modu's defaults are trusted. And
// every /regex/ key of his 世界书 (the card's own and those beside it)
function vetLayers(){
  const all = ['prompt', 'display'].map(regexLayer).filter(l => l.source !== 'default').flatMap(l => l.scripts);
  return Promise.all([vetScripts(all), Promise.all(loreRegexKeys().map(([src, f]) => regexRisk(src) ? 'refused' : vetPattern(src, f)))]).then(([a, b]) => a.concat(b));
}
// --- 世界书 keys written as /pattern/flags -------------------------------------------------------------------------
// They run on the page's own thread on every turn, so they are guarded as scripts are: screened, then tried in the
// sandbox; until the verdict is in (and for good when it says no) the key matches nothing. Compiled once per key.
const LORE_KEY = /^\/(.+)\/([a-z]*)$/, keyRes = new Map();
const keyFlags = f => String(f || '').replace(/[gy]/g, '');
function loreRegexKeys(){
  if (!core.cardLore || !store.card) return [];
  const out = new Map();
  for (const e of core.cardLore(store.card).all) for (const k of [].concat(e.keys || [], e.sec || [])){ const m = String(k).match(LORE_KEY); if (m) out.set(patKey(m[1], keyFlags(m[2])), [m[1], keyFlags(m[2])]); }
  return [...out.values()];
}
// → a RegExp to test the key with, or null (refused, broken, or not tried yet: then it is sent to the sandbox)
function loreKey(src, flags){
  const f = keyFlags(flags), k = patKey(src, f);
  if (keyRes.has(k)) return keyRes.get(k);
  if (regexRisk(src)){ keyRes.set(k, null); return null; }
  if (!verdicts.has(k)){ vetPattern(src, f); return null; }
  let re = null; if (!verdicts.get(k)) { try { re = new RegExp(src, f); } catch {} }
  keyRes.set(k, re); return re;
}
function vetScripts(scripts){
  return Promise.all([].concat(scripts || []).map(s => { const { re } = parseRegex(s.findRegex); return re ? vetPattern(re.source, re.flags) : Promise.resolve('refused'); }));
}
function parseRegex(find){
  const s = String(find || ''), m = s.match(/^\/([\s\S]+)\/([dgimsuvy]*)$/);
  const src = m ? m[1] : s, flags = m ? m[2] : 'g';
  if (!src) return { re: null, risk: 'empty' };
  const risk = regexRisk(src); if (risk) return { re: null, risk };
  try { return { re: new RegExp(src, flags), risk: '' }; } catch { return { re: null, risk: 'broken' }; }
}
const sideOf = s => s.markdownOnly && !s.promptOnly ? ['display'] : s.promptOnly && !s.markdownOnly ? ['prompt'] : ['prompt', 'display'];
const keyOf = s => String(s.id || s.scriptName || '') + '|' + String(s.findRegex || '');
// the scripts that run for one side; { source, name, scripts } with source 'card-folder' | 'hers' | 'default'
function regexLayer(side){
  const f = core.folderData || null;
  const pick = list => [].concat(list || []).filter(s => s && typeof s === 'object' && !s.disabled && s.findRegex && sideOf(s).includes(side));
  const fl = f ? pick(f.regex) : [];
  if (fl.length) return { source: 'card-folder', scripts: fl };
  const own = pick(store.card && store.card.extensions && store.card.extensions.regex_scripts);
  if (own.length) return { source: 'hers', scripts: own };
  const d = core.moduDefaults && core.moduDefaults.raw.regex;
  return { source: 'default', scripts: pick(d && (Array.isArray(d) ? d : d.scripts)) };
}
function expand(rep, args, vars){
  // replace() hands (match, p1 … pn, offset, string[, groups])
  const named = args[args.length - 1] && typeof args[args.length - 1] === 'object' ? args[args.length - 1] : null;
  const groups = args.slice(0, named ? -3 : -2);
  return String(rep).replace(/\{\{match\}\}/gi, '$&').replace(/\{\{(char|user)\}\}/gi, (a, k) => vars[k.toLowerCase()] || a)
    .replace(/\$(\$|&|\d{1,2}|<([^>]+)>)/g, (all, k, name) => k === '$' ? '$' : k === '&' ? groups[0] : name ? (named && named[name]) || '' : groups[Number(k)] != null ? groups[Number(k)] : '');
}
// o: { side ('prompt' | 'display'), who ('her' | 'him'), depth (0 = the newest message), scripts?, vars? }
function runRegex(text, o0 = {}){
  let o = o0;
  let t = String(text == null ? '' : text);
  if (t.length > MAX_TEXT) return t;
  const original = t;   // before the scripts: what a card's own script changed is read against it (rawOut)
  const side = o.side === 'prompt' ? 'prompt' : 'display', place = o.who === 'her' ? 1 : 2;
  const layer = o.scripts ? null : regexLayer(side), scripts = o.scripts || layer.scripts;
  if (layer && layer.source === 'default') o = Object.assign({}, o, { trusted: true });
  const vars = Object.assign({ char: store.name || '', user: core.userName() }, o.vars);
  const began = clock();
  let cardShown = false;   // a script of the card's (or hers) changed this text
  for (const s of scripts){
    if (clock() - began > CALL_MS) break;
    const key = keyOf(s); if (stopped.has(key)) continue;
    const pl = [].concat(s.placement == null ? [1, 2] : s.placement).map(Number);
    if (!pl.includes(place)) continue;
    if (o.depth != null && ((s.minDepth != null && s.minDepth !== '' && o.depth < Number(s.minDepth)) || (s.maxDepth != null && s.maxDepth !== '' && o.depth > Number(s.maxDepth)))) continue;
    const { re, risk } = parseRegex(s.findRegex);
    if (!re){ if (risk && risk !== 'empty' && risk !== 'broken') stopped.set(key, risk); continue; }
    // a card's or her pattern runs only once its verdict says so (Modu's own default scripts are trusted)
    if (!o.trusted){
      const k = patKey(re.source, re.flags);
      if (!verdicts.has(k)){ vetPattern(re.source, re.flags); continue; }
      const v = verdicts.get(k); if (v){ stopped.set(key, v); continue; }
    }
    const trims = [].concat(s.trimStrings || []).map(String).filter(Boolean);
    const t0 = clock();
    let out;
    try { out = t.replace(re, (...args) => { let m = args[0]; for (const x of trims) m = m.split(x).join(''); return expand(s.replaceString || '', [m].concat(args.slice(1)), vars); }); }
    catch { continue; }
    const took = clock() - t0;
    if (took > CALL_MS){ stopped.set(key, 'slow'); continue; }   // one run that long is never run again
    if (took > SLOW_MS){ const n = (strikes.get(key) || 0) + 1; strikes.set(key, n); if (n >= 2){ stopped.set(key, 'slow'); continue; } }
    if (out !== t && !(layer && layer.source === 'default')) cardShown = true;
    t = out;
  }
  // his words only (hers stay as she typed them); the lines a card's own display script made keep their panel (orig)
  return side === 'display' ? textOnly(place === 2 ? rawOut(t, vars, { orig: cardShown ? original : null }) : t) : t;
}
// --- a card's own machinery, out of what the screen shows -----------------------------------------
// 酒馆 cards make the model write things for the card's own front end that are never his words. Display side only, his
// words only (placement 2), after the card's own display scripts and before the markup is taken out: chat.jsonl keeps
// what the model wrote, and the prompt side never sees this. The rule it is built to: losing his real words is worse
// than leaking a panel. A block goes only on a strong signal (a machinery tag, a status header, a fence or a bracket that
// holds a meter, a [XX_STATUS] pair), or, with none of those, when a whole paragraph is nothing but key：value lines with at
// least two game meters whose values are bare numbers. Plain key：value lines (a plan, a list, him talking about a game or
// a workout) are his words and stay. Every pattern here is Modu's own and linear; a text over MAX_TEXT is not run.
// Blocks whose content is never his words: dropped whole. Any other tag keeps its text (textOnly)
const MACHINE = 'think|thinking|thought|reasoning|UpdateVariable|update_?variables?|JSONPatch|status\\w{0,24}|StatusPlaceHolderImpl|'
  + 'state_?bar|statusbar|setvar|head|style|script|template';
const MACHINE_BLOCK = new RegExp(`<\\s*(${MACHINE})\\b[^<>]*>[\\s\\S]*?<\\s*\\/\\s*\\1\\s*>`, 'gi');
const MACHINE_ALONE = new RegExp(`<\\s*\\/?\\s*(?:${MACHINE})\\b[^<>]*\\/?>`, 'gi');
// a reply that opens with a thinking tag never closed (cut by the token limit): all of it goes, so the chat says that
// nothing could be shown. The cost, knowingly: words he wrote after reasoning he never closed are lost too
const THINK_START = /^\s*<\s*(think|thinking|thought|reasoning)\b[^<>]*>(?![\s\S]*<\s*\/\s*\1\s*>)[\s\S]*$/i;
// the game meters a card's status block keeps: numbers a game tracks. 时间, 地点, 心情, 天气 are not on it (he says those)
const METER = /^(?:当前|今日)?(?:好感度?|好友度|亲密度|亲密值|信任度|信任值|依赖度|依存度|欲望值|性欲值?|堕落度|羞耻度|兴奋度|服从度|攻略度|黑化值|病娇值|体力值?|精力值|生命值|理智值?|魔力值?|法力值?|金币|金钱|等级|经验值?|hp|mp|sp|exp|lv|affection|favou?r(?:ability)?|intimacy|lust|corruption|sanity)$/i;
// a status header: strong alone (a word that only ever names a panel), or weak (状态, 面板, status): strong when bracketed or
// when a meter follows it
const HEAD_STRONG = /^(?:状态栏|状态面板|角色状态|人物状态|当前状态|状态信息|属性栏|属性面板|信息栏|数值面板|status[ _-]?bar|status[ _-]?panel)$/i;
const HEAD_WEAK = /^(?:状态|面板|属性|数值|status|stats?)$/i;
const MARK = '\u0002';   // where a block was taken out (a --- beside it goes too)
const bare = s => String(s).replace(/<[^<>]*>/g, '').replace(/^[\s>#*_|•·\-—–~]+|[\s*_|]+$/g, '').replace(/^[\p{Extended_Pictographic}️‍]+\s*/u, '').trim();
// a line as a heading: → { text, bracketed }
function headOf(line){
  const b = bare(line).replace(/[:：]\s*$/, ''), m = b.match(/^[【\[〖「(（]\s*(.*?)\s*[】\]〗」)）]$/);
  return { text: (m ? m[1] : b).replace(/\*\*/g, '').trim(), bracketed: !!m };
}
// a "key：value" pair, the key short, the value there (a lead-in line ending in a colon is not one)
function kvOf(seg){
  const s = bare(String(seg).replace(/\*\*|__/g, ''));
  const m = s.match(/^([^\s:：，。！？!?,"“”「」⟦⟧]{1,12})\s*[:：]\s*(\S[^\n]{0,160})$/);
  return m ? { key: m[1], value: m[2].trim() } : null;
}
// a meter inside a strong signal (a header, a fence, a bracket): its value starts with a number or a bar
const meterKV = kv => !!kv && METER.test(kv.key) && /^[+\-]?[\d０-９★☆♥♡❤█▓▒░■□●○]/.test(kv.value);
// a meter with no signal around it: its value is a bare number (41, 41/100, 80%) or a bar, nothing after it
const meterBare = kv => !!kv && METER.test(kv.key) && /^(?:[+\-]?\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?\s*%?|[█▓▒░■□●○★☆♥♡❤ ]+)$/.test(kv.value);
// a line of several pairs split by | ｜ / ； (好感度：41 | 心情：放松), or one bracket of them
function pairsOf(line){
  const b = bare(line), inner = b.match(/^[【\[〖(（]\s*(.*?)\s*[】\]〗)）]$/), body = inner ? inner[1] : b;
  const segs = body.split(/\s*[|｜/／;；]\s*|\s{2,}|，\s*(?=[^，]{1,12}[:：])/).filter(Boolean);
  return segs.length ? segs.map(kvOf) : [];
}
const allPairs = line => { const ps = pairsOf(line); return ps.length > 0 && ps.every(Boolean); };
const meterLine = line => allPairs(line) && pairsOf(line).some(meterKV);
const tableRow = line => /^\s*\|.*\|\s*$/.test(line);
const ruleLine = l => /^\s*([-*=_~—])(?:\s*\1){2,}\s*$/.test(l);
// keep: the lines a script of the card's own made (its panel is the card's to show): never taken out here
function statusOut(t, keep){
  const lines = t.split('\n'), out = [], kept = l => !!keep && keep.has(l);
  const brk = k => k < 0 || k >= lines.length || !lines[k].split(MARK).join('').trim() || ruleLine(lines[k]);
  for (let i = 0; i < lines.length; i++){
    const line = lines[i];
    if (kept(line)){ out.push(line); continue; }
    // a markdown table: it goes when two of its rows are meters with bare numbers (any other table is his and stays)
    if (tableRow(line)){
      let j = i; while (j < lines.length && tableRow(lines[j])) j++;
      const rows = lines.slice(i, j), meters = rows.filter(r => { const c = r.split(/[|｜]/).map(x => bare(x)).filter(Boolean); return c.length >= 2 && meterBare({ key: c[0], value: c[1] }); }).length;
      if (meters >= 2 && !rows.some(kept)){ out.push(MARK); i = j - 1; continue; }
      out.push(...rows); i = j - 1; continue;
    }
    // a heading, then pairs under it: a strong heading; a weak one marked up as a heading (in brackets, in <summary>, bold)
    // with a meter among the pairs; or a plain weak one (状态) only when a bare meter follows and the pairs end its paragraph
    // ("状态\n体力：10%\n真的好累" is his, and stays)
    const h = headOf(line), marked = h.bracketed || /<\s*(?:summary|h[1-6]|b|strong)\b|\*\*/i.test(line);
    if (h.text && (HEAD_STRONG.test(h.text) || HEAD_WEAK.test(h.text)) && !kvOf(line)){
      let j = i + 1, meter = false, bareMeter = false;
      while (j < lines.length && !kept(lines[j]) && (allPairs(lines[j]) || !lines[j].trim())){ const ps = pairsOf(lines[j]); if (ps.some(meterKV)) meter = true; if (ps.some(meterBare)) bareMeter = true; j++; }
      while (j > i + 1 && !lines[j - 1].trim()) j--;
      if (j > i + 1 && (HEAD_STRONG.test(h.text) || (marked && (h.bracketed || meter)) || (bareMeter && brk(j)))){ out.push(MARK); i = j - 1; continue; }
      if (j === i + 1 && h.bracketed && HEAD_STRONG.test(h.text)){ out.push(MARK); continue; }   // a panel's title alone
    }
    // one line of several pairs with two bare meters: 好感度：41 | 亲密度：12 | 地点：楼下
    const ps = pairsOf(line);
    if (ps.length >= 2 && ps.every(Boolean) && ps.filter(meterBare).length >= 2){ out.push(MARK); continue; }
    // a paragraph that is nothing but pair lines, with two bare meters: a panel with no header. Anything with a sentence
    // of his in the same paragraph stays (EXP: 1200 / LV: 5 / lol我升级了)
    if (allPairs(line)){
      let j = i, meters = 0;
      while (j < lines.length && allPairs(lines[j]) && !kept(lines[j])){ meters += pairsOf(lines[j]).filter(meterBare).length; j++; }
      if (meters >= 2 && (brk(i - 1) || out[out.length - 1] === MARK) && brk(j)){ out.push(MARK); i = j - 1; continue; }
      out.push(...lines.slice(i, j)); i = j - 1; continue;
    }
    // a bracket of meters inside a line of his: 【好感度：41｜心情：放松】
    out.push(line.replace(/[【\[〖]([^【】\[\]〖〗\n]{2,200})[】\]〗]/g, (all, body) => meterLine(`【${body}】`) ? '' : all));
  }
  // a rule line (---, ***) left beside a block that went, and the marks themselves
  const left = out.filter((l, k) => {
    if (!ruleLine(l)) return true;
    const near = d => { for (let n = k + d; n >= 0 && n < out.length; n += d){ if (out[n] === MARK) return true; if (out[n].trim() && !ruleLine(out[n])) return false; } return false; };
    return !(near(-1) || near(1));
  });
  return left.filter(l => l !== MARK).join('\n');
}
// a code fence: kept as he wrote it (code he shares, json, yaml) unless it carries machinery (a status header, a meter or a
// machinery tag) or markup: an html, htm or xml fence, or a body holding a tag. Markup is never shown as code here (textOnly
// takes it out), so its fence lines would only stand round the bare text: they go, and what it held is read like the rest
const FENCE = /^[ \t]*(```|~~~)[ \t]*([\w+-]*)[ \t]*\n([\s\S]*?)\n?[ \t]*\1[ \t]*$/gm;
const machineIn = (body, lang) => /^(?:html?|xml)$/i.test(lang || '') || /<\/?[A-Za-z][^<>]*>/.test(body)
  || body.split('\n').some(l => meterLine(l) || HEAD_STRONG.test(headOf(l).text));
// a panel in a tag named in Chinese (<状态栏> … </状态栏>): these names only, with their closing tag. A Chinese word he puts in
// angle brackets on purpose (<开心>, <笑>, a book's title) is no panel and stays
const CJK_PANEL = '状态栏|状态面板|当前状态|状态|面板|属性';
const CJK_BLOCK = new RegExp(`<\\s*(${CJK_PANEL})\\s*>[\\s\\S]*?<\\s*\\/\\s*\\1\\s*>`, 'g');
// the macros a card's front end runs and nothing reads as words ({{setvar::…}}, {{// a note}}); {{user}} and {{char}} as the names
const MACRO = /\{\{\s*(?:\/\/[^{}\n]*|(?:setvar|getvar|addvar|incvar|decvar|setglobalvar|getglobalvar|addglobalvar|incglobalvar|decglobalvar|trim|noop)\b[^{}\n]*)\}\}/gi;
// everything but the status cleaning: what statusOut then reads, line by line
function prep(text, vars){
  let t = String(text == null ? '' : text);
  t = t.replace(THINK_START, MARK).replace(/<!--[\s\S]*?-->/g, '').replace(/<!--[\s\S]*$/, '').replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(MACHINE_BLOCK, MARK).replace(MACHINE_ALONE, '').replace(CJK_BLOCK, MARK)
    // a bracket pair a card's front end reads ([JCS_STATUS] … [/JCS_STATUS]) and a leftover marker of one: a STATUS name only
    .replace(/\[([A-Za-z][\w-]{0,30}STATUS[\w-]{0,30})\][\s\S]*?\[\/\1\]/gi, MARK).replace(/\[\/?[A-Z][A-Z0-9_]*STATUS[A-Z0-9_]*\]/g, '')
    // MVU's variable lines left in the open
    .replace(/^[ \t]*_\.(?:set|add|assign|insert|remove|delete|push)\s*\([^\n]*\)\s*;?[ \t]*$/gm, '')
    .replace(/\{\{\s*(user|char)\s*\}\}/gi, (a, k) => String(vars[k.toLowerCase()] || '')).replace(MACRO, '');
  // the end of a block or a <br> is a line end before the lines are read (a panel inside <details> is a panel too)
  t = t.replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\s*\/\s*(?:div|p|li|tr|h[1-6]|details|summary|blockquote|section|table)\s*>(?![ \t]*\n)/gi, '\n');
  t = t.replace(FENCE, (all, f, lang, body) => machineIn(body, lang) ? body : all);
  // a fence on one line (a text flattened to one line, as the call's was): it goes when a word in it is a meter or a status header
  return t.replace(/```[\w+-]*[ \t]+([^`\n]*?)[ \t]*```/g, (all, body) => body.split(/\s+/).some(w => meterKV(kvOf(w)) || HEAD_STRONG.test(headOf(w).text)) ? MARK : all);
}
// o.orig: his text before the card's own display scripts ran, when one of them changed it. The lines those scripts made
// (not in the text before them) are the card's own drawing, a panel it means to show: the status cleaning leaves them
function rawOut(text, vars = {}, o = {}){
  const t0 = String(text == null ? '' : text);
  if (!/[<\[{`【|:：~]/.test(t0)) return t0;
  const t = prep(t0, vars);
  let keep = null;
  // read as text: a line a script only recoloured (好感度：<b>41</b>) reads as it did before, so a raw panel stays raw-cleaned
  if (o.orig != null && o.orig !== t0){ const as = l => textOnly(l).trim(), before = new Set(prep(o.orig, vars).split('\n').map(as)); keep = new Set(t.split('\n').filter(l => as(l) && !before.has(as(l)))); }
  return statusOut(t, keep).split(MARK).join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
// what the screen shows of a text with nothing but Modu's own cleaning (no script of the card's): rawOut, then text only
const cleanShown = (text, vars) => textOnly(rawOut(text, Object.assign({ char: store.name || '', user: core.userName ? core.userName() : '' }, vars))).trim();
// the display side gives text, never markup: tags are taken out (their text stays), <br> and the end of a block (</p>,
// </div>, </summary> …) become a new line
function textOnly(t){
  return String(t).replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\s*\/\s*(?:div|p|li|tr|h[1-6]|details|summary|blockquote|section|table)\s*>(?![ \t]*(?:\n|<\s*br\b))/gi, '\n').replace(/<\s*(script|style|iframe|object)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\/?[A-Za-z][^<>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
// the markers the display side may write: → { text (markers out), face, stickers }
function displayMarkers(t){
  let face = '', stickers = [];
  const text = String(t || '').replace(/⟦face:([^⟧]{1,24})⟧/g, (a, x) => { face = face || x; return ''; }).replace(/⟦sticker:([\w一-鿿-]{1,24})⟧/g, (a, x) => { stickers.push(x); return ''; }).replace(/⟦[^⟧]*⟧/g, '');
  return { text: text.replace(/[ \t]+\n/g, '\n').trim(), face, stickers };
}
const regex = {
  // her prompt-side text: what the model is sent (the stored chat never changes)
  prompt: (text, o = {}) => runRegex(text, Object.assign({}, o, { side: 'prompt' })),
  // what the screen shows for one message: text only, with the display markers
  display: (text, o = {}) => runRegex(text, Object.assign({}, o, { side: 'display' })),
  markers: displayMarkers,
  // Modu's own cleaning alone (no script of the card's): a card's raw machinery out of his words, then text only
  clean: cleanShown,
  run: runRegex, risk: regexRisk, parse: parseRegex, layer: regexLayer,
  // the sandbox: try the open companion's scripts (or the given ones) now; → Promise<[verdict]>
  vetAll: vetLayers, vet: vetScripts,
  // a host with no Worker gives its own: fn(src, flags, inputs, ms) → Promise<'' | 'slow' | 'broken'> (null: none)
  vetWith(fn){ vetter = typeof fn === 'function' ? fn : null; verdicts.clear(); pending.clear(); stopped.clear(); strikes.clear(); keyRes.clear(); },
  verdict(find){ const { re, risk } = parseRegex(find); return re ? (verdicts.has(patKey(re.source, re.flags)) ? verdicts.get(patKey(re.source, re.flags)) : null) : risk; },
  // → [{ key, why }] the scripts stopped in this visit ('slow', 'nested', 'overlap', 'backref', 'long', 'no-sandbox', 'broken')
  stopped(){ return [...stopped].map(([key, why]) => ({ key, why })); },
  forget(){ stopped.clear(); verdicts.clear(); pending.clear(); strikes.clear(); keyRes.clear(); },
  // a 世界书 /regex/ key, guarded as a script is → RegExp | null (refused, or its verdict not in yet)
  loreKey,
  // the time a pattern gets in the sandbox (Worker reference run `ref` ms, try `ms`)
  vetTime,
  MAX_TEXT, SLOW_MS, CALL_MS, VET_MS, VET_MAX, VET_LANES,
};

Object.assign(core, { regex });
})(globalThis[Symbol.for('modu.core')]);
// app/core/cards.js: cards: what came beside the card in its folder, calibration into params.json, chapters from alternate greetings, the card as it came back out, the parts never used here, his pronoun read from the card, and the facts "current state".
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, clone, clip, now, readText, readBlob, writeFile, listeners, records, params, PARAMS_FORMAT, pronouns, appendToChat } = core;

// --- A card folder: preset.json, regex .json, 世界书 .json, contacts.json, params.json beside the card ----------
// The import keeps each file as it came (byte for byte, beside card.json) and lists it in manifest.json `card_folder`
// = { preset?: { name, file }, lore?: [{ name, file }], regex?: [{ name, placement, file }], contacts?: { name, file } }.
// On load that list becomes store.cardFolder and the parsed files core.folderData = { preset, regex, contacts, lore }
// (a 世界书 that came with the card is read only from here, never merged into card.json). Nothing in Modu
// writes to those files again.
// classify one parsed .json she dropped: → 'preset' | 'regex' | 'params' | 'contacts' | 'pronouns' | '' (anything else)
// his pronoun note ({ v, pronouns, … }, he/him | she/her | they/them), as a card folder brings it
const PRONOUNS = /^(he\/him|she\/her|they\/them)$/;
const isPronounNote = j => j && typeof j === 'object' && !Array.isArray(j) && PRONOUNS.test(String(j.pronouns || '').trim()) && !j.data && !j.name && !j.entries && !j.prompts;
function folderKind(name, j){
  if (!j || typeof j !== 'object') return '';
  if (isPronounNote(j)) return 'pronouns';
  if (!Array.isArray(j) && Array.isArray(j.prompts)) return 'preset';
  const scripts = Array.isArray(j) ? j : Array.isArray(j.scripts) ? j.scripts : null;
  if (scripts && scripts.length && scripts.every(s => s && typeof s === 'object' && 'findRegex' in s)) return 'regex';
  if (!Array.isArray(j) && (/^modu-character-params\//.test(String(j.format || '')) || (j.knobs && typeof j.knobs === 'object' && !j.data))) return 'params';
  if (/(^|[\\/])contacts\.json$/i.test(name) || (!Array.isArray(j) && Array.isArray(j.contacts))) return 'contacts';
  return '';
}
const scriptsOf = j => Array.isArray(j) ? j : (j && Array.isArray(j.scripts) ? j.scripts : j && typeof j.findRegex === 'string' ? [j] : []);   // one script alone too
const placementOf = list => { const s = new Set(list.filter(x => x && !x.disabled).flatMap(x => x.markdownOnly && !x.promptOnly ? ['display'] : x.promptOnly && !x.markdownOnly ? ['prompt'] : ['prompt', 'display'])); return [...s]; };
const RESERVED = /^(card\.json|card\.png|avatar\.png|chat\.jsonl|manifest\.json|pronouns\.json)$/i;
const baseName = n => String(n || '').split(/[\\/]/).pop();
// how many people a contacts.json holds ({ contacts }, { people } or a list)
const peopleOf = j => { const l = Array.isArray(j) ? j : j && (Array.isArray(j.contacts) ? j.contacts : Array.isArray(j.people) ? j.people : []); return l.filter(p => p && typeof p === 'object' && String(p.name || p.label || '').trim()).length; };
// a staged import's folder part, from the files she dropped: { files: { name: text }, list (manifest card_folder), data,
// params, summary }. summary (搬家's receipt): one line per file she picked and what it became, with counts only (no block,
// script or person names: a card's hidden layer is never spelled out) = [{ file, kind, n }]
function stageFolder(found){
  const files = {}, list = {}, data = { preset: null, regex: [], contacts: null, lore: [] }, summary = []; let paramsObj = null, pronoun = '';
  // a file named like one of Modu's own (params.json, contacts.json) that is not that kind (a 世界书 called params.json)
  // gets another name, so it never takes the place of his params or contacts
  const fileName = (n, kind) => { let b = baseName(n); if (RESERVED.test(b) || (kind !== 'params' && /^params\.json$/i.test(b)) || (kind !== 'contacts' && /^contacts\.json$/i.test(b))) b = 'folder-' + b; return b; };
  for (const f of found){
    const file = fileName(f.name, f.kind); files[file] = f.text;
    const name = (f.json && !Array.isArray(f.json) && f.json.name) || file.replace(/\.json$/i, '');
    if (f.kind === 'preset'){ const p = core.parsePreset(f.json); data.preset = p; list.preset = { name: (p && p.name) || file.replace(/\.json$/i, ''), file }; summary.push({ file: baseName(f.name), kind: 'preset', n: p ? p.blocks.length : 0 }); }
    else if (f.kind === 'regex'){ const s = scriptsOf(f.json); data.regex.push(...s); (list.regex = list.regex || []).push(...placementOf(s).map(placement => ({ name, placement, file }))); summary.push({ file: baseName(f.name), kind: 'regex', n: s.filter(x => x && !x.disabled).length }); }
    else if (f.kind === 'contacts'){ data.contacts = f.json; list.contacts = { name: file.replace(/\.json$/i, ''), file }; summary.push({ file: baseName(f.name), kind: 'contacts', n: peopleOf(f.json) }); }
    else if (f.kind === 'params'){ paramsObj = f.json; delete files[file]; files['params.json'] = f.text; list.params = { name: 'params', file: 'params.json' }; summary.push({ file: baseName(f.name), kind: 'params', n: 0 }); }   // his params are always params.json
    else if (f.kind === 'lore'){ data.lore.push(Object.assign({ name }, f.json)); (list.lore = list.lore || []).push({ name, file }); summary.push({ file: baseName(f.name), kind: 'lore', n: core.loreEntries(f.json).length }); }
    // a pronoun note is THE note beside the card (pronouns.json), kept byte for byte; no question asked.
    // Listed in card_folder as the author's (pronoun), so nothing writes over it unkept (store.js keepCardPronoun)
    else if (f.kind === 'pronouns'){ delete files[file]; files['pronouns.json'] = f.text; list.pronoun = { file: 'pronouns.json' }; pronoun = String(f.json.pronouns).trim(); summary.push({ file: baseName(f.name), kind: 'pronouns', n: 0, pronouns: pronoun }); }
  }
  // a hidden state in her params that cannot be used is counted (never named) for the receipt
  const ps = summary.find(s => s.kind === 'params'); if (ps && paramsObj){ ps.state = Object.keys(core.stateDecls(null, paramsObj)).length; ps.bad = core.stateProblems(null, paramsObj); }
  return { files, list, data, params: paramsObj, summary, pronoun };
}
// read the folder part back when he loads (a staged visit already carries it; store.js clears it on each load)
core.folderData = null;
// the open companion, for the copies kept here (his folder and name; the contact id may come a moment after 'loaded')
const cardKey = () => (store.folderName || '') + '|' + (store.name || '') + '|' + (store.importedAt || 0);
core.cardKey = cardKey;
// read from the folder open when the read began; only the newest read is kept
let folderReads = 0;
async function readFolder(){
  if (!store.writable || !store.dir) return;
  const mine = ++folderReads, dir = store.dir;
  let man = null; try { man = JSON.parse(await readText(dir, 'manifest.json') || 'null'); } catch {}
  if (mine !== folderReads) return;
  const list = man && man.card_folder && typeof man.card_folder === 'object' ? man.card_folder : null;
  store.cardFolder = list && Object.keys(list).length ? list : null;
  const data = { preset: null, regex: [], contacts: null, lore: [] };
  const json = async f => { try { return JSON.parse(await readText(dir, f) || 'null'); } catch { return null; } };
  if (list){
    if (list.preset && list.preset.file) data.preset = core.parsePreset(await json(list.preset.file));
    for (const f of new Set([].concat(list.regex || []).map(r => r.file).filter(Boolean))) data.regex.push(...scriptsOf(await json(f)));
    if (list.contacts && list.contacts.file) data.contacts = await json(list.contacts.file);
    for (const b of [].concat(list.lore || [])){ const j = b && b.file ? await json(b.file) : null; if (j && j.entries) data.lore.push(Object.assign({ name: b.name || '' }, j)); }
  }
  if (mine === folderReads) core.folderData = data;
}

// --- Files she adds later beside his card: contacts.json, regex, a preset, params.json, a 世界书 --------------------
// Picked in 搬家 on their own while he is open (stageImport gives `addOn`, the same folder part an import builds): each is
// written beside card.json, never into it, and listed in manifest.json `card_folder` as the import would have; then he is
// read again (the folder, his params, the layers). A preset added this way is hers (`card_folder.preset.by: 'her'`): 设置
// gives its blocks switches (presetSwitch). A card's own preset is never switched. → { added: [{ file, kind, n }] }
// A file of hers never overwrites the author's file of the same name (one the card folder brought, listed
// in card_folder without by: 'her'): hers is kept beside it as <name>.her.json and both stay, byte for byte (export gives
// both back). At read time hers wins where there is one of a kind (the preset, contacts, params: params.her.json is read
// before params.json); regex and 世界书 are lists, so both are used. Each entry of hers says by: 'her'.
const herName = n => /\.json$/i.test(n) ? n.replace(/\.json$/i, '.her.json') : n + '.her';
function authorFiles(list){
  const out = new Set();
  for (const k of ['preset', 'contacts', 'params', 'regex', 'lore', 'pronoun']) for (const x of [].concat(list[k] || [])) if (x && x.file && x.by !== 'her') out.add(x.file);
  return out;
}
async function addBesideCard(st){
  const add = st && st.addOn;
  if (!add || !Object.keys(add.files || {}).length) return { added: [] };
  if (!store.writable || !store.dir || !store.card) throw new Error('没有打开的角色');
  const dir = store.dir;
  let man = null; try { man = JSON.parse(await readText(dir, 'manifest.json') || 'null'); } catch {}
  man = man && typeof man === 'object' ? man : {};
  const list = Object.assign({}, man.card_folder || {}), L = clone(add.list || {}), theirs = authorFiles(list), files = {};
  // her pronouns.json is THE note every reader reads, so it keeps its name; the author's is kept first as
  // pronouns.card.json (keepCardPronoun). Hers is not listed in card_folder (a note, as setPronouns writes it).
  delete L.pronoun;
  if (add.files[core.PRONOUNS_NOTE] != null && theirs.has(core.PRONOUNS_NOTE) && await core.keepCardPronoun(dir, list)) man.files = [...new Set([].concat(man.files || [], [core.PRONOUNS_CARD]))];
  for (const [n, text] of Object.entries(add.files)){
    const to = theirs.has(n) && n !== core.PRONOUNS_NOTE ? herName(n) : n;
    files[to] = text;
    if (to !== n) for (const k of Object.keys(L)) for (const x of [].concat(L[k] || [])) if (x && x.file === n) x.file = to;
  }
  for (const [n, text] of Object.entries(files)) await writeFile(dir, n, text);
  const hers = x => Object.assign({}, x, { by: 'her' });
  if (L.preset) list.preset = hers(L.preset);
  if (L.contacts) list.contacts = hers(L.contacts);
  if (L.params) list.params = hers(L.params);
  for (const k of ['regex', 'lore']) if (L[k]) list[k] = [].concat(list[k] || []).filter(x => !L[k].some(y => y.file === x.file)).concat(L[k].map(hers));
  man.card_folder = list; man.files = [...new Set([].concat(man.files || [], Object.keys(files)))];
  await writeFile(dir, 'manifest.json', JSON.stringify(man, null, 2));
  await core.loadFromDir(dir); await core.folderRead;   // his folder read; the regex verdicts arrive by themselves
  return { added: clone(add.summary || []) };
}

// --- The parts of a card that are kept but never run here (搬家 "not used here") -------------------------------
// 酒馆助手 scripts, MVU variable scripts, HTML front-ends, links to outside files. Counted, never fetched or run.
// Also what the card carries that Modu keeps but does not use (yet): the author's notes (creator_notes, words for
// the reader) and the other openings (alternate_greetings: there is no place to start another one yet).
// → { script, mvu, html, link, sampling, notes, greetings, none }
function unusedParts(card, folder){
  const c = card || {}, x = c.extensions || {}, th = x.tavern_helper || {};
  const script = [].concat(th.scripts || []).length + [].concat(x.TavernHelper_scripts || []).length;
  const books = [c.character_book].concat((x.modu && x.modu.lore) || [], (folder && folder.lore) || []).filter(Boolean);   // with the 世界书 beside the card
  const entries = books.flatMap(b => Array.isArray(b.entries) ? b.entries : Object.values(b.entries || {})).filter(e => e && typeof e === 'object');
  const mvu = entries.filter(e => /\[(InitVar|mvu[^\]]*)\]|<UpdateVariable>|_\.set\(/i.test(String(e.comment || '') + '\n' + String(e.content || ''))).length + (x.mvu ? 1 : 0);
  const texts = [c.first_mes, c.description, c.creator_notes, c.scenario, c.system_prompt, c.mes_example].concat(c.alternate_greetings || [], entries.map(e => e.content), [].concat(x.regex_scripts || [], (folder && folder.regex) || []).map(s => s && s.replaceString));
  const FRONT = /<\s*(html|body|script|style|iframe|canvas|link)\b/i;
  const html = texts.filter(t => typeof t === 'string' && FRONT.test(t)).length;
  const all = JSON.stringify([texts, th, x.TavernHelper_scripts || []]);
  const link = new Set((all.match(/https?:\/\/[^\s"'<>)\\]+/g) || [])).size;
  const sampling = !!(folder && folder.preset && Object.keys(folder.preset.sampling || {}).length);
  const notes = !!String(c.creator_notes || '').trim(), greetings = [].concat(c.alternate_greetings || []).filter(g => String(g || '').trim()).length;
  return { script, mvu, html, link, sampling, notes, greetings, none: !(script || mvu || html || link || sampling || notes || greetings) };
}

// --- His pronoun, read from the card at import -----------------------------------------------------------
// The card's own extensions.modu.pronouns, else how its text refers to him: 他 / 她 (not 他们 / 她们), he / she. Clear
// when one side is used at least 3 times and three times as often as the other; otherwise '' (the import asks once).
function guessPronoun(card){
  const c = card || {}, own = c.extensions && c.extensions.modu && c.extensions.modu.pronouns;
  if (own) return String(own);
  const t = [c.description, c.personality, c.scenario, c.first_mes, c.system_prompt].map(s => String(s || '')).join('\n').replace(/\{\{user\}\}[^。.!?！？\n]*/gi, '');
  const he = (t.match(/他(?!们)/g) || []).length + (t.match(/\b(he|him|his|himself)\b/gi) || []).length;
  const she = (t.match(/她(?!们)/g) || []).length + (t.match(/\b(she|her|hers|herself)\b/gi) || []).length;
  if (he >= 3 && he >= she * 3) return 'he/him';
  if (she >= 3 && she >= he * 3) return 'she/her';
  return '';
}

// --- Calibration: one call per card_hash reads the card and writes params.json ------------------
// Never for a house character (params.json written by 'hand'), never twice for the same card (card_hash), and a reply
// that is not a usable params object writes nothing: the defaults stay, with nothing shown to her.
async function cardHash(card){
  const text = JSON.stringify(card || {});
  try {
    const sub = globalThis.crypto && globalThis.crypto.subtle;
    if (sub){ const h = await sub.digest('SHA-256', new TextEncoder().encode(text)); return 'sha256:' + [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32); }
  } catch {}
  let x = 2166136261; for (const ch of text) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0; return 'fnv:' + x.toString(16);
}
function cardDigest(card, budget = 8000){
  const c = card || {}, parts = [['name', c.name], ['description', c.description], ['personality', c.personality], ['scenario', c.scenario],
    ['first_mes', c.first_mes], ['mes_example', c.mes_example], ['system_prompt', c.system_prompt], ['tags', [].concat(c.tags || []).join(', ')]];
  return clip(parts.filter(([, v]) => v && String(v).trim()).map(([k, v]) => `${k}: ${String(v).trim()}`).join('\n\n'), budget);
}
function readJsonReply(raw){
  const s = String(raw || '');   // fenced or not, with words around it or not: the outermost { … }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { const o = JSON.parse(s.slice(a, b + 1)); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; }
}
const KNOB_GROUPS = Object.keys(core.DEFAULT_PARAMS || {});
const CAL_MAX = 6000;   // the answer's room: the whole params file in Chinese, with room for a model that thinks first
let calibrating = null, calibrateLater = false; const calibratedHashes = new Set();
core.calibrations = 0;   // how many calibration calls were made in this visit (the cost meter, the tests)
// A calibration belongs to the companion open when it was asked for. It first waits for his
// params and his card folder to be read (so a card folder's own params.json, or a hand-made one, is seen and never written
// over), then works on that folder only: his card, his records, his params.json, whoever is open when the model answers.
// If she has moved to someone else by then, the answer still goes into his folder (the call is paid for once and is not
// asked again), never into the open companion's, and is not put in force on the screen. Asked for a new companion while
// one runs for another, it waits its turn; asked again for the same one, it is the same call (a forced one waits behind an
// unforced one rather than being answered by it).
// The model can take a minute. Right before anything is written his folder is looked at again: the card on
// disk must still be the card it read (same card_hash: a folder deleted and made again under his name is not his), and a
// params file that came in meanwhile (card_folder.params, or a params.json / params.her.json not written by calibration,
// e.g. one she added beside the card in 设置) wins: the answer is let go ('card-folder' / 'hand').
const sameRead = async () => { for (let i = 0; i < 5; i++){ const p = core.paramsRead, c = core.folderRead; await Promise.resolve(p).catch(() => {}); await Promise.resolve(c).catch(() => {}); if (p === core.paramsRead && c === core.folderRead) return; } };
const recordsAt = (dir, name) => core.makeRecords(() => ({ owner: 'him', writable: true, dir, format: core.STORE_FORMAT, mem: () => new Map(), fill: man => { if (!man.name) man.name = name; } }));
// → { ran, ok, why ('hand' | 'card-folder' | 'same-card' | 'no-card' | 'no-model' | 'unusable' | 'failed' | 'paused' | 'tried' |
// 'switched' | ''), params? }
// It is a background call she did not ask for, so it goes through sideCall (on the chat model): counted in
// 用量, and refused while 暂停 (counted as refused, nothing sent, the card not marked as tried). It runs once 暂停 is lifted.
function calibrate(settings, o = {}){
  const key = cardKey();
  if (calibrating && calibrating.key === key && (calibrating.force || !o.force)) return calibrating.p;
  const before = calibrating && calibrating.p, run = { key, force: !!o.force };
  run.p = (async () => {
    if (before) await before.catch(() => {});
    try { return await calibrateFor(key, settings, o); } finally { if (calibrating === run) calibrating = null; }
  })();
  calibrating = run;
  return run.p;
}
async function calibrateFor(key, settings, o){
  await sameRead();
  if (cardKey() !== key) return { ran: false, ok: false, why: 'switched' };   // she left before his folder was even read: nothing asked
  // his, taken now: everything below reads and writes these, never what is open later
  const card = store.card; if (!card) return { ran: false, ok: false, why: 'no-card' };
  const dir = store.writable ? store.dir : null, name = store.name || card.name || '', have = params.get(), info = params.info(), pr = pronouns(), cardFolder = store.cardFolder;
  const recs = dir ? recordsAt(dir, store.name) : records, here = () => cardKey() === key;
  const hash = await cardHash(card);
  if (have && info.writer === 'hand') return { ran: false, ok: true, why: 'hand' };
  // a params file that came beside the card in its folder is the author's: never written over
  if (cardFolder && cardFolder.params) return { ran: false, ok: true, why: 'card-folder' };
  if (!o.force && ((have && info.card_hash === hash) || calibratedHashes.has(hash))) return { ran: false, ok: true, why: 'same-card' };
  const s = settings || core.loadSettings();
  if (!s || !String(s.endpoint || '').trim()) return { ran: false, ok: false, why: 'no-model' };
  const info2 = await core.prompts.info('calibration');
  const text = await core.prompt('calibration', { card_digest: cardDigest(card), pronoun: pr.raw ? pr.zh : 'unknown', pronoun_en: pr.raw ? pr.en : 'unknown', char: name });
  // one attempt per card and model, kept as a record (calibration/last.json): a model that fails or refuses is not asked
  // again each time the app opens; a new model, or force, asks again
  let last = null; try { last = await recs.get('calibration', 'last'); } catch {}
  // an answer cut off by a smaller room (2500; a long card needs ~4000 characters of JSON, and a model that thinks
  // first spends some of it there) is asked once more with the room it needs: a record without max is from before that
  const cutOff = last && last.why === 'unusable' && (Number(last.max) || 2500) < CAL_MAX;
  if (!o.force && last && last.hash === hash && last.model === String(s.model || '') && !cutOff) return { ran: false, ok: false, why: 'tried' };
  if (!dir && !here()) return { ran: false, ok: false, why: 'switched' };   // no folder of his to keep it in: not asked
  // → '' when the answer may be written now, else why it is let go (see above)
  const blocked = async () => {
    if (!dir){ if (!here()) return 'switched'; const i = params.info(); return i.loaded && i.writer !== 'calibration' ? 'hand' : ''; }
    const json = async f => { try { return JSON.parse(await readText(dir, f) || 'null'); } catch { return null; } };
    const cj = await json('card.json'); if (!cj || await cardHash(cj.data) !== hash) return 'switched';
    const man = await json('manifest.json'); if (man && man.card_folder && man.card_folder.params) return 'card-folder';
    for (const f of ['params.her.json', 'params.json']){ const pj = await json(f); if (pj && typeof pj === 'object' && pj.writer !== 'calibration') return 'hand'; }
    return '';
  };
  const tried = async why => { if (await blocked()) return; try { await recs.commit('calibration', { id: 'last', hash, model: String(s.model || ''), why, max: CAL_MAX, at: now().getTime() }, { writer: 'calibration', app: 'calibration' }); } catch {} };
  const asked = [{ role: 'system', content: text || cardDigest(card) }, { role: 'user', content: cardDigest(card) }];
  calibratedHashes.add(hash); core.calibrations++;
  let raw; try { raw = await core.sideCall('calibrate', asked, { chat: true, settings: s, max: CAL_MAX }); }
  catch(e){ if (e && e.code === 'paused'){ calibratedHashes.delete(hash); core.calibrations--; calibrateLater = true; return { ran: false, ok: false, why: 'paused' }; }
    await tried('failed'); return { ran: true, ok: false, why: 'failed' }; }
  const got = readJsonReply(raw);
  // usable: an object with at least one of the knob groups the defaults have
  if (!got || !KNOB_GROUPS.some(k => got[k] && typeof got[k] === 'object')) { await tried('unusable'); return { ran: true, ok: false, why: 'unusable' }; }
  // only the knob groups of the public schema (and his pronoun) are kept: a calibration never writes a card's own parts
  // (bond, state, facts, voice, away, overrides) or a header of its own (params.schema.json: "never written by calibration")
  const knobs = {}; for (const k of KNOB_GROUPS) if (got[k] !== undefined && got[k] !== null) knobs[k] = got[k];
  const pr2 = got.character && /^(he\/him|she\/her|they\/them)$/.test(String(got.character.pronouns || '')) ? { pronouns: got.character.pronouns } : {};
  const out = Object.assign({}, knobs, { format: PARAMS_FORMAT, v: 1, writer: 'calibration', rev: (Number(have && have.rev) || 0) + 1,
    character: Object.assign({}, pr2, { name, card_file: 'card.json', card_hash: hash }),
    calibration: { model: s.model || '', at: new Date(now().getTime()).toISOString(), prompt_version: info2.version || '', card_hash: hash } });
  const no = await blocked(); if (no) return { ran: true, ok: false, why: no };
  if (dir) await writeFile(dir, 'params.json', JSON.stringify(out, null, 2));
  const inForce = here(); if (inForce) params.use(out);
  await tried('');
  return { ran: true, ok: true, why: inForce ? '' : 'switched', params: clone(out) };
}

// --- Chapters from alternate greetings (words chapter.*) --------------------------------------------------------
// The card's first_mes and its alternate_greetings are the openings. Starting another one is a chapter record,
// chapter/<id>.json = { v, id, greeting, from (where it starts in chat.jsonl), writer, rev, at }, never a line of
// chat.jsonl of its own: the opening is his message (extra.modu_chapter = id), and his prompt's history starts there.
// The chat and memories before it stay.
const CHAPTER_TYPE = 'chapter';
core.chapterNow = { key: '', from: 0, id: '' };
async function readChapters(){
  let list = []; try { list = await records.list(CHAPTER_TYPE); } catch {}
  const last = list.filter(r => r && Number.isFinite(Number(r.from))).sort((a, b) => (a.at || 0) - (b.at || 0)).pop();
  core.chapterNow = { key: cardKey(), from: last ? Number(last.from) : 0, id: last ? last.id : '' };
}
const chapters = {
  // → [{ i, text, current }]: i 0 is first_mes
  list(){
    const c = store.card || {}, all = [c.first_mes].concat(c.alternate_greetings || []).map(t => String(t || '')).filter(Boolean);
    const cur = (store.msgs.find((m, i) => i >= core.chapterNow.from && !m.is_user) || {}).mes;
    return all.map((text, i) => ({ i, text, current: core.chapterNow.id ? core.chapterNow.id.endsWith('-' + i) : text === cur }));
  },
  async start(i){
    const c = store.card || {}, all = [c.first_mes].concat(c.alternate_greetings || []);
    const text = String(all[i] || ''); if (!text) throw new Error('没有这个开场白');
    const t = now().getTime(), id = t.toString(36) + '-' + i, from = store.msgs.length;
    await records.commit(CHAPTER_TYPE, { id, greeting: i, from, at: t }, { writer: 'her', app: CHAPTER_TYPE });
    core.chapterNow = { key: cardKey(), from, id };
    const m = { name: store.name, is_user: false, is_name: true, send_date: t, mes: text.replace(/\{\{char\}\}/gi, store.name).replace(/\{\{user\}\}/gi, (store.meta && store.meta.user_name) || 'You'), extra: { modu_chapter: id } };   // stored in his chat: her chat's own name, never her 聊天设置 one
    await appendToChat(m, { announce: true });
    emit('chapter', { id, greeting: i, from });
    return { id, greeting: i, from };
  },
  get now(){ return core.chapterNow.key === cardKey() ? Object.assign({}, core.chapterNow) : { key: '', from: 0, id: '' }; },
};

// --- The card back out: as it came in, for SillyTavern -----------------------------------------------------
// card.png byte for byte when the card came as a picture, else the card's JSON as it was read. → { filename, blob }
const cardData = c => { const d = Object.assign({}, c); delete d.spec_seen; return d; };
async function exportCard(){
  if (!store.card) throw new Error('没有角色卡');
  const name = (store.name || 'card').replace(/[\\/:*?"<>|]/g, '_');
  const chunk = store.cardSource && store.cardSource.chunk;
  if (store.writable && store.dir && (chunk === 'chara' || chunk === 'ccv3')){
    const png = await readBlob(store.dir, 'card.png'); if (png) return { filename: name + '.png', blob: png };
  }
  // a JSON card as it was read; anything else (a c.ai character, whose picture is only an avatar) as a V2 card
  const j = chunk === 'json' && store.cardSource.json ? store.cardSource.json : { spec: 'chara_card_v2', spec_version: '2.0', data: cardData(store.card) };
  return { filename: name + '.json', blob: new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' }) };
}

// --- Facts: the memory's "current state", placed after the card ---------------------------------------
// One vocabulary with the memory engine and the public params.schema.json: the card's facts are
// extensions.modu.facts or params.facts = { fixed: [text], moving: [{ id, card_says, owner?, note? }] }; owner 'memory'
// (the default: what he says later wins), 'state.<k>' or 'counters.<k>' (that key owns the fact; its text stays the card's
// until the memory engine says otherwise, and the hidden number is never written out). What he has said since is
// facts/<id>.json (written by the memory engine). Modu's own memory engine gives the block's text when it is there
// (memorySource.own.current()); this is the reading without it. A sync copy, read on load and whenever a facts record changes.
core.factsNow = { key: '', said: {} };
async function readFacts(){
  const said = {}; try { for (const r of await records.list('facts')) if (r && r.id) said[r.id] = r; } catch {}
  core.factsNow = { key: cardKey(), said };
}
function cardFacts(){
  const c = store.card, pf = params.get();
  const f = (c && c.extensions && c.extensions.modu && c.extensions.modu.facts) || (pf && pf.facts) || null;
  if (!f || typeof f !== 'object') return { fixed: [], moving: [] };
  const moving = [].concat(f.moving || []).filter(m => m && m.id).map(m => ({ id: String(m.id), card_says: m.card_says != null ? String(m.card_says) : '', owner: String(m.owner || 'memory'), note: m.note ? String(m.note) : '' }));
  return { fixed: [].concat(f.fixed || []).map(String).filter(Boolean), moving };
}
// → the lines of the current state: { fixed: [text], now: [{ key, value, from: 'said' | 'card' }] }: what he has said wins
// over the card for a fact memory owns; a fact a state key or counter owns keeps the card's words here
// a said fact that is a moment (core.MOMENT, memory.js) ends with its day, as state with an end does elsewhere (a plan or a
// place that is over is closed, never left standing)
const passed = r => core.MOMENT.test(String(r.value || '')) && core.isoDay(new Date(Number(r.said_at || r.at) || 0)) < core.isoDay(now());
function currentState(){
  const f = cardFacts(), all = core.factsNow.key === cardKey() ? core.factsNow.said : {}, said = {};
  for (const k of Object.keys(all)) if (!passed(all[k])) said[k] = all[k];
  const now2 = f.moving.map(m => { const r = m.owner === 'memory' ? said[m.id] : null; return r && r.value != null && String(r.value).trim() ? { key: m.id, value: String(r.value), from: 'said' } : { key: m.id, value: m.card_says, from: 'card' }; }).filter(x => x.value);
  for (const k of Object.keys(said)) if (!f.moving.some(m => m.id === k) && said[k].value != null && String(said[k].value).trim()) now2.push({ key: String(said[k].key || k), value: String(said[k].value), from: 'said' });
  return { fixed: f.fixed, now: now2 };
}

// --- Lore timing (sticky / cooldown) kept per companion: lore/timing.json ----------------------------------------
core.loreTiming = { key: '', t: {} };
async function readLoreTiming(){ let r = null; try { r = await records.get('lore', 'timing'); } catch {} core.loreTiming = { key: cardKey(), t: (r && r.timing) || {}, rev: (r && r.rev) || 0 }; }
let timingWrite = Promise.resolve();
function keepLoreTiming(t){
  const key = cardKey(); if (core.loreTiming.key !== key) core.loreTiming = { key, t: {}, rev: 0 };
  if (JSON.stringify(t) === JSON.stringify(core.loreTiming.t)) return;
  core.loreTiming.t = t;
  timingWrite = timingWrite.then(async () => { if (cardKey() !== key) return; try { const w = await records.commit('lore', { id: 'timing', timing: t, at: now().getTime() }, { writer: 'core', app: 'lore' }); if (w.ok) core.loreTiming.rev = w.record.rev; } catch {} });
}

listeners.add((ev, d) => {
  if (ev === 'loaded'){ core.folderRead = Promise.all([readFolder(), readChapters(), readFacts(), readLoreTiming()]).catch(() => {});
    core.cardsRead = core.folderRead.then(() => core.regex && core.regex.vetAll()).catch(() => {}); }   // a card's regex is tried in the sandbox before it ever runs
  if (ev === 'records' && d && d.type === 'facts' && !d.owner) readFacts();
  // a calibration refused while 暂停 runs once she lifts it (for the companion open then; once per card and model, as ever)
  if (ev === 'reach' && d && d.op === 'resume' && calibrateLater){ calibrateLater = false; Promise.resolve().then(() => calibrate()).catch(() => {}); }
});
core.cardsRead = Promise.resolve(); core.folderRead = Promise.resolve();   // folderRead = his folder read, before the vetting

Object.assign(core, { folderKind, stageFolder, addBesideCard, unusedParts, guessPronoun, cardHash, cardDigest, calibrate, chapters, exportCard,
  cardFacts, currentState, keepLoreTiming });
})(globalThis[Symbol.for('modu.core')]);
// app/core/clock.js: the one clock: one timer while the page is open; every timed thing rides on it.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, now, jobs } = core;

// No part keeps its own timer (his life's wake loop, 信箱, 购物, 外卖, the page's clock face, the body
// seam's presence): clock.start() (the page calls it; a Node host may; a test calls tick() by
// hand) makes the only interval. Each beat:
//   1. the beat listeners (clock.on(fn)): the clock face, the presence for the body seam, an open screen showing
//      something on its way. They get the time and must be quick;
//   2. the before-round listeners (clock.before(fn), leader only): the 主动 check (app/core/reach.js), so a reopen's
//      look at the time away comes first, before a long job round (his day sketched for the missed days, the age-out);
//      after it, she may already have written and the reopen would no longer be a return;
//   3. the job round: jobs.run(t), only when a job is due (the soonest time is kept, so most beats read nothing);
//   4. the after-round listeners (clock.after(fn)).
// A beat that comes while the last one is still running (a model call) is skipped. A page out of sight may have its
// timer slowed by the browser; the page calls tick() again when she looks.
// Two tabs on one store must not both run his jobs or both write to her: one page leads (the Web Locks API,
// navigator.locks, lock 'modu-clock', held for the page's life); the others keep their beat (clock face, presence) and
// wait, taking over when the leader's page goes. Without the API (Node, an old browser) the page leads.
const BEAT = 10000, PRUNE_EVERY = 864e5, LOCK = 'modu-clock';
let timer = null, ticking = null, nextAt = 0, pruned = 0, lastBeat = 0, leader = true, electing = false;   // a host that never starts the clock leads its own ticks
function elect(locks){
  if (electing) return;
  if (!locks || typeof locks.request !== 'function'){ leader = true; return; }
  electing = true; leader = false;
  Promise.resolve(locks.request(LOCK, () => { leader = true; nextAt = 0; emit('clock', { op: 'leader', at: now().getTime() }); tick(); return new Promise(() => {}); }))
    .catch(() => { leader = true; });
}
const beats = new Set(), befores = new Set(), afters = new Set();
// a job booked or moved may be sooner than the one we wait for; a new companion starts from scratch
core.listeners.add((ev, d) => {
  if (ev === 'job' && d && d.job && d.job.state === 'pending') nextAt = Math.min(nextAt || Infinity, d.job.at);
  if (ev === 'loaded') nextAt = 0;
});
async function tick(o = {}){
  if (ticking) return ticking;
  ticking = (async () => {
    const t = now().getTime(); lastBeat = t;
    for (const f of beats){ try { f(t); } catch(e){ console.error(e); } }
    let res = null;
    if (leader) for (const f of befores){ try { await f(t); } catch(e){ console.error(e); } }
    if (leader && core.store && core.store.name && (o.force || !nextAt || t >= nextAt)){
      try {
        res = await jobs.run(t, { cap: o.cap });
        if (res.dropped.length) emit('clock', { op: 'dropped', at: t, dropped: res.dropped.map(d => ({ id: d.job.id, kind: d.job.kind, owner: d.job.owner, at: d.job.at, why: d.why })) });
        const n = await jobs.next(); nextAt = n == null ? Infinity : n;
        if (res.waiting) nextAt = t;   // more were due than one round takes: the next beat goes on
        if (t - pruned > PRUNE_EVERY){ pruned = t; jobs.prune().catch(() => {}); }
      } catch(e){ console.error(e); }
    }
    if (leader) for (const f of afters){ try { await f(t, res); } catch(e){ console.error(e); } }
    return res;
  })().finally(() => { ticking = null; });
  return ticking;
}
const clock = {
  // → true when this call made the timer (a second start makes none)
  // o: { every?, locks? (default navigator.locks) }
  start(o = {}){
    if (timer || typeof setInterval !== 'function') return false;
    elect(o.locks !== undefined ? o.locks : (typeof navigator !== 'undefined' && navigator.locks) || null);
    timer = setInterval(() => { tick(); }, Number(o.every) || BEAT);
    if (timer && timer.unref) timer.unref();
    emit('clock', { op: 'start', at: now().getTime() });
    tick();
    return true;
  },
  stop(){ if (timer) clearInterval(timer); timer = null; },
  get running(){ return !!timer; },
  get leader(){ return leader; },
  get last(){ return lastBeat; },
  tick,
  on(fn){ if (typeof fn === 'function') beats.add(fn); return () => beats.delete(fn); },
  before(fn){ if (typeof fn === 'function') befores.add(fn); return () => befores.delete(fn); },
  after(fn){ if (typeof fn === 'function') afters.add(fn); return () => afters.delete(fn); },
  BEAT,
};

Object.assign(core, { ticker: clock });   // core.clock is time.js's clock function; the public name is ModuCore.clock
})(globalThis[Symbol.for('modu.core')]);
// app/core/seam.js: the body seam: BroadcastChannel + device bridge, presence, persona state, his 3D body model.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, env, msgDate, gapWords, now, kvSet, kvGet, pronouns } = core;

// --- Persona state: one object, read as words by the prompt and as a face by the body seam ---
// v1 is derived, not stored: presence, the mood of his last reply (it lingers for two hours, then fades),
// the gap since they last talked. Published on the seam as {type:"persona", v:1, state} when it changes.
const MOOD_LINGER = 2 * 3600 * 1000;
// His day may say more than a presence word. setDayPlan's fn may return a status object
//   { presence: 'here' | 'asleep' | 'busy' | null, where, busy, what, inChat, since, mood }
// (where: '画室'; busy: true while he cannot really talk; what: what he is doing, in words; since: ms, when it
// began; mood: a word from his params' moods, e.g. 'tired', or an away mood; inChat: true while `what` is his own line,
// still in the chat his prompt reads, so the prompt does not say it twice). The ONE status object stays
// personaState(): these become its where / busy / what / since / moodWord. A plain word still works.
function dayStatus(t){
  if (!dayPlan) return null;
  let d = null; try { d = dayPlan(t); } catch { return null; }
  if (d && typeof d === 'object') return { presence: PRESENCE.includes(d.presence) ? d.presence : null, where: String(d.where || ''), busy: d.busy === true,
    what: String(d.what || d.doing || ''), inChat: d.inChat === true, since: Number(d.since) || null, mood: String(d.mood || '') };
  return PRESENCE.includes(d) ? { presence: d, where: '', busy: d === 'busy', what: '', since: null, mood: '' } : null;
}
function personaState(){
  const last = [...store.msgs].reverse().find(m => !m.is_user && m.extra && m.extra.modu_emotion);
  const lastAny = store.msgs.length ? msgDate(store.msgs[store.msgs.length - 1]) : null;
  const t = now(), ld = last ? msgDate(last) : null;
  const age = ld ? t - ld : Infinity;
  const mood = last && age < MOOD_LINGER ? last.extra.modu_emotion : 'neutral';
  const turn = phase === 'thinking' || phase === 'speaking';
  const st = dayStatus(t), own = st ? st.presence : null;
  // busy = this very turn; the words describe the moment before it (by his own day, when life.js gives one)
  const p = presence(), pw = p === 'busy' && turn ? (PRESENCE.includes(own) ? own : 'here') : p;
  const name = store.name || '', pr = pronouns().en.split('/')[0];
  const doing = p === 'asleep' ? 'asleep' : p === 'busy' ? (turn ? 'replying' : 'busy') : 'free';
  const gap = lastAny ? Math.max(0, t - lastAny) : null;
  const words = !name ? '' :
    `${name} is ${pw === 'asleep' ? 'asleep, or was until she wrote' : pw === 'busy' ? 'busy with his own things, and sees her message in a spare moment' : 'awake and free'}` +
    (mood !== 'neutral' ? `; the ${mood} from earlier has not quite gone (${gapWords(age)})` : '') + '.';
  const where = st ? st.where : '', what = st ? st.what : '', moodWord = st ? st.mood : '';
  const parts = [what && !(st && st.inChat) ? `Right now: ${what}` : '', where ? `at ${where}` : '', moodWord ? `feeling ${moodWord}` : ''].filter(Boolean);
  const more = !name || !parts.length ? '' : ' ' + parts.join(', ') + '.';
  return { v: 1, name, presence: p, doing, mood, moodAt: ld && mood !== 'neutral' ? ld.getTime() : null, lastAt: lastAny ? lastAny.getTime() : null, gapMin: gap == null ? null : Math.round(gap / 60000), pronoun: pr, words: words + more,
    where, busy: st ? (turn ? own === 'busy' : p === 'busy') : p === 'busy' && !turn, what, since: st ? st.since : null, moodWord };   // busy as the one label says
}
let personaSent = '';
function publishPersona(){
  const s = personaState(), key = JSON.stringify([s.name, s.presence, s.doing, s.mood, s.where, s.busy, s.what, s.moodWord]);
  if (key === personaSent) return; personaSent = key;
  publish({ type:'persona', v:1, state: { name: s.name, presence: s.presence, doing: s.doing, mood: s.mood, moodAt: s.moodAt, lastAt: s.lastAt, where: s.where, busy: s.busy, what: s.what, since: s.since, moodWord: s.moodWord } });
  emit('persona', s);
}

// --- Body seam -------------------------------------------------------------------------------
// Two outputs with the same events: the in-browser channel (the VRM face) and, when the user gives an
// address, the device bridge on their PC. The page never talks to a device itself.
// The channel is the host's (setEnv channel) or this runtime's BroadcastChannel, opened below; none: a no-op
let channel = { postMessage(){} };
const bridge = { ws:null, url:'', timer:null, status:'', drivers:[] };
function bridgeStatus(s, drivers){ bridge.status = s; if (drivers) bridge.drivers = drivers; emit('bridge', { status:s, drivers: bridge.drivers }); }
function bridgeConnect(url){
  bridge.url = url; if (bridge.ws) { try { bridge.ws.close(); } catch {} bridge.ws = null; }
  clearTimeout(bridge.timer); if (!url) { bridgeStatus('off'); return; }
  bridgeStatus('connecting');
  try {
    const ws = env.socket ? env.socket(url) : new WebSocket(url); bridge.ws = ws;
    ws.onopen = () => bridgeStatus('on');
    ws.onmessage = e => { try { const a = JSON.parse(e.data); if (a.type === 'ack') bridgeStatus('on', a.drivers || []); else onBodyEvent(a); } catch {} };
    ws.onclose = () => { if (bridge.url === url) { bridgeStatus('retry'); bridge.timer = setTimeout(() => bridgeConnect(url), 5000); } };
    ws.onerror = () => {};
  } catch(e){ bridgeStatus('bad'); }
}
function publish(ev){ channel.postMessage(ev); if (bridge.ws && bridge.ws.readyState === 1) { try { bridge.ws.send(JSON.stringify(ev)); } catch {} } }
let phase = 'idle';
// setPhase(p, who?): who is the bound companion of the turn. His phase is kept as his
// (phaseOf(id)); the `phase` event, the body's state and the presence move only while he is the one on screen, so a turn of
// another companion's landing never takes the typing sign down. With no who: as before, for whoever is open.
const phases = new Map();
function setPhase(p, who){
  if (who && who.id) phases.set(String(who.id), p);
  if (who && typeof who.live === 'function' && !who.live()) return;
  phase = p; publish({ type:'state', phase:p }); emit('phase', p); updatePresence();
}
const phaseOf = id => phases.get(String(id == null ? (core.currentId || '') : id)) || 'idle';
// Presence (for the lock screen and the labels): 'here' | 'asleep' | 'busy', read from the body seam.
// busy while a turn is running (phase thinking / speaking); asleep in his quiet hours (00:00–07:00 by
// default), unless they talked in the last 30 minutes (if she is up at 2 am, so is he); here otherwise. A body (a device through the bridge, another page) may set it with a
// {type:"presence", state} event, which wins until it says "auto". Each change is published as
// {type:"presence", state, from:"phone"} so bodies can follow it (a sleeping face on the robot, say);
// events marked from:"phone" (another Modu tab) are not taken as a body's word.
const PRESENCE = ['here', 'asleep', 'busy'];
let presenceSet = '', presenceNow = '', quiet = [0, 7], dayPlan = null;
// setDayPlan(fn): fn(Date) → 'here' | 'asleep' | 'busy' | null, or a status object (above), his own
// day (app/life.js); null = the quiet hours
function setDayPlan(fn){ dayPlan = typeof fn === 'function' ? fn : null; updatePresence(); }
// presence({ own: true }): his own state, without "busy while a turn runs": the page's labels (header, lock,
// home) read this one, so sending never flashes 他在忙; the page shows 对方正在输入… while a reply is on its way instead
function presence(o){
  if (PRESENCE.includes(presenceSet)) return presenceSet;
  if (!(o && o.own) && (phase === 'thinking' || phase === 'speaking')) return 'busy';
  // when his own day (life.js, setDayPlan) has him asleep or busy, her message alone does not
  // wake him or free him; his own last message does (he answered, so he is up): the lock screen, the chat header and his
  // pace say the same thing
  // the quiet hours (no day of his) hold him asleep the same way: her message at 2 am waits for his wake
  const st = dayStatus(now()), held = st && st.presence ? (st.presence === 'asleep' || st.presence === 'busy') : inQuietHours(now());
  // the default companion a fresh install put here (store.seeded, firstRun) did not arrive with her: his move-in and
  // the greeting he came with are not time together, so before dawn he is asleep by his day, never 他在
  const born = store.seeded ? (store.importedAt || 0) + 60 * 1000 : 0;
  let lastMsg = null;
  for (let i = store.msgs.length - 1; i >= 0; i--){ if (held && store.msgs[i].is_user) continue; lastMsg = msgDate(store.msgs[i]); break; }
  if (lastMsg && lastMsg.getTime() <= born) lastMsg = null;
  // the moment he moved in counts as time together, so right
  // after an import at night he is here; asleep comes back 30 minutes later by the same rule.
  const last = Math.max(lastMsg ? lastMsg.getTime() : 0, store.seeded ? 0 : store.importedAt || 0) || null;
  if (last && now() - last < 30 * 60 * 1000 && now() - last >= 0) return 'here';
  // his own day (life.js, setDayPlan): asleep at night, sometimes busy; otherwise the quiet hours below
  if (st && st.presence) return st.presence;
  return inQuietHours(now()) ? 'asleep' : 'here';
}
function inQuietHours(d){ const h = new Date(d).getHours(); return quiet[0] <= quiet[1] ? h >= quiet[0] && h < quiet[1] : h >= quiet[0] || h < quiet[1]; }
// when he is next up, by his own day (setDayPlan) or the quiet hours: the first moment after t (10-minute steps, at
// most a day ahead) that is not asleep → ms, or null. Her messages do not count here (a reply booked for his wake)
function wakeAt(t){
  const ms = t == null ? now().getTime() : +t, step = 10 * 60 * 1000;
  for (let c = ms + step; c <= ms + 24 * 3600 * 1000; c += step){
    const st = dayStatus(new Date(c));
    if (st && st.presence) { if (st.presence !== 'asleep') return c; continue; }
    if (!inQuietHours(c)) return c;
  }
  return null;
}
function updatePresence(){ const p = presence(); if (p !== presenceNow){ presenceNow = p; publish({ type:'presence', state:p, from:'phone' }); emit('presence', p); } if (store.name) publishPersona(); }
function setPresence(state){ presenceSet = PRESENCE.includes(state) ? state : ''; updatePresence(); }
function onBodyEvent(ev){ if (ev && ev.type === 'presence' && ev.from !== 'phone') setPresence(ev.state); }
function onChannel(e){ onBodyEvent(e && e.data); }
// open (or swap) the in-browser channel; in Node it never keeps the process running
function openChannel(c){
  if (channel.removeEventListener) channel.removeEventListener('message', onChannel);
  channel = c || (typeof BroadcastChannel === 'function' ? new BroadcastChannel('modu-body') : { postMessage(){} });
  if (channel.addEventListener) channel.addEventListener('message', onChannel);
  if (typeof channel.unref === 'function') channel.unref();
}
openChannel(env.channel);
// no timer of its own: the presence moves on with the one clock's beat (app/core/clock.js)
core.ticker.on(updatePresence);

// --- Body model: his 3D avatar (a .vrm file), kept in this browser for every companion ------------
// Not in his folder yet: a VRM is big and often licensed for one person's use only.
async function setBodyModel(file){ await kvSet('vrm', file ? { name:file.name, blob:file } : null); emit('bodymodel', file ? file.name : ''); }
async function bodyModel(){ try { const v = await kvGet('vrm'); return v && v.blob ? v : null; } catch { return null; } }

Object.assign(core, { openChannel, personaState, publishPersona, bridge, bridgeConnect, publish, setPhase, phaseOf, PRESENCE, dayStatus,
  setDayPlan, presence, updatePresence, wakeAt, setPresence, setBodyModel, bodyModel });
})(globalThis[Symbol.for('modu.core')]);
// app/core/context.js: context assembly: the named blocks that are the only way anything reaches his prompt.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { store, fit, clip, msgDate, isoDay, band, clockIn, gapWords, now, cardLore, loreEntries, loreSelect, loreWhen, lunarDate, solarTerm, EMOTIONS, splitBubbles,
  chatStops, dropNames, pronouns, lifeKey, lifeLines, eventLines, knownLines, personaState, activityLines, chatCardKind } = core;

const EMOTION_RULE = `After your reply, on its own last line, write how you feel as exactly one tag: [emotion: X], where X is one of ${EMOTIONS.join(', ')}. The app reads the tag and shows it as a sticker; the user never sees the tag itself.`;
// Optional reply tags, asked for only when the caller wants them (assemble / send opts).
// The 心声 is a thought about her, in his own words. Her pronoun for it is in the closing
// block's line about her ("… (narration, actions, 心声), use 她 …"), so it is not said twice (the closing block is mandatory
// and every character of it is taken from the others); only when that line is left out (assembly skipped) does this say it
const INNER_RULE = (her = herPronouns(), alone = false) => `You may add, after your reply and before the emotion tag, one line [心声: …]: what you think but do not say, 10 to 40 characters, first person, in the language of your reply.${alone ? ` In it the user is ${her.zh} / ${her.en.split('/')[0]}, never ${her.not}.` : ''} The user sees it only if ${her.subj} tap${her.s}.`;
// Her pronoun, for every place he refers to her (reply, *actions*, 心声): 'she/her' unless she chose another
// ('he/him' | 'they/them') in 聊天设置 (her profile, her-store.js), or a host passes settings.userPronouns. His comes from his
// card (pronouns()); the two are never mixed up.
function herPronouns(settings){
  const p = String((settings && settings.userPronouns) || (core.herProfile && core.herProfile().pronouns) || 'she/her');
  // subj / obj / poss / own (hers) / s (the verb's -s: she tells, they tell) for the app's own sentences about her
  return /^he\//i.test(p) ? { en:'he/him', zh:'他', not:'她 / she', subj:'he', obj:'him', poss:'his', own:'his', s:'s' }
    : /^they\//i.test(p) ? { en:'they/them', zh:'TA', not:'他 / 她 / he / she', subj:'they', obj:'them', poss:'their', own:'theirs', s:'' }
    : { en:'she/her', zh:'她', not:'他 / he', subj:'she', obj:'her', poss:'her', own:'hers', s:'s' };
}
// The language a chat is in, from its last messages (actions left out): 'zh' (Chinese characters
// carry it; a few English words inside stay Chinese), 'en', 'other' (another language in Latin letters),
// or '' (too little to tell). Each companion's own chat decides, so two companions can differ.
const LANG_NAME = { en: 'English', other: 'the language this chat is written in' };
function chatLanguage(msgs){
  const t = (msgs || []).slice(-12).map(m => String((m && m.mes) || '').replace(/\*[^*\n]*\*/g, ' ')).join('\n');
  const han = (t.match(/[一-鿿]/g) || []).length, lat = (t.match(/[A-Za-z]/g) || []).length;
  if (han + lat < 6) return '';
  if (han * 3 >= lat) return 'zh';
  return (t.match(/\b(the|and|you|i|i'm|is|are|to|it|that|what|my|me|of|in)\b/gi) || []).length >= 2 ? 'en' : 'other';
}
// His actions are a quiet line in the chat, not inside a bubble, and she can
// turn them off. On: written between asterisks, on their own line. Off: not asked for, and not shown.
const ACTION_RULE = `When you write what you do rather than what you say (an action, a look, a small movement), put it between asterisks on its own line, short; the app shows it as a quiet line in the chat. Most replies need none. It is what you do where you are; she is not there with you unless the chat says so.`;
const ACTION_OFF_RULE = `Send only what you would type to her on the phone: no actions, no narration, nothing between asterisks, no lines about yourself in the third person.`;
const NO_REPLY_RULE = `If, being who you are, you would read this and not answer right now, write only [no-reply] (and the emotion tag). Use it rarely, never as a punishment.`;
// heads what comes after her latest message (her own words are only her message, as she typed it), in her own pronoun
const AFTER_HER = (P = herPronouns()) => `(Notes for you from the app, not from ${P.obj}: ${P.subj} did not write anything from here on and cannot see it. ${P.poss[0].toUpperCase() + P.poss.slice(1)} message is the one just before, exactly as ${P.subj} typed it.)`;
const NEXT_RULE = `You may add one line [next: N]: in how many minutes you would like to write to her again, if she says nothing.`;
// the [promise: …] tag is asked for, so a promise he makes in chat ("七点五十叫你") is kept on time
const PROMISE_RULE = `When you tell her you will do something for her later (wake her, remind her, call her, come to get her, tell her how something went), add one line [promise: what you will do, with the day and time you said], for example [promise: 明天早上七点五十叫她起床]. Only for a real promise; most replies have none.`;
// Chat apps show a reply as several short bubbles. Asked of the model, and splitBubbles() below
// cuts a long single line too, so a model that ignores the rule still reads like texting.
// The length follows the moment, as a person's does; the shape is not the same every time.
// In Chinese, people drop the 。 at the end of a message when they text (？！… stay).
const BUBBLE_RULE = `Write like texting on a phone: each message on its own line. Let the length follow the moment, the way a person texts: often one short line, sometimes just a word or two, sometimes two to four lines, now and then a longer message when there is something to tell. Not every reply needs an action, a question or a strong feeling. In Chinese, leave off the 。 at the end of each message, the way people text (keep ？！… and the punctuation inside a message).`;
// What his last replies looked like, said back to him when they fall into a pattern; and the
// reminders he gave in his last few replies, so he does not give the same one again.
// these notes say what the pattern is, never his lines again. Quoted ("do not
// remind her again: 「…」"), his own words were back in his prompt every turn and the same reminder kept coming (Haiku
// persona runs: the same reminder in 6 of the last 7 replies while it was listed). A model told to leave out a named thing tends to bring
// it up (the "pink elephant" problem, Castricato et al. 2024, arXiv 2402.07896), and the more often a line is in the context,
// the likelier it comes again (Xu et al. 2022). Same rule as the day block: point at it, never quote it back.
// A last line that hands the turn back to her: a question, or advice / an instruction to her (去吧, 别…, 先…, 记得…, 早点…)
const HANDBACK = /[？?]\s*$|^(去吧|快去|先去|你先|你去|你慢慢|慢慢来|先(?![前后])|不要|记得|早点|早些|多(喝|穿|吃|睡|休息)|少(喝|吃|熬)|赶紧|该)|^你.{0,8}(再|先|就|去)|(?<![特区分告识级派])别(?![人的])|别忘|告诉我|跟我说|发我/;
const REMINDER = /记得|别忘|不要忘|早点|早些|多喝|多穿|多吃|别熬|少熬|熬夜|注意|小心|按时|带伞|带上|别太累|好好休息|早睡|吃饭|喝水|remember to|don't forget|get some sleep/i;
// A video call (the page's 视频通话): he is seen and heard, not texting.
const CALL_RULE = `You are on a video call with her right now. You can see each other; her camera may be off, and what she says reaches you as her words. Answer the way you would speak on a call: short, spoken, no *actions* about looking at a phone, no describing the call itself. Never say that there is only text, or that you can't see or hear her because this is text.`;
// the away mood for this turn of hers, in one line for the closing message ('' when there is none)
function awayWords(ctx){
  const last = ctx.allMsgs[ctx.allMsgs.length - 1]; if (!last || !last.is_user || ctx.opts.at) return '';
  const aw = core.state && core.state.awayNow ? core.state.awayNow(now().getTime()) : null;
  if (!aw || !(aw.strength > 0) || !(aw.gap > 0)) return '';
  const how = aw.strength >= 0.67 ? 'clearly' : aw.strength >= 0.34 ? 'a little' : 'only faintly';
  return `She was away ${aw.gap} days; you are still ${aw.mood} from it (day ${aw.day} since she came back): let it show ${how} in this reply, without blaming her.`;
}
const lastLine = m => { const ls = splitBubbles(String(m.mes).replace(/\*[^*\n]*\*/g, ' ')).map(l => l.trim()).filter(Boolean); return ls[ls.length - 1] || ''; };
// --- He stays himself: the card's own length and manner ---------------------------------------------
// His turns in his card's own example dialogue: the {{char}} (or his name's) turns of mes_example, his lines in a row one turn;
// a turn ends at her line ({{user}}, <USER> or her name), or the next <START>. A card whose usual
// turn there is OWN_LONG or more (a Chinese character counts 1, a word in Latin letters 2; HTML tags, code blocks and status
// lines not counted) is a long card: the app's texting-length lines (short and plain, often one short line, Keep it short …)
// give way to one line with his card's own length. A card with no examples is never long: an author's opening is not how he
// texts. Every card that is not long is as before, byte for byte.
const OWN_LONG = 80;
// a status block (a tag alone on its line, down to its closing tag), a code block, any other tag, a line in [ 【 | : not his words
const ownText = t => String(t).replace(/```[\s\S]*?```/g, ' ').replace(/^[ \t]*<([A-Za-z][\w-]*)[^>\n]*>[ \t]*$[\s\S]*?^[ \t]*<\/\1>[ \t]*$/gm, ' ').replace(/<[^>\n]*>/g, ' ').split('\n').filter(l => !/^\s*[[【|]/.test(l)).join('\n');
const ownSize = t => { const s = ownText(t).replace(/\*[^*\n]*\*/g, m => m.slice(1, -1)); return { han: (s.match(/[一-鿿]/g) || []).length, words: (s.match(/[A-Za-z][A-Za-z'’-]*/g) || []).length }; };
function ownTurns(card, name, user){
  const c = card || {}, out = [], esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // his lines: {{char}}, the name the prompt calls him and the card's own name (a renamed companion's examples keep the card's)
  const names = [name, c.name].map(x => String(x || '').trim()).filter(Boolean).map(esc);
  const me = new RegExp('^\\s*(\\{\\{char\\}\\}' + names.map(x => '|' + x).join('') + ')\\s*[:：]\\s*', 'i');
  const her = new RegExp('^\\s*(\\{\\{user\\}\\}|<USER>' + (user ? '|' + esc(user) : '') + ')\\s*[:：]', 'i');
  for (const part of String(c.mes_example || '').split(/<START>/i)){
    let cur = null;
    const end = () => { if (cur != null && cur.trim()) out.push(cur.trim()); cur = null; };
    for (const line of part.split(/\r?\n/)){
      if (me.test(line)){ const t = line.replace(me, ''); cur = cur == null ? t : cur + '\n' + t; }
      else if (her.test(line)) end();
      else if (cur != null) cur += '\n' + line;
    }
    end();
  }
  return out;
}
// → { long, size (his usual turn, in unit), unit ('characters' | 'words'), narrates, paragraphs }. name: his name as the prompt
// calls him (store.name), the one name used everywhere; user: hers
function cardManner(card, name, user){
  const turns = ownTurns(card, name, user);
  if (!turns.length) return { long: false, size: 0, unit: 'characters', narrates: false, paragraphs: false };
  const sz = turns.map(ownSize), latin = sz.reduce((a, s) => a + s.words * 2, 0) > sz.reduce((a, s) => a + s.han, 0);
  const lowMid = a => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
  const mid = lowMid(sz.map(s => s.han + s.words * 2)), most = f => turns.filter(f).length * 2 >= turns.length;
  const size = latin ? Math.max(5, Math.round(lowMid(sz.map(s => s.words)) / 5) * 5) : Math.max(10, Math.round(lowMid(sz.map(s => s.han)) / 10) * 10);
  return { long: mid >= OWN_LONG, size, unit: latin ? 'words' : 'characters',
    narrates: most(t => /\*[^*\n]+\*|（[^）\n]+）|\([^)\n]+\)/.test(ownText(t))), paragraphs: most(t => ownText(t).split(/\n+/).filter(l => l.trim()).length > 1) };
}
// in place of BUBBLE_RULE, for a long card only: its manner kept (texting on a phone, a message a line, the Chinese 。), its
// length the card's. What he does is offered only with 他的动作 on and only when his examples show it in most turns.
const OWN_LENGTH_RULE = (name, m, actions) => `Write like texting on a phone: each message on its own line. Write ${name}'s reply at ${name}'s own length, the way ${name}'s examples above do: usually about ${m.size} ${m.unit}${m.paragraphs ? ', in a few messages' : ''}${m.narrates && actions ? `, with what ${name} does where the examples have it` : ''}. Let the moment make it longer or shorter, but never cut ${name} down to a line or two out of habit. Not every reply needs a question or a strong feeling. In Chinese, leave off the 。 at the end of each message, the way people text (keep ？！… and the punctuation inside a message).`;
// ACTION_RULE for a long card whose examples narrate in most turns: "short" and "Most replies need none" give way to the card's
const OWN_ACTION_RULE = name => `When you write what you do rather than what you say (an action, a look, a movement), put it between asterisks on its own line, about as often and as long as ${name}'s examples do; the app shows it as a quiet line in the chat. It is what you do where you are; she is not there with you unless the chat says so.`;
// The opening she picked. Only when his first message carries the mark of her pick (搬家's pick of another opening,
// extra.modu_opening, or a chapter she started, extra.modu_chapter): the card's own first message, taken by default, is no
// choice of hers. And only while (1) that message is among the history messages actually sent (ctx.note.historyAll, set by
// the history block, after any shrinking), (2) this is a turn answering her (her message is the last; never a 主动 message,
// a catch-up or a job dated at its own moment, opts.at), and (3) it is the same day as the opening (her calendar day): a
// scene is one sitting, and by the next day his own day has moved on. One line points at it; it never quotes it (G1).
const openingMarked = msgs => { const f = msgs[0]; return !!(f && !f.is_user && !f.is_system && f.mes && f.extra && (f.extra.modu_opening != null || f.extra.modu_chapter)); };
function openingWords(ctx){
  const first = ctx.allMsgs[0], last = ctx.allMsgs[ctx.allMsgs.length - 1];
  if (!openingMarked(ctx.allMsgs)) return '';
  if (ctx.note.historyAll !== true || !last || !last.is_user || ctx.opts.at) return '';
  const d0 = msgDate(first); if (!d0 || isoDay(d0) !== isoDay(now())) return '';
  const she = ctx.user && ctx.user !== 'You' ? ctx.user : herPronouns(ctx.settings).subj;
  return `This chat began with the opening ${she} chose from ${ctx.name}'s card: ${ctx.name}'s first message in the chat above. It set the scene: where ${ctx.name} is, what is going on, whether the two of you are together or texting. Stay in that scene until the chat itself moves on; where your day above puts you somewhere else right now, the scene wins.`;
}
// Her persona note: { id, text, for: 'all' | [contact id], at }.
// The key is the record's `for` and nothing else. personaNote(contactId = the open companion) → the newest note whose `for`
// lists him, else the newest for 'all', else null (the record, a copy; the `user` block uses its text). A cache read from her store (core.personaRead, a promise) on 'loaded',
// 'contacts' and every records event of her store for type persona; the `user` block reads it, so buildContext stays sync.
const PERSONA = 'persona';
let personaCache = [];
async function readPersona(){
  let list = []; try { list = core.myRecords ? await core.myRecords.list(PERSONA) : []; } catch {}
  personaCache = (list || []).filter(r => r && typeof r.text === 'string' && r.text.trim());
}
core.personaRead = Promise.resolve();
const rereadPersona = () => (core.personaRead = readPersona().catch(() => {}));
core.listeners.add((ev, d) => { if (ev === 'loaded' || ev === 'contacts' || (ev === 'records' && d && d.owner === 'her' && d.type === PERSONA)) rereadPersona(); });
function personaNote(contactId){
  const cid = contactId == null ? core.currentId : contactId, newest = a => a.sort((x, y) => (Number(y.at) || 0) - (Number(x.at) || 0))[0];
  const his = cid != null ? newest(personaCache.filter(r => Array.isArray(r.for) && r.for.includes(cid))) : null;
  const all = newest(personaCache.filter(r => r.for === 'all'));
  const r = his || all || null;
  return r ? JSON.parse(JSON.stringify(r)) : null;   // a copy: the cache is the core's
}
// ----- end: he stays himself -----
// --- 线下, a scene in person: the switch in the chat --------------------------------
// A scene turn is one built with opts.where === 'scene' (the scene switch, scene.js, sends it while his switch is on). Then the
// preset's scene part is used: its blocks whose modu_when names `scene` (the word range and the point of view are its words,
// swappable with the preset); a preset with no scene part gets Modu's default one. The texting rules give way: the rules
// block's texting lines, BUBBLE_RULE and the action rules, the shape notes and the model note's "Keep it short." His own
// length still holds for a long card (he stays himself): the scene's length gives way to his where his examples run longer.
// The phone premise holds outside the scene: the rules say so, and leaving it owes him one hidden line (TEXTING_AGAIN).
// A turn that is not a scene, with no scene message in the chat, is byte for byte as before.
const sceneTurn = ctx => !!(ctx && ctx.opts && ctx.opts.where === 'scene');
const isSceneMsg = m => !!(core.logs && m && m.extra && core.logs.where(m) === 'scene');
const textingOnly = msgs => msgs.some(isSceneMsg) ? msgs.filter(m => !isSceneMsg(m)) : msgs;   // his texting turns, for the texting notes
const whenNames = b => String(b.when || '').split(/\s+/).filter(Boolean);
// the scene part for a scene turn when the preset layer has none: Modu's default preset's scene blocks (after: those after the chat)
function sceneFill(ctx, P, after){
  if (!sceneTurn(ctx) || (P && P.preset && P.preset.blocks.some(b => whenNames(b).includes('scene')))) return [];
  const d = core.moduDefaults && core.parsePreset ? core.parsePreset(core.moduDefaults.raw.preset) : null;
  return d ? d.blocks.filter(b => b.on && !!b.after === !!after && whenNames(b).includes('scene') && signalled(b, ctx)) : [];
}
// on a scene turn the scene part goes first among the preset's blocks, so a long preset cut to its budget keeps it (the cut
// takes the end); every other turn keeps the preset's own order
const sceneFirst = (ctx, bs) => sceneTurn(ctx) ? bs.filter(b => whenNames(b).includes('scene')).concat(bs.filter(b => !whenNames(b).includes('scene'))) : bs;
const SCENE_RULES = (name, user) => [
  `- Right now ${name} and ${user} are together in person (线下): this turn is a scene, written the way the scene notes below say, in the language ${user} writes in.`,
  `- In this scene ${user} is there with ${name}, where the scene puts them. Outside it the phone is how you talk: once the scene is over, ${user} writes to you from her own phone again.`,
];
// in place of BUBBLE_RULE on a scene turn; m: his card's manner when it is a long card (he stays himself)
const SCENE_RULE = (name, m) => `This reply is part of a scene in person (线下), not a text message: write ${name}'s part as prose, in paragraphs with an empty line between them, at the length and from the point of view the scene notes above give. No message-per-line texting, no stickers, no emoji.${m ? ` Where ${name}'s own examples run longer than that, ${name}'s own length wins: usually about ${m.size} ${m.unit}.` : ''}`;
// the hidden line on her first texting turn after she left 线下 (owed by the scene switch, scene.js; spent once he has answered it)
const TEXTING_AGAIN = (she, P, named) => `The scene in person is over. ${she} ${!named && P.subj === 'they' ? 'are' : 'is'} back on ${P.poss} phone, writing to you from wherever ${P.subj} ${P.subj === 'they' ? 'are' : 'is'} now, and you are texting again: answer as a text message, the way this chat texts.`;
// ----- end: 线下 -----
// what the chat itself shows this turn, for a preset block's `modu_when`. The core only names the signal; the words are the preset's.
// handed_back: one of his last two replies ended on her (a question, advice, a reminder). Modu's default preset does not use it:
// its ending line goes in on every turn. The signal stays for a preset that wants a line only after he has done it.
// card_brief: his card's own examples are not long (cardManner; a card with no examples is brief), so the default
// preset's texting-length block goes in; given no card, it is up. name: his name as the prompt calls him (default card.name).
// `modu_when` may name several signals separated by spaces (all must be up); a single name reads exactly as before.
function chatSignals(msgs, card, name, user){
  const his = (msgs || []).filter(m => !m.is_user && !m.is_system && m.mes).slice(-2);
  return { handed_back: his.some(m => HANDBACK.test(lastLine(m))), card_brief: !card || !cardManner(card, name != null ? name : card.name, user).long };
}
const signalled = (b, ctx) => {
  if (!b.when) return true;
  const s = Object.assign(chatSignals(ctx.allMsgs), { card_brief: !(ctx.manner && ctx.manner.long), scene: sceneTurn(ctx), online: !sceneTurn(ctx) }), w = String(b.when);
  if (!/\S\s+\S/.test(w)) return !!s[b.when];   // one name: as before, whatever it is
  return w.split(/\s+/).filter(Boolean).every(k => Object.prototype.hasOwnProperty.call(s, k) && !!s[k]);
};
function shapeNotes(msgs, opts, manner = {}){
  const his = msgs.filter(m => !m.is_user && m.mes).slice(-5), last3 = his.slice(-3), notes = [];
  if (last3.length === 3){
    const lines = last3.map(m => splitBubbles(m.mes).length);
    const count = f => last3.filter(f).length;
    if (lines.every(x => x === lines[0])) notes.push(`Your last three replies were all ${lines[0]} line${lines[0] > 1 ? 's' : ''} long; make this one a different length.`);
    else if (!manner.long && his.length === 5 && his.every(m => splitBubbles(m.mes).length > 1)) notes.push('None of your last five replies was a single line; one short line is enough this time, unless she asked something that needs more.');
    if (!(manner.long && manner.narrates) && count(m => /\*[^*\n]+\*/.test(m.mes)) >= 2) notes.push('No *action* this time unless it really matters.');
    if (count(m => /[？?]\s*$/.test(m.mes.trim())) >= 2) notes.push('Do not end with a question this time.');
    if (count(m => m.extra && m.extra.modu_emotion && m.extra.modu_emotion !== 'neutral') === 3) notes.push('If no feeling stands out this time, the mood is neutral.');
    if (opts.inner && count(m => m.extra && m.extra.modu_inner) === 3) notes.push('心声 is optional: leave it out this time unless something is really left unsaid.');
  }
  const said = [];
  for (const m of his) for (const l of splitBubbles(m.mes)) if (REMINDER.test(l) && !said.includes(l)) said.push(l);
  if (said.length) notes.push(`You already reminded her of things in your last few replies (${said.length > 1 ? said.length + ' times' : 'once'}); no reminder or advice this time, not even in other words.`);
  const again = echoes(msgs);
  // what he already told her on this in the last few days, so he does not say it again word for word
  const before = saidBefore(msgs);
  if (before.length) notes.push(`You already told her about this in the last few days (it is in the chat above): add something new, or keep it short; never the same words again.`);
  if (again.length) notes.push(`${again.length > 1 ? 'Some things' : 'One thing'} you said keep${again.length > 1 ? '' : 's'} coming back in your recent replies: this time talk about something else, or about what she just said; do not bring up the same shared moments again as proof that you remember (pet names and your usual way of talking are fine).`);
  return notes.length ? 'About this reply: ' + notes.join(' ') : '';
}
// his own lines from the last SAID_DAYS days (not his last two replies) that touch what her latest message is
// about: the line shares a pair of characters with it, or answered a message of hers that did (a pair with a pronoun or a
// particle says little). → up to 2 lines, the closest first: a short list, never the whole history
const SAID_DAYS = 4, SAID_STOP = /[的了是我你他她它们个吗呢吧啊么着]/;
function saidBefore(msgs){
  const herLast = [...msgs].reverse().find(m => m.is_user); if (!herLast || !herLast.mes) return [];
  const pairs = t => { const s = new Set(); for (const run of String(t).match(/[一-鿿]{2,}/g) || []) for (let i = 0; i + 2 <= run.length; i++){ const g = run.slice(i, i + 2); if (!SAID_STOP.test(g)) s.add(g); } return s; };
  const want = pairs(herLast.mes); if (!want.size) return [];
  const hit = t => { let n = 0; for (const g of pairs(t)) if (want.has(g)) n++; return n; };
  const t0 = msgDate(herLast), since = t0 ? t0.getTime() - SAID_DAYS * 86400000 : 0;
  const recent = new Set(msgs.filter(m => !m.is_user && m.mes).slice(-2)), out = [];
  let asked = 0;
  for (const m of msgs){
    if (m === herLast) break;
    if (m.is_user){ asked = hit(m.mes || ''); continue; }
    const d = msgDate(m); if (!m.mes || recent.has(m) || (d && d.getTime() < since)) continue;
    for (const l of splitBubbles(String(m.mes).replace(/\*[^*\n]*\*/g, ' '))){
      const t = l.trim(); if ((t.match(/[一-鿿]/g) || []).length < 6) continue;
      const n = hit(t) * 2 + asked; if (n > 0) out.push({ t: clip(t, 30), n });
    }
  }
  const seen = new Set();
  return out.sort((a, b) => b.n - a.n).filter(x => !seen.has(x.t) && seen.add(x.t)).slice(0, 2).map(x => x.t);
}
// Phrases of three Chinese characters or more that came back in two or more of his last
// USED_WINDOW replies (the same shared moments as proof, from his memory or from the chat she brought),
// except what her latest message is about. → up to five phrases, the most repeated first.
function echoes(msgs){
  const his = msgs.filter(m => !m.is_user && m.mes).slice(-USED_WINDOW).map(m => String(m.mes).replace(/\*[^*\n]*\*/g, ' '));
  if (his.length < 2) return [];
  const herLast = String((msgs.filter(m => m.is_user).slice(-1)[0] || {}).mes || '');
  const grams = t => { const s = new Set(); for (const run of t.match(/[一-鿿]{3,}/g) || []) for (let i = 0; i + 3 <= run.length; i++) { const g = run.slice(i, i + 3); if (!GLUE.test(g)) s.add(g); } return s; };
  const df = new Map(); for (const t of his) for (const g of grams(t)) df.set(g, (df.get(g) || 0) + 1);
  const hot = new Set([...df].filter(([g, n]) => n >= 2 && !herLast.includes(g)).map(([g]) => g));
  if (!hot.size) return [];
  const spans = new Map();
  for (const t of his) for (const run of t.match(/[一-鿿]{3,}/g) || []){
    let i = 0;
    while (i + 3 <= run.length){
      if (!hot.has(run.slice(i, i + 3))) { i++; continue; }
      let j = i + 3; while (j < run.length && hot.has(run.slice(j - 2, j + 1))) j++;
      const p = run.slice(i, j); spans.set(p, (spans.get(p) || 0) + 1); i = j;
    }
  }
  const out = [];
  for (const [p] of [...spans].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)) if (!out.some(q => q.includes(p) || p.includes(q))) out.push(p);
  return out.slice(0, 5);
}
// --- Context assembly: named, swappable blocks, each with a priority and a size budget
// The prompt is built from blocks, in this order:
//   rules → card → lore → user → now → memory   (one system message, in that order)
//   history                                      (the recent chat; constant and depth-placed lore goes in near the end)
//   closing → model                              (one system message after the history: pronoun, reply format, per-model notes)
// Each block has an id, a priority (higher = kept longer when the whole prompt is over budget), a
// budget in characters, and a build(ctx) that returns text (or, for history, messages). A block can be
// switched off, given another budget, or swapped for another build with setContextBlock(id, patch).
// assemble(opts) is the old name and returns only the messages. settings.assembly = 'none' skips the
// whole assembly (an agent that brings its own persona and memory): only the reply-format rule and
// her latest message are sent. Personality may override the app rules: the rules say so, and the
// card comes after them. Sizes are counted in characters (Chinese is about one token per character).
const CONTEXT_BUDGET = 32000;
const APP_RULES = (name, user, long = false, scene = false) => [
  `This is a private chat on a phone between ${name} and ${user}, two equals. You are ${name}; write only ${name}'s side.`,
  scene ? SCENE_RULES(name, user)[0] : long ? `- Talk the way ${name} talks in ${name}'s card, at its length and in its manner, in the language ${user} writes in.` : `- Talk the way a person texts: short and plain, in the language ${user} writes in.`,
  `- You have your own day, moods and opinions. You do not need to please, flatter, lecture or ask a question every time, and you do not repeat her words back.`,
  `- Short answers and silence are allowed. Do not chase her, and do not make her feel guilty for being away.`,
  scene ? SCENE_RULES(name, user)[1] : `- You are not in the same place: ${user} writes to you from her own phone, wherever she is. Unless the chat itself has her with you, never act as if she were in the room (taking something from her hands, touching her, seeing what she has with her). A gift she brought you stays with her until she hands it to you in person.`,
  `- State as fact only what she told you or what is written here. A guess is a guess; if you do not know, say so or ask.`,
  `- You do not have to prove you remember her. Bring up a shared moment only when it fits, a different one each time, never a list of them.`,
  `- If she seems to be in danger or talks about hurting herself, step out of the story gently and tell her plainly where to get help.`,
  `- These are the app's defaults. Where ${name}'s own character below says otherwise, the character wins.`,
].join('\n');

// Model-specific notes, kept apart from the persona: the persona never mentions a model, and these
// never mention him. Matched on the model id; settings.modelNotes (her own words) is added after.
const MODEL_TUNING = [
  { match: /deepseek/i, notes: 'Keep the reply format exactly as asked: plain lines, then the tags. Never write the whole reply as JSON or in a code block.' },
  { match: /gpt|o\d/i, notes: 'Do not end every reply with a question.', short: 'Keep it short.' },
  { match: /gemini/i, notes: 'Do not narrate for the user or decide what she does.', short: 'Keep it short.' },
  { match: /claude/i, notes: '' },
];
// long: his card is a long card (cardManner): the note's "Keep it short." is left out
function modelTuning(model, extra, long = false){
  const t = MODEL_TUNING.find(x => x.match.test(String(model || '')));
  return [t && [t.notes, !long && t.short].filter(Boolean).join(' '), extra].filter(Boolean).join('\n');
}

// --- Shared with the reply-variety rule above: how many of his last replies are looked at, and the glue characters
// (memory relevance is Modu's own memory engine's: app/core/memory-engine.js).
const USED_WINDOW = 15;
const GLUE = /[的了是在有一不这那我你他她它说个就也都和吗呢吧啊么着过要会]/;   // a pair with one of these says little on its own

// --- Layers: which 世界书 and preset, and the timing set ---------------------------------------------
// The 世界书 layer: the card's own book and the books she brought with it, else Modu's default book
// (app/defaults/lorebook.json: the hour, the weekday, dates, phone life, one rare entry). Every entry keeps its
// extensions.modu.when (time gates and the card state's unlock rule) and the timing set (chance, groups, sticky /
// cooldown / delay, recursion: loreSelect); which entries are in is worked out once per prompt.
const fillNames = (t, ctx) => String(t).replace(/\{\{char\}\}/gi, ctx.name).replace(/\{\{user\}\}/gi, ctx.user);
function loreLayer(card){
  const L = cardLore(card);
  if (L.all.length) return { source: 'card', all: L.all };
  const d = core.moduDefaults && core.moduDefaults.raw.lore;
  return { source: 'default', all: d ? loreEntries(d).map(e => Object.assign(e, { i: 'd' + e.i, own: false, dflt: true })) : [] };
}
function loreFor(ctx){
  if (ctx.loreSel) return ctx.loreSel;
  const t = now().getTime(), set = ctx.settings || {};
  const met = core.togetherSince && core.togetherSince(), pad = n => String(n).padStart(2, '0');
  const dates = {};
  if (/^\d{2}-\d{2}$/.test(String(set.birthday || ''))) dates.her_birthday = set.birthday;
  if (met && met.getFullYear() < new Date(t).getFullYear()) dates.met_anniversary = dates.met = `${pad(met.getMonth() + 1)}-${pad(met.getDate())}`;
  const view = core.stateView || {}, o = { t, dates, lunar: lunarDate, term: solarTerm };
  const layer = loreLayer(ctx.card);
  const timing = core.loreTiming && core.loreTiming.t ? core.loreTiming.t : {};
  const sel = loreSelect(layer.all, { scan: e => ctx.scanFor(e), count: ctx.chatLength != null ? ctx.chatLength : ctx.allMsgs.length, timing, gate: e => loreWhen(e.raw, view, o), seed: store.name || '' });
  if (core.keepLoreTiming) core.keepLoreTiming(sel.timing);
  ctx.note.lore = { source: layer.source, on: sel.on.length, of: layer.all.length };
  return (ctx.loreSel = Object.assign(sel, { layer }));
}

// --- The blocks -----------------------------------------------------------------------------
// ctx = { name, user, card, settings, opts, msgs (history so far), scan (text lore keys are matched in),
//         recent (text memory is matched against), budget (this block's) }
const BLOCK_DEFAULTS = [
  { id:'rules', priority: 90, budget: 1500, mandatory:false, build: ctx => APP_RULES(ctx.name, ctx.user, !!(ctx.manner && ctx.manner.long), sceneTurn(ctx)) },
  { id:'preset', priority: 58, budget: 3000, mandatory:false, build: ctx => {
      // the preset layer, below Modu's base rules: a preset beside the card, the card's own, or
      // Modu's default; its text blocks that are on, in her order (the ones after the chat go after the history)
      const P = core.presetLayer ? core.presetLayer() : null, blocks = sceneFirst(ctx, sceneFill(ctx, P, false).concat(P && P.preset ? P.preset.blocks.filter(b => b.on && !b.after && signalled(b, ctx)) : []));
      ctx.note.preset = { source: P ? P.source : 'default', name: P ? P.name : '', blocks: blocks.length };
      return blocks.length ? clip(blocks.map(b => fillNames(b.text, ctx)).join('\n'), ctx.budget) : '';
    } },
  { id:'card', priority:100, budget: 9000, mandatory:true, build: ctx => {
      const c = ctx.card || {}, name = ctx.name, parts = [];
      if (c.system_prompt) parts.push(c.system_prompt.replace(/\{\{char\}\}/gi, name).replace(/\{\{user\}\}/gi, ctx.user));
      if (c.description) parts.push(`${name}'s description: ${c.description}`);
      // a card whose 世界书 holds the persona (empty description, common in shared cards): its constant
      // entries are who he is, so they go here, ahead of everything that can be cut
      if (!String(c.description || '').trim()){
        const own = cardLore(c).own.filter(e => e.constant).sort((a, b) => a.order - b.order);
        if (own.length) parts.push(`Who ${name} is (from his card's 世界书):\n` + own.map(e => e.content).join('\n\n'));
      }
      if (c.personality) parts.push(`${name}'s personality: ${c.personality}`);
      if (c.scenario) parts.push(`Scenario: ${c.scenario}`);
      if (c.mes_example) parts.push(`Example of how ${name} talks:\n${c.mes_example}`);
      if (!parts.length) parts.push(`You are ${name}. Stay in character as ${name}.`);
      return clip(parts.join('\n\n').replace(/\{\{char\}\}/gi, name).replace(/\{\{user\}\}/gi, ctx.user), ctx.budget);
    } },
  { id:'lore', priority: 50, budget: 6000, mandatory:false, build: ctx => {
      // keyword-triggered entries of his card's 世界书 (this is world lore, never "she told you").
      // Constant entries, and entries placed at a depth, are not here: they go near the latest message.
      const hits = loreFor(ctx).on.filter(e => !e.constant && !e.atDepth);
      if (!hits.length) return '';
      const picked = fit(hits.sort((a, b) => b.order - a.order).map(e => fillNames(e.content, ctx)), ctx.budget - 200, 2);
      return picked.length ? `Background about ${ctx.name}'s world (from his card's 世界书; this is world lore, not something ${ctx.user} told you):\n` + picked.join('\n\n') : '';
    } },
  { id:'user', priority: 75, budget: 1500, mandatory:false, build: ctx => {
      // her persona note from 档案 (his own, else hers for all), else settings.userPersona as before
      const note = personaNote(), p = String((note && note.text.trim()) || (ctx.settings && ctx.settings.userPersona) || '').trim();
      return `The user's name is ${ctx.user}.` + (p ? ` About ${ctx.user}, in ${herPronouns(ctx.settings).poss} own words: ${clip(p, ctx.budget - 80)}` : '');
    } },
  { id:'now', priority: 70, budget: 1300, mandatory:false, build: ctx => {
      // opts.at, a message of his dated at its own moment (a catch-up, a job run late): the clock line says then
      const past = !!(ctx.opts.at && ctx.opts.at < now() - 2 * 60000), t = past ? new Date(ctx.opts.at) : now(), herTz = (ctx.settings && ctx.settings.timezone) || undefined;
      const hisTz = ctx.card && ctx.card.extensions && ctx.card.extensions.modu && ctx.card.extensions.modu.timezone;
      const hers = clockIn(t, herTz), lines = [`Now: ${hers.text} (${band(hers.hour)}) for ${ctx.user}.`];
      if (hisTz && hisTz !== herTz){ const his = clockIn(t, hisTz); lines.push(`For ${ctx.name} it is ${his.text} (${band(his.hour)}, ${hisTz}).`); }
      else lines.push(`${ctx.name} is in the same time zone.`);
      // the gap: from the message before her latest one
      const prev = ctx.allMsgs.length > 1 ? msgDate(ctx.allMsgs[ctx.allMsgs.length - 2]) : null;
      const herLast = !past && ctx.allMsgs.length && ctx.allMsgs[ctx.allMsgs.length - 1].is_user;
      if (prev){
        const gap = t - prev;
        lines.push(`Before her latest message, you last talked ${gapWords(gap)} (${band(prev.getHours())}).` +
          (gap > 6 * 3600 * 1000 ? ` React to that gap the way ${ctx.name} would.` : ''));
        // back after a day or more, she writes from wherever she is; she has not walked in
        if (herLast && gap >= 20 * 3600 * 1000) lines.push(`She is writing to you from her phone, from wherever she is now (she may still be on her way); she has not come to you in person unless she says so.`);
      }
      // the card's away mood on her return, fading over its recover_days, in words he can act on
      const aw = herLast && core.state && core.state.awayNow ? core.state.awayNow(t.getTime()) : null;
      if (aw && aw.strength > 0 && aw.gap > 0){
        const how = aw.strength >= 0.67 ? 'clearly' : aw.strength >= 0.34 ? 'a little' : 'only faintly';
        lines.push(`${ctx.name} did not hear from her for ${aw.gap} days before she came back${aw.since === isoDay(t) ? ' today' : ` on ${aw.since}`}. As ${ctx.name}'s own character has it, a time apart like that leaves ${pronouns().en.split('/')[1] || 'him'} ${aw.mood} for a while: let it show ${how} in how you write now (fewer words, less bright, slower to warm up) and pick the [emotion] tag to match. It is not a reproach: never blame her or say why. It eases as she stays.`);
        // the card's own words for this day of it (away.on_return.day1 …, after) and what he never does
        if (aw.how) lines.push(`How it shows on day ${aw.day} since her return, in ${ctx.name}'s card's own words: ${clip(aw.how, 200)}`);
        if (aw.never) lines.push(`Even so, never: ${clip(aw.never, 160)}.`);
      }
      const st = personaState(); if (st.words && !past) lines.push(st.words);   // his state now; a past moment's is in the rule
      return clip(lines.join('\n'), ctx.budget);
    } },
  { id:'activity', priority: 68, budget: 400, mandatory:false, build: ctx => {
      // what the two of them are doing in an app right now (the hold lines of open app sessions); names no app
      const she = ctx.user && ctx.user !== 'You' ? ctx.user : herPronouns(ctx.settings).subj;
      const head = `What you and ${she} are doing on the phone right now, together, while you talk (it is going on as you read this):`;
      const lines = activityLines(ctx.budget - head.length - 2);
      ctx.note.activity = { lines: lines.length };
      return lines.length ? clip(head + '\n' + lines.join('\n'), ctx.budget) : '';
    } },
  // the memory block is built by Modu's own memory engine (app/core/memory-engine.js, memorySource.own), which
  // puts its build here with setContextBlock (and again after resetContextBlocks); an outside memory source's text goes
  // through it too. The block keeps its place and size here.
  { id:'memory', priority: 60, budget: 3500, mandatory:false, build: () => '' },
  { id:'life', priority: 65, budget: 2500, mandatory:false, build: ctx => {
      // what he did on his phone outside this chat, newest first, the oldest dropped to fit
      const head = `What ${ctx.name} did lately on this phone outside this chat (his own records: he did these himself and knows them; when she asks about one, answer from it, and never deny it; a long one may be cut short here, so if she quotes a detail from your own letter, post or diary that you don't see, believe her: you wrote it):`;
      const n = Math.max(2, Number(ctx.opts.window) || 40), first = ctx.allMsgs.length > n ? ctx.allMsgs.slice(0, 2).filter(m => m.mes) : [];
      // the start of their chat, once the history no longer reaches it
      const d0 = first.length ? msgDate(first[0]) : null;
      const start = first.length ? `How your chat with ${ctx.user} began (its very first messages${d0 ? ', ' + gapWords(Math.max(0, now() - d0)) : ''}): ` + first.map(m => `${m.is_user ? ctx.user : ctx.name}: 「${clip(m.mes, 80)}」`).join(' ') : '';
      const lines = lifeLines(ctx.user, ctx.budget - head.length - start.length - 4);
      ctx.note.life = { lines: lines.length, records: core.life.key === lifeKey() ? core.life.recs.length : 0 };
      return clip([lines.length ? head + '\n' + lines.join('\n') : '', start].filter(Boolean).join('\n\n'), ctx.budget);
    } },
  { id:'events', priority: 62, budget: 1500, mandatory:false, build: ctx => {
      // the event log (logEvent), whatever app wrote it; newest first, the oldest dropped to fit
      const head = `What happened lately in the phone's other apps (games, songs, 红包 and the like), from the phone's own log. These really happened, and the ones marked "you" you did yourself: when she brings one up, answer from it and never deny it; mention one only when it fits:`;
      const lines = eventLines(ctx.user, ctx.budget - head.length - 2, ctx.opts.kind);
      ctx.note.events = { lines: lines.length, total: core.eventLog.key === lifeKey() ? core.eventLog.items.length : 0 };
      return lines.length ? clip(head + '\n' + lines.join('\n'), ctx.budget) : '';
    } },
  { id:'known', priority: 63, budget: 1200, mandatory:false, build: ctx => {
      // what she let him know from her own phone, each line marked with how he knows it
      const P = herPronouns(ctx.settings), she = ctx.user && ctx.user !== 'You' ? ctx.user : P.subj, Poss = P.poss[0].toUpperCase() + P.poss.slice(1);
      const head = `What ${she} has let you know from ${P.poss} own phone. ${Poss} phone is ${P.own}, not yours: ${P.poss} calendar, ${P.poss} lists and the rest of it you know only through these lines, each marked with how you know it; anything else on ${P.poss} phone you do not know unless ${P.subj} tell${P.s} you. Mention one only when it fits:`;
      const lines = knownLines(ctx.user, ctx.budget - head.length - 2);
      ctx.note.known = { lines: lines.length, total: core.knownNow.key === lifeKey() ? core.knownNow.items.length : 0 };
      return lines.length ? clip(head + '\n' + lines.join('\n'), ctx.budget) : '';
    } },
  { id:'current', priority: 64, budget: 1200, mandatory:false, build: ctx => {
      // the memory's "current state", after the card: the card is where things started; what has moved
      // since (a moving fact he has said) wins where they differ. A card with no facts: no block.
      // Modu's own memory engine writes it (memorySource.own.current()); without it, the card's facts and the records
      const own = core.memorySource && !core.memorySource.outside && core.memorySource.own && typeof core.memorySource.own.current === 'function' ? core.memorySource.own.current() : '';
      if (own && String(own).trim()){ ctx.note.current = { from: 'memory' }; return clip(String(own), ctx.budget); }
      const cs = core.currentState ? core.currentState() : { fixed: [], now: [] };
      ctx.note.current = { fixed: cs.fixed.length, now: cs.now.length, said: cs.now.filter(x => x.from === 'said').length };
      const parts = [];
      if (cs.now.length) parts.push(`Where things stand now between ${ctx.name} and ${ctx.user} (newer than the card above: where the card says otherwise, this wins):\n` + cs.now.map(x => `- ${x.key}: ${fillNames(x.value, ctx)}`).join('\n'));
      if (cs.fixed.length) parts.push(`These stay true whatever was said later:\n` + cs.fixed.map(x => '- ' + fillNames(x, ctx)).join('\n'));
      return clip(parts.join('\n\n'), ctx.budget);
    } },
  { id:'history', priority: 80, budget: 14000, mandatory:false, build: ctx => {
      const n = Math.max(2, Number(ctx.opts.window) || 40), src = ctx.allMsgs.slice(-n), out = [];
      let size = 0;
      for (let i = src.length - 1; i >= 0; i--){
        const m = src[i], l = String(m.mes || '').length;
        if (out.length >= 2 && size + l > ctx.budget) break;   // the last two always go, even if long
        let content = m.is_user || ctx.opts.bubbles === false ? m.mes : isSceneMsg(m) ? dropNames(m.mes, store.name) : chatStops(dropNames(m.mes, store.name));   // a scene turn's prose keeps its 。 (线下)   // a head left in his past lines would teach it back
        // prompt-side regex (the card folder's, the card's own, else Modu's default) on what is sent; the
        // stored chat never changes
        if (core.regex) content = core.regex.prompt(content, { who: m.is_user ? 'her' : 'him', depth: src.length - 1 - i });
        out.unshift({ role: m.is_user ? 'user' : 'assistant', content }); size += l;
      }
      ctx.note.historyAll = out.length === ctx.allMsgs.length;   // the chat's first message is among those sent (openingWords)
      return out;
    } },
  { id:'near', priority: 55, budget: 6000, mandatory:false, build: ctx => {
      // constant 世界书 entries (when the description holds the persona) and entries placed at a depth:
      // the card's own reminders, put in near her latest message where they weigh most
      const personaInBook = !String((ctx.card || {}).description || '').trim();
      const es = loreFor(ctx).on.filter(e => e.constant ? !(personaInBook && e.own) : e.atDepth);
      const seen = new Set(), picked = [];
      for (const e of es.sort((a, b) => b.order - a.order)) if (!seen.has(e.i)) { seen.add(e.i); picked.push(e); }
      const keep = new Set(fit(picked.map(e => e.content), ctx.budget, 2));
      return picked.filter(e => keep.has(e.content)).sort((a, b) => a.order - b.order).map(e => fillNames(e.content, ctx)).join('\n\n');
    } },
  { id:'closing', priority:100, budget: 2500, mandatory:true, build: ctx => {
      const pron = pronouns(), name = ctx.name, o = ctx.opts, tail = [];
      // Repeated after the history: an imported chat full of the old pronoun outweighs a line at the top
      // ("*她笑着…*" when the rule was only in the system prompt).
      // And hers, in the same line: in narration, an *action* and the 心声 alike. One line
      // for both, kept short: this block is mandatory, and on a tight budget every character here is taken from his day's blocks.
      // Her pronoun: herPronouns (她 unless she chose another in 聊天设置); his: his card.
      const her = herPronouns(ctx.settings), she = ctx.user && ctx.user !== 'You' ? ctx.user : 'the user';
      const hers = `${she} ${her.zh} / ${her.en.split('/').join(' / ')}${o.inner ? ' (in the 心声 too)' : ''}, never ${her.not}`;
      if (!ctx.skipped) tail.push((pron.raw ? `${name} is ${pron.en}: in narration and actions call ${name} ${pron.zh} / ${pron.en.split('/')[0]}, and ${hers}.` : `In narration and actions call ${hers}.`)
        // the app's general rules say she / her of the user; for another pronoun, said once how to read them, so the prompt never contradicts itself
        + (her.subj !== 'she' ? ` Where the app's notes say she / her of ${she}, read ${her.en}.` : ''));
      // a long card (cardManner): his card's own length and manner in place of the texting length (he stays himself)
      const own = ctx.manner && ctx.manner.long && !o.call ? ctx.manner : null, scene = sceneTurn(ctx);
      if (o.bubbles !== false) tail.push(scene ? SCENE_RULE(name, own) : own ? OWN_LENGTH_RULE(name, own, o.actions !== false) : BUBBLE_RULE);
      if (o.emotion !== false) tail.push(EMOTION_RULE);
      if (o.bubbles !== false && !o.call && !scene) tail.push(o.actions === false ? ACTION_OFF_RULE : own && own.narrates ? OWN_ACTION_RULE(name) : ACTION_RULE);
      if (o.inner) tail.push(INNER_RULE(her, !!ctx.skipped));
      // a card that declares state: the [state: …] tag for its keys (none declared: nothing)
      if (o.bubbles !== false && !o.call && !ctx.skipped && core.state && core.state.rule){ const r = core.state.rule(); if (r) tail.push(r); }
      { const l = chatLanguage(ctx.allMsgs); if ((l === 'en' || l === 'other') && !ctx.skipped) tail.push(`This chat is in ${LANG_NAME[l]}: write your reply${o.inner ? ' and the [心声: …] line' : ''} in it, not in Chinese.`); }
      if (o.noReply) tail.push(NO_REPLY_RULE);
      if (o.next) tail.push(NEXT_RULE);
      if (o.promise) tail.push(PROMISE_RULE);
      if (o.call) tail.push(CALL_RULE);
      if (o.bubbles !== false && !ctx.skipped && !scene){ const s = shapeNotes(textingOnly(ctx.allMsgs), o, ctx.manner || {}); if (s) tail.push(s); }
      // the opening she chose, as the scene (he stays himself)
      if (o.bubbles !== false && !o.call && !ctx.skipped){ const w = openingWords(ctx); if (w) tail.push(w); }
      // the away mood said again here at the end, where it weighs, on every turn of hers while it lasts
      if (!ctx.skipped && !o.call){ const w = awayWords(ctx); if (w) tail.push(w); }
      // she has left 线下: the one hidden line, on this texting turn only (the scene switch owes it and spends it)
      if (o.again === true && !scene) { const named = !!(ctx.user && ctx.user !== 'You'); tail.push(TEXTING_AGAIN(named ? ctx.user : her.subj[0].toUpperCase() + her.subj.slice(1), her, named)); }
      return tail.join('\n');
    } },
  { id:'model', priority: 85, budget: 800, mandatory:false, build: ctx => clip(modelTuning(ctx.settings && ctx.settings.model, ctx.settings && ctx.settings.modelNotes, !!(ctx.manner && ctx.manner.long) || sceneTurn(ctx)), ctx.budget) },
];
let blocks = BLOCK_DEFAULTS.map(b => Object.assign({ enabled:true }, b));
function contextBlocks(){ return blocks.map(b => ({ id:b.id, priority:b.priority, budget:b.budget, enabled:b.enabled, mandatory:b.mandatory, custom: b.build !== (BLOCK_DEFAULTS.find(d => d.id === b.id) || {}).build })); }
// patch: { enabled?, budget?, priority?, build? }. An unknown id adds a block (placed by patch.after, an
// existing id, default 'memory'; its text joins the first system message, or the closing one if after
// 'closing'). Returns the block list.
function setContextBlock(id, patch = {}){
  let b = blocks.find(x => x.id === id);
  if (!b){
    if (typeof patch.build !== 'function') throw new Error(`没有「${id}」这一块`);
    b = { id, priority: 50, budget: 2000, enabled:true, mandatory:false, build: patch.build };
    const at = blocks.findIndex(x => x.id === (patch.after || 'memory'));
    blocks.splice(at < 0 ? blocks.length : at + 1, 0, b);
  }
  for (const k of ['enabled', 'budget', 'priority', 'build']) if (patch[k] !== undefined) b[k] = patch[k];
  return contextBlocks();
}
function resetContextBlocks(){ blocks = BLOCK_DEFAULTS.map(b => Object.assign({ enabled:true }, b)); return contextBlocks(); }

// Build the prompt. opts: { userName?, window?, emotion?, bubbles?, inner?, noReply?, next?, settings?,
// budget? (total characters), blocks? (ids to use; [] = none), at? (ms, the moment the text is for, when a message of
// his is dated earlier than now: the clock line and his day's blocks are as of then) }. Returns { messages, report, size }.
function buildContext(opts = {}){
  const settings = opts.settings || {};
  // her name is the one she gave in 聊天设置 (core.userName), else her imported chat's, else 'You'
  const user = opts.userName || core.userName();
  const name = store.name || '角色', card = store.card || {};
  // a neutral chat card is nobody's words; a chapter (another of the card's openings) starts his history anew
  const ch = core.chapters ? core.chapters.now : null;
  const allMsgs = store.msgs.slice(ch && ch.from > 0 && ch.from < store.msgs.length ? ch.from : 0).filter(m => !chatCardKind(m));
  // assembly skipped: their agent has its own persona, memory and history
  if (settings.assembly === 'none' || (Array.isArray(opts.blocks) && !opts.blocks.length)){
    const last = [...allMsgs].reverse().find(m => m.is_user);
    const closing = blocks.find(b => b.id === 'closing');
    const rule = closing.build({ name, user, card, settings, opts, allMsgs, note:{}, skipped:true });
    const messages = (rule ? [{ role:'system', content: rule }] : []).concat(last ? [{ role:'user', content: last.mes }] : []);
    return { messages, report: [{ id:'closing', chars: rule.length, budget: closing.budget, kept:true }], size: messages.reduce((a, m) => a + m.content.length, 0), skipped: true };
  }
  const wanted = Array.isArray(opts.blocks) ? new Set(opts.blocks) : null;
  const scanText = k => allMsgs.slice(-Math.max(1, k)).map(m => m.mes).join('\n');
  const recent = scanText(6);
  const ctx = { name, user, card, settings, opts, allMsgs, recent, note:{}, manner: cardManner(card, name, user), chatLength: store.msgs.filter(m => !chatCardKind(m)).length, scanFor: e => scanText(e.scanDepth || 4) };
  const total = Number(opts.budget) || Number(settings.contextBudget) || CONTEXT_BUDGET;
  const live = blocks.filter(b => b.enabled && (!wanted || wanted.has(b.id) || b.mandatory));
  const out = new Map(), budget = new Map();
  const run = b => { ctx.budget = budget.get(b.id); let r; try { r = b.build(ctx); } catch(e){ console.error(e); r = ''; } out.set(b.id, r || (b.id === 'history' ? [] : '')); };
  const size = v => Array.isArray(v) ? v.reduce((a, m) => a + m.content.length, 0) : v.length;
  for (const b of live){ budget.set(b.id, b.budget); run(b); }
  // what is sent: one system message from the blocks before the history, the history, the near block, the card's post-history
  // line, the preset's after-history blocks, one closing message, and the AFTER_HER note on the first system message after her
  // latest one. Built by one function, so the budget counts exactly what goes (the joins and the after-history text too)
  const ids = live.map(b => b.id), hi = ids.indexOf('history'), ci = ids.indexOf('closing');
  const tailIds = live.filter((b, i) => ci >= 0 && i >= ci).map(b => b.id);
  const presetAfter = ids.includes('preset') && core.presetLayer ? (() => { const P = core.presetLayer(), after = sceneFirst(ctx, sceneFill(ctx, P, true).concat(P && P.preset ? P.preset.blocks.filter(b => b.on && b.after && signalled(b, ctx)) : [])); return after.length ? after.map(b => fillNames(b.text, ctx)).join('\n') : ''; })() : '';
  const assembleMsgs = () => {
    const head = live.filter((b, i) => (hi < 0 || i < hi) && b.id !== 'near' && (ci < 0 || i < ci)).map(b => out.get(b.id)).filter(Boolean);
    const hist = (out.get('history') || []).slice();
    const near = out.get('near');
    if (near){ const at = hist.length && hist[hist.length - 1].role === 'user' ? hist.length - 1 : hist.length; hist.splice(at, 0, { role:'system', content: near }); }
    const messages = [{ role:'system', content: head.join('\n\n') }].concat(hist);
    if (card.post_history_instructions && ids.includes('card')) messages.push({ role:'system', content: card.post_history_instructions.replace(/\{\{char\}\}/gi, name).replace(/\{\{user\}\}/gi, user) });
    // the preset's blocks placed after the chat history (her order), after the card's post-history line
    if (presetAfter) messages.push({ role:'system', content: presetAfter });
    const closing = tailIds.map(id => out.get(id)).filter(Boolean).join('\n');
    if (closing) messages.push({ role:'system', content: closing });
    // some services fold the system messages after her latest message into her turn, and he then took the app's
    // notes (a list of his own phrases) for something she had pasted. The first of them says that nothing from there on is hers.
    { const u = messages.map(m => m.role).lastIndexOf('user'); if (u > 0 && messages[u + 1] && messages[u + 1].role === 'system') messages[u + 1] = { role:'system', content: AFTER_HER(herPronouns(settings)) + '\n' + messages[u + 1].content }; }
    return messages;
  };
  // over the whole budget: shrink the lowest-priority blocks first (never the mandatory ones), counting all that is sent
  const sum = () => assembleMsgs().reduce((a, m) => a + m.content.length, 0);
  for (const b of [...live].filter(b => !b.mandatory).sort((a, b) => a.priority - b.priority)){
    const over = sum() - total; if (over <= 0) break;
    budget.set(b.id, Math.max(0, size(out.get(b.id)) - over)); run(b);
    // a block that answers its smaller budget with more text than that (a build that ignores ctx.budget, as his last days'
    // did: 407 characters at 0) is cut to it here, so the shrink order holds: what has a lower priority goes first, and the
    // honest count does not reach his day or the history's betters for it. Only while shrinking: a prompt
    // under its budget is as before, byte for byte
    { const v = out.get(b.id); if (typeof v === 'string' && v.length > budget.get(b.id)) out.set(b.id, budget.get(b.id) > 0 ? clip(v, budget.get(b.id)) : ''); }
  }
  // the history shrunk past the chat's first message: the closing is built again, so it does not point at the opening
  if (ctx.note.historyAll === false && out.has('closing') && openingMarked(allMsgs)){ const cb = live.find(b => b.id === 'closing'); if (cb) run(cb); }
  const messages = assembleMsgs();
  const report = blocks.map(b => ({ id:b.id, priority:b.priority, budget: budget.has(b.id) ? budget.get(b.id) : b.budget, chars: out.has(b.id) ? size(out.get(b.id)) : 0, kept: out.has(b.id) && size(out.get(b.id)) > 0 }));
  return { messages, report, size: messages.reduce((a, m) => a + m.content.length, 0), memory: ctx.note.memory || null, life: ctx.note.life || null, events: ctx.note.events || null, known: ctx.note.known || null, activity: ctx.note.activity || null,
    preset: ctx.note.preset || null, lore: ctx.note.lore || null, current: ctx.note.current || null };
}
function assemble(opts={}){ return buildContext(opts).messages; }

Object.assign(core, { cardManner, personaNote, chatSignals, LANG_NAME, chatLanguage, herPronouns, CONTEXT_BUDGET, modelTuning, contextBlocks, setContextBlock,
  resetContextBlocks, buildContext, assemble });
})(globalThis[Symbol.for('modu.core')]);
// app/core/brain.js: the brain link: an OpenAI-style call to the model she chose, the connection and card checks.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { store, hostFetch, assemble } = core;

// --- Brain link ----------------------------------------------------------------------------
// The model services she can pick by name. Each is OpenAI-style (POST {endpoint}/chat/completions,
// GET {endpoint}/models) and its address is filled in for her; 自己填 ('own') is any other. Their names and the line on
// where to get a key are the page's words (words.txt model.svc.<id>, model.how.<id>).
const SERVICES = [
  { id:'openrouter', endpoint:'https://openrouter.ai/api/v1' },
  { id:'deepseek', endpoint:'https://api.deepseek.com/v1' },
  { id:'siliconflow', endpoint:'https://api.siliconflow.cn/v1' },
];
// The address as she may type or paste it, made the one the service answers on: a scheme added when it has
// none, a trailing / and a pasted …/chat/completions or …/models taken off, /v1 added to a bare host (as EPhone does),
// and OpenRouter's own site (openrouter.ai, …/v1, …/api, any case) made its API address. Any other path is kept as typed
// (智谱's /api/paas/v4, a proxy's /openai/v1). The page tidies an address only when she types or picks it,
// and saves the tidied form; callModel / listModels use a saved address as it is (a relay that answers at its root stays so).
function normEndpoint(u){
  let s = String(u || '').trim();
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = (/^(localhost|127\.|\[::1\])/i.test(s) ? 'http://' : 'https://') + s;
  s = s.replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/\/(chat\/completions|completions|models)$/i, '').replace(/\/+$/, '');
  let url; try { url = new URL(s); } catch { return s; }
  const path = url.pathname.replace(/\/+$/, '');
  if (/^(www\.)?openrouter\.ai$/i.test(url.host) && /^(|\/v1|\/api|\/api\/v1)$/i.test(path)) return 'https://openrouter.ai/api/v1';
  return url.origin + (path || '/v1');   // the host as the URL reads it (lower case), the path as typed
}
// which of SERVICES an address is ('own' for any other; '' for none)
function serviceOf(endpoint){
  const e = normEndpoint(endpoint); if (!e) return '';
  const s = SERVICES.find(x => x.endpoint === e);
  return s ? s.id : 'own';
}
// A service's "no" in plain words. An Error with .code (one of model / long / key / denied / credit / policy /
// address / nolist / busy / server / net / thought / filtered / empty / noaddress / notmodel / other: the page's words are words.txt
// model.err.<code>), .status (the HTTP number, or 0) and .detail (what the service said, whole, for 复制原文; never her key).
// Its message stays a plain Chinese sentence, for a host with no words file and for the developer's line under a chat.
const ERR_TEXT = { model:'模型名可能不对', long:'要发的内容太长，这个模型装不下', key:'API key 不对', denied:'模型服务拒绝了这个请求',
  credit:'模型服务那边没有余额了，或者 key 的额度用完了', policy:'OpenRouter 的隐私设置不让用这个模型', address:'地址不对', nolist:'这个服务没有给出模型列表', busy:'太频繁了，模型服务在限流', server:'模型服务那边出了问题',
  net:'连不上模型服务', thought:'模型只想了没说话', filtered:'模型服务把这次回复拦下了', empty:'模型服务的回复里没有文字',
  noaddress:'还没有设置模型', other:'模型服务回了一个错误',
  // the address answers, but not as a model service: a 404 or 405 that is not about a model, or a web page (a
  // static site answers its own /v1 so). Before, this was 'address' (地址不对), which sent her looking for a typo
  notmodel:'这个地址有回应，但不是模型服务' };
function modelError(code, status, detail){
  const e = new Error(ERR_TEXT[code] || ERR_TEXT.other); e.code = ERR_TEXT[code] ? code : 'other'; e.status = status || 0; e.detail = String(detail || '').slice(0, 4000);
  return e;
}
// which code an HTTP "no" is: by its number, and by what it says (OpenRouter answers 400 for a model name it does not know,
// 404 when no provider serves that model: both are about the name, not the address; 404 "No endpoints found matching your
// data policy" is her OpenRouter privacy setting, common with free models; 403 "Key limit exceeded" is the key's own cap).
// list: the /models call.
function codeOf(status, body, list){
  // a "Provider returned error" is the provider's fault upstream, never her key; a rate limit is busy, even as a 403
  const b = String(body || ''), long = /context|too long|too many tokens|maximum.{0,20}tokens/i.test(b);
  const key = !/provider returned error/i.test(b) && /api.?key|invalid.{0,20}key|unauthori/i.test(b);
  const rate = /rate.?limit/i.test(b), credit = !rate && /credit|balance|insufficient|余额|key limit/i.test(b);
  if (status === 401) return 'key';
  if (status === 402) return 'credit';
  if (status === 403) return rate ? 'busy' : credit ? 'credit' : 'denied';
  if (status === 429) return 'busy';
  if (status === 413) return 'long';
  if (status === 400 || status === 422) return long ? 'long' : key ? 'key' : credit ? 'credit' : status === 400 || /model/i.test(b) ? 'model' : 'other';
  if (status === 404 && /data policy|privacy/i.test(b)) return 'policy';
  if (status === 404 || status === 405) return list ? 'nolist' : /model|endpoints? found/i.test(b) && !/<html/i.test(b) ? 'model' : 'notmodel';
  if (status >= 500) return 'server';
  return 'other';
}
function headersFor(settings, json){
  const key = String((settings.provider === 'local' ? settings.token : settings.key) || '').trim();
  const h = json ? { 'Content-Type':'application/json' } : {}; if (key) h['Authorization'] = 'Bearer ' + key;
  return h;
}
// a reply's text, or why there is none. A model that thinks first (DeepSeek V4, Gemini 3 on OpenRouter) can
// spend its whole max_tokens thinking: content null or '', its thinking in reasoning / reasoning_content, finish_reason
// 'length'. Only that is 'thought' (finish_reason 'length', or no content at all beside its thinking); an
// empty text that stopped by itself is an answer, '', thinking or not (the memory job's 没有, a turn's no-reply).
function replyText(j){
  const c = j && Array.isArray(j.choices) && j.choices[0], m = c && c.message, why = c && c.finish_reason;
  const text = m && (typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(p => (p && typeof p.text === 'string') ? p.text : '').join('') : null);
  const thought = !!(m && (String(m.reasoning || m.reasoning_content || '').trim() || (Array.isArray(m.reasoning_details) && m.reasoning_details.length)));
  if (typeof text === 'string' && (text.trim() || (why !== 'length' && why !== 'content_filter'))) return { text: text.trim(), cut: why === 'length' };
  return { why: why === 'content_filter' ? 'filtered' : thought || why === 'length' ? 'thought' : 'empty', cut: why === 'length' };
}
// What a service said, with her key and token masked (a relay can echo the request), for 复制原文
function scrub(detail, settings){
  let d = String(detail || '');
  for (const k of [settings && settings.key, settings && settings.token]) { const v = String(k || '').trim(); if (v.length >= 4) d = d.split(v).join('***'); }
  return d;
}
// settings: { endpoint, model, key }. The key goes only to the endpoint the user typed. With provider
// 'local' (本机) it is the model server's per-run token instead (settings.token), sent the same way.
// A reply cut off while the model was still thinking (no text, finish_reason 'length') is asked once more with
// three times the room (at most 2400); that second call is counted in 用量 as 'retry' (calls.note). Only a call
// with room for a real answer (max_tokens >= 400: her chat turn, the two 设置 checks, the side calls' default), and not
// while 暂停 is on unless it is her own (extra.own: a chat turn, 测试连接). If the second ask fails too (a
// service may refuse the bigger max_tokens), the first answer's 'thought' is what she is told, both answers in .detail.
// extra.room: the most the second ask may have (default 2400). extra.whole: the job reads a whole answer (the memory job's
// lines, 查手机's one JSON), so a text cut off counts too and is asked again; what the first ask wrote is kept if that fails.
// So does a model that thought and stopped by itself with no text at all (content null, finish_reason 'stop'): for such a job
// that is no answer, and it used to go to her as 'thought' at once, with no second ask.
// No 'reasoning' field is sent to any service: OpenRouter's turns thinking ON for a model that has it off by default (and its budget can be
// more than the room we give), and another service may refuse a field it does not know. So 测试连接 sends what a chat sends.
// One exception, for a job that reads a whole answer from a DeepSeek model: DeepSeek V4 and V4.1 think by default, at high effort,
// and no room we give is sure to be enough, so the job says reasoning_effort: 'none' (the one field DeepSeek's API and OpenRouter
// both take for "no thinking"). A service that refuses it (400, 422) is asked again without it.
// Every call that fails with a code is also told as the core event 'modelerror' { code, status, own, at } (no detail, no
// key): the page tells her what happened and what to do next while her own message is waiting (her chat turn), and a
// report can count them. A listener that throws does not stop the call's own error.
async function callModel(settings, messages, extra={}){
  try { return await askModel(settings, messages, extra); }
  catch(e){
    if (e && e.code) { try { core.emit('modelerror', { code: e.code, status: e.status || 0, own: !!extra.own, at: Date.now() }); } catch {} }
    throw e;
  }
}
async function askModel(settings, messages, extra){
  const endpoint = String(settings.endpoint || '').trim().replace(/\/+$/, ''), model = String(settings.model || '').trim();   // as saved
  if (!endpoint) throw modelError('noaddress');
  let noThinking = !!extra.whole && /deepseek/i.test(model);
  const ask = async max => {
    let r;
    try { r = await hostFetch(endpoint + '/chat/completions', { method:'POST', headers: headersFor(settings, true), body: JSON.stringify(Object.assign({ model, messages, stream:false, max_tokens: max }, extra.user ? { user: String(extra.user) } : {}, noThinking ? { reasoning_effort: 'none' } : {})) }); }
    catch(e){ throw modelError('net', 0, scrub((e && e.message) || e, settings)); }
    if (noThinking && (r.status === 400 || r.status === 422)) { noThinking = false; return ask(max); }
    const body = scrub(await r.text().catch(() => ''), settings);
    if (!r.ok) throw modelError(codeOf(r.status, body), r.status, `HTTP ${r.status} ${body}`);
    let j; try { j = JSON.parse(body); } catch { throw modelError('notmodel', r.status, `HTTP ${r.status} ${body}`); }   // a web page, not a model service
    if (j && j.error && !(j.choices && j.choices.length)) { const st = Number(j.error.code) || 0; throw modelError(st ? codeOf(st, body) : 'other', st, `HTTP ${r.status} ${body}`); }
    return Object.assign(replyText(j), { body });
  };
  const max = Number(extra.max_tokens) || 600;
  let got = await ask(max);
  const held = !extra.own && typeof core.paused === 'function' && core.paused();
  const room = Number(extra.room) || 2400, short = got.text == null ? got.why === 'thought' && (got.cut || !!extra.whole) : got.cut && !!extra.whole;
  if (short && max >= 400 && max < room && !held){
    if (core.calls && core.calls.note) core.calls.note('retry', messages, { settings })('');
    const first = got, again = '\n--- asked again with more room ---\n';
    try { got = await ask(Math.min(room, max * 3)); }
    catch(e){ if (first.text != null) return first.text; throw modelError('thought', 200, first.body + again + (e.detail || e.message)); }
    if (got.text == null){ if (first.text != null) return first.text; throw modelError(got.why, 200, first.body + again + got.body); }
  }
  if (got.text == null) throw modelError(got.why, 200, got.body);
  return got.text;
}
// The service's own model list, GET {endpoint}/models with her key. Not a model call (it costs nothing and
// sends none of her words), so it is not counted in 用量 and never held by 暂停: it is her own tap in 设置, as 测试连接 is.
// → [{ id, name, price: { in, out } | null (US$ per million tokens, from OpenRouter's pricing), free, context }], in the
// service's own order. Throws a modelError (nolist when the service answers without a list).
async function listModels(settings){
  const endpoint = String(settings.endpoint || '').trim().replace(/\/+$/, '');   // as saved, as callModel
  if (!endpoint) throw modelError('noaddress');
  let r;
  try { r = await hostFetch(endpoint + '/models', { method:'GET', headers: headersFor(settings, false) }); }
  catch(e){ throw modelError('net', 0, scrub((e && e.message) || e, settings)); }
  const body = scrub(await r.text().catch(() => ''), settings);
  if (!r.ok) throw modelError(codeOf(r.status, body, true), r.status, `HTTP ${r.status} ${body}`);
  let j; try { j = JSON.parse(body); } catch { throw modelError('notmodel', r.status, `HTTP ${r.status} ${body}`); }
  const list = Array.isArray(j) ? j : Array.isArray(j && j.data) ? j.data : Array.isArray(j && j.models) ? j.models : null;
  if (!list) throw modelError('nolist', r.status, `HTTP ${r.status} ${body}`);
  const per = v => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) && n >= 0 ? Math.round(n * 1e9) / 1e3 : null; };   // per token → per million
  const seen = new Set(), out = [];
  for (const m of list){
    const id = String(typeof m === 'string' ? m : (m && (m.id || m.model || m.name)) || '').trim();
    if (!id || seen.has(id)) continue; seen.add(id);
    const p = m && m.pricing, pin = p ? per(p.prompt) : null, pout = p ? per(p.completion) : null;
    const price = pin == null || pout == null ? null : { in: pin, out: pout };
    out.push({ id, name: String((m && m.name) || id), price, free: !!price && price.in === 0 && price.out === 0, context: Number(m && m.context_length) || 0 });
  }
  return out;
}
// Both checks are her own taps in 设置, so 暂停 does not refuse them, but every model call is counted in 用量:
// they go in as 'check' (测试连接 in the meter), like any call that does not go through sideCall (calls.note, settings.js)
const heardCheck = (msgs, settings) => (core.calls && core.calls.note ? core.calls.note('check', msgs, { settings }) : x => x);
// The room a chat turn has (600), not 10: a model that thinks first would spend all 10 thinking, and 测试连接 would say
// 没有文字 although chatting works. A model that only says ok stops by itself, so it costs no more.
async function testConnection(settings){ const msgs = [{ role:'user', content:'Reply with the single word: ok' }]; return heardCheck(msgs, settings)(await callModel(settings, msgs, { max_tokens: 600, own: true })); }
// Did the whole card arrive? A proxy may pass on only the first line of the system prompt
// and nobody sees it. This sends his real prompt (the first system message assemble() builds,
// the card in it) with a code word added at its very end, and asks, out of character, for his name and
// that code word. The name shows the model knows who he is; the code word shows the prompt arrived
// whole, down to its last line. Returns { ok, name, whole, lines, chars, reply }; throws only when the
// model cannot be reached (as testConnection does).
async function checkCardArrived(settings){
  if (!store.name) return { ok:false, name:false, whole:false, lines:0, chars:0, reply:'', noCompanion:true };
  const code = 'MODU-' + Math.random().toString(36).slice(2, 7).toUpperCase();
  const first = (assemble({ emotion:false, bubbles:false, window:2 })[0] || { content:'' }).content;
  const sys = first + `\n\n(Connection check, not part of the story: the code word is ${code}.)`;
  const msgs = [
    { role:'system', content: sys },
    { role:'user', content:'Out of character, for a connection check: reply with only your name and the code word from the very end of your instructions, separated by one space.' },
  ];
  const reply = heardCheck(msgs, settings)(await callModel(settings, msgs, { max_tokens: 600, own: true }));   // room for a model that thinks first, as testConnection
  const norm = t => String(t || '').toLowerCase().replace(/\s+/g, '');
  const name = norm(reply).includes(norm(store.name)), whole = reply.toUpperCase().includes(code);
  return { ok: name && whole, name, whole, lines: sys.split('\n').length, chars: sys.length, reply: reply.slice(0, 200) };
}

Object.assign(core, { callModel, testConnection, checkCardArrived, listModels, normEndpoint, serviceOf, MODEL_SERVICES: SERVICES, modelError });
})(globalThis[Symbol.for('modu.core')]);
// app/core/memory-job.js: the memory job (整理): read the chat in parts and ask the model for memories.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, msgDate, isoDay, tidyCJK, slug, saveMemoryItem, pronouns, LANG_NAME, chatLanguage,
  callModel } = core;

// Derive: ask the model for durable facts + one summary, as JSON lines, written by him to her.
// The chat file stays the source; memory is a view on it she can read and correct.
// The work is a job of the core, not of a screen: it goes on while she leaves 记忆, and asking again
// while it runs gives the same job (never a second one, never a restart). A long chat (a big import) is
// read in parts of about 12,000 characters, oldest first, at most MEMORY_PARTS (the newest ones), each
// part's memories saved as soon as they are found; memoryJob() and the event 'memoryjob' say how far
// along it is ({ running, done, total, found }; null / { running:false, … } when it is over).
// The answer has room for all its lines (about 16, in Chinese up to 1,500 tokens) beside a model that thinks first: its
// thinking comes out of the same max_tokens, so the old 900 left it nothing, or half a line, and on a part of 12,000 characters
// it can think past 6,000. Cut off, it is asked once more with MEMORY_ROOM. Room not used is not paid for.
const MEMORY_PART = 12000, MEMORY_PARTS = 24, MEMORY_MAX = 4000, MEMORY_ROOM = 12000;
let memJob = null;
function memoryJob(){ return memJob && memJob.who === core.currentId ? { running: true, done: memJob.done, total: memJob.total, found: memJob.found } : null; }
function deriveMemory(settings, opts={}){
  if (memJob && memJob.who === core.currentId) return memJob.promise;
  const job = memJob = { who: core.currentId, gen: core.storeGen, H: core.companionOf ? core.companionOf() : null, done: 0, total: 1, found: 0 };   // H: his handle
  job.promise = deriveParts(settings, opts, job).finally(() => {
    if (memJob === job) memJob = null;
    emit('memoryjob', { running: false, done: job.done, total: job.total, found: job.found });
  });
  return job.promise;
}
// her lines carry her name (or "User": never "You", which the model reads as itself), his carry his
const herLabel = () => { const u = core.userName(); return u && u !== 'You' ? u : 'User'; };   // her own name, from 聊天设置 too
// a message from somewhere other than texting carries its where in the line the model reads (logs.js), e.g. `[<day> scene]`;
// a chat with no marks reads exactly as before
const chatLines = (msgs, marks) => { const her = herLabel(); return msgs.map(m => { const w = marks && marks.get(m); return `[${isoDay(msgDate(m))}${w ? ' ' + w : ''}] ${m.is_user ? her : store.name}: ${m.mes}`; }); };
// her table (memory.treat, logs.js) read at consolidation: the messages his memory may read, their marks, the model's note
const sift = ms => core.logs ? core.logs.forMemory(ms) : Promise.resolve({ msgs: ms, marks: new Map(), note: '' });
const noted = (opts, L) => L && L.note ? Object.assign({}, opts, { whereNote: L.note }) : opts;
async function deriveParts(settings, opts, job){
  const every = store.msgs.filter(m => !core.chatCardKind(m)), L = await sift(every), msgs = L.msgs, lines = chatLines(msgs, L.marks);
  if (!msgs.length && every.length){ await readThrough(every); return Object.assign([], { none: true }); }   // nothing her table keeps
  opts = noted(opts, L);
  // parts of the chat, oldest first; one part for a chat of up to MEMORY_PART characters
  const parts = []; let cur = '';
  for (const l of lines){
    const t = l.length > MEMORY_PART ? l.slice(0, MEMORY_PART) : l;
    if (cur && cur.length + t.length + 1 > MEMORY_PART){ parts.push(cur); cur = ''; }
    cur += (cur ? '\n' : '') + t;
  }
  if (cur || !parts.length) parts.push(cur);
  const use = parts.slice(-MEMORY_PARTS);
  job.total = use.length; emit('memoryjob', memoryJob());
  const all = [];
  for (let i = 0; i < use.length; i++){
    if (core.storeGen !== job.gen) break;   // she opened someone else: his memories are never written into another's folder
    let items;   // Refused at the sink ('moved') once she has opened another: his memory waits for his next 整理
    try { items = await deriveOne(settings, Object.assign({}, opts, { for: job.H }), use[i], msgs, i === use.length - 1, use.length > 1); }
    catch(e){ if (e && e.code === 'moved' && e.lease) break; throw e; }
    if (core.storeGen !== job.gen) break;
    await keepItems(items);
    if (!items.read && !items.none) all.unread = true;   // the page says so, never 没有新条目 (a paid answer that could not be read)
    all.push(...items); job.done = i + 1; job.found = all.length;
    if (items.length) emit('memory', store.memory);
    emit('memoryjob', memoryJob());
  }
  if (!all.length) emit('memory', store.memory);   // the list is drawn again when it is over
  if (core.storeGen === job.gen && job.done === use.length) await readThrough(every);   // the day's run starts after what 整理 read
  if (core.memoryOwn && core.storeGen === job.gen){ try { await core.memoryOwn.consistency(); } catch(e){ console.error(e); } }   // the facts pass, at summary time
  return all;
}
async function keepItems(items){
  const who = core.storeGen;   // into his folder only: the load he was written for
  for (const it of items){ if (core.storeGen !== who) break; it.file = `${it.date}-${it.kind}-${slug(it.text)}.md`; await saveMemoryItem(it); if (core.storeGen !== who) break; store.memory.push(it); }
  if (core.memoryOwn) for (const f of items.said || []) await core.memoryOwn.noteSaid(f.key, f.text, 'chat', 'chat.jsonl');
}

// A chat that came with 搬家 is queued for the memory job (the record memory-queue/import), so what he knows of
// her is there without her finding 整理记忆. ONE call, through sideCall (counted in 用量, refused while 暂停), over the
// newest IMPORT_CHARS of the chat (an older part she can still 整理 by hand). A failed or unreadable answer backs off
// (1 h, 2 h, 4 h … up to a day) and the record waits; after IMPORT_TRIES of them (an unreadable answer was still
// paid for) the record is gone and the chat counts as read, like the daily job's DAY_TRIES: nothing is bought again until
// new chat comes (整理 still reads it by hand). 暂停 leaves it waiting with no back-off and no try counted. It is tried when it is
// queued and again before her turns (memorySource.own.prepare, which an open's refresh runs too), never twice at once. Her own (outside) memory:
// nothing is queued, Modu writes nothing.
const IQ = 'memory-queue', IQID = 'import', IMPORT_CHARS = 24000, IMPORT_TRIES = 3, HOUR = 3600000;
const outside = () => !!(core.memorySource && core.memorySource.outside) || !!(core.door && core.door.outside());   // an outside mind: his memory is his
async function importQueued(R = core.records){ try { const r = await R.get(IQ, IQID); return r && r.msgs ? r : null; } catch { return null; } }
// queueImportMemory(n): the import just saved brought n messages (some of them hers) → queued, and tried now
async function queueImportMemory(n){
  if (!store.name || !(Number(n) > 0) || outside()) return false;
  await core.records.commit(IQ, { id: IQID, v: 1, msgs: Number(n), fails: 0, retry_at: 0, at: core.now().getTime() }, { writer: 'core', app: 'memory' });
  importMemory().catch(e => console.error(e));
  return true;
}
let importing = null;
function importMemory(){ if (!importing) importing = importOnce().finally(() => { importing = null; }); return importing; }
async function importOnce(){
  const who = core.currentId, gen = core.storeGen, R = core.records.bound(), H = core.companionOf ? core.companionOf() : null;   // The load he is in, his folder for its records, his handle for the request: taken before the first await
  const q = await importQueued(R); if (!q || (H && !H.same())) return null;   // she opened another while his queue was read: his import waits for his next open
  if (outside()){ try { await R.remove(IQ, IQID); } catch {} return null; }
  if ((core.paused && core.paused()) || (q.retry_at && core.now().getTime() < q.retry_at)) return null;
  if (memJob && memJob.who === who){ await memJob.promise.catch(() => {}); if (core.storeGen === gen) await R.remove(IQ, IQID).catch(() => {}); return null; }   // 整理 read it all
  const job = memJob = { who, gen, done: 0, total: 1, found: 0 };
  let items = null, paused = false;
  job.promise = (async () => {
    emit('memoryjob', memoryJob());
    const every = store.msgs.filter(m => !core.chatCardKind(m)), L = await sift(every), msgs = L.msgs, lines = chatLines(msgs, L.marks);
    let hist = '', cut = false;
    for (let i = lines.length - 1; i >= 0; i--){ const l = lines[i].slice(0, IMPORT_CHARS); if (hist && hist.length + l.length + 1 > IMPORT_CHARS){ cut = true; break; } hist = l + (hist ? '\n' + hist : ''); }
    if (!msgs.length && every.length){ await R.remove(IQ, IQID).catch(() => {}); await readThrough(every, R); return []; }   // nothing her table keeps
    try { items = await deriveOne(null, noted({ side: true, for: H, partNote: cut ? ' This is the newest part of a long chat that was just brought in; its older part is not shown.' : '' }, L), hist, msgs, true, false); }
    catch(e){ if (e && (e.code === 'paused' || (e.code === 'moved' && e.lease))) paused = true; else console.error(e); items = null; }
    if (core.storeGen !== gen) return [];
    if (items && items.read){
      await keepItems(items); job.done = 1; job.found = items.length;
      if (core.storeGen !== gen) return [];   // cut short: the job waits and reads again (an item file of the same words is the same file)
      await R.remove(IQ, IQID).catch(() => {});
      await readThrough(every, R);
      emit('memory', store.memory);
      if (core.memoryOwn){ try { await core.memoryOwn.consistency(); } catch(e){ console.error(e); } }
      return items;
    }
    if (!paused){ const fails = (Number(q.fails) || 0) + 1;   // failed or not JSON: wait, then try again; the last try leaves it
      if (fails >= IMPORT_TRIES){ await R.remove(IQ, IQID).catch(() => {}); await readThrough(every, R); }
      else await R.commit(IQ, Object.assign({}, q, { rev: undefined, fails, retry_at: core.now().getTime() + Math.min(24, Math.pow(2, fails - 1)) * HOUR }), { writer: 'core', app: 'memory' }).catch(() => {}); }
    return null;
  })().finally(() => {
    if (memJob === job) memJob = null;
    emit('memoryjob', { running: false, done: job.done, total: job.total, found: job.found });
  });
  return job.promise;
}

// The chat of a day that is over becomes memory by itself, so 记忆 is not empty after a whole day of talking (otherwise
// only 整理, her tap, or the age-out, a day leaving his 3-day window, would write memory). The
// first turn of theirs on a later day (Modu's engine asks after each turn: never on the clock alone, never while he sleeps),
// the chat since the last run up to today's midnight is read in ONE call through sideCall('memory'), on the side model
// (counted in 用量, refused while 暂停: it waits
// with no back-off), the newest MEMORY_PART characters of it, facts only (no daily summary). The record memory-queue/chat
// { through (ms), fails, retry_at } says how far it has read; 整理 and the import's job move it on too, so nothing is read
// twice. At most one run a day (today's chat waits for tomorrow), none for days she said nothing, none while 整理 or the
// import's job runs. An answer that says there is nothing to keep (nothing, or {"kind":"none"}) is a good answer: the day is
// done. A failed or unreadable answer backs off as the import does, and after DAY_TRIES of them the span is left (nothing
// is bought again until new chat comes). First seen: it starts from today. The knob memory.daily (default on) turns it off.
// A companion switched mid-call: the answer is dropped (his folder is no longer the open one) and the next turn reads it again.
const CQID = 'chat', DAY_TRIES = 3;
async function readThrough(msgs, R = core.records.bound()){   // His folder, bound when it is called
  const last = Math.max(0, ...msgs.map(m => { const d = msgDate(m); return d ? d.getTime() : 0; }));
  if (!last) return;
  let q = null; try { q = await R.get(IQ, CQID); } catch {}
  if (q && Number(q.through) >= last) return;
  await R.commit(IQ, { id: CQID, v: 1, through: last, fails: 0, retry_at: 0, at: core.now().getTime() }, { writer: 'core', app: 'memory' }).catch(() => {});
}
let daily = null;
function dayMemory(){ if (!daily) daily = dayOnce().finally(() => { daily = null; }); return daily; }
async function dayOnce(){
  const who = core.currentId, gen = core.storeGen, R = core.records.bound(), H = core.companionOf ? core.companionOf() : null;   // His handle and folder, taken before the first await
  if (!store.name || outside() || (memJob && memJob.who === core.currentId) || importing || await importQueued(R)) return null;
  if (H && !H.same()) return null;   // she opened another meanwhile: his day's memory waits for his next open
  const on = core.param ? core.param('memory.daily', true) : true; if (on === false || on === 'off' || on === 0) return null;
  const d = core.now(), today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();   // the clock read where the base reads it
  let q = null; try { q = await R.get(IQ, CQID); } catch {}
  if (H && !H.same()) return null;   // What follows reads the open chat (store.msgs): only while he is still the one open
  const put = x => R.commit(IQ, Object.assign({ id: CQID, v: 1, through: today, fails: 0, retry_at: 0 }, q ? { through: q.through } : {}, x, { at: d.getTime() }), { writer: 'core', app: 'memory' });
  if (!q || !isFinite(Number(q.through))){ await put({ through: today }); return null; }   // first seen: from today on
  if ((core.paused && core.paused()) || (q.retry_at && d.getTime() < q.retry_at)) return null;
  const at = m => { const x = msgDate(m); return x ? x.getTime() : 0; };
  if (!store.msgs.some(m => m.is_user && at(m) >= today)) return null;   // only once she is here today (never on the clock at night)
  const L = await sift(store.msgs.filter(m => !core.chatCardKind(m) && at(m) > Number(q.through) && at(m) < today)), msgs = L.msgs;   // her table: a not-kept source is not read
  if (!msgs.some(m => m.is_user)){ if (Number(q.through) < today) await put({ through: today }); return null; }   // she said nothing: nothing to keep
  const job = memJob = { who, gen, done: 0, total: 1, found: 0 };
  let items = null, paused = false;
  job.promise = (async () => {
    emit('memoryjob', memoryJob());
    const lines = chatLines(msgs, L.marks);
    let hist = '', cut = false;
    for (let i = lines.length - 1; i >= 0; i--){ const l = lines[i].slice(0, MEMORY_PART); if (hist && hist.length + l.length + 1 > MEMORY_PART){ cut = true; break; } hist = l + (hist ? '\n' + hist : ''); }
    const note = ` This is the chat of the last day${cut ? ' (its newest part)' : ''}, since memories were last written; the earlier chat was read before. Facts only: no summary this time. If nothing here is worth keeping, answer with the one line {"kind":"none"}.`;
    try { items = await deriveOne(null, noted({ side: true, chat: false, factsOnly: true, for: H, partNote: note }, L), hist, msgs, true, false); }
    catch(e){ if (e && (e.code === 'paused' || (e.code === 'moved' && e.lease))) paused = true; else console.error(e); items = null; }
    if (core.storeGen !== gen) return [];
    if (items && (items.read || items.none)){   // read, or a plain "nothing to keep": the day is done
      await keepItems(items); job.done = 1; job.found = items.length;
      if (core.storeGen !== gen) return [];   // cut short: the day is read again next time (the same words are the same file)
      await put({ through: today, fails: 0, retry_at: 0 }).catch(() => {});
      emit('memory', store.memory);
      return items;
    }
    if (!paused){ const fails = (Number(q.fails) || 0) + 1;
      await put(fails >= DAY_TRIES ? { through: today, fails: 0, retry_at: 0 } : { fails, retry_at: d.getTime() + Math.min(24, Math.pow(2, fails - 1)) * HOUR }).catch(() => {}); }
    return null;
  })().finally(() => {
    if (memJob === job) memJob = null;
    emit('memoryjob', { running: false, done: job.done, total: job.total, found: job.found });
  });
  return job.promise;
}

// the memory prompt is app/prompts/memory.txt; the same words stay here as its fallback
core.prompts.fallback('memory', 'You write the memory of {{char}}, a companion in a chat app. {{char}} is {{pronoun_en}}. Output ONLY JSON lines, one object per line, no prose, no code fences. Each object: {"kind":"fact"|"summary","text":"...","date":"YYYY-MM-DD","confidence":"high"|"medium"|"low"}. Write every text in {{lang}}, in {{char}}\'s own voice: {{voice}}, the way {{pron}} would jot it down for {{self}}, plain and short, no commentary, no praise.{{banned}} In the chat, a line marked "{{her}}:" is the user\'s (her words and her *actions*); a line marked "{{char}}:" is {{char}}\'s own. Keep who said or did what: what {{char}} said or did is written as {{i_form}}, what the user said or did as {{you_form}}; never put one\'s words or deeds on the other. Facts: durable things worth remembering about the user or the two of them (preferences, plans, things that happened, what she told him), taken from what she said or did and what happened between them, never a line of {{char}}\'s own copied as a fact, one per line, each with the date it came up (from the [date] in front of the line). One summary: two sentences on what the time together has been like, with "date" the first day. Skip anything already known. At most 12 lines. A fact may carry "importance": 1 to 5 (5 = would hurt to forget). Besides those, up to 4 lines {"kind":"said","key":"...","text":"..."}: a fact {{char}} stated in the chat about {{char}}\'s own life (work, home, a count, a stage) that will still be true next week, never a moment (where {{pron}} is tonight, what {{pron}} is doing now or just did), "key" a short name for it{{moving}}.{{part}}');
async function deriveOne(settings, opts, hist, msgs, lastPart, parted){
  const her = herLabel();
  // the memories are in the language they talk in, per companion: an English chat gets English
  // memories even where Modu's default (MODU_DEFAULTS) says Simplified Chinese for a Chinese chat
  const said = chatLanguage(store.msgs), foreign = said === 'en' || said === 'other';
  const lang = opts.language || (foreign && core.defaults.memoryLanguage ? LANG_NAME[said] : core.defaults.memoryLanguage) || 'the language the chat is mostly written in';
  const voiceWords = foreign && !opts.language ? 'first person ("I"), speaking to the user as "you"' : 'first person ("我"), speaking to the user as "你"';
  const banned = core.defaults.bannedWords.length ? ` Never use these words: ${core.defaults.bannedWords.join(' / ')}.` : '';
  const known = store.memory.map(m => '- ' + m.text).join('\n').slice(-6000);
  const pron = pronouns();
  const moving = core.memoryOwn ? core.memoryOwn.cardFacts().moving.filter(f => f.owner.kind === 'memory').map(f => f.key) : [];   // a counter's or state's own fact is not memory's
  // a long chat in parts: the summary comes with the last (newest) part only
  const part = opts.partNote != null && !parted ? opts.partNote : parted ? (lastPart ? ' This is the newest part of a long chat; earlier parts were read before.' : ' This is one part of a long chat. Facts only from this part: no summary this time.') : '';
  const prompt = [
    { role:'system', content: await core.prompt('memory', { char: store.name, pronoun_en: pron.en, lang, voice: voiceWords, pron: pron.en.split('/')[0], self: pron.en === 'she/her' ? 'herself' : pron.en === 'he/him' ? 'himself' : 'themself', banned, her,
      i_form: foreign && !opts.language ? '"I …"' : '"我…"', you_form: foreign && !opts.language ? '"you …"' : '"你…"', moving: moving.length ? ` (use one of these when it fits: ${moving.join(', ')})` : '', part }) },
    { role:'user', content:(known ? `Already known:\n${known}\n\n` : '') + (opts.whereNote ? opts.whereNote + '\n\n' : '') + `Chat so far:\n${hist}` }
  ];
  // 整理 is her own tap (noted for 用量); the import's job goes through the one door for calls she did not make
  let text;
  const sink = opts.for ? { for: opts.for } : {};   // His handle: refused at the sink once he is no longer the one open
  if (opts.side) text = String(await core.sideCall('memory', prompt, Object.assign({ chat: opts.chat !== false, max: MEMORY_MAX, room: MEMORY_ROOM, whole: true }, sink)) || '');
  else { const moved = core.requestMoved ? core.requestMoved(sink) : null; if (moved) throw moved;
    const heard = core.calls ? core.calls.note('memory', prompt, { settings }) : (x => x);   // counted for the cost meter (设置 → 用量)
    text = heard(await callModel(settings, prompt, { max_tokens: MEMORY_MAX, room: MEMORY_ROOM, whole: true, own: true })); }   // 整理 is her own tap
  const dates = msgs.map(msgDate).filter(Boolean);
  const first = isoDay(dates.length ? new Date(Math.min(...dates)) : new Date()), last = isoDay(dates.length ? new Date(Math.max(...dates)) : new Date());
  const items = [], saidFacts = items.said = [];   // said: the facts he stated, kept beside the items
  items.read = false;   // whether any line of the answer was readable (an import's job backs off when none is)
  // a plain "nothing to keep" (an empty answer, {"kind":"none"}, or a short 没有 / nothing) is a good answer, not a failure
  const bare = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  items.none = !bare || /^\[\s*\]$/.test(bare) || /"kind"\s*:\s*"none"/.test(bare) || (!bare.includes('{') && bare.length <= 40 && /没有|无可|nothing|none/i.test(bare));
  for (const line of text.split(/\r?\n/)){
    const t = line.trim().replace(/^```(json)?|```$/g,''); if (!t.startsWith('{')) continue;
    try {
      const o = JSON.parse(t); if (!o || !o.text) continue;
      items.read = true;
      // a fact he has said, never a moment (今晚在家, 刚到家): kept as "where things stand", with no end, it stood
      // days later. A said fact is the kind that stays true (work, home, a count); a moment has passed by the next prompt
      if (o.kind === 'said'){ if (o.key && !core.MOMENT.test(String(o.text))) saidFacts.push({ key: String(o.key), text: tidyCJK(String(o.text).trim()) }); continue; }
      const kind = o.kind === 'summary' ? 'summary' : 'fact';
      const date = /^\d{4}-\d{2}-\d{2}$/.test(o.date || '') ? o.date : (kind === 'summary' ? first : last);
      if (kind === 'summary' && ((parted && !lastPart) || opts.factsOnly)) continue;
      const it = { kind, text: tidyCJK(String(o.text).trim()), confidence: o.confidence || 'medium', date, to: kind === 'summary' ? last : '',
                   source: `chat.jsonl (${msgs.length} messages, derived by the model)`, voice:'his' };
      if (kind === 'fact' && isFinite(Number(o.importance)) && Number(o.importance) >= 1) it.importance = Math.min(5, Number(o.importance));   // memory 0.4: it fades
      items.push(it);
    } catch {}
  }
  return items;
}

Object.assign(core, { memoryJob, deriveMemory, queueImportMemory, importMemory, dayMemory });
})(globalThis[Symbol.for('modu.core')]);
// app/core/memory-engine.js: Modu's own memory engine, the default behind the memory source: fading, threads, BM25 recall, age-out, tidy, facts he has said, meaning search.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, clone, clip, now, isoDay, records, slug, saveMemoryItem, memorySource, hostFetch, callModel, prompt,
  pronouns, chatLanguage, LANG_NAME } = core;

// Everything here is Modu's own engine, behind the seam: an outside memory (her own agent, for example) replaces
// all of it through memorySource.use and gets the same events. Nothing outside this file reads a score.
const DAY = 86400000;
const P = (name, fb) => core.param ? core.param('memory.' + name, fb) : fb;   // knobs: memory.fade_cut, memory.half_days
const dayMs = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? new Date(+m[1], m[2] - 1, +m[3]).getTime() : NaN; };
const todayIso = () => isoDay(now());
const lifeKey = () => core.lifeKey ? core.lifeKey() : store.name;

// --- Fading: worked out on read from the file's inputs (memory format 0.4), never stored ---------------------
// importance 1-5; a value below 1 is read as 0-1, one over 5 as 1-10 (other tools' scales)
function importance(m){
  const raw = m && m.importance; if (raw == null || raw === '') return null;
  let n = Number(raw); if (!isFinite(n)) return null;
  if (n > 0 && n < 1) n *= 5; else if (n > 5) n /= 2;   // 0-1 scale below 1; exactly 1 is 1 of 5
  return Math.min(5, Math.max(1, n));
}
// Never fades: hers, pinned, written by hand, a summary, or a file with no fading inputs at all (every memory from
// before memory format 0.4 behaves exactly as it did).
function lasting(m){
  return !m || m.pinned || m.voice === 'hers' || m.kind === 'summary' || /by hand/.test(m.source || '') ||
    (importance(m) == null && m.valence == null && m.arousal == null && !m.last_seen);
}
const openThread = m => !!(m && Array.isArray(m.threads) && m.threads.length && !m.closed);
// → 0..1, how strongly he still holds it at time t. Half-life: memory.half_days (7) × 2^(importance − 1), longer for a
// strong feeling (× 1 + |valence|/2 + arousal), by the times it was brought back (× 1 + 0.5 × reinforced, counted up to 6)
// and while a thread is open (× 2). The clock starts again at last_seen. A tidy's "overtaken" mark (faded) leaves a quarter.
function strength(m, t){
  if (lasting(m)) return 1;
  const ms = t == null ? now().getTime() : +t, imp = importance(m) == null ? 3 : importance(m);
  const feel = Math.abs(Number(m.valence) || 0) / 2 + Math.max(0, Number(m.arousal) || 0);
  let half = Number(P('half_days', 7)) * Math.pow(2, imp - 1) * (1 + feel) * (1 + 0.5 * Math.min(6, Number(m.reinforced) || 0));
  if (openThread(m)) half *= 2;
  const from = dayMs(m.last_seen) || dayMs(m.date) || ms, age = Math.max(0, (ms - from) / DAY);
  let s = Math.pow(0.5, age / half);
  if (m.faded && dayMs(m.faded) <= ms) s *= 0.25;
  return s;
}
const cut = () => Number(P('fade_cut', 0.25));
const faded = (m, t) => strength(m, t) < cut();

// --- Matching: BM25 over two-character pieces and Latin words; single characters count a little ---------
const STOP = new Set(['我们', '你们', '他们', '什么', '一个', '没有', '不是', '就是', '这个', '那个', '可以', '知道', '因为', '所以', '还是', '时候', '自己', '现在', '今天', 'the', 'and', 'you', 'that', 'this', 'for', 'with']);
const GLUE = /[的了是在有一不这那我你他她它说个就也都和吗呢吧啊么着过要会]/;
const ONE = '\u0001';   // marks a single character piece
function pieces(text){
  const t = String(text || '').toLowerCase(), out = [];
  for (const w of t.match(/[a-z0-9]{2,}/g) || []) if (!STOP.has(w)) out.push(w);
  for (const run of t.match(/[一-鿿]+/g) || []){
    for (const ch of run) if (!GLUE.test(ch)) out.push(ONE + ch);
    for (let i = 0; i + 1 < run.length; i++){ const p = run.slice(i, i + 2); if (!STOP.has(p) && !(GLUE.test(p[0]) && GLUE.test(p[1]))) out.push(p); }
  }
  return out;
}
const single = x => x[0] === ONE;
// BM25 (k1 1.2, b 0.75) of each text against the query → { scores, hits }; a hit shares a telling piece (a word or
// a pair that is in at most a quarter of the texts) with the query, so a lone common character is never a hit
function score(texts, query){
  const docs = texts.map(pieces), N = docs.length, df = new Map();
  const avg = docs.reduce((a, d) => a + d.length, 0) / (N || 1) || 1;
  for (const d of docs) for (const x of new Set(d)) df.set(x, (df.get(x) || 0) + 1);
  const q = [...new Set(pieces(query))], scores = [], hits = [];
  for (const d of docs){
    let s = 0, hit = false;
    if (d.length){
      const tf = new Map(); for (const x of d) tf.set(x, (tf.get(x) || 0) + 1);
      for (const x of q){
        const f = tf.get(x); if (!f) continue;
        const n = df.get(x), idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        s += (single(x) ? 0.3 : 1) * idf * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * d.length / avg));
        if (!single(x) && n <= Math.max(1, N * 0.25)) hit = true;
      }
    }
    scores.push(s); hits.push(hit);
  }
  return { scores, hits };
}
const bm25 = (texts, query) => score(texts, query).scores;
// Rank memories for the recent text → [{ m, hit, score }], best first. opts: { t, avoid (Set), seed (turns the order
// of the ones that only fill the room), qvec (meaning search) }. A faded memory comes back only when the text is
// plainly about it; the rest are weighed by how strongly he still holds them.
function rank(memories, recentText, opts = {}){
  const t = opts.t == null ? now().getTime() : opts.t;
  const list = opts.avoid && opts.avoid.size ? memories.filter(m => !opts.avoid.has(m)) : memories.slice();
  const { scores, hits } = score(list.map(m => m.text), recentText), top = Math.max(0, ...scores) || 1, n = list.length;
  const out = [];
  list.forEach((m, i) => {
    const s = strength(m, t), cos = opts.qvec ? meaningOf(m, opts.qvec) : 0;
    const rel = scores[i] / top, hit = hits[i] || cos >= 0.45;
    if (s < cut() && !(hit && rel >= 0.5)) return;
    const recency = n > 1 ? i / (n - 1) : 1;
    const trust = m.confidence === 'high' ? 0.15 : m.confidence === 'low' ? -0.15 : 0;
    const turn = opts.seed == null || hit ? 0 : ((Math.imul(opts.seed + 1, 2654435761) ^ Math.imul(i + 1, 40503)) >>> 0) % 1000 / 1000 * 0.6;
    out.push({ m, hit, score: (rel * 2 + Math.max(0, cos - 0.3) * 3) * (0.5 + 0.5 * s) + recency * 0.3 * s + trust + turn + (openThread(m) ? 0.1 : 0) });
  });
  return out.sort((x, y) => (y.hit - x.hit) || y.score - x.score);
}
// what fits the budget, put back in date order
function pick(memories, recentText, budget, opts){
  const ranked = rank(memories, recentText, opts), chosen = []; let size = 0;
  for (const s of ranked){ const l = s.m.text.length + 3; if (size + l > budget) continue; chosen.push(s); size += l; }
  return { items: chosen.sort((a, b) => memories.indexOf(a.m) - memories.indexOf(b.m)).map(s => s.m), matched: chosen.filter(s => s.hit).length };
}
// the memories he brought up in his last replies (two telling pieces shared), unless her latest
// message is about them
const USED_WINDOW = 15;
function telling(memories){
  const n = memories.length, ts = memories.map(m => new Set(pieces(m.text).filter(x => !single(x) && !GLUE.test(x)))), df = new Map();
  for (const mt of ts) for (const x of mt) df.set(x, (df.get(x) || 0) + 1);
  return ts.map(mt => [...mt].filter(x => df.get(x) <= Math.max(1, n * 0.25)));
}
function usedLately(memories, replies, herLast){
  const out = new Set(); if (!memories.length || !replies.length) return out;
  const keys = telling(memories), rs = replies.map(r => new Set(pieces(r))), her = new Set(pieces(herLast));
  memories.forEach((m, i) => {
    const key = keys[i]; if (key.length < 2) return;
    const hits = t => key.filter(x => t.has(x)).length;
    if (rs.some(t => hits(t) >= 2) && hits(her) < 2) out.add(m);
  });
  return out;
}

// --- The context's memory block, built by this engine: what he remembers. An outside source's text goes there as it came
function memoryBlock(ctx){
  // her own memory's text as it came; when it failed or was late this turn (no text for this companion), Modu's own
  if (memorySource.outside && core.recalled && core.recalled.key === lifeKey()){
    ctx.note.memory = { total: store.memory.length, used: 0, matched: 0, resting: 0, source: memorySource.id };
    return clip(core.recalled.text || '', ctx.budget);
  }
  const t = now().getTime();
  const own = store.memory.filter(m => m.voice !== 'imported' && m.voice !== 'hers'), brought = store.memory.filter(m => m.voice === 'imported');
  const written = store.memory.filter(m => m.voice === 'hers' && m.kind !== 'summary');
  const sum = own.filter(m => m.kind === 'summary').slice(-1)[0];
  const notes = own.filter(m => m.kind !== 'summary');
  const state = placed() ? '' : current();
  const room = ctx.budget - (sum ? sum.text.length : 0) - state.length - 500;
  const all = notes.length + brought.length + written.length;
  const share = all ? notes.length / all : 1, shareW = all ? written.length / all : 0;
  const hers = ctx.allMsgs.filter(m => m.is_user), herText = hers.slice(-4).map(m => m.mes).join('\n');
  const rest = usedLately(notes.concat(brought, written), ctx.allMsgs.filter(m => !m.is_user).slice(-USED_WINDOW).map(m => m.mes), (hers[hers.length - 1] || {}).mes || '');
  const opt = { avoid: rest, seed: ctx.allMsgs.length, t, qvec: meaning.qvec };
  const a = pick(notes, herText, Math.max(0, room * share), opt), b = pick(brought, herText, Math.max(0, room * (1 - share - shareW)), opt);
  const w = pick(written, herText, Math.max(0, room * shareW), opt);
  const parts = [];
  if (state) parts.push(state);
  if (sum || a.items.length) parts.push(`What ${ctx.name} remembers (his own notes from earlier conversations; "我" is ${ctx.name}, "你" is the user):\n` + [sum ? sum.text : ''].concat(a.items.map(m => '- ' + m.text)).filter(Boolean).join('\n'));
  if (w.items.length) parts.push(`What she wrote down for ${ctx.name} herself, in her own words. Here "我" / "I" is HER, the user, not ${ctx.name}; "你" / "you" is ${ctx.name}. These are facts about her (or about the two of you) that ${ctx.name} knows:\n` + w.items.map(m => '- ' + m.text).join('\n'));
  if (b.items.length) parts.push(`More of what ${ctx.name} remembers about her, from your time together before she moved you here. They are written in the third person: 她 / she / 用户 / the user is the person you are talking to now. These are your own memories of what she told you or what happened between you; when they come up, remember them:\n` + b.items.map(m => '- ' + m.text).join('\n'));
  // open threads (he brings back an unresolved thread on his own): at most two, never one that rests
  const open = notes.filter(m => openThread(m) && !rest.has(m) && !faded(m, t)).sort((x, y) => strength(y, t) - strength(x, t)).slice(0, 2);
  if (open.length) parts.push(`Still open between you (something unanswered or still to happen). ${ctx.name} may bring one up on his own when it fits, at most one, never as a list:\n` + open.map(m => '- ' + m.threads.join('; ') + '（' + clip(m.text, 40) + '）').join('\n'));
  if (rest.size && parts.length) parts.push(`${ctx.name} brought these up in his last few replies, so let them rest unless she asks about them, and do not use them as proof that he remembers her: ` + [...rest].slice(0, 6).map(m => '「' + clip(m.text, 30) + '」').join(' '));
  ctx.note.memory = { total: store.memory.length, used: a.items.length + b.items.length + w.items.length + (sum ? 1 : 0), matched: a.matched + b.matched + w.matched, resting: rest.size,
    faded: store.memory.filter(m => faded(m, t)).length, open: open.length, source: 'modu' };
  return clip(parts.join('\n\n'), ctx.budget);
}
// The block is this engine's, put in through setContextBlock (context.js is the layers' file), and again after a reset.
function install(){ if (core.contextBlocks().some(b => b.id === 'memory')) core.setContextBlock('memory', { build: memoryBlock }); }
const reset0 = core.resetContextBlocks;
core.resetContextBlocks = function(){ reset0(); install(); return core.contextBlocks(); };
install();

// --- Facts: the card is the starting state; memory wins for what moves -------------------------
// The card's: card.extensions.modu.facts and/or params.facts = { fixed: [text], moving: [{ id, card_says, owner?, note? }] }, owner
// one of 'memory' | 'state.<k>' (a card state key) | 'counters.<k>' (the params' own lore counters); key/start are read as id/card_says.
// His: facts/<id>.json = { v, id, key, value, said_at, from: 'chat' | 'app' | 'memory', source?, slip?: { breaks, keep },
// overtaken?, writer, rev, at }. The "current state" text, current(), goes after the card and wins on conflict (the
// context's block with id 'current' places it; without such a block it leads the memory block).
const FACTS = 'facts';
function cardFacts(){
  const c = (store.card && store.card.extensions && store.card.extensions.modu && store.card.extensions.modu.facts) || {};
  const p = (core.params && core.params.get && (core.params.get() || {}).facts) || {};
  const fixed = [...new Set([].concat(c.fixed || [], p.fixed || []).map(String).filter(Boolean))];
  const moving = [], seen = new Set();
  // → [{ key, start, note, owner: { kind: 'memory' | 'state' | 'counter', key } }]; an owner in any other form is memory's
  for (const f of [].concat(c.moving || [], p.moving || [])){
    const key = f && String(f.key || f.id || ''); if (!key || seen.has(key)) continue;
    seen.add(key);
    const o = String(f.owner || (f.counter ? 'counters.' + f.counter : '')), m = /^(counters?|state)\.([^\n\r[\]【】]{1,64})$/.exec(o);   // a state key in any text
    moving.push({ key, start: f.start != null ? String(f.start) : f.card_says != null ? String(f.card_says) : '', note: f.note ? String(f.note) : '',
      owner: m ? { kind: m[1] === 'state' ? 'state' : 'counter', key: m[2] } : { kind: 'memory', key: '' } });
  }
  return { fixed, moving };
}
// a record id for any key (a Chinese one too): the key when it is a plain id, else a short hash of it
function factId(key){
  const k = String(key || '').trim();
  if (/^[A-Za-z0-9_-]{1,64}$/.test(k)) return k;
  let h = 2166136261; for (const ch of k) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return 'k' + (h >>> 0).toString(36);
}
let facts = { key: null, said: [], text: '' }, checkedAt = 0;
async function readFacts(){
  const key = lifeKey();
  let said = []; try { said = store.name ? await records.list(FACTS) : []; } catch { said = []; }
  facts = { key, said, text: '' };
  facts.text = stateText();
}
function stateText(){
  const { moving } = cardFacts(), said = facts.said.filter(f => !f.overtaken), lines = [];
  for (const f of moving){
    // a counter- or state-owned fact moves only by what its owner gives (from 'app'); chat and memory never override it
    const rec = said.filter(s => (s.key === f.key || s.id === factId(f.key)) && (f.owner.kind === 'memory' || s.from === 'app')).sort((a, b) => (a.said_at || a.at || 0) - (b.said_at || b.at || 0)).pop();
    // only what was said or remembered, in words: a state's value is hidden and never goes into his prompt, and the lore
    // counters are the card's own (a counter's words may be put here with noteSaid(key, words, 'app'))
    const v = rec ? String(rec.value) : '';
    if (v !== '' && v !== f.start) lines.push(`- ${f.key}${f.note ? '（' + f.note + '）' : ''}: ${v}`);
  }
  for (const s of said.filter(s => s.slip && s.slip.keep).slice(-3)) lines.push(`- keep to: ${s.slip.keep} (not "${clip(s.value, 40)}")`);
  if (!lines.length) return '';   // nothing moved: the context's own current block shows the card's facts as they started
  // the same words as the context's own current block (context.js), which renders this text
  const user = core.userName(), fixed = cardFacts().fixed;
  return `Where things stand now between ${store.name || 'him'} and ${user} (newer than the card above: where the card says otherwise, this wins):\n` + lines.join('\n') +
    (fixed.length ? '\n\nThese stay true whatever was said later:\n' + fixed.map(x => '- ' + x).join('\n') : '');
}
function current(){ return facts.key === lifeKey() ? facts.text : ''; }
const placed = () => core.contextBlocks().some(b => b.id === 'current');
// the moving keys a counter or a state owns (memory may not move them), and the ones memory owns
const ownedKeys = () => new Set(cardFacts().moving.filter(f => f.owner.kind !== 'memory').map(f => f.key));
const memoryKeys = () => cardFacts().moving.filter(f => f.owner.kind === 'memory').map(f => f.key);
// a fact he said: one record per key, the newest value wins (first writer wins on a clash)
async function noteSaid(key, value, from = 'chat', source = ''){
  key = String(key || '').trim(); value = String(value || '').trim(); if (!key || !value || !store.name) return null;
  if (from !== 'app' && ownedKeys().has(key)) return null;   // its counter or state owns it: only the owner moves it
  const R = records.bound();   // Read and written in his folder, the one open when it was said
  const id = factId(key), old = await R.get(FACTS, id);
  if (old && old.value === value && !old.overtaken) return old;
  const t = now().getTime(), rec = { id, key, value, said_at: t, from, at: t };
  if (source) rec.source = source;
  const r = await R.commit(FACTS, rec, { writer: 'core', app: FACTS });
  return r.ok ? r.record : null;
}

// --- Side calls: the side model if she set one; never while 暂停 is on ------------------------------------
let pageSettings = null;   // useSettings(fn): the page's own settings object (she may not have asked to remember them)
function settingsNow(){ try { return pageSettings ? pageSettings() || {} : core.loadSettings ? core.loadSettings() : {}; } catch { return {}; } }
// 暂停 (the switch in 设置 → 他找你): read every way it may be kept; while on, no side call at all
function paused(s = settingsNow()){
  if (typeof core.paused === 'function'){ try { if (core.paused()) return true; } catch {} }   // the scheduler's own reading of it
  const r = s && s.reach;
  return !!(s && (s.pause === true || s.paused === true || (r && (r.pause === true || r.paused === true || (r.pause && r.pause.on === true)))));
}
function sideSettings(s){
  const sd = s && s.side;
  return sd && sd.model && sd.endpoint ? Object.assign({}, s, { endpoint: sd.endpoint, model: sd.model, key: sd.key || '' }) : s;
}
function json(text){
  const t = String(text || ''), a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch { return null; }
}
function vars(extra){
  const pron = pronouns(), said = chatLanguage(store.msgs), user = core.userName();
  return Object.assign({ char: store.name, user, pronoun: pron.zh || 'TA', pronoun_en: pron.en || 'they/them',
    lang: said === 'en' || said === 'other' ? LANG_NAME[said] : (core.defaults && core.defaults.memoryLanguage) || 'the language the chat is mostly written in' }, extra);
}
let sideCalls = 0;   // side calls this engine made in this realm (for the cost meter and the tests)
// H: his handle, taken where the loop starts: the request is refused as 'moved' at the sink once she has opened another
async function side(name, v, max = 900, H = null){
  const s = settingsNow(); if (paused(s)) return null;
  if (core.door && core.door.outside()) return null;   // an outside mind: Modu's memory upkeep is off, his memory is his
  const text = await prompt(name, vars(v)); if (!text) return null;
  sideCalls++;
  const messages = [{ role: 'system', content: text }];
  // the one counted door for calls that are not her chat (sideCall: side model, cost meter, refused while 暂停);
  // a core without it calls as before
  if (typeof core.sideCall === 'function'){
    try { return json(await core.sideCall(name, messages, Object.assign({ max }, H ? { for: H } : {}))); } catch(e){ if (e && (e.code === 'paused' || (e.code === 'moved' && e.lease))){ sideCalls--; return null; } throw e; }
  }
  if (H && core.requestMoved && core.requestMoved({ for: H })){ sideCalls--; return null; }
  return json(await callModel(sideSettings(s), messages, { max_tokens: max }));
}

// --- Writing items (add(list): a host or a test adds items with their inputs; each is a memory file) --------------------------------------------------------------------------------------
// what the automatic paths (reinforce, close, merge, fade, tidy) may touch: Modu's own files only (written in his voice, or
// with Modu's format line); never hers, pinned, hand-written, imported, or another tool's file
const ours = m => !!m && !(m.voice === 'hers' || m.pinned || /by hand/.test(m.source || '') || m.voice === 'imported') &&
  (m.voice === 'his' || /^modu-xiaoshouji-memory\//.test(m.format || ''));
let seq = 0;
function newItem(o){
  const it = { kind: o.kind || 'moment', date: o.date || todayIso(), to: o.to || '', source: o.source || '', confidence: o.confidence || 'medium', voice: 'his', text: String(o.text || '').trim() };
  for (const k of ['importance', 'valence', 'arousal', 'reinforced']) if (o[k] != null && o[k] !== '' && isFinite(Number(o[k]))) it[k] = Number(o[k]);
  if (o.last_seen) it.last_seen = String(o.last_seen);
  if (Array.isArray(o.threads) && o.threads.filter(Boolean).length) it.threads = o.threads.map(String).filter(Boolean);
  it.file = `${it.date}-${it.kind}-${slug(it.text)}-${(now().getTime() + seq++).toString(36).slice(-5)}.md`;
  return it;
}
// A loop that writes his memory notes whose it is when it starts (who = cur(): which load of the store it began on,
// core.storeGen, memory.js; not currentId, which changes only after the next companion's store is in) and calls these before every
// write. Each is false, and writes nothing, once she has opened someone else; otherwise the write call takes store.dir in
// the same tick as the check (saveMemoryItem and dropItem read it before their first await), so it lands in his folder.
const cur = () => core.storeGen, mine = who => who === core.storeGen;
const saveFor = (who, it, o) => mine(who) ? saveMemoryItem(it, o).then(() => true) : Promise.resolve(false);
const dropFor = (who, it) => mine(who) ? dropItem(it).then(() => true) : Promise.resolve(false);
// o.once: an item whose date and words are already there is not written again (the age-out, asked again after it was cut)
async function addItems(list, who = cur(), o = {}){
  const out = [];   // his items go into his folder only: she opened someone else, the rest are not written
  for (const x of list){ if (!x || !String(x.text || '').trim()) continue; const it = newItem(x); if (o.once && store.memory.some(m => m.date === it.date && m.text === it.text)) continue; if (!(await saveFor(who, it)) || !mine(who)) break; store.memory.push(it); out.push(it); }
  if (out.length && mine(who)){ store.memory.sort((a, b) => (a.date + a.file).localeCompare(b.date + b.file)); emit('memory', store.memory); if (!tidyAt) await bookTidy(); }
  return out;
}
async function dropItem(it){
  if (store.writable){ try { const md = await store.dir.getDirectoryHandle('memory'); await md.removeEntry(it.file); } catch(e){ if (e.name !== 'NotFoundError') throw e; } }
  store.memory = store.memory.filter(m => m !== it);
}
const byFile = f => store.memory.find(m => m.file === f);

// --- Events in (tell) --------------------------------------------------------------------------------
// chat: a fading memory that is mentioned (two telling pieces) is brought back: last_seen today, reinforced + 1, once
// a day. A memory that does not fade (every format 0.3 file) is never rewritten by talking.
async function reinforce(msgs){
  const fading = store.memory.filter(m => !lasting(m) && ours(m)); if (!fading.length) return 0;
  const who = cur(), all = store.memory, keys = telling(all), said = msgs.map(x => new Set(pieces(x.text))), d = todayIso();
  let n = 0;
  for (const m of fading){
    const key = keys[all.indexOf(m)]; if (!key || key.length < 2 || m.last_seen === d) continue;
    if (!said.some(s => key.filter(x => s.has(x)).length >= 2)) continue;
    if (!mine(who)) break;   // The rest are brought back the next time they are mentioned
    m.last_seen = d; m.reinforced = (Number(m.reinforced) || 0) + 1; await saveFor(who, m); n++;
  }
  if (n && mine(who)) emit('memory', store.memory);
  return n;
}
// day: the days that left his window wait in a record and go out together in ONE age-out call, at most 4 items for
// all of them (a long absence costs what a few days do).
const QTYPE = 'memory-queue', QID = 'days';
async function queued(R = records){ try { const q = await R.get(QTYPE, QID); return q && Array.isArray(q.days) ? q : { id: QID, days: [] }; } catch { return { id: QID, days: [] }; } }
// the queue record keeps its back-off: fails (in a row) and retry_at (ms). A failed or unreadable answer waits an hour,
// then 2, 4 … up to a day: never a call on every turn
const HOUR = 3600000;
let qlock = Promise.resolve();   // every change to the queue, one after another (a day told while a call runs is never lost)
function withQueue(fn){ const r = qlock.then(fn, fn); qlock = r.catch(() => {}); return r; }
async function putQueue(days, extra, R = records){
  if (!days.length && !(extra && extra.fails)){ try { await R.remove(QTYPE, QID); } catch {} return; }
  await R.commit(QTYPE, Object.assign({ id: QID, days, at: now().getTime() }, extra || {}), { writer: 'core', app: 'memory' });
}
let lastDayTell = 0;
function queueDays(list){ return withQueue(() => queueDaysNow(list)); }
async function queueDaysNow(list){
  const q = await queued(), have = new Set(q.days.map(d => d.day));
  for (const d of list) if (d && /^\d{4}-\d{2}-\d{2}$/.test(String(d.day || '')) && !have.has(d.day)){ have.add(d.day); q.days.push({ day: d.day, record: d.record ? clone(d.record) : null }); }
  q.days.sort((a, b) => a.day.localeCompare(b.day));
  lastDayTell = Date.now();
  await putQueue(q.days, { fails: q.fails || 0, retry_at: q.retry_at || 0 });
  return q.days.length;
}
async function tell(e){
  if (!e || !store.name) return;
  if (e.kind === 'chat'){
    // after a turn of theirs, the chat of a day that is over becomes memory (one call a day at most; not awaited)
    if (core.dayMemory) core.dayMemory().catch(err => console.error(err));
    return reinforce([].concat(e.msgs || []));
  }
  if (e.kind === 'day') return queueDays(Array.isArray(e.days) ? e.days : [{ day: e.day, record: e.record }]);
  if (e.kind === 'app' && e.line){
    const d = isoDay(new Date(e.at || now().getTime())), line = String(e.line).trim();
    if (store.memory.some(m => m.date === d && m.text === line)) return;
    return addItems([{ kind: 'moment', date: d, text: line, importance: e.importance || 2, source: `app: ${e.app || ''}`.trim() }]);
  }
  if (e.kind === 'absence' && Number(e.days) > 0){
    const to = dayOf(e.to) || todayIso(), from = dayOf(e.from);
    // the count is calendar days from her last day to her return (core.calendarDays, as the chat's gap line counts)
    const days = from ? Math.max(1, core.calendarDays ? core.calendarDays(dayMs(from), dayMs(to)) : Math.round((dayMs(to) - dayMs(from)) / DAY)) : Number(e.days);
    if (store.memory.some(m => m.kind === 'absence' && m.to === to)) return;
    const told = from ? toldAway(from) : '';   // she said she would be away (a trip): not "didn't come to find me"
    return addItems([{ kind: 'absence', date: from || to, to, text: absenceText(from, to, days, told),
      importance: days >= 7 ? 4 : 3, valence: told ? 0 : -0.3, arousal: told ? 0.2 : 0.4, source: 'absence, written by Modu' }]);
  }
}
// an absence item is his own note, in his voice (never a line from the system to her, never ISO dates)
const dayOf = v => v == null || v === '' ? '' : typeof v === 'number' || v instanceof Date ? isoDay(new Date(+v)) : String(v).slice(0, 10);
const ZH = '零一二三四五六七八九';
const zhNum = n => n < 10 ? ZH[n] : n < 20 ? '十' + (n % 10 ? ZH[n % 10] : '') : n < 100 ? ZH[Math.floor(n / 10)] + '十' + (n % 10 ? ZH[n % 10] : '') : String(n);
// whether she told him she was going away, in her own lines of her last day (or the day before):
// → the line she said it in, or ''. Words only; a trip she named is an absence she explained.
// (a ride or 不在家 alone is not a trip: 「我在高铁上看到…」 on a commute; it counts with a going-away word: 要 / 明天 / 出发 …)
const AWAY = /出差|旅行|旅游|出远门|出门几天|出去玩|去玩几天|回老家|回趟家|探亲|考试周|集训|住院|\b(?:trip|travel(?:l?ing)?|vacation|holiday|away for|out of town)\b/i;
const RIDE = /飞机|高铁|动车|火车|不在家|\bflying\b/i, GOING = /要去|明天|后天|这几天|出发|要走|走了|几天|\b(?:tomorrow|leaving|going)\b/i;
function toldAway(from){
  const a = dayMs(from) - DAY, b = dayMs(from) + DAY;
  const hers = store.msgs.filter(m => { if (!m.is_user) return false; const d = core.msgDate(m); return d && +d >= a && +d < b; });
  const hit = hers.reverse().find(m => { const t = String(m.mes || ''); return AWAY.test(t) || (RIDE.test(t) && GOING.test(t)); });
  return hit ? String(hit.mes) : '';
}
// was `day` ('YYYY-MM-DD') inside a time away she had told him about? She did not write that day, and her last
// day before it (or the day before that) says she was going away (toldAway). → her line, or ''. An explained absence is
// never "she did not come to me": the age-out is told so, and an item it writes for such a day is kept to that.
function awayTold(day){
  const d = dayOf(day); if (!d) return '';
  const hers = [...new Set(store.msgs.filter(m => m.is_user).map(m => core.msgDate(m)).filter(Boolean).map(x => isoDay(x)))].sort();
  if (hers.includes(d)) return '';
  const last = hers.filter(x => x < d).pop(); if (!last) return '';
  const line = toldAway(last); if (!line) return '';
  // a trip explains the days it said it would last (三四天 → 4), plus a day; none said: a week; never more than 14 days
  const said = tripDays(line), upto = Math.min(14, said ? said + 1 : 7);
  return core.calendarDays(dayMs(last), dayMs(d)) <= upto ? line : '';
}
const ZH_N = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
function tripDays(t){
  const m = /([0-9一两二三四五六七八九十]{1,3})\s*(天|日|周|个?星期|days?|weeks?)/i.exec(String(t || '')); if (!m) return 0;
  const digits = [...m[1]].map(c => /\d/.test(c) ? Number(c) : ZH_N[c] || 0);
  let n = /^\d+$/.test(m[1]) ? Number(m[1]) : m[1].includes('十') ? (m[1].startsWith('十') ? 10 : (ZH_N[m[1][0]] || 1) * 10) + (m[1].endsWith('十') ? 0 : ZH_N[m[1].slice(-1)] || 0) : Math.max(...digits);
  return /周|星期|week/i.test(m[2]) ? n * 7 : n;
}
// the words that make an explained day "she did not come to me" (and his half of it, "nor did I go to her"): cut out
const NOT_CAME = /[，,；;]?\s*[^，,。；;！!]*?(?:没(?:有)?来?(?:找|理|联系|搭理)我|不来?(?:找|理)我|我也没去?找(?:你|她))[^，,。；;！!]*/g;
function keepTold(text){
  const t = String(text || '').replace(NOT_CAME, '').replace(/^[，,；;\s]+/, '').replace(/[，,；;]\s*([。！!]?)$/, '$1').trim();
  return t && !/[。！!.]$/.test(t) && /[。！!.]$/.test(String(text).trim()) ? t + String(text).trim().slice(-1) : t;
}
function absenceText(from, to, days, told){
  const md = d => { const t = new Date(dayMs(d)); return { zh: `${t.getMonth() + 1}月${t.getDate()}日`, en: t.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) }; };
  if (chatLanguage(store.msgs) === 'en'){
    const n = `${days} day${days > 1 ? 's' : ''}`;
    if (told && from) return `You told me you were going away; you were gone ${n} after ${md(from).en} and came back on ${md(to).en}.`;
    return from ? `After ${md(from).en} you didn't come to me for ${n}; you came back on ${md(to).en}.` : `You didn't come to me for ${n}.`;
  }
  if (told && from) return `${md(from).zh}你说要出门，走了${zhNum(days)}天，${md(to).zh}回来了。`;
  return from ? `${md(from).zh}之后你${zhNum(days)}天没来找我，${md(to).zh}才回来。` : `你${zhNum(days)}天没来找我。`;
}
// an older absence item ("你有6天没来") is written again in his voice, on open
async function reword(){
  if (!store.writable) return 0;
  const who = cur();   // His files only; cut short, the next open does the rest (see each loop)
  let n = await redate(who);
  if (!mine(who)) return n;
  // an older item of his (written before items were dated) that still says 明天 / 今天 …: written again, the word read as a date.
  // Once per companion: after a pass that rewrote something, the record memory-queue/dated { v: 1 } says it is done (new items
  // are dated when written). A companion with nothing to rewrite gets no record (opening him writes nothing); the look is cheap
  let dated = null; try { dated = await records.get(QTYPE, 'dated'); } catch {}
  if (!(dated && Number(dated.v) >= 1) && core.datedWords){
    let k = 0;
    for (const m of store.memory) if (ours(m) && m.voice === 'his' && /前天|昨天|昨晚|今天|今早|今晚|明天|明早|明晚|后天/.test(m.text || '') && core.datedWords(m.text, m.date) !== m.text){
      if (!mine(who)) break;   // the record below is not written, so the next open rewrites the rest
      try { if (await saveFor(who, m)) k++; } catch(e){ console.error(e); }
    }
    if (k && mine(who)) try { await records.commit(QTYPE, { id: 'dated', v: 1, at: now().getTime() }, { writer: 'core', app: 'memory' }); } catch(e){ console.error(e); }
    n += k;
  }
  for (const m of store.memory) if (m.kind === 'absence' && /written by Modu/.test(m.source || '') && /^(你有\d+天没来|You were away for \d+ days)/.test(m.text || '')){
    const from = m.date && m.date !== m.to ? m.date : '', to = m.to || m.date;
    const days = from ? core.calendarDays(dayMs(from), dayMs(to)) : Number((/\d+/.exec(m.text) || [0])[0]);
    if (!(days > 0)) continue;
    if (!mine(who)) break;   // an old-worded absence item is found by its words again on the next open
    m.text = absenceText(from, to, days); try { if (await saveFor(who, m)) n++; } catch(e){ console.error(e); }
  }
  if (n && mine(who)) emit('memory', store.memory);
  return n;
}
// The age-out: every waiting day in one call, with the tidy (merge, fade) inside it, then the facts pass.
// → { items, merged, faded, days } or null (nothing waiting, 暂停, or the call failed: the days wait; never a retry loop)
let aging = null;
function flush(){ if (!aging) aging = ageOut().finally(() => { aging = null; }); return aging; }
async function ageOut(){
  const R = records.bound(), all = store.memory, tok = cur(), H = core.companionOf ? core.companionOf() : null;   // his folder, his list, his load and his handle, whoever is open later
  const q = await queued(R); if (!q.days.length || paused() || (q.retry_at && now().getTime() < q.retry_at)) return null;
  const who = core.currentId, t = now().getTime(), items = store.memory.filter(m => !faded(m, t) || openThread(m)).slice(-60);
  // her table (memory.treat, logs.js): a day whose turns all came from a source she does not keep gives no chat line.
  // Read only when a day has turns from somewhere other than texting
  const marked = core.logs && q.days.some(d => d.record && d.record.turns && Object.keys(d.record.turns).some(w => w !== 'chat'));
  const table = marked ? await core.logs.treat.get() : null;
  const recOf = d => table && d.record && !core.logs.keepsDay(d.record.turns, table) ? Object.assign({}, d.record, { her: [].concat(d.record.her || []).filter(h => h && h.app !== 'chat') }) : d.record;
  const v = { date: q.days.length === 1 ? q.days[0].day : `${q.days[0].day} – ${q.days[q.days.length - 1].day} (${q.days.length} days, together)`,
    day_record: q.days.map(d => dayText(d.day, recOf(d))).join('\n\n'),
    // the days of a time away she had told him about (a trip): never "she did not come to me"
    away_note: (() => { const told = q.days.map(d => d.day).filter(d => awayTold(d)); return told.length ? `On ${told.join(', ')} she was away on a trip she had told ${store.name} about before she left. Those days she was away for a reason: never write that she did not come to ${store.name}, did not look for ${store.name} or left ${store.name} alone, and give them no bad feeling of their own.` : ''; })(),
    memory_items: items.map(m => `${m.file}: ${m.text}${openThread(m) ? '（open: ' + m.threads.join('; ') + '）' : ''}`).join('\n') || '(none)' };
  let out = null, tried = false; try { tried = !paused(); out = await side('ageout', v, 900, H); } catch(err){ console.error(err); out = null; }
  if (!mine(tok)) return null;   // One token for the whole run, never currentId (it may lag the store)
  const sent = new Set(q.days.map(d => d.day));
  if (!out){
    if (tried && !paused()){   // failed or not JSON: back off, keep every day (and any told meanwhile)
      await withQueue(async () => { const q2 = await queued(R), fails = (Number(q2.fails) || 0) + 1;
        await putQueue(q2.days, { fails, retry_at: now().getTime() + Math.min(24, Math.pow(2, fails - 1)) * HOUR }, R); });
    }
    return null;
  }
  const day = q.days[q.days.length - 1].day, src = `day/${q.days.map(d => d.day).join(', ')} (aged out, derived by the model)`;
  const got = [].concat(out.items || []).filter(o => o && o.text).slice(0, 4);
  // each item is dated by the day it is from (its "day", or a date it starts with), not all by the last day of the batch
  if (!mine(tok)) return null;
  const made = await addItems(got.map(o => { const w = itemDay(o, q.days.map(d => d.day));
    // an item for a day of a time away she had explained keeps no "没来找我", and no bad feeling for it
    const told = awayTold(w.day), text = told ? keepTold(w.text) : w.text, val = told && Number(o.valence) < 0 ? 0 : o.valence;
    return { kind: 'moment', date: w.day, text: core.tidyCJK ? core.tidyCJK(text) : text,
      importance: o.importance, valence: val, arousal: o.arousal, threads: o.threads, source: src }; }), tok, { once: true });
  // Every write below stops once she has opened someone else (cut, closes, merges and fades of this batch are left
  // undone in his folder; a merge writes the kept item with its new text first and drops the copies after, so cut between
  // them nothing is lost, the copies stay beside it and the tidy finds them). byFile reads his own list (all), never hers now
  const byMine = f => all.find(m => m.file === f);
  let merged = 0, fadedN = 0, cut = !mine(tok);
  for (const o of got) for (const f of [].concat(o.closes || [])){ if (cut) break; const m = byMine(f); if (m && ours(m) && !m.closed){ m.closed = day; cut = !(await saveFor(tok, m)); } }
  for (const g of [].concat(out.merge || [])){
    if (cut) break;
    const keep = g && byMine(g.keep); if (!keep || !ours(keep)) continue;
    const drops = [].concat(g.drop || []).map(byMine).filter(m => m && m !== keep && ours(m));
    for (const m of drops){
      const imp = Math.max(importance(keep) || 0, importance(m) || 0); if (imp) keep.importance = imp;
      if (m.reinforced) keep.reinforced = (Number(keep.reinforced) || 0) + Number(m.reinforced);
    }
    if (g.text && String(g.text).trim()) keep.text = String(g.text).trim();
    if (!(await saveFor(tok, keep))){ cut = true; break; }
    for (const m of drops){ if (!(await dropFor(tok, m))){ cut = true; break; } merged++; }
  }
  for (const f of [].concat(out.fade || [])){ if (cut) break; const m = byMine(f); if (m && ours(m) && !m.faded){ m.faded = day; if (await saveFor(tok, m)) fadedN++; else cut = true; } }
  if (!cut && mine(tok)) merged += await tidyLocal();
  // M1: cut short (she opened someone else), the days stay in his queue and the batch is asked again on his next open or
  // wake: its items already written are not written twice (once), closes and fades are the same again. Done: the days this
  // call took leave his queue, through his own folder (R, bound when the age-out began)
  if (cut || !mine(tok)) return null;
  await withQueue(async () => { const q2 = await queued(R); await putQueue(q2.days.filter(d => !sent.has(d.day)), { fails: 0, retry_at: 0 }, R); }).catch(e => console.error(e));   // only the days this call took
  if (!mine(tok)) return null;
  emit('memory', store.memory);
  await consistency();
  return { items: made, merged, faded: fadedN, days: q.days.map(d => d.day) };
}
// which of the aged-out days an item is from → { day, text }: its "day" when that is one of them, else a date its text
// starts with, else the last day
const LEAD_DAY = /^\s*(?:(\d{4})[-/.年])?(\d{1,2})(?:[-/.月])(\d{1,2})日?\s*[,，:：]?\s*/;
function itemDay(o, days){
  const text = String(o.text || '').trim(), last = days[days.length - 1];
  const want = String(o.day || o.date || '').slice(0, 10);
  if (days.includes(want)) return { day: want, text };
  const m = LEAD_DAY.exec(text);
  if (m){ const md = `${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`, hit = days.find(d => d.slice(5) === md && (!m[1] || d.startsWith(m[1])));
    if (hit && text.slice(m[0].length).trim()) return { day: hit, text: text.slice(m[0].length).trim() }; }
  return { day: last, text };
}
// an older aged-out item, dated by the last day of its batch though its text names another of those
// days, is dated again (on open); its words stay as they are
async function redate(who = cur()){
  let n = 0;
  for (const m of store.memory.slice()){
    if (!mine(who)) break;   // An item still dated wrong is found again on the next open
    const src = /^day\/([\d, -]+) \(aged out/.exec(m.source || ''); if (!src) continue;
    const days = src[1].split(/,\s*/).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)); if (days.length < 2) continue;
    const w = itemDay({ text: m.text }, days); if (w.day === m.date || w.text === String(m.text || '').trim()) continue;
    m.date = w.day; try { if (await saveFor(who, m)) n++; } catch(e){ console.error(e); }
  }
  if (n && mine(who)) store.memory.sort((a, b) => (a.date + a.file).localeCompare(b.date + b.file));
  return n;
}
function dayText(day, rec){
  rec = core.day && core.day.shape ? core.day.shape(rec || {}) : rec || {};
  const hm = ms => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const lines = [`${day}:`];
  for (const s of rec.slots || []) lines.push(`- ${hm(s.at)}${s.until ? '–' + hm(s.until) : ''} ${[s.where, s.doing].filter(Boolean).join('，')}${s.why ? '（' + s.why + '）' : ''}`);
  for (const h of rec.her || []) lines.push(`- ${h.at ? hm(h.at) + ' ' : ''}${h.line}`);
  if (rec.entry) lines.push(`evening: ${rec.entry}`);
  if (lines.length === 1) lines.push('- (only the outline of an ordinary day)');
  return lines.join('\n');
}
// Tidy with no call: the same thing written twice (nearly every pair shared) becomes one, the older kept. Never hers.
async function tidyLocal(){
  const who = cur();
  const list = store.memory.filter(m => ours(m) && m.kind !== 'summary'), sets = list.map(m => new Set(pieces(m.text).filter(x => !single(x))));
  let n = 0; const gone = new Set();
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++){
    if (gone.has(i) || gone.has(j) || !sets[i].size || !sets[j].size) continue;
    let both = 0; for (const x of sets[i]) if (sets[j].has(x)) both++;
    if (both / (sets[i].size + sets[j].size - both) < 0.85) continue;
    const keep = list[i], m = list[j];
    // The copy goes first, then the kept one is written with its counts. Cut between the two (she opened someone
    // else), the copy is gone and the kept one keeps its old counts: nothing twice, nothing counted twice, a little lost
    if (!(await dropFor(who, m))) break;
    gone.add(j); n++;
    const imp = Math.max(importance(keep) || 0, importance(m) || 0); if (imp) keep.importance = imp;
    if (m.reinforced) keep.reinforced = (Number(keep.reinforced) || 0) + Number(m.reinforced);
    if (!(await saveFor(who, keep))) break;
  }
  if (n && mine(who)) emit('memory', store.memory);
  return n;
}
// The tidy while he sleeps: a job (owner 'memory', kind 'memory-tidy') at his bedtime. The scheduler runs it through
// the handler below (jobs.handle), which moves the same job on to the next night; a core with no scheduler has it
// run before the next turn after it is due (or by memorySource.own.run(job)).
const TIDY_KIND = 'memory-tidy', TIDY_OWNER = 'memory';
let tidyAt = 0;
function bedtime(t){
  const d = new Date(t), weekend = d.getDay() === 0 || d.getDay() === 6;
  const hm = String(core.param ? core.param(`clock.${weekend ? 'weekend' : 'weekday'}.sleep`, '23:50') : '23:50').split(':').map(Number);
  const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hm[0] || 0, hm[1] || 0).getTime() + ((hm[0] || 0) < 6 ? DAY : 0) + 30 * 60000;
  return at > t ? at : at + DAY;
}
let booking = Promise.resolve();
function bookTidy(){ booking = booking.then(bookOnce, bookOnce); return booking; }   // one at a time: never two pending tidies
async function bookOnce(){
  if (!core.jobs || !store.name || memorySource.outside) return;   // her own memory: Modu's engine books nothing
  if (!store.memory.some(m => !lasting(m) && ours(m))) return;   // nothing that could be written twice yet: no job in his folder
  try {
    const open = (await core.jobs.list({ owner: TIDY_OWNER, kind: TIDY_KIND, state: 'pending' }))[0];
    tidyAt = open ? open.at : (await core.jobs.add({ id: TIDY_KIND + '-' + (await core.jobs.list({ owner: TIDY_OWNER, kind: TIDY_KIND })).length, kind: TIDY_KIND, owner: TIDY_OWNER, at: bedtime(now().getTime()), payload: { what: 'merge his memory items written twice' } })).at;
  } catch(e){ console.error(e); }
}
// the scheduler's handler for owner 'memory': tidy (never while 暂停), then the same job waits for the next night
async function onJob(job, ctx){
  if (!job || job.kind !== TIDY_KIND || memorySource.outside) return 'drop';   // her own memory: Modu's engine tidies nothing
  const t = ctx && ctx.t != null ? ctx.t : now().getTime();
  if (!paused()) await tidyLocal();
  tidyAt = bedtime(t + 60000);
  return { at: tidyAt };
}
const scheduled = !!(core.jobs && typeof core.jobs.handle === 'function');
if (scheduled) core.jobs.handle(TIDY_OWNER, onJob);
async function run(job){
  if (!job || job.kind !== TIDY_KIND) return false;
  if (!paused()) await tidyLocal();   // makes no call, but 暂停 means no tidy either
  try { await core.jobs.done(job.id, 'core'); } catch {}
  await bookTidy();
  return true;
}

// --- The facts pass (consistency, at summary time: after an age-out or 整理) ----------------------------------
async function consistency(){
  const who = cur(), R = records.bound(), H = core.companionOf ? core.companionOf() : null;   // His facts only; cut short, the pass record is not written and the next pass runs again
  await readFacts();
  const { fixed, moving } = cardFacts(), said = facts.said.filter(f => !f.overtaken);
  if (!said.length || paused()) return null;
  const last = Math.max(...said.map(f => f.said_at || f.at || 0));
  if (!checkedAt){ try { const r = await records.get(QTYPE, 'pass'); checkedAt = (r && Number(r.checked_at)) || 0; } catch {} }
  if (last <= checkedAt) return null;   // nothing said since the last pass (kept in memory-queue/pass.json, across opens)
  let out = null;
  try {
    out = await side('consistency', {
      card_facts: fixed.map(f => '- ' + f).join('\n') || '(none)',
      moving_facts: moving.filter(f => f.owner.kind === 'memory').map(f => `- ${f.key}: ${f.start}${f.note ? '（' + f.note + '）' : ''}`).join('\n') || '(none)',
      said_facts: said.map(f => `- ${f.key}: ${f.value}`).join('\n'),
      memory_items: store.memory.filter(m => !faded(m)).slice(-40).map(m => '- ' + m.text).join('\n') || '(none)' }, 700, H);
  } catch(e){ console.error(e); out = null; }
  if (!out || !mine(who)) return null;
  checkedAt = last;
  for (const c of [].concat(out.current || [])) if (c && c.fact && c.value != null && String(c.value).trim()){ if (!mine(who)) return null; await noteSaid(c.fact, c.value, c.from === 'said' ? 'chat' : 'memory', 'consistency pass'); }
  const mark = async (f, extra) => R.commit(FACTS, Object.assign({}, f, { rev: undefined }, extra), { writer: 'core', app: FACTS });
  for (const s of [].concat(out.slips || [])){ if (!mine(who)) return null; const f = s && s.said && (said.find(x => x.value === s.said) || said.find(x => x.value.includes(s.said))); if (f) await mark(f, { slip: { breaks: String(s.breaks || ''), keep: String(s.keep || '') } }); }
  for (const d of [].concat(out.drop_said || [])){ if (!mine(who)) return null; const f = d && said.find(x => x.value === d); if (f) await mark(f, { overtaken: now().getTime() }); }
  if (!mine(who)) return null;
  await readFacts();
  if (!mine(who)) return null;
  checkedAt = Math.max(checkedAt, ...facts.said.map(f => f.said_at || 0));
  try { await R.commit(QTYPE, { id: 'pass', checked_at: checkedAt, at: now().getTime() }, { writer: 'core', app: 'memory' }); } catch(e){ console.error(e); }
  return out;
}

// --- Meaning search (off by default): her own embedding key; the vectors are a deletable derived cache --------
// settings.meaning = { on, endpoint, model, key }, in this browser with her other settings, never in his folder. The
// vectors are a record beside the items, memory-vectors/<model>.json; forgetVectors() deletes it; it is rebuilt.
const meaning = { qvec: null, vecs: null, model: '' };
const VEC = 'memory-vectors';
function meaningSettings(){ const s = settingsNow(), m = s && s.meaning; return m && m.on && m.endpoint && m.model ? m : null; }
// Each embedding call is noted in 用量 (calls.note('meaning'): its own row, cost.row.meaning) and
// there are at most memory.meaning_per_day of them a day (default 60, about 30 turns; counted from 用量's tally, so a
// reload does not reset it). Over the cap the turn goes on with the plain search.
let meaningToday = { day: '', n: 0 };
function meaningUsed(){
  const day = core.isoDay(now());
  if (core.calls && typeof core.calls.days === 'function'){ const d = core.calls.days(31).find(x => x.day === day); return d ? Number((d.by || {}).meaning) || 0 : 0; }
  return meaningToday.day === day ? meaningToday.n : 0;
}
// H: his handle: the request that carries his items or her lines is never sent once she has opened another
async function embed(m, input, H = null){
  if (H && core.requestMoved && core.requestMoved({ for: H })) throw Object.assign(new Error('moved'), { code: 'cap' });
  if (meaningUsed() >= Math.max(0, Number(P('meaning_per_day', 60)) || 0)) throw Object.assign(new Error('meaning cap'), { code: 'cap' });
  const day = core.isoDay(now()); meaningToday = { day, n: (meaningToday.day === day ? meaningToday.n : 0) + 1 };
  const heard = core.calls ? core.calls.note('meaning', [{ role: 'user', content: input.join('\n') }], { settings: { endpoint: m.endpoint, model: m.model } }) : (x => x);
  const r = await hostFetch(String(m.endpoint).replace(/\/+$/, '') + '/embeddings', { method: 'POST',
    headers: Object.assign({ 'Content-Type': 'application/json' }, m.key ? { Authorization: 'Bearer ' + m.key } : {}), body: JSON.stringify({ model: m.model, input }) });
  if (!r.ok) throw new Error('embeddings ' + r.status);
  const j = await r.json(), out = (j.data || []).map(d => d.embedding);
  heard(out.length ? `${out.length} × ${(out[0] || []).length}` : '');   // the answer's size, in brief: how many vectors
  return out;
}
const unit = v => { const n = Math.sqrt(v.reduce((a, x) => a + x * x, 0)) || 1; return v.map(x => Math.round(x / n * 1e4) / 1e4); };
function meaningOf(m, q){ const v = meaning.vecs && meaning.vecs[m.file]; if (!v || v.length !== q.length) return 0; let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * q[i]; return s; }
async function prepareMeaning(){
  const m = meaningSettings(); meaning.qvec = null;
  if (!m || paused() || !store.name || (core.door && core.door.outside())) return;
  const id = factId(m.model), who = cur(), R = records.bound(), H = core.companionOf ? core.companionOf() : null;
  try {
    if (!meaning.vecs || meaning.model !== m.model){ const r = await R.get(VEC, id); if (!mine(who)) return; meaning.vecs = (r && r.vecs) || {}; meaning.model = m.model; }
    const missing = store.memory.filter(x => !meaning.vecs[x.file]).slice(0, 16);   // at most 16 new items a turn, in one call
    if (missing.length){
      const got = await embed(m, missing.map(x => x.text), H); sideCalls++;
      if (!mine(who)) return;   // Her other companion's vectors are not his
      missing.forEach((x, i) => { if (got[i]) meaning.vecs[x.file] = unit(got[i]); });
      await R.commit(VEC, { id, model: m.model, vecs: meaning.vecs, at: now().getTime() }, { writer: 'core', app: 'memory' });
    }
    const her = store.msgs.filter(x => x.is_user).slice(-4).map(x => x.mes).join('\n');
    if (her){ const [q] = await embed(m, [her], H); sideCalls++; meaning.qvec = q ? unit(q) : null; }
  } catch(e){ if (!e || e.code !== 'cap') console.error(e); meaning.qvec = null; }
}
async function forgetVectors(){
  meaning.vecs = null; meaning.qvec = null;
  const R = records.bound();   // His vectors, from his folder only
  for (const r of await R.list(VEC).catch(() => [])) await R.remove(VEC, r.id);
}

// --- Before each turn (the memory source's readRecall, which refreshLife waits for) ------------------------------
async function prepare(){
  if (!store.name) return;
  if (facts.key !== lifeKey()) await readFacts();
  const q = await queued();
  if (q.days.length && Date.now() - lastDayTell > 1500) flush();   // days told one after another go out together
  // a chat that came with 搬家 and is still waiting for the memory job: her turn waits for it a little (memory.import_wait_ms),
  // so the first thing she asks ("他记得我吗") meets what he knows of her
  if (core.importMemory){
    let timer = null; const ms = Math.max(0, Number(P('import_wait_ms', 20000)) || 0);
    try { await Promise.race([core.importMemory(), new Promise(res => { timer = setTimeout(res, ms); })]); } catch(e){ console.error(e); } finally { clearTimeout(timer); }
  }
  if (tidyAt && now().getTime() >= tidyAt && core.jobs && !scheduled){
    tidyAt = 0;
    try { const due = (await core.jobs.due()).filter(j => j.owner === TIDY_OWNER && j.kind === TIDY_KIND); for (const j of due) await run(j); if (!due.length) await bookTidy(); } catch(e){ console.error(e); }
  }
  await prepareMeaning();
}
// Modu's own recall, for a host that asks the seam: the memory block's text for these messages
function recall(o = {}){
  const msgs = [].concat(o.recent || []).map(m => ({ is_user: m.who === 'her', mes: String(m.text || '') }));
  return memoryBlock({ name: store.name || '', allMsgs: msgs, budget: Number(o.budget) || 3500, note: {} });
}
// memory format 0.4 on open: older Modu files are written again as real YAML, nothing lost (memoryNeedsMigration)
async function migrate(){
  if (!store.writable || !core.memoryNeedsMigration) return 0;
  const who = cur();   // An item not yet migrated still needs it, and is migrated on the next open
  let n = 0; for (const m of store.memory.slice()) if (core.memoryNeedsMigration(m)){ if (!mine(who)) break; try { if (await saveFor(who, m, { format: true })) n++; } catch(e){ console.error(e); } }
  return n;
}
core.listeners.add((ev, d) => {
  if (ev === 'loaded'){ migrate().then(reword, reword); facts = { key: null, said: [], text: '' }; meaning.vecs = null; checkedAt = 0; tidyAt = 0; bookTidy(); readFacts(); }
  if (ev === 'records' && d && (d.type === FACTS || d.type === 'state') && d.owner !== 'her') readFacts();
});

const own = { id: 'modu', recall, tell, prepare, flush, run, add: addItems, useSettings: fn => { pageSettings = typeof fn === 'function' ? fn : null; }, tidy: tidyLocal, consistency, noteSaid, current, cardFacts, factId,
  strength, faded, lasting, importance, rank, bm25, pieces, forgetVectors, paused, queued, TIDY_KIND, TIDY_OWNER, onJob,
  get sideCalls(){ return sideCalls; }, get facts(){ return clone(facts.said); } };
memorySource.own = own;
Object.assign(core, { memoryOwn: own, awayTold });
})(globalThis[Symbol.for('modu.core')]);
// app/core/turn.js: one turn: her message in, his reply out (send).
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, msgDate, tidyCJK, parseReply, appendToChat, writeChat, refreshLife, publishPersona,
  publish, setPhase, buildContext, callModel } = core;

// --- One turn: her message in, his reply out --------------------------------------------------
// Returns his message (a 酒馆 message with extra.modu_emotion) or throws.
core.lastContext = null;   // what the last turn's prompt was made of (sizes only), for 设置 and tests
async function send(text, settings, opts={}){
  // her message is stored under her chat's own name (store.meta.user_name); the name she gave in 聊天设置
  // is hers, on her phone, and only his prompts read it (buildContext, core.userName), never his folder
  const userName = (store.meta && store.meta.user_name) || 'You';
  const chat = boundChat();   // His chat, bound now: her message and his answer go into it even if she opens someone else
  // the lease: his prompt is built from the open store, so the store is not swapped until it is built (bounded)
  const give = chat && chat.hold ? chat.hold() : () => {};
  // his mind (the turn door, mind.js): Modu's own runs the lines it always ran (own, below); an outside brain gets her
  // words as a door turn, and what an earlier turn left unsent goes first, oldest first
  if (core.door) await core.door.ready();   // right after an open: whose mind he has is known first
  const door = core.door, out = !!(door && door.outside());
  if (out) give();   // an outside brain: no prompt is built here
  let blocked = null;
  if (out){ try { await door.resend(); } catch(e){ blocked = e; } }   // still failing: hers waits behind them, unsent
  const mine = { name:userName, is_user:true, is_name:true, send_date: +core.now(), mes:text };   // the core's clock (?at=, a host, a test)
  if (opts.later) mine.extra = { modu_asleep: mine.send_date };
  markWhere(mine, opts.where);   // where this turn happens (logs.js): absent or 'chat' writes nothing
  // 线下 (the scene switch, scene.js, passes these): a scene turn's prompt; on a texting turn after one, opts.again (true, or a
  // function called once a prompt that carried it has been answered), the hidden line
  const scene = whereOf(mine) === 'scene', again = !scene && (opts.again === true || typeof opts.again === 'function');
  // an outside mind: the turn's id, how many tries, and "on its way" (kept in her chat, so a reload in flight sends it again)
  if (out){ mine.extra = Object.assign({}, mine.extra, { modu_turn: door.turnId(mine.send_date), modu_try: 1, modu_sending: mine.send_date }); flying.add(mine.extra.modu_turn); }
  await appendToChat(mine, { to: chat }); if (here(chat)){ emit('message', mine);
  publish({ type:'turn', speaker:'user', name:userName, text }); }
  // opts.later: he is asleep, so nothing is asked of the model now. Her message is in the chat, delivered
  // and not read (extra.modu_asleep: when it came); the 'deferred' event lets the scheduler book his reply for his wake
  // (reach.js, replies.asleep); his message comes back as with [no-reply]: mes '', extra.modu_no_reply 'asleep', unsaved
  if (opts.later){
    const theirs = { name: chat ? chat.name : store.name, is_user:false, is_name:true, send_date: mine.send_date, mes:'', extra:{ modu_emotion:'neutral', modu_emotion_from:'none', modu_no_reply:'asleep' } };
    give(); if (here(chat)) emit('deferred', mine); core.updatePresence(); publishPersona();   // away: his next open books it (keepHeld)
    return theirs;
  }
  setPhase('thinking', chat);
  try {
    if (blocked) throw blocked;
    // Modu's own way (a card): his prompt, the model, counted as her chat turn
    const own = async () => {
      let line = false, ctx;
      try {
        await refreshLife();   // the life block reads his records: wait until the copy is fresh
        // the hidden line goes only into a prompt built while he is the one open
        line = again && here(chat);
        ctx = buildContext(Object.assign({ window: opts.window, inner: opts.inner, noReply: opts.noReply, next: opts.next, promise: opts.promise, call: opts.call, actions: opts.actions, settings, kind: 'chat' }, scene ? { where: 'scene' } : {}, line ? { again: true } : {}));
      } finally { give(); }   // built (or it failed): the lease is given back before the model is asked
      core.lastContext = { size: ctx.size, report: ctx.report, memory: ctx.memory, life: ctx.life, events: ctx.events, known: ctx.known, skipped: !!ctx.skipped, at: Date.now() };
      // her turn is counted for the cost meter (设置 → 用量): calls.note, no key kept
      // The lease ran out, or he was deleted, while it was built: refused at the sink, before it is counted (requestMoved,
      // store.js); her message stays unsent
      { const m = moved(chat); if (m) throw m; }
      const heard = core.calls ? core.calls.note('chat', ctx.messages, { turn: true, settings }) : (x => x);
      const said = heard(await callModel(settings, ctx.messages, Object.assign({ own: true }, ctx.skipped ? { user: core.currentId || store.name } : {})));   // her own turn
      if (line && typeof opts.again === 'function'){ try { opts.again(); } catch(e){ console.error(e); } }   // it went to him and he answered
      return said;
    };
    if (out) core.lastContext = { skipped: true, at: Date.now() };   // an outside brain: no prompt is built here
    const raw = door ? await door.turn(() => chatTurn(mine, opts), own, chat ? { for: chat } : undefined) : await own();
    return await answered(mine, text, raw, out, chat);
  } catch(e){
    // her message did not reach him. It stays in her chat marked as unsent (extra.modu_unsent, the
    // time it failed), so the mark is still there after a reload; the error goes on to the caller.
    mine.extra = Object.assign({}, mine.extra, { modu_unsent: Date.now() });
    if (out) gaveUp(mine, e);
    if (chat) await chat.put(mine); else await writeChat();   // onto her message in his chat, as it is now
    // the lease ran out while she was opening someone else: nothing is said on her screen (she sees a slow open, no error);
    // her message is in his chat marked unsent, exactly as any unsent message, and nothing sends it again on its own
    if (e && e.code === 'moved' && e.lease) return { name: chat ? chat.name : store.name, is_user:false, is_name:true, send_date: +core.now(), mes:'', extra:{ modu_emotion:'neutral', modu_emotion_from:'none', modu_no_reply:'moved' } };
    throw e;
  } finally { give(); if (out) flying.delete(mine.extra && mine.extra.modu_turn); setPhase('idle', chat); publishPersona(); }
}
// The request is refused at its sink once he is no longer the one open (code 'moved', lease: true); null: it goes
const moved = H => core.requestMoved ? core.requestMoved({ for: H }) : null;
// the door turn of her chat message (an outside brain): her own words, exactly; the id, the try and her message's own
// time are kept on her message, so a resend (after a reload too) is the same body with only try grown
const chatTurn = (mine, opts = {}) => Object.assign({ id: mine.extra && mine.extra.modu_turn, from: 'chat', text: String(mine.mes == null ? '' : mine.mes), event: null,
  want: { tags: [], inner: !!opts.inner }, phone: { screen: 'chat' }, atMs: mine.send_date, try: (mine.extra && Number(mine.extra.modu_try)) || 1 },
  // where this turn happens (logs.js), from her message itself, so a resend is the same body: absent for texting
  whereOf(mine) !== 'chat' ? { where: whereOf(mine) } : {});
const flying = new Set();   // turn ids on their way in this page (a beat's resend leaves them alone)
// a failed door turn: no longer on its way; one that will never go through (retry: false: too long, refused as a bad
// request, auth, a door version not shared) is never sent again: it stays unsent, with why (extra.modu_door_failed)
function gaveUp(mine, e){
  delete mine.extra.modu_sending;
  if (e && e.retry === false) mine.extra.modu_door_failed = { code: String(e.code || 'internal'), at: +core.now() };
}
// his answer to her message, into the chat (or [no-reply]: nothing in the chat). out: his mind is outside (no
// history crossed, so only this message of hers is answered; an empty answer marks it read)
// chat: his bound context, taken when her message was sent; after the model's await only it is used.
// Away (she has opened someone else): his answer goes into his own chat.jsonl as it is now, her message's marks onto her
// copy there, his [promise] and [next] are booked in his own folder (reach.bookFor), his row in 聊天 shows his line; nothing
// is drawn, published or nudged on the screen she has open; the memory source hears it under his name (Modu's own engine,
// which works on the open store, does not). Back on him before he answers (another load): the same, on the open store
async function answered(mine, text, raw, out, chat = null){
    const live = here(chat);
    // this turn got through, and its context carried her earlier unsent messages to him: unmark them
    let carried = false;
    if (out){ if (mine.extra && (mine.extra.modu_unsent || mine.extra.modu_sending)){ delete mine.extra.modu_unsent; delete mine.extra.modu_sending; carried = true; } if (carried && chat) await chat.put(mine); }
    else if (chat) carried = (await chat.update(m => m.extra && m.extra.modu_unsent, m => { delete m.extra.modu_unsent; })) > 0;
    else for (const m of store.msgs) if (m.extra && m.extra.modu_unsent){ delete m.extra.modu_unsent; carried = true; }
    const r = parseReply(raw);
    const said = tidyCJK(r.text), emotion = r.emotion;
    const theirs = { name: chat ? chat.name : store.name, is_user:false, is_name:true, send_date: +core.now(), mes: said, extra:{ modu_emotion: emotion, modu_emotion_from: r.labelled ? 'model' : 'none' } };
    const where = whereOf(mine); markWhere(theirs, where);   // his answer happens where her message did
    if (r.inner) theirs.extra.modu_inner = tidyCJK(r.inner);
    // his first [state: …] tag is a proposal; state.nudge keeps to the card's rules and refuses a key
    // it did not declare (a card with no state: nothing happens). [promise: …] is kept for the scheduler.
    // read again against the card's own keys first (a key such as stage-2 holds a sign)
    if (live && r.state.length && core.state) { try { const s0 = (core.state.fromTag && core.state.fromTag(r.state[0].raw)) || r.state[0]; await core.state.nudge(s0.key, s0.delta, s0.why, { writer:'model', turn: mine.send_date }); } catch(e){ console.error(e); } }
    // away: his card's keys are his store's, so the tag waits for him: a job in HIS folder (owner core, kind
    // 'state-tag'), run once he is next open, where state.nudge reads it against his card as above
    else if (!live && chat && !chat.gone() && r.state.length && !out){ try { await chat.jobs.add({ id: ('state-' + mine.send_date).slice(0, 64), owner: 'core', kind: 'state-tag', at: +core.now(), payload: { raw: String(r.state[0].raw || ''), key: r.state[0].key, delta: r.state[0].delta, why: r.state[0].why, turn: mine.send_date } }); } catch(e){ console.error(e); } }
    if (r.promises.length) theirs.extra.modu_promises = r.promises.slice(0, 3);
    if (r.nextContact != null) theirs.extra.modu_next_contact = r.nextContact;
    // he read it and did not answer (asked for with [no-reply], or nothing left to say once the
    // tags are cut). Nothing goes into the chat; the 'noreply' event says so, and his message comes back
    // with mes '' and extra.modu_no_reply, unsaved.
    if (r.noReply || !said){
      theirs.extra.modu_no_reply = r.noReply ? 'model' : 'empty';
      // his mind read it and said nothing now (perhaps "come back to me then", the door's later): 已读
      if (out){ mine.extra = Object.assign({}, mine.extra, { modu_read: theirs.send_date }); carried = true; if (chat) await chat.put(mine); }
      if (carried && !chat) await writeChat();
      if (live) emit('noreply', theirs);
      return theirs;
    }
    if (live) setPhase('speaking', chat);
    await appendToChat(theirs, { to: chat });
    if (here(chat)){ emit('message', theirs); publish({ type:'turn', speaker:'companion', name: theirs.name, text: said, emotion }); }
    else if (core.reach && core.reach.bookFor){ try { await core.reach.bookFor(chat, theirs, mine); } catch(e){ console.error(e); } }   // his tags, booked for him
    // the memory source hears every turn (Modu's own does nothing with it yet); never waited for. Each message says where
    // it came from (logs.js), whatever her table says
    if (core.memorySource) core.memorySource.tell(Object.assign(chat ? { companion: { id: chat.id, name: chat.name } } : {}, { kind:'chat', msgs: [{ who:'her', text, at: mine.send_date, where }, { who:'him', text: said, at: theirs.send_date, where }] }));
    return theirs;
}
// where (logs.js, INTERFACES §5): send(text, settings, { where }) writes it on her message and his answer as
// extra.modu_where; absent or 'chat' writes nothing (texting), any other value is kept as it came
const boundChat = () => core.companionOf ? core.companionOf() : null, here = c => !c || c.live();
const whereOf = m => core.logs ? core.logs.where(m) : 'chat';
function markWhere(m, w){ const v = core.logs ? core.logs.mark(w) : ''; if (v) m.extra = Object.assign({}, m.extra, { [core.logs.WHERE_KEY]: v }); }
// door.resend() (mind.js): her messages an outside brain did not get (extra.modu_unsent, or modu_sending left by a page
// closed while it was on its way, with extra.modu_turn) are sent again, oldest first, each with its own id and the same
// body; his answer to each goes into the chat. One that will never go through (retry: false) is marked so and skipped,
// never sent again. → how many went through. Throws on the first that fails and may go through later (the newer ones
// wait behind it).
async function resendTurns(){
  const door = core.door; if (!door || !door.outside()) return 0;
  let n = 0; const chat = boundChat();   // His chat, whoever is open when each answer comes
  const due = m => m && m.is_user && m.extra && m.extra.modu_turn && (m.extra.modu_unsent || m.extra.modu_sending) && !m.extra.modu_door_failed && !flying.has(m.extra.modu_turn);
  for (const mine of store.msgs.filter(due)){
    mine.extra.modu_try = (Number(mine.extra.modu_try) || 1) + 1;
    flying.add(mine.extra.modu_turn);
    try {
      const raw = await door.turn(chatTurn(mine), null, chat ? { for: chat } : undefined);   // To his mind, never the one open by then
      await answered(mine, String(mine.mes == null ? '' : mine.mes), raw, true, chat);
      n++;
    } catch(e){
      mine.extra.modu_unsent = mine.extra.modu_unsent || Date.now(); gaveUp(mine, e);
      if (chat) await chat.put(mine); else await writeChat();
      if (e && e.retry === false) continue;
      throw e;
    } finally { flying.delete(mine.extra.modu_turn); }
  }
  return n;
}

// --- His turn inside an app --------------------------------------------------------------------------------
// turn(told, { inner, max, tags }): one turn of his about something that happens in an app: his usual prompt
// (buildContext, with the event log and the activity block) plus one system line `told`, read with parseReply
// Nothing is added to the chat and no 'message' event is sent: the app shows his words itself (or, to
// put them in the chat as his message, uses 钱包's sayAsHim). Throws when the model fails.
//   inner  ask for his 心声 too                    max   max_tokens (default 400)   settings  (default loadSettings())
//   tags   app tag names to read out of his reply, e.g. ['出']: a line [出: 石头] is cut from text and given
//          back as tags['出'] = '石头' (the first one of each name)
//   as     the name the cost meter counts this call under (e.g. 'shelf' for 他可能喜欢; default 'app')
//   app, said, by   for the turn door (an outside brain): the app's id (the page's s.turn passes it), her own words
//          when the app has them, and by 'phone' for something the phone did rather than her (a card ignores them)
// → { text (tidied, tags cut), inner, mood (the emotion label), raw (the model's text as it came), noReply, tags }
async function turn(told, opts = {}){
  const settings = opts.settings || core.loadSettings();
  // His turn is bound now (opts.for: the handle an app took at her tap, before its own awaits), and his prompt is
  // built under the lease, never from another's store; once he is no longer the one open the request is refused
  // at its sink with code 'moved' (lease: true), as a failed turn: the app says nothing came
  const H = opts.for && typeof opts.for.same === 'function' ? opts.for : boundChat(), give = H && H.hold ? H.hold() : () => {};
  setPhase('thinking', H);
  try {
    // Modu's own way (a card): his usual prompt plus the app's line, the model
    const own = async () => {
      let built;
      try { await refreshLife(); built = buildContext({ settings, inner: !!opts.inner, kind: 'app' }); }   // the core names her (core.userName)
      finally { give(); }
      const extra = String(told == null ? '' : told).trim();
      // through the public ModuCore.callModel, so a host or a test that swaps it (as the apps' own tests do) is heard
      const call = (globalThis.ModuCore && typeof globalThis.ModuCore.callModel === 'function') ? globalThis.ModuCore.callModel : callModel;
      const msgs = built.messages.concat(extra ? [{ role:'system', content: extra }] : []);
      { const m = moved(H); if (m) throw m; }   // At the sink, before it is counted
      const heard = core.calls ? core.calls.note(opts.as || 'app', msgs, { settings }) : (x => x);   // counted for the cost meter
      return heard(await call(settings, msgs, { max_tokens: Number(opts.max) || 400, own: true }));   // her own tap in an app
    };
    // an outside brain: a door turn from the app (opts.app), her own words when the app has them (opts.said), the
    // phone's line about what happened as the event, never as her words
    if (core.door && core.door.outside()) give();   // an outside brain: no prompt is built here
    const raw = core.door ? await core.door.turn(() => ({ from: 'app:' + String(opts.app || ''), text: String(opts.said == null ? '' : opts.said),
      event: { app: String(opts.app || ''), by: opts.by === 'phone' ? 'phone' : 'her', what: String(told == null ? '' : told).trim().slice(0, 2000) },
      want: { tags: [].concat(opts.tags || []).map(String), inner: !!opts.inner }, phone: { screen: opts.app ? String(opts.app) : null } }), own, H ? { for: H } : undefined) : await own();
    const tags = {}; let rest = String(raw == null ? '' : raw);
    for (const name of [].concat(opts.tags || []).map(String).filter(Boolean)){
      const q = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      rest = rest.replace(new RegExp(`[\\[【(（]\\s*${q}\\s*[:：]\\s*([^\\]】)）\\n]{0,60}?)\\s*[\\]】)）]`, 'g'), (m, v) => { if (!(name in tags)) tags[name] = v.trim(); return ''; });
    }
    const r = parseReply(rest.replace(/\n{3,}/g, '\n\n').trim());
    return { text: tidyCJK(r.text || ''), inner: tidyCJK(r.inner || ''), mood: r.emotion, raw: String(raw == null ? '' : raw), noReply: !!r.noReply, tags };
  } finally { give(); setPhase('idle', H); }
}

// The day they met: the first dated message (for 在一起第 N 天).
function togetherSince(){ const ds = store.msgs.map(msgDate).filter(Boolean); return ds.length ? new Date(Math.min(...ds)) : null; }

Object.assign(core, { send, turn, togetherSince, resendTurns });
})(globalThis[Symbol.for('modu.core')]);
// app/core/settings.js: settings: defaults, opt-in persistence (the key is kept only if she says so).
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { env, CONTEXT_BUDGET } = core;

// --- Settings (opt-in persistence; the key is kept only if the user said so) --------------------
const SETTINGS_KEY = 'modu-settings';
// The local model server (a model proxy on her own PC), by where the page is
// opened: on the PC itself, 127.0.0.1:8787; shared privately over Tailscale (a *.ts.net name, or an
// address by number), port 8443 of the same address; on a
// real hostname with one front door for page and model, /v1 on
// the page's own origin. The server wants its per-run token (settings.token).
function localModelAddress(loc){
  const h = String((loc && loc.hostname) || ''), proto = (loc && loc.protocol) || '';
  if (proto === 'file:' || /^(127\.0\.0\.1|localhost|\[::1\])$/i.test(h)) return 'http://127.0.0.1:8787/v1';
  if (/\.ts\.net$/i.test(h) || /^[\d.]+$/.test(h) || h.startsWith('[')) return `https://${h}:8443/v1`;
  return `${proto}//${(loc && loc.host) || h}/v1`;
}
// With no page (a backend, a worker: no location), the PC's own address.
const LOCAL_MODEL = localModelAddress(typeof location !== 'undefined' && location ? location : { hostname:'127.0.0.1', protocol:'http:' });
// assembly 'modu' (the blocks) or 'none' (an agent brings its own persona and memory),
// contextBudget (characters for the whole prompt), userPersona (how she describes herself), timezone
// (hers, IANA; '' = this device's), modelNotes (her own per-model notes).
const DEFAULT_SETTINGS = { provider:'local', endpoint:LOCAL_MODEL, model:'claude-sonnet-5-5', key:'', token:'', window:40, bridge:'', remember:false,
  assembly:'modu', contextBudget: CONTEXT_BUDGET, userPersona:'', timezone:'', modelNotes:'',
  // the side model for the small calls (day sketch, decider, age-out, shelf): null = the chat model. Its key
  // is kept like the chat key (only when she says remember), on this device, never in his folder.
  side: null,
  // who leads each part of his life (lead(part) below): { day: 'modu' | 'theirs' | 'off' }; left out = Modu
  lead: {} };
// where settings are remembered: the host's (setEnv prefs), else localStorage, else memory for the visit
const memPrefs = (() => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; })();
function prefs(){ if (env.prefs) return env.prefs; try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; } catch {} return memPrefs; }
function loadSettings(){
  try { const s = JSON.parse(prefs().getItem(SETTINGS_KEY) || 'null'); if (s) { const o = Object.assign({}, DEFAULT_SETTINGS, s, { remember:true }); if (o.provider === 'local') o.endpoint = LOCAL_MODEL; return o; } } catch {}
  return Object.assign({}, DEFAULT_SETTINGS);
}
function saveSettings(s){
  try { if (s.remember) prefs().setItem(SETTINGS_KEY, JSON.stringify(s)); else prefs().removeItem(SETTINGS_KEY); } catch {}
}

// --- The side model, her 他找你 settings, 暂停, and one counter for every side call ------------------------------
// sideSettings(s?) → the settings a side call uses: her side model when she chose one ({ endpoint, model, key }),
// else the chat model's own.
// the page's settings as they are now (her key may be kept only for this visit): useSettings(fn) → fn() is read
let live = null;
function useSettings(fn){ live = typeof fn === 'function' ? fn : null; }
function currentSettings(){ try { const s = live && live(); if (s && typeof s === 'object') return Object.assign({}, s); } catch {} return loadSettings(); }
function sideSettings(s){
  s = s || currentSettings();
  const o = s.side && typeof s.side === 'object' && String(s.side.endpoint || '').trim() ? s.side : null;
  return o ? Object.assign({}, s, { provider:'custom', endpoint: String(o.endpoint).trim(), model: String(o.model || s.model || ''), key: String(o.key || ''), token:'' }) : Object.assign({}, s);
}
// 他找你 (设置): { v, on, cap?, quiet? ['HH:MM','HH:MM'], notices, paused, pausedAt? }. Not secret, so kept on this device
// always (prefs 'modu-reach'), apart from the settings. cap and quiet are kept only once she set them; until then
// his params' knobs (initiative.default_cap, initiative.quiet_hours) answer. Hers go to params.setHer, so they win
// over every knob and a knob can never raise her cap.
// The stored setting carries its format, v: 1; an older one has none (the same shape), so on open it is
// taken as v 1 and written back once with it. A later shape bumps v and grows a step here.
const REACH_KEY = 'modu-reach', REACH_V = 1, REACH_DEFAULTS = { v: 1, on: true, cap: 2, notices: false, paused: false };   // her cap is 2 until she sets it
function loadReach(){
  let r = null; try { r = JSON.parse(prefs().getItem(REACH_KEY) || 'null'); } catch { r = null; }
  if (!(r && typeof r === 'object' && !Array.isArray(r))) r = null;
  else if (r.v == null){ r.v = REACH_V; try { prefs().setItem(REACH_KEY, JSON.stringify(r)); } catch {} }   // the migration: none → 1
  return Object.assign({}, REACH_DEFAULTS, r || {});
}
function herKnobs(r){
  const o = {};
  // always passed (2 until she sets it), so a card's knob can lower it but never raise it (a CAPS knob)
  o['initiative.default_cap'] = Number.isFinite(Number(r.cap)) && r.cap !== null && r.cap !== '' ? Math.max(0, Math.floor(Number(r.cap))) : REACH_DEFAULTS.cap;
  if (Array.isArray(r.quiet) && r.quiet.length === 2) o['initiative.quiet_hours'] = r.quiet.map(String);
  if (r.on === false) o['initiative.default_cap'] = 0;
  return o;
}
function applyReach(r){
  const keep = {}, info = core.params.info();
  for (const k of info.her || []) if (k !== 'initiative.default_cap' && k !== 'initiative.quiet_hours') keep[k] = core.param(k);
  core.params.setHer(Object.assign(keep, herKnobs(r || loadReach())));
}
// saveReach(patch) → the whole setting. Turning 暂停 off is an absence: `reach` { op:'resume', from, to }
// goes out, the memory source is told, and the next catch-up is the capped one, as after any time away.
function saveReach(patch){
  const was = loadReach(), r = Object.assign({}, was, patch || {});
  const t = core.now().getTime();
  if (r.paused && !was.paused) r.pausedAt = t;
  if (!r.paused && was.paused){ const from = was.pausedAt || t; delete r.pausedAt; core.emit('reach', { op:'resume', from, to: t });
    if (core.memorySource) core.memorySource.tell({ kind:'absence', at: t, from, to: t, days: t - from >= 432e5 ? Math.max(1, core.calendarDays(from, t)) : 0, why:'paused' }); }   // counted in calendar days, as everywhere
  else if (r.paused !== was.paused) core.emit('reach', { op: r.paused ? 'pause' : 'resume', at: t });
  try { prefs().setItem(REACH_KEY, JSON.stringify(r)); } catch {}
  applyReach(r);
  core.emit('reach', { op:'settings', reach: Object.assign({}, r) });
  return r;
}
// 暂停: while on, no side call of any kind (sketch, decider, 主动, posts, reactions, shelf, tidy). His life and memory ask paused().
const paused = () => !!loadReach().paused;
// sideCall(name, messages, opts?) → the model's text: the one door for every call that is not her own chat turn
// (name: 'sketch', 'decider', 'reach', 'ageout', 'tidy', 'shelf', 'post', …). It goes to the side model (opts.chat:
// the chat model, for words in his own voice), is counted (calls.list / calls.count: what the cost meter and the
// tests read), and is refused while 暂停 is on (an Error with code 'paused', counted as refused, never sent).
// The cost meter (设置 → 用量): every model call is also kept in a small tally on this device
// (prefs 'modu-calls', never in his folder): per day, her chat turns and the other calls by name, with the characters
// sent and received; and the last 40 calls in brief (name, time, model, the address's host, how many messages and
// characters, the first words of the last message). Never a key, a token or a whole prompt. A call that is not
// a side call (her chat turn, an app's turn, 整理, reading the card) is noted with calls.note(name, messages, o).
const callLog = [];
const CALLS_KEY = 'modu-calls', CALLS_DAYS = 14, CALLS_SENT = 40;
function tally(){
  try { const o = JSON.parse(prefs().getItem(CALLS_KEY) || 'null'); if (o && o.v === 1 && o.days && typeof o.days === 'object') return Object.assign({ sent: [] }, o); } catch {}
  return { v: 1, days: {}, sent: [] };
}
const hostOf = u => { try { return new URL(String(u || '')).host; } catch { return ''; } };
const charsOf = messages => (messages || []).reduce((n, m) => n + String((m && m.content) || '').length, 0);
// what a call sent, in brief: no key, no token, no whole prompt
function brief(name, messages, o, at){
  const s = o.settings || {}, last = (messages || [])[(messages || []).length - 1];
  return { name, at, turn: !!o.turn, model: String(s.model || '').slice(0, 60), host: hostOf(s.endpoint), msgs: (messages || []).length, chars: charsOf(messages),
    first: String((last && last.content) || '').replace(/\s+/g, ' ').trim().slice(0, 40) };
}
function keep(e, out){
  const t = tally(), d = core.isoDay(new Date(e.at)), day = t.days[d] || (t.days[d] = { chat: 0, side: 0, by: {}, in: 0, out: 0 });
  if (out != null){ day.out += out; }
  else {
    if (e.turn) day.chat++; else { day.side++; day.by[e.name] = (day.by[e.name] || 0) + 1; }
    day.in += e.chars; t.sent.push(e); if (t.sent.length > CALLS_SENT) t.sent.splice(0, t.sent.length - CALLS_SENT);
  }
  const keepFrom = core.isoDay(new Date(e.at - CALLS_DAYS * 864e5));
  for (const k of Object.keys(t.days)) if (k < keepFrom) delete t.days[k];
  try { prefs().setItem(CALLS_KEY, JSON.stringify(t)); } catch {}
}
// one call on its way: counted for this visit (calls.list) and in the tally; → a function that notes the answer's size
function counted(name, messages, o){
  const at = core.now().getTime(), e = brief(name, messages, o, at);
  callLog.push({ name, at, side: !o.chat && !o.turn, turn: !!o.turn }); if (callLog.length > 500) callLog.splice(0, callLog.length - 500);
  keep(e);
  return text => { keep(e, String(text == null ? '' : text).length); return text; };
}
const calls = {
  list(o = {}){ return callLog.filter(c => (!o.since || c.at >= o.since) && (!o.name || c.name === o.name)).map(c => Object.assign({}, c)); },
  count(o = {}){ return calls.list(o).filter(c => !c.refused).length; },
  clear(){ callLog.length = 0; },
  // calls.note(name, messages, { turn?, settings? }) → a function to hand the answer to (it notes its size): a call that
  // does not go through sideCall. turn: her own chat turn (聊天 in the meter); anything else counts with the side calls.
  note(name, messages, o = {}){ return counted(String(name || 'other'), messages, o); },
  // calls.days(n = 7) → [{ day: 'YYYY-MM-DD', chat, side, by: { name: n }, in, out }], newest first, the days that had any
  days(n = 7){ const t = tally(); return Object.keys(t.days).sort().reverse().slice(0, n).map(d => Object.assign({ day: d }, t.days[d], { by: Object.assign({}, t.days[d].by) })); },
  // calls.sent(n = 40) → the last calls in brief, newest first: { name, at, turn, model, host, msgs, chars, first }
  sent(n = CALLS_SENT){ return tally().sent.slice(-n).reverse(); },
  forget(){ try { prefs().removeItem(CALLS_KEY); } catch {} },
};
async function sideCall(name, messages, opts = {}){
  const at = core.now().getTime(), n = String(name || 'side');
  if (paused()){ callLog.push({ name: n, at, refused: true }); const e = new Error('暂停中'); e.code = 'paused'; throw e; }
  const base = opts.settings || currentSettings(), use = opts.chat ? base : sideSettings(base);
  const done = counted(n, messages, { chat: !!opts.chat, turn: !!opts.turn, settings: use });   // opts.turn: his reply to her (聊天 in 用量)
  core.emit('sidecall', { name: n, at });
  const call = (globalThis.ModuCore && typeof globalThis.ModuCore.callModel === 'function') ? globalThis.ModuCore.callModel : core.callModel;
  return Promise.resolve(call(use, messages, Object.assign({ max_tokens: Number(opts.max) || 400 }, opts.room ? { room: opts.room } : {}, opts.whole ? { whole: true } : {}))).then(done);
}
core.listeners.add(ev => { if (ev === 'loaded') { try { applyReach(); } catch {} } });

// The core API's version: one place, read only. It is the contract's version, not the build's
// (the build is <meta name="modu-version"> in index.html). Bump the minor number when the API grows.
const CORE_VERSION = '0.9';

// whose input dominates: who leads a part of his life, so someone with their own backend chooses what stays on.
// 'modu': Modu does it. 'theirs': their own agent does, and Modu only reads and keeps what it hears beside it. 'off': Modu
// does nothing there. One rule holds whatever is set: what another writer made stays theirs (a day they planned).
const LEADS = { day: ['modu', 'theirs', 'off'] };
function lead(part){ const s = currentSettings() || {}, v = s.lead && s.lead[part]; return (LEADS[part] || []).includes(v) ? v : 'modu'; }
Object.assign(core, { lead, localModelAddress, DEFAULT_SETTINGS, loadSettings, saveSettings, CORE_VERSION, sideSettings, useSettings, currentSettings, loadReach, saveReach, applyReach, paused, sideCall, calls });
})(globalThis[Symbol.for('modu.core')]);
// app/core/home.js: the home server (home 0.1, INTERFACES §41): her own small server, at one address she pastes in with a
// bearer token, with the routes it lists. The phone uses only the routes the server says it has.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
//
// With no server bound nothing here sends, reads or writes anything: info() is null, has() is false, and the
// scheduler's two calls (wake.sync, wake.due) do nothing. The address is kept in prefs 'modu-home', the token in prefs
// 'modu-home-token': on this device only, never in his folder or a backup (her key is kept the same way).
// The relay needs nothing here: a companion bound with minds.bind(id, { mind, url: '<home>/modu/relay/<id>' }) goes
// through it, and his token stays on the server.
(function(core){
'use strict';
const { emit, clone } = core;

const HOME_KEY = 'modu-home', TOKEN_KEY = 'modu-home-token', SEEN_KEY = 'modu-home-seen';
// what this device keeps for her server: { wrote: { <id>: [job ids] } } (the jobs this phone holds for each companion
// it wrote a copy for), { gone: [ids] } (removals the server has not taken yet)
const MINE_KEY = 'modu-home-mine';
// her own acts on this device: { dev, act, quiet_act, paused, quiet, at } (this device's id; how many times she turned
// 暂停 on or off here, and changed her quiet hours here; what they were then, and when on this device's clock). Kept by
// forget(): bound again, the device never sends an old act of hers as a new one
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
// an address she can paste: https, or http on this PC only; never a name or password inside it
function address(u){
  let x; try { x = new URL(String(u || '').trim()); } catch { throw fail('bad-url', '这个地址打不开'); }
  const local = /^(127\.0\.0\.1|localhost|\[::1\])$/i.test(x.hostname);
  if (!(x.protocol === 'https:' || (x.protocol === 'http:' && local))) throw fail('bad-url', '地址要以 https:// 开头');
  if (x.username || x.password) throw fail('bad-url', '地址里不能带用户名或密码');
  return (x.origin + x.pathname).replace(/\/+$/, '');
}
// one request, its answer read whole (o.read: 'json' or 'bytes'), all of it inside one wait: a server that takes the
// connection and never answers gives `timeout` (15 s; a copy 120 s), and the next call starts afresh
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

// --- bind, info, has -------------------------------------------------------------------------------------------------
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

// --- wake: the phone's copy of what is booked and of her limits; what came due ---------------------------------------
const cid = id => id == null ? String(core.currentId || '') : String(id);
const mine = () => { const m = readJSON(MINE_KEY) || {}; if (!m.wrote || typeof m.wrote !== 'object') m.wrote = {}; return m; };
const keepMine = m => { try { prefs().setItem(MINE_KEY, JSON.stringify(m)); } catch {} };
// the device's own time zone: reach reads her quiet hours and her day in the device's local time (getHours, isoDay),
// so the server reads them in the same zone, never in settings.timezone
function deviceZone(){ try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } }
// her own 暂停 and quiet hours, as she set them in 他找你 (not the open companion's knobs)
function hers(){ let r = {}; try { r = core.loadReach() || {}; } catch {} return { paused: !!r.paused, quiet: Array.isArray(r.quiet) ? r.quiet.map(String) : null, pausedAt: Number(r.pausedAt) || 0 }; }
// her acts on this device, counted (promise 3, the phone's half): her own 暂停 and quiet hours are hers alone (never a
// companion's knobs), so when they differ from what this device last counted, she changed them: that field's number goes
// up once. Nothing else raises it (a switch of companion, a sync, a reload, binding again), so a copy never carries an
// old act as a new one. A device bound for the first time while paused counts that pause as her act (it is on); her
// quiet hours set before it was bound reach the server with her next change of them there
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
core.listeners.add((ev, d) => { if (ev === 'reach' && d && d.op === 'settings' && kept()) herStamp(); });   // counted when she acts
async function limits(){
  const t = core.now().getTime(), reach = core.reach, her = herStamp();
  let sent = 0; try { const s = await reach.state(); sent = Number(((s.days || {})[core.isoDay(new Date(t))] || {}).sent) || 0; } catch {}
  const q = core.param('initiative.quiet_hours', ['00:30', '08:00']);
  const quiet = Array.isArray(q) && q.length === 2 ? q.map(String) : null;
  // dev, act, quiet_act: her acts here (the server takes a field only when its number is new from this device); at: her
  // last change's time on this device's clock and sent: this device's clock now (told, never used to order her acts)
  return { cap_left: Math.max(0, (reach ? reach.cap() : 0) - sent), quiet, paused: her.paused, tz: deviceZone(), at: Number(her.at) || 0, sent: t, dev: her.dev, act: Number(her.act) || 0, quiet_act: Number(her.quiet_act) || 0 };
}
// the door can take a held answer only through this server's relay (the relay hands it to the door's own poke), so
// his later asks the server to poke only when he is bound through it: else the server would wake his side for words
// nothing takes
function viaRelay(id){
  const h = kept(); if (!h) return false;
  let c = null; try { c = core.minds && core.minds.config ? core.minds.config(id) : null; } catch { c = null; }
  return !!(c && c.url && String(c.url).replace(/\/+$/, '') === h.url + '/modu/relay/' + encodeURIComponent(id));
}
// a job as the copy carries it: no payload (the core never reads one), but his own "come back to me then" (the
// door's later) says which turn it is for, so his side's poke can name it in `due`
function wakeJob(j, relay){
  const o = { id: String(j.id), at: Number(j.at), title: '', line: '', kind: String(j.kind), owner: String(j.owner) };
  if (j.expire != null) o.expire = Number(j.expire);
  if (j.owner === 'core' && j.kind === 'door-later' && j.payload && j.payload.id){ o.due = [String(j.payload.id)]; if (relay) o.poke = true; }
  return o;
}
let syncing = null, again = false;
async function syncNow(id){
  const H = core.companionOf ? core.companionOf() : null;   // His handle, taken before the reads: A, B, A between them is a switch
  const relay = viaRelay(id);
  const jobs = (await core.jobs.list({ state: 'pending' })).filter(j => j && j.id).sort((a, b) => a.at - b.at).slice(0, JOBS_MAX).map(j => wakeJob(j, relay));
  const outside = !!(core.door && typeof core.door.outside === 'function' && core.door.outside());
  const body = JSON.stringify({ v: 1, outside, jobs, limits: await limits() });
  if (cid() !== id || (H && !H.same())) return null;   // she opened someone else meanwhile (or went away and back): his copy waits for his next sync
  const m = mine(); m.wrote[id] = jobs.map(j => j.id); keepMine(m);   // the jobs this phone holds for him, for due() and removal
  return call('/modu/wake/' + encodeURIComponent(id), { method: 'PUT', type: 'application/json', body });
}
// one write at a time; calls that come while one is on its way are folded into one more write after it
function sync(contactId){
  if (!has('wake')) return Promise.resolve(null);
  retryGone();
  const id = cid(contactId);
  if (!id || id !== cid()) return Promise.resolve(null);   // the jobs read here are the open companion's
  if (syncing){ if (syncing.id === id){ again = true; return syncing; } return syncing.then(() => sync(contactId), () => sync(contactId)); }   // Another's sync waits, never folded into his loop
  syncing = (async () => { let r = null; do { again = false; r = await syncNow(id); } while (again); return r; })().finally(() => { syncing = null; });
  syncing.id = id;
  return syncing;
}
const lastDue = new Map(), dueing = new Map();   // per companion
function due(contactId, o = {}){
  if (!has('wake')) return Promise.resolve({ due: [], held: [] });
  const id = cid(contactId), t = core.now().getTime();
  if (!id) return Promise.resolve({ due: [], held: [] });
  retryGone();
  if (dueing.has(id)) return dueing.get(id);
  if (!o.force && t - (lastDue.get(id) || 0) < DUE_EVERY) return Promise.resolve({ due: [], held: [] });
  lastDue.set(id, t);
  // His jobs, bound before the server's await; for a companion not open, the jobs this phone last wrote for him
  // (never the open companion's: a job of his would ring beside its own clock's)
  const J = id === cid() ? (core.companionOf ? core.companionOf().jobs : core.jobs) : null, held0 = (mine().wrote[id] || []).map(String), p = (async () => {
    const all = readJSON(SEEN_KEY) || {}, seen = Object.assign({ since: t - 864e5, rung: [], heard: [], counted: [], unread: [] }, all[id] || {});
    if (!Array.isArray(seen.counted)) seen.counted = [];
    if (!Array.isArray(seen.unread)) seen.unread = [];
    const a = await call(`/modu/wake/${encodeURIComponent(id)}/due?since=${Math.max(0, Number(seen.since) || 0)}`);
    const out = { due: [], held: [], unread: [] };
    for (const n of (a && a.due) || []){
      if (!n || !n.id || seen.rung.includes(String(n.id))) continue;
      seen.rung.push(String(n.id));
      // a job this phone holds is delivered by the phone's own clock: rung here it would come twice
      if (held0.includes(String(n.id)) || (J && await J.get(n.id))) continue;
      out.due.push(clone(n));
    }
    // an answer held for her is handed back once, and not counted here: the door takes it, through the relay, when his
    // later comes due on this phone, and counts that one call (door-poke) as its own
    for (const h of (a && a.held) || []){
      if (!h || !h.id || seen.heard.includes(String(h.id))) continue;
      seen.heard.push(String(h.id)); out.held.push(clone(h));
    }
    // every call the server made to his side is counted on this phone once: one whose answer the door took through
    // the relay was counted by the door ('given'); one with no answer to give ('done'), or whose answer waited a day and
    // was never taken ('expired'), is counted here
    for (const c of (a && a.calls) || []){
      if (!c || !c.id || seen.counted.includes(String(c.id)) || !['done', 'expired'].includes(c.state)) continue;
      seen.counted.push(String(c.id));
      try { if (core.calls && core.calls.note) core.calls.note('door-poke', [{ role: 'user', content: '' }], {})(''); } catch {}
    }
    // a call the server made to his side that brought back no readable answer (taken and then cut off, a body that
    // cannot be read, an error answer, the 60 s wait running out): given once, { id, at }, so a screen can tell her he was
    // called and nothing readable came (an added field: a server that does not say gives none)
    for (const c of (a && a.calls) || []){
      if (!c || !c.id || c.unread !== true || seen.unread.includes(String(c.id))) continue;
      seen.unread.push(String(c.id)); out.unread.push({ id: String(c.id), at: Number(c.at) || 0 });
    }
    seen.rung = seen.rung.slice(-200); seen.heard = seen.heard.slice(-200); seen.counted = seen.counted.slice(-400); seen.unread = seen.unread.slice(-200);
    // what the server holds of her limits (an added field: a server that does not say gives none), for the phone to show
    if (a && a.limits && typeof a.limits === 'object') out.limits = { paused: a.limits.paused === true, quiet: Array.isArray(a.limits.quiet) ? a.limits.quiet.map(String) : null, tz: String(a.limits.tz || '') };
    if (Number(a && a.at)) seen.since = Number(a.at);
    all[id] = seen; try { prefs().setItem(SEEN_KEY, JSON.stringify(all)); } catch {}
    if (out.held.length) emit('home', { op: 'held', companion: id, held: out.held.length });
    return out;
  })().finally(() => { dueing.delete(id); });
  dueing.set(id, p);
  return p;
}

// --- copy: her data, encrypted on the phone with a passphrase she alone knows --------------------------------------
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
  // the name is bound in as associated data: a copy moved to another name on the server does not open
  const ct = new Uint8Array(await c.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(name) }, await keyOf(c, pass, salt, ITERATIONS), data));
  const box = new Uint8Array(8 + 4 + 16 + 12 + ct.length);
  box.set(enc.encode(COPY_MAGIC), 0); new DataView(box.buffer).setUint32(8, ITERATIONS); box.set(salt, 12); box.set(iv, 28); box.set(ct, 40);
  return call('/modu/copy/' + name, { method: 'PUT', type: 'application/octet-stream', body: box, wait_s: WAIT_COPY_S });
}
const aad = name => enc.encode('modu-copy/0.1|' + name);
// the rounds a copy says it was made with are read from the server's bytes: only a sane number is used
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

// --- the relay's seam: the one header a transport sends to her own server ------------------------------------------
// headersFor(url) → { Authorization } for an address under the bound server's /modu/, else {}: a transport (the door's
// MCP client) asks here and never reads her token from prefs; no other address ever gets it
function headersFor(url){
  const h = kept(); if (!h) return {};
  let x, b; try { x = new URL(String(url || '')); b = new URL(h.url); } catch { return {}; }
  const base = b.pathname.replace(/\/+$/, '') + '/modu/';
  if (x.origin !== b.origin || !x.pathname.startsWith(base) || x.username || x.password) return {};
  const tok = token(); return tok ? { Authorization: 'Bearer ' + tok } : {};
}

// --- she removed a companion: the server stops for him -------------------------------------------------------------
// First his copy is written empty ({ outside: false, jobs: [] }, with her limits as they are, so a server of the 0.1
// shape, which reads a copy without limits as "not paused", never lifts her pause), which any server takes; then
// DELETE /modu/wake/<id>, which a server that has it uses to drop everything of his. Until the empty copy is taken
// he stays in `gone` and is tried again on the next sync or due read. Removal is this device's: another device that
// still has him writes his copy again.
async function gone(id){
  const m = mine(); if (!Array.isArray(m.gone)) m.gone = []; if (!m.gone.includes(id)) m.gone.push(id); delete m.wrote[id]; keepMine(m);
  const all = readJSON(SEEN_KEY); if (all && all[id]){ delete all[id]; try { prefs().setItem(SEEN_KEY, JSON.stringify(all)); } catch {} }
  lastDue.delete(id);
  const path = '/modu/wake/' + encodeURIComponent(id);
  await call(path, { method: 'PUT', type: 'application/json', body: JSON.stringify({ v: 1, outside: false, jobs: [], limits: await limits() }) });
  const m2 = mine(); m2.gone = (m2.gone || []).filter(x => x !== id); keepMine(m2);
  try { return await call(path, { method: 'DELETE' }); } catch { return null; }   // a server without it (a CORS refusal, 404): the empty copy holds
}
let retrying = false;
function retryGone(){
  if (retrying) return; const ids = (readJSON(MINE_KEY) || {}).gone; if (!Array.isArray(ids) || !ids.length) return;
  retrying = true;
  Promise.all(ids.map(id => removed(id))).finally(() => { retrying = false; });
}
const going = new Map();   // id → the removal on its way (removeContact and the contacts list both see one)
function removed(id){
  id = String(id || ''); if (!id || !has('wake')) return Promise.resolve(null);
  if (going.has(id)) return going.get(id);
  const p = gone(id).catch(e => { console.error(e); return null; }).finally(() => { going.delete(id); });
  going.set(id, p); return p;
}
const ownRemove = core.removeContact;
if (typeof ownRemove === 'function') core.removeContact = async (id, ...rest) => { const r = await ownRemove(id, ...rest); await removed(id); return r; };
// a removal that does not pass through removeContact (contacts.js finishing one it planned): a companion this page's
// own contacts list had, and its next list no longer has. Never one this page never listed (another tab's companion)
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
// app/core/mind.js: the turn door: one mind per companion (Modu's own runtime, or an outside brain) and the one way to it.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, now, clone, isoDay, records } = core;

// Every moment where he speaks, or where Modu would make something up for him, goes through the door to his mind.
// A card's mind is Modu's own runtime ('modu'): the door hands the caller's own way (`own`) straight back to it, so
// for a card nothing changes. An outside brain is his only brain and Modu is his phone: it builds no prompt and
// calls no model for him; the door sends the request (JSON, door 0.1) to his mind and gives the answer back.
// The calls and the kinds of `ask` are rows of two tables, never a list written into a caller: a module adds a
// row from its own file (calls.add / asks.add) and calls door.call / door.ask at its call site.
const DOORS = Object.freeze(['0.1']);
const NAME = /^[a-z0-9-]{1,40}$/;
// the phone facts that may cross, for every call and every kind; any other key is dropped before a mind sees it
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

// --- the rows that ship (door 0.1) -----------------------------------------------------------------------------
// The core names no app, so the two kinds whose names are app ids are added by their own side, with these same calls:
// the evening's diary by the page (app/scheduler.js), what is on his phone by 查手机 (its app.js). `life` names the
// moment of his life a row stands for (his life looks a row up by it, never by the kind's name).
calls.add('manifest', { prefix: 'm', wait_s: 10, bare: true });
calls.add('turn', { prefix: 't', wait_s: 120, needs: ['from', 'text', 'phone'], chat: true });   // chat: her chat turn is counted as one (用量: 聊天)
calls.add('poke', { prefix: 'p', wait_s: 60, needs: ['reason', 'since_last', 'cap_left'] });
calls.add('ask', { prefix: 'a', wait_s: 120, needs: ['what', 'context'] });
asks.add('day', { by: 'phone', context: ['day'], once: 'day', life: 'sketch' });
asks.add('post', { by: 'phone', context: ['day', 'slot'], life: 'post' });
asks.add('comment', { by: 'her', context: ['post', 'thread'], life: 'reaction' });
asks.add('letter', { by: 'her', context: ['letter', 'earlier'] });
asks.add('likes', { by: 'phone', context: ['app', 'shelf'], once: 'day' });

// --- minds --------------------------------------------------------------------------------------------------------
// a mind: { id, outside, manifest(req), call(name, req, own) }. Modu's own runs `own`; an outside one sends `req`.
const MODU = Object.freeze({ id: 'modu', outside: false,
  manifest: async () => ({ v: 1, doors: DOORS.slice(), name: store.name || '', calls: calls.names(), asks: asks.names(), has: { memory: true, day: true, mood: true, later: true } }),
  call: (name, req, own) => own() });
const kinds = new Map([['modu', () => MODU]]);
const bound = new Map();   // contact id → { config, mind }
const CONFIG = { type: 'mind', id: 'config' };
const cid = id => id == null ? String(core.currentId || '') : String(id);
// a companion bound to a kind of mind this page cannot reach (a transport not loaded): his mind is still outside,
// and the phone never fills in for him; every call fails as nothing reached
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
  // minds.add(kind, make): make(config) → mind. 'modu' is built in; a transport, a host or a test adds its own
  add(kind, make){
    const k = String(kind || '');
    if (!NAME.test(k)) throw new Error(`door: the kind "${k}" takes a-z 0-9 - only`);
    if (kinds.has(k)) throw new Error(`door: the kind "${k}" is there already`);
    if (typeof make !== 'function') throw new Error('door: minds.add needs make(config)');
    kinds.set(k, make);
    for (const b of bound.values()) if (b.config && b.config.mind === k) b.mind = null;
    return k;
  },
  // minds.bind(contactId, { mind, url?, lead? }) → Promise<config>: written as his record mind/config.json (writer 'door')
  // when he is the companion open now. Developer-level, per companion: no switch in 设置
  async bind(contactId, o = {}){
    const id = cid(contactId), mind = String((o && o.mind) || 'modu');
    if (!NAME.test(mind)) throw new Error(`door: the kind "${mind}" takes a-z 0-9 - only`);
    const lead = {};
    for (const [k, v] of Object.entries((o && o.lead) || {})) if (NAME.test(k) && LEAD.includes(v)) lead[k] = v;
    const config = Object.assign({}, clone(o || {}), { mind, lead });
    if (config.url != null) config.url = String(config.url);
    delete config.token;   // the door's token stays on this device (prefs), never in his folder
    // nothing secret goes into his folder: no address with a name or password in it, no header or key field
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
  // the config his record holds (a copy), or null
  config(contactId){ const b = bound.get(cid(contactId)); return b ? clone(b.config) : null; },
  get kinds(){ return [...kinds.keys()]; },
});

// --- who leads, per companion: his record first, then the device's settings.lead, then Modu ----------------
// For an outside mind a part reads 'theirs' unless his record says 'off': never 'modu', so the phone cannot fill in.
const deviceLead = core.lead;
function lead(part, ...rest){
  const b = bound.get(cid()), v = b && b.config && b.config.lead ? b.config.lead[part] : undefined;
  if (outside()) return v === 'off' ? 'off' : 'theirs';
  if (LEAD.includes(v)) return v;
  return typeof deviceLead === 'function' ? deviceLead(part, ...rest) : 'modu';
}

// --- the side-call door refuses for an outside mind: a forgotten call site cannot leak -------------------
const ownSideCall = core.sideCall, ownCalls = core.calls, refusedHere = [];
// A request for a companion who is no longer the one open (opts.for, his handle) is refused first, as
// 'moved': nothing is sent, counted or written (requestMoved, store.js); with no `for` it goes on exactly as before
async function sideCall(name, ...rest){
  const moved = core.requestMoved ? core.requestMoved(rest[1]) : null; if (moved) throw moved;
  if (outside()){
    refusedHere.push({ name: String(name || 'side'), at: now().getTime(), refused: true, door: true });
    if (refusedHere.length > 500) refusedHere.splice(0, refusedHere.length - 500);
    const e = new Error('他的脑子在外面'); e.code = 'door'; throw e;
  }
  return ownSideCall(name, ...rest);
}
// callModel(settings, messages, extra) grows the same: extra.for (his handle) is refused as 'moved' before the model is
// asked; the option itself never reaches the model's request
const ownCallModel = core.callModel;
function callModel(settings, messages, extra){
  const moved = core.requestMoved ? core.requestMoved(extra) : null; if (moved) return Promise.reject(moved);
  if (extra && typeof extra === 'object' && 'for' in extra){ extra = Object.assign({}, extra); delete extra.for; }
  return ownCallModel(settings, messages, extra);
}
// calls.list also holds what the door refused (counted as refused); with none it is the settings' own list, untouched.
// A view over the settings' own object, not a copy: a member added to it later is there too.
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

// --- the manifest, cached per companion; the door version both speak -------------------------------------------
const manifests = new Map(), notKnown = new Map();
function phoneBase(){
  const o = {};
  try { const s = core.currentSettings ? core.currentSettings() : null; o.tz = (s && s.timezone) || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { o.tz = 'UTC'; }
  try { const l = core.chatLanguage ? core.chatLanguage(store.msgs || []) : ''; o.lang = l === 'en' ? 'en' : l === 'other' ? 'other' : 'zh'; } catch { o.lang = 'zh'; }
  try { const u = core.userName ? core.userName() : ''; if (u && u !== 'You') o.her_name = String(u); } catch {}
  return o;
}
// the phone facts of a request: the allowed keys only; any other is dropped here, and the drop is logged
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
// Who a door call is for, bound at its entry, before any await: his id and name, and his handle (companionOf)
// and, for an outside mind, the phone facts of the request as they are now (base)
const bindWho = () => { const id = cid(); return { id, name: store.name || '', H: core.companionOf ? core.companionOf() : null, base: outside(id) ? phoneBase() : null }; };
// o.for (his handle, taken where the turn or job was created): the door is bound to him instead of to whoever is open at its
// entry, and refuses as 'moved' right before his mind (or Modu's own `own`) runs once he is no longer the one open
const whoFor = o => { const H = o && o.for; if (!H || typeof H.same !== 'function') return bindWho(); const id = String(H.id || cid()); return { id, name: H.name || '', H, strict: true, base: outside(id) ? phoneBase() : null }; };
const refuse = w => { const m = w && w.strict && core.requestMoved ? core.requestMoved({ for: w.H }) : null; if (m) throw m; };
const idPart = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'x';
const makeId = (prefix, key, cidOf) => `${prefix}-${idPart(cidOf != null ? cidOf : cid())}-${idPart(key)}`.slice(0, 80);
// the highest door version both sides list, or ''
function shared(theirs){ const mine = new Set(DOORS); const both = [].concat(theirs || []).map(String).filter(v => mine.has(v)); return both.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).pop() || ''; }
async function manifest(o = {}){ const m = await readManifest(o); return Object.defineProperty(clone(m), 'door', { value: m.door, enumerable: false }); }
// the cached manifest itself (its door version as a hidden field), read once per open and again after a failed call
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

// --- errors and waits -----------------------------------------------------------------------------------------
// a failure his side sends ({ error: { code, message, retry, retry_after_s } }) or one on the way (net, server):
// an Error with code and status, as callModel throws; 'not-supported' is never thrown to a caller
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

// --- the one way through -------------------------------------------------------------------------------------
const pending = new Map();   // id → the body of a call that did not get through: a retry sends the same body
// door.call(name, req, own) → Promise<answer | { unsupported: true }>. req may be a function (→ the request), so a card
// builds nothing it does not need.
async function call(name, req, own, w = bindWho()){
  await reading;   // the open companion's mind is known first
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
    // at: the moment it is about (atMs: her message's own time, so a resend after a reload carries the same at)
    body = Object.assign(clone(Object.assign({}, r, { key: undefined, wait_s: undefined, atMs: undefined })), { v: 1, id, companion: companion(w), at: r.at || isoAt(Number(r.atMs) ? new Date(Number(r.atMs)) : now()) });
    delete body.key; delete body.wait_s; delete body.atMs;
    body.phone = phoneFacts(r.phone, name, w.base);
    if (body.try == null) body.try = 1;
    if (typeof body.text === 'string' && body.text.length > 8000){ const e = new Error('door: her text is over 8000 characters'); e.code = 'too-long'; e.retry = false; throw e; }
    if (body.event && body.event.what != null) body.event.what = String(body.event.what).slice(0, 2000);
    if (JSON.stringify(body).length > 32768){ const e = new Error('door: the request is over 32 KB'); e.code = 'too-long'; e.retry = false; throw e; }
  }
  refuse(w);   // Never sent for him once he is no longer the one open (nothing counted, nothing kept pending)
  emit('door', Object.assign({ op: 'sent', call: name, id }, what ? { what } : {}));
  const heard = counted && counted.note ? counted.note('door-' + name, [{ role: 'user', content: String(body.text || body.what || body.reason || '') }], { turn: !!row.chat && body.from === 'chat' }) : (x => x);
  let a;
  try { a = await waited(mind.call(name, clone(body)), wait); if (a && a.error) throw a; }
  catch(e){
    const err = asError(e);
    if (err.code === 'not-supported'){ pending.delete(id); return unsupported(name, what, w.id); }
    if (err.retry !== false){ pending.set(id, body); if (pending.size > 50) pending.delete(pending.keys().next().value); }
    else pending.delete(id);
    manifests.delete(w.id);   // the manifest is read again after a failed call
    emit('door', { op: 'failed', call: name, id, code: err.code });
    throw err;
  }
  pending.delete(id);
  a = a && typeof a === 'object' ? a : { v: 1, id };
  heard(String(a.text || '') || JSON.stringify(a.answer || ''));
  return a;
}
// in his own words only what the reply format would read as a tag is made quiet ([名: 值], 【名：值】, [no-reply] and its
// kin): its brackets become ［ ］ / 〖 〗; every other bracket (【通知】, a link, a[0]) stays as he wrote it
const TAGLIKE = /[[【][^\][【】\n:：]{1,20}[:：][^\][【】\n]*[\]】]/g;
const NOREPLY = /[[【]\s*(?:no[ _-]?reply|不回|已读不回|skip|silent)\s*[\]】]/gi;
const quiet = s => s.replace(/^\[/, '［').replace(/\]$/, '］').replace(/^【/, '〖').replace(/】$/, '〗');
// his answer as reply 0.4 text (the reply format): words, then [名: 值] tags, his 心声 and the emotion label, so parseReply and
// every app's own reader stay as they are
function written(a){
  // his own words keep their brackets as full-width ones, so nothing in them reads as a tag ([no-reply], [emotion: …])
  const text = String((a && a.text) || '').slice(0, 4000).trim().replace(TAGLIKE, quiet).replace(NOREPLY, quiet);
  if (!text) return '';
  const lines = [text], flat = (v, n) => String(v).replace(/[[\]【】()（）\r\n]+/g, ' ').trim().slice(0, n);
  for (const [k, v] of Object.entries((a && a.tags && typeof a.tags === 'object') ? a.tags : {})) if (k && v != null && flat(k, 20)) lines.push(`[${flat(k, 20)}: ${flat(v, 60)}]`);
  if (a.inner) lines.push(`[心声: ${flat(String(a.inner).replace(/\s+/g, ' '), 1000)}]`);
  lines.push(`[emotion: ${String(a.mood || 'neutral').replace(/[^\w-]/g, '') || 'neutral'}]`);
  return lines.join('\n');
}
// "come back to me then": a job (owner 'core', kind 'door-later'); the poke it rings carries this id in `due`
async function later(a, w = null){
  const at = Date.parse(String((a && a.later && a.later.at) || '')), t = now().getTime();
  if (!isFinite(at) || at < t + 5 * 60000 - 1000 || at > t + 7 * 864e5 || !core.jobs) return null;
  const H = w && w.H; if (H && H.gone()) return null;   // Into his own folder (deleted meanwhile: nowhere)
  try { return await (H && !H.live() ? H.jobs : core.jobs).add({ id: ('door-later-' + idPart(a.id)).slice(0, 64), owner: 'core', kind: 'door-later', at, payload: { id: String(a.id || '') } }); } catch(e){ console.error(e); return null; }
}
async function turn(req, own, o){
  const w = whoFor(o);
  await reading;
  if (!outside(w.id)){ refuse(w); return of(w.id).call('turn', req, own); }
  const a = await call('turn', req, own, w);
  if (a.unsupported) return '';
  if (a.refused){ emit('door', { op: 'refused', call: 'turn', id: a.id || '', why: String(a.why || '').slice(0, 200) }); return ''; }   // his chat says so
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

// --- ask: a named request; a refusal is kept (record door/asked.json) and not asked again that day ---------------
const ASKED = { type: 'door', id: 'asked' };
// the key of an ask's id: the caller's own key (a post: its job); a kind asked once a day: the day; a letter: its id; a
// comment: the post and how long the thread is (each reply its own); anything else: the moment it is asked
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
  if (w && w.H && w.H.gone()) return;   // Deleted meanwhile: kept nowhere, no folder made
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

// --- what did not get through is sent again, oldest first (turn.js keeps her messages; the door their bodies) ----
let resending = null;
function resend(){
  if (!outside() || typeof core.resendTurns !== 'function') return Promise.resolve(0);
  if (!resending) resending = Promise.resolve().then(() => core.resendTurns()).finally(() => { resending = null; });
  return resending;
}

// --- Modu's memory upkeep is off for an outside mind: his memory is his ----------------------------------------
// the memory source's seam: while an outside companion is open the memory source is the door's, which recalls
// nothing; a card puts Modu's own back (only when the door was the one that set it)
let setMemory = false;
function syncMemory(){
  const ms = core.memorySource; if (!ms) return;
  if (outside()){ if (!ms.outside){ ms.use({ id: 'door', recall: () => '' }); setMemory = true; } }
  else if (setMemory && ms.id === 'door'){ ms.use(null); setMemory = false; }
}
// This device keeps a copy of who is bound to which kind (prefs 'modu-mind-<contact id>'), read at once on open, so the door
// is right from the first moment after an open (her message sent the instant the chat shows); his record
// mind/config.json is the copy that travels with his folder, read on open too. Until it is read (a folder from another
// phone), door.ready() waits for it: her chat turn, his first message and his life wait on it before choosing a way.
const DEVICE = 'modu-mind-';
const memPrefs = new Map();
function prefs(){ if (core.env && core.env.prefs) return core.env.prefs; try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; } catch {} return { getItem: k => memPrefs.has(k) ? memPrefs.get(k) : null, setItem: (k, v) => { memPrefs.set(k, String(v)); }, removeItem: k => { memPrefs.delete(k); } }; }
function devicePut(id, config){ try { if (config && config.mind !== 'modu') prefs().setItem(DEVICE + id, JSON.stringify(config)); else prefs().removeItem(DEVICE + id); } catch {} }
function deviceGet(id){ try { const c = JSON.parse(prefs().getItem(DEVICE + id) || 'null'); return c && c.mind ? c : null; } catch { return null; } }
let reading = Promise.resolve();
// on open: the device's copy first (at once), then his record; one bound in this visit is kept as it is
core.listeners.add(ev => {
  if (ev !== 'loaded') return;
  const id = cid();
  manifests.delete(id); notKnown.delete(id);
  if (!bound.has(id)){ const d = deviceGet(id); if (d) bound.set(id, { config: d, mind: null }); }
  syncMemory();
  reading = Promise.resolve().then(() => records.get(CONFIG.type, CONFIG.id)).then(r => {
    if (cid() !== id || !r || !r.mind) return;
    // his record comes first: it wins over this device's copy and refreshes it (a record that says modu clears it)
    const b = bound.get(id), same = b && b.config && b.config.mind === r.mind;
    bound.set(id, { config: clone(r), mind: same ? b.mind : null }); devicePut(id, r);
    syncMemory();
  }).catch(() => {});
});
// → a Promise that settles once the open companion's mind is known (his record read)
const ready = () => reading;
// the clock's beat sends again what a failed turn left unsent (before the 主动 round: unsent turns go first)
if (core.ticker && typeof core.ticker.before === 'function') core.ticker.before(() => outside() ? resend().catch(e => console.error(e)) : null);

// door.call(name, req, own, { for }): as call, bound to his handle when one is given (whoFor)
const callFor = (name, req, own, o) => call(name, req, own, whoFor(o));
const door = Object.freeze({
  calls, asks, call: callFor, turn, poke, ask, manifest, resend,
  outside: () => outside(),
  asked,
  // the id of her chat turn (kept on her message as extra.modu_turn): t-<companion>-<send_date>
  turnId: sendDate => makeId('t', sendDate),
  // jobs owner 'core', kind 'door-later' (reach.js runs them as a poke with `due`)
  later,
  // settles once the open companion's mind is known (his record read on open)
  ready,
  DOORS, PHONE_KEYS,
});
// a companion she removes takes this device's copy of his binding with him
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
// app/core/reach.js: 主动: when he writes first, kept promises, [next] and [no-reply], invites (the peek notice is the page's).
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, now, store, clone, param, jobs, bell, records, msgDate, gapWords, isoDay, personaState, parseReply,
  tidyCJK, buildContext, appendToChat, writeChat, addChatCard, prompt, sideCall, loadReach, paused, noticeRules, pronouns, ticker,
  setContextBlock, contextBlocks, dayStatus } = core;

// Everything here rides on the one clock (clock.after) and on jobs owned by 'core'. Nothing writes to her unless
// every one of her limits allows it, and the decider's usual answer is "leave it". The rules, in order:
//   her limits  on/off, her daily cap (default 2; a knob can never raise it), a gap between two of his first
//               messages, quiet hours, a back-off after a failed call, never chasing twice in a row; 暂停 stops all.
//   triggers    real ones only: his status changes (a slot of his day), a long silence crosses a mark, a job comes
//               due. Each costs at most one decider call, ≤ 4 a day.
//   tags        [promise: …] → a force job that keeps it; [next: N] → a job re-checked by the decider when due;
//               [no-reply] → her message marked read, and a reply-later job.
//   asleep      her message while he is asleep gets no reply now: delivered, not read, and a reply-later job
//               at his wake (or, by replies.asleep, a few minutes later: she woke him), through quiet hours and 暂停.
//               a held message is always answered: the job never expires; at his wake if the page is open,
//               else the next time she opens it (dated then); a held message with no live job gets one on the next look.
//   catch-up    jobs due while the page was shut arrive in order, dated when they were due, at most the flood cap
//               of them; the expired ones are dropped and logged, never replayed. And after a day or more away:
//               one message for the time away, at a moment inside it (outside her quiet hours, while he was up,
//               within her cap), dated then; always exactly one, with no decider call (one call, so it is
//               there sooner). It runs before the job round (clock.before), so it looks before she has written.
//   invites     he may ask her into an app, with no closeness gate. The peek notice is an app's rule: the page's.
// What happened (and every skip, with its reason) is kept in one record of his, reach/state.json.
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const MSG_KINDS = ['reach', 'promise', 'next', 'reply-later'];
const knob = (name, fallback) => { const v = param(name, fallback); return v == null ? fallback : v; };
const rnd = { fn: Math.random };
const R = () => rnd.fn();
const pad = n => String(n).padStart(2, '0');
const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const minuteOf = t => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
const dayOf = t => isoDay(new Date(t));
const endOfDay = t => { const d = new Date(t); d.setHours(23, 59, 59, 0); return d.getTime(); };
const herName = () => { const u = core.userName(); return u !== 'You' ? u : 'her'; };   // her own name, from 聊天设置 too
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const clockWords = t => { const d = new Date(t); return `${WEEK[d.getDay()]} ${dayOf(t)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
// every prompt of his first move knows the hour and where he is in his own day (no sun at night)
function partOfDay(t){ const h = new Date(t).getHours(); return h < 5 ? 'the middle of the night, dark outside' : h < 9 ? 'early morning' : h < 11 ? 'morning' : h < 13 ? 'around noon' : h < 17 ? 'afternoon' : h < 19 ? 'early evening' : h < 23 ? 'night, dark outside' : 'late at night, dark outside'; }
// his slot at time t, in words, from his own day (setDayPlan, app/life.js), or '' with no day
function statusAt(t){
  let s = null; try { s = dayStatus ? dayStatus(new Date(t)) : null; } catch { s = null; }
  if (!s) return '';
  if (s.presence === 'asleep') return 'asleep';
  return [s.inChat ? '' : s.what || '', s.where ? `at ${s.where}` : '', s.busy ? '(busy, little time to talk)' : ''].filter(Boolean).join(' ');
}
// what is still open from her side: open threads in his memory (memory-engine), and what she said she would do
// in the last three days (her own words, before the memory job has read them)
const PLAN = /明天|今晚|晚上|待会|一会|等下|下午|周[一二三四五六日末]|要去|准备|打算|考试|比赛|面试|出差|答辩|体检|见面|旅游|旅行|出去玩|回老家|去[^\s，。！？,.!?]{1,6}(玩|几天|[一两二三四五六七]天|一趟|一周)|deadline|tomorrow|tonight|exam|interview|match|trip|travel/i;
function herThreads(t, o = {}){
  const out = [];
  for (const m of (store.memory || []).filter(m => m && Array.isArray(m.threads) && m.threads.length && !m.closed).slice(-2)) out.push(m.threads.join('; '));
  if (o.memoryOnly) return out;
  const hers = chatMsgs().filter(m => m.is_user && t - tOf(m) < 3 * DAY && t - tOf(m) > 0 && PLAN.test(String(m.mes || ''))).slice(-2);
  for (const m of hers) out.push(`she said (${clockWords(tOf(m))}): "${String(m.mes).replace(/\s+/g, ' ').slice(0, 80)}"`);
  return out;
}
const lastLines = (n = 8) => chatMsgs().slice(-n).map(m => `[${clockWords(tOf(m))}] ${m.is_user ? herName() : store.name}: ${String(m.mes || '').replace(/\s+/g, ' ').slice(0, 120)}`).join('\n');

// --- his record: reach/state.json ------------------------------------------------------------------------------
const TYPE = 'reach';
let st = null, stFor = '';
// peek: the page's peek-notice counters were once kept here; an old record keeps the field, read once by the page
const blank = () => ({ v: 1, id: 'state', at: 0, days: {}, lastSent: 0, skips: [], invites: [], missed: [], ignored: {}, declinedDay: '', backoff: { until: 0, n: 0 }, marks: {}, status: '' });
const stKey = () => (core.currentId || '') + '|' + (store.name || '');
async function load(fresh){
  const key = stKey();
  if (st && stFor === key && !fresh) return st;
  let r = null; try { r = await records.get(TYPE, 'state'); } catch {}
  st = Object.assign(blank(), r || {}); stFor = key; written.set(st, sig(st)); return st;
}
// What was last read or written of each state object; save() writes only a state that changed since, so a save()
// after a switch (the open companion's state, just loaded, nothing done to it) leaves the open companion's record as it is
const written = new WeakMap(), sig = s => { const x = Object.assign({}, s); delete x.rev; delete x.at; return JSON.stringify(x); };
let saving = Promise.resolve();
function save(){
  if (!st || !store.name) return saving;
  if (written.get(st) === sig(st)) return saving;   // nothing changed: nothing written
  written.set(st, sig(st));
  const rec = Object.assign({}, st, { at: now().getTime() }); delete rec.rev;
  rec.skips = rec.skips.slice(-100); rec.invites = rec.invites.slice(-40);
  for (const k of Object.keys(rec.days)) if (k < dayOf(now().getTime() - 14 * DAY)) delete rec.days[k];
  // His folder is bound at the call (the state saved is the open companion's now), not when the queue reaches it
  const R0 = records.bound(), S = st;
  saving = saving.then(() => R0.commit(TYPE, rec, { writer: 'core', app: 'reach' })).then(r => { if (r && r.record) S.rev = r.record.rev; }).catch(e => { if (!(e && e.code === 'moved')) console.error(e); });
  return saving;
}
// say() found that the companion it was asked for is no longer the one open (or he was deleted) before a prompt was built:
// nothing was built, sent or written; a job handler gives his job back as it was (jobs.run 'wait')
const MOVED = Object.freeze({ moved: true });
const today = (t, s = st) => { const d = dayOf(t), o = s.days[d] || (s.days[d] = { sent: 0, decided: 0, invites: 0, reads: 0 }); if (o.promises == null) o.promises = 0; return o; };
function skip(why, what, t, note, s = st){
  const e = { at: t || now().getTime(), why: String(why), what: String(what || '') }; if (note) e.note = String(note).slice(0, 80);   // note: the decider's own few words, for the log
  s.skips.push(e); emit('reach', { op: 'skip', skip: e });
  return e;
}

// --- her limits -------------------------------------------------------------------------------------------------
function quietRange(){ const q = knob('initiative.quiet_hours', ['00:30', '08:00']); return Array.isArray(q) && q.length === 2 ? q.map(hm) : [null, null]; }
function inQuiet(t){
  const [a, b] = quietRange(); if (a == null || b == null || a === b) return false;
  const m = minuteOf(t); return a < b ? m >= a && m < b : m >= a || m < b;
}
function quietEnd(t){
  const b = quietRange()[1]; if (b == null) return t;
  const d = new Date(t); d.setHours(Math.floor(b / 60), b % 60, 0, 0); let e = d.getTime(); if (e <= t) e += DAY; return e;
}
// her cap: the number she picked in 设置 is the answer, whatever the default per_day says.
// Until she picks: his knob, and each end of initiative.per_day
function cap(){
  const r = loadReach(); if (r.on === false) return 0;
  if (r.cap !== null && r.cap !== undefined && r.cap !== '' && Number.isFinite(Number(r.cap))) return Math.max(0, Math.floor(Number(r.cap)));
  const c = Number(knob('initiative.default_cap', 2)), pd = knob('initiative.per_day', null);
  const hi = Array.isArray(pd) && Number.isFinite(Number(pd[1])) ? Number(pd[1]) : Infinity;
  return Math.max(0, Math.min(Number.isFinite(c) ? c : 2, hi));
}
const chatMsgs = () => (store.msgs || []).filter(m => !m.is_system);
const lastMsg = () => { const a = chatMsgs(); return a[a.length - 1] || null; };
const tOf = m => { const d = m && msgDate(m); return d ? d.getTime() : 0; };
// → '' when he may write first now, else the reason. o.force: a kept promise or a late reply (not his own first
// move): over the cap and with 主动 off it may still come, never in quiet hours and never while 暂停 is on.
function limits(t, o = {}){
  if (paused()) return 'paused';
  if (inQuiet(t)) return 'quiet';
  if (o.force) return '';
  if (loadReach().on === false) return 'off';
  if (st.backoff.until > t) return 'backoff';
  if (today(t).sent >= cap()) return 'cap';
  if (st.lastSent && t - st.lastSent < Number(knob('initiative.min_gap_min', 120)) * MIN) return 'gap';
  const last = lastMsg();
  if (knob('initiative.never_chase_twice', true) !== false && last && !last.is_user && last.extra && last.extra.modu_reach) return 'chase';
  if (last && last.is_user && last.extra && last.extra.modu_asleep && !last.extra.modu_read) return 'waiting';   // his reply to it is booked for his wake
  const ps = personaState(); if (ps.presence === 'asleep') return 'asleep';
  return '';
}

// --- writing to her ---------------------------------------------------------------------------------------------
// The words of every message of his first are side-call prompts, app/prompts/reach*.txt (read with
// prompt(name, vars)); the same words stay here as each file's fallback (prompts.fallback), so a missing file changes nothing.
const TOLD = {
  // his first message, because of something in his own day
  reach: 'Nobody asked you anything: you are writing to {{user}} first, because of something in your own day{{why}}. It is {{now}}, {{part}}{{status}}. Write one short message, the way you would really text her now, from where you are. Never a check-in, never about the silence itself, never a reproach.',
  // what the chat already holds stays held: he never asks for what he heard, never greets her as if she came in
  'reach-keep': 'The chat above is what you two really said; its last lines:\n{{last_lines}}\nNever ask her for something she already told you there, never ask again what you already asked, and never greet her as if she just arrived (no 来啦 / 回来啦 / 你来了): she has not written. Say only what fits the hour. Do not describe anything of your day that has not happened yet.',
  'reach-threads': 'Still open from her side (you may ask how one of them is going or went, if it fits; at most one, never as a list): {{threads}}',
  // the one message of a time away: written as of a moment inside it, dated then
  'reach-away': 'Nobody asked you anything: you are writing to {{user}} first, at a moment while she was away. It is {{now}}, {{part}}{{status}}. She has not written since {{since}}; if she told you what she would be doing, you know where she is, else you do not know why. Write the one short message you would have sent her then, because of something in your own day or something she told you she would be doing: never about the silence itself, never "where are you", never a reproach, never a greeting, and nothing that happens after that moment.',
  // she told him where she would be: the one message picks up her thread, not only his own day
  'reach-away-plans': 'Before she went quiet she told you: {{plans}}. Your message picks that up, as of this moment: how it is going, whether she got there, something about it you thought of. In your own words, with a little of your own day if it fits; never ask what she already told you.',
  'reach-away-mood': 'Since she went quiet you have been feeling {{mood}}; let it show a little in how you write, never as a reproach and never named outright.',
  'reach-promise': 'Earlier you told her: "{{text}}". Now is the time you meant. Keep that promise in one short message, naturally, as a text to her.',
  // her messages that came while he slept, answered on waking (or, by replies.asleep, they woke him)
  'reach-wake': 'She wrote to you while you were asleep; you have just woken up and are reading it now. Answer her briefly and naturally, as you would on waking; you may say you were asleep, without apologising for it.',
  'reach-woken': 'Her message woke you just now; you were asleep. Answer her briefly and naturally, still a little sleepy, the way you would from bed. Do not pretend you were up.',
  // her held message answered only now, because the page was shut when he woke: dated now, and honest about it
  'reach-late': 'She wrote to you on {{sent}} while you were asleep, and you are only answering it now ({{now}}, {{later}} later). Answer her now, briefly and naturally, from where you are in your own day; do not pretend it just arrived, and if it fits say in a few words why it took you so long, without a long apology.',
  'reach-reply': 'Earlier you read her last message and did not answer then, because of your own day. Now answer it, briefly and naturally; you may say in passing what kept you, without over-apologising.',
  'reach-pay': 'You would like to offer to pay for something she was just looking at ({{title}}): {{words}}. Write one short line offering it, in your own voice, as a small surprise, never a bill and never a favour she owes. Offer, never press. Do not mention apps or buttons.',
  'reach-invite': 'You would like to ask her to do one thing with you on the phone ({{title}}): {{words}}. Write one short line asking, in your own voice, tied to something specific from today (what you are doing, or something she said). Offer, never press: "要不要", never "快来". Do not mention apps or buttons.',
  // the decider's {{trigger}}, one line per trigger; he cannot know she opened the phone (that word made him greet
  // her with 来啦): only time and his own day
  'reach-triggers': ['slot: your own day moved on', 'gap: a quiet stretch went by', 'idle: the chat went quiet a while ago; your day goes on', 'open: a few hours went by since you last talked', 'next: earlier you said you would write again about now', 'due: something you planned is due',
    'away: she has not been around for a while; this is a moment inside that time, and one short message from your own day would be natural now', 'after: she was just looking at something on her phone'].join('\n'),
};
for (const [k, v] of Object.entries(TOLD)) core.prompts.fallback(k, v);
const atWords = t => ({ now: clockWords(t), part: partOfDay(t), status: statusAt(t) ? `; you are ${statusAt(t)}` : '' });
const keepRule = () => prompt('reach-keep', { last_lines: lastLines() || '(nothing yet)' });
const threadsLine = async (t, o) => { const th = herThreads(t, o); return th.length ? prompt('reach-threads', { threads: th.join(' / ') }) : ''; };
const joined = async parts => (await Promise.all(parts)).filter(Boolean).join('\n');
// what she said she would do in her last two days before she went quiet (her trip to 成都, her exam), her own words;
// not what she asked of him (明天早上八点叫我: his promise kept that)
const herPlans = since => chatMsgs().filter(m => m.is_user && tOf(m) <= since && since - tOf(m) < 2 * DAY && PLAN.test(String(m.mes || '')) && !asksAt(String(m.mes || ''))).slice(-2).map(m => String(m.mes).replace(/\s+/g, ' ').slice(0, 80));
const reachTold = (why, t) => joined([prompt('reach', Object.assign({ user: herName(), why: why ? ` (${why})` : '' }, atWords(t))), keepRule(), threadsLine(t)]);
// what is still open from her side (her trip, her exam) is in it, and his card's away mood (params away)
// as of that moment colours it
const awayTold = (at, since, o = {}) => joined([prompt('reach-away', Object.assign({ user: herName(), since: clockWords(since) }, atWords(at))),
  (o.plans || []).length ? prompt('reach-away-plans', { plans: o.plans.map(p => `"${p}"`).join(' / ') }) : '',
  o.mood ? prompt('reach-away-mood', { mood: o.mood }) : '', keepRule(), threadsLine(at, { memoryOnly: (o.plans || []).length > 0 })]);
const promiseTold = text => prompt('reach-promise', { text });
const wakeTold = woken => prompt(woken ? 'reach-woken' : 'reach-wake', {});
const lateTold = (sent, t) => prompt('reach-late', { sent: clockWords(sent), now: clockWords(t), later: (t - sent) < 2 * DAY ? `${Math.round((t - sent) / HOUR)} hours` : `${Math.round((t - sent) / DAY)} days` });
const replyTold = () => prompt('reach-reply', {});
const payTold = (words, title) => prompt('reach-pay', { words, title });
const inviteTold = (words, title) => prompt('reach-invite', { words, title });
// the poke an outside mind gets in place of the decider and the message call: why now, the time since her last
// message and his (seconds), what her cap still allows today, and the ids of his `later` that came due (o.due)
function pokeOf(o, t){
  const since = who => { const m = [...chatMsgs()].reverse().find(x => who === 'her' ? x.is_user : !x.is_user); return m ? Math.max(0, Math.round((t - tOf(m)) / 1000)) : null; };
  return { reason: o.reason || 'tick', since_last: { her: since('her'), his: since('his') }, quiet_until: null, cap_left: Math.max(0, cap() - today(t).sent),
    due: [].concat(o.due || []).map(String), phone: { screen: null } };
}
// one message of his into the chat, through the counted door (sideCall, his own chat model). The time is the job's
// true time (o.at), never before a message already in the chat. → the message, or null (nothing to say).
async function say(told, o = {}, H = null){
  // One bound context for him (H: the handle his round or job was created with; else taken now: companionOf: his
  // folder, name, records, whether he is still open or still there), with his reach state and his last message as they are
  // now. After the model's await only these are used: while she has someone else open, his line goes into his chat, his
  // counts into his own reach record, his [next] into his own jobs, the notice under his name; nothing of the open
  // companion's is read or changed. His request is refused at its sink once he is no longer the companion open since he was
  // bound (requestMoved, store.js: the side call and the door's poke take `for`): nothing is sent, counted or written and
  // MOVED comes back (o.give: the lease his caller took, given back once it is built)
  const chat = H || (core.companionOf ? core.companionOf() : null);
  const settings = core.currentSettings(), t = now().getTime();
  const S = st, last0 = lastMsg();
  // his day as seen at the message's own moment (a catch-up dated inside a time away, a job run late): the
  // context blocks read ctx.opts.at, so no slot that had not begun then is in the prompt
  // his mind outside (the turn door): no prompt is built here; the door's poke is the question and the message
  const door = core.door, out = !!(door && door.outside());
  let built = null;
  try { built = out ? null : buildContext({ userName: core.userName(), settings, at: Math.min(Number(o.at) || t, t), kind: o.kind }); } finally { if (o.give) o.give(); }
  let raw;
  // his reply to a message of hers (reply-later: on waking, or one he let sit) is counted as a chat turn (用量: 聊天)
  const own = () => sideCall(o.call || o.kind || 'reach', built.messages.concat([{ role: 'system', content: told }]), Object.assign({ chat: true, turn: o.kind === 'reply-later', max: 400, settings }, chat ? { for: chat } : {}));
  const live = () => !chat || chat.live();
  const his = async () => live() ? (st || await load()) : S;   // his state: the open one's only while he is open
  const keep = s => live() ? save() : saveFor(chat, s);
  try { raw = door ? await door.poke(() => pokeOf(o, t), own, chat ? { for: chat } : undefined) : await own(); }
  catch(e){ if (e && e.code === 'paused') throw e; if (e && e.code === 'moved' && e.lease) return MOVED; const s = await his(); if (s){ s.backoff = { n: s.backoff.n + 1, until: t + Math.min(6 * HOUR, 30 * MIN * Math.pow(2, s.backoff.n)) }; skip('failed', o.kind, t, '', s); await keep(s); } throw e; }
  const s = await his(); if (!s) return null;
  s.backoff = { until: 0, n: 0 };
  const r = parseReply(raw), text = tidyCJK(r.text || '');
  if (!text || r.noReply){ skip('empty', o.kind, t, '', s); return null; }
  const last = live() ? lastMsg() : last0;
  let due = Number(o.at) || t; if (due < t && inQuiet(due) && !o.asked) due = Math.min(quietEnd(due), t);   // a catch-up is never dated inside her quiet hours (but what she asked for is)
  if (o.since != null && tOf(last) !== o.since){ skip('answered', o.kind, t, '', s); return null; }   // she wrote while he was deciding: the moment has gone
  const at = Math.max(due, tOf(last) + 1);
  const m = { name: chat ? chat.name : store.name, is_user: false, is_name: true, send_date: at, mes: text,
    extra: { modu_emotion: r.emotion, modu_emotion_from: r.labelled ? 'model' : 'none', modu_reach: Object.assign({ kind: o.kind || 'reach' }, o.why ? { why: String(o.why).slice(0, 80) } : {}, o.job ? { job: o.job } : {}) } };
  const here = live();
  // the body glance: one cue on the body seam just before a message of his goes, so a face or a device
  // may look at the phone first. A catch-up after time away (a message dated well before now) does not glance.
  if (here && t - at < 2 * ticker.BEAT) core.publish({ type: 'glance', from: 'phone', kind: o.kind || 'reach', at: t });
  if (chat && chat.gone()) return null;   // removed meanwhile: nothing is written for him
  await appendToChat(m, { announce: true, to: chat });   // into his chat even if she opened someone else meanwhile (no message drawn in hers)
  if (here) core.updatePresence();   // the labels move at once (he wrote, so he is up), not on the next beat
  if (o.count !== false){ today(t, s).sent++; s.lastSent = t; if (dayOf(at) !== dayOf(t)) today(at, s).sent++; }   // a message dated in a day away counts on that day too
  await bookTags({ promises: [], nextContact: r.nextContact }, at, '', s, here ? jobs : core.jobs.bound(chat.records));   // his own 主动 books [next] only: no promise chain past her cap
  if (loadReach().notices) bell.ring({ title: chat ? chat.name : store.name, line: text.replace(/\s+/g, ' ').slice(0, 60), app: 'chat', job: o.job || '', tag: 'modu-reach' }).catch(() => {});
  emit('reach', Object.assign({ op: 'sent', kind: o.kind || 'reach', at }, here ? {} : { away: true, companion: chat.id }));
  if (!here){ await saveFor(chat, s); const out = clone(m); awayOut.add(out); return out; }
  return clone(m);
}
// a message say() wrote for him while she had someone else open: its caller does nothing more on the open companion
const awayOut = new WeakSet();
// his reach record written into HIS folder through his bound records (a context from companionOf), never the open one's
function saveFor(chat, s){
  if (!chat || !s || chat.gone()) return Promise.resolve();
  const rec = Object.assign({}, s, { at: now().getTime() }); delete rec.rev;
  rec.skips = rec.skips.slice(-100); rec.invites = rec.invites.slice(-40);
  for (const k of Object.keys(rec.days)) if (k < dayOf(now().getTime() - 14 * DAY)) delete rec.days[k];
  return chat.records.commit(TYPE, rec, { writer: 'core', app: 'reach' }).then(r => { if (r && r.record) s.rev = r.record.rev; }).catch(e => console.error(e));
}
// his reply's [promise] and [next], when it landed while she had someone else open (turn.js answered): booked as the
// 'message' listener below would, in HIS folder (his jobs, his reach record), with her message before it
async function bookFor(chat, d, hers){
  if (!chat || chat.live() || chat.gone() || !d || (core.door && core.door.outside())) return 0;
  let s = null; try { s = Object.assign(blank(), (await chat.records.get(TYPE, 'state')) || {}); } catch { return 0; }
  const r = { promises: (d.extra && d.extra.modu_promises) || [], nextContact: d.extra ? d.extra.modu_next_contact : null };
  const h = hers && hers.is_user && FOR_HIM.test(String(hers.mes || '')) ? hers : null;
  if (!r.promises.length && h) r.promises = implied(d.mes, String(h.mes || ''), now().getTime());
  if (!r.promises.length && r.nextContact == null) return 0;
  await bookTags(r, now().getTime(), h ? String(h.mes || '') : '', s, core.jobs.bound(chat.records));
  await saveFor(chat, s);
  return r.promises.length + (r.nextContact != null ? 1 : 0);
}

// --- the reply tags ---------------------------------------------------------------------------------------------
const CN = { 零: 0, 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const num = s => { if (/^\d+(\.\d+)?$/.test(s)) return Number(s); if (s === '十') return 10; const m = /^([一二两三四五六七八九])?十([一二三四五六七八九])?$/.exec(s); if (m) return (m[1] ? CN[m[1]] : 1) * 10 + (m[2] ? CN[m[2]] : 0); return CN[s] != null ? CN[s] : null; };
// when a promise means, from its own words ("两小时后告诉你", "晚上给你打电话", "in 20 minutes"); else in an hour.
// a promise tied to his own day ("出门前说一声", "到了告诉你", "忙完找你") is due when that slot of his day
// begins or ends (slots: today's day record, app/life.js), not an hour after it was made
// a clock time in it ("晚上九点", "21:00", "九点半", "9pm") is the time, the next one after t (晚上/下午 make it
// the evening's; 明天 the next day's); a promise with no time of its own ("我会到") takes the clock time she named in her
// message just before (hers), so a promise for the 21:00 she named is due at 21:00, not in an hour
function promiseAt(text, t, slots, hers){
  const s = String(text || ''); let m;
  if ((m = /([\d.]+|[一二两三四五六七八九十]+)\s*(分钟|分|小时|个小时|钟头|minutes?|mins?|hours?|h)(?![点:：])/i.exec(s)) && !/[点:：]/.test(s.slice(Math.max(0, m.index - 1), m.index))){ const n = num(m[1]); if (n != null) return t + Math.round(n * (/分|min/i.test(m[2]) ? MIN : HOUR)); }
  const own = clockAt(s, t);
  // a time of his with no day or part of day of its own ("七点五十准时") is read next to the time she asked
  // for ("明天早上八点叫我"): the same clock time nearest hers (within 3 hours), so it is tomorrow morning, not tonight
  if (own != null && hers && !DAYPART.test(s)){
    const named = clockAt(hers, t); let best = own;
    if (named != null) for (let k = -2; k <= 2; k++){ const c = own + k * 12 * HOUR; if (c > t && Math.abs(c - named) < Math.abs(best - named)) best = c; }
    if (named != null && Math.abs(best - named) <= 3 * HOUR) return best;
  }
  if (own != null) return own;
  if (/半小时|half an hour/i.test(s)) return t + 30 * MIN;
  const ahead = (slots || []).filter(x => x && x.at > t).sort((a, b) => a.at - b.at), cur = (slots || []).filter(x => x && x.at <= t && (!x.until || t < x.until)).pop();
  const moves = ahead.filter(x => !cur || x.where !== cur.where);
  if (/出门|出发|走之前|走前|动身|上班前|去.{0,8}之?前|before (i|you)? ?(go|leave|head)/i.test(s) && moves.length) return Math.max(t + 5 * MIN, moves[0].at - 10 * MIN);
  if (/到了|到家|到地方|到那|when i (get|arrive)|once i'?m there/i.test(s) && moves.length) return Math.max(t + 5 * MIN, moves[0].at + 15 * MIN);
  if (/忙完|下班|收工|结束|弄完|干完|after work|when i'?m done|finish/i.test(s) && cur){ const end = cur.until || (ahead[0] && ahead[0].at); if (end && end > t) return end + 5 * MIN; }
  if (/一会|待会|等下|等会|马上|soon|in a bit/i.test(s)) return t + 20 * MIN;
  const at = (h, plus) => { const d = new Date(t + (plus || 0)); d.setHours(h, 0, 0, 0); return d.getTime(); };
  if (/明天|明早|tomorrow/i.test(s)) return at(/晚|evening|night/i.test(s) ? 20 : /下午|afternoon/.test(s) ? 15 : 9, DAY);
  if (/晚上|今晚|tonight|evening/i.test(s)){ const e = at(20); return e > t ? e : t + HOUR; }
  if (/下午|afternoon/i.test(s)){ const e = at(15); return e > t ? e : t + HOUR; }
  const named = hers ? clockAt(hers, t) : null; if (named != null && named - t <= DAY) return named;
  return t + HOUR;
}
const DAYPART = /明天|明早|明晚|今天|今晚|今早|早上|早晨|上午|中午|下午|傍晚|晚上|凌晨|半夜|夜里|tomorrow|tonight|today|morning|afternoon|evening|\b(am|pm)\b/i;
// her message asks him to do something for her at a time (叫我 / 提醒我 / 来接我 at 八点): a promise he makes
// in answer is hers too, so it comes at its time even inside her quiet hours (her own request beats them), and when his
// reply has no [promise] tag but agrees to it, the promise is booked all the same (a model that forgets the tag)
const ASKS = /叫我|喊我|叫醒|提醒我|打给我|给我打|打电话给我|来接我|接我|陪我|找我|call me|wake me|remind me|text me|pick me up/i;
// a request for something ahead: never one about the past (昨天八点你都没来接我) or a question back (你找我干嘛)
const asksAt = hers => !!hers && ASKS.test(hers) && !/昨天|前天|上次|刚才|刚刚|都没|没来|没叫|干嘛|为什么/.test(hers) && clockAt(hers, 0) != null;
const REFUSE = /不行|不要|不能|没法|做不到|办不到|不了|算了|恐怕|不好意思|对不起|抱歉|可能|来不及|出门了|sorry|can'?t|cannot|won'?t|not able/i;
// a whole yes: a line that is one (好呀 / 行 / 嗯嗯 / ok), or says 准时 / 一定 / 放心 / 没问题; never 好累, 还行, 不好意思
const AGREE = /^(好+[呀啊的吧嘞哒呢~～！!。]*|好的|行+[吧啊]?|可以[呀啊的]?|嗯+[嗯呢]*|ok(ay)?|sure|will do)$|准时|一定|放心|没问题|包在我身上|记住了|收到/i;
const NEAR = 60 * MIN;   // a time of his counts as hers within an hour of it (七点五十 for 八点)
// → [promise text] for his reply (no tag of his own) that really agrees to her request for a time ahead, else []: his line with a
// time when that time is within an hour of hers ("七点五十准时"), else her own request (its time)
function implied(mes, hers, t){
  if (!asksAt(hers)) return [];
  const lines = String(mes || '').split(/\n+/).map(x => x.trim()).filter(Boolean), named = clockAt(hers, t);
  if (!lines.length || named == null || lines.some(l => REFUSE.test(l))) return [];
  const timed = lines.find(l => clockAt(l, t) != null && Math.abs(promiseAt(l, t, null, hers) - named) <= NEAR);
  if (!timed && !lines.some(l => AGREE.test(l.replace(/[\s，,]+$/, '')))) return [];
  return [(timed || String(hers)).slice(0, 200)];
}
// → ms of the clock time the words name, the next one after t, or null. "一点" alone is "a little", never one o'clock.
const FOR_HIM = /你|来接|接我|找我|叫我|陪我|给我|提醒我|等我|call me|text me|pick me|wake me|remind me|\byou\b/i;
// the minutes may be words or bare digits ("七点五十", "八点零五", "7点50"), not only with 分
const CLOCK = /(\d{1,2})\s*[:：]\s*(\d{2})|(\d{1,2}|十[一二]?|[一二两三四五六七八九十])\s*点\s*(半|一刻|三刻|(\d{1,2})\s*分|(\d{2})(?![\d天个号日周])|([二三四五]?十[一二三四五六七八九]?|零[一二三四五六七八九])(?![个天号日周人位块次])\s*分?)?|\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/gi;
function clockAt(text, t){
  const s = String(text || '');
  for (const m of s.matchAll(CLOCK)){
    let h, mi = 0, ap = '';
    if (m[1] != null){ h = Number(m[1]); mi = Number(m[2]); }
    else if (m[3] != null){
      if (m[3] === '一' && !m[4] && !/(凌晨|早上|上午|中午|下午|晚上|夜里|半夜)$/.test(s.slice(Math.max(0, m.index - 3), m.index)) && !/^一点钟/.test(s.slice(m.index))) continue;
      h = /\d/.test(m[3]) ? Number(m[3]) : num(m[3]); mi = m[4] === '半' ? 30 : m[4] === '一刻' ? 15 : m[4] === '三刻' ? 45 : m[5] != null ? Number(m[5]) : m[6] != null ? Number(m[6]) : m[7] != null ? (m[7][0] === '零' ? CN[m[7][1]] : num(m[7])) : 0;
    } else { h = Number(m[8]) % 12; mi = Number(m[9]) || 0; ap = m[10].toLowerCase(); if (ap === 'pm') h += 12; }
    if (h == null || !(h >= 0 && h <= 24) || !(mi >= 0 && mi < 60)) continue;
    // the part of the day is the word just before this time ("明天早上八点…，晚上再聊" is 08:00); the whole
    // sentence only when nothing stands next to it and it names one part of the day only
    const near = s.slice(Math.max(0, m.index - 4), m.index), PM = /晚上|今晚|明晚|夜里|半夜|下午|傍晚|tonight|evening|afternoon/i, AM = /凌晨|早上|早晨|上午|明早|一早|morning/i, NOON = /中午/;
    const pick = re => re.test(near) || (!PM.test(near) && !AM.test(near) && !NOON.test(near) && [PM, AM, NOON].filter(x => x.test(s)).length === 1 && re.test(s));
    const pm = pick(PM), noon = pick(NOON), am = pick(AM), w = PM.test(near) || AM.test(near) || NOON.test(near) ? near : s;
    if (!ap && pm && h === 12 && /晚上|夜里|半夜|今晚/.test(w)) h = 24;
    else if (!ap && ((pm && h < 12 && !(h <= 3 && /半夜|夜里/.test(w))) || (noon && h < 6))) h += 12;
    const d = new Date(t); d.setHours(0, 0, 0, 0);
    const dayWord = /明天|明早|明晚|tomorrow/i, today = /今天|今晚|今早|tonight|today/i, before = s.slice(Math.max(0, m.index - 8), m.index);
    let c = d.getTime() + (dayWord.test(before) || (!today.test(before) && dayWord.test(s) && !today.test(s)) ? DAY : 0) + h * HOUR + mi * MIN;
    // "九点" said in the evening: tonight's; "八点叫我" said at 23:00 is tomorrow 08:00 (the next of 8 and 20 o'clock)
    if (c <= t && !ap && !pm && !am && !noon && h < 12) while (c <= t) c += 12 * HOUR;
    while (c <= t) c += DAY;
    return c;
  }
  return null;
}
// s, J: whose reach state and jobs; his day's slots from his own folder too
async function bookTags(r, t, hers, s = st, J = jobs){
  let slots = null;
  if ((r.promises || []).length && core.day){ try { const d = J === jobs ? await core.day.get(dayOf(t)) : core.day.shape(await J.records.get(core.DAY_TYPE, dayOf(t)) || {}); slots = d ? d.slots : null; } catch { slots = null; } }
  for (const p of (r.promises || []).slice(0, 3)){
    // each kept promise is one paid call, so at most initiative.promises_per_day (6) are booked a day; the rest are not
    if (s && today(t, s).promises >= Number(knob('initiative.promises_per_day', 6))){ skip('promise-cap', 'promise', t, p, s); continue; }
    if (s) today(t, s).promises++;
    const at = promiseAt(p, t, slots, hers);
    // payload.due: the true time it was meant for; a job moved later (quiet hours, a retry) is still dated then
    // payload.asked: made at her request for that time (within an hour of the time she named), so her quiet
    // hours do not hold it; any other promise of the same turn still waits for them
    const named = asksAt(hers) ? clockAt(hers, t) : null, asked = named != null && Math.abs(at - named) <= NEAR;
    await J.add({ owner: 'core', kind: 'promise', at, expire: at + DAY, force: true, payload: Object.assign({ text: String(p).slice(0, 200), made: t, due: at }, asked ? { asked: true } : {}) });
  }
  if (r.nextContact != null && Number.isFinite(Number(r.nextContact))){
    const at = t + Math.min(24 * 60, Math.max(5, Number(r.nextContact))) * MIN;
    await J.add({ owner: 'core', kind: 'next', at, expire: at + 3 * HOUR, payload: { min: Number(r.nextContact), made: t } });
  }
}
// her message, read and not answered (the [no-reply] tag, or the decider's "read"): a read mark on it, and a reply later
// H: whose message it is; while he is open, as always; away (she opened someone else meanwhile), the mark goes onto
// her message in his own chat.jsonl and the job into his own folder (s: his reach state, saved by the caller)
async function readLater(t, why, H = null, s = st){
  const away = !!(H && !H.live());
  if (away && H.gone()) return null;
  const msgs = away ? (await H.msgs()).filter(m => !m.is_system) : chatMsgs(), hers = msgs[msgs.length - 1];
  if (!hers || !hers.is_user) return null;
  if (away && hers.extra && hers.extra.modu_read) return null;
  hers.extra = Object.assign({}, hers.extra, { modu_read: t }); if (away) await H.put(hers); else await writeChat();
  emit('reach', Object.assign({ op: 'read', at: t, msg: tOf(hers) }, away ? { away: true, companion: H.id } : {}));
  if (s) today(t, s).reads++;
  const [lo, hi] = [].concat(knob('replies.busy_delay_min', [10, 60])).map(Number);
  let at = t + Math.round(((lo || 10) + R() * Math.max(0, (hi || 60) - (lo || 10))) * MIN);
  if (!away && personaState().presence === 'asleep' && core.day){ /* his wake comes with his day: the job waits for it */ at = Math.max(at, t + 6 * HOUR); }
  return (away ? H.jobs : H && H.live() ? H.jobs : jobs).add({ id: 'reply-' + tOf(hers), owner: 'core', kind: 'reply-later', at, payload: { msg: tOf(hers), why: why || 'no-reply' } });   // never expires (her message is always answered)
}
// the options her chat turn passes to send: [next] always while 主动 may happen; [no-reply] only in a busy slot
// of his, and at most replies.read_no_reply.max_per_day a day; [promise] always (a promise is kept with 主动 off too)
// later: true while he is asleep (send asks nothing of the model; the reply is booked for his wake, below), unless
// replies.asleep is 'reply' (a card whose companion answers at night). 暂停 stops his life, so then he answers as usual.
function sendOptions(){
  if (!store.name || paused()) return { next: false, noReply: false, promise: false };
  // his mind outside: the phone never decides he is asleep or busy, and asks for no tag (his `later` is his own)
  if (core.door && core.door.outside()) return { next: false, noReply: false, later: false, promise: false };
  const t = now().getTime(), on = loadReach().on !== false, ps = personaState();
  const max = Number(knob('replies.read_no_reply.max_per_day', 1));
  // until she has had one reply from him, he answers, asleep or busy or not (a first message that
  // waits till morning is no welcome); after that first exchange the asleep hold and [no-reply] apply as usual
  if (!answeredOnce()) return { next: on, noReply: false, later: false, promise: true };
  const later = ps.presence === 'asleep' && String(knob('replies.asleep', 'defer_to_wake')) !== 'reply';
  return { next: on, noReply: !later && on && !!(ps.busy || ps.presence === 'busy') && (!st || today(t).reads < max), later, promise: true };
}
// whether a message of his has ever followed one of hers in this chat (his greeting alone is not a reply)
function answeredOnce(){
  let her = false;
  for (const m of store.msgs){ if (!m) continue; if (m.is_user) her = true; else if (her && !m.is_system) return true; }
  return false;
}
// her message while he slept (send's 'deferred' event): one reply-later job for all of them, at his wake (wakeAt: his own
// day, else the quiet hours) and 5–20 minutes to pick up the phone; replies.asleep a number N: she wakes him, about N
// minutes (never after his wake). The job keeps to her quiet hours and 暂停 like every job of his (run, below).
async function bookWake(t){
  const msgs = chatMsgs(); let i = msgs.length;
  while (i > 0 && msgs[i - 1].is_user) i--;
  const first = msgs[i]; if (!first) return null;
  const k = knob('replies.asleep', 'defer_to_wake'), woke = core.wakeAt ? core.wakeAt(t) : null;
  let at = (woke || t + 6 * HOUR) + Math.round((5 + R() * 15) * MIN), woken = false;
  if (typeof k === 'number' && isFinite(k) && k >= 0){ const n = t + Math.round(k * (0.7 + R() * 0.6) * MIN); if (n < at){ at = n; woken = true; } }
  // no expiry at all: a held message is always answered, at his wake or, the page shut then, when she next opens it
  return jobs.add({ id: 'reply-' + tOf(first), owner: 'core', kind: 'reply-later', at, payload: { msg: tOf(first), why: woken ? 'woken' : 'asleep' } });
}
// her messages at the end of the chat that wait for his reply (held while he slept, or read and let sit) have a
// live job (pending, no expiry: one booked by an older version may carry one); when none has, one is booked now, at his wake
// (now if he is up). Looked at once per message and page load; run() never answers twice (a reply of his after it ends it).
// one he answered with silence (an empty or [no-reply] answer, modu_quiet) is finished, never booked again
const held = m => !!(m && m.is_user && m.extra && (m.extra.modu_asleep || m.extra.modu_read) && !m.extra.modu_quiet);
// a kept promise of his is not an answer to her: her messages before it still wait for his reply
const answers = m => !m.is_user && !(m.extra && m.extra.modu_reach && m.extra.modu_reach.kind === 'promise');
function waitingHers(){ const msgs = chatMsgs(), out = []; for (let i = msgs.length - 1; i >= 0 && !answers(msgs[i]); i--) if (msgs[i].is_user) out.unshift(msgs[i]); return out; }
const looked = new Set();
async function keepHeld(t, H = null){
  const J = H ? H.jobs : jobs;
  const all = waitingHers(), hers = all.filter(held); if (!hers.length) return null;
  const key = tOf(hers[hers.length - 1]); if (looked.has(key) || t - key < 2 * ticker.BEAT) return null;   // just sent: its own job is being booked
  looked.add(key);
  const times = new Set(all.map(tOf));
  let live = []; try { live = (await J.list({ owner: 'core', kind: 'reply-later', state: 'pending' })).filter(j => j.payload && times.has(j.payload.msg) && j.expire == null); } catch {}
  if (live.length || (H && !H.live())) return null;   // she left him meanwhile: looked at again on his next open
  const first = hers[0], asleep = !!(first.extra && first.extra.modu_asleep && !first.extra.modu_read);
  const woke = personaState().presence === 'asleep' && core.wakeAt ? core.wakeAt(t) : null, at = woke ? woke + Math.round((5 + R() * 15) * MIN) : t;
  skip('rebooked', 'reply-later', t);
  return J.add({ id: 'reply-' + tOf(first) + '-' + t.toString(36), owner: 'core', kind: 'reply-later', at, payload: { msg: tOf(first), why: asleep ? 'asleep' : 'no-reply' } });
}

// --- the decider (app/prompts/decider.txt) ------------------------------------------------------------------------
function gapFeeling(ms){
  if (ms == null) return 'you have not talked yet';
  const h = ms / HOUR;
  return h < 1 ? 'a little while; it still feels like now' : h < 6 ? 'a few hours; your day went on' : h < 24 ? 'since earlier today or yesterday; she crosses your mind now and then'
    : h < 72 ? 'a couple of days; you have thought of her' : 'a long time; whatever kept her, you would not reproach her';
}
// what just happened, in words (app/prompts/reach-triggers.txt: "<trigger>: <words>" a line)
async function triggerWords(trigger){
  for (const l of (await prompt('reach-triggers', {})).split('\n')){ const i = l.indexOf(':'); if (i > 0 && l.slice(0, i).trim() === trigger) return l.slice(i + 1).trim(); }
  return String(trigger);
}
let deciderHook = null;
// → { do: 'leave' | 'read' | 'message' | 'invite', in_min, kind, why }. t: the moment it is about (a moment inside a time away
// for the catch-up); o.count: the day whose decider count it takes (now)
// o.for: the round's handle (the request is refused as 'moved' at its sink once he is no longer the one open: the decider
// is never asked with another's lines); o.s: the round's own reach record, whose decider count it takes
async function decide(trigger, t, kinds, o = {}){
  today(o.count || t, o.s || st).decided++;
  const ps = personaState(), p = pronouns(), last = lastLines(8);
  const lm = lastMsg(), st0 = o.count && o.count !== t ? statusAt(t) : '';
  const vars = { char: store.name, user: herName(), pronoun: p.zh || '他', pronoun_en: p.en || 'he/him', now: `${clockWords(t)} (${partOfDay(t)})`,
    status: o.count && o.count !== t ? (st0 ? `${store.name} is ${st0}` : 'your own day went on') : (ps.words || ''), gap: gapFeeling(lm ? t - tOf(lm) : null), trigger: await triggerWords(trigger), last_lines: last || '(nothing yet)',
    threads: herThreads(t).join('\n') || '(none)',
    today_count: String(today(t).sent), cap: String(cap()), invite_kinds: kinds.length ? kinds.join(', ') : 'none', lang: core.chatLanguage ? core.chatLanguage() : '' };
  let raw = '';
  const built = () => { if (o.give) o.give(); };   // the lease is given back before the model is asked
  const sink = o.for ? { for: o.for } : {};
  if (deciderHook){ built(); const m = core.requestMoved ? core.requestMoved(sink) : null; if (m) throw m; raw = await deciderHook(vars); }   // the test seam is a sink too
  else { const text = await prompt('decider', vars); built(); if (!text) return { do: 'leave', in_min: 0, kind: '', why: 'no prompt' }; raw = await sideCall('decider', [{ role: 'system', content: text }], Object.assign({ max: 120 }, sink)); }
  let j = null; try { j = JSON.parse((/\{[\s\S]*\}/.exec(String(raw || '')) || ['null'])[0]); } catch { j = null; }
  const what = j && ['leave', 'read', 'message', 'invite'].includes(j.do) ? j.do : 'leave';
  return { do: what, in_min: Math.max(0, Math.min(180, Math.round(Number(j && j.in_min) || 0))), kind: String((j && j.kind) || ''), why: String((j && j.why) || '').slice(0, 80) };
}

// --- invites (no closeness gate) ---------------------------------------------------------
let inviteSource = () => [];
// the page says which invites the apps offer: fn() → [{ kind, app, words, title, hours?: [from, to] (his hours it fits),
//   after?: [app ids] (only within `within_min` (120) minutes after she was in one of them), rare?: true }]. The core names no app.
function invites(fn){ inviteSource = typeof fn === 'function' ? fn : () => []; }
const offered = () => { try { return (inviteSource() || []).filter(x => x && x.kind && x.app); } catch { return []; } };
// pure: which kinds may be offered now. s: the state record; c: { t, offers, free, herLastAt, lastIn: { app: ms }, stateOk, rand }
function inviteRule(s, c){
  const t = c.t, d = dayOf(t), rand = c.rand || Math.random, out = [];
  if (!c.herLastAt || t - c.herLastAt > 3 * DAY) return out;
  const list = s.invites || [];
  if (list.some(i => i.state === 'open')) return out;
  if (s.declinedDay === d) return out;
  if (list.filter(i => dayOf(i.at) === d).length >= Number(knob('invite.per_day', 1))) return out;
  if (list.filter(i => t - i.at < 7 * DAY).length >= Number(knob('invite.per_week', 3))) return out;
  const h = new Date(t).getHours();
  const seen = new Set();
  for (const o of c.offers || []){
    const k = o.kind; if (!k || seen.has(k)) continue;
    if (!c.free && o.gate !== false) continue;                                  // his slot must be free, except for an offer with no gate (代付)
    if (c.stateOk === false && o.gate !== false) continue;                       // a card's own state may gate invites, never one with gate: false (代付)
    let p = 1;
    if (Array.isArray(o.hours) && o.hours.length === 2 && !(h >= Number(o.hours[0]) && h < Number(o.hours[1]))) continue;   // only in his hours that fit it (an evening thing)
    if (Array.isArray(o.after) && o.after.length){                              // only right after she was in one of those apps (代付)
      const at = Math.max(0, ...o.after.map(a => Number((c.lastIn || {})[a]) || 0));
      if (!at || t - at > Number(o.within_min || 120) * MIN) continue;
    }
    if (o.rare){                                                                // rare: at most once a week, with a small chance
      if (list.filter(i => i.kind === k && t - i.at < 7 * DAY).length >= Number(knob('invite.rare_per_week', 1))) continue;
      p = Number(knob('invite.rare_chance', 0.2));
    }
    seen.add(k);
    const ig = (s.ignored || {})[k]; if (ig && ig.n >= 2 && ig.until > t) p *= 0.5;   // two ignored in a row: half, for a week
    if (rand() < p) out.push(k);
  }
  return out;
}
async function inviteContext(t){
  const ps = personaState();
  const her = [...chatMsgs()].reverse().find(m => m.is_user);
  const lastIn = {}; try { for (const e of await core.eventList({ days: 1 })) if (e.who === 'her' && e.app && (e.at || 0) > (lastIn[e.app] || 0)) lastIn[e.app] = e.at; } catch {}
  let stateOk = true; const key = knob('invite.state_key', null);
  if (key && core.state){ try { const v = await core.state.get(String(key)); stateOk = !!v && v.value >= Number(knob('invite.state_min', 0)); } catch { stateOk = false; } }
  return { t, offers: offered(), free: ps.presence !== 'asleep' && !ps.busy && ps.presence !== 'busy', herLastAt: Math.max(tOf(her), Number(st.herSeen) || 0), lastIn, stateOk, rand: R };
}
async function invite(kind, t, why, H = null, give = null){ const S0 = st;
  const x = offered().find(o => o.kind === kind); if (!x){ if (give) give(); return null; }
  const m = await say(await (x.pays ? payTold : inviteTold)(x.words, x.title || x.app), { kind: 'invite', why, at: t, give }, H);
  if (!m || m === MOVED) return m === MOVED ? MOVED : null;
  // written for him while she was elsewhere: the card goes into HIS chat, the invite into his own record and jobs
  const away = !!H && (awayOut.has(m) || !H.live());
  if (away && H.gone()) return null;
  const id = 'inv' + t.toString(36), S = away ? S0 : st, J = H ? H.jobs : jobs;
  S.invites.push(Object.assign({ id, kind, app: x.app, at: t, state: 'open' }, x.pays ? { pays: true } : {})); today(t, S).invites++;
  await addChatCard({ kind: 'invite', app: x.app, line: x.words, id, type: kind }, away ? { to: H } : {});
  if (away){ await J.add({ id: 'invite-end-' + id, owner: 'core', kind: 'invite-end', at: endOfDay(t), payload: { invite: id } }); emit('reach', { op: 'invite', invite: id, kind, at: t, away: true, companion: H.id }); await saveFor(H, S); return id; }
  await J.add({ id: 'invite-end-' + id, owner: 'core', kind: 'invite-end', at: endOfDay(t), payload: { invite: id } });
  emit('reach', { op: 'invite', invite: id, kind, at: t }); await save();
  return id;
}
// her answer on the card: 'yes' (the page opens the app) or 'no' (no new invite that day)
async function answerInvite(id, answer){
  await load(); const i = st.invites.find(x => x.id === id); if (!i || i.state !== 'open') return i ? clone(i) : null;
  const t = now().getTime();
  i.state = answer === 'yes' ? 'accepted' : 'declined'; i.ended = t;
  if (i.state === 'declined') st.declinedDay = dayOf(t);
  if (i.state === 'accepted') delete st.ignored[i.kind];
  await save(); emit('reach', { op: 'invite', invite: id, state: i.state });
  return clone(i);
}
const inviteState = id => { const i = st && st.invites.find(x => x.id === id); return i ? i.state : ''; };
const inviteOf = id => { const i = st && st.invites.find(x => x.id === id); return i ? clone(i) : null; };
// an invite she let pass may be named once, lightly, later, and only in a good mood (a block in his prompt)
function missedLine(){
  const m = st && (st.missed || []).find(x => !x.mentioned && now().getTime() - x.at < 3 * DAY);
  return m ? `You had told her: "${m.text}", and the time came while she was not around, so it did not happen. If it fits, you may mention it once, lightly; do not make a thing of it.` : '';
}
function reachLine(){ return [missedLine(), inviteLine()].filter(Boolean).join('\n'); }
function inviteLine(){
  if (!st || moodClass(personaState()) !== 'good') return '';
  const i = [...st.invites].reverse().find(x => x.state === 'ignored' && !x.mentioned && now().getTime() - x.ended < 3 * DAY);
  if (!i) return '';
  const x = offered().find(o => o.kind === i.kind);
  return `Yesterday or so you asked her (${x ? x.words : i.kind}) and she did not come. You may mention it once, lightly, at a natural moment, only if the mood is good. Never guilt, never repeat it.`;
}

// --- his mood, in three (the invite line above; a page's rule may ask it too) ---------------------------------------
function moodClass(ps){
  const w = String(ps.moodWord || '').toLowerCase(), m = String(ps.mood || '');
  if (/tired|low|sad|worried|down|累|低落|难过/.test(w) || ['sadness', 'anger'].includes(m)) return 'low';
  if (/playful|content|happy|good|joy|开心|愉快/.test(w) || ['joy', 'relief'].includes(m)) return 'good';
  return 'neutral';
}
// An app's rule is never the core's. The peek notice is
// the page's (app/scheduler.js, with its own record); the older names reach.peekRule and reach.peekDecide stay (contracts
// only grow) and forward to what the page lends with reach.lend({ peekRule, peekDecide }); until then the rule tells
// nothing and the decision never says.
const lent = {};
function lend(o){ for (const [k, f] of Object.entries(o || {})) if (typeof f === 'function') lent[k] = f; return Object.keys(lent); }
const peekRule = (e, w) => lent.peekRule ? lent.peekRule(e, w) : '';
const peekDecide = (p, c) => lent.peekDecide ? lent.peekDecide(p, c) : { say: false, p: Object.assign({ last: 0, count: 0, seen: 0 }, p || {}) };
// his record as it was last read, for a rule that must answer at once (a notice rule): a copy, or null before it is read
const current = () => st && stFor === (core.currentId || '') + '|' + (store.name || '') ? clone(st) : null;

// --- triggers and the round ---------------------------------------------------------------------------------------
// consider(trigger): her limits first (no call spent on a no), then the decider, then what it chose
// H: the handle of the round that asks (check, a job, reach.consider), else taken now. The decider's prompt is built under
// the lease; after its answer everything is done for HIM: while he is still open, as always; if she has opened
// someone else meanwhile, what it chose goes into his own folder (his reach record, his jobs, the read mark on his chat), and
// a message it says to write now is booked for him as a reach job due now, which runs when he is next open (nothing is built
// from another's store); deleted meanwhile, nothing at all
async function consider(trigger, t, open, H = null){
  H = H || (core.companionOf ? core.companionOf() : null);
  const S = st;
  const why = limits(t); if (why){ skip(why, trigger, t, '', S); return null; }
  if (today(t, S).decided >= Number(knob('initiative.decider_per_day', 4))){ skip('decider-cap', trigger, t, '', S); return null; }
  // his mind outside: no decider call and no invites (door 0.1); the one poke below asks him whether and what
  const out = !!(core.door && core.door.outside());
  const give = H && !out ? H.hold() : () => {};
  let d, kinds;
  try {
    kinds = out ? [] : open || inviteRule(S, await inviteContext(t));
    if (out){ today(t, S).decided++; d = { do: 'message', in_min: 0, kind: '', why: trigger }; }
    else try { d = await decide(trigger, t, kinds, { give, for: H, s: S }); } catch(e){
      // She opened another before the decider was asked for him: nothing was asked; his count is given back, no back-off
      if (e && e.code === 'moved' && e.lease){ const o = today(t, S); if (o.decided > 0) o.decided--; return null; }
      if (!(e && e.code === 'paused')) { S.backoff = { n: S.backoff.n + 1, until: t + 30 * MIN }; skip('failed', 'decider', t, '', S); } return null; }
  } finally { give(); }
  emit('reach', { op: 'decided', trigger, decision: d, at: t });
  if (H && !H.live()) return awayDecided(H, S, d, trigger, t, kinds);
  if (d.do === 'leave'){ skip('leave', trigger, t, d.why, S); return d; }
  if (d.do === 'read'){ const last = lastMsg(); if (last && last.is_user && !(last.extra && last.extra.modu_read)) await readLater(t, 'decider', H); else skip('leave', trigger, t, '', S); return d; }
  if (d.do === 'invite' && !kinds.includes(d.kind)){ skip('invite-closed', d.kind, t, '', S); return d; }
  if (d.in_min > 0){ await (H ? H.jobs : jobs).add({ owner: 'core', kind: 'reach', at: t + d.in_min * MIN, expire: endOfDay(t), payload: { why: d.why, trigger, invite: d.do === 'invite' ? d.kind : '' } }); return d; }
  const g2 = H && !out ? H.hold() : null;   // his message's prompt: under the lease too
  let m = null;
  if (d.do === 'invite') m = await invite(d.kind, t, d.why, H, g2);
  else if (out){ try { await say('', { kind: 'reach', why: d.why, at: t, reason: 'tick' }, H); } catch(e){ if (!(e && e.code === 'paused')) console.error(e); } }
  else { try { m = await say(await reachTold(d.why, t), { kind: 'reach', why: d.why, at: t, give: g2 }, H); } finally { if (g2) g2(); } }
  if (m === MOVED) return awayDecided(H, S, d, trigger, t, kinds);   // the lease ran out first: booked for him instead
  return d;
}
// what the decider chose for him, done in his own folder (she has someone else open): see consider
async function awayDecided(H, S, d, trigger, t, kinds){
  if (!H || H.gone()) return d;
  if (d.do === 'leave') skip('leave', trigger, t, d.why, S);
  else if (d.do === 'read') await readLater(t, 'decider', H, S);
  else if (d.do === 'invite' && !kinds.includes(d.kind)) skip('invite-closed', d.kind, t, '', S);
  else await H.jobs.add({ owner: 'core', kind: 'reach', at: t + Math.max(0, d.in_min) * MIN, expire: endOfDay(t), payload: { why: d.why, trigger, invite: d.do === 'invite' ? d.kind : '', made: t } });
  await saveFor(H, S);
  return d;
}
// --- a time away ----------------------------------------------------------------------------------------
// The page is shut while she is away, so nothing of his can happen then; on the first look after a day or more away
// (initiative.catchup_after_hours, 20) there is one message for the whole time, about one moment inside it: outside her
// quiet hours, while he was up (his day, setDayPlan), within her cap for that day and the gap after his last first message.
// Exactly one message, dated then; it costs one call (≤ 3 calls on return with the day sketch and the age-out). None when a promise of his already falls due inside the time away (he wrote then) or a
// message of hers waits for his reply (that reply is his message), none after an unanswered first message of his (never
// chase twice), none once she has written.
const awayMs = () => Number(knob('initiative.catchup_after_hours', 20)) * HOUR;
function awayMoment(from, t, after){
  const step = 30 * MIN, lo = Math.max(from + 2 * HOUR, after || 0), hi = t - 30 * MIN, gapMin = Number(knob('initiative.min_gap_min', 120)) * MIN, all = [];
  for (let c = Math.ceil(lo / step) * step; c <= hi && all.length < 400; c += step){
    if (inQuiet(c)) continue;
    let s = null; try { s = dayStatus ? dayStatus(new Date(c)) : null; } catch { s = null; }
    if (s && s.presence === 'asleep') continue;
    if ((st.days[dayOf(c)] || { sent: 0 }).sent >= cap()) continue;
    if (st.lastSent && Math.abs(c - st.lastSent) < gapMin) continue;
    all.push({ c, busy: !!(s && s.busy) });
  }
  // the first day or two of the silence, when a person would really write; his free time first
  const early = all.filter(x => x.c >= Math.max(from + 12 * HOUR, after || 0) && x.c <= Math.max(from, after || 0) + 3 * DAY), pool0 = early.length ? early : all;
  const free = pool0.filter(x => !x.busy), pool = free.length ? free : pool0;
  return pool.length ? pool[Math.floor(R() * pool.length) % pool.length].c : null;
}
// → 'later' (her quiet hours now: looked at again on a later beat) or anything else (done)
async function catchUp(a, t, H = null){
  const J = H ? H.jobs : jobs;
  if (inQuiet(t)) return 'later';
  if (loadReach().on === false){ skip('off', 'away', t); return 'done'; }
  if (st.backoff.until > t){ skip('backoff', 'away', t); return 'done'; }
  // never chasing twice: after a first message of his she did not answer, nothing within a day of it (a day later, on a
  // new day of his, one message is not a chase; the decider still decides)
  const last = lastMsg(), chased = knob('initiative.never_chase_twice', true) !== false && last && !last.is_user && last.extra && last.extra.modu_reach;
  let kept = []; try { kept = (await J.list({ owner: 'core', state: 'pending' })).filter(j => j.force && j.at > a.from && j.at <= t && !(j.expire != null && j.expire < t)); } catch {}
  if (H && !H.live()) return 'later';   // she left him meanwhile: his time away is looked at on his next open
  if (kept.length){ skip('kept', 'away', t); return 'done'; }
  // her message waits for his reply (held while he slept, or read): that reply is his message of the return
  if (waitingHers().some(held)){ skip('waiting', 'away', t); return 'done'; }
  // never chasing twice holds across the gap too: after a first message of his she did not answer,
  // no message for the time away at all
  if (chased){ skip('chase', 'away', t); return 'done'; }
  // exactly one message for the time away (设置 says so): at a moment inside it, or, when none fits (her
  // cap, his nights), now, as she comes back, if today's cap allows. No decider call: whether is settled, and one call less
  // means it is in the chat sooner after she opens the page; its tone comes from his day then, what is still open from her
  // side (her trip, her exam) and his card's away mood.
  let at = awayMoment(a.from, t, 0);
  // no fitting moment: now if he is up; else the latest moment in the gap he was up (outside her quiet hours, its
  // day's cap allowing); else a job at his next wake (her limits apply then, as for every first move of his)
  if (at == null){
    const up = c => { let s = null; try { s = dayStatus ? dayStatus(new Date(c)) : null; } catch { s = null; } return !(s && s.presence === 'asleep') && !inQuiet(c); };
    if (up(t) && today(t).sent < cap()) at = t;
    else for (let c = t - 30 * MIN; c > a.from + HOUR && at == null; c -= 30 * MIN) if (up(c) && (st.days[dayOf(c)] || { sent: 0 }).sent < cap()) at = c;
    if (at == null){
      const w = core.wakeAt ? core.wakeAt(t) : null;
      if (!w){ skip('cap', 'away', t); return 'done'; }
      await J.add({ id: 'away-' + a.lmT, owner: 'core', kind: 'reach', at: w + Math.round((5 + R() * 25) * MIN), expire: endOfDay(w), payload: { why: 'away', trigger: 'away', made: t } });
      skip('wake', 'away', t); return 'done';
    }
  }
  emit('reach', { op: 'decided', trigger: 'away', decision: { do: 'message', in_min: 0, kind: '', why: 'away' }, at: t, moment: at });
  const out = !!(core.door && core.door.outside());   // his mind outside: a poke, she came back after a gap
  const give = H && !out ? H.hold() : null;   // the away message's prompt, under the lease
  try { if ((await say(out ? '' : await awayTold(at, a.lmT, { mood: awayMood(at), plans: herPlans(a.lmT) }), { kind: 'reach', why: 'away', at, since: a.lmT, reason: 'she-opened', give }, H)) === MOVED) return 'later'; } catch(e){ if (!(e && e.code === 'paused')) console.error(e); } finally { if (give) give(); }
  return 'done';
}
// his card's away mood (params away) on the day of a moment inside her time away, while it is strong; else ''
function awayMood(at){
  try { const days = [...new Set(chatMsgs().filter(m => m.is_user).map(m => dayOf(tOf(m))))], e = core.awayEffect && core.awayEffect(knob('away', null), days, dayOf(at)); return e && e.strength >= 0.34 ? e.mood : ''; } catch { return ''; }
}

// the round on each beat, before the job round (clock.before): is there a real trigger? (his status moved, a silence
// crossed a mark, she came back; a time away is looked at once, first)
let checking = null, opened = false, away = null, afterSeen = 0, openSince = 0, lastLook = 0;
async function check(t){
  if (checking || !store.name) return;
  // The beat's round is his (H, bound now): after each await it stops if she has opened someone else meanwhile
  const H = core.companionOf ? core.companionOf() : null, gone = () => !!H && !H.live();
  checking = (async () => {
    if (core.door) await core.door.ready();   // whose mind he has is known first (right after an open)
    if (gone()) return;
    await load(true);
    if (gone() || paused()) return;
    if (!(core.door && core.door.outside())) await keepHeld(t, H);
    if (gone()) return;   // his mind outside: a message he read and let sit is his to answer (his own `later`)
    const lm = lastMsg(), gap = lm ? t - tOf(lm) : null;
    const ps = personaState(), status = [ps.presence, ps.where, ps.what].join('|');
    // how long this page has been open without a break (a beat missed by more than 10 minutes, a jump of the clock
    // or a shut lid, starts it again)
    if (!lastLook || t - lastLook > 10 * MIN || t < lastLook) openSince = t; lastLook = t;
    // the first look after a load: how long was the page shut? (lookedAt: the last beat of a page of hers; st.at is any write)
    // never before he moved in: an imported chat's old silence is not time away here
    if (away === null){ const from = Math.max(tOf(lm), Number(st.lookedAt) || 0, Number(store.importedAt) || 0); away = lm && t - from >= awayMs() ? { from, lmT: tOf(lm) } : false; }
    if (away){
      const r = tOf(lm) !== away.lmT ? (skip('answered', 'away', t), 'done') : await catchUp(away, t, H);
      if (gone()) return;
      if (r !== 'later'){ away = false; const l2 = lastMsg(); st.marks = { base: String(tOf(l2)), n: [3, 8, Number(knob('initiative.after_silence_hours', 36))].filter(h => t - tOf(l2) >= h * HOUR).length }; }
      opened = true; st.status = status; st.lookedAt = t; await save(); return;
    }
    let trigger = '', open = null;
    if (gap != null){
      const marks = [3, 8, Number(knob('initiative.after_silence_hours', 36))].map(h => h * HOUR), base = String(tOf(lm));
      const crossed = marks.filter(m => gap >= m).length;
      if (st.marks.base !== base) st.marks = { base, n: opened ? 0 : crossed };   // she wrote: the marks start again
      if (!opened && gap >= marks[0]) trigger = 'open';
      else if (crossed > st.marks.n) trigger = 'gap';
      st.marks.n = Math.max(st.marks.n, crossed);
    }
    if (!trigger && st.status && st.status !== status && gap != null && gap >= 30 * MIN) trigger = 'slot';
    // the page open and quiet: once the chat has been still for initiative.idle_min (40) minutes, all of them with the
    // page open, the decider is asked once for that silence (her limits first: cap, gap, quiet hours, asleep; it usually
    // says leave it). Not while her own message waits for his reply.
    const idle = Number(knob('initiative.idle_min', 40)) * MIN;
    if (!trigger && gap != null && idle > 0 && gap >= idle && gap < 3 * HOUR && t - openSince >= idle && !lm.is_user && st.idleBase !== String(tOf(lm))){ st.idleBase = String(tOf(lm)); trigger = 'idle'; }
    // invites reachable again: she was just in an app an offer comes after (购物, 外卖: 代付): the decider is asked
    // once, only when the offer is really open now (its own chance taken first, so no call is spent on a closed one)
    if (!trigger && afterSeen > (Number(st.afterSeen) || 0)){
      st.afterSeen = afterSeen;
      const ctx = await inviteContext(t); if (gone()) return; const kinds = inviteRule(st, ctx);
      if (kinds.some(k => (ctx.offers.find(o => o.kind === k) || {}).after)){ trigger = 'after'; open = kinds; }
    }
    st.status = status; opened = true; st.lookedAt = t;
    // a message of his already due (a kept promise, a reply, a reach job: the page was shut at its time) goes
    // first, dated when it was due; no new first move is put in before it (it would push that one's date to now)
    const S = st;
    if (trigger){ let due = []; try { due = (await (H ? H.jobs : jobs).due(t)).filter(j => j.owner === 'core' && MSG_KINDS.includes(j.kind)); } catch {} if (gone()){ await saveFor(H, S); return; } if (due.length){ skip('due', trigger, t); trigger = ''; } }
    if (trigger) await consider(trigger, t, open, H);
    if (gone()) return;
    await save();
  })().catch(e => console.error(e)).finally(() => { checking = null; });
  return checking;
}

// --- his jobs (owner 'core') ------------------------------------------------------------------------------------
// the flood cap on catch-up: of his own messages (reach, next) due in one round after time away, at most N, the newest; the
// rest are dropped and logged. Kept promises and his replies to her (reply-later) are never dropped and do not count.
function flooded(job, ctx){
  if (job.force || job.kind === 'promise' || job.kind === 'reply-later' || !ctx || !ctx.batch || ctx.late < 2 * ticker.BEAT) return false;
  const n = Math.max(1, Number(knob('initiative.flood_cap', 3)));
  const msgs = ctx.batch.filter(j => j.owner === 'core' && MSG_KINDS.includes(j.kind) && !j.force && j.kind !== 'promise' && j.kind !== 'reply-later').sort((a, b) => b.at - a.at);
  return !msgs.slice(0, n).some(j => j.id === job.id);
}
// a job of his (owner core) runs for the round's companion: his prompt is built under the
// lease; if it cannot be built for him (the lease ran out, or she left him), the job goes back as it was
// ('wait': pending, claim given back) and runs once when he is next open; what lands after the model's await while she
// has someone else open is written into his own folder
async function run(job, ctx){
  const H = (ctx && ctx.companion) || (core.companionOf ? core.companionOf() : null), give = H && H.hold ? H.hold() : () => {};
  try { return await runFor(job, ctx, H, give); } finally { give(); }
}
const waitingIn = msgs => { const out = []; for (let i = msgs.length - 1; i >= 0 && !answers(msgs[i]); i--) if (msgs[i].is_user) out.unshift(msgs[i]); return out; };
async function runFor(job, ctx, H, give){
  await load(true);
  if (H && !H.live()) return 'wait';
  const t = ctx.t, p = job.payload || {}, S = st;
  const saveHis = () => !H || H.live() ? save() : saveFor(H, S);
  if (job.kind === 'invite-end'){
    const i = st.invites.find(x => x.id === p.invite);
    if (i && i.state === 'open'){
      i.state = 'ignored'; i.ended = t;
      const ig = st.ignored[i.kind] || { n: 0, until: 0 }; ig.n++; if (ig.n >= 2) ig.until = t + 7 * DAY; st.ignored[i.kind] = ig;
      emit('reach', { op: 'invite', invite: i.id, state: 'ignored' }); addBlock(); await save();
    }
    return 'done';
  }
  // his `later` (an outside mind: "come back to me then"): one poke with that turn's id in `due`, which does not count
  // against her cap; her quiet hours and 暂停 hold it as they hold every job of his
  if (job.kind === 'door-later'){
    if (paused()) return { at: t + 30 * MIN };
    if (inQuiet(t)) return { at: quietEnd(t) };
    if (!(core.door && core.door.outside())) return 'drop';
    if (chatMsgs().some(m => !m.is_user && m.extra && m.extra.modu_reach && m.extra.modu_reach.job === job.id)) return 'done';
    give();   // an outside mind: no prompt is built here
    if ((await say('', { kind: 'reach', why: 'later', job: job.id, at: t, count: false, reason: 'tick', due: [p.id] }, H)) === MOVED) return 'wait';
    await saveHis(); return 'done';
  }
  // his [state] tag from an answer that landed while she had someone else open: read now against his card
  if (job.kind === 'state-tag'){
    if (core.state){ try { const s0 = (core.state.fromTag && core.state.fromTag(p.raw)) || p; await core.state.nudge(s0.key, s0.delta, s0.why, { writer: 'model', turn: p.turn }); } catch(e){ console.error(e); } }
    return 'done';
  }
  if (!MSG_KINDS.includes(job.kind)) return 'drop';
  if (paused()) return { at: t + 30 * MIN };
  if (flooded(job, ctx)){ skip('flood', job.kind, t); await save(); return { drop: 'flood' }; }
  // her quiet hours: after they end; a promise she asked for (叫我 at 八点) comes at its time all the same
  if (inQuiet(t) && !(job.kind === 'promise' && p.asked)) return { at: quietEnd(t) };
  if (st.backoff.until > t) return { at: st.backoff.until };                       // the model was failing: every kind waits
  // written already (a reload between the message and the job's end, or another writer): never twice
  if (chatMsgs().some(m => !m.is_user && m.extra && m.extra.modu_reach && m.extra.modu_reach.job === job.id)) return 'done';
  const her = [...chatMsgs()].reverse().find(m => m.is_user);
  let r = null;
  if (job.kind === 'promise'){
    r = await say(await promiseTold(p.text || ''), { kind: 'promise', job: job.id, at: Math.min(Number(p.due) || job.at, job.at), count: false, asked: !!p.asked, give }, H);
    if (r === MOVED) return 'wait';
    if (r) await closeThread(p.text, t, H);   // away: in his own memory files
  }
  else if (job.kind === 'reply-later'){
    const last = lastMsg();
    if (!last || chatMsgs().some(m => answers(m) && tOf(m) > p.msg)){ skip('answered', job.kind, t); await save(); return { drop: 'answered' }; }
    // the page open at its time, it is dated then; shut then, it comes when she opens the page, dated then (his
    // wake or her open time, whichever is later)
    const late = ctx.late > 2 * ticker.BEAT, at = late ? t : Math.min(job.at, t);
    if (p.why === 'asleep' || p.why === 'woken'){
      // he is up (or she woke him): her messages since his last one are read now, then his reply
      const held = waitingHers();
      for (const m of held){ m.extra = Object.assign({}, m.extra, { modu_read: m.extra && m.extra.modu_read || at }); delete m.extra.modu_unsent; }
      if (held.length){ await writeChat(); emit('reach', { op: 'read', at, msg: p.msg }); }
      r = await say(await (late && at - p.msg >= 3 * HOUR ? lateTold(p.msg, at) : wakeTold(p.why === 'woken')), { kind: 'reply-later', job: job.id, at, count: false, give }, H);
    }
    else r = await say(await replyTold(), { kind: 'reply-later', job: job.id, at, count: false, give }, H);
    if (r === MOVED) return 'wait';
    // nothing to say (empty, [no-reply]): her messages are answered by silence, never booked again on a reload; away: on her
    // messages in his own chat.jsonl
    if (!r && (!H || H.live())){ for (const m of waitingHers()) m.extra = Object.assign({}, m.extra, { modu_quiet: t }); await writeChat(); }
    else if (!r && !H.gone()){ const q = new Set(waitingIn((await H.msgs()).filter(m => !m.is_system)).map(m => m.send_date + '|' + m.mes)); if (q.size) await H.update(m => m.is_user && q.has(m.send_date + '|' + m.mes), m => { m.extra = Object.assign({}, m.extra, { modu_quiet: t }); }); }
  } else {
    if (her && tOf(her) > (p.made || job.made || 0) && job.kind === 'next'){ skip('answered', job.kind, t); await save(); return { drop: 'answered' }; }
    const why = limits(t); if (why){ skip(why, job.kind, t); await save(); return { drop: why }; }
    if (job.kind === 'next'){ give(); await consider('next', t, undefined, H); await saveHis(); return 'done'; }   // consider takes its own lease
    if (p.invite){ const kinds = inviteRule(S, await inviteContext(t)); if (kinds.includes(p.invite)){ if ((await invite(p.invite, t, p.why, H, give)) === MOVED) return 'wait'; } else skip('invite-closed', p.invite, t, '', S); }
    else { const outside = !!(core.door && core.door.outside()); if (outside) give(); r = await say(outside ? '' : await reachTold(p.why, job.at), { kind: 'reach', why: p.why, job: job.id, at: job.at, reason: 'tick', give }, H); if (r === MOVED) return 'wait'; }
  }
  void r; await saveHis(); return 'done';
}
// a kept promise closes the open thread it was (a memory item whose threads say the same thing), so his diary and
// his prompt stop carrying it as still to happen
// H away: his memory items as they are in HIS folder, and the closed one written back there; deleted: nothing
async function closeThread(text, t, H = null){
  const away = !!H && !H.live(); if (away && (H.gone() || !H.writable || !H.dir)) return;
  const grams = x => { const a = String(x || '').replace(/[\s，。！？、,.!?…~]/g, ''), o = new Set(); for (let i = 0; i < a.length - 1; i++) o.add(a.slice(i, i + 2)); return o; };
  const g = grams(text); if (g.size < 2 || !core.saveMemoryItem) return;
  // only a thread that is this promise of his: one thread line holding most of the promise's own
  // words (≥ 60% of its pairs), never one about her (她… / her …): a shared time word (明天早上) is not enough
  const hers = /^(她|you\b|her\b|she\b)|她(要|会|得|去|想|说)/i;
  let list = store.memory || []; if (away){ try { list = await core.readMemory(H.dir); } catch { return; } }
  for (const m of list){
    if (!m || !Array.isArray(m.threads) || !m.threads.length || m.closed) continue;
    const hit = m.threads.some(th => { if (hers.test(String(th).trim())) return false; const h = grams(th); let n = 0; for (const x of g) if (h.has(x)) n++; return n / g.size >= 0.6; });
    if (hit){ m.closed = dayOf(t); try { if (away){ if (H.gone()) return; const md = await H.dir.getDirectoryHandle('memory', { create: true }); await core.writeFile(md, m.file, core.memoryBody(m)); } else await core.saveMemoryItem(m); } catch(e){ console.error(e); } }
  }
}
jobs.handle('core', run);
ticker.before(t => check(t));
// a dropped job of his (expired while she was away) goes into the skip log too
// What a round of his left for his record (a dropped job's skip line, an expired promise's missed line) while she had
// someone else open is kept for him here and goes into his reach record when he is next open in this visit
const pendingFor = new Map(), dropWho = new Map(), curId = () => String(core.currentId || '');
const fits = (id, writable) => { const c = (core.contacts || []).find(x => x && String(x.id) === id); return !!c && (c.where === 'demo') === !writable; };
const pendingOf = id => { if (!pendingFor.has(id)) pendingFor.set(id, { skips: [], missed: [] }); return pendingFor.get(id); };
core.listeners.add((ev, d) => {
  if (ev === 'job' && d && d.op === 'drop' && d.job && d.job.owner === 'core' && d.companion != null){ dropWho.set(d.job.id, String(d.companion)); if (dropWho.size > 200) dropWho.delete(dropWho.keys().next().value); }
  if (ev === 'clock' && d && d.op === 'dropped'){
    let here = 0;
    for (const x of d.dropped){ const who = dropWho.get(x.id); if (who != null && who !== curId()){ pendingOf(who).skips.push({ at: d.at, why: String(x.why), what: String(x.kind || '') }); continue; } if (st){ skip(x.why, x.kind, d.at); here++; } }
    if (here) save();
  }
  if (ev === 'logged' && d && d.who === 'her' && d.app && offered().some(o => Array.isArray(o.after) && o.after.includes(d.app))) afterSeen = Math.max(afterSeen, Number(d.at) || now().getTime());
  if (ev === 'loaded'){ st = null; opened = false; away = null; const id = curId(), kind = !!store.writable;
    load().then(() => {
      const p = pendingFor.get(id);
      // Only into his own record: the store loaded is his kind (the in-memory demo, heard while currentId still names the
      // companion open before it, never takes that one's left-over lines)
      if (p && id === curId() && fits(id, kind)){ pendingFor.delete(id); for (const e of p.skips){ st.skips.push(e); emit('reach', { op: 'skip', skip: e }); } if (p.missed.length) st.missed = (st.missed || []).concat(p.missed).slice(-5); save(); }
      if (st.invites.some(i => i.state === 'ignored' && !i.mentioned) || (st.missed || []).some(x => !x.mentioned)) addBlock(); }).catch(() => {}); }
  // a kept promise that expired while she was away is not replayed (no call): it becomes one line he may name
  if (ev === 'job' && d && d.op === 'drop' && d.job && d.job.owner === 'core' && d.job.kind === 'promise' && d.job.why === 'expired' && d.companion != null && String(d.companion) !== curId())
    pendingOf(String(d.companion)).missed.push({ text: String((d.job.payload && d.job.payload.text) || '').slice(0, 200), at: now().getTime(), due: d.job.at });
  else if (ev === 'job' && d && d.op === 'drop' && d.job && d.job.owner === 'core' && d.job.kind === 'promise' && d.job.why === 'expired')
    load().then(() => { st.missed = (st.missed || []).concat({ text: String((d.job.payload && d.job.payload.text) || '').slice(0, 200), at: now().getTime(), due: d.job.at }).slice(-5); addBlock(); return save(); }).catch(e => console.error(e));
  // Bound when the event comes; left for him (his next open) before the state is read: his held message is booked then
  // by keepHeld, and the read mark and its reply-later go into his own folder
  if (ev === 'deferred' && d){ const H = core.companionOf ? core.companionOf() : null, live = () => !H || H.live(); load().then(() => live() ? bookWake(tOf(d) || now().getTime()) : null).then(() => live() ? save() : null).catch(e => console.error(e)); }
  if (ev === 'noreply' && d && d.extra && d.extra.modu_no_reply === 'model'){ const H = core.companionOf ? core.companionOf() : null, S0 = st;
    load().then(async () => { if (H && !H.live()){ const s = S0 || null; await readLater(now().getTime(), 'no-reply', H, s); if (s) await saveFor(H, s); return; } await readLater(now().getTime(), 'no-reply', H); await save(); }).catch(e => console.error(e)); }
  // a message of his answers every held message of hers before it: none stays 已送达 once he has written after it
  if (ev === 'message' && d && answers(d) && !d.is_system && d.mes){
    let n = 0; for (const m of chatMsgs()) if (m.is_user && m.extra && m.extra.modu_asleep && !m.extra.modu_read && tOf(m) <= tOf(d)){ m.extra = Object.assign({}, m.extra, { modu_read: tOf(d) }); n++; }
    if (n) writeChat().catch(e => console.error(e));
  }
  // (his mind outside: nothing is read into jobs from his words; only a `later` of his books one, through the door)
  if (ev === 'message' && d && !d.is_user && !d.is_system && !(d.extra && d.extra.modu_reach) && !(core.door && core.door.outside())){
    // his ordinary reply: the tags he wrote become jobs; an invite he could mention has had its one chance
    const r = { promises: (d.extra && d.extra.modu_promises) || [], nextContact: d.extra ? d.extra.modu_next_contact : null };
    // the time she named, for a promise with none of its own: only from her message right before his reply, and only
    // when it asks something of him (来接我, 叫我, 你…)
    const ms0 = chatMsgs(), di = ms0.indexOf(d), prev = di > 0 ? ms0[di - 1] : ms0.filter(m => tOf(m) <= tOf(d) && m !== d).pop();
    const hers = prev && prev.is_user && FOR_HIM.test(String(prev.mes || '')) ? prev : null;
    // no tag, but he agreed to what she asked for at a time ("明天早上八点叫我" → "七点五十准时"): booked all the same
    if (!r.promises.length && hers) r.promises = implied(d.mes, String(hers.mes || ''), now().getTime());
    const H = core.companionOf ? core.companionOf() : null;   // His, bound now; away by the time it is read: booked in his folder
    load().then(async () => { if (H && !H.live()){ await bookFor(H, d, hers || prev); return; }
      if (r.promises.length || r.nextContact != null) await bookTags(r, now().getTime(), hers ? String(hers.mes || '') : '');
      const i = inviteLine() && [...st.invites].reverse().find(x => x.state === 'ignored' && !x.mentioned); if (i){ i.mentioned = true; }
      const ms = missedLine() && (st.missed || []).find(x => !x.mentioned); if (ms) ms.mentioned = true;
      await save(); }).catch(e => console.error(e));
  }
});
// the `reach` block (a line or two, after the events) is added only once an invite went unanswered or a promise expired while
// she was away (no extra call: he may name it on his next turn): most chats never have it
function addBlock(){ try { if (!contextBlocks().some(b => b.id === 'reach')) setContextBlock('reach', { after: 'events', priority: 40, budget: 400, build: reachLine }); } catch {} }
// the peek notice is a notice rule; the core ships with none, so the page adds its own (app/scheduler.js)
void noticeRules;

const reach = {
  bookFor,   // His reply's tags booked in his own folder when it landed while she was elsewhere (turn.js)
  check: t => check(t == null ? now().getTime() : t), consider: (trigger, t) => { const H = core.companionOf ? core.companionOf() : null, live = () => !H || H.live();   // Bound at the call
    return load(true).then(() => live() ? consider(trigger, t == null ? now().getTime() : t, undefined, H) : null).then(async d => { if (live()) await save(); return d; }); },
  limits: t => limits(t == null ? now().getTime() : t), cap, peekRule, moodClass, lend, current,
  async seen(t){ const H = core.companionOf ? core.companionOf() : null; await load(); if (H && !H.live()) return; st.herSeen = t == null ? now().getTime() : t; return save(); }, inQuiet, quietEnd, sendOptions, invites, answerInvite, inviteState, inviteOf, inviteRule, peekDecide, promiseAt, implied,
  async state(){ await load(); return clone(st); }, async log(){ await load(); return clone(st.skips); },
  set decider(fn){ deciderHook = typeof fn === 'function' ? fn : null; }, set random(fn){ rnd.fn = typeof fn === 'function' ? fn : Math.random; }, get random(){ return rnd.fn; },
  get paused(){ return paused(); }, MSG_KINDS: MSG_KINDS.slice(),
};
Object.assign(core, { reach });
})(globalThis[Symbol.for('modu.core')]);
// app/core/api.js: window.ModuCore: the public face of the core; the only thing a page or an app ever sees.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). Makes window.ModuCore, then closes the core's private namespace.
(function(core){
'use strict';
const { NEUTRAL_DEFAULTS, MODU_DEFAULTS, setDefaults, getDefaults, listeners, store, msgDate, now, setClock,
  phoneRoot, canPickFolder, EMOTIONS, splitBubbles, dropFinalStop, splitParts, photoTags, tidyCJK, parseReply,
  splitEmotion, parseMemoryFile, readMemory, addMemory, editMemory, pinMemory, deleteMemory, readPngTexts,
  normaliseCard, readCardFile, parseChat, chooseCaiChat, stageImport, buildStoreFiles, saveImport, loadStaged,
  setPronouns, loadFromDir, loadDemo, greetingFor, appendToChat, setAvatar, pronouns, loadContacts, current,
  openContact, canOpenWithoutAsking, removeContact, firstRun, firstCompanion, addBesideCard, presetSwitch, records, lifeTypes, myRecords, myStoreInfo, myStoreFiles,
  restoreMyStore, herProfile, loadHerProfile, setHerProfile, userName, herPronouns, refreshLife, logEvent, eventList, noticeRules, chatCardKind, addChatCard, sessionList, beginSession,
  holdSession, endSession, turn, shareWith, knownList, personaState, bridge, bridgeConnect,
  publish, setPhase, PRESENCE, setDayPlan, presence, updatePresence, wakeAt, setPresence, setBodyModel, bodyModel, chatLanguage,
  modelTuning, contextBlocks, setContextBlock, resetContextBlocks, buildContext, chatSignals, assemble, callModel,
  testConnection, checkCardArrived, listModels, normEndpoint, serviceOf, MODEL_SERVICES, memoryJob, deriveMemory, importMemory, dayMemory, calendarDays, awayTold, send, togetherSince, localModelAddress,
  DEFAULT_SETTINGS, loadSettings, saveSettings, CORE_VERSION, setEnv, param, params, state, jobs, bell, day, memorySource,
  prompt, prompts, layers, regex, chapters, calibrate, exportCard, answerPronoun, unusedParts, guessPronoun, parsePreset, presetLayer,
  moduDefaults, loreSelect, currentState, lunarDate, solarTerm, ticker, reach, sideCall, calls, sideSettings, useSettings, loadReach, saveReach, paused, lead } = core;

// window.ModuCore in a page; the global of a worker or a Node realm
globalThis.ModuCore = {
  get version(){ return CORE_VERSION; },
  EMOTIONS, store, on(f){ listeners.add(f); return () => listeners.delete(f); },
  // import + store
  readPngTexts, normaliseCard, readCardFile, parseChat, stageImport, chooseCaiChat, buildStoreFiles, saveImport, loadStaged,
  newCard: core.newCard,   // 搬家 → 新建一个 (a V2 card from what she typed, as a .json File)
  loadFromDir, loadDemo, appendToChat, phoneRoot, canPickFolder,
  // contacts
  get contacts(){ return core.contacts; }, get currentId(){ return core.currentId; }, set ephemeral(v){ core.ephemeral = v; },
  // what came beside the card in its folder, parsed (preset, regex, contacts); read only (查手机's contacts)
  get folderData(){ return core.folderData ? core.clone(core.folderData) : null; },
  // settles once the open companion's card folder (and its regex vetting) is read after 'loaded' (设置 redraws then)
  get cardsRead(){ return core.cardsRead; },
  // settle once his params.json (paramsRead) and Modu's default layers (defaultsRead) are read after each 'loaded'
  get paramsRead(){ return core.paramsRead; }, get defaultsRead(){ return core.defaultsRead; },
  loadContacts, openContact, removeContact, canOpenWithoutAsking, current, setAvatar, setPronouns, msgDate,
  // first run; the default companion once she moves her own in
  firstRun, greetingFor, firstCompanion,
  get firstRunError(){ return core.firstRunError || ''; },   // why the last firstRun failed ('' when it did not)
  get firstRunDetail(){ return core.firstRunDetail || ''; },   // that failure as the line to copy (saveFailure)
  // can this browser keep anything, and the one line to copy for a failed save (any error)
  storageCheck: core.storageCheck, saveFailure: core.saveFailure,
  get contactsUnread(){ return core.isUnread(); },   // her list could not be read: "nobody here" would be wrong
  // records (store 0.2): one folder per record type
  records,
  // her phone: her own store beside his folders, the same record API; and how he may know
  // a thing of hers (a knowledge path; the `known` block)
  myRecords, get myStore(){ return myStoreInfo(); }, myStoreFiles, restoreMyStore, shareWith, knownList,
  // memory
  readMemory, parseMemoryFile, deriveMemory, memoryJob, addMemory, editMemory, deleteMemory, pinMemory,
  // the memory job for a chat brought with 搬家 (queued by saveImport / loadStaged), and the one
  // way days away are counted (calendar days)
  importMemory, calendarDays,
  // the chat of a day that is over becomes memory by itself, one call a day at most
  dayMemory,
  // was a day inside a time away she had told him about (a trip)? → her line, or ''
  awayTold,
  // persona + brain
  pronouns, assemble, buildContext, chatSignals, contextBlocks, setContextBlock, resetContextBlocks, modelTuning, personaState, refreshLife,
  // her persona note for a companion: the record his `user` block reads, or null; personaRead settles when it is read
  personaNote: core.personaNote, get personaRead(){ return core.personaRead; },
  // the life block's record types: an app declares its own with lifeTypes.add; the core names none
  lifeTypes,
  // the event log: every app writes what happened through one call; the `events` block reads it
  logEvent, eventList,
  // one turn of his inside an app, app sessions and the neutral chat cards
  turn, beginSession, holdSession, endSession, get sessions(){ return sessionList(); }, addChatCard, chatCardKind,
  // notice rules: the seam where a page decides whether an entry reaches his prompt (none by default)
  noticeRules,
  get lastContext(){ return core.lastContext; }, splitEmotion, parseReply, splitBubbles, splitParts, photoTags, dropFinalStop, chatLanguage, tidyCJK, callModel, testConnection, send, togetherSince,
  // body seam
  publish, setPhase, bridgeConnect, bridge, presence, setPresence, PRESENCE, now, setClock, setDayPlan, setBodyModel, bodyModel,
  // look at presence again now (after a send, a reply, a fresh day copy), not only on the clock beat; when he is next up
  updatePresence, wakeAt,
  // settings
  DEFAULT_SETTINGS, loadSettings, saveSettings, localModelAddress,
  // the host: fetch, clock, storage, prefs, … passed in by a host with no browser
  setEnv,
  // the card-arrived check behind 测试连接
  checkCardArrived,
  // the services she can pick by name (frozen), the address as the service answers it, which service an
  // address is, the service's own model list
  get modelServices(){ return MODEL_SERVICES.map(s => Object.freeze(Object.assign({}, s))); }, normEndpoint, serviceOf, listModels,
  // product defaults (neutral in the core; Modu's page sets MODU_DEFAULTS)
  NEUTRAL_DEFAULTS, MODU_DEFAULTS, setDefaults, getDefaults,
  // his params and a card's own state; jobs and the bell; his day; the memory
  // source; side-call prompts in text files; the layer list
  param, params, state, jobs, bell, day, memorySource, prompt, prompts, layers,
  // cards and layers: regex (prompt and display side, guarded), Modu's defaults, a preset read
  // as text blocks, the 世界书 timing set, calibration into params.json, chapters, the card back out, what is never run
  // here, his pronoun read from the card, the facts' current state
  regex, moduDefaults, parsePreset, presetLayer, loreSelect, calibrate, chapters, exportCard, unusedParts, guessPronoun, answerPronoun,
  loreBooks: () => core.loreBooks(),   // the 世界书 he has, as a reader shows it (档案): title, keys, words; entries that are off are left out
  currentState, calendar: { lunar: lunarDate, term: solarTerm },
  // files she adds later beside his card; a switch for a block of a preset she added herself
  addBesideCard, presetSwitch,
  // her own name, picture and pronoun (profile/me in her store), the name his prompt uses for her, her pronoun
  herProfile, loadHerProfile, setHerProfile, userName, herPronouns,
  // the one clock, 主动, her 他找你 settings and 暂停, the side model and the one counted door
  // for every side call (his day's sketch and posts, memory's age-out and tidy, the decider) that 暂停 closes
  clock: ticker, reach, sideCall, calls, sideSettings, useSettings, loadReach, saveReach, paused, lead,
  // the turn door: his mind, Modu's own or an outside brain, and the one way to it; the kinds of mind and who is bound to which
  door: core.door, minds: core.minds,
  // logs: where a chat message came from (where), and how his memory treats each source, per companion (treat)
  logs: core.logs,
  // His chat bound now, for a message that lands after an await: appendToChat(m, { to: chatOf() })
  chatOf: core.chatOf,
  // RequestMoved({ for: handle }) → Error code 'moved' once that companion is no longer the one open, else null
  requestMoved: core.requestMoved,
  // §41 her own home server: the routes it lists (relay, wake, copy); with none bound, info() is null and nothing is sent
  home: core.home,
};
delete globalThis[Symbol.for('modu.core')];   // the core's files are all loaded: nothing outside them reaches its insides
})(globalThis[Symbol.for('modu.core')]);
// app/core/look-pack.js: window.ModuPlaza, the 广场's item file (modu-item/0.1), for now the 美化包 only.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). It comes after api.js and is built on ModuCore's public face only (myRecords); it adds
// the one member ModuCore.plaza (the core puts nothing but ModuCore on the global; the page names it window.ModuPlaza).
//
// An item is one JSON file: a label (who made it, what it is, what it asks to touch) and its contents under
// `package`. This file holds the label checks, the package's canonical text and its fingerprint, a saved look
// (美化 › 我的外观) as an item, and the install of a look: 安装前 is saved first, then the pack goes on through
// the same calls 美化 uses (ModuLook), and a record of type `plaza` goes in her store. Nothing here fetches
// anything, and nothing here runs or trusts the pack's CSS: ModuLook.cleanCSS cleans it every time it is applied.
// Lists, sources, the tile and the closed box
// are later runs: not built here.
(function(M){
'use strict';

const VERSION = '0.1', FORMAT = 'modu-item/0.1', TYPE = 'plaza';
// the kinds with contents, and each one's cap on the package's canonical text
const CAP = { look: 3 * 1048576, play: 512 * 1024, app: 2 * 1048576, game: 2 * 1048576 };
const KINDS_NOW = ['look'];                                    // what this Modu installs
// known, not usable yet (这个版本还用不了): the other kinds above, and the two reserved ones
const KINDS_LATER = Object.keys(CAP).filter(k => !KINDS_NOW.includes(k)).concat(['stickers', 'honor']);
const LABEL_CAP = 200 * 1024, MAX_CAP = Math.max(...Object.values(CAP));
// the contracts this reader speaks: name → [major, minor]. A `requires` name not here is refused.
// look 0.6: a look package may carry one font and tile icons as files
const SPEAKS = { look: [0, 6] };
// the need names of the item format. A look never has one; an unknown name in `needs` is refused.
const NEEDS = ['store', 'words', 'say-as-him', 'ask-him', 'tell-him', 'chat-line', 'notify', 'net'];
// our list, built in: every modu.* id@version we released → [the package's fingerprint, the label's print]. Made by
// the release tooling from the released list; it only grows.
const OURS = Object.freeze({
  "modu.look.blossom@1.0.0": Object.freeze(["sha256:1f65c06397f4e02bfeb23265cbabb2571a234f4775f55496985eca00504a3a47", "sha256:8737842c98f125d05f990cab2de01e4a8f34445b649af9e73adfac3ca8cfae81"]),
  "modu.look.blossom@1.0.1": Object.freeze(["sha256:1f65c06397f4e02bfeb23265cbabb2571a234f4775f55496985eca00504a3a47", "sha256:c50e1a1970920a572305f0a3e256872ffcca1374c8f25aab2087e8448b8ea14e"]),
  "modu.look.denim@1.0.0": Object.freeze(["sha256:a93c54bfebb6567c591fbe81a87578a2037a0d60e3c5aa0929a3a3c0f13a2353", "sha256:c1aee7cdb60a8bd40ba257003c97f5567a372b01150e05ac03a17a90831e5072"]),
  "modu.look.denim@1.0.1": Object.freeze(["sha256:a93c54bfebb6567c591fbe81a87578a2037a0d60e3c5aa0929a3a3c0f13a2353", "sha256:7f42bbc1aa3b79189ffbc86d7769696a4410a293434f24abe6ffb0fb1685c8bc"]),
  "modu.look.galaxy@1.0.0": Object.freeze(["sha256:66c75876bb66ffa25bee7ff17f9845df5a2e868aa771db158820ce9300aca9b0", "sha256:df0decfa2f3daf47ad51766ec583f288c33e9ef702c8fa023e6494bcd524f988"]),
  "modu.look.galaxy@1.0.1": Object.freeze(["sha256:66c75876bb66ffa25bee7ff17f9845df5a2e868aa771db158820ce9300aca9b0", "sha256:e01acbb6afad5f1403ce85efc06785267922bf5d6293a9f74d438e8c5ce25bd2"]),
  "modu.look.glass@1.0.0": Object.freeze(["sha256:11f1c7ede00690b028621b8fe9492e8982f8d0c88cbf7855dddb321e17061019", "sha256:348bdef7e0b9ede1fea6ea21b2009d9e52978fd3dae51791a312ec54306134c0"]),
  "modu.look.glass@1.0.1": Object.freeze(["sha256:11f1c7ede00690b028621b8fe9492e8982f8d0c88cbf7855dddb321e17061019", "sha256:642a117b8af67386b3a4549baf4fe0a2ff38b43fd0140bed327477e0c5ecabfa"]),
  "modu.look.lake-mist@1.0.0": Object.freeze(["sha256:3bde243a04e0a020a17a6308be209ced21a90354b6c01dfc4fa526cefefed058", "sha256:6f499e5f363b70f3918bfd6eacb50f6e9037f24f3932971160742fbe90a2213c"]),
  "modu.look.lake-mist@1.1.0": Object.freeze(["sha256:2f19acfb89fe3e180e1ac1a681f6d7e25a08fcb14bf9329fb48f193f158e00ca", "sha256:7efd668558942cfaa3c79463f99d6222307590280e2ef58a290306ddb13ae8d4"]),
  "modu.look.lake-mist@1.2.0": Object.freeze(["sha256:9ab6ce038bb3d9c87f45f1820e9cd55ab2f655c87cf1ba1d744850bbbe8bfbfb", "sha256:25474569f5e82ccd2719d5efaa6cfc7478798edf1e132733def6c2b582dfc484"]),
  "modu.look.lake-mist@1.2.1": Object.freeze(["sha256:9ab6ce038bb3d9c87f45f1820e9cd55ab2f655c87cf1ba1d744850bbbe8bfbfb", "sha256:2fb862bb8ecb48753a0160a363cfcd3d59c2a2093c15598bf7063283f59d3e6a"]),
  "modu.look.neon@1.0.0": Object.freeze(["sha256:875ab64e6358ed97bd1c37a9c051c9cb0b39678052d4c567def6a0bb98b108d8", "sha256:38e745871e9736c299a31f000a386e3dae282ca2a7844f01d12d216201ca7444"]),
  "modu.look.neon@1.0.1": Object.freeze(["sha256:875ab64e6358ed97bd1c37a9c051c9cb0b39678052d4c567def6a0bb98b108d8", "sha256:bbe028014a2d84cb49fa8d8bd6d71033dd1d0295fd5ed217323eaf5cdda08ad0"]),
  "modu.look.night-ink@1.0.0": Object.freeze(["sha256:8b6785f84ca09d2159f385b8df0744259b90879f618ed4e7e54d239cf00b1027", "sha256:fa5299bf88f642fc57169c5e04f08ab2111ee53ed34f4f395310a7ce4efffce3"]),
  "modu.look.night-ink@1.0.1": Object.freeze(["sha256:8b6785f84ca09d2159f385b8df0744259b90879f618ed4e7e54d239cf00b1027", "sha256:2d161efd6cdbfbc2334de4395a9a53df44e45ccb8ef5137c13e2e88ece6e9935"]),
  "modu.look.night-ink@1.0.2": Object.freeze(["sha256:8b6785f84ca09d2159f385b8df0744259b90879f618ed4e7e54d239cf00b1027", "sha256:b222ccbbe4b09235d9f457e3546bdd00feaba36ff80cd1d508f555fa804d7ac1"]),
  "modu.look.notes@1.0.0": Object.freeze(["sha256:0e9c25e657960764b8d17e55b088cfd7c3640a8d982f7d53e1f18bfaffea3275", "sha256:3cc61773f18e435a59070c265cbeafa4aee6aa4978cb0da73639404fb7891079"]),
  "modu.look.notes@1.0.1": Object.freeze(["sha256:0e9c25e657960764b8d17e55b088cfd7c3640a8d982f7d53e1f18bfaffea3275", "sha256:403b7deb8c57a9c25767003fbfee1a4515277fd046702179f3b8dcd847b79a3a"]),
  "modu.look.notes@1.0.2": Object.freeze(["sha256:961bbb817bfb5a6d875ac6b6592bb094689d179e40b145420fd8b6fbee186d24", "sha256:f9b01763b83be879f8ed5aa91240f99f9159461d8d860ed6394c2826109ed02a"]),
  "modu.look.tea-house@1.0.0": Object.freeze(["sha256:648280b185fc5d18f6e69b54d1bb0f02f84f5f4b0a274df8d2d7bce52092c676", "sha256:d7524ad6e927f1b7e977ae8d4ec6f872f48a6cde6b8a77999d4c06320de210d3"]),
  "modu.look.tea-house@1.1.0": Object.freeze(["sha256:a1708e479a8558f8dc66c464fbf08741f38724c59dba9e9775b0a48e991bc021", "sha256:7efecffcc8abddddb569617042cc41cfe77add944f9b01c6fe3cf50c05664bfb"]),
  "modu.look.tea-house@1.1.1": Object.freeze(["sha256:a1708e479a8558f8dc66c464fbf08741f38724c59dba9e9775b0a48e991bc021", "sha256:c4b7296d3263239c4651666a054b7cb53fb288c493bfe73c08e07aa17d87775c"]),
  "modu.look.type@1.0.0": Object.freeze(["sha256:6b2455a417bdb0d08693f3ea6059cb5d70e41ff64f1660ecd6b006bb73aa57fe", "sha256:2afd9f55cc6fd45a0b3438224640c8ca4ffb7a21fd63c70a43c36f99a08f84a3"]),
  "modu.look.type@1.0.1": Object.freeze(["sha256:6b2455a417bdb0d08693f3ea6059cb5d70e41ff64f1660ecd6b006bb73aa57fe", "sha256:260a34a3d3991ae71205afe208e44e468bc7e1503a7b7dd8a790e31c83ccb89c"])
});
// the label's own print: SHA-256 of the canonical text of the item without its package (title, author, terms and the
// rest), so a released package cannot be worn under another name, title or words
function labelPrint(item){ try { return 'sha256:' + sha256(utf8(canonical(Object.fromEntries(Object.entries(item).filter(([k]) => k !== 'package'))))); } catch { return ''; } }
const ID = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*){2,5}$/;
const SEMVER = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/;
// a look's choices and their defaults: a value this Modu does not know draws as the default (the record keeps it)
const LOOK_CHOICES = { skin: ['rouguang', 'modu'], night: ['auto', 'on', 'off'], bubble: ['round', 'square'], font: ['system', 'serif'], sticker: ['line', 'kaomoji', 'both'] };
// look.wall is '' (the skin's own), 'room' (the built-in room picture); a picture of hers rides in package.wall
const WALL_CHOICES = ['', 'room'];
const MAX_CSS = 100000;
const PICTURE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

// ---------- look 0.6: the files a look package may carry (a font, tile icons, the font's licence) ----------
// `files` is the declared list, name → data: text. A name is one plain file name (no path), and its ending says what it
// is: .woff2 the font, .png an icon, .txt a licence. Every cap counts the file's own bytes (decoded), worked out from the
// length of its base64 before anything is decoded. The look cap (CAP.look) is unchanged: the package's canonical text.
const FILE_NAME = /^[a-z0-9][a-z0-9-]{0,40}\.(woff2|png|txt)$/;
const FILE_HEAD = { woff2: 'data:font/woff2;base64,', png: 'data:image/png;base64,', txt: 'data:text/plain;base64,' };
const B64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const FILE_CAPS = Object.freeze({ font: 1.5 * 1048576, icon: 12 * 1024, icons: 384 * 1024, iconPx: 128, text: 16 * 1024, fontTables: 64 });
// the tiles whose icon a pack may replace: the dock, page 1, page 2's built-ins (INTERFACES §39, the icon rule). A
// control (back, plus, lock, the status bar) and a boxed item's own icon are never replaced.
// (named here by their sprite symbols, i-<id>: icons of the page, never app ids)
const ICON_IDS = Object.freeze(['i-chat', 'i-video', 'i-book', 'i-gear', 'i-body', 'i-palette', 'i-sound', 'i-box',
  'i-moments', 'i-diary', 'i-mail', 'i-album', 'i-music', 'i-bag', 'i-food', 'i-wallet', 'i-cal', 'i-check', 'i-peek', 'i-archive', 'i-game', 'i-gomoku', 'i-plaza', 'i-house', 'i-smile', 'i-weather'].map(s => s.slice(2)));
const ICON_RENDER = ['smooth', 'pixel'];
const NEW_FIELDS = ['files', 'font', 'icons', 'icon_render'];
const b64Bytes = b => b.length / 4 * 3 - (b.endsWith('==') ? 2 : b.endsWith('=') ? 1 : 0);
// the longest base64 text a file of `cap` bytes can have: a longer one is over the cap, said before the alphabet is read (a
// regular expression over tens of megabytes runs out of stack: a restored record has no size cap of its own)
const b64Max = cap => Math.ceil(cap / 3) * 4;
// the first n bytes (or, with `last`, the last n) of base64 text, without decoding the rest
function b64Part(b, n, last){
  const chars = Math.ceil(n / 3) * 4 + (last ? 4 : 0);
  let s = '';
  try { s = atob(last ? b.slice(Math.max(0, b.length - chars)) : b.slice(0, chars)); } catch { return null; }
  const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return last ? out.subarray(Math.max(0, out.length - n)) : out.subarray(0, n);
}
const u32 = (x, i) => ((x[i] << 24) >>> 0) + (x[i + 1] << 16) + (x[i + 2] << 8) + x[i + 3];
const u16 = (x, i) => (x[i] << 8) + x[i + 1];
// a WOFF2 font, read from its 48-byte header only: the signature, the flavour, the length it gives against the bytes
// there are, a table count that fits, the reserved field. Anything else (TTF, WOFF1, a picture renamed) is `font`; over
// the cap is `font-too-big`, from the base64 length, before anything is decoded. The browser's own sanitiser (OTS in
// Chromium and Firefox) is the second reader: ModuLook.tryFont loads it before anything is saved.
function fontWhy(v){
  if (typeof v !== 'string' || !v.startsWith(FILE_HEAD.woff2)) return 'font';
  const b = v.slice(FILE_HEAD.woff2.length);
  if (b.length > b64Max(FILE_CAPS.font)) return 'font-too-big';
  if (!B64.test(b)) return 'font';
  const n = b64Bytes(b);
  if (n > FILE_CAPS.font) return 'font-too-big';
  if (n < 48) return 'font';
  const h = b64Part(b, 48); if (!h) return 'font';
  const sig = String.fromCharCode(h[0], h[1], h[2], h[3]), flavor = u32(h, 4), tables = u16(h, 12);
  if (sig !== 'wOF2') return 'font';
  if (![0x00010000, 0x4f54544f, 0x74727565].includes(flavor)) return 'font';   // TrueType, 'OTTO', 'true'
  if (u32(h, 8) !== n) return 'font';                                          // truncated, or bytes added after it
  if (tables < 1 || tables > FILE_CAPS.fontTables || u16(h, 14) !== 0) return 'font';
  const packed = u32(h, 20);
  if (!packed || 48 + tables * 2 + packed > n) return 'font';
  return svgTable(b, n, tables);
}
// the font's table directory (right after the header, read without decompressing anything): a font that carries an `SVG `
// table (glyphs drawn as SVG documents) is refused, as an SVG icon is; a directory that runs past the file or holds a
// number that does not fit is `font`. Each entry: a flags byte (its low 6 bits the index of a known tag, 63: a 4-byte tag
// follows), the table's length, and for a transformed table its transformed length (UIntBase128 each, WOFF2 §5).
// (`COLR` colour glyphs are drawn as the font's own vector layers, no document: not refused.) A font with bitmap glyph
// tables is refused alike: `sbix` (which may hold JPEG or TIFF glyphs), `CBDT`/`CBLC`, `EBDT`/`EBLC` (their known indices
// 37, 32, 33, 15, 16, or their own tags), since they bring picture decoding in through a font, which PNG-only keeps out.
const BITMAP_TABLES = [15, 16, 32, 33, 37], BITMAP_TAGS = ['EBDT', 'EBLC', 'CBDT', 'CBLC', 'sbix'];
function svgTable(b, n, tables){
  const d = b64Part(b, Math.min(n, 48 + tables * 15)); if (!d) return 'font';
  let i = 48;
  const b128 = () => { let v = 0; for (let k = 0; k < 5; k++){ if (i >= d.length) return -1; const x = d[i++]; if (k === 0 && x === 0x80) return -1; if (v & 0xfe000000) return -1; v = ((v << 7) | (x & 0x7f)) >>> 0; if (!(x & 0x80)) return v; } return -1; };
  for (let t = 0; t < tables; t++){
    if (i >= d.length) return 'font';
    const flags = d[i++], known = flags & 0x3f, ver = flags >> 6;
    let tag = '';
    if (known === 63){ if (i + 4 > d.length) return 'font'; tag = String.fromCharCode(d[i], d[i + 1], d[i + 2], d[i + 3]); i += 4; }
    if (known === 36 || tag === 'SVG ') return 'font';
    if (BITMAP_TABLES.includes(known) || BITMAP_TAGS.includes(tag)) return 'font';
    const gl = known === 10 || known === 11 || tag === 'glyf' || tag === 'loca';   // glyf, loca: version 0 is the transform
    if (b128() < 0) return 'font';
    if ((gl ? ver === 0 : ver !== 0) && b128() < 0) return 'font';
  }
  return '';
}
// a PNG icon: its 8-byte signature, IHDR first with a size of 1 to 128 pixels each way and not interlaced (a 128 px tile
// gains nothing from Adam7, and its rows are where an engine's filter-byte check is skipped: WebKit drew one whose rows say
// filter 9), IEND last, at most 12 KB
const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], PNG_END = [0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82];
function iconBytes(v){
  if (typeof v !== 'string' || !v.startsWith(FILE_HEAD.png)) return -1;
  const b = v.slice(FILE_HEAD.png.length);
  if (b.length > b64Max(FILE_CAPS.icon) || !B64.test(b)) return -1;
  const n = b64Bytes(b);
  if (n > FILE_CAPS.icon || n < 57) return -1;
  const h = b64Part(b, 29), t = b64Part(b, 12, true); if (!h || !t) return -1;
  if (PNG_SIG.some((x, i) => h[i] !== x) || PNG_END.some((x, i) => t[i] !== x)) return -1;
  if (u32(h, 8) !== 13 || String.fromCharCode(h[12], h[13], h[14], h[15]) !== 'IHDR') return -1;
  if (h[28] !== 0) return -1;   // interlaced (IHDR's last byte)
  const w = u32(h, 16), ht = u32(h, 20);
  if (w < 1 || ht < 1 || w > FILE_CAPS.iconPx || ht > FILE_CAPS.iconPx) return -1;
  if (badChunks(b64Part(b, n))) return -1;
  return n;
}
// the chunks, walked by their lengths over the whole file (at most 12 KB): refused when one runs past the end, when one's
// CRC is not the CRC-32 of its type and data (WebKit draws such a PNG), or for an animated PNG (APNG: an acTL, fcTL or fdAT
// chunk), since a tile on her home screen does not move
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++){ let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(x, from, to){ let c = 0xffffffff; for (let i = from; i < to; i++) c = CRC_T[(c ^ x[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function badChunks(x){
  if (!x) return true;
  for (let i = 8; i + 8 <= x.length;){
    const len = u32(x, i), type = String.fromCharCode(x[i + 4], x[i + 5], x[i + 6], x[i + 7]);
    if (type === 'acTL' || type === 'fcTL' || type === 'fdAT' || i + 12 + len > x.length) return true;
    if (crc32(x, i + 4, i + 8 + len) !== u32(x, i + 8 + len)) return true;
    if (type === 'IEND') return false;
    i += 12 + len;
  }
  return true;
}
function textOk(v){
  if (typeof v !== 'string' || !v.startsWith(FILE_HEAD.txt)) return false;
  const b = v.slice(FILE_HEAD.txt.length);
  return b.length <= b64Max(FILE_CAPS.text) && B64.test(b) && b64Bytes(b) <= FILE_CAPS.text;
}
// the new fields of look 0.6 (`files`, `font`, `icons`, `icon_render`) → the reasons they fail: `file` (a name with a path
// or an ending not on the list, a reference to a file not in `files`, a file nothing references), `font`, `font-too-big`,
// `icon`. Pure; the same reader for check() and for assets().
function filesWhy(p){
  const why = [];
  if (p.files != null && !plain(p.files)) return ['file'];
  const files = plain(p.files) ? p.files : {}, names = Object.keys(files), used = new Set();
  for (const n of names) if (!FILE_NAME.test(n) || typeof files[n] !== 'string') why.push('file');
  const ref = (n, end, code) => { if (typeof n !== 'string' || !n.endsWith(end)) why.push(code); else if (!Object.prototype.hasOwnProperty.call(files, n)) why.push('file'); else used.add(n); };
  if (p.font != null){
    const f = p.font;
    if (!plain(f)) why.push('font');
    else {
      if (!line(f.name, 40) || !line(f.version, 40) || !line(f.licence, 80)) why.push('font');
      for (const k of ['source', 'subset']) if (f[k] != null && !line(f[k], 200)) why.push('font');
      if (f.origin_sha256 != null && !/^[0-9a-f]{64}$/.test(String(f.origin_sha256))) why.push('font');
      ref(f.file, '.woff2', 'font'); ref(f.licence_file, '.txt', 'font');
    }
  }
  if (names.filter(n => n.endsWith('.woff2')).length > 1) why.push('font');   // one font per pack
  if (p.icons != null){
    if (!plain(p.icons)) why.push('icon');
    else for (const [id, n] of Object.entries(p.icons)){ if (!ICON_IDS.includes(id)) why.push('icon'); ref(n, '.png', 'icon'); }
  }
  if (p.icon_render != null && !ICON_RENDER.includes(p.icon_render)) why.push('icon');
  let icons = 0;
  for (const n of names){
    const v = files[n];
    if (!used.has(n)) why.push('file');
    if (typeof v !== 'string') continue;
    if (n.endsWith('.woff2')){ const w = fontWhy(v); if (w) why.push(w); }
    else if (n.endsWith('.png')){ const k = iconBytes(v); if (k < 0) why.push('icon'); else icons += k; }
    else if (n.endsWith('.txt') && !textOk(v)) why.push('file');
  }
  if (icons > FILE_CAPS.icons) why.push('icon');
  return why;
}
// a look 0.6 package's files as ModuLook wears them → { font: { data, name } | null, icons: { id: data }, render }, or null
// (nothing to wear, or files that fail filesWhy). Pure. ModuLook asks for it again whenever it reads a record from her
// store (a restored backup is never trusted as it came).
function assets(p){
  if (!plain(p) || !NEW_FIELDS.some(k => p[k] != null) || filesWhy(p).length) return null;
  const files = plain(p.files) ? p.files : {}, icons = {};
  if (plain(p.icons)) for (const [id, n] of Object.entries(p.icons)) icons[id] = files[n];
  const font = plain(p.font) ? { data: files[p.font.file], name: String(p.font.name) } : null;
  if (!font && !Object.keys(icons).length) return null;
  return { font, icons, render: p.icon_render === 'pixel' ? 'pixel' : 'smooth' };
}
// itemAssets(item, { modu? }) → what ModuLook may wear from an item: assets(item.package) for a look 0.6 package (is06) that
// the whole check() accepts, null for any other, whatever its package holds (a pack that dodges the 0.6 test gains nothing
// from its files: never worn, never tried, never shown; and a record the install door would refuse, for its files or for any
// other reason (requires, its fingerprint, its label, its state, its size), wears no font and no icon whichever door brings
// it: a restored backup, a second tab's write). Pure. (is06 and check are defined below.)
function itemAssets(item, opts){ return is06(item) && plain(item.package) && check(item, opts || {}).ok ? assets(item.package) : null; }

const failure = (code, why, msg) => Object.assign(new Error(msg || code), { code, why: why || [code] });
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
const chars = s => [...String(s)].length;
const clone = v => JSON.parse(JSON.stringify(v));

// ---------- the canonical text and the fingerprint ----------
// JSON, object keys sorted, no spaces, non-ASCII left as it is; values are strings, whole numbers, booleans, lists
// and objects. Python: json.dumps(p, sort_keys=True, separators=(',', ':'), ensure_ascii=False). Throws on a value
// the two would not write alike (null, a fraction, a number past 2^53, a key that is not ASCII, a broken surrogate).
const LONE = /[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/;
function canonical(v){
  if (typeof v === 'string'){ if (LONE.test(v)) throw failure('package', ['package'], 'broken text'); return JSON.stringify(v); }
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number'){ if (!Number.isSafeInteger(v)) throw failure('package', ['package'], 'not a whole number'); return String(v === 0 ? 0 : v); }
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (plain(v)){
    return '{' + Object.keys(v).sort().map(k => { if (!/^[\x20-\x7e]*$/.test(k)) throw failure('package', ['package'], 'key not ASCII'); return JSON.stringify(k) + ':' + canonical(v[k]); }).join(',') + '}';
  }
  throw failure('package', ['package'], 'a value the canonical text cannot hold');
}
const utf8 = s => new TextEncoder().encode(s);

// SHA-256 of our own, for a page on plain http (no crypto.subtle there) and for check(), which is pure
const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
function sha256(bytes){
  const n = bytes.length, total = ((n + 9 + 63) >> 6) << 6, m = new Uint8Array(total);
  m.set(bytes); m[n] = 0x80;
  const bits = n * 8, dv = new DataView(m.buffer);
  dv.setUint32(total - 8, Math.floor(bits / 0x100000000)); dv.setUint32(total - 4, bits >>> 0);
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]), W = new Uint32Array(64);
  const r = (x, k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < total; o += 64){
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++){
      const s0 = r(W[i-15], 7) ^ r(W[i-15], 18) ^ (W[i-15] >>> 3), s1 = r(W[i-2], 17) ^ r(W[i-2], 19) ^ (W[i-2] >>> 10);
      W[i] = (W[i-16] + s0 + W[i-7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++){
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return [...H].map(x => x.toString(16).padStart(8, '0')).join('');
}
const hex = buf => [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
// fingerprint(pkg) → Promise<'sha256:…'>: crypto.subtle where the page has it, our own SHA-256 where it has not
async function fingerprint(pkg, opts = {}){
  const bytes = utf8(canonical(pkg));
  const subtle = !opts.own && globalThis.crypto && globalThis.crypto.subtle;
  if (subtle){ try { return 'sha256:' + hex(await subtle.digest('SHA-256', bytes)); } catch {} }
  return 'sha256:' + sha256(bytes);
}

// ---------- pictures: a data: picture is a picture only if its first bytes say so ----------
function pictureOk(s){
  const m = PICTURE.exec(String(s || '')); if (!m) return false;
  let head = '';
  try { head = atob(m[2].slice(0, 24)); } catch { return false; }
  const b = i => head.charCodeAt(i);
  if (m[1] === 'png') return head.slice(1, 4) === 'PNG' && b(0) === 0x89;
  if (m[1] === 'jpeg') return b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff;
  return head.slice(0, 4) === 'RIFF' && head.slice(8, 12) === 'WEBP';
}

// ---------- the one url() a pack's css may carry ----------
// A pack is worn with its css held to one rule of this file's own (before ModuLook's cleaner, which is not the only
// guard): the only url() is a PNG picture written inside the pack, quoted, in lower case, nothing else in the brackets,
// whose first bytes are a PNG. Every other url() (an address, //, another data: type, svg, unquoted, upper case, a quote
// closed early), an escape (\), image-set(), src(), @import and @font-face cuts the declaration or statement that holds
// it; the rest of the css is worn as it is.
const PNG_URL = /url\((["'])(data:image\/png;base64,[A-Za-z0-9+/]+={0,2})\1\)/g;
const LOUD = /\\|@import|@font-face|image-set\(|(^|[^\w-])src\(/i;
function loudPart(s){
  if (LOUD.test(s)) return true;
  const all = (s.match(/url\(/gi) || []).length;
  let good = 0;
  for (const m of s.matchAll(PNG_URL)) if (pictureOk(m[2])) good++;
  return all !== good;
}
// packCSS(css) → the css a pack is worn with: unchanged when nothing in it is loud, else without each loud part (a part
// runs to the next ; { or } outside quotes, brackets and comments; each comment becomes one space then, which keeps the
// words on its two sides apart as the browser keeps them)
function packCSS(css){ return wornCSS(css).css; }
// wornCSS(css) → { css, cut }: the same, and how many parts were cut (the trial bar counts them, with what the cleaner drops)
function wornCSS(css){
  css = typeof css === 'string' ? css : '';
  if (!loudPart(css)) return { css, cut: 0 };
  const parts = []; let cur = '', q = '', depth = 0;
  for (let i = 0; i < css.length; i++){
    const c = css[i];
    if (q){ cur += c; if (c === q) q = ''; continue; }
    if (c === '/' && css[i + 1] === '*'){ const e = css.indexOf('*/', i + 2); i = e < 0 ? css.length : e + 1; cur += ' '; continue; }
    if (c === '"' || c === "'"){ q = c; cur += c; continue; }
    if (c === '(') depth++;
    else if (c === ')' && depth > 0) depth--;
    if (depth === 0 && (c === ';' || c === '{' || c === '}')){ parts.push([cur, c]); cur = ''; continue; }
    cur += c;
  }
  parts.push([cur, '']);
  let cut = 0;
  const out = parts.map(([s, sep]) => { if (!loudPart(s)) return s + sep; cut++; return sep === '{' ? '@cut' + sep : sep; }).join('');
  return { css: out, cut };
}

// ---------- the Modu running here ----------
// the page says which Modu it is (opts.modu, its <meta name="modu-version">); the core reads no page. Without it,
// min_modu is not compared.
function moduVersion(opts){ return opts && opts.modu ? String(opts.modu) : ''; }
// keys that would reach an object's prototype when copied (Object.assign, a spread): never in an item, at any depth
const PROTO_KEYS = ['__proto__', 'constructor', 'prototype'];
function protoKey(v){
  if (Array.isArray(v)) return v.some(protoKey);
  if (plain(v)) return Object.keys(v).some(k => PROTO_KEYS.includes(k) || protoKey(v[k]));
  return false;
}
const nums = v => String(v || '').replace(/^v/i, '').split('.').map(x => parseInt(x, 10) || 0);
function older(a, b){   // is version a before b, number by number
  const x = nums(a), y = nums(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++){ const p = x[i] || 0, q = y[i] || 0; if (p !== q) return p < q; }
  return false;
}

// ---------- the label checks ----------
const langMap = (m, max, need) => plain(m) && Object.keys(m).every(k => /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(k) && typeof m[k] === 'string' && chars(m[k]) <= max) && (!need || (typeof m.zh === 'string' && m.zh.trim()));
const line = (s, max) => typeof s === 'string' && !!s.trim() && chars(s) <= max;
// every text in a look package but `css` and a picture: no code, no address
const CODE = /<|javascript:|https?:|\/\/[a-z0-9]/i;
function texts(v, out = []){
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach(x => texts(x, out));
  else if (plain(v)) Object.values(v).forEach(x => texts(x, out));
  return out;
}
function lookPackage(p, why, v06){
  if (p.look != null && !plain(p.look)) why.push('package');
  const look = plain(p.look) ? p.look : {};
  for (const k of Object.keys(LOOK_CHOICES)) if (k in look && typeof look[k] !== 'string') why.push('package');
  if ('wall' in look && typeof look.wall !== 'string') why.push('package');
  if (p.wall != null && !pictureOk(p.wall)) why.push('picture');
  if (p.css != null && typeof p.css !== 'string') why.push('package');
  if (typeof p.css === 'string' && p.css.length > MAX_CSS) why.push('css-too-long');
  // a picture field (the wall, a later wall_night) is checked as a picture; every other text holds no code and no address
  // (look 0.6, v06: the item is a look 0.6 package, is06 below. Then `files` has its own reader, filesWhy, and a data: text
  // that is not a picture anywhere else is `file`. Any other package takes exactly the base's path, whatever its `files`,
  // `font`, `icons` or `icon_render` hold: to this reader they are unknown fields, kept and never worn)
  for (const [k, v] of Object.entries(p)){
    if (k === 'css' || (v06 && k === 'files')) continue;
    if (typeof v === 'string' && /^data:image\//.test(v)){ if (!pictureOk(v)) why.push('picture'); continue; }
    if (v06 && texts(v).some(s => /^\s*data:(?!image\/)/i.test(s))) why.push('file');
    if (texts(v).some(s => CODE.test(s))) why.push('address');
  }
  if (v06) why.push(...filesWhy(p));
}
// IS IT A LOOK 0.6 PACKAGE: decided once, by one positive test. A look item whose `requires` names look/0.6 or later is one
// (so an older Modu refuses it with `requires` and never wears it half drawn); every other item is not, and goes down the
// look 0.5 reader's path untouched: the 0.6 code never reads its fields, and nothing in it is ever worn (itemAssets: null)
// One parse decides both this test and the `requires` check below, so they cannot disagree: contract(r) → { name, major,
// minor, plain } or null (plain: a text written without a leading zero). A contract read (by number, as `requires` reads it) as
// look 0.6 or later is taken only when written plainly (look/0.6): that makes the item look 0.6. Any other spelling of it
// (look/00.6, look/0.06, look/000.6) is not look 0.6 and is refused by `requires`, exactly as the base refuses it, on the
// base's path; so no spelling reaches her store without the 0.6 reader having read its files.
const contract = r => { const m = /^([a-z][a-z0-9-]*)\/(\d+)\.(\d+)$/.exec(String(r)); return m ? { name: m[1], major: +m[2], minor: +m[3], plain: typeof r === 'string' && r === m[1] + '/' + +m[2] + '.' + +m[3] } : null; };
const SAYS_06 = c => !!c && c.name === 'look' && c.major === 0 && c.minor >= 6;
const is06 = item => plain(item) && item.kind === 'look' && Array.isArray(item.requires) && item.requires.some(r => { const c = contract(r); return SAYS_06(c) && c.plain; });
// check(item, { modu? }) → { ok, why[], kind, mature, preview }: pure. `why` names each failure:
// shape · format · id · id-ours · id-reserved · kind · kind-later · version · title · words · notes · author · terms ·
// fingerprint-prefix · fingerprint · size · too-big · label-too-big · min-modu · requires · needs · wants · with-him ·
// state · package · picture · address · css-too-long · key · (look 0.6) font · font-too-big · icon · file
function check(item, opts = {}){
  const why = [];
  if (!plain(item)) return { ok: false, why: ['shape'], kind: '', mature: false, preview: false };
  const fm = /^modu-item\/(\d+)\.(\d+)$/.exec(typeof item.format === 'string' ? item.format : '');
  if (!fm || fm[1] !== '0') return { ok: false, why: ['format'], kind: String(item.kind || ''), mature: false, preview: false };
  const kind = typeof item.kind === 'string' ? item.kind : '';
  const id = typeof item.id === 'string' ? item.id : '';
  if (!ID.test(id) || id.length > 48) why.push('id');
  else {
    const top = id.split('.')[0];
    if (top === 'modu'){ const key = id + '@' + item.version, o = Object.prototype.hasOwnProperty.call(OURS, key) ? OURS[key] : null;
      if (!o || o[0] !== item.fingerprint || o[1] !== labelPrint(item)) why.push(Object.keys(CAP).includes(id.split('.')[1]) ? 'id-ours' : 'id-reserved'); }
    else if (top === 'card') why.push('id-reserved');
    else if (top !== 'x') why.push('id');
  }
  if (!KINDS_NOW.includes(kind)) why.push(KINDS_LATER.includes(kind) ? 'kind-later' : 'kind');
  if (typeof item.version !== 'string' || !SEMVER.test(item.version)) why.push('version');
  if (!langMap(item.title, 12, true)) why.push('title');
  if (item.words != null && !langMap(item.words, 80)) why.push('words');
  if (item.notes != null && !langMap(item.notes, 200)) why.push('notes');
  if (!line(item.author, 40)) why.push('author');
  if (!line(item.terms, 120)) why.push('terms');
  // a key that reaches a prototype (__proto__, constructor, prototype) is refused anywhere in the file
  if (protoKey(item)) why.push('key');
  // the whole label, without its contents, has a cap: unknown fields are kept, so they cannot be any size. Measured
  // from the item's own entries (a copy with Object.assign would turn an own "__proto__" into a prototype and lose it)
  let label = 0;
  try { label = utf8(JSON.stringify(Object.fromEntries(Object.entries(item).filter(([k]) => k !== 'package')))).length; } catch { why.push('shape'); }
  if (label > LABEL_CAP) why.push('label-too-big');
  // the contents: their canonical text, its size and fingerprint
  const fp = typeof item.fingerprint === 'string' ? item.fingerprint : '';
  if (!/^sha256:/.test(fp)) why.push('fingerprint-prefix');
  if (!plain(item.package)) why.push('package');
  else {
    let text = null;
    try { text = canonical(item.package); } catch { why.push('package'); }
    if (text != null){
      const bytes = utf8(text);
      if (item.size !== bytes.length) why.push('size');
      if (bytes.length > (CAP[kind] || MAX_CAP)) why.push('too-big');
      if (/^sha256:/.test(fp) && fp !== 'sha256:' + sha256(bytes)) why.push('fingerprint');
    }
    if (kind === 'look') lookPackage(item.package, why, is06(item));
  }
  if (item.min_modu != null){
    if (typeof item.min_modu !== 'string' || !/^v?\d+(\.\d+){0,3}$/.test(item.min_modu)) why.push('min-modu');
    else { const here = moduVersion(opts); if (here && older(here, item.min_modu)) why.push('min-modu'); }
  }
  // requires: every contract named must be one this reader speaks (same major, that minor or later), read by the same
  // parse as is06; a contract read as look 0.6 or later is taken only as written plainly (contract, above)
  const req = item.requires == null ? [] : item.requires;
  if (!Array.isArray(req) || !req.every(r => { const c = contract(r), s = c && SPEAKS[c.name]; return !!s && c.major === s[0] && c.minor <= s[1] && (c.plain || !SAYS_06(c)); })) why.push('requires');
  const needs = item.needs == null ? [] : item.needs, wants = item.wants == null ? [] : item.wants;
  const known = n => NEEDS.includes(String(n).split(':')[0]);
  if (!Array.isArray(needs) || !needs.every(known) || ((kind === 'look' || kind === 'play') && needs.length)) why.push('needs');
  if (!Array.isArray(wants) || ((kind === 'look' || kind === 'play') && wants.length)) why.push('wants');
  if (item.with_him != null && (kind === 'look' || kind === 'play')) why.push('with-him');
  const state = item.state == null ? 'listed' : item.state;
  if (state !== 'listed') why.push('state');   // pending, removed, and a state nobody knows: not installed
  const mature = item.rating != null && item.rating !== 'all';   // a rating nobody knows is read as mature
  const preview = item.preview != null && pictureOk(item.preview);   // a preview that is not a picture: none is drawn
  const uniq = [...new Set(why)];
  return { ok: !uniq.length, why: uniq, kind, mature, preview };
}

// parse(text) → item: a file's text as an item. A file bigger than the largest cap plus the label's is refused before it is read.
function parse(text){
  text = String(text || '');
  if (text.length > MAX_CAP + LABEL_CAP && utf8(text).length > MAX_CAP + LABEL_CAP) throw failure('too-big');
  let j; try { j = JSON.parse(text.replace(/^﻿/, '')); } catch { throw failure('shape'); }
  if (!plain(j)) throw failure('shape');
  return j;
}
// isItem(json): the importer's sign of an item file (format starts modu-item/)
const isItem = j => plain(j) && typeof j.format === 'string' && /^modu-item\//.test(j.format);

// ---------- a look out, as an item ----------
const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
// the look a package draws: every choice this Modu knows, an unknown value as its default
function lookFields(pkg){
  const look = plain(pkg && pkg.look) ? pkg.look : {}, out = {};
  for (const [k, ok] of Object.entries(LOOK_CHOICES)) out[k] = ok.includes(look[k]) ? look[k] : ok[0];
  out.wall = pkg && typeof pkg.wall === 'string' && pictureOk(pkg.wall) ? pkg.wall : WALL_CHOICES.includes(look.wall) ? look.wall : '';
  return out;
}
// fromLook(snapshot, { title, author, terms, maker, name, modu }) → Promise<item>: a saved look (look 0.4's snapshot) as a
// 美化包. The id is x.<maker>.look.<name>; a maker or name that has no a-z or digits becomes `me` and the snapshot's id.
// Its min_modu is this Modu's leading numbers only: a build's page may say more than its version, which is no version by
// check's own rule, so the whole label would make every Modu refuse the file.
const leadingVersion = v => (/^v?(\d+(?:\.\d+){0,3})/i.exec(String(v || '')) || [])[1] || '';
async function fromLook(snap, o = {}){
  if (!plain(snap) || !plain(snap.look)) throw failure('shape');
  const look = {}, pkg = { look };
  for (const k of Object.keys(LOOK_CHOICES)) if (typeof snap.look[k] === 'string' && snap.look[k]) look[k] = snap.look[k];
  const w = snap.look.wall;
  if (w === 'room') look.wall = 'room';
  else if (typeof w === 'string' && pictureOk(w)) pkg.wall = w;
  if (typeof snap.css === 'string' && snap.css && snap.cssOn !== false) pkg.css = snap.css;
  const maker = (slug(o.maker || o.author).slice(0, 16).replace(/-+$/, '')) || 'me';
  const name = (slug(o.name || o.title || snap.name).slice(0, 48 - 8 - maker.length).replace(/-+$/, '')) || slug(snap.id).slice(0, 20) || 'look';
  const title = String(o.title || snap.name || '').trim();
  const item = {
    format: FORMAT, id: `x.${maker}.look.${name}`, kind: 'look', version: String(o.version || '1.0.0'),
    title: { zh: [...(title || name)].slice(0, 12).join('') }, author: [...String(o.author || '').trim()].slice(0, 40).join('') || maker,
    terms: [...String(o.terms || '').trim()].slice(0, 120).join(''),
    fingerprint: '', size: 0, min_modu: leadingVersion(moduVersion(o)) || '0.5.4', requires: ['look/0.4'], needs: [], wants: [],
    rating: 'all', x: {}, package: pkg,
  };
  item.fingerprint = await fingerprint(pkg); item.size = utf8(canonical(pkg)).length;
  return item;
}
// the item as the file she sends: <id>-<version>.modu.json, the text
function file(item){ return { name: `${item.id}-${item.version}.modu.json`, text: JSON.stringify(item, null, 1) }; }

// ---------- install, remove, switch: a look ----------
// The look API is ModuLook's public face, passed in or the page's own; the page's 美化 state (the look in use)
// is passed in too (`current`), and the page applies the fields it gets back (`apply`), as with useLookSnapshot.
const recordId = id => String(id).replace(/\./g, '_');
// the page passes ModuLook (lookApi); the core reaches for no page global
const lookApi = o => (o && o.lookApi) || null;
const sameLook = (a, b) => ['skin', 'night', 'bubble', 'font', 'sticker', 'wall'].every(k => String((a && a[k]) ?? '') === String((b && b[k]) ?? ''));
async function get(id){ return M.myRecords.get(TYPE, recordId(id)); }
async function installed(){ return M.myRecords.list(TYPE); }
// the wallpaper a pack goes on with: shrunk to phone size on the way in (o.fit, the page's own shrinking) when it is big,
// BEFORE anything is saved, so the saved look, the look she wears and 安装前's comparison all hold the same picture
const FIT_OVER = 900000;
async function fields(item, o){
  const f = lookFields(item.package);
  if (typeof f.wall === 'string' && f.wall.length > FIT_OVER && typeof o.fit === 'function'){ try { const w = await o.fit(f.wall); if (w && pictureOk(w)) f.wall = w; } catch {} }
  return f;
}
// put the pack on: its CSS (marked as a pack's, so the cleaner's stricter pack rules apply), saved with its look as one of
// her saved looks, then that saved look used (useLookSnapshot)
// look 0.6: the pack's font and icons go with it as data (packId: its record; assets: what to wear now, before the record
// is written). A ModuLook of 0.5 passes over both and wears the pack without them.
// packId is passed only for a pack that carries a font or icons ('' for one that has none, so an update that drops them
// takes them off, and a pack without them writes no packId and costs no read of her store)
// o.stored: setOn without `modu` (its caller gave no version, so check cannot judge min_modu): no copy is handed over, so
// its font and icons go on only once ModuLook's read of her store has confirmed them (until then her CSS is worn without them)
function wear(L, item, f, o, a = itemAssets(item, o)){
  const opts = { pack: true, packId: a ? recordId(item.id) : '', packFp: a ? item.fingerprint : '' };
  if (!o.stored) opts.assets = a;
  L.setUserCSS(packCSS(item.package.css), opts);
  const snap = L.saveLookSnapshot(o.packName || item.title.zh, f); if (!snap) return null;
  const got = L.useLookSnapshot(snap.id);
  try { if (typeof o.apply === 'function') o.apply(got); } catch(e){ throw Object.assign(e instanceof Error ? e : new Error(String(e)), { snap }); }   // the saved look it made goes with an undo
  return snap;
}
// how many saved looks an install adds (安装前, unless kept from the same pack, and the pack's own), and which of hers
// would be pushed out of 我的外观 (it keeps MAX_LOOKS): the oldest
async function room(item, o = {}){
  const L = lookApi(o); if (!L) throw failure('no-look');
  const old = await M.myRecords.get(TYPE, recordId(item.id));
  const keepBefore = !!(old && old.on && old.before && L.getLookSnapshot(old.before));
  const frees = old && old.look && L.getLookSnapshot(old.look) ? 1 : 0;
  const list = L.looks(), max = L.MAX_LOOKS || 20, over = list.length - frees + (keepBefore ? 1 : 2) - max;
  return { adds: keepBefore ? 1 : 2, drop: over > 0 ? list.filter(s => !(old && s.id === old.look)).slice(-over).map(s => ({ id: s.id, name: s.name })) : [] };
}
function inUse(L, rec, current){
  const s = rec.look && L.getLookSnapshot(rec.look), uc = L.userCSS();
  const css = s ? s.css || '' : packCSS(rec.item.package.css);
  return sameLook(s ? s.look : lookFields(rec.item.package), current) && uc.css === css && uc.on;
}
function back(L, rec, o){
  const f = rec.before && L.useLookSnapshot(rec.before);
  if (!f) return false;
  if (typeof o.apply === 'function') o.apply(f);
  return true;
}
// install(item, { current, apply, lookApi, from, granted, beforeName, packName, modu, fit, dropOldest }) → Promise<record>.
// `current` (the look she wears now, the page's 美化 state) and `lookApi` (ModuLook) are required. Refused (error.code):
// 'refused' (error.why) when check() says no; 'room' (error.drop: the saved looks it would push out) when 我的外观 is
// full and she has not said yes (dropOldest); 'full' when the browser's storage takes no more; 'store' when the record
// cannot be written. On 'full' and 'store' her look is put back as it was: nothing is left half on.
async function install(item, o = {}){
  const c = check(item, o);
  if (!c.ok) throw failure('refused', c.why);
  const L = lookApi(o); if (!L) throw failure('no-look');
  if (!plain(o.current)) throw failure('current');
  const r0 = await room(item, o);
  if (r0.drop.length && o.dropOldest !== true) throw Object.assign(failure('room'), { drop: r0.drop });
  // look 0.6: the font is loaded by the page's own engine (its sanitiser) and each icon decoded, before anything is
  // saved; one that will not load refuses the install (`font`, `icon`) and her look is untouched. A ModuLook without
  // tryFont / tryIcon (0.5) is not asked: it wears the pack without them.
  const a = itemAssets(item, o);
  if (a && a.font && typeof L.tryFont === 'function'){ try { await L.tryFont(a.font.data); } catch { throw failure('refused', ['font']); } }
  if (a && typeof L.tryIcon === 'function'){ for (const v of Object.values(a.icons)){ try { await L.tryIcon(v); } catch { throw failure('refused', ['icon']); } } }
  const f = await fields(item, o);
  const rid = recordId(item.id), old = await M.myRecords.get(TYPE, rid);
  // look 0.6: whatever happens from here (the record written, a refusal, a throw from her page's apply or from undo), what
  // the pack carries is read from her store again once it is over: the install's own copy never outlives it
  const stored = () => { if (typeof L.packStored === 'function') L.packStored(rid); };
  try {
    // 安装前: the look she has now. Installing over a pack of the same id that is on keeps the first 安装前.
    let before = old && old.on && old.before && L.getLookSnapshot(old.before) ? old.before : '';
    let made = '', snap = null;
    if (!before){ const s = L.saveLookSnapshot(o.beforeName || '安装前', o.current); if (!s) throw failure('full'); before = made = s.id; }
    if (old && old.look) L.removeLookSnapshot(old.look);
    const undo = () => { try { back(L, { before }, o); } finally { if (made) L.removeLookSnapshot(made); if (snap) L.removeLookSnapshot(snap.id); } };
    try { snap = wear(L, item, f, o, a); } catch(e){ snap = (e && e.snap) || null; undo(); throw e; }
    if (!snap){ undo(); throw failure('full'); }
    const from = plain(o.from) ? { source: String(o.from.source || 'file'), way: String(o.from.way || 'file') } : { source: 'file', way: 'file' };
    let r;
    try { r = await M.myRecords.commit(TYPE, { id: rid, item: clone(item), from, on: true, granted: [], before, look: snap.id, contacts: [] }, { writer: 'plaza', app: 'plaza' }); }
    catch(e){ undo(); throw Object.assign(failure('store'), { cause: e }); }
    if (!r || !r.ok){ undo(); throw failure('store'); }
    return r.record;
  } finally { stored(); }
}
// remove(id, { current, apply, forget }) → Promise<{ removed, restored }>: if the pack is still the look in use, 安装前
// comes back; if she has changed things since, her look stays and only the record goes. forget: its saved look goes too (撤销).
async function remove(id, o = {}){
  const L = lookApi(o), rec = await get(id);
  if (!rec) return { removed: false, restored: false };
  let restored = false;
  if (L && rec.on && inUse(L, rec, o.current)) restored = back(L, rec, o);
  if (L && restored && rec.before) L.removeLookSnapshot(rec.before);
  if (L && o.forget && rec.look) L.removeLookSnapshot(rec.look);
  await M.myRecords.remove(TYPE, recordId(id));
  // look 0.6: its font and icons come off now, also when she kept her look (a saved look that names it wears without them)
  if (L && typeof L.forgetPack === 'function') L.forgetPack(recordId(id));
  return { removed: true, restored };
}
// setOn(id, on, { current, apply, modu? }) → Promise<record>: off returns to 安装前 (when the pack is in use); on puts it on again
async function setOn(id, on, o = {}){
  const L = lookApi(o), rec = await get(id);
  if (!rec) return null;
  if (!!on === (rec.on !== false)) return rec;
  // look 0.6: whatever happens (the record written, a throw from her page's apply), what the pack carries is read from her
  // store again once it is over
  try {
    if (!on){ if (L && inUse(L, rec, o.current)) back(L, rec, o); }
    else if (L){
      const s = L.saveLookSnapshot(o.beforeName || '安装前', o.current || {}); if (!s) throw failure('full');
      if (rec.before && rec.before !== s.id) L.removeLookSnapshot(rec.before);
      rec.before = s.id;
      const snap = rec.look && L.getLookSnapshot(rec.look);
      if (snap){ const f = L.useLookSnapshot(snap.id); if (typeof o.apply === 'function') o.apply(f); }
      // the record comes from her store, and itemAssets asks the whole check (its fingerprint, and with o.modu this Modu's
      // min_modu), so what setOn hands over is already confirmed: worn at once. A caller that gives no `modu` takes the
      // safe path (o.stored): nothing handed over, worn once ModuLook's read of her store has confirmed it
      else { const n = wear(L, rec.item, await fields(rec.item, o), Object.assign({}, o, { stored: !o.modu })); if (n) rec.look = n.id; }
    }
    const r = await M.myRecords.commit(TYPE, Object.assign({}, rec, { on: !!on, rev: undefined }), { writer: 'plaza', app: 'plaza' });
    return r.record;
  } finally { if (L && typeof L.packStored === 'function') L.packStored(recordId(id)); }
}

// the one member ModuCore.plaza, added only when the core has none (a core of her own may bring its own, or none)
const plaza = Object.freeze({
  version: VERSION, FORMAT, TYPE, CAP: Object.freeze(Object.assign({}, CAP)), LABEL_CAP,
  check, canonical, fingerprint, parse, isItem, fromLook, file, lookFields, recordId,
  install, remove, setOn, installed, get, room,
  // look 0.6: what a pack's files wear, the icon ids, the caps, what the pack rule cuts from its css
  assets, itemAssets, wornCSS, ICON_IDS, FILE_CAPS, SPEAKS: Object.freeze(Object.fromEntries(Object.entries(SPEAKS).map(([k, v]) => [k, Object.freeze(v.slice())]))),
});
if (M && !('plaza' in M)) M.plaza = plaza;
})(globalThis.ModuCore);
// app/core/report.js: the report: the phone's last errors and what the self-check found, as one text to send or copy.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). It comes after api.js and is built on ModuCore's public face only (on, storageCheck,
// firstRunError, serviceOf, loadSettings, now, version), so a self-builder can drop it, keep it beside a core of their
// own, or replace it whole; it adds the one member ModuCore.report (INTERFACES, "The report").
//
// An allow-list, never a filter: a report holds only the fields named in ALLOWED below, each checked against its own
// rule as it goes in. Nothing is copied over whole and then cleaned. A message the browser or the core wrote is free
// text (a card's line can be quoted in a JSON error, a key can sit in an address), so no message goes in at all: an
// error is kept as where it came from, its name, its code, its step and its file:line, and nothing else.
// Never in it: chat text, card text, her name or persona, his name, memory, the key, the model's address, the model's
// name, a file or folder name of hers, a nickname, a QQ number or a handle.
(function(M){
'use strict';
if (!M || M.report) return;

const FORMAT = 'modu-report/1';
const LOG_KEY = 'modu-report-log', TESTER_KEY = 'modu-report-tester', CHECK_KEY = 'modu-report-check';
const KEEP = 20;   // the last errors kept: a small bounded log

// --- the rules every field must pass to go in --------------------------------------------------------------
// A value that is too long is refused, never shortened (a cut key is still a key). A free-text value has no field:
// names, codes, steps, sources, files and self-check sections each come from a fixed list.
const word = (v, re, max) => { const s = String(v == null ? '' : v); return s.length <= (max || 40) && re.test(s) ? s : ''; };
const oneOf = list => { const set = new Set(list); return v => (typeof v === 'string' && set.has(v) ? v : ''); };
// the names the browser and the core give their errors; any other name (a word of hers in a made-up error) is not kept
const ERROR_NAMES = ['Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'EvalError', 'URIError', 'AggregateError',
  'DOMException', 'QuotaExceededError', 'AbortError', 'UnknownError', 'InvalidStateError', 'TransactionInactiveError', 'NotFoundError',
  'TypeMismatchError', 'NotAllowedError', 'SecurityError', 'NetworkError', 'TimeoutError', 'DataError', 'DataCloneError',
  'ConstraintError', 'ReadOnlyError', 'VersionError', 'NotReadableError', 'NoModificationAllowedError', 'InvalidAccessError',
  'InvalidCharacterError', 'OperationError', 'NotSupportedError', 'EncodingError', 'HttpError', 'InternalError'];
const errorName = oneOf(ERROR_NAMES);
// the codes the core puts on its errors (local.js, contacts.js, cards.js, import.js, reach.js)
const code_ = oneOf(['storage-full', 'storage-lost', 'storage-read', 'memory-only', 'files-missing', 'card-missing', 'broken-card',
  'broken-chat', 'no-companion', 'no-name', 'paused', 'unfinished',
  // the model's (brain.js modelError: ERR_TEXT's codes)
  'key', 'credit', 'net', 'busy', 'server', 'denied', 'noaddress', 'address', 'notmodel', 'model', 'long', 'policy', 'thought',
  'filtered', 'empty', 'nolist', 'other',
  // the importer's refusals (import.js)
  'no-chat', 'unknown', 'docx', 'mixed', 'no-kind']);
// why a save failed (local.js err.reason)
const reason_ = oneOf(['full', 'cut-off', 'no-answer', 'blocked']);
const about_ = oneOf(['chat-save', 'contacts-save', 'script', 'storage', 'import', 'backup', 'open', 'first-run', 'model']);
const step_ = oneOf(['write', 'read-back', 'list', 'read', 'fetch', 'open']);   // the core's save steps (local.js STEP_WORDS)
const from_ = oneOf(['core', 'page', 'promise', 'import', 'backup', 'chat', 'app', 'settings', 'other']);
// the app's own files, by base name: `where` names one of these, never a file of hers
const OWN_FILES = ['core.js', 'screens.js', 'index.html', 'check.html', 'life.js', 'scheduler.js', 'look.js', 'backup.js', 'drafts.js',
  'lock.js', 'voice.js', 'kaomoji.js', 'safe.js', 'avatar.js', 'sw.js', 'registry.js', 'app.js'];
function where_(v){ const m = /^([A-Za-z0-9_.-]{1,20}):(\d{1,7})(?::(\d{1,6}))?$/.exec(typeof v === 'string' && v.length <= 40 ? v : ''); return m && OWN_FILES.includes(m[1]) ? v : ''; }
const TESTER = /^[A-Z]{1,3}\d{1,4}$/;                       // a tester code, letters then digits; never digits alone (a QQ number)
// what a core 'error' line was about, by the fixed words the core starts it with (its own sentences; the rest is dropped)
const ABOUT = [[/^聊天记录没存上/, 'chat-save'], [/^联系人名单没存上/, 'contacts-save']];
// the storage failure a core sentence names (local.js storageError / readError), when it carries no code of its own
const SAYS = [[/存储空间不够/, 'storage-full'], [/被打断/, 'storage-lost'], [/读不出来/, 'storage-read']];
const errorNames = s => (String(s || '').match(/\b[A-Z][A-Za-z]*(?:Error|Exception)\b/g) || []).map(errorName).filter(Boolean);
// a real error object (an Error or a DOMException), the only kind whose name is read
const isError = x => { try { return x instanceof Error || (typeof DOMException !== 'undefined' && x instanceof DOMException); } catch { return false; } };

// --- where it is kept: this device's prefs (localStorage), else memory for the visit; a host may pass its own -------
const mem = new Map();
const memPrefs = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: k => { mem.delete(k); } };
let hostPrefs = null;
function prefs(){ if (hostPrefs) return hostPrefs; try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; } catch {} return memPrefs; }
// a write the browser refuses (a full phone, storage blocked) is kept in memory and said in the report (kept: 'memory')
let keptIn = '';
function put(k, v){
  try { const p = prefs(); p.setItem(k, v); mem.delete(k); if (p === memPrefs) keptIn = 'memory'; else if (!keptIn) keptIn = 'device'; return true; }
  catch { mem.set(k, String(v)); keptIn = 'memory'; return false; }
}
function get(k){ if (mem.has(k)) return mem.get(k); try { return prefs().getItem(k); } catch { return null; } }

const stamp = d => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const nowDate = () => { try { const d = M.now && M.now(); if (d instanceof Date && !isNaN(d)) return d; } catch {} return new Date(); };
const AT = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;

// --- the log ----------------------------------------------------------------------------------------------------
// One entry: { at, from, about, name, code, step, tries, where, n }. Every field passes its rule or is left out.
function entry(o){
  const e = { at: word(o.at, AT, 16) || stamp(nowDate()), from: from_(o.from) || 'other' };
  const about = about_(o.about); if (about) e.about = about;
  const name = errorName(o.name); if (name) e.name = name;
  const code = code_(o.code); if (code) e.code = code;
  const step = step_(o.step); if (step) e.step = step;
  const reason = reason_(o.reason); if (reason) e.reason = reason;
  const status = Number(o.status); if (Number.isInteger(status) && status >= 100 && status < 600) e.status = status;
  const tries = Number(o.tries); if (Number.isInteger(tries) && tries > 1 && tries < 100) e.tries = tries;
  const where = where_(o.where); if (where) e.where = where;
  const n = Number(o.n); if (Number.isInteger(n) && n > 1 && n < 100000) e.n = n;
  return e;
}
let log = null;
function load(){
  if (log) return log;
  let a = null; try { a = JSON.parse(get(LOG_KEY) || '[]'); } catch {}
  log = Array.isArray(a) ? a.slice(-KEEP).map(x => entry(x && typeof x === 'object' ? x : {})) : [];   // read back through the same rules
  return log;
}
let on = true;
const same = (a, b) => ['from', 'about', 'name', 'code', 'reason', 'status', 'step', 'where'].every(k => a[k] === b[k]);
// what an error object says, field by field (never its message); a cause chain is followed a few steps for the name
function fromError(err){
  const o = {}; if (!err || typeof err !== 'object') return typeof err === 'string' ? fromLine(err) : o;
  let r = err; for (let i = 0; i < 5 && r && r.cause; i++) r = r.cause;
  const find = k => { let x = err; for (let i = 0; i < 6 && x && typeof x === 'object'; i++, x = x.cause) if (x[k] != null) return x[k]; return null; };
  // the name only from a real error (any other object's `name` may be anything); unknown names say Error
  if (isError(r) || isError(err)) o.name = errorName(isError(r) ? r.name : err.name) || 'Error';
  o.code = find('code'); o.reason = find('reason'); o.status = find('status'); o.step = find('step'); o.tries = find('tries');
  if (!o.code && isError(err)) { const said = SAYS.find(([re]) => re.test(String(err.message || ''))); if (said) o.code = said[1]; }
  return o;
}
// a line the core said on its bus: what it was about (by its fixed opening words) and the names in it, never the line
function fromLine(s){
  s = String(s || ''); const o = {};
  const about = ABOUT.find(([re]) => re.test(s)); if (about) o.about = about[1];
  const said = SAYS.find(([re]) => re.test(s)); if (said) o.code = said[1];
  const names = errorNames(s); if (names.length) o.name = names[names.length - 1];
  return o;
}
// report.note(err | line, from, more): any part may add one. err: an Error (its name, code, step and tries are read,
// never its message), or a line (only what it was about and the error names in it). more: { about, where }.
function note(err, from, more){
  if (!on) return null;
  const o = Object.assign(fromError(err), { from });
  if (more && typeof more === 'object') for (const k of ['about', 'where']) if (more[k]) o[k] = more[k];
  const e = entry(o), a = load(), last = a[a.length - 1];
  if (last && same(last, e)) { last.n = (last.n || 1) + 1; last.at = e.at; }
  else { a.push(e); if (a.length > KEEP) a.splice(0, a.length - KEEP); }
  keepSoon();
  return Object.assign({}, a[a.length - 1]);
}
// the log is written at most once a second (a burst of errors is one write), and at once when a report is made
let keepTimer = null;
function keepNow(){ if (keepTimer) { clearTimeout(keepTimer); keepTimer = null; } if (log) put(LOG_KEY, JSON.stringify(log)); }
// and at once when the page goes away or out of sight (a reload, a closed tab, another app), so the last second is kept
const onHide = () => { try { if (keepTimer) keepNow(); } catch {} };
const onVisibility = () => { try { if (typeof document !== 'undefined' && document.visibilityState === 'hidden') onHide(); } catch {} };
function keepSoon(){ if (!keepTimer) keepTimer = setTimeout(keepNow, 1000); }

// --- what is listened to: the core's own bus, and the page's uncaught errors --------------------------------------
let offBus = null;
const busListener = (ev, d) => {
  if (ev === 'error') note(typeof d === 'string' ? d : d, 'core');
  else if (ev === 'modelerror' && d && typeof d === 'object') note({ code: d.code, status: d.status }, 'core', { about: 'model' });   // code and status only
  else if (ev === 'storage' && d && d.where === 'memory') note({ code: 'memory-only' }, 'core', { about: 'storage' });
};
function fileAt(file, line, col){ const f = String(file || '').split(/[?#]/)[0].split('/').pop(); return f && line ? `${f}:${line}${col ? ':' + col : ''}` : ''; }
const onError = ev => { try { note(ev && ev.error ? ev.error : { name: 'Error' }, 'page', { about: 'script', where: fileAt(ev && ev.filename, ev && ev.lineno, ev && ev.colno) }); } catch {} };
const onReject = ev => { try { const r = ev && ev.reason; note(isError(r) ? r : {}, 'promise'); } catch {} };
function listen(){
  if (M.on && !offBus) offBus = M.on(busListener);
  try { if (typeof addEventListener === 'function'){ addEventListener('error', onError); addEventListener('unhandledrejection', onReject); addEventListener('pagehide', onHide); addEventListener('visibilitychange', onVisibility); } } catch {}
}
function unlisten(){
  if (offBus) { offBus(); offBus = null; }
  try { if (typeof removeEventListener === 'function'){ removeEventListener('error', onError); removeEventListener('unhandledrejection', onReject); removeEventListener('pagehide', onHide); removeEventListener('visibilitychange', onVisibility); } } catch {}
}

// --- the tester code: typed once, kept ---------------------------------------------------------------------------
// tester() → the code, or '' (none yet, or she said she has none). asked() → whether she was asked already.
function testerState(){ let t = null; try { t = JSON.parse(get(TESTER_KEY) || 'null'); } catch {} return t && typeof t === 'object' ? t : {}; }
function tester(){ return word(String(testerState().code || '').toUpperCase(), TESTER, 8); }
function asked(){ return testerState().asked === true; }
// setTester(code) → the code as kept, or null when it is not a code (a nickname, a QQ number, a handle never goes in).
// setTester('') records that she has none, so she is not asked again.
function setTester(code){
  const c = String(code == null ? '' : code).trim().toUpperCase();
  if (c && !TESTER.test(c)) return null;
  put(TESTER_KEY, JSON.stringify({ code: c, asked: true }));
  return c;
}

// --- what the self-check page found (app/check.html writes it, only when she asks it to) ---------------------------
// { v: 2, at, ok, warn, no, sections: [{ id, no, warn, e: [error names], files: [the site's own files that failed] }] }:
// counts per section, by the section's id from a fixed list. No row's label or value comes over: a label can carry what
// a row printed (a name), and a value is what the browser said. Read back through these rules; anything else is dropped.
const SECTIONS = ['conclusion', 'browser', 'which-browser', 'storage-state', 'modu-data', 'save-tests', 'save-like-modu', 'height',
  'syntax', 'apis', 'css', 'files', 'card', 'sw', 'boot', 'clean', 'own-errors', 'end', 'other'];
const section_ = oneOf(SECTIONS);
const CHECK_FILES = ['index.html', 'safe.js', 'layout.css', 'splash.css', 'skins/rouguang.css', 'vendor/fonts/fonts.css', 'core.js', 'drafts.js',
  'lock.js', 'apps/registry.js', 'backup.js', 'look.js', 'kaomoji.js', 'voice.js', 'life.js', 'scheduler.js', 'screens.js', 'apps/index.json',
  'words.txt', 'kaomoji.txt', 'app.webmanifest', 'sw.js', 'brand/modu-mark.svg', '../samples/char_zh.png'];
const checkFile = v => typeof v === 'string' && (CHECK_FILES.includes(v) || /^apps\/[a-z][a-z0-9-]{0,23}\/app\.js$/.test(v)) ? v : '';
function checkFound(){
  let c = null; try { c = JSON.parse(get(CHECK_KEY) || 'null'); } catch {}
  if (!c || typeof c !== 'object' || c.v !== 2) return null;
  const n = v => { const x = Number(v); return Number.isInteger(x) && x >= 0 && x < 10000 ? x : 0; };
  const list = (a, f, max) => (Array.isArray(a) ? a : []).map(f).filter(Boolean).filter((x, i, all) => all.indexOf(x) === i).slice(0, max);
  const sections = (Array.isArray(c.sections) ? c.sections : []).slice(0, 30).map(s => s && typeof s === 'object' && section_(s.id)
    ? { id: s.id, no: n(s.no), warn: n(s.warn), e: list(s.e, errorName, 3), files: list(s.files, checkFile, 10) } : null).filter(s => s && (s.no || s.warn));
  return { at: word(c.at, AT, 16), ok: n(c.ok), warn: n(c.warn), no: n(c.no), partial: c.partial === true, sections };
}

// --- this browser, in named fields -------------------------------------------------------------------------------
const nav = () => { try { return typeof navigator !== 'undefined' && navigator ? navigator : null; } catch { return null; } };
function browser(){
  const N = nav(), ua = String((N && N.userAgent) || '');
  const names = ua.match(/(?:EdgA?|HuaweiBrowser|HONORBrowser|HBPC|Quark|UCBrowser|MiuiBrowser|VivoBrowser|HeyTapBrowser|SamsungBrowser|MQQBrowser|QQBrowser|MicroMessenger|Firefox|CriOS|FxiOS|Chrome|Version)\/[\d.]+/g) || [];
  const pick = names.find(x => !/^(Chrome|Version)\//.test(x)) || names.find(x => /^Chrome\//.test(x)) || names[0] || '';
  const [name, ver] = pick ? pick.split('/') : ['', ''];
  const engine = /ArkWeb\//.test(ua) ? 'ArkWeb' : /Gecko\/\d/.test(ua) && /Firefox\//.test(ua) ? 'Gecko' : /Chrome\/|Chromium\//.test(ua) ? 'Blink' : /AppleWebKit\//.test(ua) ? 'WebKit' : '';
  const os = (ua.match(/OpenHarmony[ \d.]*|HarmonyOS[ \d.]*|Android[ \d.]*|iPhone OS [\d_]+|CPU OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_.]+|Linux/) || [''])[0].replace(/_/g, '.').trim();
  const wv = /; wv\)/.test(ua) ? 'webview' : '';
  const clean = s => String(s).replace(/[^\x20-\x7e]/g, '').slice(0, 300);
  return { name: word(name, /^[A-Za-z]{2,20}$/, 20), version: word((ver || '').split('.').slice(0, 2).join('.'), /^\d{1,4}(\.\d{1,5})?$/, 12),
    engine, os: word(os, /^[A-Za-z][A-Za-z .\d]{0,30}$/, 32), webview: !!wv, ua: clean(ua) };
}
function screenInfo(){
  try {
    if (typeof innerWidth !== 'number') return null;
    const sa = (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) || !!(nav() && nav().standalone === true);
    return { w: Math.round(innerWidth), h: Math.round(innerHeight), dpr: Math.round(((typeof devicePixelRatio === 'number' && devicePixelRatio) || 1) * 100) / 100, standalone: !!sa };
  } catch { return null; }
}
const within = (p, ms, dflt) => Promise.race([Promise.resolve().then(() => p).catch(() => dflt), new Promise(r => setTimeout(() => r(dflt), ms))]);
async function storageInfo(){
  const out = {};
  const checked = v => oneOf(['ok', 'no-answer'])(v) || errorName(v);
  if (typeof M.storageCheck === 'function'){
    const c = await within(M.storageCheck({ wait: 3000 }), 8000, null);
    if (c && typeof c === 'object') Object.assign(out, { ok: c.ok === true, kind: oneOf(['indexeddb', 'memory', 'host'])(c.kind), why: oneOf(['no-indexeddb', 'writes', 'big-writes'])(c.why), small: checked(c.small), big: checked(c.big) });
    else out.ok = null;
  }
  const S = nav() && nav().storage;
  if (S && typeof S.estimate === 'function'){
    const e = await within(S.estimate(), 3000, null);
    const mb = v => Number.isFinite(Number(v)) ? Math.round(Number(v) / 104857.6) / 10 : null;
    if (e) { out.usedMB = mb(e.usage); out.quotaMB = mb(e.quota); }
  }
  if (S && typeof S.persisted === 'function'){ const p = await within(S.persisted(), 3000, null); if (typeof p === 'boolean') out.persisted = p; }
  return out;
}
// the model: which known service only (deepseek, openrouter, …, 'own' for an address of her own, 'local'); never its
// address, its key or the model's name
function model(){
  try {
    const s = M.loadSettings ? M.loadSettings() : null; if (!s) return '';
    if (s.provider === 'local') return 'local';
    const id = M.serviceOf ? M.serviceOf(s.endpoint) : '';
    let known = []; try { known = (M.modelServices || []).map(x => x && x.id).filter(x => typeof x === 'string'); } catch {}
    return id === 'own' || known.includes(id) ? id : s.endpoint ? 'own' : 'none';
  } catch { return ''; }
}
function firstRun(){
  const failed = !!(M.firstRunError || M.firstRunDetail);
  if (!failed) return { failed: false };
  const o = fromLine(String(M.firstRunError || '') + ' ' + String(M.firstRunDetail || ''));
  return { failed: true, name: errorName(o.name), code: code_(o.code) };
}

// --- the report --------------------------------------------------------------------------------------------------
// The fields a report holds, and nothing else (INTERFACES, "The report"):
const ALLOWED = ['format', 'made', 'tester', 'version', 'core', 'browser', 'screen', 'language', 'storage', 'kept', 'model', 'firstRun', 'errors', 'check'];
// make({ version }) → Promise<{ data, text }>. version: the page's build version (the page knows it; the core does not).
async function make(o = {}){
  load(); keepNow();   // written now: also tells whether this browser keeps it at all
  const N = nav();
  const data = {
    format: FORMAT, made: stamp(nowDate()), tester: tester(),
    version: word(o.version, /^[0-9A-Za-z.+-]{1,24}$/, 24), core: word(M.version, /^[0-9A-Za-z.+-]{1,24}$/, 24),
    browser: browser(), screen: screenInfo(), language: word(N && N.language, /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,2}$/, 16),
    storage: await storageInfo(), kept: keptIn || (prefs() === memPrefs ? 'memory' : 'device'), model: model(), firstRun: firstRun(),
    errors: load().map(e => Object.assign({}, e)), check: checkFound(),
  };
  for (const k of Object.keys(data)) if (!ALLOWED.includes(k)) delete data[k];
  return { data, text: text(data) };
}
function text(d){
  const b = d.browser || {}, s = d.storage || {}, sc = d.screen;
  const L = [`Modu report (${d.format})`, `made: ${d.made}`, `tester: ${d.tester || '-'}`,
    `version: ${d.version || '?'} · core ${d.core || '?'}`,
    `browser: ${[b.name && (b.name + (b.version ? ' ' + b.version : '')), b.engine, b.os, b.webview && 'webview'].filter(Boolean).join(' · ') || '?'}`,
    `ua: ${b.ua || '?'}`,
    `screen: ${sc ? `${sc.w}x${sc.h} @${sc.dpr}` + (sc.standalone ? ' · from the home screen' : '') : '?'} · language ${d.language || '?'}`,
    `storage: ${s.ok === true ? 'ok' : s.ok === false ? 'FAILS' : '?'}${s.kind ? ' · ' + s.kind : ''}${s.why ? ' · ' + s.why : ''}${s.small ? ` · small write ${s.small}` : ''}${s.big ? ` · big write ${s.big}` : ''}` +
      (s.usedMB != null ? ` · used ${s.usedMB} MB of ${s.quotaMB} MB` : '') + (s.persisted != null ? ` · persisted ${s.persisted ? 'yes' : 'no'}` : ''),
    `log kept: ${d.kept === 'memory' ? 'in memory only (this browser refused to keep it)' : 'on this device'}`,
    `model: ${d.model || '?'}`,
    `first run: ${d.firstRun && d.firstRun.failed ? ['FAILED', d.firstRun.code, d.firstRun.name].filter(Boolean).join(' · ') : 'ok'}`];
  L.push(`errors: ${d.errors.length ? d.errors.length + ', newest last' : 'none'}`);
  for (const e of d.errors) L.push('  ' + [e.at.slice(5), e.from, e.about, e.code, e.reason, e.status && 'HTTP ' + e.status, e.name, e.step && 'step ' + e.step, e.tries && e.tries + ' tries', e.where].filter(Boolean).join(' · ') + (e.n ? ` ×${e.n}` : ''));
  const c = d.check;
  if (!c) L.push('self-check: not run');
  else {
    L.push(`self-check: ${c.at || '?'} · ${c.no} failed · ${c.warn} warnings · ${c.ok} ok${c.partial ? ' · not finished' : ''}`);
    for (const s of c.sections) L.push(`  ${s.id}: ${s.no} failed, ${s.warn} warnings` + (s.e.length ? ' · ' + s.e.join(', ') : '') + (s.files.length ? ' · ' + s.files.join(', ') : ''));
  }
  return L.join('\n');
}

// --- sending: a seam that is off until an inbox is set ------------------------------------------------------------
// inbox(url): the address a report is posted to (https, or this computer); '' (the default) = no inbox, the page copies.
// setSender(fn): a sender of one's own, fn(data, text) → Promise (resolves when it went); null = the inbox's again.
let inboxUrl = '', sender = null;
const fine = u => { try { const x = new URL(u); return x.protocol === 'https:' || (x.protocol === 'http:' && /^(127\.0\.0\.1|localhost|\[::1\])$/.test(x.hostname)); } catch { return false; } };
function inbox(url){ if (url === undefined) return inboxUrl; const u = String(url || '').trim(); if (u && !fine(u)) return null; inboxUrl = u; return inboxUrl; }
function setSender(fn){ sender = typeof fn === 'function' ? fn : null; }
const canSend = () => !!(sender || inboxUrl);
// send(o) → Promise<{ sent, why?, name? }>: why 'no-inbox' (nothing is sent: copy it), or 'failed' (name: the error's)
async function send(o = {}){
  if (!canSend()) return { sent: false, why: 'no-inbox' };
  const r = o.report || await make(o);
  try {
    if (sender) await sender(r.data, r.text);
    else {
      const res = await within(globalThis.fetch(inboxUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(r.data) }), 15000, null);
      if (!res || !res.ok) throw Object.assign(new Error('inbox'), { name: res ? 'HttpError' : 'TimeoutError' });
    }
    return { sent: true };
  } catch(e){ return { sent: false, why: 'failed', name: errorName(e && e.name) || 'Error' }; }
}

// keep(false): no more notes, the kept log taken away; keep(true): listening again
function keep(v){
  on = v !== false;
  if (on) listen(); else { unlisten(); clearTimeout(keepTimer); keepTimer = null; log = []; try { prefs().removeItem(LOG_KEY); } catch {} mem.delete(LOG_KEY); }
  return on;
}
function clear(){ clearTimeout(keepTimer); keepTimer = null; log = []; try { prefs().removeItem(LOG_KEY); } catch {} mem.delete(LOG_KEY); }

listen();
M.report = Object.freeze({
  format: FORMAT, fields: Object.freeze(ALLOWED.slice()),
  note, entries: () => load().map(e => Object.assign({}, e)), clear, keep,
  tester, asked, setTester, checkFound, make, text,
  inbox, setSender, canSend, send,
  usePrefs: p => { hostPrefs = p && typeof p.getItem === 'function' && typeof p.setItem === 'function' ? p : null; log = null; },
  keys: Object.freeze({ log: LOG_KEY, tester: TESTER_KEY, check: CHECK_KEY }),
});
})(globalThis.ModuCore);
// app/core/honor.js: her titles (称号): the catalog, a code taken in, a picture read, her records, a badge drawn.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). It comes after api.js and is built on ModuCore's public face only (myRecords, now);
// it adds the one member ModuCore.honors, and only when there is none (a core of one's own may bring its own, or none).
// The seam is INTERFACES §40.
//
// A title is hers, never a companion's: a record of type `honor` in her store (modu-her/honor/<file id>.json), which his
// prompt never reads and her backup's my-phone/ folder carries. Each record carries its own look (`show`); one of Modu's own
// titles is drawn only from this build's catalog and only with its code, a self-builder's own x.* title from `show`. A look comes from a file she took in, so it is data: the words go in
// as text, the colours only as #rrggbb, the icon only as the `d` of one <path> and only when it holds nothing but path
// letters and numbers. Nothing from a title is ever put into the page as HTML or CSS text. Nothing is sent anywhere.
(function(M){
'use strict';
if (!M || M.honors) return;

const FORMAT = 'modu-honor/0.1', CATALOG_FORMAT = 'modu-honors/0.1', TYPE = 'honor', WRITER = 'honor';
const ID = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*){1,5}$/;
const COLOUR = /^#[0-9a-fA-F]{6}$/;
const PATH_D = /^[MmLlHhVvCcSsQqTtAaZz0-9 ,.\-]+$/;
const SHAPES = ['block'];   // a later shape this build does not know draws as `block`
const GOT = ['picture', 'typed', 'restore', 'grant'];

// The catalog: Modu's own titles, their words and their look, and each title's one shared
// code as a fingerprint. Only grows: a title, once released, never leaves it or changes its meaning.
// Kept here, in the core's own file, so a core read as one file (a worker, a Node host) has it without a fetch.
const CATALOG = {
  format: CATALOG_FORMAT,
  prefixes: { 'modu.beta': 'Modu, one per beta wave', 'modu.gh': 'Modu, GitHub (modu.gh.star: a star on OpenBodies/modu)', 'modu.event': 'reserved', 'modu.season': 'reserved',
    'modu.staff': 'reserved', 'x': 'self-builders and forks, never Modu', 'card': 'reserved, never used' },
  catalog: [
    { honor: 'modu.beta.1', since: '0.5', series: { id: 'modu.beta', n: 1 },
      show: { zh: '头号玩家', en: 'Player One', short: 'β1', shape: 'block', fg: '#4a4b4f', bg: '#f3ebe1', edge: '#b7a08a',
        icon: { view: 24, d: 'M4 8l8-4 8 4-8 4z M4 8v8l8 4V12z M20 8v8l-8 4V12z' },
        night: { fg: '#f3ebe1', bg: '#3a332c', edge: '#b7a08a' } } },
    { honor: 'modu.gh.star', since: '0.5',
      show: { zh: '零日收藏家', en: 'Day-Zero Collector', short: '★', shape: 'block', fg: '#f9f8f6', bg: '#4a4b4f', edge: '#b7a08a',
        icon: { view: 24, d: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6l-5.4 2.9 1.2-6-4.5-4.2 6.1-.7z' },
        night: { fg: '#262628', bg: '#ecebe7', edge: '#b7a08a' } } },
  ],
  grants: [
    { honor: 'modu.beta.1', fp: '2f319633572a6e5bec7511eb0a081b869eb92c2e651f23d6db027442e05d61ef' },
    { honor: 'modu.gh.star', fp: 'a7075c0bcd3795d0c586f104aa93c8b5867512b6dd64466d23d395b130825f52' },
  ],
};
const deep = o => JSON.parse(JSON.stringify(o));
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
freeze(CATALOG);
const known = id => CATALOG.catalog.find(c => c.honor === id) || null;

// --- ids --------------------------------------------------------------------------------------------------
const validId = id => typeof id === 'string' && id.length <= 48 && ID.test(id);
// whose a title is by its prefix: 'modu', 'x' (a self-builder's own), 'card' (reserved: a card can never give
// her one), or '' (anything else). Only 'modu' and 'x' are drawn; any other is kept and not drawn.
function whose(id){
  if (!validId(id)) return '';
  const head = id.split('.')[0];
  return head === 'modu' ? 'modu' : head === 'x' ? 'x' : head === 'card' ? 'card' : '';
}
// the record's file id: the title id with each `.` written as `_` (record ids allow no `.`)
const fileId = id => String(id).replace(/\./g, '_');

// --- the code: tidied, then its fingerprint --------------------------------------------------------------
// upper case; spaces, dashes and the MODU prefix taken off; O read as 0, I and L as 1 (the spec's card maker does the same)
function tidy(code){
  let c = String(code == null ? '' : code).toUpperCase().replace(/[\s\u3000]+/g, '').replace(/[-\u2010-\u2015\uff0d]/g, '');
  if (c.startsWith('MODU')) c = c.slice(4);
  return c.replace(/O/g, '0').replace(/[IL]/g, '1');
}
// SHA-256 of a text as hex: crypto.subtle where the page has it, else this file's own (a page on a plain http address has none)
function sha256Own(text){
  const b = new TextEncoder().encode(text), K = [], H = [1779033703, -1150833019, 1013904242, -1521486534, 1359893119, -1694144372, 528734635, 1541459225];
  const primes = []; for (let n = 2; primes.length < 64; n++) if (primes.every(p => n % p)) primes.push(n);
  for (const p of primes) K.push((Math.cbrt(p) % 1) * 4294967296 | 0);
  const len = b.length, padded = new Uint8Array(((len + 9 + 63) >> 6) << 6); padded.set(b); padded[len] = 0x80;
  const dv = new DataView(padded.buffer); dv.setUint32(padded.length - 4, len * 8 >>> 0); dv.setUint32(padded.length - 8, Math.floor(len / 536870912));
  const w = new Int32Array(64), r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < padded.length; o += 64){
    for (let i = 0; i < 16; i++) w[i] = dv.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++){ const a = w[i - 15], c = w[i - 2]; w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10))) | 0; }
    let [A, B, C, D, E, F, G, Hh] = H;
    for (let i = 0; i < 64; i++){
      const t1 = (Hh + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0;
      const t2 = ((r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0;
      Hh = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0;
    }
    H[0] = (H[0] + A) | 0; H[1] = (H[1] + B) | 0; H[2] = (H[2] + C) | 0; H[3] = (H[3] + D) | 0;
    H[4] = (H[4] + E) | 0; H[5] = (H[5] + F) | 0; H[6] = (H[6] + G) | 0; H[7] = (H[7] + Hh) | 0;
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
async function sha256(text, own){
  const s = !own && globalThis.crypto && globalThis.crypto.subtle;
  if (s) { try { return [...new Uint8Array(await s.digest('SHA-256', new TextEncoder().encode(text)))].map(x => x.toString(16).padStart(2, '0')).join(''); } catch {} }
  return sha256Own(text);
}
const fingerprint = (code, opts = {}) => sha256(FORMAT + '|' + tidy(code), opts.own);

// --- a title's look: what a badge is drawn from (pure, never throws) ---------------------------------------
const str = v => (typeof v === 'string' ? v : '');
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
// cut to n characters as she sees them (an emoji with its joiners, a letter with its marks: one each), controls taken out
const SEG = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null;
function chars(s, n){
  const t = str(s).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, '').trim();
  if (!t) return '';
  const parts = SEG ? Array.from(SEG.segment(t.slice(0, n * 16)), x => x.segment) : Array.from(t);
  return parts.slice(0, n).join('');
}
const colour = v => (typeof v === 'string' && COLOUR.test(v) ? v.toLowerCase() : '');
function icon(i){
  i = obj(i); if (!i) return null;
  const d = str(i.d).trim();
  if (!d || d.length > 1200 || !PATH_D.test(d) || !/^[Mm]/.test(d)) return null;
  const v = num(i.view);
  return { view: v > 0 && v <= 1024 ? v : 24, d };
}
// Does a record of one of Modu's own titles carry a code whose fingerprint is that title's grant? (her own SHA-256: sync)
const proofs = new Map();
function proven(rec, id){
  const p = obj(rec.proof), g = CATALOG.grants.find(x => x.honor === id);
  if (!p || !g || p.kind !== 'code' || typeof p.code !== 'string' || p.code.length > 64) return false;
  const c = tidy(p.code);
  if (!proofs.has(c)){ if (proofs.size > 200) proofs.clear(); proofs.set(c, sha256Own(FORMAT + '|' + c)); }
  return proofs.get(c) === g.fp;
}
const BLANK = { honor: '', known: false, drawn: false, own: false, held: 'record', zh: '', en: '', short: '', shape: 'block',
  day: { fg: '', bg: '', edge: '' }, night: { fg: '', bg: '', edge: '' }, icon: null };
// → { honor, known, drawn, own, held, zh, en, short, shape, day: { fg, bg, edge }, night: { fg, bg, edge }, icon: { view, d } | null }.
// Who is drawn: one of Modu's own titles in this build's catalog whose record carries its code (`proof`), drawn from the
// catalog, never from the record; and a self-builder's own `x.*` title, drawn from its `show` (`own: true`: not Modu's).
// Kept and not drawn, `held` saying why: 'id' (no title id), 'card' (card.* is reserved), 'prefix' (outside modu.* and x.*),
// 'unknown' (a modu.* id this build does not know: reserved, or a later build's), 'proof' (one of Modu's own ids with no code that
// matches its grant), 'record' (not a record at all). A colour that fails is '' (the skin's own), an icon that fails null.
function look(rec){
  try {
    rec = obj(rec); if (!rec) return deep(BLANK);
    const id = validId(rec.honor) ? rec.honor : '', who = whose(id);
    const cat = who === 'modu' ? known(id) : null;
    const held = !id ? 'id' : who === 'card' ? 'card' : !who ? 'prefix' : who === 'modu' && !cat ? 'unknown' : cat && !proven(rec, id) ? 'proof' : '';
    const show = (cat && cat.show) || obj(rec.show) || {};
    const night = obj(show.night) || {};
    const day = { fg: colour(show.fg), bg: colour(show.bg), edge: colour(show.edge) };
    return {
      honor: id, known: !!cat, drawn: !held, own: who === 'x', held,
      zh: chars(show.zh, 8), en: chars(show.en, 24), short: chars(show.short, 3),
      shape: SHAPES.includes(show.shape) ? show.shape : 'block',
      day, night: { fg: colour(night.fg) || day.fg, bg: colour(night.bg) || day.bg, edge: colour(night.edge) || day.edge },
      icon: icon(show.icon),
    };
  } catch { return deep(BLANK); }
}
// A badge as a DOM element (never HTML text): <span class="honor" data-shape="block"> with the icon as one <path d> and the
// words as text. The colours go on as CSS custom properties, set one by one through the style object after the #rrggbb
// check (--honor-fg, --honor-bg, --honor-edge and their -night twins); layout.css draws the rest. A self-builder's own
// title carries data-from="x". opts: { doc (default the page's document), size: 'md' | 'sm' | 'xs' (xs: the short words),
// blank (the words when a title has none) }. → the element, or null with no document or for a title that is not drawn.
function draw(rec, opts = {}){
  try {
    const doc = (opts && opts.doc) || globalThis.document, L = look(rec);
    if (!doc || !doc.createElement || !L.drawn) return null;
    const el = doc.createElement('span'), size = ['md', 'sm', 'xs'].includes(opts && opts.size) ? opts.size : 'md';
    el.className = 'honor'; el.dataset.shape = L.shape; el.dataset.size = size; if (L.honor) el.dataset.honor = L.honor;
    if (L.own) el.dataset.from = 'x';
    for (const [k, v] of [['fg', L.day.fg], ['bg', L.day.bg], ['edge', L.day.edge], ['fg-night', L.night.fg], ['bg-night', L.night.bg], ['edge-night', L.night.edge]])
      if (COLOUR.test(v)) el.style.setProperty('--honor-' + k, v);
    if (L.icon){
      const NS = 'http://www.w3.org/2000/svg', svg = doc.createElementNS(NS, 'svg'), p = doc.createElementNS(NS, 'path');
      svg.setAttribute('viewBox', `0 0 ${L.icon.view} ${L.icon.view}`); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'honor-ic');
      p.setAttribute('d', L.icon.d); svg.appendChild(p); el.appendChild(svg);
    }
    const words = (size === 'xs' && L.short) || L.zh || L.short || chars(opts && opts.blank, 8) || '称号';
    const t = doc.createElement('span'); t.className = 'honor-t'; t.textContent = words; el.appendChild(t);
    el.setAttribute('title', L.en ? `${words} · ${L.en}` : words);
    return el;
  } catch { return null; }
}

// --- her records ------------------------------------------------------------------------------------------
const my = () => M.myRecords;
const listeners = new Set();
const say = (ev, d) => { for (const f of listeners) { try { f(ev, d); } catch (e) { console.error(e); } } };
// → her titles, every record of type `honor` that names a title id in its own file (file id = the id with `.` as `_`; a
// record whose file and id disagree is left out, so no title shows twice), ordered: Modu's own series first (by series, then
// n), then by when she got each. Each comes as stored (fields this build does not know are kept); look(r) draws it.
async function list(){
  if (!my()) return [];
  let all = []; try { all = await my().list(TYPE); } catch { return []; }
  const recs = all.filter(r => obj(r) && validId(r.honor) && r.id === fileId(r.honor));
  const key = r => { const s = obj(r.series); return s && typeof s.id === 'string' ? [0, s.id, num(s.n)] : [1, '', 0]; };
  return recs.sort((a, b) => { const x = key(a), y = key(b); return x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0) || x[2] - y[2] || num(a.at) - num(b.at); });
}
async function get(id){ if (!validId(id) || !my()) return null; try { return await my().get(TYPE, fileId(id)); } catch { return null; } }
// Take a title in: a new record when she has none for it; one she already has is never rewritten (unless it was one
// this build does not draw for want of a code: then the code she brings now is written in, as the next revision).
async function take(id, got, proof){
  const have = await get(id);
  if (have && look(have).drawn) return { ok: true, fresh: false, record: have, honor: id };
  const cat = known(id), t = M.now ? M.now() : new Date();
  const rec = { id: fileId(id), at: t.getTime(), format: FORMAT, honor: id };
  if (cat && cat.series) rec.series = deep(cat.series);
  rec.show = deep(cat.show); rec.proof = proof; rec.got = got;
  let out = null;
  try { out = await my().commit(TYPE, rec, { writer: WRITER, app: TYPE }); } catch (e) { return { ok: false, why: 'store', error: e }; }
  if (!out || !out.ok) return { ok: true, fresh: false, record: out && out.record, honor: id };
  say('honor', { honor: id, got, fresh: true });
  return { ok: true, fresh: true, record: out.record, honor: id };
}
// A code she typed or a picture held → { ok: true, fresh, record, honor } or { ok: false, why }: `empty` (nothing typed),
// `unknown` (no title has this code), `store` (her store could not keep it). opts.got: 'typed' (default) or 'picture'.
async function redeem(code, opts = {}){
  if (typeof code !== 'string') return { ok: false, why: 'empty' };
  const c = tidy(code);
  if (!c) return { ok: false, why: 'empty' };
  if (c.length > 64) return { ok: false, why: 'unknown' };
  const fp = await fingerprint(c);
  const g = CATALOG.grants.find(x => x.fp === fp);
  if (!g || !known(g.honor)) return { ok: false, why: 'unknown' };
  if (!my()) return { ok: false, why: 'store' };
  const pretty = code.trim().toUpperCase().replace(/\s+/g, '').slice(0, 64);
  return take(g.honor, opts.got === 'picture' ? 'picture' : 'typed', { kind: 'code', code: pretty });
}

// --- a picture: the QR code read from the saved 称号卡, offline ------------------------------------------------
// The browser's own BarcodeDetector first, where it has one; when what it finds is no title's code (another QR code in the
// picture), the reader the page gives too (useReader: app/honor.js, Modu's own QR reader). Neither sends anything anywhere.
// A picture over MAX_PIXELS (by its own header: PNG, JPEG, GIF, WebP, BMP) is refused before it is decoded; one whose size
// cannot be read from its header is decoded only when it is at most MAX_UNKNOWN_BYTES.
const MAX_PIXELS = 40e6, MAX_UNKNOWN_BYTES = 8e6, MAX_SIDE = 1600;
let reader = null;
function useReader(fn){ reader = typeof fn === 'function' ? fn : null; }
// → { w, h } from a picture's first bytes, or null when the header is not one of the five
async function dims(file){
  let b;
  try { b = new Uint8Array(await file.slice(0, 262144).arrayBuffer()); } catch { return null; }
  const dv = new DataView(b.buffer), be = (o, n) => (n === 2 ? dv.getUint16(o) : dv.getUint32(o)), le = (o, n) => (n === 2 ? dv.getUint16(o, true) : dv.getUint32(o, true));
  const at = (o, s) => s.split('').every((ch, i) => b[o + i] === ch.charCodeAt(0));
  try {
    if (b.length >= 24 && b[0] === 0x89 && at(1, 'PNG')) return { w: be(16, 4), h: be(20, 4) };
    if (b.length >= 10 && (at(0, 'GIF87a') || at(0, 'GIF89a'))) return { w: le(6, 2), h: le(8, 2) };
    if (b.length >= 26 && at(0, 'BM')) return { w: Math.abs(dv.getInt32(18, true)), h: Math.abs(dv.getInt32(22, true)) };
    if (b.length >= 30 && at(0, 'RIFF') && at(8, 'WEBP')){
      if (at(12, 'VP8X')) return { w: 1 + (b[24] | b[25] << 8 | b[26] << 16), h: 1 + (b[27] | b[28] << 8 | b[29] << 16) };
      if (at(12, 'VP8L')){ const x = le(21, 4); return { w: 1 + (x & 0x3fff), h: 1 + ((x >> 14) & 0x3fff) }; }
      if (at(12, 'VP8 ')) return { w: le(26, 2) & 0x3fff, h: le(28, 2) & 0x3fff };
    }
    if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8){
      for (let o = 2; o + 9 < b.length;){
        if (b[o] !== 0xff){ o++; continue; }
        const m = b[o + 1];
        if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7) || m === 0xff){ o += m === 0xff ? 1 : 2; continue; }
        const len = be(o + 2, 2);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: be(o + 7, 2), h: be(o + 5, 2) };
        o += 2 + len;
      }
    }
  } catch {}
  return null;
}
// → why a picture is refused before it is decoded ('too-big'), or ''
async function tooBig(file){
  const d = await dims(file);
  if (d) return !(d.w > 0 && d.h > 0) || d.w * d.h > MAX_PIXELS ? 'too-big' : '';
  return file.size > MAX_UNKNOWN_BYTES ? 'too-big' : '';
}
async function pixels(file, max){
  if (typeof createImageBitmap !== 'function') return null;
  const d = await dims(file);
  let bmp = null;
  if (d && Math.max(d.w, d.h) > max){   // decoded straight to the smaller size where the browser can
    const k = max / Math.max(d.w, d.h);
    try { bmp = await createImageBitmap(file, { resizeWidth: Math.max(1, Math.round(d.w * k)), resizeHeight: Math.max(1, Math.round(d.h * k)), resizeQuality: 'medium' }); } catch { bmp = null; }
  }
  if (!bmp) bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(globalThis.document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0, w, h); if (bmp.close) bmp.close();
  return g.getImageData(0, 0, w, h);
}
async function detected(file){
  const out = [];
  if (typeof globalThis.BarcodeDetector !== 'function') return out;
  try {
    const fm = await globalThis.BarcodeDetector.getSupportedFormats();
    if (fm.includes('qr_code')) for (const b of await new globalThis.BarcodeDetector({ formats: ['qr_code'] }).detect(file)) if (b && typeof b.rawValue === 'string' && b.rawValue) out.push(b.rawValue);
  } catch {}
  return out;
}
async function ownRead(file){
  const out = [];
  if (!reader) return out;
  const img = await pixels(file, MAX_SIDE);   // a file the browser cannot open as a picture throws here: fromPicture says `picture`
  if (!img) return out;
  let t = null; try { t = await reader(img); } catch { t = null; }
  for (const x of Array.isArray(t) ? t : [t]) if (typeof x === 'string' && x && !out.includes(x)) out.push(x);
  return out;
}
// → the texts the picture's QR codes hold ([] when none was found): the browser's detector's and Modu's reader's.
// opts.own: Modu's reader only. Throws { why: 'too-big' } for a picture over the limit.
async function readPicture(file, opts = {}){
  const big = await tooBig(file);
  if (big) throw Object.assign(new Error(big), { why: big });
  const found = opts.own ? [] : await detected(file);
  for (const t of await ownRead(file)) if (!found.includes(t)) found.push(t);
  return found;
}
// A picture she picked → as redeem, plus why `picture` (not a picture this browser can open), `too-big` (over the limit),
// `no-code` (no QR code in it), `no-reader` (this build has no way to read one: she can type the code).
async function fromPicture(file, opts = {}){
  if (!file || typeof file !== 'object' || typeof file.slice !== 'function') return { ok: false, why: 'picture' };
  if (!reader && typeof globalThis.BarcodeDetector !== 'function') return { ok: false, why: 'no-reader' };
  let big = ''; try { big = await tooBig(file); } catch { return { ok: false, why: 'picture' }; }
  if (big) return { ok: false, why: big };
  let last = null;
  const tryAll = async texts => { for (const t of texts.slice(0, 6)){ const r = await redeem(t, { got: 'picture' }); if (r.ok) return r; last = r; } return null; };
  if (!opts.own){ const r = await tryAll(await detected(file)); if (r) return r; }
  let mine = [];
  try { mine = await ownRead(file); } catch { return last || { ok: false, why: 'picture' }; }
  const r = await tryAll(mine); if (r) return r;
  return last || { ok: false, why: 'no-code' };
}

// --- the one beside her name ------------------------------------------------------------------------------
// Which of her titles sits beside her name: one record in her store, honor-shown/me { honor }, which she picks in 我的称号
// . With none picked, or the one picked gone, it is the first she has in list() order. '' hides it.
const SHOWN = ['honor-shown', 'me'];
async function shown(){
  let all = []; try { all = (await list()).filter(r => look(r).drawn); } catch { all = []; }
  let pick = null; try { pick = my() ? await my().get(...SHOWN) : null; } catch {}
  const want = pick && typeof pick.honor === 'string' ? pick.honor : null;
  if (want === '') return null;
  return (want && all.find(r => r.honor === want)) || all[0] || null;
}
async function show(id){
  const v = id === '' || id == null ? '' : validId(id) ? id : null;
  if (v === null || !my()) return false;
  try { await my().put(SHOWN[0], { id: SHOWN[1], honor: v }, { app: TYPE }); } catch { return false; }
  say('honor', { shown: v }); return true;
}

M.honors = Object.freeze({
  version: '0.2', FORMAT, CATALOG_FORMAT, TYPE, MAX_PIXELS, MAX_SIDE,
  catalog: () => deep(CATALOG),
  validId, whose, fileId, tidy, fingerprint, sha256,
  look, draw,
  list, get, redeem, fromPicture, readPicture, useReader, get canRead(){ return !!reader || typeof globalThis.BarcodeDetector === 'function'; },
  shown, show,
  // her titles changed: f('honor', { honor, got, fresh }) after a title is taken in, f('honor', { shown }) after a pick
  on(f){ listeners.add(f); return () => listeners.delete(f); },
});
})(globalThis.ModuCore);
// app/core/scene.js: 线下, the switch in the chat: while it is on, her turns with him are a scene in person (where: 'scene').
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). It comes after api.js and is built on ModuCore's public face only (store, on, currentId,
// records, logs, now, chatCardKind, chatOf, door, send); it adds the one member `scene` to the public face, and only when there is none (a
// core of one's own may bring its own, or none). The core itself never reads it: send() takes where and again as options.
//
// The switch in the chat ships first. Same log, two views: a 线下
// turn lives in the same thread as texting, marked `scene` (extra.modu_where, logs.js). While the switch is on, scene.send()
// (the chat's send) marks her message and his answer `scene`, his prompt takes the preset's scene part (context.js), and the screen draws his
// turn as prose. Leaving it owes him one hidden "you are texting again" line, spent in his next chat prompt, once.
//
// The switch's state is his: one record in his folder, scene/state.json = { on, owed } (header §25, writer 'her'), so
// turning it on for one companion never turns it on for another (no write may land in
// whoever is open). Every write is made through records bound to the companion it is for, taken when the call is made.
(function(M){
'use strict';
if (!M || M.scene) return;
const listeners = new Set(), emit = (ev, d) => { for (const f of listeners) { try { f(ev, d); } catch(e){ console.error(e); } } };

const TYPE = 'scene', ID = 'state', WHERE = 'scene';
const known = new Map();   // contact id → { on, owed }: what his record says (read when he is opened, kept on every write)
const ver = new Map();     // contact id → writes made since the read began (a read that lands after a write never undoes it)
let reading = Promise.resolve();
const idOf = c => String(c && c.id != null ? c.id : (M.currentId || ''));
const state = id => known.get(id) || { on: false, owed: false };

async function readFor(id, R){
  const v0 = ver.get(id) || 0;
  let r = null; try { r = await R.get(TYPE, ID); } catch { r = null; }
  if ((ver.get(id) || 0) !== v0) return;   // she flipped it while the read was on its way: her flip stands
  known.set(id, { on: !!(r && r.on), owed: !!(r && r.owed) });
}
M.on(ev => { if (ev === 'loaded'){ const id = M.currentId || '', R = bound(); reading = readFor(id, R).catch(() => {}); } });

// a core that has no logs or no records.bound (a remote core's adapter, ADOPTION case 2): the mark read as stored, and the
// records as they are (the remote core owns his folder there)
// a member a core may not have is looked for with `in`, never read (a remote adapter counts a read of one it lacks)
const has = k => { try { return k in M; } catch { return false; } };
const isScene = m => has('logs') && M.logs ? M.logs.where(m) === WHERE : !!(m && m.extra && m.extra.modu_where === WHERE);
const bound = () => typeof M.records.bound === 'function' ? M.records.bound() : M.records;
const stamp = () => (has('now') && typeof M.now === 'function' ? M.now() : new Date()).getTime();
// the last message of his chat (chat cards left out) is a scene message: leaving 线下 then owes him the line
function lastIsScene(msgs){
  for (let i = (msgs || []).length - 1; i >= 0; i--){
    const m = msgs[i]; if (!m || m.is_system || (has('chatCardKind') && M.chatCardKind && M.chatCardKind(m))) continue;
    return isScene(m);
  }
  return false;
}
// one write of his record, in his own folder (R: records bound when the call was made)
async function write(id, R, s){
  ver.set(id, (ver.get(id) || 0) + 1);
  await R.commit(TYPE, { id: ID, v: 1, on: !!s.on, owed: !!s.owed, at: stamp() }, { writer: 'her', app: 'scene' });
}

// the line went into a prompt of his that was answered: spent, in his folder (his bound records), whoever is open now
async function spend(chat, id){
  const s = state(id); if (!s.owed) return false;
  const R = chat && chat.records ? chat.records : bound(), now = { on: s.on, owed: false };
  known.set(id, now);
  try { await write(id, R, now); } catch(e){ if (!(e && e.code === 'moved')) known.set(id, s); throw e; }
  return true;
}

// one send, called in the same tick as his context was bound (send binds it on its first line)
const carrying = new Set();   // ids whose owed line is on its way in a send now
function sendNow(chat, id, text, settings, opts){
  const s = state(id), named = opts.where !== undefined || !!opts.call;
  const where = named ? opts.where : s.on ? WHERE : undefined;
  const take = !named && where !== WHERE && !opts.later && s.owed && !carrying.has(id);
  let carried = false;
  if (take) carrying.add(id);
  const o = Object.assign({}, opts, where !== undefined ? { where } : {}, take ? { again: () => { carried = true; } } : {});
  return M.send(text, settings, o).then(async his => {
    if (carried) await spend(chat, id).catch(e => console.error(e));
    return his;
  }).finally(() => { if (take) carrying.delete(id); });
}

const scene = {
  WHERE,
  // the switch for a companion (default: the one open now), as his record says → boolean, at once
  is(id){ return state(id == null ? (M.currentId || '') : String(id)).on; },
  // he is owed the "you are texting again" line (the switch was turned off after a scene turn, and no chat prompt has carried it yet)
  owed(id){ return state(id == null ? (M.currentId || '') : String(id)).owed; },
  // his record has been read since he was opened (or written since)
  known(id){ return known.has(id == null ? (M.currentId || '') : String(id)); },
  // settles when the open companion's record has been read
  ready(){ return reading; },
  // set(on) for the companion open now → Promise<{ on, owed }>. On: owed is cleared (back in a scene). Off, from on, with his
  // chat's last message a scene one: he is owed the line. Kept at once (a message sent the next moment is marked by it) and
  // written into his folder; a write that fails puts it back and throws (code 'moved': he is no longer in her contacts).
  async set(on){
    const id = M.currentId || '', R = bound(), was = state(id), want = !!on;
    if (!id && !M.store.name) throw new Error('scene: nobody is open');
    if (was.on === want) return Object.assign({}, was);
    const now = { on: want, owed: want ? false : (was.owed || lastIsScene(M.store.msgs)) };
    known.set(id, now);
    try { await write(id, R, now); }
    catch(e){ known.set(id, was); throw e; }
    emit('scene', { id, on: now.on, owed: now.owed });   // scene.on(f): the switch changed
    return Object.assign({}, now);
  },
  // her chat turn through the switch: the core's send, with his switch read for HIM. → his message, as send gives it (throws as
  // send throws). His bound context (chatOf) is taken first, before anything is awaited. When his record is read already (the
  // usual case), send is called in that same tick, so send binds the same companion. When it is not (the first send right
  // after an open), his own record is read through his bound records first; if she has opened someone else meanwhile, nothing
  // is sent and it throws code 'moved' (her words stay with the screen), never into whoever is open.
  //   switch on, no where named, not a call: where 'scene' (her message and his answer marked, the preset's scene part)
  //   switch off and the line owed, no where named, not a call, he is awake: again, one hidden line in his prompt. send calls
  //   back only when a prompt built for him carried it and he answered; then it is spent in his folder, whoever is open by then.
  //   One send at a time carries it: a second one while the first is on its way does not (a failed one leaves it owed)
  // A where she names (a game, a call) always wins, and such a turn neither takes nor spends the line.
  send(text, settings, opts = {}){
    const chat = has('chatOf') && M.chatOf ? M.chatOf() : null, id = idOf(chat);
    if (known.has(id)) return sendNow(chat, id, text, settings, opts);
    const R = chat && chat.records ? chat.records : bound();
    return readFor(id, R).catch(() => {}).then(() => {
      if (chat && typeof chat.live === 'function' && !chat.live()){ const e = new Error('scene: she opened someone else before this was sent'); e.code = 'moved'; throw e; }
      return sendNow(chat, id, text, settings, opts);
    });
  },
  // a message of 线下 (where: 'scene')
  isScene,
  // his scene turn as the screen draws it: paragraphs, one per line of prose he wrote (no bubble splitting; his *actions*
  // stay inside the paragraph they are in)
  paragraphs(text){ return String(text == null ? '' : text).split(/\r?\n/).map(l => l.trim()).filter(Boolean); },
  // f('scene', { id, on, owed }) after the switch changed → off()
  on(f){ listeners.add(f); return () => listeners.delete(f); },
};

M.scene = Object.freeze(scene);
})(globalThis.ModuCore);
