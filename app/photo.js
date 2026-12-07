
















(function(){
'use strict';

const KEY = 'modu-photo', DAY_KEY = 'modu-photo-day';





const OR_BASE = 'https://openrouter.ai/api/v1';
const PROVIDERS = [
  { id: 'chat', name: '和聊天用同一个服务', model: '', ref: true, seed: false, keyUrl: '', wire: true, chat: true },
  { id: 'openrouter', name: 'OpenRouter', model: 'google/gemini-2.5-flash-image', ref: true, seed: false, keyUrl: 'https://openrouter.ai/settings/keys', wire: true, base: OR_BASE },
  { id: 'compat', name: '中转站 / 其他 OpenAI 兼容服务', model: '', ref: true, seed: false, keyUrl: '', wire: true, needsBase: true },
  { id: 'gemini', name: 'Google Gemini', model: 'gemini-3.1-flash-image', ref: true, seed: false, keyUrl: 'https://aistudio.google.com/apikey' },
  { id: 'openai', name: 'OpenAI', model: 'gpt-image-2', ref: true, seed: false, keyUrl: 'https://platform.openai.com/api-keys' },
  { id: 'fal', name: 'fal.ai (FLUX Kontext)', model: 'fal-ai/flux-pro/kontext', ref: true, seed: true, keyUrl: 'https://fal.ai/dashboard/keys' },
  
  
  { id: 'relay', name: '本机 agy（仅开发）', model: 'agy', ref: true, seed: false, keyUrl: '', dev: true, nokey: true },
];
const RELAY = 'http://127.0.0.1:8796/image';


const devOn = () => { try { return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && (/[?&]dev=1\b/.test(location.search) || (!/[?&]dev=0\b/.test(location.search) && localStorage.getItem('modu-dev') === '1')); } catch { return false; } };
const provider = id => PROVIDERS.find(p => p.id === id) || null;

const PER_DAY = 6;





const isOR = base => /^https:\/\/openrouter\.ai\/api\/v1$/i.test(String(base || ''));
function chatSvc(){
  const M = core(); if (!M) return null;
  let s = null; try { s = typeof M.currentSettings === 'function' ? M.currentSettings() : typeof M.loadSettings === 'function' ? M.loadSettings() : null; } catch { s = null; }
  if (!s || typeof s !== 'object') return null;
  const base = String(s.endpoint || '').trim().replace(/\/+$/, ''), local = s.provider === 'local';
  const key = String((local ? s.token : s.key) || '').trim();
  if (!base || (local && !key)) return null;
  const service = local ? 'local' : typeof M.serviceOf === 'function' ? (M.serviceOf(base) || 'own') : isOR(base) ? 'openrouter' : 'own';
  return { base, key, service, remember: !!s.remember };
}
const chatService = () => { const c = chatSvc(); return c ? { base: c.base, service: c.service, hasKey: !!c.key } : null; };

function defaultModel(id){
  const p = provider(id); if (!p) return '';
  if (p.chat){ const c = chatSvc(); return c && c.service === 'openrouter' ? provider('openrouter').model : ''; }
  return p.model;
}

const suggestChat = () => { const c = chatSvc(); return !!(c && (c.service === 'openrouter' || c.service === 'own')); };
const normBase = b => { b = String(b || '').trim(); if (!b) return ''; const M = core(); try { if (M && typeof M.normEndpoint === 'function') return M.normEndpoint(b); } catch {} return b.replace(/\/+$/, ''); };


function read(){ try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && typeof j === 'object' ? j : {}; } catch { return {}; } }
function settings(){
  
  const s = read(), p0 = provider(s.provider), p = p0 && p0.dev && !devOn() ? null : p0;
  
  return { provider: p ? p.id : '', key: p && p.chat ? '' : typeof s.key === 'string' ? s.key : '', model: p ? String(s.model || defaultModel(p.id) || '') : '',
    base: p && p.needsBase ? String(s.base || '') : p && p.base ? p.base : '',
    auto: s.auto !== false, perDay: Number.isFinite(+s.perDay) && +s.perDay >= 0 ? Math.min(50, Math.round(+s.perDay)) : PER_DAY };
}
function save(patch){
  patch = Object.assign({}, patch || {});
  if ('base' in patch) patch.base = normBase(patch.base);
  const s = Object.assign(read(), patch);
  if ('provider' in patch && !('model' in patch)) s.model = defaultModel(s.provider);
  
  if ((provider(s.provider) || {}).chat) delete s.key;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  return settings();
}
function forget(){ try { localStorage.removeItem(KEY); } catch {} return settings(); }

function wireOf(s){
  const p = provider(s.provider); if (!p || !p.wire) return null;
  if (p.chat){ const c = chatSvc(); return c ? { base: c.base, key: c.key, model: s.model, chat: true, remember: c.remember } : null; }
  return s.base ? { base: s.base, key: s.key, model: s.model } : null;
}
const ready = () => {
  const s = settings(), p = provider(s.provider); if (!p || (p.dev && !devOn()) || !s.model.trim()) return false;
  if (p.wire){ const w = wireOf(s); return !!(w && (p.needsBase || p.chat || w.key.trim())); }   
  return !!(p.nokey || s.key.trim());
};

const masked = k => { k = String(k || ''); return k.length > 10 ? `${k.slice(0, 3)}…${k.slice(-4)}` : k ? '…' : ''; };



const B64 = s => { try { return btoa(unescape(encodeURIComponent(s))); } catch { return ''; } };
function forms(key){
  const out = new Set([key]); try { out.add(encodeURIComponent(key)); } catch {}
  for (let o = 0; o < 3; o++){
    const n = o + new TextEncoder().encode(key).length, b = B64('\0'.repeat(o) + key);
    const core = b.slice(o === 0 ? 0 : o === 1 ? 2 : 3, Math.floor(n / 3) * 4);
    if (core.length >= 8) out.add(core);
  }
  return [...out].filter(x => x && x.length >= 6).sort((a, b) => b.length - a.length);
}
function scrub(t, key){
  t = String(t == null ? '' : t);
  for (const k of (Array.isArray(key) ? key : [key]).map(x => String(x || '')).filter(x => x.length >= 6)) for (const f of forms(k)) t = t.split(f).join('***');
  return t;
}

function addrSecrets(base){
  let u; try { u = new URL(String(base || '')); } catch { return []; }
  const parts = u.pathname.split('/').concat([...u.searchParams.values()]);
  return parts.filter(x => x && x.length >= 12 && /\d/.test(x));
}


function today(){ const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function autoLeft(){
  let n = 0; try { const j = JSON.parse(localStorage.getItem(DAY_KEY) || 'null'); if (j && j.day === today()) n = +j.n || 0; } catch {}
  return Math.max(0, settings().perDay - n);
}


function dayRec(){ try { const j = JSON.parse(localStorage.getItem(DAY_KEY) || 'null'); if (j && j.day === today()) return j; } catch {} return { day: today(), n: 0, tried: [] }; }
function countAuto(key){ try { const j = dayRec(), tried = Array.isArray(j.tried) ? j.tried : []; if (key) tried.push(key); localStorage.setItem(DAY_KEY, JSON.stringify({ day: today(), n: (+j.n || 0) + 1, tried: tried.slice(-200) })); } catch {} }
const triedAuto = key => { const t = dayRec().tried; return Array.isArray(t) && t.includes(key); };






const PRON = { he: ['he', 'his'], she: ['she', 'her'], they: ['they', 'their'] };
function photoPrompt(o = {}){
  const name = String(o.name || '').trim() || 'the character', cap = String(o.cap || '').trim() || 'a moment of the day';
  const [sub, pos] = PRON[String(o.pron || 'they').split('/')[0].toLowerCase()] || PRON.they;
  const look = String(o.look || '').trim().replace(/[.。]\s*$/, ''), style = String(o.style || '').trim().replace(/[.。]\s*$/, '');
  return [
    `A photo that ${name} took on ${pos} phone and sent in a chat. It shows: ${cap}.`,
    o.ref ? `If ${name} is in it, ${sub} ${sub === 'they' ? 'are' : 'is'} the same character as in the reference picture: keep the face, hair, colours and drawing style exactly as they are there. The reference only shows who ${name} is: a new pose, angle and expression that fit the scene, never the reference's own pose or framing.` : '',
    look ? `How ${name} looks: ${look}.` : '',
    `Style: ${style || (o.ref ? 'the same kind of picture as the reference (a real photo if it is a photo, a drawing in the same style if it is a drawing)' : 'a casual phone photo, natural light')}.`,
    'Square picture. No text, no captions, no watermark, no phone frame.',
  ].filter(Boolean).join(' ');
}


const LOOK = ['photo-look', 'look'];
const core = () => window.ModuCore;



function bind(){
  const M = core(), H = M && typeof M.chatOf === 'function' ? M.chatOf() : null;
  const R = H && H.records ? H.records : M && M.records ? (typeof M.records.bound === 'function' ? M.records.bound() : M.records) : null;
  return { H, R, h: him(), who: String((H && H.id) || (M && M.currentId) || '') };
}
const ctxOf = c => c && c.R && c.h ? c : c && typeof c.get === 'function' ? { H: null, R: c, h: him(), who: '' } : bind();

const moved = c => !!(c && c.H && typeof c.H.same === 'function' && !c.H.same());
async function look(c){
  const R = ctxOf(c).R; if (!R) return null;
  try { return await R.get(LOOK[0], LOOK[1]); } catch { return null; }
}
async function setLook(patch, c){
  c = ctxOf(c); const R = c.R, was = (await look(c)) || {};
  const r = { id: LOOK[1], text: String(patch.text != null ? patch.text : was.text || '').slice(0, 800), style: String(patch.style != null ? patch.style : was.style || '').slice(0, 300),
    seed: Number.isInteger(was.seed) ? was.seed : Math.floor(Math.random() * 2147483647), by: patch.by || was.by || 'her' };
  await R.put(LOOK[0], r, { app: 'photo' });
  return r;
}



function him(){
  const M = core(), S = (M && M.store) || {}, c = S.card || {};
  return { name: S.name || '', avatarURL: S.avatarURL || '', pron: M && M.pronouns ? M.pronouns() : { zh: 'TA', en: 'they/them' },
    card: [c.description, c.personality, c.scenario].filter(Boolean).join('\n').slice(0, 4000) };
}
async function draftLook(c){
  const M = core(); c = ctxOf(c); const h = c.h;
  if (moved(c)) throw fail('moved', 0, '');
  const pr = h.pron, card = h.card;
  const text = M.prompt ? await M.prompt('photo-look', { char: h.name, pronoun: pr.zh, pronoun_en: pr.en.split('/')[0], card, picture: h.avatarURL ? 'yes' : 'no' }) : '';
  if (!text) throw Object.assign(new Error('no prompt'), { code: 'prompt' });
  const msgs = [{ role: 'system', content: text }];
  const raw = typeof M.sideCall === 'function' ? await M.sideCall('photo-look', msgs, Object.assign({ max: 300 }, c.H ? { for: c.H } : {})) : await M.callModel(M.loadSettings(), msgs, { max_tokens: 300 });
  const t = String(raw && raw.text != null ? raw.text : raw || '');
  const pick = k => { const m = t.match(new RegExp('^\\s*' + k + '\\s*[:：]\\s*(.*)$', 'im')); return m ? m[1].trim().replace(/^(none|无|没有)\.?$/i, '') : ''; };
  if (moved(c)) throw fail('moved', 0, '');
  return setLook({ text: pick('LOOK'), style: pick('STYLE'), by: 'model' }, c);
}


const toDataURL = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });

