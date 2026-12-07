













(function(M){
'use strict';
if (!M || M.scene) return;
const listeners = new Set(), emit = (ev, d) => { for (const f of listeners) { try { f(ev, d); } catch(e){ console.error(e); } } };

const TYPE = 'scene', ID = 'state', WHERE = 'scene';
const known = new Map();   
const ver = new Map();     
let reading = Promise.resolve();
const idOf = c => String(c && c.id != null ? c.id : (M.currentId || ''));
const state = id => known.get(id) || { on: false, owed: false };

async function readFor(id, R){
  const v0 = ver.get(id) || 0;
  let r = null; try { r = await R.get(TYPE, ID); } catch { r = null; }
  if ((ver.get(id) || 0) !== v0) return;   
  known.set(id, { on: !!(r && r.on), owed: !!(r && r.owed) });
}
M.on(ev => { if (ev === 'loaded'){ const id = M.currentId || '', R = bound(); reading = readFor(id, R).catch(() => {}); } });




const has = k => { try { return k in M; } catch { return false; } };
const isScene = m => has('logs') && M.logs ? M.logs.where(m) === WHERE : !!(m && m.extra && m.extra.modu_where === WHERE);
const bound = () => typeof M.records.bound === 'function' ? M.records.bound() : M.records;
const stamp = () => (has('now') && typeof M.now === 'function' ? M.now() : new Date()).getTime();

function lastIsScene(msgs){
  for (let i = (msgs || []).length - 1; i >= 0; i--){
    const m = msgs[i]; if (!m || m.is_system || (has('chatCardKind') && M.chatCardKind && M.chatCardKind(m))) continue;
    return isScene(m);
  }
  return false;
}

async function write(id, R, s){
  ver.set(id, (ver.get(id) || 0) + 1);
  await R.commit(TYPE, { id: ID, v: 1, on: !!s.on, owed: !!s.owed, at: stamp() }, { writer: 'her', app: 'scene' });
}


async function spend(chat, id){
  const s = state(id); if (!s.owed) return false;
  const R = chat && chat.records ? chat.records : bound(), now = { on: s.on, owed: false };
  known.set(id, now);
  try { await write(id, R, now); } catch(e){ if (!(e && e.code === 'moved')) known.set(id, s); throw e; }
  return true;
}


const carrying = new Set();   
function sendNow(chat, id, text, settings, opts){
  const s = state(id), named = opts.where !== undefined || !!opts.call;
  const where = named ? opts.where : s.on ? WHERE : undefined;
  const take = !named && where !== WHERE && !opts.later && s.owed && !carrying.has(id);
  let carried = false;
  if (take) carrying.add(id);
  const o = Object.assign({}, opts, where !== undefined ? { where } : {}, take ? { again: () => { carried = true; } } : {});
  return M.send(text, settings, o).then(async his => {
    if (carried) await spend(chat, id).catch(e => console.error(e));
    return his;
  }).finally(() => { if (take) carrying.delete(id); });
}

const scene = {
  WHERE,
  
  is(id){ return state(id == null ? (M.currentId || '') : String(id)).on; },
  
  owed(id){ return state(id == null ? (M.currentId || '') : String(id)).owed; },
  
  known(id){ return known.has(id == null ? (M.currentId || '') : String(id)); },
  
  ready(){ return reading; },
  
  
  
  async set(on){
    const id = M.currentId || '', R = bound(), was = state(id), want = !!on;
    if (!id && !M.store.name) throw new Error('scene: nobody is open');
    if (was.on === want) return Object.assign({}, was);
    const now = { on: want, owed: want ? false : (was.owed || lastIsScene(M.store.msgs)) };
    known.set(id, now);
    try { await write(id, R, now); }
    catch(e){ known.set(id, was); throw e; }
    emit('scene', { id, on: now.on, owed: now.owed });   
    return Object.assign({}, now);
  },
  
  
  
  
  
  
  
  
  
  
  send(text, settings, opts = {}){
    const chat = has('chatOf') && M.chatOf ? M.chatOf() : null, id = idOf(chat);
    if (known.has(id)) return sendNow(chat, id, text, settings, opts);
    const R = chat && chat.records ? chat.records : bound();
    return readFor(id, R).catch(() => {}).then(() => {
      if (chat && typeof chat.live === 'function' && !chat.live()){ const e = new Error('scene: she opened someone else before this was sent'); e.code = 'moved'; throw e; }
      return sendNow(chat, id, text, settings, opts);
    });
  },
  
  isScene,
  
  
  paragraphs(text){ return String(text == null ? '' : text).split(/\r?\n/).map(l => l.trim()).filter(Boolean); },
  
  on(f){ listeners.add(f); return () => listeners.delete(f); },
};

M.scene = Object.freeze(scene);
})(globalThis.ModuCore);
