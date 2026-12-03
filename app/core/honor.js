// app/core/honor.js: her titles (称号): the catalog, a code taken in, a picture read, her records, a badge drawn.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). It comes after api.js and is built on ModuCore's public face only (myRecords, now);
// it adds the one member ModuCore.honors, and only when there is none (a core of one's own may bring its own, or none).
// The seam is INTERFACES §40.
//
// A title is hers, never a companion's: a record of type `honor` in her store (modu-her/honor/<file id>.json), which his
// prompt never reads and her backup's my-phone/ folder carries. Each record carries its own look (`show`); one of Modu's own
// titles is drawn only from this build's catalog and only with its code, a self-builder's own x.* title from `show`. A look comes from a file she took in, so it is data: the words go in
// as text, the colours only as #rrggbb, the icon only as the `d` of one <path> and only when it holds nothing but path
// letters and numbers. Nothing from a title is ever put into the page as HTML or CSS text. Nothing is sent anywhere.
(function(M){
'use strict';
if (!M || M.honors) return;

const FORMAT = 'modu-honor/0.1', CATALOG_FORMAT = 'modu-honors/0.1', TYPE = 'honor', WRITER = 'honor';
const ID = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*){1,5}$/;
const COLOUR = /^#[0-9a-fA-F]{6}$/;
const PATH_D = /^[MmLlHhVvCcSsQqTtAaZz0-9 ,.\-]+$/;
const SHAPES = ['block'];   // a later shape this build does not know draws as `block`
const GOT = ['picture', 'typed', 'restore', 'grant'];

// The catalog: Modu's own titles, their words and their look, and each title's one shared
// code as a fingerprint. Only grows: a title, once released, never leaves it or changes its meaning.
// Kept here, in the core's own file, so a core read as one file (a worker, a Node host) has it without a fetch.
const CATALOG = {
  format: CATALOG_FORMAT,
  prefixes: { 'modu.beta': 'Modu, one per beta wave', 'modu.gh': 'Modu, GitHub (modu.gh.star: a star on OpenBodies/modu)', 'modu.event': 'reserved', 'modu.season': 'reserved',
    'modu.staff': 'reserved', 'x': 'self-builders and forks, never Modu', 'card': 'reserved, never used' },
  catalog: [
    { honor: 'modu.beta.1', since: '0.5', series: { id: 'modu.beta', n: 1 },
      show: { zh: '头号玩家', en: 'Player One', short: 'β1', shape: 'block', fg: '#4a4b4f', bg: '#f3ebe1', edge: '#b7a08a',
        icon: { view: 24, d: 'M4 8l8-4 8 4-8 4z M4 8v8l8 4V12z M20 8v8l-8 4V12z' },
        night: { fg: '#f3ebe1', bg: '#3a332c', edge: '#b7a08a' } } },
    { honor: 'modu.gh.star', since: '0.5',
      show: { zh: '零日收藏家', en: 'Day-Zero Collector', short: '★', shape: 'block', fg: '#f9f8f6', bg: '#4a4b4f', edge: '#b7a08a',
        icon: { view: 24, d: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6l-5.4 2.9 1.2-6-4.5-4.2 6.1-.7z' },
        night: { fg: '#262628', bg: '#ecebe7', edge: '#b7a08a' } } },
  ],
  grants: [
    { honor: 'modu.beta.1', fp: '2f319633572a6e5bec7511eb0a081b869eb92c2e651f23d6db027442e05d61ef' },
    { honor: 'modu.gh.star', fp: 'a7075c0bcd3795d0c586f104aa93c8b5867512b6dd64466d23d395b130825f52' },
  ],
};
const deep = o => JSON.parse(JSON.stringify(o));
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
freeze(CATALOG);
const known = id => CATALOG.catalog.find(c => c.honor === id) || null;

// --- ids --------------------------------------------------------------------------------------------------
const validId = id => typeof id === 'string' && id.length <= 48 && ID.test(id);
// whose a title is by its prefix: 'modu', 'x' (a self-builder's own), 'card' (reserved: a card can never give
// her one), or '' (anything else). Only 'modu' and 'x' are drawn; any other is kept and not drawn.
function whose(id){
  if (!validId(id)) return '';
  const head = id.split('.')[0];
  return head === 'modu' ? 'modu' : head === 'x' ? 'x' : head === 'card' ? 'card' : '';
}
// the record's file id: the title id with each `.` written as `_` (record ids allow no `.`)
const fileId = id => String(id).replace(/\./g, '_');

// --- the code: tidied, then its fingerprint --------------------------------------------------------------
// upper case; spaces, dashes and the MODU prefix taken off; O read as 0, I and L as 1 (the spec's card maker does the same)
function tidy(code){
  let c = String(code == null ? '' : code).toUpperCase().replace(/[\s\u3000]+/g, '').replace(/[-\u2010-\u2015\uff0d]/g, '');
  if (c.startsWith('MODU')) c = c.slice(4);
  return c.replace(/O/g, '0').replace(/[IL]/g, '1');
}
// SHA-256 of a text as hex: crypto.subtle where the page has it, else this file's own (a page on a plain http address has none)
function sha256Own(text){
  const b = new TextEncoder().encode(text), K = [], H = [1779033703, -1150833019, 1013904242, -1521486534, 1359893119, -1694144372, 528734635, 1541459225];
  const primes = []; for (let n = 2; primes.length < 64; n++) if (primes.every(p => n % p)) primes.push(n);
  for (const p of primes) K.push((Math.cbrt(p) % 1) * 4294967296 | 0);
  const len = b.length, padded = new Uint8Array(((len + 9 + 63) >> 6) << 6); padded.set(b); padded[len] = 0x80;
  const dv = new DataView(padded.buffer); dv.setUint32(padded.length - 4, len * 8 >>> 0); dv.setUint32(padded.length - 8, Math.floor(len / 536870912));
  const w = new Int32Array(64), r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < padded.length; o += 64){
    for (let i = 0; i < 16; i++) w[i] = dv.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++){ const a = w[i - 15], c = w[i - 2]; w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10))) | 0; }
    let [A, B, C, D, E, F, G, Hh] = H;
    for (let i = 0; i < 64; i++){
      const t1 = (Hh + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0;
      const t2 = ((r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0;
      Hh = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0;
    }
    H[0] = (H[0] + A) | 0; H[1] = (H[1] + B) | 0; H[2] = (H[2] + C) | 0; H[3] = (H[3] + D) | 0;
    H[4] = (H[4] + E) | 0; H[5] = (H[5] + F) | 0; H[6] = (H[6] + G) | 0; H[7] = (H[7] + Hh) | 0;
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
async function sha256(text, own){
  const s = !own && globalThis.crypto && globalThis.crypto.subtle;
  if (s) { try { return [...new Uint8Array(await s.digest('SHA-256', new TextEncoder().encode(text)))].map(x => x.toString(16).padStart(2, '0')).join(''); } catch {} }
  return sha256Own(text);
}
const fingerprint = (code, opts = {}) => sha256(FORMAT + '|' + tidy(code), opts.own);

// --- a title's look: what a badge is drawn from (pure, never throws) ---------------------------------------
const str = v => (typeof v === 'string' ? v : '');
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
// cut to n characters as she sees them (an emoji with its joiners, a letter with its marks: one each), controls taken out
const SEG = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null;
function chars(s, n){
  const t = str(s).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, '').trim();
  if (!t) return '';
  const parts = SEG ? Array.from(SEG.segment(t.slice(0, n * 16)), x => x.segment) : Array.from(t);
  return parts.slice(0, n).join('');
}
const colour = v => (typeof v === 'string' && COLOUR.test(v) ? v.toLowerCase() : '');
function icon(i){
  i = obj(i); if (!i) return null;
  const d = str(i.d).trim();
  if (!d || d.length > 1200 || !PATH_D.test(d) || !/^[Mm]/.test(d)) return null;
  const v = num(i.view);
  return { view: v > 0 && v <= 1024 ? v : 24, d };
}
// Does a record of one of Modu's own titles carry a code whose fingerprint is that title's grant? (her own SHA-256: sync)
const proofs = new Map();
function proven(rec, id){
  const p = obj(rec.proof), g = CATALOG.grants.find(x => x.honor === id);
  if (!p || !g || p.kind !== 'code' || typeof p.code !== 'string' || p.code.length > 64) return false;
  const c = tidy(p.code);
  if (!proofs.has(c)){ if (proofs.size > 200) proofs.clear(); proofs.set(c, sha256Own(FORMAT + '|' + c)); }
  return proofs.get(c) === g.fp;
}
const BLANK = { honor: '', known: false, drawn: false, own: false, held: 'record', zh: '', en: '', short: '', shape: 'block',
  day: { fg: '', bg: '', edge: '' }, night: { fg: '', bg: '', edge: '' }, icon: null };
// → { honor, known, drawn, own, held, zh, en, short, shape, day: { fg, bg, edge }, night: { fg, bg, edge }, icon: { view, d } | null }.
// Who is drawn: one of Modu's own titles in this build's catalog whose record carries its code (`proof`), drawn from the
// catalog, never from the record; and a self-builder's own `x.*` title, drawn from its `show` (`own: true`: not Modu's).
// Kept and not drawn, `held` saying why: 'id' (no title id), 'card' (card.* is reserved), 'prefix' (outside modu.* and x.*),
// 'unknown' (a modu.* id this build does not know: reserved, or a later build's), 'proof' (one of Modu's own ids with no code that
// matches its grant), 'record' (not a record at all). A colour that fails is '' (the skin's own), an icon that fails null.
function look(rec){
  try {
    rec = obj(rec); if (!rec) return deep(BLANK);
    const id = validId(rec.honor) ? rec.honor : '', who = whose(id);
    const cat = who === 'modu' ? known(id) : null;
    const held = !id ? 'id' : who === 'card' ? 'card' : !who ? 'prefix' : who === 'modu' && !cat ? 'unknown' : cat && !proven(rec, id) ? 'proof' : '';
    const show = (cat && cat.show) || obj(rec.show) || {};
    const night = obj(show.night) || {};
    const day = { fg: colour(show.fg), bg: colour(show.bg), edge: colour(show.edge) };
    return {
      honor: id, known: !!cat, drawn: !held, own: who === 'x', held,
      zh: chars(show.zh, 8), en: chars(show.en, 24), short: chars(show.short, 3),
      shape: SHAPES.includes(show.shape) ? show.shape : 'block',
      day, night: { fg: colour(night.fg) || day.fg, bg: colour(night.bg) || day.bg, edge: colour(night.edge) || day.edge },
      icon: icon(show.icon),
    };
  } catch { return deep(BLANK); }
}
// A badge as a DOM element (never HTML text): <span class="honor" data-shape="block"> with the icon as one <path d> and the
// words as text. The colours go on as CSS custom properties, set one by one through the style object after the #rrggbb
// check (--honor-fg, --honor-bg, --honor-edge and their -night twins); layout.css draws the rest. A self-builder's own
// title carries data-from="x". opts: { doc (default the page's document), size: 'md' | 'sm' | 'xs' (xs: the short words),
// blank (the words when a title has none) }. → the element, or null with no document or for a title that is not drawn.
function draw(rec, opts = {}){
  try {
    const doc = (opts && opts.doc) || globalThis.document, L = look(rec);
    if (!doc || !doc.createElement || !L.drawn) return null;
    const el = doc.createElement('span'), size = ['md', 'sm', 'xs'].includes(opts && opts.size) ? opts.size : 'md';
    el.className = 'honor'; el.dataset.shape = L.shape; el.dataset.size = size; if (L.honor) el.dataset.honor = L.honor;
    if (L.own) el.dataset.from = 'x';
    for (const [k, v] of [['fg', L.day.fg], ['bg', L.day.bg], ['edge', L.day.edge], ['fg-night', L.night.fg], ['bg-night', L.night.bg], ['edge-night', L.night.edge]])
      if (COLOUR.test(v)) el.style.setProperty('--honor-' + k, v);
    if (L.icon){
      const NS = 'http://www.w3.org/2000/svg', svg = doc.createElementNS(NS, 'svg'), p = doc.createElementNS(NS, 'path');
      svg.setAttribute('viewBox', `0 0 ${L.icon.view} ${L.icon.view}`); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'honor-ic');
      p.setAttribute('d', L.icon.d); svg.appendChild(p); el.appendChild(svg);
    }
    const words = (size === 'xs' && L.short) || L.zh || L.short || chars(opts && opts.blank, 8) || '称号';
    const t = doc.createElement('span'); t.className = 'honor-t'; t.textContent = words; el.appendChild(t);
    el.setAttribute('title', L.en ? `${words} · ${L.en}` : words);
    return el;
  } catch { return null; }
}

// --- her records ------------------------------------------------------------------------------------------
const my = () => M.myRecords;
const listeners = new Set();
const say = (ev, d) => { for (const f of listeners) { try { f(ev, d); } catch (e) { console.error(e); } } };
// → her titles, every record of type `honor` that names a title id in its own file (file id = the id with `.` as `_`; a
// record whose file and id disagree is left out, so no title shows twice), ordered: Modu's own series first (by series, then
// n), then by when she got each. Each comes as stored (fields this build does not know are kept); look(r) draws it.
async function list(){
  if (!my()) return [];
  let all = []; try { all = await my().list(TYPE); } catch { return []; }
  const recs = all.filter(r => obj(r) && validId(r.honor) && r.id === fileId(r.honor));
  const key = r => { const s = obj(r.series); return s && typeof s.id === 'string' ? [0, s.id, num(s.n)] : [1, '', 0]; };
  return recs.sort((a, b) => { const x = key(a), y = key(b); return x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0) || x[2] - y[2] || num(a.at) - num(b.at); });
}
async function get(id){ if (!validId(id) || !my()) return null; try { return await my().get(TYPE, fileId(id)); } catch { return null; } }
// Take a title in: a new record when she has none for it; one she already has is never rewritten (unless it was one
// this build does not draw for want of a code: then the code she brings now is written in, as the next revision).
async function take(id, got, proof){
  const have = await get(id);
  if (have && look(have).drawn) return { ok: true, fresh: false, record: have, honor: id };
  const cat = known(id), t = M.now ? M.now() : new Date();
  const rec = { id: fileId(id), at: t.getTime(), format: FORMAT, honor: id };
  if (cat && cat.series) rec.series = deep(cat.series);
  rec.show = deep(cat.show); rec.proof = proof; rec.got = got;
  let out = null;
  try { out = await my().commit(TYPE, rec, { writer: WRITER, app: TYPE }); } catch (e) { return { ok: false, why: 'store', error: e }; }
  if (!out || !out.ok) return { ok: true, fresh: false, record: out && out.record, honor: id };
  say('honor', { honor: id, got, fresh: true });
  return { ok: true, fresh: true, record: out.record, honor: id };
}
// A code she typed or a picture held → { ok: true, fresh, record, honor } or { ok: false, why }: `empty` (nothing typed),
// `unknown` (no title has this code), `store` (her store could not keep it). opts.got: 'typed' (default) or 'picture'.
async function redeem(code, opts = {}){
  if (typeof code !== 'string') return { ok: false, why: 'empty' };
  const c = tidy(code);
  if (!c) return { ok: false, why: 'empty' };
  if (c.length > 64) return { ok: false, why: 'unknown' };
  const fp = await fingerprint(c);
  const g = CATALOG.grants.find(x => x.fp === fp);
  if (!g || !known(g.honor)) return { ok: false, why: 'unknown' };
  if (!my()) return { ok: false, why: 'store' };
  const pretty = code.trim().toUpperCase().replace(/\s+/g, '').slice(0, 64);
  return take(g.honor, opts.got === 'picture' ? 'picture' : 'typed', { kind: 'code', code: pretty });
}

