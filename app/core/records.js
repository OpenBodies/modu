


(function(core){
'use strict';
const { emit, store, clone, isoDay, now, writeFile, readText, STORE_FORMAT } = core;

const RECORD_TYPE = /^[a-z][a-z0-9-]{0,31}$/, RECORD_ID = /^[A-Za-z0-9_-]{1,64}$/;
const RESERVED_TYPES = ['memory'];
const memRecords = new Map();   
function checkType(type){
  if (typeof type !== 'string' || !RECORD_TYPE.test(type) || RESERVED_TYPES.includes(type)) throw new Error(`记录类型「${type}」无法使用`);
}
function checkId(id){ if (typeof id !== 'string' || !RECORD_ID.test(id)) throw new Error(`记录编号「${id}」无法使用`); }



function makeRecords(side){
  const memType = (s, type) => { const m = s.mem(); if (!m.has(type)) m.set(type, new Map()); return m.get(type); };
  const recDir = async (s, type, create) => { try { return await s.dir.getDirectoryHandle(type, { create:!!create }); } catch { return null; } };
  async function registerRecordType(s, type, app){
    let man = {};
    try { man = JSON.parse(await readText(s.dir, 'manifest.json') || '{}') || {}; } catch { man = {}; }
    if (man.records && man.records[type]) return;
    gone(s);   
    man.records = Object.assign({}, man.records, { [type]: { app: app || type, v: 1 } });
    man.store = s.format;
    s.fill(man);
    await writeFile(s.dir, 'manifest.json', JSON.stringify(man, null, 2));
  }
  
  const said = (s, d) => emit('records', s.owner === 'her' ? Object.assign(d, { owner:'her' }) : d);
  
  
  
  function gone(s){
    if (s.owner !== 'him' || s.who == null || s.who === (core.currentId || '')) return;
    if (!(core.contacts || []).some(c => c && c.id === s.who)){ const e = new Error('他已经不在联系人里了，这条没有写下'); e.code = 'moved'; throw e; }
  }
  async function getIn(s, type, id){
    checkType(type); checkId(id);
    if (!s.writable){ const r = memType(s, type).get(id); return r ? clone(r) : null; }
    const d = await recDir(s, type); if (!d) return null;
    try { return JSON.parse(await (await (await d.getFileHandle(id + '.json')).getFile()).text()); } catch { return null; }
  }
  async function putIn(s, type, rec, opts = {}){
    checkType(type);
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) throw new Error('记录必须是一个对象');
    const at = Number(rec.at) || now().getTime();
    const r = Object.assign({}, clone(rec), { type, v: rec.v || 1, id: rec.id || (at.toString(36) + Math.random().toString(36).slice(2, 6)), at });
    if (!r.date) r.date = isoDay(new Date(at));
    checkId(r.id);
    gone(s);
    if (s.writable){
      const d = await recDir(s, type, true);
      gone(s);   
      await writeFile(d, r.id + '.json', JSON.stringify(r, null, 2));
      await registerRecordType(s, type, opts.app);
    } else memType(s, type).set(r.id, clone(r));
    said(s, { type, id: r.id, op:'put' });
    return r;
  }
  async function removeIn(s, type, id){
    checkType(type); checkId(id);
    gone(s);
    if (s.writable){ const d = await recDir(s, type); if (d) { try { await d.removeEntry(id + '.json'); } catch(e){ if (e.name !== 'NotFoundError') throw e; } } }
    else memType(s, type).delete(id);
    said(s, { type, id, op:'remove' });
  }
  async function commitIn(s, type, rec, opts = {}){
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) throw new Error('记录必须是一个对象');
    const writer = String(opts.writer || rec.writer || '');
    if (!writer) throw new Error('记录需要写入者 (writer)');
    const old = rec.id ? await getIn(s, type, String(rec.id)) : null, was = old ? Number(old.rev) || 0 : 0;
    const rev = rec.rev != null ? Number(rec.rev) : was + 1;
    if (!(rev > was)) return { ok: false, record: old };
    return { ok: true, record: await putIn(s, type, Object.assign({}, rec, { v: rec.v || 1, writer, rev }), opts) };
  }
  
  
  const call = f => { try { return f(); } catch(e){ return Promise.reject(e); } };
  const api = {
    
    async list(type){
      checkType(type); const s = side();
      if (!s.writable) return [...memType(s, type).values()].map(clone).sort((a, b) => (a.at || 0) - (b.at || 0));
      const d = await recDir(s, type); if (!d) return [];
      const out = [];
      for await (const [n, h] of d.entries()){
        if (h.kind !== 'file' || !n.endsWith('.json')) continue;
        try { const r = JSON.parse(await (await h.getFile()).text()); if (r && typeof r === 'object') out.push(r); } catch {}
      }
      return out.sort((a, b) => (a.at || 0) - (b.at || 0));
    },
    get(type, id){ return call(() => getIn(side(), type, id)); },
    
    
    put(type, rec, opts = {}){ return call(() => putIn(side(), type, rec, opts)); },
    remove(type, id){ return call(() => removeIn(side(), type, id)); },
    
    
    
    
    
    
    commit(type, rec, opts = {}){ return call(() => commitIn(side(), type, rec, opts)); },
    
    
    bound(){ const s = side(); return makeRecords(() => s); },
    
    get companion(){ const s = side(); return s.owner === 'him' ? String(s.who || '') : null; },
    
    async types(){
      const s = side();
      if (!s.writable){ const m = s.mem(); return [...m.keys()].filter(t => m.get(t).size).sort(); }
      const out = new Set();
      try { Object.keys(JSON.parse(await readText(s.dir, 'manifest.json') || '{}').records || {}).forEach(t => out.add(t)); } catch {}
      for await (const [n, h] of s.dir.entries()){
        if (h.kind !== 'directory' || !RECORD_TYPE.test(n) || RESERVED_TYPES.includes(n)) continue;
        for await (const [f] of h.entries()) if (f.endsWith('.json')) { out.add(n); break; }
      }
      return [...out].sort();
    },
  };
  return api;
}



const records = makeRecords(() => {
  const who = core.currentId || '', name = store.name;
  return { owner:'him', who, writable: store.writable, dir: store.dir, format: STORE_FORMAT,
    mem: () => { if (!memRecords.has(who)) memRecords.set(who, new Map()); return memRecords.get(who); },
    fill: man => { if (!man.name) man.name = name; } };
});
Object.assign(core, { RECORD_TYPE, RESERVED_TYPES, makeRecords, records });
})(globalThis[Symbol.for('modu.core')]);
