














(function(){
'use strict';
const S = window.ModuShell, M = window.ModuCore;
if (!S || typeof S !== 'object' || typeof S.has !== 'function' || !M || typeof M.on !== 'function') return;
const has = name => { try { return S.has(name) === true; } catch { return false; } };
const fn = (o, k) => !!o && typeof o[k] === 'function';
const wired = [];
const oops = (what, e) => console.error('shell: ' + what, e);
const pageFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;


let words = null;
function W(){
  if (!words) words = (async () => {
    const out = {};
    try {
      const r = await pageFetch('words.txt', { cache: 'no-cache' });
      if (r && r.ok) for (const line of (await r.text()).split(/\r?\n/)){
        const i = line.indexOf('='); if (i < 0 || line.trim().startsWith('#')) continue;
        const k = line.slice(0, i).trim(); if (k === 'ok' || k.startsWith('shell.')) out[k] = line.slice(i + 1).trim();
      }
    } catch {}
    return out;
  })();
  return words;
}
const fill = (s, vars) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => k in vars ? vars[k] : m);


function plainHeaders(h){
  const o = {};
  if (!h) return o;
  if (Array.isArray(h)) for (const [k, v] of h) o[k] = String(v);
  else if (typeof h.forEach === 'function') h.forEach((v, k) => { o[k] = String(v); });
  else for (const k of Object.keys(h)) o[k] = String(h[k]);
  return o;
}
const failed = why => new TypeError('Failed to fetch' + (why ? ' (' + why + ')' : ''));
const aborted = () => { try { return new DOMException('The operation was aborted.', 'AbortError'); } catch { return Object.assign(new Error('aborted'), { name: 'AbortError' }); } };

function asResponse(r, text){
  const status = Number(r && r.status) || 0;
  if (status < 200 || status > 599) throw failed('status ' + status);
  const headers = new Headers(), h = r.headers;
  try {
    if (h && typeof h.forEach === 'function') h.forEach((v, k) => headers.append(k, v));
    else if (h && typeof h.get === 'function') for (const k of ['content-type', 'retry-after', 'x-ratelimit-reset', 'x-request-id']){ const v = h.get(k); if (v != null) headers.set(k, v); }
    else if (h && typeof h === 'object') for (const k of Object.keys(h)) headers.set(k, String(h[k]));
  } catch {}
  return new Response([204, 205, 304].includes(status) ? null : text, { status, headers });
}
function viaShell(url, o){
  if (o.signal && o.signal.aborted) return Promise.reject(aborted());
  const ask = { method: String(o.method || 'GET').toUpperCase(), headers: plainHeaders(o.headers) };
  if (o.body != null) ask.body = o.body;
  if (o.redirect) ask.redirect = String(o.redirect);
  return new Promise((resolve, reject) => {
    const stop = () => reject(aborted());
    if (o.signal) o.signal.addEventListener('abort', stop, { once: true });
    Promise.resolve().then(() => S.fetch(url, ask))
      .then(async r => { if (!r || typeof r.text !== 'function') throw failed('no answer'); return asResponse(r, await r.text()); })
      .then(resolve, e => reject(e && (e.name === 'AbortError' || e instanceof TypeError) ? e : failed(e && e.message)))
      .finally(() => { if (o.signal) o.signal.removeEventListener('abort', stop); });
  });
}
function shellFetch(input, opts){
  const o = opts || {};
  let u = null;
  try { u = typeof input === 'string' || input instanceof URL ? new URL(String(input), location.href) : null; } catch { u = null; }
  
  const own = !u || u.origin === location.origin || !/^https?:$/.test(u.protocol) || (o.body != null && typeof o.body !== 'string');
  if (own){ if (!pageFetch) return Promise.reject(failed('no fetch')); return pageFetch(input, opts); }
  return viaShell(u.href, o);
}
if (has('fetch') && fn(S, 'fetch') && fn(M, 'setEnv')){
  try { M.setEnv({ fetch: shellFetch }); wired.push('fetch'); } catch(e){ oops('fetch', e); }
}







const thenable = v => !!v && (typeof v === 'object' || typeof v === 'function') && typeof v.then === 'function';
const PROBE = 'modu-shell-probe';
function syncPrefs(p){
  if (!p || !['getItem', 'setItem', 'removeItem'].every(k => fn(p, k))) return false;
  try {
    const v = p.getItem(PROBE);
    if (thenable(v)){ console.error('shell: prefs.getItem answers with a promise; the core reads prefs synchronously, so prefs are not wired'); return false; }
    if (!(v === null || v === undefined || typeof v === 'string')) return false;
    const mark = String(Date.now());
    if (thenable(p.setItem(PROBE, mark)) || p.getItem(PROBE) !== mark){ console.error('shell: prefs.setItem does not read back; prefs are not wired'); return false; }
    if (thenable(p.removeItem(PROBE)) || p.getItem(PROBE) != null){ console.error('shell: prefs.removeItem does not read back; prefs are not wired'); return false; }
    return true;
  } catch(e){ oops('prefs threw; not wired', e); return false; }
}
if (has('prefs') && syncPrefs(S.prefs) && fn(M, 'setEnv')){
  try { M.setEnv({ prefs: S.prefs }); wired.push('prefs'); } catch(e){ oops('prefs', e); }
}


const N = has('notify') && S.notify ? S.notify : null;
const canNow = !!N && fn(N, 'now'), canAt = !!N && fn(N, 'at') && fn(N, 'cancel');
const hidden = () => document.visibilityState !== 'visible';
const jobTag = id => 'modu-job-' + id;
const nameNow = () => String((M.store && M.store.name) || 'Modu');
if (canNow){
  
  M.on((ev, n) => {
    if (ev !== 'bell' || !n || !hidden()) return;
    Promise.resolve().then(() => N.now({ title: String(n.title || nameNow()), line: String(n.line || ''), tag: n.job ? jobTag(n.job) : String(n.tag || '') }))
      .catch(e => oops('notify.now', e));
  });
  wired.push('bell');
}


const ALARMED = ['promise', 'reply-later'];
const reachNow = () => { try { return fn(M, 'loadReach') ? M.loadReach() : {}; } catch { return {}; } };
const pausedNow = () => { try { return fn(M, 'paused') ? !!M.paused() : false; } catch { return false; } };
const allowed = () => reachNow().notices === true && !pausedNow();
const wanted = job => !!job && job.state === 'pending' && job.owner === 'core' && ALARMED.includes(job.kind) && isFinite(Number(job.at)) && allowed();

const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
function alarmAt(job){
  const t = Number(job.at);
  let q = null; try { q = fn(M, 'param') ? M.param('initiative.quiet_hours') : null; } catch { q = null; }
  const two = Array.isArray(q) && q.length === 2, a = two ? hm(q[0]) : null, b = two ? hm(q[1]) : null;
  if (a == null || b == null || a === b || (job.kind === 'promise' && job.payload && job.payload.asked)) return t;
  const d = new Date(t), m = d.getHours() * 60 + d.getMinutes(), quiet = a < b ? m >= a && m < b : m >= a || m < b;
  if (!quiet) return t;
  d.setHours(Math.floor(b / 60), b % 60, 0, 0); let e = d.getTime(); if (e <= t) e += 864e5; return e;
}



const BOOKED = 'modu-shell-alarms';
const kept = () => wired.includes('prefs') ? S.prefs : (() => { try { return localStorage; } catch { return null; } })();
function booked(){ try { const o = JSON.parse((kept() && kept().getItem(BOOKED)) || 'null'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } }
function keep(o){ try { const s = kept(); if (!s) return; if (Object.keys(o).length) s.setItem(BOOKED, JSON.stringify(o)); else s.removeItem(BOOKED); } catch {} }
const atOf = v => v && typeof v === 'object' ? Number(v.at) : Number(v);

const whose = d => String((d && d.companion) || M.currentId || '');   
function nameOf(id){
  try { const c = (M.contacts || []).find(x => x && String(x.id) === String(id)); if (c && c.name) return String(c.name); } catch {}
  return nameNow();
}
async function book(job, d){
  const tag = jobTag(job.id), at = alarmAt(job), b = booked(), c = whose(d);
  if (b[tag] != null && atOf(b[tag]) === at){ if (c && (!b[tag] || b[tag].c !== c)){ b[tag] = { at, c }; keep(b); } return; }
  if (b[tag] != null) await N.cancel(tag);
  const name = nameOf(c), line = fill((await W())['shell.alarm.line'] || '', { name });
  await N.at({ id: tag, at, title: name, line });
  b[tag] = { at, c }; keep(b);
}

async function unbookGone(){
  let ids = null; try { ids = new Set((M.contacts || []).map(x => String(x && x.id))); } catch { return; }
  const b = booked(); let changed = false;
  for (const tag of Object.keys(b)){
    const c = b[tag] && typeof b[tag] === 'object' ? String(b[tag].c || '') : '';
    if (c && !ids.has(c)){ await N.cancel(tag); delete b[tag]; changed = true; }
  }
  if (changed) keep(b);
}
async function unbook(id){
  const tag = jobTag(id), b = booked();
  if (b[tag] == null) return;
  await N.cancel(tag);
  delete b[tag]; keep(b);
}
async function unbookAll(){ const b = booked(); for (const tag of Object.keys(b)) { try { await N.cancel(tag); } catch(e){ oops('notify.cancel', e); } } keep({}); }

async function bookOpen(){
  if (!allowed()) return unbookAll();
  let list = []; try { list = await M.jobs.list({ state: 'pending' }); } catch { list = []; }
  for (const j of list) if (wanted(j)) { try { await book(j); } catch(e){ oops('notify.at', e); } }
}

let queue = Promise.resolve();
const limit = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('the shell did not answer in 15 s')), 15000))]);
const then = f => { queue = queue.then(() => limit(Promise.resolve().then(f))).catch(e => oops('alarms', e)); return queue; };
if (canAt && M.jobs && fn(M.jobs, 'list')){
  M.on((ev, d) => {
    if (ev === 'job' && d && d.job && d.job.id){
      const j = d.job;
      if (d.op === 'done' || d.op === 'drop') then(() => unbook(j.id));
      else if (d.op === 'move') then(async () => { await unbook(j.id); if (wanted(j)) await book(j, d); });
      else if (d.op === 'add' && wanted(j)) then(() => book(j, d));
    }
    else if (ev === 'contacts') then(unbookGone);
    
    else if ((ev === 'reach' && d && (d.op === 'settings' || d.op === 'pause' || d.op === 'resume')) || ev === 'loaded') then(bookOpen);
  });
  then(bookOpen);
  wired.push('alarms');
}


