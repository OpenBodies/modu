


(function(core){
'use strict';
const { emit, store, msgDate, tidyCJK, parseReply, appendToChat, writeChat, refreshLife, publishPersona,
  publish, setPhase, buildContext, callModel } = core;



core.lastContext = null;   
async function send(text, settings, opts={}){
  
  
  const userName = (store.meta && store.meta.user_name) || 'You';
  const chat = boundChat();   
  
  const give = chat && chat.hold ? chat.hold() : () => {};
  
  
  if (core.door) await core.door.ready();   
  const door = core.door, out = !!(door && door.outside());
  if (out) give();   
  let blocked = null;
  if (out){ try { await door.resend(); } catch(e){ blocked = e; } }   
  
  const quoted = opts.quote ? quoteOf(opts.quote, chat && !chat.live() ? await chat.msgs() : store.msgs) : null;
  const mine = { name:userName, is_user:true, is_name:true, send_date: +core.now(), mes:text };   
  if (opts.later) mine.extra = { modu_asleep: mine.send_date };
  if (quoted) mine.extra = Object.assign({}, mine.extra, { modu_quote: quoted });
  markWhere(mine, opts.where);   
  
  
  { const p = picMark(opts.pic); if (p) mine.extra = Object.assign({}, mine.extra, { modu_pic: p }); }
  
  
  const scene = whereOf(mine) === 'scene', again = !scene && (opts.again === true || typeof opts.again === 'function');
  
  if (out){ mine.extra = Object.assign({}, mine.extra, { modu_turn: door.turnId(mine.send_date), modu_try: 1, modu_sending: mine.send_date }); fly(chat, mine.extra.modu_turn); }
  await appendToChat(mine, { to: chat }); if (here(chat)){ emit('message', mine);
  publish({ type:'turn', speaker:'user', name:userName, text }); }
  
  
  
  if (opts.later){
    const theirs = { name: chat ? chat.name : store.name, is_user:false, is_name:true, send_date: mine.send_date, mes:'', extra:{ modu_emotion:'neutral', modu_emotion_from:'none', modu_no_reply:'asleep' } };
    give(); if (here(chat)) emit('deferred', mine); core.updatePresence(); publishPersona();   
    return theirs;
  }
  setPhase('thinking', chat); apps(chat, 1);   
  
  
  const pics = photoTurn([], null);
  try {
    if (blocked) throw blocked;
    
    const own = async () => {
      let line = false, ctx;
      
      const build = pics => buildContext(Object.assign({ window: opts.window, inner: opts.inner, noReply: opts.noReply, next: opts.next, promise: opts.promise, call: opts.call, actions: opts.actions, settings, kind: 'chat' }, scene ? { where: 'scene' } : {}, line ? { again: true } : {}, pics ? { pictures: true } : {}));
      try {
        await refreshLife();   
        
        
        { const o = Object.assign({ window: opts.window }, chat ? { for: chat } : {}); if (core.partsDue && core.partsDue(store.msgs, o).length) await core.partsReady(store.msgs, o); }
        
        line = again && here(chat);
        ctx = build(!!opts.pictures);
        
        
        Object.assign(pics, photoTurn(store.msgs, ctx, { on: !!opts.pictures, words: opts.picsWhy }));
      } finally { give(); }   
      core.lastContext = { size: ctx.size, report: ctx.report, memory: ctx.memory, life: ctx.life, events: ctx.events, known: ctx.known, skipped: !!ctx.skipped, at: Date.now() };
      
      
      
      { const m = moved(chat); if (m) throw m; }
      const extra = () => Object.assign({ own: true }, ctx.skipped ? { user: core.currentId || store.name } : {});
      
      
      const ask = async (c, retry) => { { const m = moved(chat); if (m) throw m; } const heard = core.calls ? core.calls.note(retry ? 'retry' : 'chat', c.messages, retry ? { settings } : { turn: true, settings }) : (x => x); return heard(await callModel(settings, c.messages, extra())); };
      const said = await askPics(pics, { chat, mine, at: mine.send_date, ctx, ask, rebuild: () => build(false) });
      if (line && typeof opts.again === 'function'){ try { opts.again(); } catch(e){ console.error(e); } }   
      return said;
    };
    if (out) core.lastContext = { skipped: true, at: Date.now() };   
    const raw = door ? await door.turn(() => chatTurn(mine, opts), own, chat ? { for: chat } : undefined) : await own();
    return await answered(mine, text, raw, out, chat, pics);
  } catch(e){
    
    
    mine.extra = Object.assign({}, mine.extra, { modu_unsent: Date.now() });
    if (out) gaveUp(mine, e);
    if (chat) await chat.put(mine); else await writeChat();   
    
    
    if (e && e.code === 'moved' && e.lease) return { name: chat ? chat.name : store.name, is_user:false, is_name:true, send_date: +core.now(), mes:'', extra:{ modu_emotion:'neutral', modu_emotion_from:'none', modu_no_reply:'moved' } };
    throw e;
  } finally { give(); if (out) land(chat, mine.extra && mine.extra.modu_turn); apps(chat, -1); settle(chat); publishPersona(); }
}

const moved = H => core.requestMoved ? core.requestMoved({ for: H }) : null;




const picEvent = mine => !String(mine.mes == null ? '' : mine.mes).trim() && mine.extra && mine.extra.modu_pic ? { app: 'chat', by: 'her', what: '她发了一张照片' } : null;
const chatTurn = (mine, opts = {}) => Object.assign({ id: mine.extra && mine.extra.modu_turn, from: 'chat', text: String(mine.mes == null ? '' : mine.mes), event: picEvent(mine),
  want: { tags: [], inner: !!opts.inner }, phone: { screen: 'chat' }, atMs: mine.send_date, try: (mine.extra && Number(mine.extra.modu_try)) || 1 },
  
  whereOf(mine) !== 'chat' ? { where: whereOf(mine) } : {},
  
  mine.extra && mine.extra.modu_quote ? { quote: Object.assign({ who: mine.extra.modu_quote.who, text: mine.extra.modu_quote.text }, mine.extra.modu_quote.gone ? { gone: mine.extra.modu_quote.gone } : {}) } : {});




function quoteOf(q, msgs){
  if (!q || typeof q !== 'object') return null;
  const text = String(q.text == null ? '' : q.text).replace(/\s+/g, ' ').trim().slice(0, 200); if (!text) return null;
  const id = typeof q.id === 'string' && /^[a-z0-9]{1,40}$/i.test(q.id) ? q.id : '';
  if (!id) return null;
  const who = q.who === 'her' ? 'her' : 'him';
  const m = [].concat(msgs || []).find(x => x && x.extra && x.extra.modu_id === id && !!x.is_user === (who === 'her'));
  if (!m || !m.mes || (m.extra && (m.extra.modu_recalled || m.extra.modu_deleted))) return null;
  
  const changed = Math.max(Number(m.extra.modu_edited) || 0, Number(m.extra.modu_changed) || 0, Number(m.extra.modu_regenerated) || 0);
  if (changed && changed >= (Number(q.taken) || 0)) return null;
  return { who, text, id };
}





const flying = new Map(), appTurns = new Map();
const whoKey = H => String(H && H.id != null ? H.id : (core.currentId || ''));
function fly(H, t){ if (!t) return; const k = whoKey(H); if (!flying.has(k)) flying.set(k, new Set()); flying.get(k).add(String(t)); }
function land(H, t){ const k = whoKey(H), s = flying.get(k); if (!s) return; s.delete(String(t)); if (!s.size) flying.delete(k); }
function apps(H, d){ const k = whoKey(H), n = (appTurns.get(k) || 0) + d; if (n > 0) appTurns.set(k, n); else appTurns.delete(k); }
const onWay = H => { const k = whoKey(H); return !!(flying.get(k) && flying.get(k).size) || (appTurns.get(k) || 0) > 0 || !!(core.regenerating && core.regenerating(k)); };
function settle(H){ if (!onWay(H)) setPhase('idle', H); }
core.settlePhase = settle;

core.turnOnWay = id => !!id && [...flying.values()].some(s => s.has(String(id)));


function gaveUp(mine, e){
  delete mine.extra.modu_sending;
  if (e && e.retry === false) mine.extra.modu_door_failed = { code: String(e.code || 'internal'), at: +core.now() };
}







async function answered(mine, text, raw, out, chat = null, pics = null){
    const live = here(chat);
    
    let carried = false;
    if (out){ if (mine.extra && (mine.extra.modu_unsent || mine.extra.modu_sending)){ delete mine.extra.modu_unsent; delete mine.extra.modu_sending; carried = true; } if (carried && chat) await chat.put(mine); }
    else if (chat) carried = (await chat.update(m => m.extra && m.extra.modu_unsent, m => { delete m.extra.modu_unsent; })) > 0;
    else for (const m of store.msgs) if (m.extra && m.extra.modu_unsent){ delete m.extra.modu_unsent; carried = true; }
    const r = parseReply(raw);
    const said = tidyCJK(r.text), emotion = r.emotion;
    
    
    
    if (!out && pics){
      await answeredPics(chat, mine, pics, r);
    }
    const theirs = { name: chat ? chat.name : store.name, is_user:false, is_name:true, send_date: +core.now(), mes: said, extra:{ modu_emotion: emotion, modu_emotion_from: r.labelled ? 'model' : 'none' } };
    const where = whereOf(mine); markWhere(theirs, where);   
    if (r.inner) theirs.extra.modu_inner = tidyCJK(r.inner);
    
    
    
    if (live && r.state.length && core.state) { try { const s0 = (core.state.fromTag && core.state.fromTag(r.state[0].raw)) || r.state[0]; await core.state.nudge(s0.key, s0.delta, s0.why, { writer:'model', turn: mine.send_date }); } catch(e){ console.error(e); } }
    
    
    else if (!live && chat && !chat.gone() && r.state.length && !out){ try { await chat.jobs.add({ id: ('state-' + mine.send_date).slice(0, 64), owner: 'core', kind: 'state-tag', at: +core.now(), payload: { raw: String(r.state[0].raw || ''), key: r.state[0].key, delta: r.state[0].delta, why: r.state[0].why, turn: mine.send_date } }); } catch(e){ console.error(e); } }
    if (r.promises.length) theirs.extra.modu_promises = r.promises.slice(0, 3);
    if (r.nextContact != null) theirs.extra.modu_next_contact = r.nextContact;
    
    
    
    if (r.noReply || !said){
      theirs.extra.modu_no_reply = r.noReply ? 'model' : 'empty';
      
      if (out){ mine.extra = Object.assign({}, mine.extra, { modu_read: theirs.send_date }); carried = true; if (chat) await chat.put(mine); }
      if (carried && !chat) await writeChat();
      if (live) emit('noreply', theirs);
      return theirs;
    }
    if (live) setPhase('speaking', chat);
    await appendToChat(theirs, { to: chat });
    if (here(chat)){ emit('message', theirs); publish({ type:'turn', speaker:'companion', name: theirs.name, text: said, emotion }); }
    else if (core.reach && core.reach.bookFor){ try { await core.reach.bookFor(chat, theirs, mine); } catch(e){ console.error(e); } }   
    
    
    if (core.memorySource) core.memorySource.tell(Object.assign(chat ? { companion: { id: chat.id, name: chat.name } } : {}, { kind:'chat', msgs: [{ who:'her', text, at: mine.send_date, where, id: idOf(mine) }, { who:'him', text: said, at: theirs.send_date, where, id: idOf(theirs) }] }));
    return theirs;
}

const openPic = m => !!(m && m.is_user && m.extra && m.extra.modu_pic && Array.isArray(m.extra.modu_pic.ids) && !m.extra.modu_pic.done);


async function markPics(chat, mine, pred, patch){
  const hit = [];
  
  const fix = m => { const p = m.extra.modu_pic, q = Object.assign({}, p, patch(p, m)); for (const k of Object.keys(q)) if (q[k] === undefined) delete q[k]; m.extra = Object.assign({}, m.extra, { modu_pic: q }); hit.push(m); };
  try {
    if (chat) await chat.update(pred, fix);
    else { for (const m of store.msgs) if (pred(m)) fix(m); if (hit.length) await writeChat(); }
  } catch(x){ console.error(x); }
  if (!hit.includes(mine) && pred(mine)){ fix(mine); hit.pop(); }   
  return hit;
}




const PIC_WHY = ['cannot', 'untried', 'nomodel', 'left', 'later', 'refused', 'untold'];
const isPicMsg = m => !!(m && m.is_user && m.extra && m.extra.modu_pic && Array.isArray(m.extra.modu_pic.ids));

const meant = p => !!(p && (p.seen === 'model' || p.again));





function photoTurn(msgs, built, o = {}){
  const dates = new Set(); let n = 0;
  const take = m => { if (openPic(m) && !dates.has(m.send_date)){ dates.add(m.send_date); if (meant(m.extra.modu_pic)) n++; } };
  for (const m of core.herTurn ? core.herTurn(msgs || []) : []) take(m);
  for (const m of msgs || []) if (openPic(m) && m.extra.modu_pic.again) take(m);
  return { dates, meant: n, pictured: new Set((built && built.pictured) || []), refused: new Set(), againNow: new Set(), why: '', on: !!o.on, words: PIC_WHY.includes(o.words) ? o.words : '', wake: !!o.wake };
}






async function askPics(pics, o){
  try { return await o.ask(o.ctx, false); }
  catch(e){
    const why = pics && pics.on ? pictureRefusal(e) : '';
    if (!why) throw e;
    if (pics.pictured.size){
      pics.refused = new Set(pics.pictured); pics.why = why === 'content' ? 'refused' : 'no';
      const t = +core.now();
      await markPics(o.chat, o.mine, m => openPic(m) && pics.refused.has(m.send_date), (p, m) => pics.why === 'refused' ? { seen: 'refused', why: 'refused', done: t, again: undefined }
        : pics.wake && !p.again ? (pics.againNow.add(m.send_date), { seen: 'no', why: 'cannot', again: t }) : { seen: 'no', why: 'cannot' });
    }
    emit('pictures', { contact: (o.chat && o.chat.id) || core.currentId || '', at: o.at, why, code: String(e.code || ''), status: Number(e.status) || 0 });
    { const m = moved(o.chat); if (m) throw m; }
    if (!here(o.chat)) throw e;
    const give2 = o.chat && o.chat.hold ? o.chat.hold() : () => {};
    let ctx; try { ctx = o.rebuild(); pics.pictured = new Set(ctx.pictured || []); } finally { give2(); }
    { const m = moved(o.chat); if (m) throw m; }
    return await o.ask(ctx, true);
  }
}


async function answeredPics(chat, mine, pics, r){
  const ids = await settlePics(chat, mine, pics);
  if (ids.length) emit('seen', { contact: (chat && chat.id) || core.currentId || '', at: mine ? mine.send_date : +core.now(), ids, seen: ((r && r.seen) || []).slice(0, 8) });
  return ids;
}









async function settlePics(chat, mine, pics){
  if (!pics || (!pics.dates.size && !pics.pictured.size)) return [];
  const at = +core.now();
  
  const missed = (p, why) => pics.wake && !p.again ? { seen: 'no', why, again: at } : { seen: 'no', why, done: at, again: undefined };
  const markOf = (p, m) => pics.pictured.has(m.send_date) ? { seen: 'model', why: '', done: at, again: undefined }
    : pics.refused.has(m.send_date) ? (pics.why === 'refused' ? { seen: 'refused', why: 'refused', done: at, again: undefined }
      : pics.againNow.has(m.send_date) ? { seen: 'no', why: 'cannot' } : { seen: 'no', why: 'cannot', done: at, again: undefined })
    : !meant(p) ? (['refused', 'nomind'].includes(p.seen) ? { seen: p.seen, done: at, again: undefined } : { seen: 'no', why: PIC_WHY.includes(p.why) ? p.why : 'cannot', done: at, again: undefined })
    : missed(p, pics.on ? 'left' : pics.words || 'untried');
  const late = m => isPicMsg(m) && pics.pictured.has(m.send_date) && !!m.extra.modu_pic.done && m.extra.modu_pic.seen !== 'model';
  const hit = await markPics(chat, mine, m => (openPic(m) && pics.dates.has(m.send_date)) || late(m), (p, m) => markOf(p, m));
  const seen = new Set(), ids = [];
  for (const m of hit) if (!seen.has(m.send_date) && pics.pictured.has(m.send_date)){ seen.add(m.send_date); ids.push(...m.extra.modu_pic.ids); }
  if (hit.length) emit('settled', { contact: (chat && chat.id) || core.currentId || '', at, photos: hit.map(m => { const p = m.extra.modu_pic; return { at: m.send_date, ids: p.ids.slice(), seen: p.seen, why: p.why || '' }; }) });
  return ids;
}

const PIC_SEEN = ['model', 'eyes', 'mind', 'no', 'refused', 'late', 'nomind'];
function picMark(p){
  if (!p || typeof p !== 'object' || !Array.isArray(p.ids)) return null;
  const ids = p.ids.map(String).filter(x => /^[A-Za-z0-9_-]{1,64}$/.test(x)).slice(0, 4);
  if (!ids.length) return null;
  return Object.assign({ n: ids.length, ids, seen: PIC_SEEN.includes(p.seen) ? p.seen : 'no' }, PIC_WHY.includes(p.why) ? { why: p.why } : {});
}


function pictureRefusal(e){
  if (!e || !e.code) return '';
  const d = String(e.detail || '') + ' ' + String(e.message || ''), st = Number(e.status) || 0;
  if (e.code === 'filtered' || ([400, 403, 422].includes(st) && /safety|moderat|content[_ ]?(?:policy|filter)|inappropriate|blocked|违规|敏感/i.test(d))) return 'content';
  if ([400, 404, 415, 422].includes(st) && /image|vision|multi-?modal|modalit|image_url|picture|图片|图像/i.test(d)) return 'image';
  return '';
}


const boundChat = () => core.companionOf ? core.companionOf() : null, here = c => !c || c.live();
const idOf = m => (m && m.extra && typeof m.extra.modu_id === 'string' && m.extra.modu_id) || '';   
const whereOf = m => core.logs ? core.logs.where(m) : 'chat';
function markWhere(m, w){ const v = core.logs ? core.logs.mark(w) : ''; if (v) m.extra = Object.assign({}, m.extra, { [core.logs.WHERE_KEY]: v }); }





async function resendTurns(){
  const door = core.door; if (!door || !door.outside()) return 0;
  let n = 0; const chat = boundChat();   
  const due = m => m && m.is_user && m.extra && m.extra.modu_turn && (m.extra.modu_unsent || m.extra.modu_sending) && !m.extra.modu_door_failed && !core.turnOnWay(m.extra.modu_turn);
  const msgs = store.msgs;
  for (const mine of msgs.filter(due)){
    
    
    
    if (chat && !chat.same()) break;
    if (!msgs.includes(mine) || !due(mine) || !mine.mes || mine.extra.modu_recalled || mine.extra.modu_deleted) continue;
    mine.extra.modu_try = (Number(mine.extra.modu_try) || 1) + 1;
    fly(chat, mine.extra.modu_turn);
    try {
      const raw = await door.turn(chatTurn(mine), null, chat ? { for: chat } : undefined);   
      await answered(mine, String(mine.mes == null ? '' : mine.mes), raw, true, chat);
      n++;
    } catch(e){
      mine.extra.modu_unsent = mine.extra.modu_unsent || Date.now(); gaveUp(mine, e);
      if (chat) await chat.put(mine); else await writeChat();
      if (e && e.retry === false) continue;
      throw e;
    } finally { land(chat, mine.extra.modu_turn); if (chat) settle(chat); }   
  }
  return n;
}













async function turn(told, opts = {}){
  const settings = opts.settings || core.loadSettings();
  
  
  
  const H = opts.for && typeof opts.for.same === 'function' ? opts.for : boundChat(), give = H && H.hold ? H.hold() : () => {};
  setPhase('thinking', H); apps(H, 1);
  try {
    
    const own = async () => {
      let built;
      try { await refreshLife(); built = buildContext({ settings, inner: !!opts.inner, kind: 'app' }); }   
      finally { give(); }
      const extra = String(told == null ? '' : told).trim();
      
      const call = (globalThis.ModuCore && typeof globalThis.ModuCore.callModel === 'function') ? globalThis.ModuCore.callModel : callModel;
      const msgs = built.messages.concat(extra ? [{ role:'system', content: extra }] : []);
      { const m = moved(H); if (m) throw m; }   
      const heard = core.calls ? core.calls.note(opts.as || 'app', msgs, { settings }) : (x => x);   
      return heard(await call(settings, msgs, { max_tokens: Number(opts.max) || 400, own: true }));   
    };
    
    
    if (core.door && core.door.outside()) give();   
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
  } finally { give(); apps(H, -1); settle(H); }
}


function togetherSince(){ const ds = store.msgs.map(msgDate).filter(Boolean); return ds.length ? new Date(Math.min(...ds)) : null; }

Object.assign(core, { send, turn, togetherSince, resendTurns, pictureRefusal, photoTurn, settlePics, askPics, answeredPics });
})(globalThis[Symbol.for('modu.core')]);
