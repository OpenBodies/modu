

















(function(){
'use strict';

const TYPE = 'her-photo', MAX = 4, SIDE = 1280, QUALITY = 0.85, MAX_BYTES = 50 * 1024 * 1024;
const core = () => window.ModuCore;
const senses = () => window.ModuSenses || null;
const isData = r => !!(r && typeof r.img === 'string' && /^data:image\//.test(r.img));


const fail = (code, more) => Object.assign(new Error(code), { code }, more || {});
const nameOf = f => String((f && f.name) || '').toLowerCase();
const isHeic = f => /^image\/hei[cf]/i.test(String((f && f.type) || '')) || /\.(heic|heif)$/.test(nameOf(f));
const isGif = f => /^image\/gif$/i.test(String((f && f.type) || '')) || /\.gif$/.test(nameOf(f));
const looksPhoto = f => /^image\//i.test(String((f && f.type) || '')) || /\.(jpe?g|png|gif|webp|bmp|heic|heif|avif)$/.test(nameOf(f));

function precheck(f){
  if (!f) return 'notphoto';
  if (Number(f.size) > MAX_BYTES) return 'big';
  return looksPhoto(f) ? '' : 'notphoto';
}
function loadImg(f){
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => res({ img, url }); img.onerror = () => { URL.revokeObjectURL(url); rej(fail(isHeic(f) ? 'heic' : looksPhoto(f) ? 'unreadable' : 'notphoto')); };
    img.decoding = 'async'; img.src = url;
  });
}

function blank(c){
  try {
    const t = document.createElement('canvas'); t.width = 16; t.height = 16; const g = t.getContext('2d'); g.drawImage(c, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 250 || d[i + 1] < 250 || d[i + 2] < 250) return false;
    return true;
  } catch { return false; }
}
function canvasOf(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); return [c, g]; }

function drawSteps(src, w0, h0, w, h){
  let cur = src, cw = w0, ch = h0;
  while (cw / 2 > w * 1.01 && ch / 2 > h * 1.01){ const nw = Math.round(cw / 2), nh = Math.round(ch / 2), [c, g] = canvasOf(nw, nh); g.drawImage(cur, 0, 0, nw, nh); cur = c; cw = nw; ch = nh; }
  const [c, g] = canvasOf(w, h); g.drawImage(cur, 0, 0, w, h); return c;
}