async function shrink(src, side, type = 'image/jpeg'){
  const blob = src instanceof Blob ? src : await (await fetch(src)).blob();
  let bmp; try { bmp = await createImageBitmap(blob); } catch { return toDataURL(blob); }
  const k = Math.min(1, side / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h); if (bmp.close) bmp.close();
  return c.toDataURL(type, 0.86);
}



const PIC_MAX = 8 * 1024 * 1024;
function publicHttps(url){
  let u; try { u = new URL(String(url || '')); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password) return false;
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || h === 'localhost' || /\.(localhost|local|internal|lan|home|test)$/.test(h) || !h.includes('.') && !h.includes(':')) return false;
  const v4 = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4){ const [a, b] = [+v4[1], +v4[2]];
    if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return false; }
  if (h.includes(':') && (h === '::1' || h === '::' || /^(fc|fd|fe8|fe9|fea|feb)/.test(h) || /^::ffff:/.test(h))) return false;
  return true;
}

async function readPicture(url){
  if (!publicHttps(url)) throw fail('unreadable', 200, '');
  let timer = null;
  const late = new Promise((_, rej) => { timer = setTimeout(() => rej(fail('unreadable', 200, '')), wait.ms); });
  const work = (async () => {
    const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store' });
    const type = String((r.headers && r.headers.get && r.headers.get('content-type')) || '').toLowerCase(), len = Number((r.headers && r.headers.get && r.headers.get('content-length')) || 0);
    if (!r.ok || !/^image\//.test(type) || len > PIC_MAX) throw 0;
    const b = await r.blob(); if (!b || b.size > PIC_MAX) throw 0;
    return b;
  })();
  work.catch(() => {}); late.catch(() => {});   
  try { return await Promise.race([work, late]); } catch { throw fail('unreadable', 200, ''); } finally { clearTimeout(timer); }
}
async function reference(url){
  if (!url) return null;
  try { return await shrink(url, 768, 'image/png'); } catch { return null; }
}
const b64 = dataURL => String(dataURL).split(',')[1] || '';
const mimeOf = dataURL => (String(dataURL).match(/^data:([^;,]+)/) || [])[1] || 'image/png';
function dataBlob(dataURL){ const bin = atob(b64(dataURL)); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mimeOf(dataURL) }); }



