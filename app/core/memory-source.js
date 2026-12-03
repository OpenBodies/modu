// app/core/memory-source.js: the memory source: where his memory block comes from: Modu's own engine by default, or her own (an outside agent, another tool).
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { store, clone, now } = core;

// Modu's memory is a replaceable default. A source is plain text out and events in:
//   { id, recall({ recent, status, budget }) → text (or a Promise of it), tell?(event) }
//   recent: her and his last messages [{ who: 'her' | 'him', text, at }]; status: personaState(); budget: characters;
//   companion: { id, name } (whose memory: one outside memory may serve several companions; also on every event).
//   A recall that fails or takes longer than the knob memory.recall_timeout_ms (default 4000) counts as none this
//   turn: Modu's own block is used instead, and it is logged.
//   The text is placed where the memory block goes, as it comes. '' = nothing to say this turn.
//   event = { kind: 'chat' | 'day' | 'app' | 'absence', at, … }: chat { msgs: [{ who, text, at, where }] } after each turn;
//   day { day, record } when a day ages out (record.turns: her turns that day by where); app { app, line } (kept in the
//   seam, not for new apps: apps write logs, memory is made at consolidation); absence { from, to, days }.
// Nothing here assumes files, YAML, scores or fading: those are Modu's own engine's business, behind the seam.
// Modu's own source is the default: its engine (memory-engine.js: fading, threads, BM25, age-out, facts) builds
// the memory block itself and takes the same events; `memorySource.own` is that engine.
const companion = () => ({ id: core.currentId || '', name: store.name || '' });
const MODU = Object.freeze({ id: 'modu', recall: o => core.memoryOwn ? core.memoryOwn.recall(o) : null, tell: e => core.memoryOwn ? core.memoryOwn.tell(e) : undefined });
let source = MODU;
const LATE = Symbol('late');
core.recalled = null;   // { key, text }: the last recall of an outside source, for the synchronous memory block
const memorySource = {
  // use(source) → its id; use(null) puts Modu's own back. A source without recall is refused.
  use(s){
    if (s == null){ source = MODU; core.recalled = null; prime(); return source.id; }
    if (typeof s !== 'object' || typeof s.recall !== 'function') throw new Error('记忆来源需要 recall');
    source = Object.freeze({ id: String(s.id || 'outside'), recall: s.recall.bind(s), tell: typeof s.tell === 'function' ? s.tell.bind(s) : () => {},
      url: /^https?:\/\//.test(String(s.url || '')) ? String(s.url) : '' });
    core.recalled = null; prime(); return source.id;
  },
  get id(){ return source.id; },
  get outside(){ return source !== MODU; },
  // for the 记忆 page: where her own memory can be read and edited (an http(s) address the source gives as `url`), and
  // the text its last recall gave (what 记忆 shows, "the few he recalled lately")
  get link(){ return source.url || ''; },
  get last(){ return source !== MODU && core.recalled ? core.recalled.text : ''; },
  async recall(o = {}){ const v = await source.recall(Object.assign({ companion: companion() }, clone(o))); return v == null ? null : String(v); },
  // Modu's own: told at once, true when it took it. An outside source: an event it could not
  // take (its tell threw) waits in his folder, in order, and so does every event after it until the queue is handed over,
  // oldest first; true when it took the event or the event waits for it. A day keeps the retry it always had: while he is
  // away it is not taken (false), and his life tells it again at a later wake (life.js marks a day only once it was taken).
  // With nothing waiting, the source is told at once, as before. Modu's engine never steps in for him.
  async tell(e){
    if (!e || typeof e !== 'object' || !e.kind) return false;
    const ev = Object.assign({ at: now().getTime(), companion: companion() }, clone(e));
    if (ev.kind === 'day') countTurns(ev);
    // An event told for a companion other than the one open now (his answer that landed after she switched): Modu's
    // own engine works on the open store, so it is not told; an outside source is told once, with no queue (his queue is in
    // his folder, which is not the open one)
    if (String((ev.companion && ev.companion.id) || '') !== String(core.currentId || '')){
      if (source === MODU) return false;
      try { await told(source, ev); return true; } catch(err){ away(source, err); return false; }
    }
    if (source === MODU){ try { await source.tell(ev); return true; } catch(err){ console.error(err); return false; } }
    const keeps = ev.kind !== 'day';
    if (held.gen === core.storeGen && held.src === source && held.n === 0 && !ops) return direct(ev, keeps);
    try { return await withWait(() => tellOutside(ev, keeps)); } catch(err){ console.error(err); return false; }
  },
  // how many events wait for the outside source in use (kind: only those of that kind, e.g. 'chat' for her turns)
  // → Promise<number>; 0 for Modu's own, which never waits
  async waiting(kind){ if (source === MODU) return 0; const q = await waitQueue(source); return kind ? q.events.filter(x => x && x.kind === kind).length : q.events.length; },
  // hands the waiting events to the outside source now, oldest first → how many it took (each leaves the queue on its answer)
  flush(){ return source === MODU ? Promise.resolve(0) : withWait(() => handOver()); },
};
// a day event's record gains her turns of that day by where (logs.js): record.turns = { chat: 12, scene: 3 }
function countTurns(ev){
  if (!core.logs) return;
  const add = (day, rec) => { if (rec && typeof rec === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(String(day || ''))) rec.turns = core.logs.turns(String(day)); };
  add(ev.day, ev.record);
  for (const d of Array.isArray(ev.days) ? ev.days : []) if (d) add(d.day, d.record);
}
// --- the queue while he is away: one record per outside source in his folder, memory-wait/<the source's key> ----------
// { source: its id, events: [event…] }. The key is the source's id made safe for a record id (a short hash of it), so what
// waits for one outside source is never handed to another she chose later: it waits until that one is in use again.
const WTYPE = 'memory-wait';
function wid(src){ let h = 5381; for (const c of String(src.id)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return 's-' + h.toString(36); }
let wlock = Promise.resolve(), ops = 0;   // every change to a queue, one after another; how many are on their way
function withWait(fn){ ops++; const r = wlock.then(fn, fn), d = r.finally(() => { ops--; }); wlock = d.catch(() => {}); return d; }
// what is known of the open companion's queue without reading it: { who, src, n } (n null until read, after an open or a use)
let held = { who: null, gen: -1, src: null, n: null };
function prime(){
  const who = core.currentId, gen = core.storeGen, src = source; held = { who, gen, src, n: null }; if (src === MODU) return;
  withWait(async () => { const q = await waitQueue(src); if (held.gen === gen && held.src === src && core.storeGen === gen) held.n = q.events.length; }).catch(() => {});
}
core.listeners.add(ev => { if (ev === 'loaded') prime(); });
async function waitQueue(src){ try { const q = await core.records.get(WTYPE, wid(src)); return q && Array.isArray(q.events) ? q : { events: [] }; } catch { return { events: [] }; } }
async function putWait(src, events){
  if (!events.length){ try { await core.records.remove(WTYPE, wid(src)); } catch {} }
  else await core.records.commit(WTYPE, { id: wid(src), v: 1, source: src.id, events, at: now().getTime() }, { writer: 'core', app: 'memory' });
  held = { who: core.currentId, gen: core.storeGen, src, n: events.length };
  core.emit('memorywait', { id: src.id, waiting: events.length });
}
// his answer to one event, within the knob memory.tell_timeout_ms (default 8000): a tell that throws or does not settle in
// time counts as not taken, so the event waits on disk and nothing behind it waits for ever (his life's wake goes on).
// The source is told in this tick. A late answer may still arrive: an event can then reach him twice (at least once)
function told(src, ev){
  const ms = Math.max(100, Number(core.param ? core.param('memory.tell_timeout_ms', 8000) : 8000) || 8000);
  let timer = null, p;
  try { p = Promise.resolve(src.tell(ev)); } catch(err){ p = Promise.reject(err); }
  const late = new Promise((res, rej) => { timer = setTimeout(() => { const e = new Error(`memory source ${src.id}: no answer in ${ms} ms`); e.code = 'late'; rej(e); }, ms); });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}
const away = (src, err) => console.warn(`memory source ${src.id}: not reached, the event waits for it`, err);
// nothing waits and nothing is on its way: the source is told now, in this tick; if it cannot take it, it is the first to wait
function direct(ev, keeps){
  const who = core.currentId, gen = core.storeGen, src = source; ops++;
  const d = told(src, ev).then(() => true, async err => { away(src, err); if (!keeps || core.storeGen !== gen) return false; await putWait(src, [ev]); return true; })
    .finally(() => { ops--; });
  wlock = d.catch(() => {});
  return d.catch(err => { console.error(err); return false; });
}
async function tellOutside(ev, keeps){
  const who = core.currentId, gen = core.storeGen, src = source;
  if (String((ev.companion && ev.companion.id) || '') !== String(who || '')) return false;   // told for another companion than the one open now: not into his folder
  const q = await waitQueue(src);
  if (core.storeGen !== gen) return false;
  if (!q.events.length){
    try { await told(src, ev); return true; }
    catch(err){ away(src, err); }
    if (!keeps || core.storeGen !== gen) return false;   // a day keeps its own retry; never into another's folder
    await putWait(src, [ev]); return true;
  }
  if (!keeps) return false;   // a day never overtakes what waits: his life tells it again later
  await putWait(src, q.events.concat([ev]));   // behind the ones that already wait, then they all go in order
  await handOver();
  return true;
}
// oldest first, to the source in use and only its own queue; each leaves the queue only when the source answered it; the
// first that fails (or is late) stops the round
async function handOver(){
  if (source === MODU) return 0;
  const gen = core.storeGen, src = source, q = await waitQueue(src);
  let n = 0;
  for (let i = 0; i < q.events.length; i++){
    if (core.storeGen !== gen || source !== src) break;
    try { await told(src, clone(q.events[i])); } catch(err){ break; }
    if (core.storeGen !== gen) break;   // his queue is in his folder only: it is taken off the next time he is open
    n++; await putWait(src, q.events.slice(i + 1));
  }
  return n;
}
// before a turn (refreshLife waits for it): an outside source is asked once, so the block can be built synchronously
let asked = '';   // what the last recall was asked for (the companion and the chat's length): asked again only when it moves
async function readRecall(){
  if (!memorySource.outside || !store.name){
    core.recalled = null; asked = '';
    if (store.name && core.memoryOwn){ try { await core.memoryOwn.prepare(); } catch(e){ console.error(e); } }   // Modu's own: waiting days, the tidy, meaning search
    return;
  }
  const key = core.lifeKey(), at = source.id + '|' + key + '|' + store.msgs.length;
  if (at === asked && core.recalled && core.recalled.key === key) return;
  asked = at;
  const recent = store.msgs.filter(m => !(core.chatCardKind && core.chatCardKind(m))).slice(-8).map(m => ({ who: m.is_user ? 'her' : 'him', text: String(m.mes || ''), at: (core.msgDate(m) || now()).getTime() }));
  let text = null, timer = null;
  const ms = Math.max(100, Number(core.param ? core.param('memory.recall_timeout_ms', 4000) : 4000) || 4000);
  const late = new Promise(res => { timer = setTimeout(() => res(LATE), ms); });
  try { text = await Promise.race([memorySource.recall({ recent, status: core.personaState(), budget: 3500 }), late]); }
  catch(e){ console.warn(`memory source ${source.id}: recall failed, Modu's own memory this turn`, e); text = null; core.emit('memorysource', { ok: false, id: source.id }); }
  finally { clearTimeout(timer); }
  if (text === LATE){ console.warn(`memory source ${source.id}: no answer in ${ms} ms, Modu's own memory this turn`); text = null; asked = ''; core.emit('memorysource', { ok: false, id: source.id, late: true }); }
  core.recalled = text == null ? null : { key, text };
  // he answered: what waited for him is handed over now, oldest first (never waited for here)
  if (text != null) memorySource.flush().catch(e => console.error(e));
}

Object.assign(core, { memorySource, readRecall });
})(globalThis[Symbol.for('modu.core')]);
