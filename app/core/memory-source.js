


(function(core){
'use strict';
const { store, clone, now } = core;














const companion = () => ({ id: core.currentId || '', name: store.name || '' });
const MODU = Object.freeze({ id: 'modu', recall: o => core.memoryOwn ? core.memoryOwn.recall(o) : null, tell: e => core.memoryOwn ? core.memoryOwn.tell(e) : undefined });
let source = MODU;
const LATE = Symbol('late');
core.recalled = null;   
const memorySource = {
  
  use(s){
    if (s == null){ source = MODU; core.recalled = null; prime(); return source.id; }
    if (typeof s !== 'object' || typeof s.recall !== 'function') throw new Error('记忆来源需要 recall');
    source = Object.freeze({ id: String(s.id || 'outside'), recall: s.recall.bind(s), tell: typeof s.tell === 'function' ? s.tell.bind(s) : () => {},
      url: /^https?:\/\//.test(String(s.url || '')) ? String(s.url) : '' });
    core.recalled = null; prime(); return source.id;
  },
  get id(){ return source.id; },
  get outside(){ return source !== MODU; },
  
  
  get link(){ return source.url || ''; },
  get last(){ return source !== MODU && core.recalled ? core.recalled.text : ''; },
  async recall(o = {}){ const v = await source.recall(Object.assign({ companion: companion() }, clone(o))); return v == null ? null : String(v); },
  
  
  
  
  
  async tell(e){
    if (!e || typeof e !== 'object' || !e.kind) return false;
    const ev = Object.assign({ at: now().getTime(), companion: companion() }, clone(e));
    if (ev.kind === 'day') countTurns(ev);
    
    
    
    if (String((ev.companion && ev.companion.id) || '') !== String(core.currentId || '')){
      if (source === MODU) return false;
      try { await told(source, ev); return true; } catch(err){ away(source, err); return false; }
    }
    if (source === MODU){ try { await source.tell(ev); return true; } catch(err){ console.error(err); return false; } }
    const keeps = ev.kind !== 'day';
    if (held.gen === core.storeGen && held.src === source && held.n === 0 && !ops) return direct(ev, keeps);
    try { return await withWait(() => tellOutside(ev, keeps)); } catch(err){ console.error(err); return false; }
  },
  
  
  async waiting(kind){ if (source === MODU) return 0; const q = await waitQueue(source); return kind ? q.events.filter(x => x && x.kind === kind).length : q.events.length; },
  
  flush(){ return source === MODU ? Promise.resolve(0) : withWait(() => handOver()); },
};

function countTurns(ev){
  if (!core.logs) return;
  const add = (day, rec) => { if (rec && typeof rec === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(String(day || ''))) rec.turns = core.logs.turns(String(day)); };
  add(ev.day, ev.record);
  for (const d of Array.isArray(ev.days) ? ev.days : []) if (d) add(d.day, d.record);
}



const WTYPE = 'memory-wait';
function wid(src){ let h = 5381; for (const c of String(src.id)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return 's-' + h.toString(36); }
let wlock = Promise.resolve(), ops = 0;   
function withWait(fn){ ops++; const r = wlock.then(fn, fn), d = r.finally(() => { ops--; }); wlock = d.catch(() => {}); return d; }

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



async function memoryUnsay(H, id){
  if (!id) return 0;
  const R = H && H.records ? H.records : core.records;
  return withWait(async () => {
    if (H && typeof H.gone === 'function' && H.gone()) return 0;
    let all = []; try { all = await R.list(WTYPE); } catch { all = []; }
    let n = 0;
    for (const q of all){
      if (!q || !Array.isArray(q.events)) continue;
      let k = 0;
      const events = q.events.map(e => {
        if (!e || e.kind !== 'chat' || !Array.isArray(e.msgs) || !e.msgs.some(x => x && x.id === id && x.text)) return e;
        k++; return Object.assign({}, e, { msgs: e.msgs.map(x => x && x.id === id ? Object.assign({}, x, { text: '' }) : x) });
      });
      if (!k) continue;
      try { await R.commit(WTYPE, Object.assign({}, q, { events, rev: undefined, at: now().getTime() }), { writer: 'core', app: 'memory' }); n += k; } catch(e){ console.error(e); }
    }
    return n;
  });
}
core.memoryUnsay = memoryUnsay;



function told(src, ev){
  const ms = Math.max(100, Number(core.param ? core.param('memory.tell_timeout_ms', 8000) : 8000) || 8000);
  let timer = null, p;
  try { p = Promise.resolve(src.tell(ev)); } catch(err){ p = Promise.reject(err); }
  const late = new Promise((res, rej) => { timer = setTimeout(() => { const e = new Error(`memory source ${src.id}: no answer in ${ms} ms`); e.code = 'late'; rej(e); }, ms); });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}
const away = (src, err) => console.warn(`memory source ${src.id}: not reached, the event waits for it`, err);

function direct(ev, keeps){
  const who = core.currentId, gen = core.storeGen, src = source; ops++;
  const d = told(src, ev).then(() => true, async err => { away(src, err); if (!keeps || core.storeGen !== gen) return false; await putWait(src, [ev]); return true; })
    .finally(() => { ops--; });
  wlock = d.catch(() => {});
  return d.catch(err => { console.error(err); return false; });
}
async function tellOutside(ev, keeps){
  const who = core.currentId, gen = core.storeGen, src = source;
  if (String((ev.companion && ev.companion.id) || '') !== String(who || '')) return false;   
  const q = await waitQueue(src);
  if (core.storeGen !== gen) return false;
  if (!q.events.length){
    try { await told(src, ev); return true; }
    catch(err){ away(src, err); }
    if (!keeps || core.storeGen !== gen) return false;   
    await putWait(src, [ev]); return true;
  }
  if (!keeps) return false;   
  await putWait(src, q.events.concat([ev]));   
  await handOver();
  return true;
}


async function handOver(){
  if (source === MODU) return 0;
  const gen = core.storeGen, src = source, q = await waitQueue(src);
  let n = 0;
  for (let i = 0; i < q.events.length; i++){
    if (core.storeGen !== gen || source !== src) break;
    try { await told(src, clone(q.events[i])); } catch(err){ break; }
    if (core.storeGen !== gen) break;   
    n++; await putWait(src, q.events.slice(i + 1));
  }
  return n;
}

let asked = '';   
async function readRecall(){
  if (!memorySource.outside || !store.name){
    core.recalled = null; asked = '';
    if (store.name && core.memoryOwn){ try { await core.memoryOwn.prepare(); } catch(e){ console.error(e); } }   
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
  
  if (text != null) memorySource.flush().catch(e => console.error(e));
}

Object.assign(core, { memorySource, readRecall });
})(globalThis[Symbol.for('modu.core')]);
