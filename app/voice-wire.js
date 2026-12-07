












(function(){
'use strict';

const KEY = 'modu-voice';
const OR_BASE = 'https://openrouter.ai/api/v1';

const SERVICES = [
  { id: 'openrouter', name: 'OpenRouter', base: OR_BASE, keyUrl: 'https://openrouter.ai/settings/keys' },
  { id: 'chat', name: 'Same as chat', chat: true },
  { id: 'compat', name: 'Relay (OpenAI-compatible)', needsBase: true },
];
const service = id => SERVICES.find(s => s.id === id) || null;
const isOR = base => /^https:\/\/openrouter\.ai\/api\/v1$/i.test(String(base || ''));
const core = () => window.ModuCore;


function chatSvc(){
  const M = core(); if (!M) return null;
  let s = null; try { s = typeof M.currentSettings === 'function' ? M.currentSettings() : typeof M.loadSettings === 'function' ? M.loadSettings() : null; } catch { s = null; }
  if (!s || typeof s !== 'object') return null;
  const base = String(s.endpoint || '').trim().replace(/\/+$/, ''), local = s.provider === 'local';
  const key = String((local ? s.token : s.key) || '').trim();
  if (!base || (local && !key)) return null;
  const svc = local ? 'local' : typeof M.serviceOf === 'function' ? (M.serviceOf(base) || 'own') : isOR(base) ? 'openrouter' : 'own';
  return { base, key, service: svc };
}
const chatService = () => { const c = chatSvc(); return c ? { base: c.base, service: c.service, hasKey: !!c.key } : null; };
const normBase = b => { b = String(b || '').trim(); if (!b) return ''; const M = core(); try { if (M && typeof M.normEndpoint === 'function') return M.normEndpoint(b); } catch {} return b.replace(/\/+$/, ''); };


function read(){ try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && typeof j === 'object' ? j : {}; } catch { return {}; } }



const baseOf = s => { const p = service(s.service); return p ? (p.needsBase ? String(s.base || '') : p.base || '') : ''; };
function settings(){
  const s = read(), p = service(s.service), base = baseOf(s);
  const key = p && !p.chat && typeof s.key === 'string' && s.key && s.keyFor === base ? s.key : '';
  return { service: p ? p.id : '', key, base, model: p ? String(s.model || '') : '' };
}



function keyStale(){
  const s = read(), p = service(s.service);
  return !!(p && !p.chat && typeof s.key === 'string' && s.key && s.keyFor !== baseOf(s));
}
function save(patch){
  patch = Object.assign({}, patch || {});
  if ('base' in patch) patch.base = normBase(patch.base);
  const was = read(), s = Object.assign({}, was, patch);
  if ('service' in patch && patch.service !== was.service && !('model' in patch)) s.model = '';
  
  if (baseOf(s) !== baseOf(was) || s.service !== was.service){ if (!('key' in patch)) delete s.key; }
  
  if ('key' in patch) s.keyFor = baseOf(s);
  if (!s.key) { delete s.key; delete s.keyFor; }
  if ((service(s.service) || {}).chat) { delete s.key; delete s.keyFor; }   
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  return settings();
}
function forget(){ try { localStorage.removeItem(KEY); } catch {} cache.clear(); return settings(); }

function wire(){
  const s = settings(), p = service(s.service); if (!p) return null;
  if (p.chat){ const c = chatSvc(); if (!c || c.service === 'local') return null; return { base: c.base, key: c.key, keys: [c.key], chat: true, or: isOR(c.base) }; }
  if (!s.base) return null;
  const c = chatSvc();
  return { base: s.base, key: s.key, keys: [s.key, c && c.key].filter(Boolean), or: isOR(s.base) };
}


function ready(){ const w = wire(), p = service(settings().service); return !!(w && (p.needsBase || p.chat || String(w.key || '').trim())); }
const masked = k => { k = String(k || ''); return k.length > 10 ? `${k.slice(0, 3)}…${k.slice(-4)}` : k ? '…' : ''; };





const B64 = s => { try { return btoa(unescape(encodeURIComponent(s))); } catch { return ''; } };
function forms(key){
  const out = new Set([key]); try { out.add(encodeURIComponent(key)); } catch {}
  for (let o = 0; o < 3; o++){
    const n = o + new TextEncoder().encode(key).length, b = B64('\0'.repeat(o) + key);
    const c = b.slice(o === 0 ? 0 : o === 1 ? 2 : 3, Math.floor(n / 3) * 4);
    if (c.length >= 8) out.add(c);
  }
  
  try { out.add([...new TextEncoder().encode(key)].map(b => b.toString(16).padStart(2, '0')).join('')); } catch {}
  return [...out].filter(x => x && x.length >= 6).sort((a, b) => b.length - a.length);
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function scrub(t, keys){
  t = String(t == null ? '' : t);
  for (const k of (Array.isArray(keys) ? keys : [keys]).map(x => String(x || '')).filter(x => x.length >= 6)){
    for (const f of forms(k)) t = t.replace(new RegExp(esc(f), 'gi'), '***');
    
    t = t.replace(new RegExp([...k].map(esc).join('(?:\\s|\\\\[nrt/]?){0,3}'), 'gi'), '***');
  }
  return t;
}


function addrSecrets(base){
  let u; try { u = new URL(String(base || '')); } catch { return []; }
  return u.pathname.split('/').concat([...u.searchParams.values()]).filter(x => x && ((x.length >= 12 && /\d/.test(x)) || (x.length >= 16 && !/[-.]/.test(x))));
}

function at(base, path){
  try { const u = new URL(String(base)); u.pathname = u.pathname.replace(/\/+$/, '') + path; return u.toString(); }
  catch { return String(base).replace(/\/+$/, '') + path; }
}
function fail(code, status, detail, w){ const e = new Error(code); e.code = code; e.status = status || 0; e.detail = scrub(detail, w ? w.keys.concat(addrSecrets(w.base)) : []).slice(0, 400); return e; }





const wait = { ms: 30000 };
const MAX_AUDIO = 8 * 1024 * 1024, MAX_ERR = 64 * 1024;
async function readCapped(r, cap){
  const len = Number((r.headers && r.headers.get && r.headers.get('content-length')) || 0);
  if (len > cap) { try { r.body && r.body.cancel && r.body.cancel(); } catch {} return { big: true, bytes: new Uint8Array(0) }; }
  if (r.body && typeof r.body.getReader === 'function'){
    const rd = r.body.getReader(), parts = []; let n = 0;
    for (;;){
      const { done, value } = await rd.read(); if (done) break;
      n += value.length; if (n > cap) { try { await rd.cancel(); } catch {} return { big: true, bytes: new Uint8Array(0) }; }
      parts.push(value);
    }
    const out = new Uint8Array(n); let at = 0; for (const p of parts){ out.set(p, at); at += p.length; }
    return { big: false, bytes: out };
  }
  const b = new Uint8Array(await r.arrayBuffer());
  return b.length > cap ? { big: true, bytes: new Uint8Array(0) } : { big: false, bytes: b };
}
const text = b => { try { return new TextDecoder().decode(b); } catch { return ''; } };


async function timed(url, init, w, signal, cap){
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  let why = '', timer = null;
  const onStop = () => { why = why || 'stopped'; try { ac && ac.abort(); } catch {} };
  if (signal){ if (signal.aborted) throw fail('stopped', 0, '', w); signal.addEventListener('abort', onStop); }
  timer = setTimeout(() => { why = why || 'slow'; try { ac && ac.abort(); } catch {} }, wait.ms);
  try {
    let r; try { r = await fetch(url, Object.assign({}, init, ac ? { signal: ac.signal } : {}, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error' })); }
    catch (e) { throw fail(why || 'net', 0, e && e.message, w); }
    const type = String((r.headers && r.headers.get && r.headers.get('content-type')) || '').toLowerCase();
    let got; try { got = await readCapped(r, r.ok ? cap : MAX_ERR); } catch (e) { throw fail(why || 'cut', r.status, e && e.message, w); }
    if (why) throw fail(why, r.status, '', w);
    return { ok: r.ok, st: r.status, type, bytes: got.bytes, big: got.big };
  } finally { clearTimeout(timer); if (signal) signal.removeEventListener('abort', onStop); }
}
const auth = (key, json) => Object.assign(json ? { 'content-type': 'application/json' } : {}, String(key || '').trim() ? { authorization: `Bearer ${String(key).trim()}` } : {});




const KEY_WORDS = /invalid api key|incorrect api key|api key not valid|invalid.{0,12}token|no auth credentials|unauthori[sz]ed|无效的令牌|令牌.{0,6}(无效|错误)/i;
const MONEY_WORDS = /insufficient|credits?\b|balance|余额|额度不足|quota|key limit|payment required/i;
const SAFETY_WORDS = /safety|moderation|content.?policy|content_filter|违规|敏感/i;
const MODEL_WORDS = /no endpoints found|model.{0,30}(not found|does not exist|not exist|is not a valid|invalid|unknown|not supported)|unknown model|not a valid model|模型.{0,12}(不存在|无可用渠道|未找到)|无可用渠道/i;
const NOT_THERE = /invalid.{0,8}(url|path|endpoint|route)|unknown.{0,12}(url|path|endpoint|route)|no route|not implemented|cannot (post|get)|page not found|404 page|路径.{0,6}(不存在|无效)|接口.{0,6}(不存在|不支持)/i;
function classify(st, body){
  const b = String(body || '');
  if (st === 401 || (st === 403 && KEY_WORDS.test(b))) return 'key';
  if (st === 402 || ((st === 403 || st === 400) && MONEY_WORDS.test(b))) return 'money';
  if (st === 429 || st === 529) return 'busy';
  if (st === 403) return 'key';
  if (st === 524 || st === 504) return 'slow';
  if (SAFETY_WORDS.test(b) && st >= 400 && st < 500) return 'refused';
  if ((st === 404 || st === 405) && NOT_THERE.test(b)) return 'noservice';
  if (MODEL_WORDS.test(b)) return 'model';
  if (st === 404 || st === 405 || st === 501 || ((st === 400 || st === 422) && NOT_THERE.test(b))) return 'noservice';
  if (st === 400 || st === 422){
    if (/response_format|\bformat\b|\bmp3\b|\bwav\b|\bpcm\b/i.test(b)) return 'format';
    if (/\bvoice\b|音色|声音/i.test(b)) return 'voice';
    if (/\bmodel\b|模型/i.test(b)) return 'model';
    return 'other';
  }
  if (st === 503 && /overload|busy|capacity|rate/i.test(b)) return 'busy';
  return 'other';
}







const OPENAI_VOICES = ['alloy', 'ash', 'ballad', 'coral', 'echo', 'fable', 'nova', 'onyx', 'sage', 'shimmer', 'verse'];
const SPEECH_NAME = /tts|speech|voice|audio|kokoro|orpheus|sesame|csm-1b|eleven|aura|cosyvoice|fish-?audio|voxtral|seed-?tts/i;
const NOT_SPEECH = /transcri|whisper|\bstt\b|asr|embedding|realtime|-audio-preview/i;

const PCM_RATE = [[/gemini/i, 24000], [/heygen/i, 44100]];
function pickFormat(id, formats){
  const f = Array.isArray(formats) ? formats.map(x => String(x).toLowerCase()) : null;
  const rate = (PCM_RATE.find(([re]) => re.test(id)) || [])[1] || 0;
  if (!f || !f.length) return /gemini/i.test(id) ? 'wav' : /heygen/i.test(id) ? 'pcm:44100' : 'mp3';
  if (f.includes('mp3')) return 'mp3';
  if (f.includes('wav')) return 'wav';
  if (f.includes('pcm') && rate) return 'pcm:' + rate;
  return '';
}
const valuesOf = p => p && p.type === 'enum' && Array.isArray(p.values) ? p.values.map(v => typeof v === 'string' ? v : v && (v.id || v.voice_id || v.name)).filter(Boolean).map(String) : null;
function parseModel(m){
  if (!m || typeof m !== 'object' || !m.id) return null;
  const outs = [].concat(Array.isArray(m.output_modalities) ? m.output_modalities : [], ...(Array.isArray(m.endpoints) ? m.endpoints.map(e => Array.isArray(e && e.output_modalities) ? e.output_modalities : []) : []));
  const sps = outs.filter(o => o && typeof o === 'object' && o.type === 'speech'), sp = sps[0] || null;
  
  
  
  let mixed = false;
  const common = (lists, mark) => { const L = lists.filter(x => x && x.length); if (!L.length) return null; const all = L[0].filter(x => L.every(l => l.includes(x))); if (!all.length && mark) mixed = true; return all.length ? all : L[0]; };
  let voices = common(sps.map(o => valuesOf((o.supported_parameters || {}).voice)), true);
  if (!voices && Array.isArray(m.supported_voices)) voices = m.supported_voices.map(v => typeof v === 'string' ? v : v && (v.id || v.voice_id || v.name)).filter(Boolean).map(String);
  if (voices && !voices.length) voices = null;
  const fv = common(sps.map(o => { const f = (o.supported_parameters || {}).response_format; return f && Array.isArray(f.values) ? f.values.map(x => String(x).toLowerCase()) : null; })) || (Array.isArray(m.supported_response_formats) ? m.supported_response_formats : null);
  const format = pickFormat(String(m.id), fv);
  const arch = (m.architecture && m.architecture.output_modalities) || m.output_modalities;
  const says = !!sp || (Array.isArray(arch) && arch.some(x => /speech|audio/i.test(typeof x === 'string' ? x : x && x.type)));
  const out = { id: String(m.id), name: String(m.name || m.id), voices, format, why: format ? '' : 'pcm', says };
  if (mixed && voices) out.mixed = true;
  return out;
}
const cache = new Map();   
async function getJSON(url, w){
  const r = await timed(url, { method: 'GET', headers: auth(w.key, false) }, w, null, 4 * 1024 * 1024);
  if (!r.ok) throw fail(classify(r.st, text(r.bytes)), r.st, text(r.bytes), w);
  try { return JSON.parse(text(r.bytes)); } catch { throw fail('other', r.st, text(r.bytes).slice(0, 200), w); }
}
async function models(){
  const w = wire(); if (!w) throw fail('nokey', 0, '', null);
  if (cache.has(w.base)) return cache.get(w.base);
  let out = [];
  if (w.or){
    let j = null; try { j = await getJSON(at(w.base, "/audio/speech/models"), w); } catch (e) { if (e.code !== 'noservice') throw e; }
    if (!j) j = await getJSON((u => { try { const x = new URL(u); x.searchParams.set("output_modalities", "speech"); return x.toString(); } catch { return u + "?output_modalities=speech"; } })(at(w.base, "/models")), w);
    out = ((j && j.data) || []).map(parseModel).filter(m => m && (m.says || m.voices || SPEECH_NAME.test(m.id)) && !NOT_SPEECH.test(m.id));
  } else {
    const j = await getJSON(at(w.base, "/models"), w);
    out = ((j && j.data) || []).map(parseModel).filter(m => m && (m.says || SPEECH_NAME.test(m.id)) && !NOT_SPEECH.test(m.id))
      .map(m => m.voices ? m : Object.assign(m, { voices: /^(openai\/)?(tts-1|tts-1-hd|gpt-4o-mini-tts)/i.test(m.id) ? OPENAI_VOICES.slice() : null }));
  }
  cache.set(w.base, out);
  return out;
}

function formatOf(model){
  const w = wire(), list = w && cache.get(w.base), m = list && list.find(x => x.id === model);
  return m ? m.format : pickFormat(String(model || ''), null);
}







function seenText(b){
  const s = b.subarray(0, 64);
  if (!s.length) return 'text';
  let t = null;
  for (let cut = 0; cut <= 3 && t === null; cut++) { try { t = new TextDecoder('utf-8', { fatal: true }).decode(s.subarray(0, s.length - cut)); } catch {} }
  if (t === null || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(t)) return '';
  const x = t.trimStart();
  return /^[{\[]/.test(x) ? 'json' : /^</.test(x) ? 'html' : 'text';
}
async function speak(line, o = {}){
  const w = wire(); if (!w) throw fail('nokey', 0, '', null);
  const model = String(o.model || settings().model || '').trim(); if (!model) throw fail('nomodel', 0, '', w);
  const fmt = o.format || formatOf(model); if (!fmt) throw fail('format', 0, '', w);
  const pcm = /^pcm:(\d+)$/.exec(fmt);
  const body = { model, input: String(line || ''), response_format: pcm ? 'pcm' : fmt };
  if (o.voice) body.voice = String(o.voice);
  const r = await timed(at(w.base, "/audio/speech"), { method: 'POST', headers: auth(w.key, true), body: JSON.stringify(body) }, w, o.signal, MAX_AUDIO);
  
  
  
  
  if (typeof o.seen === 'function') try {
    
    
    const b = r.bytes || new Uint8Array(0), V0 = window.ModuVoices, k = seenText(b), sk = V0 ? V0.sniff(b) : '';
    o.seen({ status: r.st, type: String(r.type || '').split(';')[0].trim().toLowerCase(), bytes: b.length,
      head: r.ok && !k ? Array.from(b.subarray(0, sk ? 16 : 4), x => x.toString(16).padStart(2, '0')).join('') : (k || 'text'),
      kind: sk, asked: body.response_format, big: !!r.big });
  } catch {}
  if (!r.ok) throw fail(classify(r.st, text(r.bytes)), r.st, text(r.bytes), w);
  if (r.big) throw fail('big', r.st, '', w);
  
  if (!r.bytes.length || /json|text\/|html|xml/.test(r.type)) throw fail('notaudio', r.st, text(r.bytes.subarray(0, 300)), w);
  
  
  const V = window.ModuVoices, kind = V ? V.sniff(r.bytes) : '';
  const head = text(r.bytes.subarray(0, 600)), wordy = /^\s*[{<\[]/.test(head) || /^[\x09\x0a\x0d\x20-\x7e -￿]{24,}$/.test(head.slice(0, 64)) && !/�/.test(head.slice(0, 64));
  if (!kind && wordy){ const c = classify(400, head); throw fail(['money', 'key', 'busy', 'refused', 'model', 'voice'].includes(c) ? c : 'notaudio', r.st, head.slice(0, 300), w); }
  
  
  if (!pcm && !kind && /^audio\/(pcm|l16|raw|x-pcm)/.test(r.type)) throw fail('format', r.st, '', w);
  
  
  if (pcm && !kind){
    if (!/^audio\/(pcm|l16|raw|x-pcm|basic)/.test(r.type) || r.bytes.length % 2) throw fail('notaudio', r.st, '', w);
    return new Blob([V.wav(r.bytes, +pcm[1])], { type: 'audio/wav' });
  }
  
  
  if (!kind) throw fail(/^audio\//.test(r.type) ? 'format' : 'notaudio', r.st, '', w);
  const mime = { mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac', aac: 'audio/aac' }[kind];
  
  return new Blob([kind === 'wav' && V.fixWav ? V.fixWav(r.bytes) : r.bytes], { type: mime });
}

const api = { version: '0.1', id: 'wire', label: 'voice service', SERVICES, service, settings, keyStale, save, forget, ready, wire: () => { const w = wire(); return w ? { base: w.base, or: w.or, chat: !!w.chat, hasKey: !!w.key } : null; },
  chatService, models, speak, formatOf, pickFormat, parseModel, classify, scrub, masked, wait, MAX_AUDIO, OPENAI_VOICES };
window.ModuVoiceWire = api;
if (window.ModuVoices) window.ModuVoices.add({ id: 'wire', label: api.label, ready, models, speak }, { last: true });
})();
