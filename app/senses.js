














(function(){
'use strict';

const KEY = 'modu-senses';
const core = () => window.ModuCore;


let memPrefs = null;
function read(){
  if (memPrefs) return JSON.parse(JSON.stringify(memPrefs));
  try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.v === 1 && j.models && typeof j.models === 'object') return Object.assign({ told: {} }, j); } catch {}
  return { v: 1, models: {}, told: {} };
}
function write(p){ try { localStorage.setItem(KEY, JSON.stringify(p)); memPrefs = null; } catch { memPrefs = JSON.parse(JSON.stringify(p)); } }


const settingsNow = s => s || (core() && core().loadSettings ? core().loadSettings() : {}) || {};
const hostOf = u => { try { return new URL(String(u || '')).host.toLowerCase(); } catch { return ''; } };

function svcOf(s){
  s = s || {};
  if (s.provider === 'local') return 'local';
  const M = core(), named = s.service && s.service !== 'own' ? String(s.service) : M && M.serviceOf ? M.serviceOf(s.endpoint) : '';
  return named && named !== 'own' ? named : hostOf(s.endpoint) || 'own';
}
const modelOf = s => String((s && s.model) || '').trim();

const rowKey = s => svcOf(s) + '|' + modelOf(s);



const SEES = /(?:^|[\/\-_.:\s])(?:vl|vision|omni)(?:$|[\/\-_.:\s\d])|-vl\b|glm-4(?:\.\d+)?v|\b4o\b|gpt-4o|gpt-4\.1|gpt-5|gemini|claude|pixtral|llava|qwen[\w.-]*vl|kimi[\w.-]*vl|llama-3\.2[\w.-]*vision|grok[\w.-]*vision/i;

const TEXT_ONLY = [{ svc: 'deepseek', re: /^deepseek-(?:chat|reasoner)$/i }];
function guess(model, svc){
  const m = String(model || '').trim(); if (!m) return null;
  if (TEXT_ONLY.some(t => t.svc === svc && t.re.test(m))) return { see: 'no', by: 'name' };
  if (SEES.test(m)) return { see: 'maybe', by: 'name' };
  return null;
}



function mindOf(){
  const M = core(), D = M && M.door;
  
  
  if (M && !('messageParts' in M && M.messageParts)) return { takes: false, host: '', core: true };
  if (!D || typeof D.outside !== 'function' || !D.outside()) return null;
  let host = ''; try { const c = typeof D.config === 'function' ? D.config(M.currentId) : null; host = hostOf(c && c.url) || String((c && c.mind) || ''); } catch {}
  return { takes: false, host };
}



function see(s){
  s = settingsNow(s);
  const mind = mindOf();
  if (mind) return { state: 'no', by: 'mind', model: modelOf(s), svc: svcOf(s), auto: 0, mind };
  const model = modelOf(s), svc = svcOf(s);
  if (!model || (s.provider !== 'local' && !String(s.endpoint || '').trim())) return { state: 'nomodel', by: '', model, svc, auto: 0 };
  const row = read().models[rowKey(s)];
  if (row && ['yes', 'no', 'maybe', 'unknown'].includes(row.see) && row.by) return { state: row.see, by: row.by, model, svc, auto: Number(row.auto) || 0 };
  const g = guess(model, svc);
  return { state: g ? g.see : 'unknown', by: g ? g.by : '', model, svc, auto: Number(row && row.auto) || 0 };
}
function remember(s, row){
  s = settingsNow(s); if (!modelOf(s)) return null;
  const p = read(), k = rowKey(s), was = p.models[k] || {};
  p.models[k] = Object.assign({}, was, row || {}, { at: Date.now() });
  write(p);
  return p.models[k];
}

const guessed = v => v.state === 'unknown' || v.by === 'name';
const needsTest = s => { const v = see(s); return !v.mind && v.state !== 'nomodel' && guessed(v) && !v.auto; };



async function learn(s){
  s = settingsNow(s); const M = core();
  if (!M || typeof M.listModels !== 'function' || !modelOf(s) || mindOf()) return null;
  let list; try { list = await M.listModels(s); } catch { return null; }
  const m = (list || []).find(x => x && x.id === modelOf(s));
  if (!m || !Array.isArray(m.takes)) return null;
  const row = { see: m.takes.includes('image') ? 'yes' : 'no', by: 'list' };
  remember(s, row);
  return row;
}


const COLOURS = [
  { id: 'red', css: '#d22', words: ['red', '红'] },
  { id: 'blue', css: '#1f4fd8', words: ['blue', '蓝'] },
  { id: 'green', css: '#139b3c', words: ['green', '绿'] },
  { id: 'yellow', css: '#e8b800', words: ['yellow', '黄'] },
];

