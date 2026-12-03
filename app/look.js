// Modu look: her own CSS and saved looks. Plain script, no build step: it
// defines window.ModuLook. The page (美化) calls it; it holds the rules, the page only draws.
//
// Her CSS is what other 小手机 users share. It is cleaned before it touches the page, so it can only
// change what is inside the phone (.phone): every selector is rewritten under .phone, html / :root may
// stay only as a condition (e.g. :root[data-night="on"]), body and anything else outside are refused,
// @import and every other @-rule that loads or registers something are dropped, url() may point only
// to this page's own files or to a data: picture, and position:fixed becomes absolute (so it stays in
// the frame). Saved in this browser (localStorage 'modu-css'). Safe mode switches it off: ?safe=1, or
// <html data-safe>, or setUserCSSOn(false).
// look 0.5: a saved look goes out as one 美化包 file and comes back in (window.ModuPlaza, app/core/look-pack.js). The pack is
// put on through these same calls (setUserCSS, saveLookSnapshot, useLookSnapshot), so it is cleaned and kept readable like
// anything she pastes, and safe mode leaves it out.
(function(){
'use strict';

const CSS_KEY = 'modu-css', LOOKS_KEY = 'modu-looks', STYLE_ID = 'modu-user-css';
const FORMAT = 'modu-look/0.1', MAX_CSS = 100000, MAX_LOOKS = 20;
// The look fields a snapshot keeps (the page's 美化 choices).
const LOOK_FIELDS = ['skin', 'night', 'wall', 'bubble', 'font', 'sticker'];   // sticker: 美化 → 表情

// The skin contract a theme may use (the variables and classes every skin styles), for the brief she copies to an AI.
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

// ---------- cleaning ----------
// Split at a top-level separator (outside quotes, (), []).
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
// One selector → the same selector under .phone, or null (refused). selfPhone: it styles .phone itself.
function scopeSelector(sel){
  sel = sel.trim(); if (!sel) return null;
  let prefix = '', m;
  // html / :root may stay as a condition only (the switches live there: data-night, data-skin, …)
  if ((m = /^(?:html|:root)((?:\[[^\]]*\]|\.[\w-]+)*)/i.exec(sel))){ prefix = ':root' + m[1]; sel = sel.slice(m[0].length).replace(/^\s*[>~+]?\s*/, ''); }
  // body is the desk around the phone: a body step is dropped, never styled
  if ((m = /^body((?:\[[^\]]*\]|\.[\w-]+)*)(?![\w-])/i.exec(sel))) sel = sel.slice(m[0].length).replace(/^\s*[>~+]?\s*/, '');
  if (OUTSIDE.test(sel)) return null;
  if (/^[>~+]/.test(sel)) return null;
  if (/^(\.phone|#phone)(?![\w-])[^\s>~+]*\s*[~+]/.test(sel)) return null;   // .phone ~ x: a sibling outside the phone
  const rest = !sel ? '.phone' : /^(\.phone|#phone)(?![\w-])/.test(sel) ? sel : '.phone ' + sel;
  return { sel: (prefix ? prefix + ' ' : '') + rest, selfPhone: /^(\.phone|#phone)(?![\w-])[^\s>~+]*$/.test(rest) };
}

// a 美化包's CSS (look 0.5) is held to one more rule than hers: url() only to a data: picture, never a file of the page.
// Since look 0.6 that picture is a PNG in base64 only, the same rule the core wears a pack with (INTERFACES §39): a look
// saved before the rule, whose CSS still holds a JPEG, GIF, WebP, AVIF or SVG picture, is worn without it (that
// declaration is dropped, and counted); the saved look itself is kept as it is, never refused and never deleted.
const URL_PACK = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;
let packRules = false;
const URL_OK = /^(?:data:image\/(?:png|jpe?g|gif|webp|avif|svg\+xml)[;,]|(?![a-z][a-z0-9+.-]*:)(?!\/\/)[^\s]*$)/i;
// On .phone itself only paint may change (its size, place and frame are the page's).
const SELF_OK = /^(--|color$|background|font|letter-spacing|line-height|accent-color|caret-color)/i;
// One declaration (from the browser's own serialisation) → cleaned text, or null with a reason.
function cleanDecl(d, selfPhone, dropped){
  const i = d.indexOf(':'); if (i < 0) return null;
  const prop = d.slice(0, i).trim(), low = prop.toLowerCase(); let val = d.slice(i + 1).trim();
  if (!/^(--[\w-]+|-?[a-z][a-z-]*)$/i.test(prop)) { dropped.push(prop); return null; }
  const bare = val.replace(/"[^"]*"|'[^']*'/g, '""');   // outside quoted strings (a data: picture has a ;)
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
      if (r.cssRules && r.cssRules.length) dropped.push(r.selectorText + ' { … }');   // nested rules: not taken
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
      // @import, @font-face, @namespace, @property, @page, @layer, @scope, …: not taken
      dropped.push('@' + String(r.cssText || type).replace(/^@/, '').split(/[\s{(]/)[0]);
    }
  }
  return out;
}
// cleanCSS(text) → { css, dropped }: pure (it parses with a detached style sheet, which loads nothing).
// opts.pack: the text came in a 美化包, so the pack rule above applies too (her own CSS is cleaned as before)
function cleanCSS(text, opts){
  packRules = !!(opts && opts.pack);
  try { return cleanText(text); } finally { packRules = false; }
}
function cleanText(text){
  const dropped = [];
  text = String(text || '');
  if (text.length > MAX_CSS) return { css: '', dropped: ['too long'] };
  // an @import never reaches the parser (a detached sheet would ignore it anyway)
  text = text.replace(/@import[^;]*;?/gi, () => { dropped.push('@import'); return ''; });
  let rules;
  try {
    if (typeof CSSStyleSheet === 'function' && 'replaceSync' in CSSStyleSheet.prototype){ const sh = new CSSStyleSheet(); sh.replaceSync(text); rules = sh.cssRules; }
    else { const doc = document.implementation.createHTMLDocument(''); const st = doc.createElement('style'); st.textContent = text; doc.head.appendChild(st); rules = st.sheet.cssRules; }
  } catch(e){ return { css: '', dropped: ['parse'] }; }
  return { css: cleanRules(rules, dropped).join('\n'), dropped };
}

// ---------- her CSS, saved in this browser ----------
function read(k, d){ try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch { return d; } }
function write(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
function safeMode(){
  try { if (new URLSearchParams(location.search).get('safe') === '1') return true; } catch {}
  return document.documentElement.hasAttribute('data-safe');
}
function userCSS(){ const v = read(CSS_KEY, {}); return { css: typeof v.css === 'string' ? v.css : '', on: v.on !== false, pack: v.pack === true, packId: typeof v.packId === 'string' ? v.packId : '', packFp: typeof v.packFp === 'string' ? v.packFp : '' }; }

// ---------- look 0.6: a pack's font and icons, worn as data ----------
// A 美化包 may carry one WOFF2 font and PNG icons for the tiles (INTERFACES §39). This file is their one owner: the pack
// never writes an @font-face or a style of its own. The font is made from the pack's bytes (new FontFace from a buffer,
// which fetches nothing) under the one family name "Modu Pack" that a pack's CSS names in its tokens; each icon is a
// background picture on the tile's own icon (the icon rule: a tile's icon is `svg.ic > use[href="#i-<id>"]` inside the
// tile's `i`, INTERFACES §39), in <style id="modu-pack-icons">, written here from a fixed rule and a URL checked again.
// Which pack is worn is `packId` in modu-css (and in a saved look): the record id in her store, never the bytes, with
// `packFp`, the fingerprint of the package that CSS came with (about 110 more bytes of localStorage). Both are written only
// for a pack that carries a font or icons. While the font loads
// she sees the system font; it swaps in when it is ready. No other face (Rubik) is touched.
//
// THE RULE (its one home is wearPack, below): whenever the look in use is applied (applyUserCSS: at boot, on every switch,
// a saved look used, a trial undone, her CSS on or off, safe mode, a pack installed or updated over the same id), the font
// and the icons worn are made exactly the ones the pack now in use carries. They replace what was on, or come off when that
// pack has none, when its record is gone (a saved look whose record was removed, a backup or a home copy without it: no
// error), or when there is no pack. What the pack carries is read from her store, and worn only when the record there is
// the very package the CSS in use came with (its fingerprint is packFp, and the package hashes to it): never a mix of two
// versions. So a look saved under version 1, used after version 2 is in, wears version 1's CSS without a font or icons
// (version 1's files are gone), and an install that never wrote its record (a crash, a second tab inside its window)
// leaves its CSS worn without them. Only while an install has not yet written its record is it what the install handed
// over (packNow, cleared by packStored whatever happened). The same pack in the same version (id and fp) is left on (no
// flicker); anything else on comes off at once, in the same task as the CSS, before the store is read; each icon is decoded
// (tryIcon) and the font loaded before either is put on the page, whichever door brought the record.
const PACK_FAMILY = 'Modu Pack', ICONS_ID = 'modu-pack-icons', TRY_MS = 10000;
const ICON_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/, FONT_URL = /^data:font\/woff2;base64,([A-Za-z0-9+/]+={0,2})$/;
// the pack whose assets are on (or on their way): its id, the version they are (fp, the package's fingerprint), the assets
// themselves, the wear's generation, and its face
const packWorn = { id: '', fp: '', a: null, gen: 0, wgen: 0, face: null };
let packNow = { id: '', fp: '', assets: null };   // what an install handed over, until its record is written (packStored)
function bytesOf(dataUrl){
  const m = FONT_URL.exec(String(dataUrl || '')); if (!m) throw new Error('font');
  const s = atob(m[1]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b.buffer;
}
const inTime = (p, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(what + ': too slow')), TRY_MS))]);
// tryFont(dataUrl) → Promise<true>: the engine loads it (and runs its sanitiser) without adding it to the page; rejects
// when it will not load. The core asks before an install saves anything.
async function tryFont(dataUrl){
  if (typeof FontFace !== 'function') throw new Error('font: this browser has no FontFace');
  const f = new FontFace(PACK_FAMILY + ' (try)', bytesOf(dataUrl));
  await inTime(f.load(), 'font');
  if (f.status !== 'loaded') throw new Error('font');
  return true;
}
// tryIcon(dataUrl) → Promise<true>: the picture decodes, at most 128 px each way
// The picture's own data must inflate whole, to exactly the rows its header promises (at most 128×128, so never more
// than 131,200 bytes are inflated): an engine may draw a broken PNG in part without an error (Chromium's <img>, Firefox's
// createImageBitmap both did), so the engine's decode alone is not the test.
const be32 = (x, i) => ((x[i] << 24) >>> 0) + (x[i + 1] << 16) + (x[i + 2] << 8) + x[i + 3];
async function pngWhole(b){
  let i = 8, head = null; const parts = [];
  while (i + 12 <= b.length){
    const len = be32(b, i), type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    if (i + 12 + len > b.length) return false;
    if (type === 'acTL' || type === 'fcTL' || type === 'fdAT') return false;   // an animated PNG: a tile does not move
    if (type === 'IHDR') head = { w: be32(b, i + 8), h: be32(b, i + 12), depth: b[i + 16], color: b[i + 17], lace: b[i + 20] };
    else if (type === 'IDAT') parts.push(b.subarray(i + 8, i + 8 + len));
    i += 12 + len;
    if (type === 'IEND') break;
  }
  const ch = head && { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[head.color];
  if (!ch || !parts.length || head.lace || head.w < 1 || head.h < 1 || head.w > 128 || head.h > 128) return false;
  const want = head.h * (1 + Math.ceil(head.w * ch * head.depth / 8)), most = 128 * (1 + 128 * 4 * 2);
  if (typeof DecompressionStream !== 'function') return null;   // this engine cannot tell: its own decode decides
  const ds = new DecompressionStream('deflate'), w = ds.writable.getWriter(), r = ds.readable.getReader();
  (async () => { try { for (const p of parts) await w.write(p); await w.close(); } catch {} })();
  // each row starts with its filter byte, 0 to 4 (WebKit draws a PNG whose rows say 9): checked where each row begins. An
  // interlaced icon is refused above, on every engine (its rows are seven passes'; WebKit drew one whose rows say 9)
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
    // the home's tiles only (#s-home: the dock, page 1, page 2), never another screen's (查手机 draws his phone's tiles alike)
    const tile = `.phone #s-home .app > i > svg.ic:has(> use[href="#i-${id}"])`;
    return `${tile} { background-image: url("${u}"); background-position: center; background-size: contain; background-repeat: no-repeat;${pixel ? ' image-rendering: pixelated;' : ''} }\n${tile} > use { visibility: hidden; }`;
  }).join('\n');
}
function packOff(){
  packWorn.wgen++;   // a font or an icon still on its way is dropped
  if (packWorn.face){ try { document.fonts.delete(packWorn.face); } catch {} }
  packWorn.face = null;
  const st = document.getElementById(ICONS_ID); if (st) st.remove();
}
// put assets `a` on: each icon decoded first and the font loaded first (one place for every door: install, a restored
// record, a saved look, setOn, boot), so an icon that does not decode keeps its line icon and a font that does not load is
// not worn; one that finishes after a later change (wgen) is dropped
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
    if (!live()) return;   // she switched again while it loaded: dropped
    document.fonts.add(face); packWorn.face = face;
  }).catch(() => {});
}
// two sets of assets are the same when their font's bytes and their icon rules are
function sameAssets(a, b){
  if (!a || !b) return !a && !b;
  return (a.font ? a.font.data : '') === (b.font ? b.font.data : '') && iconRules(a) === iconRules(b);
}
// what pack `id` in version `fp` now carries is `a` (null: nothing): made what is worn, unless a later wear has begun (gen)
function put(id, fp, a, gen){
  if (gen !== packWorn.gen) return;
  if (packWorn.id === id && packWorn.fp === fp && sameAssets(packWorn.a, a)) return;   // the same as on: left on
  packOff(); packWorn.id = a ? id : ''; packWorn.fp = a ? fp : ''; packWorn.a = a || null;
  if (a) packOn(a);
}
// THE RULE (above) is kept here: wear exactly what pack `id` carries in the version `fp` the CSS in use came with ('' takes
// everything off). Called by applyUserCSS every time. From what an install handed over while its record is not yet written
// (packNow, the same id and fingerprint), else from her store: ModuPlaza.get, then only when the record is that very
// package (its label's fingerprint is fp and the package hashes to it), ModuPlaza.itemAssets, which asks the whole check
// again, its files and all (a restored record is never trusted as it came, a record the install door would refuse wears
// nothing, and a package that is not look 0.6 carries nothing to wear). Only an install hands a copy over (packNow): setOn
// does not, so a record switched on wears its font and icons only once this read has confirmed them.
function wearPack(id, fp){
  const gen = ++packWorn.gen;
  if (!id || !fp) return put('', '', null, gen);
  if (packNow.id === id && packNow.fp === fp) return put(id, fp, packNow.assets, gen);
  const P = window.ModuPlaza;
  if (!P || typeof P.get !== 'function' || typeof P.itemAssets !== 'function' || typeof P.fingerprint !== 'function') return put('', '', null, gen);
  // what is on comes off at once, in the same task as the CSS, unless it is this very pack in this very version: another
  // pack's, or another version of this one (never a frame of one version's CSS with another's font or icons); this one's
  // go on when read
  if (packWorn.id && !(packWorn.id === id && packWorn.fp === fp)) put('', '', null, gen);
  Promise.resolve().then(() => P.get(id)).then(async rec => {
    // a record that is gone, another version, or files that fail: worn without them, no error (asked again on the next apply)
    const item = rec && rec.item;
    const same = !!(item && item.package && item.fingerprint === fp && await P.fingerprint(item.package) === fp);
    // itemAssets asks the whole check (this Modu's version given, as the install door gives it): a record the install door
    // would refuse wears nothing of its font and icons
    const modu = (document.querySelector('meta[name="modu-version"]') || {}).content || '';
    put(id, fp, same ? P.itemAssets(item, { modu }) : null, gen);
  }).catch(() => put('', '', null, gen));
}
// packStored(id): the install (or setOn) of pack `id` has written its record, or failed, or thrown: from now on what it
// carries is read from her store, never from what the install handed over, and what is worn is made that again
function packStored(id){
  if (packNow.id !== id) return;
  packNow = { id: '', fp: '', assets: null };
  wearPack(...packInUse());
}
function packInUse(){ const v = userCSS(); return v.on && !safeMode() ? [v.packId, v.packFp] : ['', '']; }
// forgetPack(id): the pack's record is gone (移除, 撤销, a trial that ran out): its assets come off now and are never taken
// from what an install handed over again
function forgetPack(id){
  if (packNow.id === id) packNow = { id: '', fp: '', assets: null };
  if (packWorn.id === id){ packWorn.gen++; packWorn.id = ''; packWorn.fp = ''; packWorn.a = null; packOff(); }
}
// what is worn now, for a check: { id, fp: the version worn (its fingerprint), font: the face's status or '', icons: the number of icon rules, name: the worn
// font's own name ('' without a face), ids: the tile ids that wear an icon, held: the id whose install copy is held ('' once\n// its record is written or the install has failed) }
function packState(){
  const st = document.getElementById(ICONS_ID), text = st ? st.textContent : '';
  return { id: packWorn.id, fp: packWorn.fp, font: packWorn.face ? packWorn.face.status : '', family: PACK_FAMILY, icons: (text.match(/> use \{/g) || []).length,
    name: packWorn.face && packWorn.a && packWorn.a.font ? packWorn.a.font.name : '', ids: [...text.matchAll(/#i-([a-z]+)"\]\) > use \{/g)].map(m => m[1]).sort(), held: packNow.id };
}
// ---------- keeping text readable ----------
// Her CSS can change a background and leave the text colour as the skin set it (a light bubble with
// his white night text). After it is applied, each part below is measured: text colour against the
// background behind it (translucent layers blended down to the first solid colour; a gradient counts
// as each of its stops; a picture counts as its fallback colour). Under 3:1, the text of that part becomes near-black or near-white,
// whichever reads better, in a second style (FIX_ID) after hers. Her text is never changed.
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
// the colours behind an element: its own background and its ancestors', blended down to solid ones.
// A gradient (background-image) is drawn over its element's background colour; each of
// its stops counts as one colour behind the text, so the text must read on all of them (lightest and
// darkest). A url() picture still counts as its fallback colour (it cannot be measured).
function stops(img){ return (String(img || '').match(/rgba?\([^)]+\)/g) || []).map(rgba).filter(c => c && c.a > 0); }
function behind(el){
  const layers = [];   // innermost first; each { color, stops }
  for (let n = el; n && n.nodeType === 1; n = n.parentElement){
    const cs = getComputedStyle(n), c = rgba(cs.backgroundColor), g = /gradient\(/.test(cs.backgroundImage) ? stops(cs.backgroundImage) : [];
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
// measure each part (a real one on the page, else a hidden probe inside the phone) → the parts under 3:1
function unreadable(){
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
function keepReadable(){
  let fix = document.getElementById(FIX_ID); if (fix) fix.remove();
  if (!document.getElementById(STYLE_ID)) return [];
  const bad = unreadable(); if (!bad.length) return [];
  const dark = { r: 29, g: 27, b: 25 }, light = { r: 250, g: 248, b: 245 };
  fix = document.createElement('style'); fix.id = FIX_ID;
  fix.textContent = bad.map(b => {
    const worst = c => Math.min(...b.bgs.map(bg => contrast(c, bg)));   // the colour that reads best on its hardest stop
    const p = READABLE.find(x => x.id === b.id), c = worst(dark) >= worst(light) ? dark : light;
    return `.phone ${p.fix} { color: rgb(${c.r}, ${c.g}, ${c.b}) !important; }`;
  }).join('\n');
  document.head.appendChild(fix);
  return bad.map(b => b.id);
}
// a skin switch loads a new skin file: measure again once it has arrived
function watchSkin(){ const s = document.getElementById('skin'); if (s && !s.__moduLook){ s.__moduLook = true; s.addEventListener('load', () => keepReadable()); } }

// Puts the cleaned CSS into the page (after the skin), or takes it out. Returns what was dropped and
// `fixed`: the parts whose text colour was changed so it stays readable.
function applyUserCSS(){
  const { css, on } = userCSS();
  let el = document.getElementById(STYLE_ID);
  const clean = on && css && !safeMode() ? cleanCSS(css, { pack: userCSS().pack }) : { css: '', dropped: [] };
  wearPack(...packInUse());   // look 0.6: exactly the font and icons of the pack in use (safe mode, off, or no pack: none)
  watchSkin();
  if (!clean.css){ if (el) el.remove(); keepReadable(); clean.fixed = []; return clean; }
  if (!el){ el = document.createElement('style'); el.id = STYLE_ID; }
  document.head.appendChild(el);   // always last, so it follows the skin even after a skin switch
  el.textContent = clean.css;
  clean.fixed = keepReadable();
  return clean;
}
// opts.pack: the text came in a 美化包 (the pack rule applies until she writes her own)
// look 0.6: opts.packId names the pack whose font and icons go with it ('' : none), opts.packFp the fingerprint of the
// package this CSS came from (its font and icons are worn only while her store holds that very package). opts.assets,
// given with them, is what that pack carries while its record is not yet written (null: nothing), until packStored(id).
// Without opts.packId the one on stays (her edit of a pack's CSS keeps its font and icons); clearing the CSS ('') takes it
// off.
function setUserCSS(text, opts){
  const o = { css: String(text || ''), on: true }; if (opts && opts.pack) o.pack = true;
  const was = userCSS(), given = !!(opts && 'packId' in opts);
  const id = given ? String(opts.packId || '') : o.css ? was.packId : '';
  const fp = !id ? '' : given ? String(opts.packFp || '') : was.packFp;
  if (id){ o.packId = id; if (fp) o.packFp = fp; }
  if (given) packNow = id && fp && 'assets' in opts ? { id, fp, assets: opts.assets || null } : { id: '', fp: '', assets: null };
  write(CSS_KEY, o); return applyUserCSS();
}
// The way out of a 美化包 by place. A pack can wait (its cover only at night, only on one screen), so the trial after an
// install cannot catch everything, and a cover takes the 5 taps on the time for itself. So while a pack's CSS is on, 5 quick
// taps in the top strip of the phone, wherever they land and whatever is drawn there, open safe mode through its own
// public way in (ModuSafe.enter). Heard on the window in the capture phase, before anything inside the phone. Her own CSS
// without a pack: nothing changes (the time's own 5 taps, safe.js, are as they were).
let stripTaps = [];
function stripWatch(e){
  const v = userCSS(); if (!(v.on && v.pack && v.css) || safeMode()) return;
  const ph = document.querySelector('.phone'); if (!ph) return;
  const r = ph.getBoundingClientRect(), sb = document.querySelector('.phone .status');
  // the strip is the status bar when one is drawn, else the top 20 px (an app screen draws its header, with the back arrow
  // and his picture, from about 22 px down: those taps are hers, not a way out)
  const sbr = sb && sb.getBoundingClientRect(), shown = !!(sbr && sbr.height > 0 && sbr.bottom > r.top);
  const strip = shown ? Math.min(96, Math.max(20, sbr.bottom - r.top)) : 20;
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.top + strip) return;
  // a tap that lands on a control that works (the back arrow, a button, a link) is ordinary use, not a way out: it does not
  // count. Under a pack that covers or switches off the controls, the tap lands on the cover or the phone, so it counts.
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

// ---------- saved looks (snapshots) ----------
// A snapshot: { format:'modu-look/0.1', id, name, at, look:{skin,night,wall,bubble,font}, css, cssOn }
function looks(){ const v = read(LOOKS_KEY, []); return Array.isArray(v) ? v.filter(x => x && x.id && x.look) : []; }
function pickLook(look){ const o = {}; for (const k of LOOK_FIELDS) if (look && k in look) o[k] = look[k]; return o; }
function saveLookSnapshot(name, look){
  const list = looks(), c = userCSS();
  const snap = { format: FORMAT, id: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name || '').trim().slice(0, 30), at: Date.now(), look: pickLook(look), css: c.css, cssOn: c.on };
  if (c.pack) snap.cssPack = true;
  if (c.packId){ snap.packId = c.packId; if (c.packFp) snap.packFp = c.packFp; }   // look 0.6: the pack (its record id) and the version (its fingerprint) whose font and icons this look wears
  list.unshift(snap);
  if (list.length > MAX_LOOKS) list.length = MAX_LOOKS;
  return write(LOOKS_KEY, list) ? snap : null;   // null: the browser's storage is full (a big photo wallpaper)
}
function getLookSnapshot(id){ return looks().find(x => x.id === id) || null; }
function renameLookSnapshot(id, name){ const list = looks(), s = list.find(x => x.id === id); if (!s) return false; s.name = String(name || '').trim().slice(0, 30); return write(LOOKS_KEY, list); }
function removeLookSnapshot(id){ return write(LOOKS_KEY, looks().filter(x => x.id !== id)); }
// Restores a snapshot's CSS and returns its look fields; the page applies those (it owns the 美化 state).
function useLookSnapshot(id){
  const s = getLookSnapshot(id); if (!s) return null;
  const o = { css: s.css || '', on: s.cssOn !== false }; if (s.cssPack) o.pack = true; if (typeof s.packId === 'string' && s.packId){ o.packId = s.packId; if (typeof s.packFp === 'string' && s.packFp) o.packFp = s.packFp; } write(CSS_KEY, o); applyUserCSS();
  return pickLook(s.look);
}

// ---------- the brief she copies to an AI ----------
// brief(T): the words line 'beauty.css.brief.text' with {tokens} and {classes} filled in.
function brief(T){
  const classes = Object.entries(BRIEF_CLASSES).map(([k, v]) => `${T('beauty.css.brief.' + k)}: ${v}`).join('\n');
  return T('beauty.css.brief.text', { tokens: BRIEF_TOKENS.join(' '), classes });
}

// The 广场's items in a page: window.ModuPlaza is the core's ModuCore.plaza, the same object. The core
// itself puts only ModuCore on the global; a core without `plaza` (a self-builder's own) leaves it undefined, and 美化
// then shows no 导出 or 导入美化包.
if (!window.ModuPlaza && window.ModuCore && 'plaza' in window.ModuCore) window.ModuPlaza = window.ModuCore.plaza;
window.ModuLook = {
  version: '0.6', FORMAT, CSS_KEY, MAX_LOOKS, FIX_ID, MIN_CONTRAST, keepReadable, LOOKS_KEY, LOOK_FIELDS, BRIEF_TOKENS, BRIEF_CLASSES,
  cleanCSS, userCSS, setUserCSS, setUserCSSOn, applyUserCSS, safeMode, brief,
  looks, saveLookSnapshot, getLookSnapshot, renameLookSnapshot, removeLookSnapshot, useLookSnapshot,
  // look 0.6: a pack's font and icons (the one family name, the icons' style, the tries before an install, the way off)
  PACK_FAMILY, ICONS_ID, tryFont, tryIcon, forgetPack, packState,
  packStored,
};
})();
