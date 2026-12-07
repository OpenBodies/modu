






(function(core){
'use strict';
const { store, isoDay, msgDate, records } = core;





const WHERE_KEY = 'modu_where';

function mark(v){
  if (typeof v !== 'string') return '';
  const s = v.trim();
  if (!s || s === 'chat' || s.length > 64 || /[\u0000-\u001f\u007f]/.test(s)) return '';
  return s;
}

function where(m){ const v = m && m.extra && mark(m.extra[WHERE_KEY]); return v || 'chat'; }

function turns(day, msgs){
  const out = {};
  for (const m of msgs || store.msgs || []){
    if (!m || !m.is_user || m.is_system || (core.chatCardKind && core.chatCardKind(m))) continue;
    const d = msgDate(m); if (!d || isoDay(d) !== day) continue;
    const w = where(m); out[w] = (out[w] || 0) + 1;
  }
  return out;
}



const TREATMENTS = Object.freeze(['as-happened', 'as-story', 'not-kept']);


const DEFAULTS = Object.freeze({ chat: 'as-happened', scene: 'as-happened', game: 'as-happened', call: 'as-happened', story: 'as-story', '*': 'as-happened' });
const KEY = /^(?:\*|[a-z][a-z0-9-]{0,31}(?::[A-Za-z0-9_-]{1,31})?)$/;

function treatment(w, table){
  const t = table && typeof table === 'object' ? table : DEFAULTS, v = mark(String(w == null ? '' : w)) || 'chat', kind = v.split(':')[0];
  for (const k of [v, kind, '*']) if (Object.prototype.hasOwnProperty.call(t, k) && TREATMENTS.includes(t[k])) return t[k];
  return 'as-happened';
}

const TTYPE = 'memory-treat', TID = 'table';
function clean(o){
  const out = {};
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (KEY.test(k) && TREATMENTS.includes(v)) out[k] = v;
  return out;
}
const treat = {
  defaults: DEFAULTS, treatments: TREATMENTS,
  
  async get(){
    let r = null; try { r = await records.get(TTYPE, TID); } catch {}
    return Object.assign({}, DEFAULTS, clean(r && r.treat));
  },
  
  
  async set(rows){
    const R = records.bound();   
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

const NOTES = Object.freeze({
  scene: 'Lines marked "scene" are a scene the two of them played in person (线下): keep at most one short line of what happened in it, never its prose.',
  game: 'Lines marked "game:…" are a game: keep one line of what was played and how it went; the game\'s fiction is not his past.',
  story: 'Lines marked "a story" are a story they told together, not what happened: keep it only as a story.',
});

function keepsDay(counts, table){
  const ws = Object.keys(counts || {}).filter(w => counts[w] > 0);
  return !ws.length || ws.some(w => treatment(w, table) !== 'not-kept');
}

const logs = Object.freeze({ WHERE_KEY, mark, where, turns, treat: Object.freeze(treat), forMemory, keepsDay });
Object.assign(core, { logs });
})(globalThis[Symbol.for('modu.core')]);
