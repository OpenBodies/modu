








function partStyleIds(){ return ['lace', 'gingham', 'tulle', 'grid', 'botanic']; }
function partFrameIds(){ return ['pill', 'lace', 'star', 'tape', 'ticket']; }
function partFontIds(){ return ['system', 'plain', 'serif']; }

function partSetList(){
  return [
    ['default', { skin: 'rouguang', style: '', font: 'system', icons: '', bubble: 'round', frame: '' }],
    ['diary', { skin: 'rouguang', style: 'grid', font: 'plain', icons: 'sticker', bubble: 'round', frame: 'tape' }],
    ['tea', { skin: 'rouguang', style: 'lace', font: 'serif', icons: 'line', bubble: 'round', frame: 'lace' }],
    ['tulle', { skin: 'rouguang', style: 'tulle', font: 'plain', icons: 'line', bubble: 'round', frame: 'star' }],
    ['picnic', { skin: 'rouguang', style: 'gingham', font: 'system', icons: 'sticker', bubble: 'round', frame: 'ticket' }],
    ['botanic', { skin: 'rouguang', style: 'botanic', font: 'serif', icons: 'line', bubble: 'round', frame: 'pill' }],
  ];
}

function partRid(v){ return typeof v === 'string' && /^pack:[a-z0-9_-]{1,80}$/.test(v) ? v.slice(5) : ''; }

function partNorm(){
  if (!partStyleIds().includes(look.style)) look.style = '';
  if (look.style) look.skin = 'rouguang';
  if (!['', 'line', 'sticker'].includes(look.icons) && !partRid(look.icons)) look.icons = '';
  if (!partFrameIds().includes(look.frame)) look.frame = '';
  if (look.fontLatin && !partRid(look.fontLatin)) look.fontLatin = '';   
}


function wearParts(){
  partNorm();
  const r = document.documentElement, put = (k, v) => { if (v) r.dataset[k] = v; else delete r.dataset[k]; };
  put('style', look.style); put('frame', look.frame);
  put('icons', partRid(look.icons) ? 'pack' : look.icons);
  if (partRid(look.font)) r.dataset.font = 'pack';
  put('fontLatin', partRid(look.fontLatin) ? 'pack' : '');   
  const LK = window.ModuLook;
  if (LK && typeof LK.setParts === 'function') LK.setParts({ font: partRid(look.font), icons: look.icons === '' ? '' : partRid(look.icons) || 'none', latin: partRid(look.fontLatin) });
}



if (PK && typeof M.on === 'function') M.on((ev, d) => {
  if (ev !== 'records' || !d || d.owner !== 'her' || SAFE || !L || typeof L.partState !== 'function') return;
  const s = L.partState(), want = { font: partRid(look.font), icons: partRid(look.icons), latin: partRid(look.fontLatin) };
  const key = JSON.stringify(want);
  
  
  if ((d.type === 'plaza' || key !== partRetried) && ((want.font && s.font !== want.font) || (want.icons && s.icons !== want.icons) || (want.latin && s.latin !== want.latin))){ partRetried = key; L.applyUserCSS(); }
});
var partRetried = '';   
function partUndo(p){
  const back = (p && p.back) || {}, set = (p && p.set) || {};
  let changed = false;
  for (const k of ['font', 'icons', 'bubble', 'frame', 'fontLatin']) if (k in back && look[k] === set[k]){ look[k] = back[k]; changed = true; }
  if (changed) saveLook();
}


function partsOfRec(r){ return PK && typeof PK.partsOf === 'function' && r && r.item ? PK.partsOf(r.item) : null; }
function partLightItem(item){ const ps = PK && typeof PK.partsOf === 'function' ? PK.partsOf(item) : null; return !!(ps && !ps.includes('style')); }
function partLight(r){ return !!(r && r.item && partLightItem(r.item)); }
function partLatin(r){ const f = r && r.item && r.item.package && r.item.package.font; return !!(f && f.covers === 'latin'); }

