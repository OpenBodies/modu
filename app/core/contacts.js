


(function(core){
'use strict';
const { emit, store, env, hostFetch, msgDate, storage, storageError, saveFailure, kvSet, kvGet, VDir, phoneRoot, stageImport, saveImport, resetStore,
  loadFromDir, readText, SAVING, savingNote, saveLock, parseChat } = core;




core.contacts = []; core.currentId = null; core.ephemeral = false;
async function loadContacts(){
  if (core.ephemeral) return core.contacts;
  
  
  const read = async () => {
    for (let i = 0; i < 2; i++){
      try { const list = (await kvGet('contacts')) || [], cur = (await kvGet('currentId')) || null; core.contacts = list; core.currentId = cur; unread = false; return true; }
      catch(e){ console.error('contacts:', e); }
    }
    unread = true; core.contacts = [];
    return false;
  };
  
  
  if (!recovering) recovering = read().then(ok => ok ? recoverSaves().then(async back => { await finishRemovals(); return back; }) : []).catch(e => console.error('recover:', e));
  await recovering;
  await read();
  await markMissing();
  return core.contacts;
}


async function markMissing(){
  if (unread) return;
  let has; try { has = new Set((await storage().keys('vfs', 'modu/')).map(String)); } catch(e){ console.error(e); return; }
  for (const c of core.contacts) if (c.where === 'phone' && c.vpath) c.filesMissing = !has.has(c.vpath + '/card.json') && !has.has(c.vpath + '/chat.jsonl');
}
let unread = false;   









let recovering = null;
async function recoverSaves(){
  const back = [];
  await saveLock(async free => {
    if (!free) return;
    const keys = (await storage().keys('vfs', 'modu/')).map(String).filter(k => k.startsWith('modu/'));
    const has = new Set(keys), tops = [...new Set(keys.map(k => k.split('/')[1]))];
    let forgot; try { forgot = new Set((await kvGet('forgotten')) || []); } catch(e){ console.error('forgotten:', e); return; }
    let changed = false;
    for (const n of tops){
      const path = 'modu/' + n, dir = new VDir(path);
      if (forgot.has(path) || core.contacts.some(c => c.vpath && c.vpath.startsWith(path + '/'))) continue;
      const mine = core.contacts.find(c => c.vpath === path);
      const note = has.has(path + '/' + SAVING) ? await savingNote(dir) : null;
      if (mine){ if (note && note.state === 'saved'){ try { await dir.removeEntry(SAVING); } catch {} } continue; }
      const cardT = has.has(path + '/card.json') ? await readText(dir, 'card.json') : null;
      const chatT = has.has(path + '/chat.jsonl') ? await readText(dir, 'chat.jsonl') : null;
      const something = !!((cardT && cardT.trim()) || (chatT && chatT.trim()));
      
      
      
      if (note && note.state !== 'saved' && tabsUnlocked() && !(now() - (Number(note.at) || 0) > YOUNG_SAVE)) continue;
      if ((note && note.state !== 'saved') || !something){
        try { await phoneRoot().removeEntry(n, { recursive:true }); } catch(e){ console.error(e); }
        continue;
      }
      let name = '';
      try { const cj = JSON.parse(cardT || 'null'); name = cj && cj.data && cj.data.name || ''; } catch {}
      if (!name){ try { name = JSON.parse(await readText(dir, 'manifest.json') || 'null').name || ''; } catch {} }
      if (!name){ try { name = parseChat(chatT || '').meta.character_name || ''; } catch {} }
      const c = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), where:'phone', vpath: path, name: name || n, avatar:'' };
      core.contacts.push(c); back.push(c); changed = true;
    }
    if (changed){
      await saveContacts(); emit('contacts', core.contacts);
      
      let kept = []; try { kept = ((await kvGet('contacts')) || []).map(c => c.vpath); } catch {}
      for (const c of back) if (kept.includes(c.vpath)){ try { await new VDir(c.vpath).removeEntry(SAVING); } catch {} }
    }
  }, { ifAvailable: true });
  return back;
}
const YOUNG_SAVE = 10 * 60 * 1000;
const tabsUnlocked = () => storage().kind === 'indexeddb' && !(typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request);
const now = () => core.now().getTime();








