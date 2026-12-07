














(function(){
'use strict';
const core = () => window.ModuCore || null;
const base = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src || (typeof location !== 'undefined' ? location.href : '')).replace(/[^/]*$/, '');
const TYPE = 'sticker', SET = ['sticker-set', 'his'];
const BUILT_IN = ['modu'];                 


const LIMIT = { count: 1000, raw: 4 * 1024 * 1024, keep: 2 * 1024 * 1024, side: 360, name: 16, list: 40, read: 300 * 1024 * 1024, url: 2048, small: 200 * 1024, aim: 300 * 1024 };



const TAG = /[\[【〔]\s*(?:表情包?|贴纸|贴图|sticker|meme)\s*[:：]\s*([^\]】〕\n]{1,24}?)\s*[\]】〕]/gi;
const tagRe = () => new RegExp(TAG.source, TAG.flags);
const ONE = new RegExp('^' + TAG.source + '$', 'i');   

const KEYED = /[\[【〔][^\[\]【】〔〕\n:：]{1,12}[:：][^\[\]【】〔〕\n]*[\]】〕]/g;

const CUT = /[\[【〔]\s*(?:表情包?|贴纸|贴图|sticker|meme)\s*[:：][^\[\]【】〔〕\n]*$/i;



function tags(text, label = '[表情]'){
  const names = [], put = typeof label === 'function' ? label : () => label;
  const t = String(text == null ? '' : text).split('\n').map(line => {
    
    const keyed = line.match(KEYED) || [];
    if (keyed.length > 1 && keyed.some(k => !ONE.test(k))) return line;
    return line.replace(tagRe(), (m, n) => { const k = String(n).trim(); names.push(k); return String(put(k)); }).replace(CUT, '');
  }).join('\n');
  return { text: t, names };
}


const STRIP_MARK = '\u0003';



const PHOTO_PAIR = /[\[【〔]\s*(?:照片|图片|相片|photo|picture|image)\s*[:：](?:[\[【〔][^\[\]【】〔〕\n]*[\]】〕]|[^\[\]【】〔〕\n])*[\]】〕]/gi;
const PHOTO_MASK = /\u0004(\d+)\u0004/g;
function strip(text){
  const s0 = String(text == null ? '' : text), kept = [];
  const s = s0.replace(PHOTO_PAIR, m => { kept.push(m); return '\u0004' + (kept.length - 1) + '\u0004'; });
  const back = t => kept.length ? t.replace(PHOTO_MASK, (m, i) => kept[Number(i)]) : t;
  const r = tags(s, STRIP_MARK);
  if (r.text === s) return s0;
  return back(stripped(s, r));
}
function stripped(s, r){
  const was = s.split('\n');   
  
  const latin = c => !!c && c.charCodeAt(0) < 0x2e80;
  const close = l => l.replace(/[ \t]*\u0003[ \t]*/g, (m, at, s) => latin(s.slice(0, at).slice(-1)) && latin(s.slice(at + m.length).charAt(0)) ? ' ' : '');
  return r.text.split('\n').map((l, i) => l === was[i] ? l : close(l).replace(/[ \t]{2,}/g, ' ').trim() || null)
    .filter(l => l !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function only(text){
  const t = String(text == null ? '' : text).trim(), r = tags(t, '');
  return r.names.length === 1 && !r.text.trim() ? r.names[0] : '';
}
const tagOf = name => `[表情: ${name}]`;
const loose = s => String(s || '').replace(/[\s·・,，。.!！?？~～]/g, '').toLowerCase();




function nameFromFile(file){
  const n = String(file || '').split(/[\\/]/).pop().replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').trim()
    .replace(/\s*[(（]\d{1,3}[)）]$|\s*-\s*(副本|copy)$|\s+copy$/i, '').trim();   
  if (!n || n.length > LIMIT.name) return '';
  if (/^[0-9a-f-]{8,}$/i.test(n) || /^\d+$/.test(n) || /^(img|image|mmexport|wx_camera|screenshot|qq|tim|微信图片)[\s_-]*\d/i.test(n)) return '';
  return realWords(n) ? n : '';
}




const JUNK = new Set(['image', 'img', 'photo', 'picture', 'pic', 'pics', 'download', 'downloaded', 'file', 'untitled', 'screenshot', 'screen shot',
  'sticker', 'stickers', 'emoji', 'gif', 'meme', 'temp', 'tmp', 'new', 'unnamed', 'default', 'output', 'export', 'avatar',
  '图片', '下载', '未命名', '截图', '屏幕截图', '表情', '表情包', '照片', '相片', '微信图片', '新建', '动图', '贴纸', '副本']);
function realWords(s){
  const n = String(s || '').trim(); if (!n || autoName(n)) return false;
  const low = n.toLowerCase().replace(/[\s_-]+/g, ' ');
  if (JUNK.has(low) || JUNK.has(low.replace(/[\s\d]+$/, ''))) return false;
  if (/[぀-ヿ㐀-鿿가-힯]/.test(n)) return !/\d{5,}/.test(n);
  const words = low.split(/[\s.·,]+/).filter(Boolean);
  return words.length > 0 && words.every(w => /^[a-z]+'?[a-z]*$/.test(w) && /[aeiouy]/.test(w)) && words.join('').length >= 2;
}
const cleanName = s => String(s == null ? '' : s).replace(/[\[\]【】〔〕:：\n\r]/g, '').trim().slice(0, LIMIT.name);

const autoName = s => /^表情\d+$/.test(String(s || ''));




const isCaptioned = r => !!r && !!r.name && !autoName(r.name) && r.captioned !== false;



function sniff(b){
  b = b instanceof Uint8Array ? b : new Uint8Array(b || []);
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return '';
}


function heif(b){
  b = b instanceof Uint8Array ? b : new Uint8Array(b || []);
  if (!(b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70)) return '';   
  const brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
  return /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(brand) ? 'image/heic' : /^(avif|avis)$/.test(brand) ? 'image/avif' : '';
}

function exif(b){
  b = b instanceof Uint8Array ? b : new Uint8Array(b || []);
  const out = { has: false, o: 1 };
  if (!(b[0] === 0xff && b[1] === 0xd8)) return out;
  for (let i = 2; i + 4 <= b.length && b[i] === 0xff;){
    const m = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
    if (m === 0xda || m === 0xd9 || len < 2) break;   
    if (m === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78 && b[i + 6] === 0x69 && b[i + 7] === 0x66){   
      out.has = true;
      const t = i + 10, le = b[t] === 0x49, end = Math.min(b.length, i + 2 + len);
      const u16 = p => p + 2 <= end ? (le ? b[p] | (b[p + 1] << 8) : (b[p] << 8) | b[p + 1]) : 0;
      const u32 = p => p + 4 <= end ? (le ? (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16)) + b[p + 3] * 0x1000000 : b[p] * 0x1000000 + ((b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3])) : 0;
      const ifd = t + u32(t + 4), n = u16(ifd);
      for (let k = 0; k < n && k < 64; k++){ const e = ifd + 2 + k * 12; if (u16(e) === 0x0112){ const o = u16(e + 8); if (o >= 1 && o <= 8) out.o = o; break; } }
      break;
    }
    i += 2 + len;
  }
  return out;
}


function unXor(b){
  b = b instanceof Uint8Array ? b : new Uint8Array(b || []);
  if (b.length < 16) return null;
  for (const [m0, m1] of [[0xff, 0xd8], [0x89, 0x50], [0x47, 0x49], [0x52, 0x49]]){
    const k = b[0] ^ m0; if ((b[1] ^ k) !== m1) continue;
    const out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b[i] ^ k;
    if (sniff(out)) return out;
  }
  return null;
}


function moving(b, mime){
  b = b instanceof Uint8Array ? b : new Uint8Array(b || []);
  const has = s => { const c = [...s].map(x => x.charCodeAt(0)); outer: for (let i = 0; i < Math.min(b.length, 4096) - c.length; i++){ for (let j = 0; j < c.length; j++) if (b[i + j] !== c[j]) continue outer; return true; } return false; };
  
  
  if (mime === 'image/webp') return (b[12] === 0x56 && b[13] === 0x50 && b[14] === 0x38 && b[15] === 0x58 && !!(b[20] & 0x02)) || has('ANIM');
  if (mime === 'image/png'){
    for (let i = 8, n = 0; i + 8 <= b.length && n < 10000; n++){
      const len = b[i] * 0x1000000 + ((b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]), t = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
      if (t === 'acTL') return true;
      if (t === 'IDAT' || t === 'IEND') return false;
      i += 12 + len;
    }
    return has('acTL');
  }
  if (mime === 'image/gif'){
    
    
    
    const subs = i => { while (i < b.length && b[i] !== 0) i += b[i] + 1; return i + 1; };
    let i = 13 + (b[10] & 0x80 ? 3 * (2 << (b[10] & 7)) : 0), frames = 0;
    while (i < b.length && frames < 2){
      if (b[i] === 0x21) i = subs(i + 2);
      else if (b[i] === 0x2c){ frames++; i = subs(i + 10 + (b[i + 9] & 0x80 ? 3 * (2 << (b[i + 9] & 7)) : 0) + 1); }
      else break;   
    }
    return frames > 1;
  }
  return false;
}

const telegram = b => (b[0] === 0x1f && b[1] === 0x8b) || (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3);






const LINK = /(https?:\/\/[^\s"'<>，,]+)/i, SHORT = /^(.*?)[\s:：,，]+([a-z0-9]{4,12}\.(?:png|gif|jpe?g|webp))\s*$/i;
function linkOf(u){
  u = String(u || '').trim().replace(/^http:\/\//i, 'https://');
  if (!u || u.length > LIMIT.url) return '';
  try { const x = new URL(u); return x.protocol === 'https:' && x.hostname.includes('.') ? x.href : ''; } catch { return ''; }
}
function links(text){
  const t = String(text == null ? '' : text).trim(), out = [];
  const one = (name, url) => { const u = linkOf(url); if (u) out.push({ name: cleanName(name), url: u }); };
  if (/^[\[{]/.test(t)){
    let j = null; try { j = JSON.parse(t); } catch { j = null; }
    if (j){
      const pick = (o, ks) => { for (const k of ks) if (o && typeof o[k] === 'string' && o[k].trim()) return o[k]; return ''; };
      const list = Array.isArray(j) ? j : j.entries && typeof j.entries === 'object' ? Object.values(j.entries) : null;
      if (list) for (const o of list){ if (o && typeof o === 'object') one(pick(o, ['name', 'key', 'title', 'meaning', 'comment']), pick(o, ['url', 'src', 'link', 'content'])); }
      else if (typeof j === 'object') for (const [k, v] of Object.entries(j)) if (typeof v === 'string') one(k, v);
      return out;
    }
  }
  for (const raw of t.split(/\r?\n/)){
    const line = raw.trim(); if (!line) continue;
    const m = LINK.exec(line);
    if (m){ one(line.replace(m[1], ' ').replace(/^[\s:：,，|\-–—]+|[\s:：,，|\-–—]+$/g, ''), m[1]); continue; }
    const c = SHORT.exec(line); if (c) one(c[1].replace(/[\s:：,，]+$/, ''), 'https://files.catbox.moe/' + c[2]);
  }
  return out;
}
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const dataURL = (u8, mime) => `data:${mime};base64,${b64(u8)}`;


let packs = [];        
let his = { who: null, set: null };
let ready = null, loaded = false;   
async function builtIn(id){
  try {
    const r = await fetch(base + 'stickers/' + id + '/pack.json', { cache: 'no-cache' }); if (!r.ok) return null;
    const j = await r.json(); if (!j || !Array.isArray(j.stickers)) return null;
    return { id, title: String(j.title || id), by: String(j.by || ''), note: String(j.note || ''), own: false,
      stickers: j.stickers.filter(s => s && s.id && s.name && s.file).map(s => ({ id: id + '.' + s.id, name: cleanName(s.name), src: base + 'stickers/' + id + '/' + s.file,
        hisSrc: typeof s.his === 'string' && /^[a-z0-9._-]+$/i.test(s.his) ? base + 'stickers/' + id + '/' + s.his : '',
        mime: /\.svg$/i.test(s.file) ? 'image/svg+xml' : 'image/png', moving: false, pack: id, captioned: true, also: Array.isArray(s.also) ? s.also.map(cleanName).filter(Boolean) : [] })) };
  } catch { return null; }
}
async function hers(){
  const M = core(); if (!M || !M.myRecords) return [];
  let list = []; try { list = await M.myRecords.list(TYPE); } catch { list = []; }
  return list.filter(r => r && typeof r.src === 'string' && (/^data:image\/(png|jpeg|gif|webp);base64,/.test(r.src) || (r.link && linkOf(r.src) === r.src)))
    .sort((a, b) => (a.at || 0) - (b.at || 0))
    .map(r => ({ id: r.id, name: cleanName(r.name), src: r.src, mime: r.mime || '', moving: !!r.moving, link: !!r.link, pack: 'her:' + (r.packId || r.pack || '我的'), packTitle: r.pack || '我的', at: r.at || 0,
      captioned: isCaptioned({ name: cleanName(r.name), captioned: r.captioned }) }));
}


let loadSeq = 0;
async function load(){
  const seq = ++loadSeq;
  const [ours, mine] = await Promise.all([Promise.all(BUILT_IN.map(builtIn)), hers()]);
  if (seq !== loadSeq) return ready;
  const out = ours.filter(Boolean);
  const byPack = new Map();
  for (const s of mine){ if (!byPack.has(s.pack)) byPack.set(s.pack, { id: s.pack, title: s.packTitle, by: '', own: true, stickers: [] }); byPack.get(s.pack).stickers.push(s); }
  packs = [...byPack.values()].concat(out);   
  await loadHis();
  loaded = true;
  return packs;
}
function reload(){ ready = load().catch(e => { console.error(e); return packs; }); return ready; }


let busy = 0, soonT = 0;
function soon(){ if (busy) return; clearTimeout(soonT); soonT = setTimeout(reload, 200); }
async function quietly(fn){ busy++; try { return await fn(); } finally { busy--; await reload(); } }

const DEFAULT_SET = () => ({ on: true, packs: BUILT_IN.slice() });
function boundRecords(){ const M = core(), H = M && typeof M.chatOf === 'function' ? M.chatOf() : null; return H && H.records ? H.records : M && M.records ? (typeof M.records.bound === 'function' ? M.records.bound() : M.records) : null; }
async function loadHis(){
  const M = core(), who = M ? String(M.currentId || '') : '', R = boundRecords();
  let r = null; try { r = R ? await R.get(...SET) : null; } catch {}
  if (M && String(M.currentId || '') !== who) return hisSet();   
  his = { who, set: r && typeof r === 'object' ? { on: r.on !== false, packs: Array.isArray(r.packs) ? r.packs.map(String) : DEFAULT_SET().packs } : DEFAULT_SET() };
  return his.set;
}

function hisSet(){ const M = core(), now = M ? String(M.currentId || '') : ''; return Object.assign(DEFAULT_SET(), his.who === now ? his.set || {} : {}); }
async function setHis(patch = {}){
  const R = boundRecords(); if (!R) throw new Error('no-companion');
  
  let cur = null; try { cur = await R.get(...SET); } catch {}
  const next = Object.assign(DEFAULT_SET(), cur && typeof cur === 'object' ? { on: cur.on !== false, packs: Array.isArray(cur.packs) ? cur.packs.map(String) : DEFAULT_SET().packs } : {}, patch);
  next.packs = [...new Set((next.packs || []).map(String))];
  await R.put(SET[0], { id: SET[1], on: !!next.on, packs: next.packs }, { app: 'stickers' });
  his = { who: String((core() || {}).currentId || ''), set: { on: !!next.on, packs: next.packs } };
  return hisSet();
}
const all = () => packs.flatMap(p => p.stickers);


function hisStickers(){
  const s = hisSet(); if (!s.on) return [];
  const seen = new Set(), out = [];
  for (const p of packs) if (s.packs.includes(p.id)) for (const k of p.stickers) if (k.name && k.captioned && !seen.has(k.name)) { seen.add(k.name); out.push(k); }
  return out;
}

const uncaptioned = () => all().filter(k => k.pack.startsWith('her:') && !k.captioned);


function find(name, o = {}){
  const n = cleanName(name); if (!n) return null;
  const order = o.his ? hisStickers().concat(all()) : all();
  return order.find(k => k.name === n) || order.find(k => loose(k.name) === loose(n)) || order.find(k => (k.also || []).some(a => loose(a) === loose(n))) || null;
}






function addFiles(files, o = {}){ return quietly(() => adding(files, o)); }

function addLinks(text, o = {}){ return quietly(() => adding([], Object.assign({}, o, { text }))); }
async function adding(files, o){
  const M = core(); if (!M || !M.myRecords) throw new Error('no-store');
  const pack = cleanName(o.pack) || '我的', added = [], skipped = [];
  
  const same = packs.find(p => p.own && p.title === pack), packId = same ? same.id.slice(4) : 'p' + Date.now().toString(36);
  const items = []; let bytes = 0;
  for (const f of files || []){
    const fname = String((f && (f.webkitRelativePath || f.name)) || '');
    let u8 = null; try { u8 = new Uint8Array(await f.arrayBuffer()); } catch { skipped.push({ file: fname, why: 'broken' }); continue; }
    if (u8[0] === 0x50 && u8[1] === 0x4b){
      const Z = window.ModuBackup; if (!Z || typeof Z.unzip !== 'function') { skipped.push({ file: fname, why: 'zip' }); continue; }
      let inside = null; try { inside = await Z.unzip(u8); } catch { skipped.push({ file: fname, why: 'zip' }); continue; }
      for (const [p, data] of Object.entries(inside)) items.push({ name: p, u8: data });
    } else items.push({ name: fname, u8 });
    bytes += u8.length;
    if (items.length > LIMIT.count * 2 || bytes > LIMIT.read) { skipped.push({ file: fname, why: 'full' }); break; }   
  }
  let have = all().filter(k => k.pack.startsWith('her:')).length;
  
  
  const taken = new Set(all().map(k => k.name));
  const named = (n0, file) => {
    let name = cleanName(n0) || cleanName(nameFromFile(file));
    if (name && taken.has(name)) { let i = 2; while (taken.has(name + i)) i++; name = name + i; }
    if (!name) { let i = 1; while (taken.has('表情' + i)) i++; name = '表情' + i; }
    taken.add(name); return name;
  };
  const texts = o.text ? [{ name: '', text: String(o.text) }] : [];
  const have0 = new Set(all().filter(k => k.pack.startsWith('her:')).map(k => k.src));
  for (const it of items){
    let u8 = it.u8, mime = sniff(u8);
    if (!mime && /\.dat$/i.test(it.name)) { const x = unXor(u8); if (x) { u8 = x; mime = sniff(u8); } }
    if (!mime && /\.(txt|json)$/i.test(it.name) && u8.length <= 2 * 1024 * 1024) {
      let tx = ''; try { tx = new TextDecoder().decode(u8); } catch {}
      
      if (/^\s*\{/.test(tx) && /"layers"\s*:/.test(tx) && /"fr"\s*:/.test(tx)) skipped.push({ file: it.name, why: 'telegram' }); else if (tx) texts.push({ name: it.name, text: tx });
      continue;
    }
    if (!mime && (telegram(u8) || /\.(tgs|webm)$/i.test(it.name))) { skipped.push({ file: it.name, why: 'telegram' }); continue; }
    const hf = mime ? '' : heif(u8);
    if (!mime && !hf) { if (!/(^|\/)\.|\.(md|ini|db)$/i.test(it.name)) skipped.push({ file: it.name, why: 'not-picture' }); continue; }
    if (have >= LIMIT.count) { skipped.push({ file: it.name, why: 'full' }); continue; }
    
    
    let src = '', mv = mime ? moving(u8, mime) : false, out = mime, small = false;
    if (mv) { if (u8.length > LIMIT.keep) { skipped.push({ file: it.name, why: 'too-big' }); continue; } src = dataURL(u8, mime); }
    else {
      
      
      try { const r = await shrink(u8, mime || hf); src = r.src; out = r.mime; small = !!r.shrunk; }
      catch (e) { skipped.push({ file: it.name, why: e && e.message === 'memory' ? 'memory' : hf === 'image/heic' ? 'heic' : 'broken' }); continue; }
    }
    if (have0.has(src)) { skipped.push({ file: it.name, why: 'same' }); continue; }   
    have0.add(src);
    
    const name = named('', it.name);
    const rec = await M.myRecords.put(TYPE, { name, src, mime: out, moving: mv, pack, packId, from: 'hers', captioned: false }, { app: 'stickers' });
    added.push(Object.assign({ id: rec.id, name }, small ? { shrunk: true } : {}, mv ? { moving: true } : {})); have++;
  }
  
  const seen = have0;
  for (const tx of texts){
    const list = links(tx.text);
    if (!list.length && tx.text.trim()) { skipped.push({ file: tx.name || 'text', why: 'bad-link' }); continue; }
    for (const l of list){
      if (seen.has(l.url)) continue;
      if (have >= LIMIT.count) { skipped.push({ file: l.url, why: 'full' }); continue; }
      const ext = (/\.(png|gif|jpe?g|webp)(?:[?#]|$)/i.exec(l.url) || [])[1] || '';
      const mime = ext ? 'image/' + ext.toLowerCase().replace('jpg', 'jpeg') : '';
      let file = l.url.split(/[?#]/)[0]; try { file = decodeURIComponent(file); } catch {}
      const name = named(l.name, file);
      
      const rec = await M.myRecords.put(TYPE, { name, src: l.url, link: true, mime, moving: mime === 'image/gif', pack, packId, from: 'hers', captioned: !!cleanName(l.name) && !autoName(name) }, { app: 'stickers' });
      added.push({ id: rec.id, name }); seen.add(l.url); have++;
    }
  }
  return { added, skipped, pack: 'her:' + packId };
}









async function shrink(u8, mime){
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    if (!/^image\/(png|jpeg|gif|webp)$/.test(mime)) throw new Error('cannot-open');
    return { src: dataURL(u8, mime), mime };   
  }
  const ex = mime === 'image/jpeg' ? exif(u8) : { has: false, o: 1 };
  const img = await openPicture(u8, mime);
  try {
    const nw = img.naturalWidth, nh = img.naturalHeight; if (!nw || !nh) throw new Error('cannot-open');
    
    const o = ex.o > 1 && !(await turnsByExif()) ? ex.o : 1;
    let k = Math.min(1, LIMIT.side / Math.max(nw, nh));
    const fits = s => !!s && s.length * 0.75 <= LIMIT.aim;
    for (let round = 0; round < 8; round++){
      const c = drawn(img, nw, nh, Math.max(1, Math.round(nw * k)), Math.max(1, Math.round(nh * k)), o);
      const out = s => ({ src: s, mime: s.slice(5, s.indexOf(';')), shrunk: k < 1 });
      
      
      
      if (k === 1){
        const exact = lossless(c);
        if (!exact) throw new Error('memory');   
        if (fits(exact)) return out(exact);
      }
      
      
      const alpha = mime !== 'image/jpeg' && seeThrough(c);
      let wrote = false;
      for (const q of [0.92, 0.85, 0.78, 0.7, 0.6, 0.5]){
        const s = written(c, 'image/webp', q) || (alpha ? written(c, 'image/png') : written(c, 'image/jpeg', q));
        if (s) wrote = true;
        if (fits(s)) return out(s);
        if (/^data:image\/png/.test(s)) break;   
      }
      if (!wrote) throw new Error('memory');   
      k *= 0.8;   
    }
    throw new Error('memory');
  } finally { if (img._url) URL.revokeObjectURL(img._url); }
}


function lossless(c){
  const w = written(c, 'image/webp', 1);
  if (w){ let head = ''; try { head = atob(w.slice(w.indexOf(',') + 1, w.indexOf(',') + 1 + 64)); } catch {} if (head.includes('VP8L')) return w; }
  return written(c, 'image/png');
}
const written = (c, type, q) => { try { const s = c.toDataURL(type, q); return s.startsWith('data:' + type + ';') ? s : ''; } catch { return ''; } };

function openPicture(u8, mime){
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(new Blob([u8], { type: mime })), img = new Image();
    img._url = url; img.decoding = 'async';
    
    const t = setTimeout(() => { img.onload = img.onerror = null; URL.revokeObjectURL(url); rej(new Error('cannot-open')); }, 30000);
    img.onload = () => { clearTimeout(t); res(img); }; img.onerror = () => { clearTimeout(t); URL.revokeObjectURL(url); rej(new Error('cannot-open')); };
    img.src = url;
  });
}



function drawn(img, nw, nh, w, h, o){
  let cur = img, cw = nw, ch = nh;
  while (cw / 2 >= w * 1.5 && ch / 2 >= h * 1.5){
    const t = document.createElement('canvas'); t.width = Math.round(cw / 2); t.height = Math.round(ch / 2);
    const tg = t.getContext('2d'); if (!tg) throw new Error('memory');
    tg.drawImage(cur, 0, 0, t.width, t.height); cur = t; cw = t.width; ch = t.height;
  }
  const c = document.createElement('canvas'), turned = o >= 5;
  c.width = turned ? h : w; c.height = turned ? w : h;
  const g = c.getContext('2d'); if (!g) throw new Error('memory');
  g.imageSmoothingQuality = 'high';
  turn(g, o, w, h);
  g.drawImage(cur, 0, 0, w, h);
  return c;
}

function turn(g, o, w, h){
  const m = { 2: [-1, 0, 0, 1, w, 0], 3: [-1, 0, 0, -1, w, h], 4: [1, 0, 0, -1, 0, h], 5: [0, 1, 1, 0, 0, 0], 6: [0, 1, -1, 0, h, 0], 7: [0, -1, -1, 0, h, w], 8: [0, -1, 1, 0, 0, w] }[o];
  if (m) g.transform(...m);
}

function seeThrough(c){
  try { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true; } catch {}
  return false;
}

let turnsP = null;
function turnsByExif(){
  if (!turnsP) turnsP = (async () => {
    try {
      const c = document.createElement('canvas'); c.width = 2; c.height = 1; c.getContext('2d').fillRect(0, 0, 2, 1);
      const j = Uint8Array.from(atob(c.toDataURL('image/jpeg').split(',')[1]), x => x.charCodeAt(0));
      const app1 = [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0];
      const b = new Uint8Array(j.length + app1.length); b.set(j.subarray(0, 2)); b.set(app1, 2); b.set(j.subarray(2), 2 + app1.length);
      const im = await openPicture(b, 'image/jpeg'); URL.revokeObjectURL(im._url);
      return im.naturalWidth === 1 && im.naturalHeight === 2;
    } catch { return true; }
  })();
  return turnsP;
}
function rename(id, name){ return quietly(() => renaming(id, name)); }

async function renaming(id, name){
  const M = core(), r = await M.myRecords.get(TYPE, id); if (!r) return null;
  let n = cleanName(name); if (!n) return r;
  const taken = new Set(all().filter(k => k.id !== id).map(k => k.name));
  if (taken.has(n)) { let i = 2; while (taken.has(n + i)) i++; n = n + i; }
  await M.myRecords.put(TYPE, Object.assign(r, { name: n, captioned: true }), { app: 'stickers' });
  const k = all().find(x => x.id === id); if (k) k.name = n;   
  return n;
}


function caption(list){
  return quietly(async () => { const out = []; for (const x of [].concat(list || [])) { const c = cleanName(x && x.caption); out.push(c ? String(await renaming(x.id, c) || '') : ''); } return out; });
}
function remove(ids){ return quietly(async () => { const M = core(); for (const id of [].concat(ids || [])) { try { await M.myRecords.remove(TYPE, id); } catch {} } }); }

function renamePack(id, to){
  return quietly(async () => {
    const M = core(), t = cleanName(to), p = packs.find(x => x.own && x.id === id); if (!t || !p) return p ? p.title : '';
    for (const k of p.stickers) { const r = await M.myRecords.get(TYPE, k.id); if (r) await M.myRecords.put(TYPE, Object.assign(r, { pack: t, packId: id.slice(4) }), { app: 'stickers' }); }
    return t;
  });
}


const RECENT = 6;




const CHAT_KINDS = new Set(['chat', 'reach', 'reply-later', 'promise', 'invite', 'next']);
const inChat = ctx => !!(ctx && ctx.opts && CHAT_KINDS.has(ctx.opts.kind));
function stickerRule(ctx){
  const M = core();
  if (!inChat(ctx)) return '';
  
  const away = !!(ctx.opts && (ctx.opts.call || ctx.opts.where === 'scene')), unread = !!(M && his.who !== String(M.currentId || ''));
  if (unread && M.currentId) loadHis().catch(() => {});   
  const msgs = (ctx.allMsgs || []).filter(m => m && !m.is_system);
  const her = ctx.user && ctx.user !== 'You' ? ctx.user : 'she', name = ctx.name || 'you';
  const herSent = msgs.slice(-20).some(m => m.is_user && tags(m.mes).names.length);
  const list = away || unread ? [] : hisStickers().slice(0, LIMIT.list).map(k => k.name);
  const lines = [];
  if (list.length){
    const recent = msgs.filter(m => !m.is_user).slice(-RECENT).some(m => tags(m.mes).names.length);
    lines.push(`Like anyone on a phone, ${name} can send a sticker (表情包): write [表情: name] alone on a line, before any tags, with a name from this list exactly: ${list.join('、')}.`);
    lines.push(recent ? `You sent a sticker a short while ago: none in this reply.`
      : `Rarely: at most one in a reply, and most replies have none. Only when it fits ${name}'s mood and the moment, the way ${name} would really use it; never in place of words ${her} needs.`);
  }
  if (herSent || list.length) lines.push(`When ${her} sends [表情: name], it is a sticker picture that means that name: answer it as a sticker, not as words ${her} typed. A name like 表情12 tells you only that ${her} sent a sticker.`);
  return lines.join('\n');
}
function install(){
  const M = core(); if (!M || typeof M.setContextBlock !== 'function') return false;
  try { M.setContextBlock('sticker', { build: stickerRule, after: 'closing', priority: 35, budget: 900 }); } catch { return false; }
  
  
  if ('keepTag' in M && typeof M.keepTag === 'function') M.keepTag(TAG);
  if (typeof M.on === 'function') M.on((ev, d) => {
    if (ev === 'loaded') loadHis().catch(() => {});
    
    
    else if (ev === 'contacts' && M.currentId && String(M.currentId) !== his.who) loadHis().catch(() => {});
    if (ev === 'records' && d && d.owner === 'her' && d.type === TYPE) soon();
    if (ev === 'records' && d && d.owner !== 'her' && d.type === SET[0]) loadHis().catch(() => {});
  });
  return true;
}
install();
reload();

window.ModuStickers = { version: '0.1', LIMIT, TAG, CHAT_KINDS: [...CHAT_KINDS], tags, strip, only, tagOf, sniff, unXor, moving, nameFromFile, autoName,
  realWords, heif, exif, uncaptioned, caption,
  load: reload, get ready(){ return ready; }, get loaded(){ return loaded; }, get packs(){ return packs.slice(); }, all, find, hisStickers, hisSet, setHis, loadHis,
  addFiles, addLinks, links, rename, remove, renamePack, stickerRule, install };
})();