const F = has('files') && S.files ? S.files : null;
function whenLoaded(f){ if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f, { once: true }); else f(); }
const SAVE_WAIT = 10 * 60000;
if (F && fn(F, 'save')){
  
  whenLoaded(() => {
    const B = window.ModuBackup;
    if (!B || !fn(B, 'setSaver')) return;
    
    B.setSaver((blob, name) => Promise.race([Promise.resolve(F.save(String(name), blob)),
      new Promise(ok => setTimeout(() => ok({ saved: false, why: 'no answer' }), SAVE_WAIT))]));
    wired.push('save');
  });
}

function say(text){
  if (!text) return;
  let el = document.getElementById('shellNote');
  if (!el){
    el = document.createElement('div'); el.id = 'shellNote'; el.className = 'shell-note'; el.setAttribute('role', 'alert');
    el.innerHTML = '<p></p><button type="button" class="btn2"></button>';
    el.querySelector('button').onclick = () => { el.hidden = true; };
    document.body.appendChild(el);
  }
  el.querySelector('p').textContent = text;
  W().then(w => { el.querySelector('button').textContent = w.ok || 'OK'; });
  el.hidden = false;
}


async function opened(f){
  if (!f || !f.blob) return;
  const name = String(f.name || 'file');
  const file = typeof File === 'function' && f.blob instanceof File ? f.blob : new File([f.blob], name, { type: f.blob.type || '' });
  const other = async () => say((await W())['shell.open.other'] || '');
  if (!fn(M, 'stageImport') || !fn(M.stageImport, 'apply')) return other();
  let staged;
  try { staged = await M.stageImport([file]); }
  catch(e){ const x = ((e && e.failed) || []).find(z => z.kind === 'look'); return x && x.said ? say(x.said) : other(); }
  const refused = ((staged && staged.failed) || []).find(z => z.kind === 'look');
  if (refused) return refused.said ? say(refused.said) : other();
  const it = ((staged && staged.items) || []).find(z => z.kind === 'look');
  if (!it) return other();
  const [r] = await M.stageImport.apply({ items: [it] });
  if (r && !r.ok && r.code !== 'not-now' && r.said) say(r.said);
}
if (F && fn(F, 'onOpen')){
  
  let ready = false; const early = [];
  whenLoaded(() => setTimeout(() => { ready = true; for (const f of early.splice(0)) opened(f).catch(e => oops('open', e)); }, 0));
  try { F.onOpen(f => { if (ready) opened(f).catch(e => oops('open', e)); else early.push(f); }); wired.push('open'); } catch(e){ oops('files.onOpen', e); }
}


const H = has('home') && S.home ? S.home : null;


async function woken(){
  try { if (M.clock && fn(M.clock, 'tick')) await M.clock.tick(); } catch(e){ oops('wake: tick', e); }
}
if (H && fn(H, 'every')){
  try { H.every(15, () => woken()); wired.push('wake'); } catch(e){ oops('home.every', e); }
}


window.ModuShellLink = Object.freeze({
  version: '0.1',
  shell: String(S.version || ''),
  get wired(){ return wired.slice(); },
});
})();
