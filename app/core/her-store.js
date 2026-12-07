


(function(core){
'use strict';
const { readText, VDir, RESERVED_TYPES, makeRecords, emit, store } = core;







const MY_ROOT = 'modu-her', MY_FORMAT = 'modu-her-store/0.1';
const myMem = new Map();
const mySide = () => ({ owner:'her', writable: !core.ephemeral, dir: new VDir(MY_ROOT), format: MY_FORMAT, mem: () => myMem, fill: man => { man.owner = 'her'; } });
const myRecords = makeRecords(mySide);
function myStoreInfo(){ return { owner:'her', where: core.ephemeral ? 'memory' : 'phone', format: MY_FORMAT }; }

async function myStoreFiles(){
  const out = {}, s = mySide(), man = { store: MY_FORMAT, owner:'her', records:{} };
  if (s.writable){
    const t = await readText(s.dir, 'manifest.json'); if (t) out['manifest.json'] = t;
    for (const type of await myRecords.types()){
      let d = null; try { d = await s.dir.getDirectoryHandle(type); } catch {}
      if (d) for await (const [n, h] of d.entries()) if (h.kind === 'file' && n.endsWith('.json')) out[type + '/' + n] = await (await h.getFile()).text();
    }
  } else {
    for (const [type, m] of myMem) if (m.size){ man.records[type] = { app: type, v: 1 }; for (const [id, r] of m) out[type + '/' + id + '.json'] = JSON.stringify(r, null, 2); }
  }
  if (Object.keys(out).length && !out['manifest.json']) out['manifest.json'] = JSON.stringify(man, null, 2);
  return out;
}


async function restoreMyStore(files = {}){
  let man = {}; try { man = JSON.parse(files['manifest.json'] || '{}') || {}; } catch {}
  let added = 0, kept = 0, profileBack = false;
  for (const [p, text] of Object.entries(files || {})){
    const m = /^([a-z][a-z0-9-]{0,31})\/([A-Za-z0-9_-]{1,64})\.json$/.exec(p); if (!m || RESERVED_TYPES.includes(m[1])) continue;
    let r = null; try { r = JSON.parse(typeof text === 'string' ? text : new TextDecoder().decode(text)); } catch {}
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    if (await myRecords.get(m[1], m[2])) { kept++; continue; }
    await myRecords.put(m[1], Object.assign(r, { id: m[2] }), { app: man.records && man.records[m[1]] && man.records[m[1]].app });
    added++; if (p === PROFILE.join('/') + '.json') profileBack = true;
  }
  
  
  if (profileBack) await loadHerProfile();
  return { added, kept };
}








const PROFILE = ['profile', 'me'], PRONOUN = /^(she\/her|he\/him|they\/them)$/, PICTURE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/;
let profile = { name:'', avatar:'', pronouns:'' };
const tidyProfile = r => ({ name: String((r && r.name) || '').replace(/\s+/g, ' ').trim().slice(0, 30),
  avatar: PICTURE.test(String((r && r.avatar) || '')) ? String(r.avatar) : '', pronouns: PRONOUN.test(String((r && r.pronouns) || '')) ? r.pronouns : '' });
function herProfile(){ return Object.assign({}, profile); }
async function loadHerProfile(){
  let r = null; try { r = await myRecords.get(...PROFILE); } catch {}
  profile = tidyProfile(r); emit('herprofile', herProfile()); return herProfile();
}

async function setHerProfile(patch = {}){
  const next = tidyProfile(Object.assign({}, profile, patch || {}));
  await myRecords.put(PROFILE[0], Object.assign({ id: PROFILE[1] }, next), { app: 'profile' });
  profile = next; emit('herprofile', herProfile()); return herProfile();
}

function userName(){ return profile.name || (store.meta && store.meta.user_name) || 'You'; }

Object.assign(core, { myRecords, myStoreInfo, myStoreFiles, restoreMyStore, herProfile, loadHerProfile, setHerProfile, userName });
})(globalThis[Symbol.for('modu.core')]);