function fail(code, status, detail, key){ const e = new Error(code); e.code = code; e.status = status || 0; e.detail = scrub(detail, key).slice(0, 600); return e; }


const wait = { ms: 120000 };

async function timed(url, init, key){
  let timer = null; const ac = typeof AbortController === 'function' ? new AbortController() : null;
  if (ac) init = Object.assign({}, init, { signal: ac.signal });
  const late = new Promise((_, rej) => { timer = setTimeout(() => { rej(fail('slow', 0, '', key)); try { ac && ac.abort(); } catch {} }, wait.ms); });
  const work = (async () => {
    let r; try { r = await fetch(url, init); } catch (e) { throw fail('net', 0, e && e.message, key); }
    let body = '', cut = false; try { body = await r.text(); } catch { cut = true; }
    return { ok: r.ok, st: r.status, body, cut };
  })();
  work.catch(() => {}); late.catch(() => {});
  try { return await Promise.race([work, late]); } finally { clearTimeout(timer); }
}
const codeOf = st => st === 401 || st === 403 ? 'key' : st === 429 ? 'busy' : st === 402 ? 'money' : st === 400 || st === 422 ? 'refused' : st === 404 ? 'model' : 'other';
async function post(url, init, key){
  const r = await timed(url, init, key), body = r.body;
  
  if (!r.ok) throw fail(/API_KEY_INVALID|api key not valid|invalid api key|incorrect api key/i.test(body) ? 'key' : /safety|moderation|content_policy|blocked/i.test(body) ? 'refused' : codeOf(r.st), r.st, body, key);
  
  try { if (r.cut) throw 0; return JSON.parse(body); } catch { throw fail('garbled', r.st, body, key); }
}


