// app/core/logs.js: logs: where each chat message came from (`where`), and how his memory treats each source (`memory.treat`).
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
//
// Apps write logs, and logs are logs; each entry says where it came
// from. Memory is made in one place, at consolidation, and the difference between sources is taken into account there,
// by a table per companion with Modu's recommendations as defaults that she may overwrite.
(function(core){
'use strict';
const { store, isoDay, msgDate, records } = core;

// --- where: on a chat message ----------------------------------------------------------------------------
// A chat message (酒馆 format, unchanged) may carry extra.modu_where. Absent means texting ('chat'), so an old chat
// reads as texting. Values: scene (线下), call, game:<id>, app:<id>; the field is open: any other value is kept
// as it came and treated as 'as-happened' (a new app never needs a change here). 'chat' itself is never written.
const WHERE_KEY = 'modu_where';
// a value as it is written: a string of 1 to 64 characters with no line breaks or control characters; '' = texting
function mark(v){
  if (typeof v !== 'string') return '';
  const s = v.trim();
  if (!s || s === 'chat' || s.length > 64 || /[\u0000-\u001f\u007f]/.test(s)) return '';
  return s;
}
// → where a message came from: its mark, or 'chat'
function where(m){ const v = m && m.extra && mark(m.extra[WHERE_KEY]); return v || 'chat'; }
// the count of her turns of a day by where: { chat: 12, scene: 3 } (a turn begins with her message; chat cards left out)
function turns(day, msgs){
  const out = {};
  for (const m of msgs || store.msgs || []){
    if (!m || !m.is_user || m.is_system || (core.chatCardKind && core.chatCardKind(m))) continue;
    const d = msgDate(m); if (!d || isoDay(d) !== day) continue;
    const w = where(m); out[w] = (out[w] || 0) + 1;
  }
  return out;
}

// --- memory.treat: source → treatment, per companion -------------------------------------------------------
// as-happened: kept as it happened; as-story: kept marked as a story; not-kept: left out of memory.
const TREATMENTS = Object.freeze(['as-happened', 'as-story', 'not-kept']);
// Modu's recommendations. A key is a where value or its kind before the ':' (game:chess →
// game); '*' is any other source. 'story' is kept for 小剧场 and 番外, which are not built yet.
const DEFAULTS = Object.freeze({ chat: 'as-happened', scene: 'as-happened', game: 'as-happened', call: 'as-happened', story: 'as-story', '*': 'as-happened' });
const KEY = /^(?:\*|[a-z][a-z0-9-]{0,31}(?::[A-Za-z0-9_-]{1,31})?)$/;
// the treatment of a where value under a table: the value itself, then its kind, then '*'; never anything but the three
function treatment(w, table){
  const t = table && typeof table === 'object' ? table : DEFAULTS, v = mark(String(w == null ? '' : w)) || 'chat', kind = v.split(':')[0];
  for (const k of [v, kind, '*']) if (Object.prototype.hasOwnProperty.call(t, k) && TREATMENTS.includes(t[k])) return t[k];
  return 'as-happened';
}
// her choices live in his folder: the record memory-treat/table { v, treat: { <key>: <treatment> } }
const TTYPE = 'memory-treat', TID = 'table';
function clean(o){
  const out = {};
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (KEY.test(k) && TREATMENTS.includes(v)) out[k] = v;
  return out;
}
const treat = {
  defaults: DEFAULTS, treatments: TREATMENTS,
  // → the table for the companion open now: the defaults with her own rows over them
  async get(){
    let r = null; try { r = await records.get(TTYPE, TID); } catch {}
    return Object.assign({}, DEFAULTS, clean(r && r.treat));
  },
  // set({ scene: 'not-kept' }) adds or changes her rows (a row with an unknown treatment or key is left out);
  // a row set to null goes back to the default; set(null) puts every row back. → the table now
  async set(rows){
    const R = records.bound();   // read and written in the folder open now, whoever is open when it lands
    let r = null; try { r = await R.get(TTYPE, TID); } catch {}
    let mine = rows === null ? {} : Object.assign({}, clean(r && r.treat));
    if (rows && typeof rows === 'object') for (const [k, v] of Object.entries(rows)){ if (v === null) delete mine[k]; }
    mine = Object.assign(mine, clean(rows));
    if (!Object.keys(mine).length){ if (r) { try { await R.remove(TTYPE, TID); } catch {} } }
    else await R.commit(TTYPE, { id: TID, v: 1, treat: mine, at: core.now().getTime() }, { writer: 'her', app: 'memory' });
    return Object.assign({}, DEFAULTS, mine);
  },
  of: treatment,
};

// --- at consolidation (Modu's own engine) -----------------------------------------------------------------
// forMemory(msgs) → { msgs, marks, table }: the messages his memory may read under her table (not-kept left out), each
// message's mark for the line the model reads (marks.get(m): '' for texting, so an old chat reads exactly as before),
// and the note that tells the model how to keep a scene, a game or a story. A chat with no mark is not looked at further
// (no record read, the same list back).
async function forMemory(msgs){
  const list = [].concat(msgs || []), marks = new Map();
  if (!list.some(m => m && m.extra && mark(m.extra[WHERE_KEY]))) return { msgs: list, marks, note: '', table: DEFAULTS };
  const table = await treat.get(), kept = [], seen = new Set();
  for (const m of list){
    const w = where(m), how = treatment(w, table);
    if (how === 'not-kept') continue;
    kept.push(m);
    if (w !== 'chat'){ marks.set(m, how === 'as-story' ? `${w}, a story` : w); seen.add(how === 'as-story' ? 'story' : w.split(':')[0]); }
  }
  const note = Object.keys(NOTES).filter(k => seen.has(k)).map(k => NOTES[k]).join(' ');
  return { msgs: kept, marks, note, table };
}
// what the memory model is told about a marked line, by the kind of its where (a source with no note is read as it came)
const NOTES = Object.freeze({
  scene: 'Lines marked "scene" are a scene the two of them played in person (线下): keep at most one short line of what happened in it, never its prose.',
  game: 'Lines marked "game:…" are a game: keep one line of what was played and how it went; the game\'s fiction is not his past.',
  story: 'Lines marked "a story" are a story they told together, not what happened: keep it only as a story.',
});
// a day's chat line may go into his memory: false only when every turn of that day came from a not-kept source
function keepsDay(counts, table){
  const ws = Object.keys(counts || {}).filter(w => counts[w] > 0);
  return !ws.length || ws.some(w => treatment(w, table) !== 'not-kept');
}

const logs = Object.freeze({ WHERE_KEY, mark, where, turns, treat: Object.freeze(treat), forMemory, keepsDay });
Object.assign(core, { logs });
})(globalThis[Symbol.for('modu.core')]);