let planHere = null;
async function planRemoval(name, remove){
  if (name === null){ planHere = null; if (core.ephemeral) return; try { await storage().del('kv', ['removeAfter']); } catch(e){ console.error(e); } return; }
  const before = core.contacts.flatMap(c => [c.id].concat(c.vpath ? [c.vpath] : []));
  const p = { v: 1, writer: 'core', rev: 1, at: now(), name: String(name), before, remove };
  if (core.ephemeral) { planHere = p; return; }
  await kvSet('removeAfter', p);
}
async function finishRemovals(){
  let p = planHere; if (!p && !core.ephemeral){ try { p = await kvGet('removeAfter'); } catch(e){ console.error(e); return; } }
  if (!p || !Array.isArray(p.remove)) return;
  const before = new Set(p.before || []);
  const arrived = core.contacts.find(c => c.name === p.name && !before.has(c.id) && !(c.vpath && before.has(c.vpath)));
  if (arrived) for (const x of p.remove){
    const c = core.contacts.find(y => y.id === x.id);
    if (!c || (c.id === core.currentId && store.name)) continue;
    if (x.ifUnused) continue;
    if (c.id === core.currentId) core.currentId = arrived.id;
    try { await removeContact(c.id, { files: true }); } catch(e){ console.error(e); }
  }
  await planRemoval(null);
}

async function usedBy(c){
  let msgs = c.id === core.currentId && store.name ? store.msgs : null;
  if (!msgs && c.vpath){ try { msgs = parseChat(await readText(new VDir(c.vpath), 'chat.jsonl') || '').msgs; } catch { msgs = []; } }
  return (msgs || []).some(m => m && m.is_user);
}


let listRefused = false;
async function saveContacts(){
  if (core.ephemeral || unread) return true;
  try {
    await kvSet('contacts', core.contacts.filter(c => c.where !== 'demo').map(c => { const o = Object.assign({}, c); delete o.snap; delete o.filesMissing; return o; }));
    await kvSet('currentId', core.currentId);
    listRefused = false; return true;
  } catch(e){
    console.error(e);
    if (!listRefused){ listRefused = true; emit('error', '联系人名单没存上，下次打开时会再放回去：' + saveFailure(storageError(e, 'list'))); }
    return false;
  }
}


function thumb(url){
  if (env.thumb) return Promise.resolve().then(() => env.thumb(url)).then(s => String(s || ''), () => '');
  return new Promise(res => {
    if (!url || typeof Image === 'undefined' || typeof document === 'undefined') return res('');
    const img = new Image();
    img.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 96; const k = Math.max(96 / img.width, 96 / img.height); c.getContext('2d').drawImage(img, (96 - img.width * k) / 2, (96 - img.height * k) * 0.22, img.width * k, img.height * k); res(c.toDataURL('image/jpeg', .85)); } catch { res(''); } };
    img.onerror = () => res(''); img.src = url;
  });
}
async function sameDir(a, b){ try { return !!(a && b && a.isSameEntry && await a.isSameEntry(b)); } catch { return false; } }


function touch(c){ let last = null; for (let i = store.msgs.length - 1; i >= 0 && !last; i--){ const m = store.msgs[i]; if (m && !m.is_user && !core.chatCardKind(m) && !(m.extra && m.extra.modu_deleted)) last = m; } if (last){ c.last = last.mes; const d = msgDate(last); c.lastAt = d ? d.getTime() : Date.now(); } }

function stash(){ const was = current(); if (was && was.where === 'demo' && store.name) was.snap = Object.assign({}, store); }
function current(){ return core.contacts.find(c => c.id === core.currentId) || null; }

async function register(where){
  let c = null;
  for (const x of core.contacts){
    if (where.where === 'phone' && x.vpath === where.vpath) c = x;
    else if (where.where === 'folder' && x.where === 'folder' && await sameDir(x.dir, where.dir)) c = x;
    
    
    else if (where.where === 'demo' && x.where === 'demo' && x.name === store.name) c = x;
    if (c) break;
  }
  if (!c) { c = Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }, where); core.contacts.unshift(c); }
  c.name = store.name; c.avatar = (await thumb(store.avatarURL)) || c.avatar || '';
  touch(c); core.currentId = c.id;
  core.contacts = [c].concat(core.contacts.filter(x => x !== c));
  await saveContacts(); emit('contacts', core.contacts);
  return c;
}