// --- a picture: the QR code read from the saved 称号卡, offline ------------------------------------------------
// The browser's own BarcodeDetector first, where it has one; when what it finds is no title's code (another QR code in the
// picture), the reader the page gives too (useReader: app/honor.js, Modu's own QR reader). Neither sends anything anywhere.
// A picture over MAX_PIXELS (by its own header: PNG, JPEG, GIF, WebP, BMP) is refused before it is decoded; one whose size
// cannot be read from its header is decoded only when it is at most MAX_UNKNOWN_BYTES.
const MAX_PIXELS = 40e6, MAX_UNKNOWN_BYTES = 8e6, MAX_SIDE = 1600;
let reader = null;
function useReader(fn){ reader = typeof fn === 'function' ? fn : null; }
// → { w, h } from a picture's first bytes, or null when the header is not one of the five
async function dims(file){
  let b;
  try { b = new Uint8Array(await file.slice(0, 262144).arrayBuffer()); } catch { return null; }
  const dv = new DataView(b.buffer), be = (o, n) => (n === 2 ? dv.getUint16(o) : dv.getUint32(o)), le = (o, n) => (n === 2 ? dv.getUint16(o, true) : dv.getUint32(o, true));
  const at = (o, s) => s.split('').every((ch, i) => b[o + i] === ch.charCodeAt(0));
  try {
    if (b.length >= 24 && b[0] === 0x89 && at(1, 'PNG')) return { w: be(16, 4), h: be(20, 4) };
    if (b.length >= 10 && (at(0, 'GIF87a') || at(0, 'GIF89a'))) return { w: le(6, 2), h: le(8, 2) };
    if (b.length >= 26 && at(0, 'BM')) return { w: Math.abs(dv.getInt32(18, true)), h: Math.abs(dv.getInt32(22, true)) };
    if (b.length >= 30 && at(0, 'RIFF') && at(8, 'WEBP')){
      if (at(12, 'VP8X')) return { w: 1 + (b[24] | b[25] << 8 | b[26] << 16), h: 1 + (b[27] | b[28] << 8 | b[29] << 16) };
      if (at(12, 'VP8L')){ const x = le(21, 4); return { w: 1 + (x & 0x3fff), h: 1 + ((x >> 14) & 0x3fff) }; }
      if (at(12, 'VP8 ')) return { w: le(26, 2) & 0x3fff, h: le(28, 2) & 0x3fff };
    }
    if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8){
      for (let o = 2; o + 9 < b.length;){
        if (b[o] !== 0xff){ o++; continue; }
        const m = b[o + 1];
        if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7) || m === 0xff){ o += m === 0xff ? 1 : 2; continue; }
        const len = be(o + 2, 2);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: be(o + 7, 2), h: be(o + 5, 2) };
        o += 2 + len;
      }
    }
  } catch {}
  return null;
}
// → why a picture is refused before it is decoded ('too-big'), or ''
async function tooBig(file){
  const d = await dims(file);
  if (d) return !(d.w > 0 && d.h > 0) || d.w * d.h > MAX_PIXELS ? 'too-big' : '';
  return file.size > MAX_UNKNOWN_BYTES ? 'too-big' : '';
}
async function pixels(file, max){
  if (typeof createImageBitmap !== 'function') return null;
  const d = await dims(file);
  let bmp = null;
  if (d && Math.max(d.w, d.h) > max){   // decoded straight to the smaller size where the browser can
    const k = max / Math.max(d.w, d.h);
    try { bmp = await createImageBitmap(file, { resizeWidth: Math.max(1, Math.round(d.w * k)), resizeHeight: Math.max(1, Math.round(d.h * k)), resizeQuality: 'medium' }); } catch { bmp = null; }
  }
  if (!bmp) bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(globalThis.document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0, w, h); if (bmp.close) bmp.close();
  return g.getImageData(0, 0, w, h);
}
async function detected(file){
  const out = [];
  if (typeof globalThis.BarcodeDetector !== 'function') return out;
  try {
    const fm = await globalThis.BarcodeDetector.getSupportedFormats();
    if (fm.includes('qr_code')) for (const b of await new globalThis.BarcodeDetector({ formats: ['qr_code'] }).detect(file)) if (b && typeof b.rawValue === 'string' && b.rawValue) out.push(b.rawValue);
  } catch {}
  return out;
}
async function ownRead(file){
  const out = [];
  if (!reader) return out;
  const img = await pixels(file, MAX_SIDE);   // a file the browser cannot open as a picture throws here: fromPicture says `picture`
  if (!img) return out;
  let t = null; try { t = await reader(img); } catch { t = null; }
  for (const x of Array.isArray(t) ? t : [t]) if (typeof x === 'string' && x && !out.includes(x)) out.push(x);
  return out;
}
// → the texts the picture's QR codes hold ([] when none was found): the browser's detector's and Modu's reader's.
// opts.own: Modu's reader only. Throws { why: 'too-big' } for a picture over the limit.
async function readPicture(file, opts = {}){
  const big = await tooBig(file);
  if (big) throw Object.assign(new Error(big), { why: big });
  const found = opts.own ? [] : await detected(file);
  for (const t of await ownRead(file)) if (!found.includes(t)) found.push(t);
  return found;
}
// A picture she picked → as redeem, plus why `picture` (not a picture this browser can open), `too-big` (over the limit),
// `no-code` (no QR code in it), `no-reader` (this build has no way to read one: she can type the code).
async function fromPicture(file, opts = {}){
  if (!file || typeof file !== 'object' || typeof file.slice !== 'function') return { ok: false, why: 'picture' };
  if (!reader && typeof globalThis.BarcodeDetector !== 'function') return { ok: false, why: 'no-reader' };
  let big = ''; try { big = await tooBig(file); } catch { return { ok: false, why: 'picture' }; }
  if (big) return { ok: false, why: big };
  let last = null;
  const tryAll = async texts => { for (const t of texts.slice(0, 6)){ const r = await redeem(t, { got: 'picture' }); if (r.ok) return r; last = r; } return null; };
  if (!opts.own){ const r = await tryAll(await detected(file)); if (r) return r; }
  let mine = [];
  try { mine = await ownRead(file); } catch { return last || { ok: false, why: 'picture' }; }
  const r = await tryAll(mine); if (r) return r;
  return last || { ok: false, why: 'no-code' };
}

