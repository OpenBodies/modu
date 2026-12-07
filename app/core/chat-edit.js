

















(function(core){
'use strict';
const { emit, store } = core;

const VERSION = '0.1';

if (core.door && core.door.calls && !core.door.calls.get('edit')) core.door.calls.add('edit', { prefix: 'e', wait_s: 30, needs: ['op', 'turn'] });

const sameMsg = a => b => !!a && !!b && b.is_user === a.is_user && b.send_date === a.send_date && b.mes === a.mes;


function find(ref){ if (!ref || typeof ref !== 'object') return null; return store.msgs.includes(ref) ? ref : store.msgs.find(sameMsg(ref)) || null; }
const card = m => !!(m && (m.is_system || (core.chatCardKind && core.chatCardKind(m)) || (m.extra && m.extra.modu_card)));
const gone = m => !!(m && m.extra && (m.extra.modu_recalled || m.extra.modu_deleted));
const now = () => +core.now();
const no = (code, more) => Object.assign({ ok: false, code }, more || {});
const idOf = m => (m && m.extra && typeof m.extra.modu_id === 'string' && m.extra.modu_id) || '';
const whoId = H => String(H && H.id != null ? H.id : (core.currentId || ''));





const redoing = new Set();   
core.regenerating = id => redoing.has(String(id));
function busy(H, m){
  const id = whoId(H);
  if (redoing.has(id)) return true;
  if (core.phaseOf && core.phaseOf(id) !== 'idle') return true;
  const turn = m && m.extra && m.extra.modu_turn;
  return !!(turn && core.turnOnWay && core.turnOnWay(String(turn)));
}





function kinds(ref){
  const m = find(ref); if (!m || card(m) || gone(m)) return [];
  if (m.is_user) return ['quote', 'edit', 'recall', 'delete'];
  return regenerable(m) === 'ok' ? ['quote', 'regenerate', 'delete'] : ['quote', 'delete'];
}

function regenerable(m){
  if (!m) return 'not-found';
  if (m.is_user) return 'not-his';
  if (card(m) || gone(m) || !m.mes) return 'card';
  if (core.door && core.door.outside()) return 'outside';
  const i = store.msgs.indexOf(m); if (i < 0) return 'not-found';
  if (i < store.msgs.length - 1) return 'not-latest';   
  if (m.extra && m.extra.modu_reach) return 'not-reply';
  let p = null; for (let k = i - 1; k >= 0 && !p; k--) if (!card(store.msgs[k])) p = store.msgs[k];
  if (!p || !p.is_user || gone(p)) return 'not-reply';
  return 'ok';
}



function turnOf(m){
  const own = m.extra && m.extra.modu_turn; if (own) return String(own);
  const i = store.msgs.indexOf(m);
  for (let k = i - 1; k >= 0; k--){ const x = store.msgs[k]; if (x && x.is_user && x.extra && x.extra.modu_turn) return String(x.extra.modu_turn); }
  return core.door && core.door.turnId ? core.door.turnId(m.send_date) : '';
}





const told = new Map();   
let seq = 0;
function tell(op, m, text, H, turn){
  const door = core.door; if (!door || !door.outside()) return Promise.resolve('card');
  const key = whoId(H), id = 'e-' + Date.now().toString(36) + (++seq).toString(36) + Math.random().toString(36).slice(2, 6);
  const words = text == null ? null : String(text).slice(0, 8000);
  const go = async () => {
    try {
      const a = await door.call('edit', () => ({ id, op, turn, text: words, phone: { screen: 'chat' } }), () => ({}), H ? { for: H } : undefined);
      return a && a.unsupported ? 'untold' : 'told';
    } catch(e){ console.error(e); return 'untold'; }
    finally { if (typeof door.forget === 'function') door.forget(id); }
  };
  const p = (told.get(key) || Promise.resolve()).then(go, go);
  told.set(key, p); p.then(() => { if (told.get(key) === p) told.delete(key); });
  return p;
}









async function unsay(H, m, op, msgs, J){
  const id = idOf(m), redo = op === 'regenerate';
  
  
  
  const pic = !redo && op !== 'edit' && m.is_user && m.extra && m.extra.modu_pic ? m.extra.modu_pic : null;
  if (pic) delete m.extra.modu_pic;
  ownCopies(m, redo);
  const turns = redo ? [] : quotesOf(m, op, msgs);
  if (!redo && m.is_user && m.extra && m.extra.modu_turn) turns.push(String(m.extra.modu_turn));
  forgetBodies(turns);
  const wrote = await core.writeChat(H);   
  
  
  const failed = [];
  const part = async (name, f) => { try { return await f(); } catch(e){ console.error(e); failed.push(name); return 0; } };
  
  if (pic && core.partsGone) await part('her-photo', () => core.partsGone(Object.assign({}, m, { extra: Object.assign({}, m.extra, { modu_pic: pic }) }), Object.assign(H ? { for: H } : {}, wrote === false ? { unsaved: true } : {})));
  const dropped = await part('jobs', () => redo ? unbookSince(m, J) : untie(m, J));
  if (core.reachUnsay) await part('reach', () => core.reachUnsay(H, id));
  if (core.memoryUnsay) await part('memory-wait', () => core.memoryUnsay(H, id));
  if (core.memoryDaysUnsay){ const d = core.msgDate ? core.msgDate(m) : null; await part('memory-days', () => core.memoryDaysUnsay(H, d ? core.isoDay(d) : '', m.is_user && !redo ? '' : id)); }
  return { dropped, failed };
}

function ownCopies(m, redo){
  if (!redo) for (const k of ['swipes', 'swipe_id', 'swipe_info']) delete m[k];
  if (m.extra){ delete m.extra.display_text; delete m.extra.reasoning; }
}



function quotesOf(m, op, msgs){
  const id = idOf(m), turns = []; if (!id) return turns;
  for (const x of msgs){
    const q = x && x !== m && x.extra && x.extra.modu_quote;
    if (!q || typeof q !== 'object' || q.id !== id || (!q.text && q.gone)) continue;
    if ((q.who === 'her') !== !!m.is_user) continue;   
    x.extra = Object.assign({}, x.extra, { modu_quote: Object.assign({}, q, { text: '', gone: op }) });
    if (x.extra.modu_turn) turns.push(String(x.extra.modu_turn));
  }
  return turns;
}

function forgetBodies(turns){ if (core.door && typeof core.door.forget === 'function') for (const t of turns) core.door.forget(t); }



async function untie(m, J){
  const id = idOf(m); if (!id || !J || !J.list) return 0;
  let list = []; try { list = await J.list({ owner: 'core' }); } catch { list = []; }
  let n = 0;
  for (const j of list){
    const p = j.payload || {}; if (p.reply !== id && p.her !== id) continue;
    if (j.state !== 'pending' && !p.text) continue;
    try { const r = await J.drop(j.id, 'core', 'unsaid', { blank: true }); if (r && j.state === 'pending') n++; } catch(e){ console.error(e); }
  }
  return n;
}


async function unbookSince(m, J){
  if (!J || !J.list) return 0;
  const from = Number(m.send_date) || 0, id = idOf(m);
  let list = []; try { list = await J.list({ owner: 'core', state: 'pending' }); } catch { list = []; }
  let n = 0;
  for (const j of list){
    const p = j.payload || {}; if (j.kind !== 'promise' && j.kind !== 'next') continue;
    if (!((id && p.reply === id) || (from && Number(p.made) >= from))) continue;
    try { if (await J.drop(j.id, 'core', 'unsaid', { blank: true })) n++; } catch(e){ console.error(e); }
  }
  return n;
}





const keeps = x => !!(x && x.is_user && !gone(x) && (x.mes || (x.extra && x.extra.modu_pic)));
function herWaiting(msgs){
  const live = msgs.filter(x => !gone(x));
  if (core.herTurn) return core.herTurn(live).filter(keeps);
  let k = live.length - 1;
  for (; k >= 0; k--){ const x = live[k]; if (x && !x.is_user && !card(x)) break; }
  return live.slice(k + 1).filter(keeps);
}
async function unholdIfNone(msgs, J){
  if (!J || !J.list) return 0;
  if (herWaiting(msgs).length) return 0;
  let list = []; try { list = await J.list({ owner: 'core', kind: 'reply-later', state: 'pending' }); } catch { list = []; }
  let n = 0; for (const j of list){ try { if (await J.drop(j.id, 'core', 'taken-back')) n++; } catch(e){ console.error(e); } }
  return n;
}



function bind(){ const H = core.companionOf ? core.companionOf() : null; return { H, J: H && H.jobs ? H.jobs : core.jobs, msgs: store.msgs }; }

function touchBy(H, msgs){
  const id = whoId(H), c = (core.contacts || []).find(x => x && String(x.id) === id); if (!c) return;
  let last = null; for (let i = msgs.length - 1; i >= 0 && !last; i--){ const x = msgs[i]; if (x && !x.is_user && !card(x) && !(x.extra && x.extra.modu_deleted)) last = x; }
  if (last){ c.last = last.mes; const d = core.msgDate ? core.msgDate(last) : null; c.lastAt = d ? d.getTime() : Date.now(); }
  if (core.saveContacts) core.saveContacts();
  emit('contacts', core.contacts);
}



function said(H, d){ emit('edited', Object.assign(d, { companion: whoId(H), here: !H || !H.same || H.same() })); }

const partOf = u => u && u.failed && u.failed.length ? { partial: true, failed: u.failed.slice() } : {};





async function takeBack(op, ref){
  const m = find(ref); if (!m) return no('not-found');
  if (!m.is_user) return no('not-hers');
  if (card(m) || gone(m)) return no('card');
  const { H, J, msgs } = bind();
  if (busy(H, m)) return no('busy');
  const t = now(), id = idOf(m), turn = turnOf(m);
  if (m.extra && m.extra.modu_unsent){
    const handed = !!m.extra.modu_turn;
    msgs.splice(msgs.indexOf(m), 1);
    const u = await unsay(H, m, op, msgs, J);
    await unholdIfNone(msgs, J);
    said(H, Object.assign({ op, at: m.send_date, id, is_user: true, removed: true }, partOf(u)));
    return Object.assign({ ok: true, told: handed ? await tell(op, m, null, H, turn) : 'never', removed: true }, partOf(u));
  }
  m.mes = '';
  m.extra = Object.assign({}, m.extra, op === 'recall' ? { modu_recalled: t } : { modu_deleted: t });
  delete m.extra.modu_quote; delete m.extra.modu_asleep;   
  const u = await unsay(H, m, op, msgs, J);   
  await unholdIfNone(msgs, J);      
  
  said(H, Object.assign({ op, at: m.send_date, id, is_user: true }, partOf(u)));
  return Object.assign({ ok: true, told: await tell(op, m, null, H, turn) }, partOf(u));
}


async function removeHis(m){
  const { H, J, msgs } = bind();
  if (busy(H, m)) return no('busy');
  const turn = turnOf(m);
  m.mes = '';
  m.extra = Object.assign({}, m.extra, { modu_deleted: now() });
  for (const k of ['modu_inner', 'modu_promises', 'modu_next_contact']) delete m.extra[k];
  const u = await unsay(H, m, 'delete', msgs, J), { dropped } = u;
  touchBy(H, msgs);
  said(H, Object.assign({ op: 'delete', at: m.send_date, id: idOf(m), is_user: false, dropped }, partOf(u)));
  return Object.assign({ ok: true, told: await tell('his', m, null, H, turn), dropped }, partOf(u));
}
async function remove(ref){
  const m = find(ref); if (!m) return no('not-found');
  if (card(m) || gone(m)) return no('card');
  return m.is_user ? takeBack('delete', m) : removeHis(m);
}


async function edit(ref, text){
  const m = find(ref); if (!m) return no('not-found');
  if (!m.is_user) return no('not-hers');
  if (card(m) || gone(m)) return no('card');
  const t = String(text == null ? '' : text).trim(); if (!t) return no('empty');
  if (t === m.mes) return { ok: true, told: 'same' };
  const { H, J, msgs } = bind();
  if (busy(H, m)) return no('busy');
  const turn = turnOf(m), unsent = !!(m.extra && m.extra.modu_unsent), handed = unsent && !!m.extra.modu_turn;
  m.mes = t;
  
  
  m.extra = Object.assign({}, m.extra, unsent ? { modu_changed: now() } : { modu_edited: now() });
  
  const u = await unsay(H, m, 'edit', msgs, J);
  said(H, Object.assign({ op: 'edit', at: m.send_date, id: idOf(m), is_user: true }, partOf(u)));
  return Object.assign({ ok: true, told: unsent && !handed ? 'never' : await tell('edit', m, t, H, turn) }, partOf(u));
}



async function quote(ref, part){
  const H = core.companionOf ? core.companionOf() : null;
  const m = find(ref); if (!m || card(m) || gone(m)) return null;
  const q = quoteOf(m, part); if (!q) return null;
  const msgs = store.msgs, was = m.mes, had = idOf(m);
  q.id = core.msgId(m); q.taken = now();
  if (!had) await core.writeChat(H);
  if ((H && H.same && !H.same()) || !msgs.includes(m) || gone(m) || m.mes !== was) return null;
  return q;
}
function quoteOf(msg, part){
  if (!msg || typeof msg !== 'object') return null;
  const text = String(part != null ? part : msg.mes || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  return text ? Object.assign({ who: msg.is_user ? 'her' : 'him', text }, idOf(msg) ? { id: idOf(msg) } : {}) : null;
}








async function regenerate(ref, opts = {}){
  const m = find(ref); if (!m) return no('not-found');
  const why = regenerable(m); if (why !== 'ok') return no(why);
  const { H, J, msgs } = bind(), give = H && H.hold ? H.hold() : () => {};
  if (busy(H, m)){ give(); return no('busy'); }
  const key = whoId(H);
  const settings = opts.settings || core.loadSettings();
  const her = (() => { for (let k = store.msgs.indexOf(m) - 1; k >= 0; k--) if (!card(store.msgs[k])) return store.msgs[k]; return null; })();
  const where = core.logs ? core.logs.where(m) : 'chat';
  redoing.add(key); core.setPhase('thinking', H);
  try {
    let built;
    try {
      await core.refreshLife();
      
      
      const i = store.msgs.indexOf(m);
      if (i < 0 || (H && !H.live())) return no('moved');
      store.msgs.splice(i, 1);
      try { built = core.buildContext(Object.assign({ window: opts.window, inner: opts.inner, noReply: opts.noReply, next: opts.next, promise: opts.promise, call: false, actions: opts.actions, settings, kind: 'chat' }, where === 'scene' ? { where: 'scene' } : {})); }
      finally { store.msgs.splice(i, 0, m); }
    } finally { give(); }
    core.lastContext = { size: built.size, report: built.report, memory: built.memory, life: built.life, events: built.events, known: built.known, skipped: !!built.skipped, at: Date.now() };
    { const mv = H && core.requestMoved ? core.requestMoved({ for: H }) : null; if (mv) return no('moved'); }
    const heard = core.calls ? core.calls.note('chat', built.messages, { turn: true, settings }) : (x => x);
    let raw;
    try { raw = heard(await core.callModel(settings, built.messages, Object.assign({ own: true }, H ? { for: H } : {}))); }
    catch(e){ return no(e && e.code === 'moved' ? 'moved' : 'failed', { why: e && e.code ? String(e.code) : '', status: (e && e.status) || 0, message: String((e && e.message) || '') }); }
    if (H && (!H.live() || (H.same && !H.same()))) return no('moved');
    if (store.msgs.indexOf(m) < 0 || regenerable(m) !== 'ok') return no('later');   
    const r = core.parseReply(raw), said0 = core.tidyCJK(r.text || '');
    if (r.noReply || !said0) return no('empty');
    
    const sw = Array.isArray(m.swipes) && m.swipes.length ? m.swipes.slice() : [m.mes];
    sw.push(said0);
    m.swipes = sw; m.swipe_id = sw.length - 1; m.mes = said0;
    const ex = Object.assign({}, m.extra);
    for (const k of ['modu_inner', 'modu_promises', 'modu_next_contact', 'modu_emotion', 'modu_emotion_from']) delete ex[k];
    Object.assign(ex, { modu_emotion: r.emotion, modu_emotion_from: r.labelled ? 'model' : 'none', modu_regenerated: now() });
    if (r.inner) ex.modu_inner = core.tidyCJK(r.inner);
    if (r.promises && r.promises.length) ex.modu_promises = r.promises.slice(0, 3);
    if (r.nextContact != null) ex.modu_next_contact = r.nextContact;
    m.extra = ex;
    
    
    core.msgId(m);
    const u = await unsay(H, m, 'regenerate', msgs, J), { dropped } = u;
    touchBy(H, msgs);
    
    
    const s0 = r.state && r.state.length && core.state && her ? ((core.state.fromTag && core.state.fromTag(r.state[0].raw)) || r.state[0]) : null;
    if (s0 && (!H || H.same())){ try { await core.state.nudge(s0.key, s0.delta, s0.why, { writer: 'model', turn: her.send_date }); } catch(e){ console.error(e); } }
    else if (s0 && H && !H.gone()){ try { await H.jobs.add({ id: ('state-' + her.send_date).slice(0, 64), owner: 'core', kind: 'state-tag', at: now(), payload: { raw: String(r.state[0].raw || ''), key: r.state[0].key, delta: r.state[0].delta, why: r.state[0].why, turn: her.send_date } }); } catch(e){ console.error(e); } }
    if (H && !H.same()){
      
      if (core.reachBookIn){ try { await core.reachBookIn(H, m, her); } catch(e){ console.error(e); } }
    } else {
      core.setPhase('speaking', H);
      if (core.publish) core.publish({ type: 'turn', speaker: 'companion', name: m.name, text: said0, emotion: r.emotion });
    }
    
    
    
    said(H, Object.assign({ op: 'regenerate', at: m.send_date, id: idOf(m), is_user: false, dropped, msg: m }, partOf(u)));
    return Object.assign({ ok: true, msg: m, dropped }, partOf(u));
  } finally { redoing.delete(key); if (core.settlePhase) core.settlePhase(H); else core.setPhase('idle', H); if (core.publishPersona) core.publishPersona(); }
}

const chatEdit = Object.freeze({
  version: VERSION,
  kinds: ref => kinds(ref),
  canRegenerate: ref => { const m = find(ref); return m ? regenerable(m) : 'not-found'; },
  
  busy: ref => busy(core.companionOf ? core.companionOf() : null, ref ? find(ref) : null),
  recall: ref => takeBack('recall', ref),
  remove, edit, regenerate,
  
  
  quote, quoteOf,
  msgId: ref => { const m = find(ref); return m ? idOf(m) : ''; },
});
Object.assign(core, { chatEdit, unsay });
})(globalThis[Symbol.for('modu.core')]);