async function addContact(where, name){
  if (core.contacts.some(x => (where.vpath && x.vpath === where.vpath))) return true;
  for (const x of core.contacts) if (where.where === 'folder' && x.where === 'folder' && await sameDir(x.dir, where.dir)) return true;
  const c = Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name || ''), avatar:'' }, where);
  core.contacts.push(c);
  await saveContacts(); emit('contacts', core.contacts);
  if (where.where !== 'phone' || core.ephemeral) return true;
  try { return ((await kvGet('contacts')) || []).some(x => x.vpath === where.vpath); } catch { return false; }
}

async function openContact(id){
  const c = core.contacts.find(x => x.id === id); if (!c) return false;
  const seq = ++core.openSeq.n; core.openSeq.id = id;   
  if (c.id === core.currentId && store.name) return true;
  if (c.where === 'demo' && core.held(core.currentId)){ await core.holdsDone(core.currentId); if (seq !== core.openSeq.n && core.openSeq.id !== id) return false; }
  stash();
  if (c.where === 'demo'){ if (!c.snap) return false; resetStore(); Object.assign(store, c.snap); core.currentId = c.id; emit('loaded', store); return true; }
  const dir = c.where === 'phone' ? new VDir(c.vpath) : c.dir;
  if (c.where === 'folder' && (await dir.queryPermission({ mode:'readwrite' })) !== 'granted' && (await dir.requestPermission({ mode:'readwrite' })) !== 'granted') return false;
  try { await loadFromDir(dir, { seq, id }); }
  catch(e){
    if (e && e.code === 'superseded') return false;
    if (c.where !== 'phone' || (e && e.code) !== 'no-companion') throw e;
    c.filesMissing = true; emit('contacts', core.contacts);
    throw Object.assign(new Error(`${c.name}的资料不在这部手机上了，打不开。有备份的话可以从备份恢复；也可以长按把这一行删掉`), { code: 'files-missing', cause: e });
  }
  return true;
}
async function canOpenWithoutAsking(c){
  if (!c) return false; if (c.where === 'phone') return true; if (c.where !== 'folder') return false;
  try { return (await c.dir.queryPermission({ mode:'readwrite' })) === 'granted'; } catch { return false; }
}


async function removeContact(id, opts = {}){
  const c = core.contacts.find(x => x.id === id);
  if (c && opts && opts.files && c.where === 'phone' && c.vpath){
    const at = c.vpath.lastIndexOf('/');
    try { await new VDir(c.vpath.slice(0, at)).removeEntry(c.vpath.slice(at + 1), { recursive:true }); }
    catch(e){ console.error(e); try { const f = (await kvGet('forgotten')) || []; if (!f.includes(c.vpath)) await kvSet('forgotten', f.concat(c.vpath)); } catch {} }   
  } else if (c && c.where === 'phone' && c.vpath && !core.ephemeral){
    
    try { const f = (await kvGet('forgotten')) || []; if (!f.includes(c.vpath)) await kvSet('forgotten', f.concat(c.vpath)); } catch(e){ console.error(e); }
  }
  core.contacts = core.contacts.filter(x => x.id !== id);
  
  if (core.currentId === id){ core.currentId = null; if (opts && opts.files){ resetStore(); emit('loaded', store); } }
  await saveContacts(); emit('contacts', core.contacts);
}






const FIRST_COMPANION = { zh: 'char_zh.png', en: 'char_en.png' };


core.firstRunError = ''; core.firstRunDetail = '';


