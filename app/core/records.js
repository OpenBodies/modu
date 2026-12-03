// app/core/records.js: records: one folder per record type, one JSON file per record, for every app.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, clone, isoDay, now, writeFile, readText, STORE_FORMAT } = core;

const RECORD_TYPE = /^[a-z][a-z0-9-]{0,31}$/, RECORD_ID = /^[A-Za-z0-9_-]{1,64}$/;
const RESERVED_TYPES = ['memory'];
const memRecords = new Map();   // contact id → Map(type → Map(id → record)), for stores that are not writable
function checkType(type){
  if (typeof type !== 'string' || !RECORD_TYPE.test(type) || RESERVED_TYPES.includes(type)) throw new Error(`记录类型「${type}」无法使用`);
}
function checkId(id){ if (typeof id !== 'string' || !RECORD_ID.test(id)) throw new Error(`记录编号「${id}」无法使用`); }
// One record API for every store: `side()` says, at the moment of each call, which store
// it is: { owner, writable, dir, mem() (type → Map(id → record), for a store kept in memory), format, fill(man) }.
// His folder (`records`) and her phone (`myRecords`, below) are the same code over a different side.
function makeRecords(side){
  const memType = (s, type) => { const m = s.mem(); if (!m.has(type)) m.set(type, new Map()); return m.get(type); };
  const recDir = async (s, type, create) => { try { return await s.dir.getDirectoryHandle(type, { create:!!create }); } catch { return null; } };
  async function registerRecordType(s, type, app){
    let man = {};
    try { man = JSON.parse(await readText(s.dir, 'manifest.json') || '{}') || {}; } catch { man = {}; }
    if (man.records && man.records[type]) return;
    gone(s);   // Removed while his manifest was read: never write it back (his folder would come back)
    man.records = Object.assign({}, man.records, { [type]: { app: app || type, v: 1 } });
    man.store = s.format;
    s.fill(man);
    await writeFile(s.dir, 'manifest.json', JSON.stringify(man, null, 2));
  }
  // his store's events are { type, id, op }; her store's carry owner: 'her'
  const said = (s, d) => emit('records', s.owner === 'her' ? Object.assign(d, { owner:'her' }) : d);
  // A write is made in the folder that was open when the call was made (`s`, taken once at its start). If she has opened
  // someone else since, it still goes into that companion's own folder, never the one open now; if he has been removed
  // from her contacts meanwhile (his folder may be gone), nothing is written and the call throws code 'moved'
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
      gone(s);   // Removed while his folder was found: nothing written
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
  // the inner call's own promise, with no async wrapper of its own: the same number of steps as before the split, so the
  // order of writes against other work is as it was (a check's timing, and every app's, unchanged)
  const call = f => { try { return f(); } catch(e){ return Promise.reject(e); } };
  const api = {
    // → record[] sorted by `at` (oldest first). A file that is not valid JSON is skipped, never fatal.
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
    // Fills type, v, id, at and date if missing; writes <type>/<id>.json when writable. opts.app names the
    // app that owns the type (manifest `records`), default the type itself.
    put(type, rec, opts = {}){ return call(() => putIn(side(), type, rec, opts)); },
    remove(type, id){ return call(() => removeIn(side(), type, id)); },
    // The record header: { v, writer, rev, at } on every new record. commit writes `rec` as the next
    // revision of what is stored: rev = the stored rev + 1 unless given; a rec whose rev is not above the stored
    // one lost a race (two writers read the same rev), so the first writer wins and nothing is written.
    // → { ok, record } (record: what is stored now). opts: { writer (required: 'core', 'life', 'her', an app's id,
    // 'model', 'calibration', 'hand'), app? }. The read and the write are in one folder: the one open when commit was
    // called, never the one open when the write lands.
    commit(type, rec, opts = {}){ return call(() => commitIn(side(), type, rec, opts)); },
    // → the same record API bound to the folder open now (his: the companion open now), for a write that is queued or
    // made after an await: it reads and writes that companion's own folder whoever is open when it runs (see gone)
    bound(){ const s = side(); return makeRecords(() => s); },
    // → whose folder a call made now reaches: his contact id ('' with none open), null for her own phone
    get companion(){ const s = side(); return s.owner === 'him' ? String(s.who || '') : null; },
    // → the record types this store has: those in manifest `records` plus folders holding .json files.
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
// His folder: the companion open when the call is made (in memory per contact when he has no folder). Everything the
// side says is taken at that moment (who, the folder, the in-memory map, his name for the manifest), so a call that
// lands after she opened someone else never reaches the other's folder
const records = makeRecords(() => {
  const who = core.currentId || '', name = store.name;
  return { owner:'him', who, writable: store.writable, dir: store.dir, format: STORE_FORMAT,
    mem: () => { if (!memRecords.has(who)) memRecords.set(who, new Map()); return memRecords.get(who); },
    fill: man => { if (!man.name) man.name = name; } };
});
Object.assign(core, { RECORD_TYPE, RESERVED_TYPES, makeRecords, records });
})(globalThis[Symbol.for('modu.core')]);