function partValues(r, which){
  const rid = PK.recordId(r.item.id), pkg = r.item.package || {}, ps = partsOfRec(r) || [], set = {};
  for (const p of which){
    if (!ps.includes(p)) continue;
    
    if (p === 'font'){ if (partLatin(r)) set.fontLatin = 'pack:' + rid; else set.font = 'pack:' + rid; }
    if (p === 'icons') set.icons = 'pack:' + rid;
    if (p === 'bubbles'){ set.bubble = PK.lookFields(pkg).bubble; const f = pkg.look && pkg.look.frame; set.frame = partFrameIds().includes(f) ? f : ''; }
  }
  return set;
}



function partWear(r, which, fresh){ return packHeld(() => partWearIn(r, which, fresh)); }
async function partWearIn(r, which, fresh){
  if (!r || !r.item || !PK) return;
  await packSettle();
  const set = partValues(r, which || []), name = packName(r), back = {};
  if (!Object.keys(set).length) return;
  if (!fresh && Object.keys(set).every(k => look[k] === set[k])) return toast(T('beauty.parts.already', { name }));
  for (const k of Object.keys(set)) back[k] = fresh && look[k] === set[k] ? (k === 'font' ? 'system' : k === 'bubble' ? 'round' : '') : (look[k] || '');
  Object.assign(look, set); saveLook(); renderBeauty();
  if (!packOurs(r.item) && !packTrusted(r.item)) packTrial(r.item, {}, name, 0, true, null, { back, set });
  else toast(T('beauty.parts.worn', { name }));
}


async function partDirect(item, wear, from){
  await packSettle();
  let rec;
  try { rec = await PK.add(item, packOpts({ from })); }
  catch(e){ return { installed: false, said: e && e.code === 'store' ? T('beauty.pack.store') : packWhy(((e && e.why) || ['other'])[0]) }; }
  const rid = PK.recordId(item.id), wornNow = ['font', 'icons', 'fontLatin'].some(k => look[k] === 'pack:' + rid);
  if (wear || wornNow) await partWear(rec, partsOfRec(rec) || [], wornNow);
  else renderBeauty();
  return { installed: true, worn: !!wear };
}



async function partGate(){
  if (!PK || SAFE || packGateHold || packLive) return;
  const rids = ['font', 'icons', 'fontLatin'].map(k => partRid(look[k])).filter(Boolean);
  if (!rids.length) return;
  const recs = await packRecs();
  if (packGateHold || packLive) return;
  for (const rid of rids){
    const r = recs.find(x => PK.recordId(x.item.id) === rid);
    if (!r || packOurs(r.item) || packTrusted(r.item)) continue;   
    const back = {}, set = {};
    for (const k of ['font', 'icons', 'fontLatin']) if (look[k] === 'pack:' + rid){ set[k] = look[k]; back[k] = k === 'font' ? 'system' : ''; }
    packTrial(r.item, {}, packName(r), 0, true, null, { back, set });
    return;
  }
}

function partForget(r){
  if (!r || !r.item || !PK) return;
  const v = 'pack:' + PK.recordId(r.item.id); let changed = false;
  if (look.font === v){ look.font = 'system'; changed = true; }
  if (look.icons === v){ look.icons = ''; changed = true; }
  if (look.fontLatin === v){ look.fontLatin = ''; changed = true; }
  if (changed) saveLook();
}