async function someoneInFolder(){
  const keys = (await storage().keys('vfs', 'modu/')).map(String).filter(k => k.startsWith('modu/')), has = new Set(keys);
  for (const n of new Set(keys.map(k => k.split('/')[1]))){
    const path = 'modu/' + n;
    if (!has.has(path + '/card.json') && !has.has(path + '/chat.jsonl')) continue;
    const note = has.has(path + '/' + SAVING) ? await savingNote(new VDir(path)) : null;
    if (!note || note.state === 'saved') return true;
  }
  return false;
}
async function firstRun(base = '../samples/', { lang = 'zh' } = {}){
  const first = FIRST_COMPANION[lang] || FIRST_COMPANION.zh;
  if (core.ephemeral) return null;
  core.firstRunError = ''; core.firstRunDetail = '';
  try {
    { const note = await kvGet('firstRun'); if (note){ await newSeedPicture(base, note); return null; } }
    await loadContacts();
    const someone = async () => core.contacts.length || ((await kvGet('contacts')) || []).length || await someoneInFolder();
    if (await someone()){
      
      let seeded = null;
      for (const c of core.contacts) if (!seeded && c.where === 'phone' && c.vpath){ try { if (JSON.parse(await readText(new VDir(c.vpath), 'manifest.json') || 'null').seeded) seeded = c; } catch {} }
      await kvSet('firstRun', seeded ? { at: core.now().getTime(), seeded: seeded.name, id: seeded.id } : { at: core.now().getTime(), seeded:'' }); return null;
    }
    const r = await hostFetch(base + first); if (!r.ok) throw Object.assign(new Error(r.status), { step: 'fetch', file: first });
    const st = await stageImport([new File([await r.blob()], first, { type:'image/png' })]);
    st.seeded = true;   
    
    
    const seeded = await saveLock(async () => {
      if (await kvGet('firstRun') || await someone()){ if (!(await kvGet('firstRun'))) await kvSet('firstRun', { at: core.now().getTime(), seeded:'' }); return false; }
      if (await saveWaiting()) return false;   
      await core.saveImportLocked(st, phoneRoot());   
      await kvSet('firstRun', { at: core.now().getTime(), seeded: st.name, id: (current() || {}).id || '' });
      return true;
    });
    return seeded ? current() : null;
  } catch(e){ console.error('first run:', e); core.firstRunError = String((e && (e.message || e.name)) || e || '?').slice(0, 200); core.firstRunDetail = saveFailure(e); return null; }   
}





const OLD_SEED_PICTURES = { e9ec564abc82f2f1931e87bfefd8bdca6336b6022be07a63a47323fcb0bec24b: 'char_zh.png', ffd02138b60bb54bc0d545b6ca129a05a3b15ccdfe842eda84b54b7b7ed96f37: 'char_en.png' };
async function newSeedPicture(base, note){
  if (!note || !note.seeded || note.picture >= 2) return;
  const done = () => kvSet('firstRun', Object.assign({}, note, { picture: 2 }));
  try {
    if (!core.contacts.length) await loadContacts();
    const c = core.contacts.find(x => note.id ? x.id === note.id : x.where === 'phone' && x.name === note.seeded);
    if (!c || c.where !== 'phone' || !c.vpath) return done();
    const dir = new VDir(c.vpath);
    if (!(JSON.parse(await readText(dir, 'manifest.json') || 'null') || {}).seeded || await core.readBlob(dir, 'avatar.png')) return done();
    const card = await core.readBlob(dir, 'card.png'), subtle = globalThis.crypto && globalThis.crypto.subtle;
    if (!card || !subtle) return;   
    const hash = [...new Uint8Array(await subtle.digest('SHA-256', await card.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
    const file = OLD_SEED_PICTURES[hash]; if (!file) return done();   
    const r = await hostFetch(base + file); if (!r.ok) return;   
    const pic = await r.blob();
    await core.writeFile(dir, 'avatar.png', await pic.arrayBuffer());
    const url = URL.createObjectURL(pic);
    c.avatar = (await thumb(url)) || c.avatar;
    if (core.currentId === c.id && store.dir && store.dir.path === c.vpath){ if (store.avatarURL && store.avatarURL.startsWith('blob:')) URL.revokeObjectURL(store.avatarURL); store.avatarURL = url; emit('avatar', url); }
    else URL.revokeObjectURL(url);
    await saveContacts(); emit('contacts', core.contacts);
    await done();
  } catch(e){ console.error('new default picture:', e); }
}

async function saveWaiting(){
  const L = typeof navigator !== 'undefined' && navigator.locks;
  try { return !!(L && L.query && (await L.query()).pending.some(x => x.name === 'modu-save')); } catch { return false; }
}




async function firstCompanion(o = {}){
  let note = null; try { note = await kvGet('firstRun'); } catch {}
  if (!note || !note.seeded || note.kept) return null;
  if (o && o.keep){ await kvSet('firstRun', Object.assign({}, note, { kept: true })); return null; }
  const c = core.contacts.find(x => note.id ? x.id === note.id : x.where === 'phone' && x.name === note.seeded && String(x.vpath || '').endsWith('/' + note.seeded));
  if (!c) return null;
  return { id: c.id, name: c.name, used: await usedBy(c) };
}

Object.assign(core, { loadContacts, saveContacts, thumb, touch, stash, current, register, openContact,
  canOpenWithoutAsking, removeContact, firstRun, firstCompanion, recoverSaves, addContact, planRemoval, finishRemovals,
  isUnread: () => unread });
})(globalThis[Symbol.for('modu.core')]);
