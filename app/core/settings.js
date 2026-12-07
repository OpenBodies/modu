


(function(core){
'use strict';
const { env, CONTEXT_BUDGET } = core;


const SETTINGS_KEY = 'modu-settings';





function localModelAddress(loc){
  const h = String((loc && loc.hostname) || ''), proto = (loc && loc.protocol) || '';
  if (proto === 'file:' || /^(127\.0\.0\.1|localhost|\[::1\])$/i.test(h)) return 'http://127.0.0.1:8787/v1';
  if (/\.ts\.net$/i.test(h) || /^[\d.]+$/.test(h) || h.startsWith('[')) return `https://${h}:8443/v1`;
  return `${proto}//${(loc && loc.host) || h}/v1`;
}

const LOCAL_MODEL = localModelAddress(typeof location !== 'undefined' && location ? location : { hostname:'127.0.0.1', protocol:'http:' });



const DEFAULT_SETTINGS = { provider:'local', endpoint:LOCAL_MODEL, model:'claude-sonnet-5-5', key:'', token:'', window:40, bridge:'', remember:false,
  assembly:'modu', contextBudget: CONTEXT_BUDGET, userPersona:'', timezone:'', modelNotes:'',
  
  
  side: null,
  
  lead: {} };

const memPrefs = (() => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; })();
function prefs(){ if (env.prefs) return env.prefs; try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; } catch {} return memPrefs; }
function loadSettings(){
  try { const s = JSON.parse(prefs().getItem(SETTINGS_KEY) || 'null'); if (s) { const o = Object.assign({}, DEFAULT_SETTINGS, s, { remember:true }); if (o.provider === 'local') o.endpoint = LOCAL_MODEL; return o; } } catch {}
  return Object.assign({}, DEFAULT_SETTINGS);
}
function saveSettings(s){
  try { if (s.remember) prefs().setItem(SETTINGS_KEY, JSON.stringify(s)); else prefs().removeItem(SETTINGS_KEY); } catch {}
}





let live = null;
function useSettings(fn){ live = typeof fn === 'function' ? fn : null; }
function currentSettings(){ try { const s = live && live(); if (s && typeof s === 'object') return Object.assign({}, s); } catch {} return loadSettings(); }
function sideSettings(s){
  s = s || currentSettings();
  const o = s.side && typeof s.side === 'object' && String(s.side.endpoint || '').trim() ? s.side : null;
  return o ? Object.assign({}, s, { provider:'custom', endpoint: String(o.endpoint).trim(), model: String(o.model || s.model || ''), key: String(o.key || ''), token:'' }) : Object.assign({}, s);
}






const REACH_KEY = 'modu-reach', REACH_V = 1, REACH_DEFAULTS = { v: 1, on: true, cap: 2, notices: false, paused: false };   
function loadReach(){
  let r = null; try { r = JSON.parse(prefs().getItem(REACH_KEY) || 'null'); } catch { r = null; }
  if (!(r && typeof r === 'object' && !Array.isArray(r))) r = null;
  else if (r.v == null){ r.v = REACH_V; try { prefs().setItem(REACH_KEY, JSON.stringify(r)); } catch {} }   
  return Object.assign({}, REACH_DEFAULTS, r || {});
}
function herKnobs(r){
  const o = {};
  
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


function saveReach(patch){
  const was = loadReach(), r = Object.assign({}, was, patch || {});
  const t = core.now().getTime();
  if (r.paused && !was.paused) r.pausedAt = t;
  if (!r.paused && was.paused){ const from = was.pausedAt || t; delete r.pausedAt; core.emit('reach', { op:'resume', from, to: t });
    if (core.memorySource) core.memorySource.tell({ kind:'absence', at: t, from, to: t, days: t - from >= 432e5 ? Math.max(1, core.calendarDays(from, t)) : 0, why:'paused' }); }   
  else if (r.paused !== was.paused) core.emit('reach', { op: r.paused ? 'pause' : 'resume', at: t });
  try { prefs().setItem(REACH_KEY, JSON.stringify(r)); } catch {}
  applyReach(r);
  core.emit('reach', { op:'settings', reach: Object.assign({}, r) });
  return r;
}

const paused = () => !!loadReach().paused;









const callLog = [];
const CALLS_KEY = 'modu-calls', CALLS_DAYS = 14, CALLS_SENT = 40;
function tally(){
  try { const o = JSON.parse(prefs().getItem(CALLS_KEY) || 'null'); if (o && o.v === 1 && o.days && typeof o.days === 'object') return Object.assign({ sent: [] }, o); } catch {}
  return { v: 1, days: {}, sent: [] };
}
const hostOf = u => { try { return new URL(String(u || '')).host; } catch { return ''; } };

const wordsOf = c => Array.isArray(c) ? c.map(p => (p && typeof p.text === 'string') ? p.text : '').join('') : String(c || '');
const charsOf = messages => (messages || []).reduce((n, m) => n + wordsOf(m && m.content).length, 0);

function brief(name, messages, o, at){
  const s = o.settings || {}, last = (messages || [])[(messages || []).length - 1];
  return { name, at, turn: !!o.turn, model: String(s.model || '').slice(0, 60), host: hostOf(s.endpoint), msgs: (messages || []).length, chars: charsOf(messages),
    first: wordsOf(last && last.content).replace(/\s+/g, ' ').trim().slice(0, 40) };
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
  
  
  note(name, messages, o = {}){ return counted(String(name || 'other'), messages, o); },
  
  days(n = 7){ const t = tally(); return Object.keys(t.days).sort().reverse().slice(0, n).map(d => Object.assign({ day: d }, t.days[d], { by: Object.assign({}, t.days[d].by) })); },
  
  sent(n = CALLS_SENT){ return tally().sent.slice(-n).reverse(); },
  forget(){ try { prefs().removeItem(CALLS_KEY); } catch {} },
};
async function sideCall(name, messages, opts = {}){
  const at = core.now().getTime(), n = String(name || 'side');
  if (paused()){ callLog.push({ name: n, at, refused: true }); const e = new Error('暂停中'); e.code = 'paused'; throw e; }
  const base = opts.settings || currentSettings(), use = opts.chat ? base : sideSettings(base);
  const done = counted(n, messages, { chat: !!opts.chat, turn: !!opts.turn, settings: use });   
  core.emit('sidecall', { name: n, at });
  const call = (globalThis.ModuCore && typeof globalThis.ModuCore.callModel === 'function') ? globalThis.ModuCore.callModel : core.callModel;
  return Promise.resolve(call(use, messages, Object.assign({ max_tokens: Number(opts.max) || 400 }, opts.room ? { room: opts.room } : {}, opts.whole ? { whole: true } : {}))).then(done);
}
core.listeners.add(ev => { if (ev === 'loaded') { try { applyReach(); } catch {} } });



const CORE_VERSION = '0.9';




const LEADS = { day: ['modu', 'theirs', 'off'] };
function lead(part){ const s = currentSettings() || {}, v = s.lead && s.lead[part]; return (LEADS[part] || []).includes(v) ? v : 'modu'; }
Object.assign(core, { lead, localModelAddress, DEFAULT_SETTINGS, loadSettings, saveSettings, CORE_VERSION, sideSettings, useSettings, currentSettings, loadReach, saveReach, applyReach, paused, sideCall, calls });
})(globalThis[Symbol.for('modu.core')]);
