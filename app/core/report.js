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