async function partLeavePack(){ if (PK && packCssOn()) { await packSettle(); await packOff(); } }
function partStyleTiles(packOnNow){
  return partStyleIds().map(s => `<button class="look ${s === look.style && !packOnNow ? 'on' : ''}" type="button" data-style="${s}"><div class="shot pst" data-pst="${s}"><div class="pchat"><div class="b ta">${esc(T('beauty.parts.say.ta'))}</div><div class="b me">${esc(T('beauty.parts.say.me'))}</div></div></div><span>${esc(T('beauty.style.' + s))}</span></button>`).join('');
}
function partStyleWire(){
  $('looks').querySelectorAll('[data-style]').forEach(b => b.onclick = async () => {
    const s = b.dataset.style, name = T('beauty.style.' + s);
    if (s === look.style && !(PK && packCssOn())) return toast(T('beauty.skin.already', { name }));
    await partLeavePack();
    look.style = s; look.skin = 'rouguang'; saveLook(); renderBeauty();
    toast(T('beauty.skin.done', { name }));
  });
}
function partChip(row, o){
  const b = document.createElement('button'); b.type = 'button'; b.className = 'pchip' + (o.on ? ' on' : ''); b.dataset.v = o.v;
  b.setAttribute('aria-pressed', o.on ? 'true' : 'false');
  if (o.attrs) for (const [k, v] of Object.entries(o.attrs)) b.setAttribute(k, v);
  b.innerHTML = (o.html || '') + `<span class="pn"></span>`;
  b.querySelector('.pn').textContent = o.label;   
  b.onclick = o.tap;
  row.appendChild(b);
  return b;
}
const partSay = () => `<div class="pchat"><div class="b ta">${esc(T('beauty.parts.say.ta'))}</div><div class="b me">${esc(T('beauty.parts.say.me'))}</div></div>`;
function partSetRow(){
  const row = $('partSet'); if (!row) return; row.textContent = '';
  const worn = !!(PK && packCssOn());
  for (const [id, s] of partSetList()){
    const on = !worn && Object.entries(s).every(([k, v]) => (look[k] || '') === v);
    partChip(row, { v: id, label: T('beauty.parts.set.' + id), on, attrs: { 'data-pst': s.style || 'base' }, html: `<span class="pdot"></span>`, tap: async () => {
      await partLeavePack();
      Object.assign(look, s); saveLook(); renderBeauty(); toast(T('beauty.skin.done', { name: T('beauty.parts.set.' + id) }));
      partReveal(); setTimeout(partReveal, 120);   
    } });
  }
}

function partReveal(){
  for (const sel of ['#looks .look.on', '#partFont .pchip.on', '#partIcons .pchip.on', '#partBubbles .pchip.on']){
    const el = document.querySelector(sel), row = el && el.parentElement; if (!row) continue;
    const l = el.offsetLeft, r = l + el.offsetWidth;
    if (l < row.scrollLeft || r > row.scrollLeft + row.clientWidth) row.scrollLeft = Math.max(0, l - 12);
  }
}







