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
