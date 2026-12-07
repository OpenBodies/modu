












(function(){
'use strict';

const CSS_KEY = 'modu-css', LOOKS_KEY = 'modu-looks', STYLE_ID = 'modu-user-css';
const FORMAT = 'modu-look/0.1', MAX_CSS = 100000, MAX_LOOKS = 20;



const LOOK_FIELDS = ['skin', 'night', 'wall', 'bubble', 'font', 'sticker', 'style', 'icons', 'frame', 'fontLatin'];   
const PART_DEFAULTS = Object.freeze({ style: '', icons: '', frame: '', fontLatin: '' });


const BRIEF_TOKENS = ['--m-bg','--m-fg','--m-fg2','--m-muted','--m-me','--m-me-fg','--m-ta','--m-ta-fg','--m-soft','--m-line','--m-ink','--m-wall','--m-dock','--m-radius','--m-bubble-radius','--m-display','--m-body','--m-font','--m-shade','--m-scrim','--m-frame',
  '--m-glass','--m-glass-fg','--m-glass-line','--m-blur','--m-on-wall','--m-on-wall2','--m-label-shadow','--m-accent','--m-accent-fg','--m-clock','--m-chat','--m-call-bg','--m-call-bg-solid','--m-call-fg','--m-here','--m-asleep','--m-busy','--m-danger','--m-art','--m-art-disc','--m-art-ring'];
const BRIEF_CLASSES = {
  frame: '.screen .bar .title .back .glass .wp .wp-img .av',
  lock: '.lk .presence .pdot .lk-date .lk-time .lk-note .lk-hint .lk-bar',
  home: '.wall .page .w .w.big .w.him .clock .greet .sub .days .grid .app .tag .dots .dock',
  chat: '.chat .b.me .b.ta .act .stamp .sticker .typing .sysline .inp .send',
  memory: '.mem .mcard .mcard.sum .hint .empty',
  lists: '.list .group .gtitle .opt .val .switch .foot',
  sheets: '.sheet .opts .btn .btn2 .toast',
};



function splitTop(s, sep){
  const out = []; let depth = 0, q = '', cur = '';
  for (let i = 0; i < s.length; i++){
    const c = s[i];
    if (q){ cur += c; if (c === q) q = ''; continue; }
    if (c === '"' || c === "'"){ q = c; cur += c; continue; }
    if (c === '(' || c === '[') depth++;
    else if ((c === ')' || c === ']') && depth > 0) depth--;
    if (c === sep && depth === 0){ out.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

const OUTSIDE = /(^|[\s>~+(,])(html|body)(?![\w-])|:root|:host|::backdrop|::view-transition/i;

function scopeSelector(sel){
  sel = sel.trim(); if (!sel) return null;
  let prefix = '', m;
  
  if ((m = /^(?:html|:root)((?:\[[^\]]*\]|\.[\w-]+)*)/i.exec(sel))){ prefix = ':root' + m[1]; sel = sel.slice(m[0].length).replace(/^\s*[>~+]?\s*/, ''); }
  
  if ((m = /^body((?:\[[^\]]*\]|\.[\w-]+)*)(?![\w-])/i.exec(sel))) sel = sel.slice(m[0].length).replace(/^\s*[>~+]?\s*/, '');
  if (OUTSIDE.test(sel)) return null;
  if (/^[>~+]/.test(sel)) return null;
  if (/^(\.phone|#phone)(?![\w-])[^\s>~+]*\s*[~+]/.test(sel)) return null;   
  const rest = !sel ? '.phone' : /^(\.phone|#phone)(?![\w-])/.test(sel) ? sel : '.phone ' + sel;
  return { sel: (prefix ? prefix + ' ' : '') + rest, selfPhone: /^(\.phone|#phone)(?![\w-])[^\s>~+]*$/.test(rest) };
}





const URL_PACK = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;
let packRules = false;
const URL_OK = /^(?:data:image\/(?:png|jpe?g|gif|webp|avif|svg\+xml)[;,]|(?![a-z][a-z0-9+.-]*:)(?!\/\/)[^\s]*$)/i;

const SELF_OK = /^(--|color$|background|font|letter-spacing|line-height|accent-color|caret-color)/i;

function cleanDecl(d, selfPhone, dropped){
  const i = d.indexOf(':'); if (i < 0) return null;
  const prop = d.slice(0, i).trim(), low = prop.toLowerCase(); let val = d.slice(i + 1).trim();
  if (!/^(--[\w-]+|-?[a-z][a-z-]*)$/i.test(prop)) { dropped.push(prop); return null; }
  const bare = val.replace(/"[^"]*"|'[^']*'/g, '""');   
  if (/\\/.test(val) || /[{};<]/.test(bare) || /expression\s*\(|javascript:|-moz-binding|behavior|image-set\s*\(|(^|[^\w-])src\s*\(|@import/i.test(val)){ dropped.push(prop); return null; }
  const urls = val.match(/url\(/gi) || [], good = [...val.matchAll(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi)];
  if (urls.length !== good.length || good.some(u => !(packRules ? URL_PACK : URL_OK).test(u[2].trim()))){ dropped.push(prop + ' url()'); return null; }
  if (selfPhone && !SELF_OK.test(low)){ dropped.push('.phone ' + prop); return null; }
  if (low === 'position' && /fixed/i.test(val)){ val = val.replace(/fixed/ig, 'absolute'); dropped.push('position:fixed→absolute'); }
  return `${prop}: ${val}`;
}
function cleanBlock(cssText, selfPhone, dropped){
  return splitTop(cssText, ';').map(d => cleanDecl(d.trim(), selfPhone, dropped)).filter(Boolean).join('; ');
}
function cleanRules(rules, dropped){
  const out = [];
  for (const r of rules){
    const type = r.constructor && r.constructor.name;
    if (type === 'CSSStyleRule'){
      const sels = splitTop(r.selectorText, ',').map(scopeSelector);
      const ok = sels.filter(Boolean);
      if (sels.length !== ok.length) dropped.push(r.selectorText);
      if (r.cssRules && r.cssRules.length) dropped.push(r.selectorText + ' { … }');   
      if (!ok.length) continue;
      const selfPhone = ok.some(s => s.selfPhone);
      const body = cleanBlock(r.style.cssText, selfPhone, dropped);
      if (body) out.push(`${ok.map(s => s.sel).join(', ')} { ${body} }`);
    } else if (type === 'CSSMediaRule' || type === 'CSSSupportsRule' || type === 'CSSContainerRule'){
      const kw = type === 'CSSMediaRule' ? '@media' : type === 'CSSSupportsRule' ? '@supports' : '@container';
      const cond = type === 'CSSMediaRule' ? r.media.mediaText : r.conditionText;
      if (/[{};\\]|url\(/i.test(cond)) { dropped.push(kw); continue; }
      const inner = cleanRules(r.cssRules, dropped);
      if (inner.length) out.push(`${kw} ${cond} { ${inner.join(' ')} }`);
    } else if (type === 'CSSKeyframesRule'){
      if (!/^[\w-]+$/.test(r.name)) { dropped.push('@keyframes'); continue; }
      const frames = [...r.cssRules].map(k => `${k.keyText} { ${cleanBlock(k.style.cssText, false, dropped)} }`);
      out.push(`@keyframes ${r.name} { ${frames.join(' ')} }`);
    } else {
      
      dropped.push('@' + String(r.cssText || type).replace(/^@/, '').split(/[\s{(]/)[0]);
    }
  }
  return out;
}


function cleanCSS(text, opts){
  packRules = !!(opts && opts.pack);
  try { return cleanText(text); } finally { packRules = false; }
}
function cleanText(text){
  const dropped = [];
  text = String(text || '');
  if (text.length > MAX_CSS) return { css: '', dropped: ['too long'] };
  
  text = text.replace(/@import[^;]*;?/gi, () => { dropped.push('@import'); return ''; });
  let rules;
  try {
    if (typeof CSSStyleSheet === 'function' && 'replaceSync' in CSSStyleSheet.prototype){ const sh = new CSSStyleSheet(); sh.replaceSync(text); rules = sh.cssRules; }
    else { const doc = document.implementation.createHTMLDocument(''); const st = doc.createElement('style'); st.textContent = text; doc.head.appendChild(st); rules = st.sheet.cssRules; }
  } catch(e){ return { css: '', dropped: ['parse'] }; }
  return { css: cleanRules(rules, dropped).join('\n'), dropped };
}


function read(k, d){ try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch { return d; } }
function write(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
function safeMode(){
  try { if (new URLSearchParams(location.search).get('safe') === '1') return true; } catch {}
  return document.documentElement.hasAttribute('data-safe');
}
function userCSS(){ const v = read(CSS_KEY, {}); return { css: typeof v.css === 'string' ? v.css : '', on: v.on !== false, pack: v.pack === true, packId: typeof v.packId === 'string' ? v.packId : '', packFp: typeof v.packFp === 'string' ? v.packFp : '' }; }
























const PACK_FAMILY = 'Modu Pack', ICONS_ID = 'modu-pack-icons', TRY_MS = 10000;
const ICON_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/, FONT_URL = /^data:font\/woff2;base64,([A-Za-z0-9+/]+={0,2})$/;


const packWorn = { id: '', fp: '', a: null, gen: 0, wgen: 0, face: null };
let packNow = { id: '', fp: '', assets: null };   
function bytesOf(dataUrl){
  const m = FONT_URL.exec(String(dataUrl || '')); if (!m) throw new Error('font');
  const s = atob(m[1]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b.buffer;
}
const inTime = (p, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(what + ': too slow')), TRY_MS))]);


async function tryFont(dataUrl){
  if (typeof FontFace !== 'function') throw new Error('font: this browser has no FontFace');
  const f = new FontFace(PACK_FAMILY + ' (try)', bytesOf(dataUrl));
  await inTime(f.load(), 'font');
  if (f.status !== 'loaded') throw new Error('font');
  return true;
}




const be32 = (x, i) => ((x[i] << 24) >>> 0) + (x[i + 1] << 16) + (x[i + 2] << 8) + x[i + 3];
async function pngWhole(b){
  let i = 8, head = null; const parts = [];
  while (i + 12 <= b.length){
    const len = be32(b, i), type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    if (i + 12 + len > b.length) return false;
    if (type === 'acTL' || type === 'fcTL' || type === 'fdAT') return false;   
    if (type === 'IHDR') head = { w: be32(b, i + 8), h: be32(b, i + 12), depth: b[i + 16], color: b[i + 17], lace: b[i + 20] };
    else if (type === 'IDAT') parts.push(b.subarray(i + 8, i + 8 + len));
    i += 12 + len;
    if (type === 'IEND') break;
  }
  const ch = head && { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[head.color];
  if (!ch || !parts.length || head.lace || head.w < 1 || head.h < 1 || head.w > 128 || head.h > 128) return false;
  const want = head.h * (1 + Math.ceil(head.w * ch * head.depth / 8)), most = 128 * (1 + 128 * 4 * 2);
  if (typeof DecompressionStream !== 'function') return null;   
  const ds = new DecompressionStream('deflate'), w = ds.writable.getWriter(), r = ds.readable.getReader();
  (async () => { try { for (const p of parts) await w.write(p); await w.close(); } catch {} })();
  
  
  const row = 1 + Math.ceil(head.w * ch * head.depth / 8);
  let got = 0;
  try { for (;;){ const { done, value } = await r.read(); if (done) break;
    for (let k = (row - got % row) % row; k < value.length; k += row) if (value[k] > 4){ r.cancel().catch(() => {}); return false; }
    got += value.length; if (got > most){ r.cancel().catch(() => {}); return false; } } }
  catch { return false; }
  return got === want;
}
async function tryIcon(dataUrl){
  if (!ICON_URL.test(String(dataUrl || ''))) throw new Error('icon');
  const s = atob(String(dataUrl).slice(String(dataUrl).indexOf(',') + 1)), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  if (await inTime(pngWhole(b), 'icon') === false) throw new Error('icon');
  if (typeof createImageBitmap !== 'function') throw new Error('icon: this browser cannot decode a picture here');
  const bm = await inTime(createImageBitmap(new Blob([b], { type: 'image/png' })), 'icon');
  const ok = bm.width > 0 && bm.height > 0 && bm.width <= 128 && bm.height <= 128;
  if (bm.close) bm.close();
  if (!ok) throw new Error('icon');
  return true;
}
function iconRules(a){
  const pixel = a.render === 'pixel';
  return Object.entries(a.icons || {}).filter(([id, u]) => /^[a-z]{1,16}$/.test(id) && ICON_URL.test(String(u || ''))).map(([id, u]) => {
    
    const tile = `.phone #s-home .app > i > svg.ic:has(> use[href="#i-${id}"])`;
    return `${tile} { background-image: url("${u}"); background-position: center; background-size: contain; background-repeat: no-repeat;${pixel ? ' image-rendering: pixelated;' : ''} }\n${tile} > use { visibility: hidden; }`;
  }).join('\n');
}
function packOff(){
  packWorn.wgen++;   
  if (packWorn.face){ try { document.fonts.delete(packWorn.face); } catch {} }
  packWorn.face = null;
  const st = document.getElementById(ICONS_ID); if (st) st.remove();
}



function packOn(a){
  const wgen = packWorn.wgen, live = () => wgen === packWorn.wgen;
  const ids = Object.entries(a.icons || {});
  Promise.all(ids.map(([id, u]) => tryIcon(u).then(() => [id, u], () => null))).then(ok => {
    if (!live()) return;
    const css = iconRules({ icons: Object.fromEntries(ok.filter(Boolean)), render: a.render });
    if (css){ const st = document.createElement('style'); st.id = ICONS_ID; st.textContent = css; document.head.appendChild(st); }
  }).catch(() => {});
  if (!a.font || typeof FontFace !== 'function' || !document.fonts) return;
  let face;
  try { face = new FontFace(PACK_FAMILY, bytesOf(a.font.data), { display: 'swap' }); } catch { return; }
  face.load().then(() => {
    if (!live()) return;   
    document.fonts.add(face); packWorn.face = face;
  }).catch(() => {});
}

function sameAssets(a, b){
  if (!a || !b) return !a && !b;
  return (a.font ? a.font.data : '') === (b.font ? b.font.data : '') && iconRules(a) === iconRules(b);
}

function put(id, fp, a, gen){
  if (gen !== packWorn.gen) return;
  a = maskSet(a);   
  if (packWorn.id === id && packWorn.fp === fp && sameAssets(packWorn.a, a)) return;   
  packOff(); packWorn.id = a ? id : ''; packWorn.fp = a ? fp : ''; packWorn.a = a || null;
  if (a) packOn(a);
}







function wearPack(id, fp){
  const gen = ++packWorn.gen;
  if (!id || !fp) return put('', '', null, gen);
  if (packNow.id === id && packNow.fp === fp) return put(id, fp, packNow.assets, gen);
  const P = window.ModuPlaza;
  if (!P || typeof P.get !== 'function' || typeof P.itemAssets !== 'function' || typeof P.fingerprint !== 'function') return put('', '', null, gen);
  
  
  
  if (packWorn.id && !(packWorn.id === id && packWorn.fp === fp)) put('', '', null, gen);
  Promise.resolve().then(() => P.get(id)).then(async rec => {
    
    const item = rec && rec.item;
    const same = !!(item && item.package && item.fingerprint === fp && await P.fingerprint(item.package) === fp);
    
    
    const modu = (document.querySelector('meta[name="modu-version"]') || {}).content || '';
    put(id, fp, same ? P.itemAssets(item, { modu }) : null, gen);
  }).catch(() => put('', '', null, gen));
}


function packStored(id){
  if (packNow.id !== id) return;
  packNow = { id: '', fp: '', assets: null };
  wearPack(...packInUse());
}
function packInUse(){ const v = userCSS(); return v.on && !safeMode() ? [v.packId, v.packFp] : ['', '']; }


function forgetPack(id){
  if (packNow.id === id) packNow = { id: '', fp: '', assets: null };
  if (packWorn.id === id){ packWorn.gen++; packWorn.id = ''; packWorn.fp = ''; packWorn.a = null; packOff(); }
  
  if (partWorn.font === id){ partWorn.gen++; partFaceOff(); }
  if (partWorn.latin === id){ partWorn.gen++; partLatinOff(); }
  if (partWorn.icons === id){ partWorn.gen++; partIconsOff(); }
}


function packState(){
  const st = document.getElementById(ICONS_ID), text = st ? st.textContent : '';
  return { id: packWorn.id, fp: packWorn.fp, font: packWorn.face ? packWorn.face.status : '', family: PACK_FAMILY, icons: (text.match(/> use \{/g) || []).length,
    name: packWorn.face && packWorn.a && packWorn.a.font ? packWorn.a.font.name : '', ids: [...text.matchAll(/#i-([a-z]+)"\]\) > use \{/g)].map(m => m[1]).sort(), held: packNow.id };
}











const parts = { font: '', icons: '', latin: '' };
const LATIN_FAMILY = 'Modu Pack Latin', LATIN_RANGE = 'U+0030-0039, U+0041-005A, U+0061-007A, U+00C0-024F, U+1E00-1EFF';
const PART_ID = /^[a-z0-9_-]{1,80}$/;
function setParts(o){
  const p = o || {};
  parts.font = typeof p.font === 'string' && PART_ID.test(p.font) ? p.font : '';
  parts.icons = p.icons === 'none' ? 'none' : typeof p.icons === 'string' && PART_ID.test(p.icons) ? p.icons : '';
  parts.latin = typeof p.latin === 'string' && PART_ID.test(p.latin) ? p.latin : '';
}
function maskSet(a){
  if (!a) return a;
  const font = parts.font ? null : a.font, icons = parts.icons ? {} : a.icons;
  return { font, icons, render: a.render };
}


const PART_ICONS_ID = 'modu-part-icons';
const partWorn = { gen: 0, font: '', fontData: '', icons: '', iconsCss: '', face: null, latin: '', latinData: '', latinFace: null };
function partFaceOff(){ if (partWorn.face){ try { document.fonts.delete(partWorn.face); } catch {} } partWorn.face = null; partWorn.font = ''; partWorn.fontData = ''; }
function partLatinOff(){ if (partWorn.latinFace){ try { document.fonts.delete(partWorn.latinFace); } catch {} } partWorn.latinFace = null; partWorn.latin = ''; partWorn.latinData = ''; }
function partIconsOff(){ const st = document.getElementById(PART_ICONS_ID); if (st) st.remove(); partWorn.icons = ''; partWorn.iconsCss = ''; }


async function partFile(rid, part){
  const P = window.ModuPlaza;
  if (!rid || !P || typeof P.get !== 'function' || typeof P.itemAssets !== 'function' || typeof P.partsOf !== 'function') return null;
  const rec = await P.get(rid).catch(() => null), item = rec && rec.item;
  const ps = item && P.partsOf(item); if (!ps || !ps.includes(part)) return null;
  const modu = (document.querySelector('meta[name="modu-version"]') || {}).content || '';
  const a = P.itemAssets(item, { modu });
  return part === 'font' ? (a && a.font) || null : a && Object.keys(a.icons || {}).length ? { icons: a.icons, render: a.render } : null;
}


function wearPartPacks(){
  const gen = ++partWorn.gen, live = () => gen === partWorn.gen;
  const fid = safeMode() ? '' : parts.font, iid = safeMode() || parts.icons === 'none' ? '' : parts.icons;
  if (partWorn.font && partWorn.font !== fid) partFaceOff();
  if (partWorn.icons && partWorn.icons !== iid) partIconsOff();
  const lid = safeMode() ? '' : parts.latin;
  if (partWorn.latin && partWorn.latin !== lid) partLatinOff();
  if (lid) partFile(lid, 'font').then(f => {
    if (!live()) return;
    if (!f){ partLatinOff(); return; }
    if (partWorn.latinFace && partWorn.latin === lid && partWorn.latinData === f.data) return;
    let face; try { face = new FontFace(LATIN_FAMILY, bytesOf(f.data), { display: 'swap', unicodeRange: LATIN_RANGE }); } catch { partLatinOff(); return; }
    face.load().then(() => { if (!live()) return; partLatinOff(); document.fonts.add(face); partWorn.latinFace = face; partWorn.latin = lid; partWorn.latinData = f.data; }).catch(() => {});
  }).catch(() => {});
  if (fid) partFile(fid, 'font').then(f => {
    if (!live()) return;
    if (!f){ partFaceOff(); return; }
    if (partWorn.face && partWorn.font === fid && partWorn.fontData === f.data) return;
    let face; try { face = new FontFace(PACK_FAMILY, bytesOf(f.data), { display: 'swap' }); } catch { partFaceOff(); return; }
    face.load().then(() => { if (!live()) return; partFaceOff(); document.fonts.add(face); partWorn.face = face; partWorn.font = fid; partWorn.fontData = f.data; }).catch(() => {});
  }).catch(() => {});
  if (iid) partFile(iid, 'icons').then(a => {
    if (!live()) return;
    if (!a){ partIconsOff(); return; }
    return Promise.all(Object.entries(a.icons).map(([id, u]) => tryIcon(u).then(() => [id, u], () => null))).then(ok => {
      if (!live()) return;
      const css = iconRules({ icons: Object.fromEntries(ok.filter(Boolean)), render: a.render });
      if (partWorn.icons === iid && partWorn.iconsCss === css) return;
      partIconsOff();
      if (css){ const st = document.createElement('style'); st.id = PART_ICONS_ID; st.textContent = css; document.head.appendChild(st); partWorn.icons = iid; partWorn.iconsCss = css; }
    });
  }).catch(() => {});
}

function partState(){
  const st = document.getElementById(PART_ICONS_ID), text = st ? st.textContent : '';
  return { font: partWorn.font, face: partWorn.face ? partWorn.face.status : '', latin: partWorn.latin, latinFace: partWorn.latinFace ? partWorn.latinFace.status : '', icons: partWorn.icons, ids: [...text.matchAll(/#i-([a-z]+)"\]\) > use \{/g)].map(m => m[1]).sort(), set: { font: parts.font, icons: parts.icons, latin: parts.latin } };
}







const FIX_ID = 'modu-user-css-fix', MIN_CONTRAST = 3;
const READABLE = [
  { id: 'ta', sel: '.b.ta', fix: '.b.ta, .phone .b.ta .act', probe: '<div class="chat"><div class="b ta">字</div></div>' },
  { id: 'me', sel: '.b.me', fix: '.b.me, .phone .b.me .act', probe: '<div class="chat"><div class="b me">字</div></div>' },
  { id: 'card', sel: '.mcard', fix: '.mcard', probe: '<div class="mem"><div class="mcard">字</div></div>' },
  { id: 'list', sel: '.group .opt > span:first-child', fix: '.group .opt > span:first-child', probe: '<div class="list"><div class="group"><button class="opt"><span>字</span></button></div></div>' },
];
function rgba(s){ const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
function over(top, under){ const a = top.a; return { r: top.r * a + under.r * (1 - a), g: top.g * a + under.g * (1 - a), b: top.b * a + under.b * (1 - a), a: 1 }; }
function lum(c){ const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
function contrast(a, b){ const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }




function stops(img){ return (String(img || '').match(/rgba?\([^)]+\)/g) || []).map(rgba).filter(c => c && c.a > 0); }
function behind(el){
  const layers = [];   
  const gcs = (el.ownerDocument && el.ownerDocument.defaultView || window).getComputedStyle;   
  for (let n = el; n && n.nodeType === 1; n = n.parentElement){
    const cs = gcs(n), c = rgba(cs.backgroundColor), g = /gradient\(/.test(cs.backgroundImage) ? stops(cs.backgroundImage) : [];
    if ((c && c.a > 0) || g.length) layers.push({ color: c && c.a > 0 ? c : null, stops: g });
    if ((c && c.a >= 1) || (g.length && g.every(x => x.a >= 1))) break;
    if (n.matches('.phone')) break;
  }
  let base = [{ r: 255, g: 255, b: 255, a: 1 }];
  for (let i = layers.length - 1; i >= 0; i--){
    const L = layers[i];
    if (L.color) base = base.map(b => over(L.color, b));
    if (L.stops.length){ const nb = []; for (const b of base) for (const s of L.stops) nb.push(over(s, b)); base = nb.slice(0, 24); }
  }
  return base;
}

function unreadable(doc){
  const document = doc || window.document, getComputedStyle = el => (document.defaultView || window).getComputedStyle(el);
  const phone = document.querySelector('.phone'); if (!phone) return [];
  const probe = document.createElement('div'); probe.id = 'modu-look-probe'; probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:absolute;inset:0;visibility:hidden;pointer-events:none;z-index:-1;overflow:hidden';
  phone.appendChild(probe);
  const bad = [];
  try {
    for (const p of READABLE){
      let el = phone.querySelector(p.sel + ':not(#modu-look-probe *)');
      if (!el){ const box = document.createElement('div'); box.innerHTML = p.probe; probe.appendChild(box); el = box.querySelector(p.sel); }
      const fg = rgba(getComputedStyle(el).color); if (!fg) continue;
      const bgs = behind(el), k = Math.min(...bgs.map(bg => contrast(over(fg, bg), bg)));
      if (k < MIN_CONTRAST) bad.push({ id: p.id, contrast: Math.round(k * 100) / 100, bgs });
    }
  } finally { probe.remove(); }
  return bad;
}
function fixText(bad){
  const dark = { r: 29, g: 27, b: 25 }, light = { r: 250, g: 248, b: 245 };
  return bad.map(b => {
    const worst = c => Math.min(...b.bgs.map(bg => contrast(c, bg)));   
    const p = READABLE.find(x => x.id === b.id), c = worst(dark) >= worst(light) ? dark : light;
    return `.phone ${p.fix} { color: rgb(${c.r}, ${c.g}, ${c.b}) !important; }`;
  }).join('\n');
}
function keepReadable(){
  let fix = document.getElementById(FIX_ID); if (fix) fix.remove();
  if (!document.getElementById(STYLE_ID)) return [];
  const bad = unreadable(); if (!bad.length) return [];
  fix = document.createElement('style'); fix.id = FIX_ID;
  fix.textContent = fixText(bad);
  document.head.appendChild(fix);
  return bad.map(b => b.id);
}


function readableFix(doc){ const bad = unreadable(doc); return bad.length ? fixText(bad) : ''; }

function watchSkin(){ const s = document.getElementById('skin'); if (s && !s.__moduLook){ s.__moduLook = true; s.addEventListener('load', () => keepReadable()); } }



function applyUserCSS(){
  const { css, on } = userCSS();
  let el = document.getElementById(STYLE_ID);
  const clean = on && css && !safeMode() ? cleanCSS(css, { pack: userCSS().pack }) : { css: '', dropped: [] };
  wearPack(...packInUse());   
  wearPartPacks();            
  watchSkin();
  if (!clean.css){ if (el) el.remove(); keepReadable(); clean.fixed = []; applied(); return clean; }
  if (!el){ el = document.createElement('style'); el.id = STYLE_ID; }
  document.head.appendChild(el);   
  el.textContent = clean.css;
  clean.fixed = keepReadable();
  applied();
  return clean;
}



const onApplied = [];
function onApply(fn){ if (typeof fn !== 'function') return () => {}; onApplied.push(fn); return () => { const i = onApplied.indexOf(fn); if (i >= 0) onApplied.splice(i, 1); }; }
function applied(){ for (const fn of onApplied.slice()){ try { fn(); } catch(e){ console.error('ModuLook.onApply', e); } } }






function setUserCSS(text, opts){
  const o = { css: String(text || ''), on: true }; if (opts && opts.pack) o.pack = true;
  const was = userCSS(), given = !!(opts && 'packId' in opts);
  const id = given ? String(opts.packId || '') : o.css ? was.packId : '';
  const fp = !id ? '' : given ? String(opts.packFp || '') : was.packFp;
  if (id){ o.packId = id; if (fp) o.packFp = fp; }
  if (given) packNow = id && fp && 'assets' in opts ? { id, fp, assets: opts.assets || null } : { id: '', fp: '', assets: null };
  write(CSS_KEY, o); return applyUserCSS();
}





let stripTaps = [];
function stripWatch(e){
  const v = userCSS(); if (!(v.on && v.pack && v.css) || safeMode()) return;
  const ph = document.querySelector('.phone'); if (!ph) return;
  const r = ph.getBoundingClientRect(), sb = document.querySelector('.phone .status');
  
  
  const sbr = sb && sb.getBoundingClientRect(), shown = !!(sbr && sbr.height > 0 && sbr.bottom > r.top);
  const strip = shown ? Math.min(96, Math.max(20, sbr.bottom - r.top)) : 20;
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.top + strip) return;
  
  
  const at = e.target && e.target.closest ? e.target : null;
  if (at && at.closest('button, a[href], [data-go], [data-pick], [data-app], [data-soon], [role="button"], input, textarea, select, label, .scrim.open')) return;
  const now = Date.now(); stripTaps = stripTaps.filter(t => now - t < 3000); stripTaps.push(now);
  if (stripTaps.length < 5) return;
  stripTaps = [];
  if (window.ModuSafe && typeof window.ModuSafe.enter === 'function') window.ModuSafe.enter();
  else { const u = new URL(location.href); u.searchParams.set('safe', '1'); location.href = u.href; }
}
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pointerdown', stripWatch, true);
function setUserCSSOn(on){ const v = userCSS(), o = { css: v.css, on: !!on }; if (v.pack) o.pack = true; if (v.packId){ o.packId = v.packId; if (v.packFp) o.packFp = v.packFp; } write(CSS_KEY, o); return applyUserCSS(); }



function looks(){ const v = read(LOOKS_KEY, []); return Array.isArray(v) ? v.filter(x => x && x.id && x.look) : []; }
function pickLook(look){ const o = {}; for (const k of LOOK_FIELDS) if (look && k in look) o[k] = look[k]; return o; }
function saveLookSnapshot(name, look){
  const list = looks(), c = userCSS();
  const snap = { format: FORMAT, id: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name || '').trim().slice(0, 30), at: Date.now(), look: pickLook(look), css: c.css, cssOn: c.on };
  if (c.pack) snap.cssPack = true;
  if (c.packId){ snap.packId = c.packId; if (c.packFp) snap.packFp = c.packFp; }   
  list.unshift(snap);
  if (list.length > MAX_LOOKS) list.length = MAX_LOOKS;
  return write(LOOKS_KEY, list) ? snap : null;   
}
function getLookSnapshot(id){ return looks().find(x => x.id === id) || null; }
function renameLookSnapshot(id, name){ const list = looks(), s = list.find(x => x.id === id); if (!s) return false; s.name = String(name || '').trim().slice(0, 30); return write(LOOKS_KEY, list); }
function removeLookSnapshot(id){ return write(LOOKS_KEY, looks().filter(x => x.id !== id)); }

function useLookSnapshot(id){
  const s = getLookSnapshot(id); if (!s) return null;
  const o = { css: s.css || '', on: s.cssOn !== false }; if (s.cssPack) o.pack = true; if (typeof s.packId === 'string' && s.packId){ o.packId = s.packId; if (typeof s.packFp === 'string' && s.packFp) o.packFp = s.packFp; } write(CSS_KEY, o); applyUserCSS();
  
  return Object.assign({}, PART_DEFAULTS, pickLook(s.look));
}













const PREVIEW_W = 390, PREVIEW_H = 844, PREVIEW_SCREENS = ['home', 'chat'];
const pvEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function previewRule(){ return "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'"; }


const pvSheets = new Map(), pvPics = new Map();
const PV_TYPES = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
const pvHere = u => { try { return new URL(u).origin === location.origin && /^https?:$/.test(location.protocol); } catch { return false; } };
function pvPic(u){
  if (!pvPics.has(u)) pvPics.set(u, (async () => {
    const ext = (/\.([a-z]+)$/i.exec(new URL(u).pathname) || [])[1], type = PV_TYPES[String(ext).toLowerCase()];
    if (!type) return '';
    const r = await fetch(u, { credentials: 'same-origin' }); if (!r.ok) return '';
    const b = new Blob([await r.arrayBuffer()], { type });
    return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => res(''); fr.readAsDataURL(b); });
  })().catch(() => ''));
  return pvPics.get(u);
}
const PV_URL = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g, PV_DATA = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;


const pvIds = [];
const pvId = a => { let i = pvIds.indexOf(a); if (i < 0){ pvIds.push(a); i = pvIds.length - 1; } return i; };

function pvSheet(name){
  const u = new URL(name, document.baseURI).href;
  if (!pvSheets.has(u)) pvSheets.set(u, (async () => {
    let t = '';
    if (pvHere(u)){ try { const r = await fetch(u, { credentials: 'same-origin' }); if (r.ok) t = await r.text(); } catch {} }
    const refs = new Set();
    const text = t.replace(PV_URL, (m, q, ref) => { let a = ''; try { a = new URL(ref, u).href; } catch {} if (!a || !pvHere(a)) return 'none'; refs.add(a); return `var(--pv-${pvId(a)})`; }).replace(/</g, '\\3c ');
    return { text, refs: [...refs] };
  })());
  return pvSheets.get(u);
}
const PV_LOOK = { skin: ['rouguang', 'modu'], night: ['auto', 'on', 'off'], bubble: ['round', 'square'], font: ['system', 'serif'] };
const PV_PICTURE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
function previewLook(pkg){
  const P = window.ModuPlaza;
  const f = P && typeof P.lookFields === 'function' ? P.lookFields(pkg || {}) : {};
  const out = {};
  for (const [k, ok] of Object.entries(PV_LOOK)) out[k] = ok.includes(f[k]) ? f[k] : ok[0];
  out.wall = f.wall === 'room' ? 'room' : typeof f.wall === 'string' && PV_PICTURE.test(f.wall) ? f.wall : '';
  return out;
}


function previewNights(pkg){ const n = previewLook(pkg).night; return n === 'on' ? ['night'] : n === 'off' ? ['day'] : ['day', 'night']; }

function previewCSS(pkg){
  const P = window.ModuPlaza, raw = pkg && typeof pkg.css === 'string' ? pkg.css : '';
  const worn = P && typeof P.wornCSS === 'function' ? P.wornCSS(raw).css : raw;
  return cleanCSS(worn, { pack: true }).css.replace(/</g, '\\3c ');
}

const PV_ICONS = ['i-signal', 'i-battery', 'i-sun', 'i-body', 'i-palette', 'i-sound', 'i-box', 'i-chat', 'i-video', 'i-book', 'i-gear', 'i-back', 'i-dots', 'i-mic', 'i-smile', 'i-plus', 'i-phone',
  
  'l-body', 'l-palette', 'l-sound', 'l-box', 'l-chat', 'l-video', 'l-book', 'l-gear'];
function previewSprite(){
  const syms = PV_ICONS.map(id => { const s = document.getElementById(id); return s && s.tagName.toLowerCase() === 'symbol' ? s.outerHTML : ''; }).join('');
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${syms}</svg>`;
}
const pvIc = id => `<svg class="ic"><use href="#${id}"/></svg>`;
const pvApp = (id, word) => `<button class="app" type="button"><i><svg class="ic"><use href="#${id}"/><use class="ln" href="#l${id.slice(1)}"/></svg></i>${word ? `<span>${word}</span>` : ''}</button>`;
function previewBody(screen, w){
  if (screen === 'chat') return `<section class="screen" id="s-chat"><div class="pad-top"></div>
    <div class="bar"><button class="back" type="button">${pvIc('i-back')}</button><div class="av sm"></div><div class="whobox"><div class="who">${w('him')}</div><small>${w('here')}</small></div><div class="sp"><button type="button">${pvIc('i-phone')}</button><button type="button">${pvIc('i-dots')}</button></div></div>
    <div class="chat" id="log"><div class="b ta">${w('ta1')}</div><div class="b me">${w('me1')}</div><div class="b ta">${w('ta2')}</div><div class="b me">${w('me2')}</div></div>
    <form class="inp"><button type="button">${pvIc('i-mic')}</button><textarea rows="1" placeholder="${w('type')}"></textarea><button type="button">${pvIc('i-smile')}</button><button type="button">${pvIc('i-plus')}</button></form></section>`;
  return `<section class="screen on-wall" id="s-home"><div class="pad-top"></div><div class="wall" id="wall"><div class="pages" id="pages"><div class="page">
    <div class="w big"><div><div class="greet">${w('greet')}</div><div class="clock">09:41</div><div class="sub">${w('date')}</div></div><div class="wx">${pvIc('i-sun')}<span>${w('here')}</span></div></div>
    <div class="w him glass wide"><div class="av"></div><div class="hbody"><div class="htop"><b>${w('him')}</b><small class="t">09:40</small></div><small>${w('line')}</small><span class="days">${w('days')}</span></div></div>
    <div class="wrow wmix"><div class="w cal glass"><div class="wd">${w('cal.wd')}</div><div class="dd">28</div><div class="ev"><span><small>${w('cal.when1')}</small><b>${w('cal.what1')}</b></span></div><div class="ev"><span><small>${w('cal.when2')}</small><b>${w('cal.what2')}</b></span></div></div><div class="grid g2">${pvApp('i-body', w('app.body'))}${pvApp('i-palette', w('app.beauty'))}${pvApp('i-sound', w('app.voice'))}${pvApp('i-box', w('app.move'))}</div></div>
    <div class="w music glass wide"><div class="art"></div><div class="mbody"><div class="mtop"><b>${w('music.title')}</b><span class="lbl">${w('music.label')}</span></div><small></small><div class="prog"><i></i></div><div class="tt"><span>1:12</span><span>3:26</span></div></div></div>
    </div></div><div class="dots"><button class="on" type="button"></button><button type="button"></button></div>
    <div class="dock">${pvApp('i-chat')}${pvApp('i-video')}${pvApp('i-book')}${pvApp('i-gear')}</div></div></section>`;
}


function pvRoot(f){
  const a = {};
  try { for (const at of document.documentElement.attributes) if (at.name === 'lang' || /^data-[a-z0-9-]+$/.test(at.name)) a[at.name] = at.value; } catch {}
  Object.assign(a, { 'data-skin': f.skin, 'data-night': f.night, 'data-bubble': f.bubble, 'data-font': f.font, 'data-wall': f.wall === 'room' ? 'room' : f.wall ? 'photo' : '' });
  return Object.entries(a).map(([k, v]) => `${k}="${pvEsc(v)}"`).join(' ');
}

function pvSize(o){
  const ph = typeof document !== 'undefined' && document.querySelector('.phone');
  const w = Number(o && o.w) || (ph && ph.clientWidth) || PREVIEW_W, h = Number(o && o.h) || (ph && ph.clientHeight) || PREVIEW_H;
  return { w: Math.max(240, Math.min(1200, Math.round(w))), h: Math.max(400, Math.min(2000, Math.round(h))) };
}




function previewDoc(pkg, opts){
  const o = opts || {}, screen = PREVIEW_SCREENS.includes(o.screen) ? o.screen : 'home';
  const T = typeof o.T === 'function' ? o.T : k => k, kit = o.kit || {}, sz = pvSize(o);
  
  const w = k => pvEsc(T(/^(app|music)\./.test(k) ? k : k === 'type' ? 'chat.placeholder' : 'look.preview.' + k));
  const f = previewLook(pkg);
  const wall = f.wall && f.wall !== 'room' ? ` style="background-image:url('${f.wall}')"` : '';
  return `<!doctype html><html ${pvRoot(f)}>
<head><meta http-equiv="Content-Security-Policy" content="${previewRule()}"><meta charset="utf-8"><meta name="viewport" content="width=${sz.w}">
<style>:root{${Object.entries(kit.pics || {}).filter(([n, d]) => /^\d+$/.test(n) && PV_DATA.test(d)).map(([n, d]) => `--pv-${n}:url("${d}");`).join('')}}</style>
<style>${typeof kit.layout === 'string' ? kit.layout : ''}</style><style>${typeof kit.skin === 'string' ? kit.skin : ''}</style>
<style>html,body{margin:0;width:${sz.w}px;height:${sz.h}px;overflow:hidden}</style>
<style id="modu-user-css">${previewCSS(pkg)}</style><style id="modu-user-css-fix">${typeof o.fix === 'string' ? o.fix.replace(/</g, '\\3c ') : ''}</style></head>
<body>${previewSprite()}<div class="phone ready" id="phone"${screen === 'home' ? ' data-on-wall' : ''}><div class="wp"><div class="wp-img" id="wpImg"${wall}></div></div>
<div class="status"><span>09:41</span><span class="sig">${pvIc('i-signal')}${pvIc('i-battery')}</span></div>
${previewBody(screen, w)}</div></body></html>`;
}



async function previewKit(skin, o){
  try {
    const [l, s] = await Promise.all([pvSheet('layout.css'), pvSheet('skins/' + (PV_LOOK.skin.includes(skin) ? skin : PV_LOOK.skin[0]) + '.css')]);
    const want = o && o.pics === false ? [] : [...new Set(l.refs.concat(s.refs))].filter(a => !/\/call-[^/]*$/.test(a) && (o && o.room || !/\/room-[^/]*$/.test(a)));
    const pics = {};
    for (const a of want){ const d = await pvPic(a); if (PV_DATA.test(d)) pics[pvId(a)] = d; }
    return { layout: l.text, skin: s.text, pics };
  } catch { return { layout: '', skin: '', pics: {} }; }
}




function previewFix(pkg, o){
  return new Promise(res => {
    let done = false; const m = document.createElement('iframe'), sz = pvSize(o);
    const end = css => { if (done) return; done = true; try { m.remove(); } catch {} res(css); };
    m.setAttribute('sandbox', 'allow-same-origin'); m.setAttribute('aria-hidden', 'true'); m.setAttribute('tabindex', '-1');
    m.style.cssText = `position:fixed;left:-30000px;top:0;width:${sz.w}px;height:${sz.h}px;border:0;visibility:hidden;pointer-events:none`;
    m.onload = () => { try { end(readableFix(m.contentDocument)); } catch { end(''); } };
    m.srcdoc = previewDoc(pkg, Object.assign({}, o, { screen: 'chat', fix: '' }));
    (document.body || document.documentElement).appendChild(m);
    setTimeout(() => end(''), 4000);
  });
}



function preview(pkg, opts){
  const o = opts || {}, box = document.createElement('div'), sz = pvSize(o);
  box.className = 'lpv'; box.dataset.screen = PREVIEW_SCREENS.includes(o.screen) ? o.screen : 'home';
  box.style.setProperty('--pw', sz.w + 'px'); box.style.setProperty('--ph', sz.h + 'px'); box.style.aspectRatio = `${sz.w} / ${sz.h}`;
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', '');
  f.setAttribute('referrerpolicy', 'no-referrer');
  f.setAttribute('allow', '');
  f.setAttribute('tabindex', '-1');
  f.setAttribute('aria-hidden', 'true');
  f.setAttribute('scrolling', 'no');
  f.width = sz.w; f.height = sz.h;
  box.appendChild(f);
  
  
  const lk = previewLook(pkg), oo = Object.assign({}, o, { w: sz.w, h: sz.h });
  previewKit(lk.skin, { room: lk.wall === 'room', pics: !o.small }).then(async kit => {
    const fix = o.small ? '' : await previewFix(pkg, Object.assign({}, oo, { kit }));
    f.srcdoc = previewDoc(pkg, Object.assign({}, oo, { kit, fix })); box.dataset.ready = '1';
  });
  const fit = () => { const k = box.clientWidth / sz.w; if (k > 0) box.style.setProperty('--k', String(k)); };
  if (typeof ResizeObserver === 'function'){ const ro = new ResizeObserver(fit); ro.observe(box); }
  (window.requestAnimationFrame || (g => setTimeout(g, 16)))(fit);
  return box;
}



function brief(T){
  const classes = Object.entries(BRIEF_CLASSES).map(([k, v]) => `${T('beauty.css.brief.' + k)}: ${v}`).join('\n');
  return T('beauty.css.brief.text', { tokens: BRIEF_TOKENS.join(' '), classes });
}




if (!window.ModuPlaza && window.ModuCore && 'plaza' in window.ModuCore) window.ModuPlaza = window.ModuCore.plaza;
window.ModuLook = {
  
  version: '0.9', FORMAT, CSS_KEY, MAX_LOOKS, FIX_ID, MIN_CONTRAST, keepReadable, LOOKS_KEY, LOOK_FIELDS, BRIEF_TOKENS, BRIEF_CLASSES,
  cleanCSS, userCSS, setUserCSS, setUserCSSOn, applyUserCSS, safeMode, brief,
  looks, saveLookSnapshot, getLookSnapshot, renameLookSnapshot, removeLookSnapshot, useLookSnapshot,
  
  PACK_FAMILY, ICONS_ID, tryFont, tryIcon, forgetPack, packState,
  packStored,
  
  preview, previewDoc, previewKit, previewNights, previewRule, PREVIEW_SCREENS, PREVIEW_W, PREVIEW_H,
  
  readableFix,
  
  onApply,
  
  setParts, partState, PART_ICONS_ID, PART_DEFAULTS,
  
  LATIN_FAMILY, LATIN_RANGE,
};
})();