const ZH_DIGIT = { '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
const QUESTION = 'What number is in the picture, and what colour is it? Answer with the number and the colour only, like: 7 red';

function pick(){ return { digit: 2 + Math.floor(Math.random() * 8), colour: COLOURS[Math.floor(Math.random() * COLOURS.length)].id }; }
function draw(p){
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = (COLOURS.find(x => x.id === p.colour) || COLOURS[0]).css;
  g.font = 'bold 52px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(p.digit), 32, 35);
  return c.toDataURL('image/png');
}


function judge(answer, p){
  const t = String(answer || '').toLowerCase();
  const digits = new Set([...(t.match(/\d/g) || []).map(Number), ...[...t].filter(ch => ch in ZH_DIGIT).map(ch => ZH_DIGIT[ch])]);
  const colours = COLOURS.filter(c => c.words.some(w => t.includes(w))).map(c => c.id);
  return digits.has(p.digit) && digits.size === 1 && colours.length === 1 && colours[0] === p.colour;
}

const refusesPictures = e => !!(e && [400, 404, 415, 422].includes(Number(e.status)) && /image|vision|multi-?modal|modalit|image_url|picture|图片|图像/i.test(String(e.detail || '') + ' ' + String(e.message || '')));
const TEST_WAIT_MS = 25000;


async function test(s, o = {}){
  s = settingsNow(s); const M = core();
  if (mindOf()) return { ok: false, state: 'no', why: 'mind', by: 'test' };   
  if (!modelOf(s) || !M || typeof M.callModel !== 'function') return { ok: false, state: 'unknown', why: 'nomodel', by: 'test' };
  if (o.auto) remember(s, { auto: Date.now(), see: see(s).state === 'nomodel' ? 'unknown' : see(s).state, by: see(s).by || '' });
  const p = pick(), url = draw(p);
  const msgs = [{ role: 'user', content: [{ type: 'text', text: QUESTION }, { type: 'image_url', image_url: { url } }] }];
  const heard = M.calls && typeof M.calls.note === 'function' ? M.calls.note('see-test', msgs, { settings: s }) : (x => x);
  let answer, err = null, timer;
  try {
    answer = heard(await Promise.race([M.callModel(s, msgs, { max_tokens: 600, own: true }),
      new Promise((res, rej) => { timer = setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'timeout' })), Number(o.wait) || TEST_WAIT_MS); })]));
  } catch (e) { err = e; } finally { clearTimeout(timer); }
  let out;
  if (err && refusesPictures(err)) out = { ok: false, state: 'no', why: 'refused', by: 'test', detail: String(err.detail || '').slice(0, 600) };
  else if (err) out = { ok: false, state: 'unknown', why: String(err.code || 'other'), by: 'test', status: Number(err.status) || 0, detail: String(err.detail || err.message || '').slice(0, 600) };
  else out = judge(answer, p) ? { ok: true, state: 'yes', why: 'yes', by: 'test' } : { ok: false, state: 'no', why: 'wrong', by: 'test', answer: String(answer || '').slice(0, 200) };
  
  if (out.state !== 'unknown') remember(s, { see: out.state, by: 'test' });
  return out;
}


async function preflight(s, o = {}){
  s = settingsNow(s);
  let v = see(s);
  if (v.mind || v.state === 'nomodel' || !guessed(v)) return v;
  if (svcOf(s) === 'openrouter' && !v.auto){ await learn(s); v = see(s); if (!guessed(v)) return v; }
  if (v.auto) return v;
  if (typeof o.testing === 'function') { try { o.testing(v); } catch {} }
  await test(s, { auto: true, wait: o.wait });
  return see(s);
}



function where(s){
  s = settingsNow(s); const v = see(s);
  if (v.mind) return { dest: 'mind', place: 'mind:' + (v.mind.host || 'mind'), svc: '', host: v.mind.host };
  if (v.state !== 'yes') return { dest: 'phone', place: 'phone', svc: v.svc };
  return { dest: 'chat', place: 'chat:' + v.svc, svc: v.svc, router: v.svc === 'openrouter' || v.svc === 'siliconflow' };
}
const told = place => !!(read().told || {})[String(place || '')];
function markTold(place){ const p = read(); p.told = Object.assign({}, p.told, { [String(place || '')]: Date.now() }); write(p); }


function install(){
  const M = core(); if (!M || typeof M.on !== 'function') return false;
  M.on((ev, d) => { if (ev === 'pictures' && d && d.why === 'image') remember(null, { see: 'no', by: 'use' }); });
  return true;
}
install();

window.ModuSenses = { version: '0.1', see, test, preflight, learn, remember, where, told, markTold, needsTest, guess, judge, pick, rowKey, svcOf, COLOURS, QUESTION };
})();