// --- the one beside her name ------------------------------------------------------------------------------
// Which of her titles sits beside her name: one record in her store, honor-shown/me { honor }, which she picks in 我的称号
// . With none picked, or the one picked gone, it is the first she has in list() order. '' hides it.
const SHOWN = ['honor-shown', 'me'];
async function shown(){
  let all = []; try { all = (await list()).filter(r => look(r).drawn); } catch { all = []; }
  let pick = null; try { pick = my() ? await my().get(...SHOWN) : null; } catch {}
  const want = pick && typeof pick.honor === 'string' ? pick.honor : null;
  if (want === '') return null;
  return (want && all.find(r => r.honor === want)) || all[0] || null;
}
async function show(id){
  const v = id === '' || id == null ? '' : validId(id) ? id : null;
  if (v === null || !my()) return false;
  try { await my().put(SHOWN[0], { id: SHOWN[1], honor: v }, { app: TYPE }); } catch { return false; }
  say('honor', { shown: v }); return true;
}

M.honors = Object.freeze({
  version: '0.2', FORMAT, CATALOG_FORMAT, TYPE, MAX_PIXELS, MAX_SIDE,
  catalog: () => deep(CATALOG),
  validId, whose, fileId, tidy, fingerprint, sha256,
  look, draw,
  list, get, redeem, fromPicture, readPicture, useReader, get canRead(){ return !!reader || typeof globalThis.BarcodeDetector === 'function'; },
  shown, show,
  // her titles changed: f('honor', { honor, got, fresh }) after a title is taken in, f('honor', { shown }) after a pick
  on(f){ listeners.add(f); return () => listeners.delete(f); },
});
})(globalThis.ModuCore);