const partDl = new Map();     
const partFailed = new Map(); 
const partStop = new Map();   
let partShelfCache = null;
async function partShelf(){
  if (!PK || SAFE || typeof PK.fetchList !== 'function') return null;   
  let r = null; try { r = await PK.fetchList('modu'); } catch {}
  const L = r && r.list; if (!L || !Array.isArray(L.entries)) return partShelfCache;   
  const want = e => !e.removed && !e.later && e.line && e.line.kind === 'look' && Array.isArray(e.line.requires) && e.line.requires.includes('parts/0.1')
    && Array.isArray(e.line.parts) && e.line.parts.length === 1 && e.line.parts[0] === 'font';
  return (partShelfCache = { source: r.source, entries: L.entries.filter(want) });
}
const partMB = n => n > 0 ? (n / 1048576 >= 0.1 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB') : '';
function partDlLabel(id){
  const v = partDl.get(id);
  return v === '' || v === undefined ? T('beauty.fonts.getting') : v === 100 ? T('beauty.fonts.adding') : v >= 0 ? T('beauty.fonts.got', { n: v }) : T('beauty.fonts.gotkb', { n: Math.round(-v / 1024) });
}

const partStopTail = id => partStop.has(id) ? ' · ' + T('beauty.fonts.stop') : '';
async function partDownload(src, e){
  const id = e.line.id; if (partDl.has(id)) return;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  partDl.set(id, ''); partFailed.delete(id); if (ctl) partStop.set(id, ctl); renderParts();
  const show = () => { const c = document.querySelector(`.pchip[data-line="${CSS.escape(id)}"] .pn`); if (c) c.textContent = partDlLabel(id) + partStopTail(id); };
  try {
    const got = await PK.fetchItem(e, { signal: ctl ? ctl.signal : undefined, progress: (g, n) => { partDl.set(id, n ? Math.min(99, Math.round(g * 100 / n)) : -g); show(); } });
    partStop.delete(id);   
    partDl.set(id, 100); show();
    if (typeof M.stageImport !== 'function' || typeof M.stageImport.apply !== 'function') throw Object.assign(new Error('nolook'), { code: 'nolook' });
    let st; try { st = await M.stageImport([got.file]); } catch(x){ throw Object.assign(new Error('refused'), { code: 'refused' }); }
    const it = ((st && st.items) || []).find(x => x.kind === 'look'); if (!it) throw Object.assign(new Error('refused'), { code: 'refused' });
    const [r] = await M.stageImport.apply({ items: [it], how: { seen: true, wear: true, from: { source: (src && src.id) || 'modu', way: 'beauty' } } });
    if (!r || !r.ok) throw Object.assign(new Error('refused'), { code: 'refused', said: r && r.said });
    if (typeof PK.markGot === 'function') await PK.markGot((src && src.id) || 'modu', id, e.line.version).catch(() => {});
  } catch(x){
    const code = (x && x.code) || 'reach'; partFailed.set(id, code);
    if (code === 'cancel') return toast(T('beauty.fonts.fail.cancel'));
    toast(x && x.said ? x.said : T(('beauty.fonts.fail.' + code) in WORDS ? 'beauty.fonts.fail.' + code : 'beauty.fonts.fail.reach'));
  } finally { partDl.delete(id); partStop.delete(id); renderParts(); }
}

function partCancel(id){ const c = partStop.get(id); if (c) c.abort(); }

function partFontChip(row, o){
  const { e, r, src, slot } = o, id = e ? e.line.id : r.item.id, rid = PK.recordId(id), v = 'pack:' + rid, on = look[slot] === v;
  const name = r ? packName(r) : (e.line.title && (e.line.title.zh || Object.values(e.line.title)[0])) || id;
  const busy = partDl.has(id), failed = !r && partFailed.has(id);
  const label = busy ? partDlLabel(id) + partStopTail(id) : failed ? T(partFailed.get(id) === 'cancel' ? 'beauty.fonts.again.cancel' : 'beauty.fonts.again', { name }) : r ? name : T('beauty.fonts.get', { name, size: partMB(Number(e.line.size) || 0) });
  const c = partChip(row, { v, label, on, attrs: { 'data-line': id, 'data-state': busy ? 'getting' : failed ? 'failed' : r ? 'have' : 'shelf' },
    html: `<span class="pfs" data-pf="${slot === 'fontLatin' ? 'latin' : 'pack'}">${esc(T(slot === 'fontLatin' ? 'beauty.fonts.say.latin' : 'beauty.parts.say.font'))}</span>`,
    tap: () => { if (busy) return partCancel(id); if (!r) return partDownload(src, e); if (on) return packSheetOf(r); partWear(r, ['font']); } });
  if (busy) c.setAttribute('aria-busy', 'true');
  return c;
}
function partFontRow(packs, shelf){
  const row = $('partFont'); if (!row) return; row.textContent = '';
  for (const f of partFontIds()) partChip(row, { v: f, label: T('beauty.font.' + f), on: look.font === f, html: `<span class="pfs" data-pf="${f}">${esc(T('beauty.parts.say.font'))}</span>`,
    tap: () => { if (look.font === f) return; look.font = f; saveLook(); renderBeauty(); } });
  partFontPacks(row, packs, shelf, false);
  const lat = $('partFontLatin'); if (!lat) return; lat.textContent = '';
  partChip(lat, { v: '', label: T('beauty.fonts.latin.none'), on: !look.fontLatin, html: `<span class="pfs" data-pf="latin-none">${esc(T('beauty.fonts.say.latin'))}</span>`,
    tap: () => { if (!look.fontLatin) return; look.fontLatin = ''; saveLook(); renderBeauty(); } });
  partFontPacks(lat, packs, shelf, true);
}
function partFontPacks(row, packs, shelf, latin){
  const slot = latin ? 'fontLatin' : 'font', had = new Set();
  for (const e of (shelf && shelf.entries) || []){
    if ((e.line.covers === 'latin') !== latin) continue;
    
    const found = packs.find(x => x.item.id === e.line.id), r = found && !found.fileless ? found : null; had.add(e.line.id);
    partFontChip(row, { e, r, src: shelf.source, slot });
  }
  for (const r of packs) if (!had.has(r.item.id) && !r.fileless && (partsOfRec(r) || []).includes('font') && partLatin(r) === latin) partFontChip(row, { r, slot });
}
const partIconSample = () => ['chat', 'diary', 'palette'];
function partIconsRow(packs){
  const row = $('partIcons'); if (!row) return; row.textContent = '';
  const worn = !!(PK && packCssOn());
  
  const lineHtml = `<span class="pic">${partIconSample().map(i => `<i><svg class="ic"><use href="#l-${i}"/></svg></i>`).join('')}</span>`;
  if (worn) partChip(row, { v: '', label: T('beauty.icons.set'), on: look.icons === '', html: lineHtml, tap: () => { if (look.icons === '') return; look.icons = ''; saveLook(); renderBeauty(); } });
  partChip(row, { v: 'line', label: T('beauty.icons.line'), on: look.icons === 'line' || (look.icons === '' && !worn), html: lineHtml,
    tap: () => { if (look.icons === 'line' || (look.icons === '' && !worn)) return; look.icons = 'line'; saveLook(); renderBeauty(); } });
  partChip(row, { v: 'sticker', label: T('beauty.icons.sticker'), on: look.icons === 'sticker', html: `<span class="pic pk">${partIconSample().map(i => `<img src="parts/sticker/${i}.png" alt="">`).join('')}</span>`,
    tap: () => { if (look.icons === 'sticker') return; look.icons = 'sticker'; saveLook(); renderBeauty(); } });
  for (const r of packs) if ((partsOfRec(r) || []).includes('icons'))
    partChip(row, { v: 'pack:' + PK.recordId(r.item.id), label: packName(r), on: look.icons === 'pack:' + PK.recordId(r.item.id), html: lineHtml, tap: () => partWear(r, ['icons']) });
}
function partBubblesRow(packs){
  const row = $('partBubbles'); if (!row) return; row.textContent = '';
  const opts = [['round', 'round', ''], ['square', 'square', '']].concat(partFrameIds().map(f => [f, 'round', f]));
  for (const [v, shape, frame] of opts){
    const on = frame ? look.frame === frame : !look.frame && look.bubble === shape;
    partChip(row, { v, label: T(frame ? 'beauty.frame.' + frame : 'beauty.bubble.' + shape), on, attrs: { 'data-pfr': frame || 'none', style: `--m-bubble-radius:${shape === 'square' ? 7 : 19}px` }, html: partSay(),
      tap: () => { if (on) return; if (frame) look.frame = frame; else { look.frame = ''; look.bubble = shape; } saveLook(); renderBeauty(); } });
  }
  for (const r of packs) if ((partsOfRec(r) || []).includes('bubbles')){
    const s = partValues(r, ['bubbles']);
    partChip(row, { v: 'pack:' + PK.recordId(r.item.id), label: packName(r), on: look.bubble === s.bubble && look.frame === s.frame, attrs: { 'data-pfr': s.frame || 'none' }, html: partSay(), tap: () => partWear(r, ['bubbles']) });
  }
}
let partSeq = 0;



let partPacksLast = [];
const PART_STRIPS = ['partSet', 'partFont', 'partFontLatin', 'partIcons', 'partBubbles'];
function partDraw(fn){
  const at = PART_STRIPS.map(id => { const r = $(id); return [r, r ? r.scrollLeft : 0]; });
  fn();
  for (const [r, x] of at) if (r) r.scrollLeft = x;
}
async function renderParts(){
  const my = ++partSeq;
  partDraw(() => { partSetRow(); partFontRow(partPacksLast, partShelfCache); partIconsRow(partPacksLast); partBubblesRow(partPacksLast); });
  const packs = (await packRecs()).filter(partLight);
  if (my !== partSeq) return;
  partPacksLast = packs;
  partDraw(() => { partIconsRow(packs); partBubblesRow(packs); partFontRow(packs, partShelfCache); });
  const shelf = await partShelf();   
  if (my !== partSeq) return;
  partDraw(() => partFontRow(packs, shelf));
}
