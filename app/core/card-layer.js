



















(function(core){
'use strict';
const { emit, store, clone, now, readText, writeFile } = core;

const LAYER_FILE = 'overlay.json', LAYER_V = 1;

const LAYER_FIELDS = ['description', 'personality', 'scenario', 'mes_example', 'system_prompt', 'post_history_instructions'];
const MAX_TEXT = 60000, MAX_KEYS = 40;
const str = v => typeof v === 'string' ? v : '';
const fnv = s => { let x = 2166136261; for (const c of String(s)) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x.toString(36); };
const rawOf = book => !book || typeof book !== 'object' ? [] : Array.isArray(book.entries) ? book.entries : Object.values(book.entries || {});
const keysOf = e => [].concat(e.keys || e.key || []).map(String).map(s => s.trim()).filter(Boolean);
const onOf = e => e.enabled !== false && !e.disable;
const orderOf = e => Number(e.insertion_order != null ? e.insertion_order : e.order) || 100;
const entryWas = e => fnv(str(e && e.content) + '\u0000' + keysOf(e || {}).join('\u0001'));


const folderPrefix = (b, file) => 'folder/' + encodeURIComponent(String(file || (b && b.name) || '')) + '/';

const fits = (x, was) => !!x && (!x.was || x.was === was);


function cleanLayer(j){
  if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
  const fields = {}, lore = {};
  const f = j.fields && typeof j.fields === 'object' ? j.fields : {};
  for (const k of LAYER_FIELDS){ const x = f[k]; if (x && typeof x === 'object' && typeof x.text === 'string') fields[k] = { text: x.text.slice(0, MAX_TEXT), was: str(x.was) }; }
  const l = j.lore && typeof j.lore === 'object' ? j.lore : {};
  for (const [ref, x] of Object.entries(l)){
    if (!/^(card\/\d+|hers\/\d+\/\d+|folder\/[^/]*\/\d+)$/.test(ref) || !x || typeof x !== 'object') continue;
    const e = {};
    if (typeof x.content === 'string') e.content = x.content.slice(0, MAX_TEXT);
    if (Array.isArray(x.keys)) e.keys = x.keys.map(String).map(s => s.trim()).filter(Boolean).slice(0, MAX_KEYS);
    if (typeof x.on === 'boolean') e.on = x.on;
    if (Number.isFinite(Number(x.order)) && x.order !== null && x.order !== '') e.order = Number(x.order);
    if (Object.keys(e).length){ e.was = str(x.was); lore[ref] = e; }
  }
  return { v: Number(j.v) || 1, writer: str(j.writer) || 'her', rev: Number(j.rev) || 0, at: Number(j.at) || 0, fields, lore };
}


function readLayer(text){
  if (text == null || !String(text).trim()) return { layer: null, blocked: '' };
  let j; try { j = JSON.parse(text); } catch { return { layer: null, blocked: 'broken' }; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return { layer: null, blocked: 'broken' };
  return { layer: cleanLayer(j), blocked: Number(j.v) > LAYER_V ? 'newer' : '' };
}
const isEdited = L => !!(L && (Object.keys(L.fields || {}).length || Object.keys(L.lore || {}).length));


function layEntry(e, x){
  const n = Object.assign({}, e);
  if (typeof x.content === 'string') n.content = x.content;
  if (Array.isArray(x.keys)){ if ('key' in e && !('keys' in e)) n.key = x.keys.slice(); else n.keys = x.keys.slice(); }
  if (typeof x.on === 'boolean'){ n.enabled = x.on; if ('disable' in e) n.disable = !x.on; }
  if (Number.isFinite(x.order)){ if ('order' in e && !('insertion_order' in e)) n.order = x.order; else n.insertion_order = x.order; }
  return n;
}
function layBook(book, prefix, lore){
  if (!book || typeof book !== 'object' || !lore) return book;
  const arr = Array.isArray(book.entries), keys = arr ? null : Object.keys(book.entries || {}), raw = rawOf(book);
  let touched = false;
  const out = raw.map((e, i) => { const x = lore[prefix + i]; if (!x || !e || typeof e !== 'object' || !fits(x, entryWas(e))) return e; touched = true; return layEntry(e, x); });
  if (!touched) return book;
  return Object.assign({}, book, { entries: arr ? out : Object.fromEntries(keys.map((k, i) => [k, out[i]])) });
}

function layCard(card, layer){
  if (!card || typeof card !== 'object' || !isEdited(layer)) return card;
  const f = layer.fields || {}, lore = layer.lore || {}, c = Object.assign({}, card);
  for (const k of LAYER_FIELDS) if (f[k] && fits(f[k], fnv(str(card[k])))) c[k] = f[k].text;
  if (c.character_book) c.character_book = layBook(c.character_book, 'card/', lore);
  const x = c.extensions && c.extensions.modu;
  if (x && Array.isArray(x.lore) && Object.keys(lore).some(r => r.startsWith('hers/')))
    c.extensions = Object.assign({}, c.extensions, { modu: Object.assign({}, x, { lore: x.lore.map((b, k) => layBook(b, `hers/${k}/`, lore)) }) });
  return c;
}

function layFolderBooks(list, layer, files){
  if (!Array.isArray(list) || !isEdited(layer)) return list;
  return list.map((b, i) => layBook(b, folderPrefix(b, files && files[i]), layer.lore || {}));
}

function relay(){
  store.card = layCard(store.cardAsCame, store.cardLayer);
  const fd = core.folderData;
  if (fd && Array.isArray(fd.loreAsCame)) fd.lore = layFolderBooks(fd.loreAsCame, store.cardLayer, fd.loreFiles);
  
  if (core.regex && core.regex.vetAll) Promise.resolve().then(() => core.regex.vetAll()).catch(() => {});
}




function fields(){
  const own = store.cardAsCame || store.card || {}, f = (store.cardLayer && store.cardLayer.fields) || {};
  return LAYER_FIELDS.map(key => { const x = f[key], ok = fits(x, fnv(str(own[key])));
    return { key, own: str(own[key]), text: ok ? x.text : str(own[key]), edited: ok, stale: !!x && !ok }; });
}



function books(){
  const c = store.cardAsCame || store.card || {}, lore = (store.cardLayer && store.cardLayer.lore) || {}, out = [];
  const read = (from, b, prefix, file) => {
    const entries = rawOf(b).map((e, i) => {
      if (!e || typeof e !== 'object') return null;
      const own = { keys: keysOf(e), content: str(e.content), on: onOf(e), order: orderOf(e) }, x0 = lore[prefix + i] || null, x = fits(x0, entryWas(e)) ? x0 : null;
      return { ref: prefix + i, title: str(e.comment), keys: x && x.keys ? x.keys.slice() : own.keys.slice(), content: x && typeof x.content === 'string' ? x.content : own.content,
        on: x && typeof x.on === 'boolean' ? x.on : own.on, order: x && Number.isFinite(x.order) ? x.order : own.order, edited: !!x, stale: !!x0 && !x, own };
    }).filter(Boolean);
    if (entries.length) out.push(Object.assign({ from, name: str(b.name), entries }, file ? { file } : {}));
  };
  if (c.character_book) read('card', c.character_book, 'card/');
  const inCard = [].concat((c.extensions && c.extensions.modu && c.extensions.modu.lore) || []);
  inCard.forEach((b, k) => { if (b && typeof b === 'object') read('hers', b, `hers/${k}/`); });
  const names = new Set(inCard.map(b => String((b && b.name) || ''))), fd = core.folderData;
  const beside = fd ? (Array.isArray(fd.loreAsCame) ? fd.loreAsCame : Array.isArray(fd.lore) ? fd.lore : []) : [], files = (fd && fd.loreFiles) || [];
  beside.forEach((b, i) => { if (b && !names.has(String(b.name || ''))) read('folder', b, folderPrefix(b, files[i]), files[i]); });
  return out;
}





function nextLayer(was, patch, snap){
  const L = { fields: Object.assign({}, (was && was.fields) || {}), lore: Object.assign({}, (was && was.lore) || {}) };
  const own = snap.asCame || {}, byRef = snap.byRef;
  for (const [k, v] of Object.entries((patch && patch.fields) || {})){
    if (!LAYER_FIELDS.includes(k)) continue;
    if (v == null || String(v) === str(own[k])) delete L.fields[k];
    else L.fields[k] = { text: String(v).slice(0, MAX_TEXT), was: fnv(str(own[k])) };
  }
  for (const [ref, v] of Object.entries((patch && patch.lore) || {})){
    const e = byRef.get(ref); if (!e) continue;
    if (v == null){ delete L.lore[ref]; continue; }
    
    const was0 = entryWas({ content: e.own.content, keys: e.own.keys }), prev = L.lore[ref];
    const x = Object.assign({}, fits(prev, was0) ? prev : {});
    if (typeof v.content === 'string') x.content = v.content.slice(0, MAX_TEXT);
    if (Array.isArray(v.keys)) x.keys = v.keys.map(String).map(s => s.trim()).filter(Boolean).slice(0, MAX_KEYS);
    if (typeof v.on === 'boolean') x.on = v.on;
    if (v.order !== undefined && v.order !== null && v.order !== '' && Number.isFinite(Number(v.order))) x.order = Number(v.order);
    
    if (x.content === e.own.content) delete x.content;
    if (x.keys && x.keys.join('\u0001') === e.own.keys.join('\u0001')) delete x.keys;
    if (x.on === e.own.on) delete x.on;
    if (x.order === e.own.order) delete x.order;
    delete x.was;
    if (Object.keys(x).length) L.lore[ref] = Object.assign(x, { was: was0 });
    else delete L.lore[ref];
  }
  return L;
}


let queue = Promise.resolve();
function oneAtATime(fn){
  const locks = globalThis.navigator && globalThis.navigator.locks;
  const run = () => locks && typeof locks.request === 'function' ? locks.request('modu-card-layer', () => fn()) : fn();
  const p = queue.then(run, run); queue = p.catch(() => {});
  return p;
}
const refuse = (code, msg) => Object.assign(new Error(msg), { code });
async function diskLayer(dir){
  let text = null; try { text = await readText(dir, LAYER_FILE); } catch {}
  return readLayer(text);
}
async function put(patch){
  
  const H = core.companionOf(), dir = store.dir, was0 = store.cardLayer;
  if (!store.card) throw refuse('no-card', '没有打开的角色');
  if (!store.writable || !dir) throw refuse('not-writable', '这个角色的修改不会保存');
  const snap = { asCame: store.cardAsCame, byRef: new Map(books().flatMap(b => b.entries.map(e => [e.ref, e]))) };
  return oneAtATime(async () => {
    
    const was = H.live() ? store.cardLayer : was0;
    const disk = await diskLayer(dir);
    if (H.gone()) throw refuse('moved', 'moved');
    if (disk.blocked) throw refuse(disk.blocked === 'newer' ? 'layer-newer' : 'layer-broken', '修改文件不能写');
    if ((disk.layer ? disk.layer.rev : 0) !== (was ? was.rev : 0)){
      if (H.live()){ store.cardLayer = disk.layer; relay(); emit('cardlayer', { op: 'read', rev: disk.layer ? disk.layer.rev : 0 }); }
      return { ok: false, layer: disk.layer ? clone(disk.layer) : null };
    }
    const next = nextLayer(was, patch, snap);
    let out = null;
    if (isEdited(next)){
      out = { v: LAYER_V, writer: 'her', rev: (was ? was.rev : 0) + 1, at: now().getTime(), fields: next.fields, lore: next.lore };
      await writeFile(dir, LAYER_FILE, JSON.stringify(out, null, 2));
    } else if (disk.layer){ try { await dir.removeEntry(LAYER_FILE); } catch {} }
    if (H.live()){ store.cardLayer = out; relay(); emit('cardlayer', { op: out ? 'put' : 'drop', rev: out ? out.rev : 0 }); }
    return { ok: true, layer: out ? clone(out) : null };
  });
}

async function drop(){
  const H = core.companionOf(), dir = store.dir;
  if (!store.card) throw refuse('no-card', '没有打开的角色');
  if (!store.writable || !dir) throw refuse('not-writable', '这个角色的修改不会保存');
  return oneAtATime(async () => {
    const disk = await diskLayer(dir);
    if (disk.blocked) throw refuse(disk.blocked === 'newer' ? 'layer-newer' : 'layer-broken', '修改文件不能删');
    try { await dir.removeEntry(LAYER_FILE); } catch {}
    if (H.live()){ store.cardLayer = null; relay(); emit('cardlayer', { op: 'drop', rev: 0 }); }
    return { ok: true };
  });
}


async function has(id){
  if (id == null || id === core.currentId) return isEdited(store.cardLayer) || !!store.cardLayerBlocked;
  const c = (core.contacts || []).find(x => x && x.id === id); if (!c) return false;
  if (c.where === 'demo') return isEdited(c.snap && c.snap.cardLayer);
  const dir = c.where === 'phone' && c.vpath ? new core.VDir(c.vpath) : c.where === 'folder' ? c.dir : null;
  if (!dir) return false;
  try { const r = readLayer(await readText(dir, LAYER_FILE)); return isEdited(r.layer) || !!r.blocked; } catch { return null; }
}

const cardLayer = {
  FILE: LAYER_FILE, FIELDS: LAYER_FIELDS.slice(),
  get: () => store.cardLayer ? clone(store.cardLayer) : null,
  edited: () => isEdited(store.cardLayer),
  writable: () => !!(store.card && store.writable && store.dir),
  
  blocked: () => store.cardLayerBlocked || '',
  fields, books, put, drop, has,
  
  lay: (card, layer) => layCard(card, cleanLayer(layer)),
};
Object.assign(core, { cardLayer, cleanCardLayer: cleanLayer, readCardLayer: readLayer, layCard, layFolderBooks, CARD_LAYER_FILE: LAYER_FILE });
})(globalThis[Symbol.for('modu.core')]);