async function shrink(f){
  const pre = precheck(f); if (pre) throw fail(pre);
  const { img, url } = await loadImg(f);
  try {
    const w0 = img.naturalWidth, h0 = img.naturalHeight;
    if (!w0 || !h0) throw fail('unreadable');
    const k = Math.min(1, SIDE / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    let c = null;
    
    if (typeof createImageBitmap === 'function' && k < 1){
      try { const bmp = await createImageBitmap(img, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); const [cc, g] = canvasOf(w, h); g.drawImage(bmp, 0, 0, w, h); if (bmp.close) bmp.close(); c = cc; } catch { c = null; }
    }
    if (!c){ const [cc, g] = canvasOf(w, h); g.drawImage(img, 0, 0, w, h); c = cc; }
    if (blank(c)) c = drawSteps(img, w0, h0, w, h);
    if (blank(c)) throw fail('unreadable');
    const data = c.toDataURL('image/jpeg', QUALITY);
    if (!/^data:image\/jpeg/.test(data)) throw fail('unreadable');
    return { img: data, w, h, gif: isGif(f) };
  } finally { URL.revokeObjectURL(url); }
}




function bind(){
  const M = core(), H = M && typeof M.chatOf === 'function' ? M.chatOf() : null;
  const R = H && H.records ? H.records : M && M.records ? (typeof M.records.bound === 'function' ? M.records.bound() : M.records) : null;
  return { H, R, who: String((H && H.id) || (M && M.currentId) || ''), her: String((M && M.store && M.store.meta && M.store.meta.user_name) || 'You') };
}
const moved = c => !!(c && c.H && typeof c.H.same === 'function' && !c.H.same());

const cache = new Map();
const loading = new Map();
const mine = who => { if (!cache.has(who)) cache.set(who, new Map()); return cache.get(who); };
const newId = k => ('hp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + '-' + k).slice(0, 64);

async function keep(c, pics){
  if (!c || !c.R) throw fail('nofolder');
  const ids = [], at = Date.now();
  for (const [k, p] of (pics || []).slice(0, MAX).entries()){
    if (!p || !/^data:image\/jpeg/.test(String(p.img || ''))) continue;
    const rec = { id: newId(k), k, img: p.img, w: Number(p.w) || 0, h: Number(p.h) || 0, desc: '', desc_by: '', at: at + k };
    const r = await c.R.put(TYPE, rec, { app: TYPE });
    mine(c.who).set(r.id, r); owner.set(r.id, c); ids.push(r.id);
  }
  return ids;
}

function load(who, R){
  if (!R) return Promise.resolve(mine(who));
  
  if (!loading.has(who)) loading.set(who, Promise.resolve().then(() => R.list(TYPE)).then(l => { const m = mine(who); for (const r of l || []) if (r && r.id && !m.has(r.id) && !dropped.has(r.id)) m.set(r.id, r); return m; }).catch(() => mine(who)));
  return loading.get(who);
}
const dropped = new Set();   
async function get(c, id){
  const m = mine(c.who); if (m.has(id)) return m.get(id);
  if (!c.R) return null;
  try { const r = await c.R.get(TYPE, id); if (r) m.set(id, r); return r; } catch { return null; }
}





async function remove(c, ids){
  let n = 0; const left = [];
  for (const id of [].concat(ids || []).map(String)){
    mine(c.who).delete(id); owner.delete(id); dropped.add(id);
    if (!c.R || typeof c.R.remove !== 'function'){ left.push(id); continue; }
    try { await c.R.remove(TYPE, id); n++; } catch (e) { console.error(e); left.push(id); }
  }
  if (left.length){ later(c.who, left); throw fail('photo-left', { ids: left, removed: n }); }
  return n;
}

const OWED = 'modu-her-photo-gone';
function owed(){ try { const o = JSON.parse(localStorage.getItem(OWED) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
function setOwed(o){ try { const k = Object.keys(o).filter(w => o[w] && o[w].length); if (k.length) localStorage.setItem(OWED, JSON.stringify(Object.fromEntries(k.map(w => [w, o[w]])))); else localStorage.removeItem(OWED); } catch {} }
function later(who, ids){ if (!who) return; const o = owed(); o[who] = [...new Set([].concat(o[who] || [], ids.map(String)))].slice(-200); setOwed(o); }



async function sweep(c, msgs){
  const o = owed(), ids = (o[c.who] || []).slice(); if (!ids.length || !c.R || typeof c.R.remove !== 'function') return 0;
  const named = new Set(); for (const m of msgs || []) { const p = picOf(m); if (p) for (const id of p.ids) named.add(String(id)); }
  const still = []; let n = 0;
  for (const id of ids){
    if (named.has(id)) continue;
    try { await c.R.remove(TYPE, id); n++; mine(c.who).delete(id); dropped.add(id); } catch (e) { console.error(e); still.push(id); }
  }
  const now = owed(); now[c.who] = still.concat((now[c.who] || []).filter(id => !ids.includes(id))); setOwed(now);
  return n;
}
async function setDesc(c, id, desc, by){
  const r = await get(c, id); if (!r) return null;
  const next = Object.assign({}, r, { desc: String(desc || '').trim().slice(0, 300), desc_by: by || 'model' });
  mine(c.who).set(id, next);   
  try { const w = await c.R.put(TYPE, next, { app: TYPE }); mine(c.who).set(id, w); return w; } catch { return next; }
}






const takes = () => { const M = core(); return !!(M && 'messageParts' in M && M.messageParts && typeof M.messageParts.add === 'function'); };
function decide(s){
  const S = senses(), v = S ? S.see(s) : { state: 'unknown' };
  if (v.mind || !takes()) return { pictures: false, seen: 'nomind', why: '', state: v };
  if (v.state === 'yes') return { pictures: true, seen: 'model', why: '', state: v };
  
  
  return { pictures: false, seen: 'no', why: v.state === 'no' ? 'cannot' : v.state === 'nomodel' ? 'nomodel' : 'untried', state: v };
}


const picOf = m => m && m.is_user && m.extra && m.extra.modu_pic && Array.isArray(m.extra.modu_pic.ids) && m.extra.modu_pic.ids.length ? m.extra.modu_pic : null;

const LINES = {
  sent: 'She sent you a photo.',
  shows: 'She shows you a photo on her phone.',
  sentN: n => `She sent you ${n} photos.`,
  showsN: n => `She shows you ${n} photos on her phone.`,
  notLoaded: 'She sent you a photo, but it did not load on your phone: you cannot see what is in it. Do not describe it or guess. Answer as someone whose photo did not load; you may ask her what it shows.',
  notLoadedN: n => `She sent you ${n} photos, but they did not load on your phone: you cannot see what is in them. Do not describe them or guess. Answer as someone whose photos did not load; you may ask her what they show.`,
  notSeenScene: 'She shows you a photo on her phone, but you cannot make out what is in it. Do not describe it or guess. Answer as someone who could not see it; you may ask her what it shows.',
  earlier: d => `A photo she sent earlier. What it shows: ${d}`,
  earlierLost: 'A photo she sent earlier; what it showed was not kept.',
  
  
  loadedNow: 'The photo she sent a little earlier has loaded now.',
  loadedNowN: n => `The ${n} photos she sent a little earlier have loaded now.`,
  unopened: 'She sent you a photo that you have not opened yet: you do not know what is in it. Do not describe it or guess.',
  unopenedN: n => `She sent you ${n} photos that you have not opened yet: you do not know what is in them. Do not describe them or guess.`,
  
  keepAsk: n => `After your reply, ${n > 1 ? `for each of the ${n} photos of hers you can see here, in the order she sent them,` : 'for the one photo of hers you can see here,'} add a line [看到: what it shows, in one plain sentence]. Write no such line for a photo that did not load. The phone keeps it so you remember the photo later; she never sees this line.`,
};
const GONE = ['no', 'refused', 'nomind'];
const recsOf = (m, who) => picOf(m).ids.map(id => mine(who).get(id) || null);

const done = p => !!(p && p.done);


const open = p => !done(p) && (p.seen === 'model' || !!p.again);

const answers = ctx => { const k = ctx && ctx.opts && ctx.opts.kind; return !k || k === 'chat' || k === 'reply-later'; };
function lineOf(m, ctx){
  const p = picOf(m), who = String((core() && core().currentId) || ''), recs = recsOf(m, who), n = p.ids.length;
  const scene = !!(ctx && ctx.scene), cap = String(m.mes == null ? '' : m.mes);
  const goes = !!(ctx && ctx.pictures) && open(p) && recs.some(isData);
  let head;
  if (goes && p.again) head = [`[${n > 1 ? LINES.loadedNowN(n) : LINES.loadedNow}]`];
  else if (goes) head = [`[${n > 1 ? (scene ? LINES.showsN(n) : LINES.sentN(n)) : scene ? LINES.shows : LINES.sent}]`];
  else if (!answers(ctx) && ctx && ctx.current && open(p) && !GONE.includes(p.seen)) head = [`[${n > 1 ? LINES.unopenedN(n) : LINES.unopened}]`];
  else if (GONE.includes(p.seen) || (ctx && ctx.current && !done(p))) head = [`[${scene ? LINES.notSeenScene : n > 1 ? LINES.notLoadedN(n) : LINES.notLoaded}]`];
  else head = recs.map(r => `[${r && r.desc ? LINES.earlier(r.desc) : LINES.earlierLost}]`);
  return head.join('\n') + (cap.trim() ? '\n' + cap : '');
}
function partsOf(m, ctx){
  const p = picOf(m), who = String((core() && core().currentId) || '');
  if (!(ctx && ctx.pictures) || !open(p)) return null;
  const imgs = recsOf(m, who).filter(isData);
  if (!imgs.length) return null;
  return [{ type: 'text', text: lineOf(m, ctx) }].concat(imgs.map(r => ({ type: 'image_url', image_url: { url: r.img } })));
}





const answer = m => { const M = core(); return M && 'answersHer' in M && typeof M.answersHer === 'function' ? !!M.answersHer(m) : !!(m && !m.is_user && !m.is_system); };
function turnPics(msgs){
  const out = [];
  for (let i = (msgs || []).length - 1; i >= 0; i--){ const m = msgs[i]; if (!m || m.is_system) continue; if (!m.is_user && answer(m)) break; if (picOf(m) && open(picOf(m))) out.unshift(m); }
  for (const m of msgs || []) if (picOf(m) && picOf(m).again && open(picOf(m)) && !out.includes(m)) out.push(m);
  return out.sort((a, b) => (Number(a.send_date) || 0) - (Number(b.send_date) || 0));
}
function keepRule(ctx){
  if (!ctx || !ctx.opts || !ctx.opts.pictures) return '';
  const who = String((core() && core().currentId) || ''), n = turnPics(ctx.allMsgs).reduce((a, m) => a + recsOf(m, who).filter(isData).length, 0);
  return n ? LINES.keepAsk(n) : '';
}
function install(){
  const M = core(); if (!M) return false;
  if ('messageParts' in M && M.messageParts && typeof M.messageParts.add === 'function'){
    try {
      M.messageParts.add(TYPE, { match: m => !!picOf(m), text: lineOf, parts: partsOf,
        ready: (m, o) => { const H = o && o.for, who = String((H && H.id) || M.currentId || ''); return load(who, H && H.records ? H.records : M.records); },
        
        decide: o => { const d = due(o && o.settings); return d.pictures ? { pictures: true, why: '' } : { pictures: false, why: d.why || '' }; },
        
        
        
        
        gone: (m, o) => { const H = o && o.for, c = H ? { H, R: H.records || null, who: String(H.id != null ? H.id : '') } : bind(), ids = picOf(m) ? picOf(m).ids.map(String) : [];
          if (o && o.unsaved){ for (const id of ids){ mine(c.who).delete(id); dropped.add(id); } later(c.who, ids); return 0; }
          return remove(c, ids); } });
    } catch (e) { console.error(e); }
  }
  if (typeof M.setContextBlock === 'function'){ try { M.setContextBlock(TYPE, { build: keepRule, after: 'closing', priority: 45, budget: 400 }); } catch (e) { console.error(e); } }
  if (typeof M.on === 'function') M.on((ev, d) => {
    if (ev === 'seen' && d) heard(d);
    
    
    if (ev === 'loaded' && M.currentId != null){ const c = bind(); load(c.who, c.R); sweep(c, M.store && M.store.msgs).catch(e => console.error(e)); }
  });
  return true;
}






const owner = new Map();




function carry(s){
  const M = core(), msgs = (M && M.store && M.store.msgs) || [], t = turnPics(msgs);
  if (!t.length || !takes()) return {};
  const o = due(s);
  return o.pictures ? { pictures: true } : o.ask ? { ask: o.ask } : {};
}




function due(s){
  const S = senses();
  if (S && S.needsTest(s)) return { ask: { test: true, place: '', svc: '', router: false }, why: 'untried' };
  const d = decide(s); if (!d.pictures) return { why: d.why || '' };
  const w = S && typeof S.where === 'function' ? S.where(s) : null;
  if (w && w.dest === 'chat' && !S.told(w.place)) return { ask: { test: false, place: w.place, svc: w.svc, router: !!w.router }, why: 'untold' };
  return { pictures: true };
}
async function heard(d){
  if (!d || !Array.isArray(d.ids) || !d.ids.length) return;
  const M = core(), lines = Array.isArray(d.seen) ? d.seen : [];
  const here = M && String(M.currentId || '') === String(d.contact || '') ? bind() : null;
  
  const went = [];
  for (const id of d.ids){ const c = owner.get(id) || here; if (!c) continue; const r = await get(c, id); if (isData(r)) went.push({ id, c, r }); }
  const bare = [];
  for (const [i, x] of went.entries()){ const t = String(lines[i] || '').trim(); if (t) await setDesc(x.c, x.id, t, 'model'); else if (!x.r.desc) bare.push(x); }
  if (bare.length) setTimeout(() => { describe(bare).catch(() => {}); }, 0);   
}
const SEE_ASK = 'Describe this photo in one plain sentence, in the language of the words that came with it (Chinese if there were none). Say only what it shows.';


async function describe(list){
  const M = core(); if (!M || typeof M.sideCall !== 'function') return;
  for (const { id, c, r } of list){
    if (moved(c) || (M.door && typeof M.door.outside === 'function' && M.door.outside())) return;
    const msgs = c.H && typeof c.H.msgs === 'function' ? await c.H.msgs() : (M.store && M.store.msgs) || [];
    const m = msgs.find(x => picOf(x) && picOf(x).ids.includes(id)), cap = m && m.mes ? String(m.mes) : '';
    try {
      const said = await M.sideCall('see', [{ role: 'user', content: [{ type: 'text', text: SEE_ASK + (cap ? '\nHer words with it: ' + cap.slice(0, 300) : '') }, { type: 'image_url', image_url: { url: r.img } }] }],
        Object.assign({ chat: true, max: 300, settings: M.loadSettings ? M.loadSettings() : undefined }, c.H ? { for: c.H } : {}));
      const t = String(said == null ? '' : said).replace(/\s+/g, ' ').trim();
      if (t) await setDesc(c, id, t, 'model');
    } catch {}
  }
}



async function marked(c, ids, seen, since, text){
  if (!c || !c.H || typeof c.H.msgs !== 'function') return false;
  const has = m => picOf(m) && picOf(m).ids.includes(ids[0]);
  const msgs = await c.H.msgs(); if (msgs.some(has)) return true;
  const mes = String(text || ''), hers = msgs.filter(m => m && m.is_user && !picOf(m) && Number(m.send_date) >= Number(since) && String(m.mes == null ? '' : m.mes) === mes).pop();
  if (!hers || typeof c.H.update !== 'function') return false;
  const at = hers.send_date;
  const n = await c.H.update(m => m && m.is_user && m.send_date === at && !picOf(m) && String(m.mes == null ? '' : m.mes) === mes,
    m => { m.extra = Object.assign({}, m.extra, { modu_pic: { n: ids.length, ids: ids.slice(0, MAX), seen } }); });
  return n > 0;
}


async function away(c, text, ids, seen){
  if (!c || !c.H || typeof c.H.append !== 'function') return false;
  const M = core(), t = M && typeof M.now === 'function' ? +M.now() : Date.now();
  const m = { name: c.her || 'You', is_user: true, is_name: true, send_date: t, mes: String(text || ''), extra: { modu_pic: { n: ids.length, ids, seen }, modu_unsent: Date.now() } };
  return c.H.append(m);
}

install();
window.ModuHerPhoto = { version: '0.1', MAX, SIDE, QUALITY, MAX_BYTES, TYPE, LINES, precheck, shrink, bind, moved, keep, get, remove, sweep, setDesc, decide, lineOf, partsOf, keepRule,
  carry, due, away, marked, takes, isData, picOf, heard, install };
})();