const noRef = s => (s.provider === 'openai' || !!(provider(s.provider) || {}).wire) && /^dall-e/i.test(String(s.model || ''));
const CALL = {
  
  async gemini(s, prompt, ref){
    const parts = (ref ? [{ inline_data: { mime_type: mimeOf(ref), data: b64(ref) } }] : []).concat([{ text: prompt }]);
    const j = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(s.model)}:generateContent`, { method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': s.key },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '1:1' } } }) }, s.key);
    const ps = (((j.candidates || [])[0] || {}).content || {}).parts || [];
    const img = ps.map(p => p.inlineData || p.inline_data).find(Boolean);
    if (!img) throw fail(j.promptFeedback && j.promptFeedback.blockReason ? 'refused' : 'empty', 200, JSON.stringify(j).slice(0, 400), s.key);
    return `data:${img.mimeType || img.mime_type || 'image/png'};base64,${img.data}`;
  },
  
  async openai(s, prompt, ref){
    let j;
    if (noRef(s)) ref = null;   
    if (ref){
      const f = new FormData(); f.append('model', s.model); f.append('prompt', prompt); f.append('size', '1024x1024'); f.append('n', '1');
      f.append('image[]', dataBlob(ref), 'reference.png');
      j = await post('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { authorization: `Bearer ${s.key}` }, body: f }, s.key);
    } else {
      j = await post('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { authorization: `Bearer ${s.key}`, 'content-type': 'application/json' },
        body: JSON.stringify(Object.assign({ model: s.model, prompt, size: '1024x1024', n: 1 }, /^dall-e/i.test(s.model) ? { response_format: 'b64_json' } : {})) }, s.key);
    }
    const d = (j.data || [])[0] || {};
    if (d.b64_json) return `data:image/png;base64,${d.b64_json}`;
    if (d.url) return d.url;
    throw fail('empty', 200, JSON.stringify(j).slice(0, 400), s.key);
  },
  
  async relay(s, prompt, ref){
    const j = await post(RELAY, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ prompt }, ref ? { ref } : {})) }, s.key);
    if (!j.image) throw fail('empty', 200, JSON.stringify(j).slice(0, 400), s.key);
    return j.image;
  },
  
  async fal(s, prompt, ref, seed){
    const model = ref ? s.model : s.model.replace(/\/kontext(\/max)?$/, '/kontext$1/text-to-image');
    const j = await post(`https://fal.run/${model.replace(/^\/+/, '')}`, { method: 'POST', headers: { authorization: `Key ${s.key}`, 'content-type': 'application/json' },
      body: JSON.stringify(Object.assign({ prompt, aspect_ratio: '1:1', output_format: 'jpeg', num_images: 1, sync_mode: true }, ref ? { image_url: ref } : {}, Number.isInteger(seed) ? { seed } : {})) }, s.key);
    const u = ((j.images || [])[0] || {}).url;
    if (!u) throw fail('empty', 200, JSON.stringify(j).slice(0, 400), s.key);
    return u;
  },
};















