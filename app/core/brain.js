


(function(core){
'use strict';
const { store, hostFetch, assemble } = core;





const SERVICES = [
  { id:'openrouter', endpoint:'https://openrouter.ai/api/v1' },
  { id:'deepseek', endpoint:'https://api.deepseek.com/v1' },
  { id:'siliconflow', endpoint:'https://api.siliconflow.cn/v1' },
];





function normEndpoint(u){
  let s = String(u || '').trim();
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = (/^(localhost|127\.|\[::1\])/i.test(s) ? 'http://' : 'https://') + s;
  s = s.replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/\/(chat\/completions|completions|models)$/i, '').replace(/\/+$/, '');
  let url; try { url = new URL(s); } catch { return s; }
  const path = url.pathname.replace(/\/+$/, '');
  if (/^(www\.)?openrouter\.ai$/i.test(url.host) && /^(|\/v1|\/api|\/api\/v1)$/i.test(path)) return 'https://openrouter.ai/api/v1';
  return url.origin + (path || '/v1');   
}

function serviceOf(endpoint){
  const e = normEndpoint(endpoint); if (!e) return '';
  const s = SERVICES.find(x => x.endpoint === e);
  return s ? s.id : 'own';
}




const ERR_TEXT = { model:'模型名可能不对', long:'要发的内容太长，这个模型装不下', key:'API key 不对', denied:'模型服务拒绝了这个请求',
  credit:'模型服务那边没有余额了，或者 key 的额度用完了', policy:'OpenRouter 的隐私设置不让用这个模型', address:'地址不对', nolist:'这个服务没有给出模型列表', busy:'太频繁了，模型服务在限流', server:'模型服务那边出了问题',
  net:'连不上模型服务', thought:'模型只想了没说话', filtered:'模型服务把这次回复拦下了', empty:'模型服务的回复里没有文字',
  noaddress:'还没有设置模型', other:'模型服务回了一个错误',
  
  
  notmodel:'这个地址有回应，但不是模型服务' };
function modelError(code, status, detail){
  const e = new Error(ERR_TEXT[code] || ERR_TEXT.other); e.code = ERR_TEXT[code] ? code : 'other'; e.status = status || 0; e.detail = String(detail || '').slice(0, 4000);
  return e;
}




function codeOf(status, body, list){
  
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




function replyText(j){
  const c = j && Array.isArray(j.choices) && j.choices[0], m = c && c.message, why = c && c.finish_reason;
  const text = m && (typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(p => (p && typeof p.text === 'string') ? p.text : '').join('') : null);
  const thought = !!(m && (String(m.reasoning || m.reasoning_content || '').trim() || (Array.isArray(m.reasoning_details) && m.reasoning_details.length)));
  if (typeof text === 'string' && (text.trim() || (why !== 'length' && why !== 'content_filter'))) return { text: text.trim(), cut: why === 'length' };
  return { why: why === 'content_filter' ? 'filtered' : thought || why === 'length' ? 'thought' : 'empty', cut: why === 'length' };
}

function scrub(detail, settings){
  let d = String(detail || '');
  for (const k of [settings && settings.key, settings && settings.token]) { const v = String(k || '').trim(); if (v.length >= 4) d = d.split(v).join('***'); }
  return d;
}



















async function callModel(settings, messages, extra={}){
  try { return await askModel(settings, messages, extra); }
  catch(e){
    if (e && e.code) { try { core.emit('modelerror', { code: e.code, status: e.status || 0, own: !!extra.own, at: Date.now() }); } catch {} }
    throw e;
  }
}
async function askModel(settings, messages, extra){
  const endpoint = String(settings.endpoint || '').trim().replace(/\/+$/, ''), model = String(settings.model || '').trim();   
  if (!endpoint) throw modelError('noaddress');
  let noThinking = !!extra.whole && /deepseek/i.test(model);
  const ask = async max => {
    let r;
    try { r = await hostFetch(endpoint + '/chat/completions', { method:'POST', headers: headersFor(settings, true), body: JSON.stringify(Object.assign({ model, messages, stream:false, max_tokens: max }, extra.user ? { user: String(extra.user) } : {}, noThinking ? { reasoning_effort: 'none' } : {})) }); }
    catch(e){ throw modelError('net', 0, scrub((e && e.message) || e, settings)); }
    if (noThinking && (r.status === 400 || r.status === 422)) { noThinking = false; return ask(max); }
    const body = scrub(await r.text().catch(() => ''), settings);
    if (!r.ok) throw modelError(codeOf(r.status, body), r.status, `HTTP ${r.status} ${body}`);
    let j; try { j = JSON.parse(body); } catch { throw modelError('notmodel', r.status, `HTTP ${r.status} ${body}`); }   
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




async function listModels(settings){
  const endpoint = String(settings.endpoint || '').trim().replace(/\/+$/, '');   
  if (!endpoint) throw modelError('noaddress');
  let r;
  try { r = await hostFetch(endpoint + '/models', { method:'GET', headers: headersFor(settings, false) }); }
  catch(e){ throw modelError('net', 0, scrub((e && e.message) || e, settings)); }
  const body = scrub(await r.text().catch(() => ''), settings);
  if (!r.ok) throw modelError(codeOf(r.status, body, true), r.status, `HTTP ${r.status} ${body}`);
  let j; try { j = JSON.parse(body); } catch { throw modelError('notmodel', r.status, `HTTP ${r.status} ${body}`); }
  const list = Array.isArray(j) ? j : Array.isArray(j && j.data) ? j.data : Array.isArray(j && j.models) ? j.models : null;
  if (!list) throw modelError('nolist', r.status, `HTTP ${r.status} ${body}`);
  const per = v => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) && n >= 0 ? Math.round(n * 1e9) / 1e3 : null; };   
  const seen = new Set(), out = [];
  for (const m of list){
    const id = String(typeof m === 'string' ? m : (m && (m.id || m.model || m.name)) || '').trim();
    if (!id || seen.has(id)) continue; seen.add(id);
    const p = m && m.pricing, pin = p ? per(p.prompt) : null, pout = p ? per(p.completion) : null;
    const price = pin == null || pout == null ? null : { in: pin, out: pout };
    
    
    const mods = m && m.architecture && Array.isArray(m.architecture.input_modalities) ? m.architecture.input_modalities : null;
    const takes = mods ? [...new Set(mods.map(x => String(x || '').trim().toLowerCase()).filter(Boolean))] : null;
    out.push({ id, name: String((m && m.name) || id), price, free: !!price && price.in === 0 && price.out === 0, context: Number(m && m.context_length) || 0, takes });
  }
  return out;
}


const heardCheck = (msgs, settings) => (core.calls && core.calls.note ? core.calls.note('check', msgs, { settings }) : x => x);


async function testConnection(settings){ const msgs = [{ role:'user', content:'Reply with the single word: ok' }]; return heardCheck(msgs, settings)(await callModel(settings, msgs, { max_tokens: 600, own: true })); }






async function checkCardArrived(settings){
  if (!store.name) return { ok:false, name:false, whole:false, lines:0, chars:0, reply:'', noCompanion:true };
  const code = 'MODU-' + Math.random().toString(36).slice(2, 7).toUpperCase();
  const first = (assemble({ emotion:false, bubbles:false, window:2 })[0] || { content:'' }).content;
  const sys = first + `\n\n(Connection check, not part of the story: the code word is ${code}.)`;
  const msgs = [
    { role:'system', content: sys },
    { role:'user', content:'Out of character, for a connection check: reply with only your name and the code word from the very end of your instructions, separated by one space.' },
  ];
  const reply = heardCheck(msgs, settings)(await callModel(settings, msgs, { max_tokens: 600, own: true }));   
  const norm = t => String(t || '').toLowerCase().replace(/\s+/g, '');
  const name = norm(reply).includes(norm(store.name)), whole = reply.toUpperCase().includes(code);
  return { ok: name && whole, name, whole, lines: sys.split('\n').length, chars: sys.length, reply: reply.slice(0, 200) };
}

Object.assign(core, { callModel, testConnection, checkCardArrived, listModels, normEndpoint, serviceOf, MODEL_SERVICES: SERVICES, modelError });
})(globalThis[Symbol.for('modu.core')]);