const geminiish = m => /gemini|nano.?banana/i.test(String(m || ''));
const hash = t => { t = String(t || ''); let h = 2166136261; for (let i = 0; i < t.length; i++){ h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const wayKey = w => 'a' + hash(String(w.base || '').toLowerCase()) + '|m' + hash(String(w.model || ''));
function wayOf(w){ const j = read().ways; return j && typeof j === 'object' ? String(j[wayKey(w)] || '') : ''; }
function rememberWay(w, way){ if (w.chat && !w.remember) return; try { const s = read(), ways = s.ways && typeof s.ways === 'object' ? s.ways : {}; ways[wayKey(w)] = way; const ks = Object.keys(ways); for (const k of ks.slice(0, Math.max(0, ks.length - 40))) delete ways[k]; s.ways = ways; localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
const isPage = body => /^\s*(<!doctype html|<html[\s>])/i.test(String(body || ''));
function waysFor(w, hasRef){
  const list = (isOR(w.base) ? ['openrouter', 'chat'] : geminiish(w.model) ? ['chat', hasRef ? 'edits' : '', 'generations'] : [hasRef ? 'edits' : '', 'generations', 'chat']).filter(Boolean);
  const known = wayOf(w);
  return known && list.includes(known) ? [known].concat(list.filter(x => x !== known)) : list;
}
const auth = (key, json) => Object.assign(json ? { 'content-type': 'application/json' } : {}, String(key || '').trim() ? { authorization: `Bearer ${String(key).trim()}` } : {});


const send = (url, init, key) => timed(url, init, key);
const WAYS = {
  openrouter: (w, words, ref) => send(`${w.base}/images`, { method: 'POST', headers: auth(w.key, true),
    body: JSON.stringify(Object.assign({ model: w.model, prompt: words(!!ref), aspect_ratio: '1:1', n: 1 }, ref ? { input_references: [{ type: 'image_url', image_url: { url: ref } }] } : {})) }, w.sk),
  generations: (w, words) => send(`${w.base}/images/generations`, { method: 'POST', headers: auth(w.key, true),
    body: JSON.stringify(Object.assign({ model: w.model, prompt: words(false), n: 1, size: '1024x1024' }, /^dall-e/i.test(w.model) ? { response_format: 'b64_json' } : {})) }, w.sk),
  edits: (w, words, ref) => { const f = new FormData(); f.append('model', w.model); f.append('prompt', words(true)); f.append('n', '1'); f.append('size', '1024x1024'); f.append('image', dataBlob(ref), 'reference.png');
    return send(`${w.base}/images/edits`, { method: 'POST', headers: auth(w.key, false), body: f }, w.sk); },
  chat: (w, words, ref) => send(`${w.base}/chat/completions`, { method: 'POST', headers: auth(w.key, true),
    body: JSON.stringify(Object.assign({ model: w.model, stream: false, modalities: ['image', 'text'],
      messages: [{ role: 'user', content: ref ? [{ type: 'text', text: words(true) }, { type: 'image_url', image_url: { url: ref } }] : words(false) }] },
      isOR(w.base) ? { image_config: { aspect_ratio: '1:1' } } : {})) }, w.sk),
};


const KEY_WORDS = /API_KEY_INVALID|api key not valid|invalid api key|incorrect api key|invalid.{0,12}token|无效的令牌|令牌.{0,6}(无效|错误)/i;
const MONEY_WORDS = /insufficient|credit|balance|余额|额度不足|quota|key limit|openrouter_key_limit/i;
const SAFETY_WORDS = /safety|moderation|content.?policy|content_filter|blocked|违规|敏感/i;
const NOT_PICTURE = /modalit|output.{0,24}image|image.{0,12}output|(does not|doesn't|not) (support|generate).{0,24}(image|picture)|not an? image (generation )?model|不支持.{0,8}(图|画)/i;
const NOT_THERE = /not.?supported|unsupported|invalid.{0,8}(url|path|endpoint|route)|unknown.{0,12}(url|path|endpoint|route)|no route|not implemented|no available channel|无可用渠道|不支持|未找到|404 page|page not found|cannot (post|get)/i;
function classify(st, body){
  const b = String(body || '');
  if (st === 401 || KEY_WORDS.test(b)) return 'key';
  if (st === 429) return 'busy';
  if (st === 402 || (st === 403 && MONEY_WORDS.test(b))) return 'money';
  if (st === 403) return 'key';
  if (SAFETY_WORDS.test(b)) return 'refused';
  if (NOT_PICTURE.test(b) && st !== 404 && st !== 405) return 'notpicture';
  if (st === 404 || st === 405 || ((st === 400 || st === 422 || st === 501 || st === 503) && NOT_THERE.test(b))) return 'way';
  if (MONEY_WORDS.test(b) && st >= 400 && st < 500) return 'money';
  if (st === 400 || st === 422) return /model|模型/i.test(b) ? 'model' : 'refused';
  return 'other';
}

const DATA_PIC = /data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+/i;
function fromImages(j){
  const d = ((j && j.data) || [])[0] || {};
  if (d.b64_json) return { img: `data:${d.media_type || d.mime_type || 'image/png'};base64,${d.b64_json}` };
  if (d.url) return { img: d.url };
  return { code: 'empty' };
}
function fromChat(j){
  const m = ((((j && j.choices) || [])[0]) || {}).message || {};
  for (const x of Array.isArray(m.images) ? m.images : []){ const u = x && ((x.image_url && x.image_url.url) || (x.imageUrl && x.imageUrl.url) || x.url); if (u) return { img: u }; }
  const parts = Array.isArray(m.content) ? m.content : [];
  for (const p of parts){
    if (!p) continue;
    const u = (p.image_url && (p.image_url.url || p.image_url)) || (p.type === 'output_image' && (p.image_url || p.url)) || '';
    if (typeof u === 'string' && u) return { img: u };
    const d = p.inline_data || p.inlineData; if (d && d.data) return { img: `data:${d.mime_type || d.mimeType || 'image/png'};base64,${d.data}` };
  }
  const text = typeof m.content === 'string' ? m.content : parts.map(p => (p && typeof p.text === 'string') ? p.text : '').join('');
  const dm = text.match(DATA_PIC); if (dm) return { img: dm[0].replace(/\s+/g, '') };
  const md = text.match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/); if (md) return { img: md[1] };
  return { code: text.trim() ? 'text' : 'empty' };
}

async function wire(w, words, ref, stop){
  w = Object.assign({}, w, { sk: [w.key].concat(addrSecrets(w.base)) });
  let last = null, aboutModel = false, n = 0;
  for (const way of waysFor(w, !!ref)){
    if (n++ && stop && stop()) throw fail('moved', 0, '');
    const r = await WAYS[way](w, words, ref);
    if (r.ok){
      
      if (!r.cut && isPage(r.body)){ last = { st: 200, body: r.body }; continue; }
      let j = null; if (!r.cut) try { j = JSON.parse(r.body); } catch { j = null; }
      
      if (!j || typeof j !== 'object') throw fail('garbled', 200, r.body, w.sk);
      const err = j.error && !(j.data && j.data.length) && !(j.choices && j.choices.length) ? j.error : null;
      if (err){ const c = classify(Number(err.code) || Number(err.status) || 400, r.body); throw fail(c === 'way' ? 'noservice' : c, 200, r.body, w.sk); }
      const out = way === 'chat' ? fromChat(j) : fromImages(j);
      if (out.img){ rememberWay(w, way); return out.img; }
      throw fail(out.code, 200, r.body, w.sk);
    }
    const code = classify(r.st, r.body);
    if (code !== 'way') throw fail(code, r.st, r.body, w.sk);
    last = { st: r.st, body: r.body }; if (/model|模型|渠道|channel/i.test(r.body) && !/<html/i.test(r.body)) aboutModel = true;
  }
  throw fail(aboutModel ? 'model' : 'noservice', last ? last.st : 0, last ? last.body : '', w.sk);
}

const PICTURE_NAME = /image|dall-e|flux|kolors|seedream|seededit|banana|imagen|stable-diffusion|sdxl|sd3|midjourney|recraft|cogview|wanx|hidream|ideogram|jimeng|即梦/i;


async function models(){
  const s = settings(), P = provider(s.provider);
  if (P && P.wire){
    const w = wireOf(s); if (!w) throw fail(P.chat ? 'nochat' : 'nokey', 0, '');
    if (isOR(w.base)){
      const j = await post(`${OR_BASE}/models?output_modalities=image`, { headers: auth(w.key, false) }, [w.key].concat(addrSecrets(w.base)));
      return (j.data || []).filter(m => !(m && m.architecture && Array.isArray(m.architecture.output_modalities)) || m.architecture.output_modalities.includes('image')).map(m => String(m.id || '')).filter(Boolean);
    }
    const j = await post(`${w.base}/models`, { headers: auth(w.key, false) }, [w.key].concat(addrSecrets(w.base)));
    const list = Array.isArray(j) ? j : Array.isArray(j && j.data) ? j.data : [];
    return [...new Set(list.map(m => String(typeof m === 'string' ? m : (m && m.id) || '')).filter(n => n && PICTURE_NAME.test(n)))].sort();
  }
  if (!s.key && !(provider(s.provider) || {}).nokey) throw fail('key', 0, '');
  if (s.provider === 'gemini'){
    const j = await post('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': s.key } }, s.key);
    return (j.models || []).map(m => String(m.name || '').replace(/^models\//, '')).filter(n => /image/i.test(n));
  }
  if (s.provider === 'openai'){
    const j = await post('https://api.openai.com/v1/models', { headers: { authorization: `Bearer ${s.key}` } }, s.key);
    return (j.data || []).map(m => m.id).filter(n => /image/i.test(n)).sort();
  }
  if (s.provider === 'relay') return ['agy'];
  
  return ['fal-ai/flux-pro/kontext', 'fal-ai/flux-pro/kontext/max'];
}



function photoId(m, k, cap){
  const t = String((m && m.send_date) || '') + '|' + k + '|' + String(cap || '');
  let h = 2166136261; for (let i = 0; i < t.length; i++){ h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return 'p' + (h >>> 0).toString(36) + '-' + k;
}


const isData = r => !!(r && typeof r.img === 'string' && /^data:image\//.test(r.img));
async function kept(m, k, cap, c){
  c = ctxOf(c); const id = photoId(m, k, cap), key = c.who + '|' + id;
  if (madeHere.has(key)) return madeHere.get(key);
  const R = c.R; if (!R) return null;
  try { const r = await R.get('photo', id); return isData(r) ? r : null; } catch { return null; }
}

const busy = new Map();       
const madeHere = new Map();   
const failedAuto = new Set(); 
const MADE_KEY = 'modu-photo-made';
const everMade = () => { try { return !!localStorage.getItem(MADE_KEY); } catch { return false; } };


function make(m, k, cap, o = {}){
  const c = ctxOf(o.ctx), id = photoId(m, k, cap), key = c.who + '|' + id, R = c.R, h = c.h;
  
  
  
  const b = busy.get(key); if (b && (!moved(b.c) || b.paying)) return b.p;
  let entry = null;
  if (o.auto && failedAuto.has(key)) return Promise.reject(fail('tap', 0, ''));
  const p = (async () => {
    const was = await kept(m, k, cap, c); if (was) return was;
    if (moved(c)) throw fail('moved', 0, '');
    if (o.auto && triedAuto(key)) throw fail('tap', 0, '');
    const s = settings(); if (!ready()) throw fail(s.provider === 'chat' && !chatSvc() ? 'nochat' : 'nokey', 0, '');
    if (o.auto && !autoLeft()) throw fail('daily', 0, '');
    const P = provider(s.provider);
    
    
    let L = await look(c); if (!L){ try { L = await draftLook(c); } catch { L = { text: '', style: '', seed: null }; } }
    
    const ref = P.ref && !noRef(s) ? await reference(h.avatarURL) : null;
    
    const words = r => photoPrompt({ name: h.name, cap, look: L.text, style: L.style, ref: !!r, pron: h.pron.en || '' });
    const prompt = words(!!ref);
    if (moved(c)) throw fail('moved', 0, '');   
    
    
    const W = P.wire ? wireOf(s) : null; if (P.wire && !W) throw fail(P.chat ? 'nochat' : 'nokey', 0, '');
    const sentKey = W ? W.key : s.key;
    
    if (o.auto){ if (!autoLeft() || triedAuto(key)) throw fail(autoLeft() ? 'tap' : 'daily', 0, ''); countAuto(key); }
    if (entry) entry.paying = true;
    const out = W ? await wire(W, words, ref, () => moved(c)) :await CALL[s.provider](s, prompt, ref, P.seed && Number.isInteger(L.seed) ? L.seed : undefined);
    
    
    
    
    const src = /^data:image\//.test(out) ? out : await readPicture(out);
    let img = ''; try { img = await shrink(src, 768); } catch { if (/^data:image\//.test(out)) img = out; }
    if (!/^data:image\//.test(img)) throw fail(/^data:image\//.test(out) ? 'empty' : 'unreadable', 200, '', sentKey);
    const rec = { id, cap: String(cap || ''), msg: String(m.send_date || ''), k, img, provider: s.provider, model: s.model, seed: P.seed ? L.seed : null };
    if (o.keep !== false) {
      madeHere.set(key, rec);
      try { localStorage.setItem(MADE_KEY, '1'); } catch {}
      try { await R.put('photo', rec, { app: 'photo' }); } catch {}
    }
    return rec;
  })();
  entry = { p, c, paying: false }; busy.set(key, entry);
  const done = () => { if (busy.get(key) === entry) busy.delete(key); };
  p.then(done, e => { done(); if (o.auto && !(e && e.code === 'moved')) failedAuto.add(key); });
  return p;
}



const RECENT = 12;
const ASKS = /(发|拍|来)(一张|张|个|几张|点)?(你的)?(照片|自拍|相片|图)|给我(看看|看|拍|发).{0,6}(照片|自拍|相片|样子|图)|(想看|看看)(你的|你)?(照片|自拍|相片|样子)|(照片|自拍)(呢|嘛)|\b(send|show)\b.{0,20}\b(photo|pic|picture|selfie)\b/i;
const asked = text => ASKS.test(String(text || ''));





const CHAT_KINDS = new Set(['chat', 'reach', 'reply-later', 'promise', 'invite']);
function photoRule(ctx){
  if (!ready() || !ctx || !ctx.opts || !CHAT_KINDS.has(ctx.opts.kind)) return '';
  if (ctx.opts.where === 'scene') return '';   
  if (ctx.opts.call) return '';                 
  const M = core(), msgs = (ctx.allMsgs || []).filter(m => m && !m.is_system);
  const last = msgs[msgs.length - 1], herAsk = !!(last && last.is_user && asked(last.mes));
  const his = msgs.filter(m => !m.is_user).slice(-RECENT), recent = M && M.photoTags && his.some(m => M.photoTags(m.mes).photos.length);
  const name = ctx.name || 'you', her = ctx.user || 'her';
  return [
    `You can send ${her} a photo from your phone: write [照片: what it shows, a few plain words] on a line of its own, for example [照片: 楼下便利店的热牛奶] or [照片: 自拍，刚下班]. The app turns it into a real picture of what you wrote. Say 自拍 when you are in it.`,
    `Send one rarely, only when ${name} really would: something in front of you, where you are, or because she asked. Never two in one reply, and most days none.`,
    herAsk ? `She is asking for a photo now: send one if ${name} would, or say in ${name}'s own way why not.` : recent ? `You sent a photo a short while ago: do not send another unless she asks for one.` : '',
  ].filter(Boolean).join('\n');
}
function install(){
  const M = core(); if (!M || typeof M.setContextBlock !== 'function') return false;
  try { M.setContextBlock('photo', { build: photoRule, after: 'closing', priority: 40, budget: 800 }); return true; } catch { return false; }
}
install();

window.ModuPhoto = { version: '0.1', PROVIDERS, provider, settings, save, forget, ready, masked, scrub, autoLeft, photoPrompt, photoRule, asked,
  look, setLook, draftLook, models, photoId, kept, make, install, everMade, isData, bind, devOn, CHAT_KINDS,
  
  chatService, suggestChat, defaultModel, waysFor, classify,
  
  wait, publicHttps };
})();
