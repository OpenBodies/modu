// app/core/look-pack.js: window.ModuPlaza, the 广场's item file (modu-item/0.1), for now the 美化包 only.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). It comes after api.js and is built on ModuCore's public face only (myRecords); it adds
// the one member ModuCore.plaza (the core puts nothing but ModuCore on the global; the page names it window.ModuPlaza).
//
// An item is one JSON file: a label (who made it, what it is, what it asks to touch) and its contents under
// `package`. This file holds the label checks, the package's canonical text and its fingerprint, a saved look
// (美化 › 我的外观) as an item, and the install of a look: 安装前 is saved first, then the pack goes on through
// the same calls 美化 uses (ModuLook), and a record of type `plaza` goes in her store. Nothing here fetches
// anything, and nothing here runs or trusts the pack's CSS: ModuLook.cleanCSS cleans it every time it is applied.
// Lists, sources, the tile and the closed box
// are later runs: not built here.
(function(M){
'use strict';

const VERSION = '0.1', FORMAT = 'modu-item/0.1', TYPE = 'plaza';
// the kinds with contents, and each one's cap on the package's canonical text
const CAP = { look: 3 * 1048576, play: 512 * 1024, app: 2 * 1048576, game: 2 * 1048576 };
const KINDS_NOW = ['look'];                                    // what this Modu installs
// known, not usable yet (这个版本还用不了): the other kinds above, and the two reserved ones
const KINDS_LATER = Object.keys(CAP).filter(k => !KINDS_NOW.includes(k)).concat(['stickers', 'honor']);
const LABEL_CAP = 200 * 1024, MAX_CAP = Math.max(...Object.values(CAP));
// the contracts this reader speaks: name → [major, minor]. A `requires` name not here is refused.
// look 0.6: a look package may carry one font and tile icons as files
const SPEAKS = { look: [0, 6] };
// the need names of the item format. A look never has one; an unknown name in `needs` is refused.
const NEEDS = ['store', 'words', 'say-as-him', 'ask-him', 'tell-him', 'chat-line', 'notify', 'net'];
// our list, built in: every modu.* id@version we released → [the package's fingerprint, the label's print]. Made by
// the release tooling from the released list; it only grows.
const OURS = Object.freeze({
  "modu.look.blossom@1.0.0": Object.freeze(["sha256:1f65c06397f4e02bfeb23265cbabb2571a234f4775f55496985eca00504a3a47", "sha256:8737842c98f125d05f990cab2de01e4a8f34445b649af9e73adfac3ca8cfae81"]),
  "modu.look.blossom@1.0.1": Object.freeze(["sha256:1f65c06397f4e02bfeb23265cbabb2571a234f4775f55496985eca00504a3a47", "sha256:c50e1a1970920a572305f0a3e256872ffcca1374c8f25aab2087e8448b8ea14e"]),
  "modu.look.denim@1.0.0": Object.freeze(["sha256:a93c54bfebb6567c591fbe81a87578a2037a0d60e3c5aa0929a3a3c0f13a2353", "sha256:c1aee7cdb60a8bd40ba257003c97f5567a372b01150e05ac03a17a90831e5072"]),
  "modu.look.denim@1.0.1": Object.freeze(["sha256:a93c54bfebb6567c591fbe81a87578a2037a0d60e3c5aa0929a3a3c0f13a2353", "sha256:7f42bbc1aa3b79189ffbc86d7769696a4410a293434f24abe6ffb0fb1685c8bc"]),
  "modu.look.galaxy@1.0.0": Object.freeze(["sha256:66c75876bb66ffa25bee7ff17f9845df5a2e868aa771db158820ce9300aca9b0", "sha256:df0decfa2f3daf47ad51766ec583f288c33e9ef702c8fa023e6494bcd524f988"]),
  "modu.look.galaxy@1.0.1": Object.freeze(["sha256:66c75876bb66ffa25bee7ff17f9845df5a2e868aa771db158820ce9300aca9b0", "sha256:e01acbb6afad5f1403ce85efc06785267922bf5d6293a9f74d438e8c5ce25bd2"]),
  "modu.look.glass@1.0.0": Object.freeze(["sha256:11f1c7ede00690b028621b8fe9492e8982f8d0c88cbf7855dddb321e17061019", "sha256:348bdef7e0b9ede1fea6ea21b2009d9e52978fd3dae51791a312ec54306134c0"]),
  "modu.look.glass@1.0.1": Object.freeze(["sha256:11f1c7ede00690b028621b8fe9492e8982f8d0c88cbf7855dddb321e17061019", "sha256:642a117b8af67386b3a4549baf4fe0a2ff38b43fd0140bed327477e0c5ecabfa"]),
  "modu.look.lake-mist@1.0.0": Object.freeze(["sha256:3bde243a04e0a020a17a6308be209ced21a90354b6c01dfc4fa526cefefed058", "sha256:6f499e5f363b70f3918bfd6eacb50f6e9037f24f3932971160742fbe90a2213c"]),
  "modu.look.lake-mist@1.1.0": Object.freeze(["sha256:2f19acfb89fe3e180e1ac1a681f6d7e25a08fcb14bf9329fb48f193f158e00ca", "sha256:7efd668558942cfaa3c79463f99d6222307590280e2ef58a290306ddb13ae8d4"]),
  "modu.look.lake-mist@1.2.0": Object.freeze(["sha256:9ab6ce038bb3d9c87f45f1820e9cd55ab2f655c87cf1ba1d744850bbbe8bfbfb", "sha256:25474569f5e82ccd2719d5efaa6cfc7478798edf1e132733def6c2b582dfc484"]),
  "modu.look.lake-mist@1.2.1": Object.freeze(["sha256:9ab6ce038bb3d9c87f45f1820e9cd55ab2f655c87cf1ba1d744850bbbe8bfbfb", "sha256:2fb862bb8ecb48753a0160a363cfcd3d59c2a2093c15598bf7063283f59d3e6a"]),
  "modu.look.neon@1.0.0": Object.freeze(["sha256:875ab64e6358ed97bd1c37a9c051c9cb0b39678052d4c567def6a0bb98b108d8", "sha256:38e745871e9736c299a31f000a386e3dae282ca2a7844f01d12d216201ca7444"]),
  "modu.look.neon@1.0.1": Object.freeze(["sha256:875ab64e6358ed97bd1c37a9c051c9cb0b39678052d4c567def6a0bb98b108d8", "sha256:bbe028014a2d84cb49fa8d8bd6d71033dd1d0295fd5ed217323eaf5cdda08ad0"]),
  "modu.look.night-ink@1.0.0": Object.freeze(["sha256:8b6785f84ca09d2159f385b8df0744259b90879f618ed4e7e54d239cf00b1027", "sha256:fa5299bf88f642fc57169c5e04f08ab2111ee53ed34f4f395310a7ce4efffce3"]),
  "modu.look.night-ink@1.0.1": Object.freeze(["sha256:8b6785f84ca09d2159f385b8df0744259b90879f618ed4e7e54d239cf00b1027", "sha256:2d161efd6cdbfbc2334de4395a9a53df44e45ccb8ef5137c13e2e88ece6e9935"]),
  "modu.look.night-ink@1.0.2": Object.freeze(["sha256:8b6785f84ca09d2159f385b8df0744259b90879f618ed4e7e54d239cf00b1027", "sha256:b222ccbbe4b09235d9f457e3546bdd00feaba36ff80cd1d508f555fa804d7ac1"]),
  "modu.look.notes@1.0.0": Object.freeze(["sha256:0e9c25e657960764b8d17e55b088cfd7c3640a8d982f7d53e1f18bfaffea3275", "sha256:3cc61773f18e435a59070c265cbeafa4aee6aa4978cb0da73639404fb7891079"]),
  "modu.look.notes@1.0.1": Object.freeze(["sha256:0e9c25e657960764b8d17e55b088cfd7c3640a8d982f7d53e1f18bfaffea3275", "sha256:403b7deb8c57a9c25767003fbfee1a4515277fd046702179f3b8dcd847b79a3a"]),
  "modu.look.notes@1.0.2": Object.freeze(["sha256:961bbb817bfb5a6d875ac6b6592bb094689d179e40b145420fd8b6fbee186d24", "sha256:f9b01763b83be879f8ed5aa91240f99f9159461d8d860ed6394c2826109ed02a"]),
  "modu.look.tea-house@1.0.0": Object.freeze(["sha256:648280b185fc5d18f6e69b54d1bb0f02f84f5f4b0a274df8d2d7bce52092c676", "sha256:d7524ad6e927f1b7e977ae8d4ec6f872f48a6cde6b8a77999d4c06320de210d3"]),
  "modu.look.tea-house@1.1.0": Object.freeze(["sha256:a1708e479a8558f8dc66c464fbf08741f38724c59dba9e9775b0a48e991bc021", "sha256:7efecffcc8abddddb569617042cc41cfe77add944f9b01c6fe3cf50c05664bfb"]),
  "modu.look.tea-house@1.1.1": Object.freeze(["sha256:a1708e479a8558f8dc66c464fbf08741f38724c59dba9e9775b0a48e991bc021", "sha256:c4b7296d3263239c4651666a054b7cb53fb288c493bfe73c08e07aa17d87775c"]),
  "modu.look.type@1.0.0": Object.freeze(["sha256:6b2455a417bdb0d08693f3ea6059cb5d70e41ff64f1660ecd6b006bb73aa57fe", "sha256:2afd9f55cc6fd45a0b3438224640c8ca4ffb7a21fd63c70a43c36f99a08f84a3"]),
  "modu.look.type@1.0.1": Object.freeze(["sha256:6b2455a417bdb0d08693f3ea6059cb5d70e41ff64f1660ecd6b006bb73aa57fe", "sha256:260a34a3d3991ae71205afe208e44e468bc7e1503a7b7dd8a790e31c83ccb89c"])
});
// the label's own print: SHA-256 of the canonical text of the item without its package (title, author, terms and the
// rest), so a released package cannot be worn under another name, title or words
function labelPrint(item){ try { return 'sha256:' + sha256(utf8(canonical(Object.fromEntries(Object.entries(item).filter(([k]) => k !== 'package'))))); } catch { return ''; } }
const ID = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*){2,5}$/;
const SEMVER = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/;
// a look's choices and their defaults: a value this Modu does not know draws as the default (the record keeps it)
const LOOK_CHOICES = { skin: ['rouguang', 'modu'], night: ['auto', 'on', 'off'], bubble: ['round', 'square'], font: ['system', 'serif'], sticker: ['line', 'kaomoji', 'both'] };
// look.wall is '' (the skin's own), 'room' (the built-in room picture); a picture of hers rides in package.wall
const WALL_CHOICES = ['', 'room'];
const MAX_CSS = 100000;
const PICTURE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

// ---------- look 0.6: the files a look package may carry (a font, tile icons, the font's licence) ----------
// `files` is the declared list, name → data: text. A name is one plain file name (no path), and its ending says what it
// is: .woff2 the font, .png an icon, .txt a licence. Every cap counts the file's own bytes (decoded), worked out from the
// length of its base64 before anything is decoded. The look cap (CAP.look) is unchanged: the package's canonical text.
const FILE_NAME = /^[a-z0-9][a-z0-9-]{0,40}\.(woff2|png|txt)$/;
const FILE_HEAD = { woff2: 'data:font/woff2;base64,', png: 'data:image/png;base64,', txt: 'data:text/plain;base64,' };
const B64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const FILE_CAPS = Object.freeze({ font: 1.5 * 1048576, icon: 12 * 1024, icons: 384 * 1024, iconPx: 128, text: 16 * 1024, fontTables: 64 });
// the tiles whose icon a pack may replace: the dock, page 1, page 2's built-ins (INTERFACES §39, the icon rule). A
// control (back, plus, lock, the status bar) and a boxed item's own icon are never replaced.
// (named here by their sprite symbols, i-<id>: icons of the page, never app ids)
const ICON_IDS = Object.freeze(['i-chat', 'i-video', 'i-book', 'i-gear', 'i-body', 'i-palette', 'i-sound', 'i-box',
  'i-moments', 'i-diary', 'i-mail', 'i-album', 'i-music', 'i-bag', 'i-food', 'i-wallet', 'i-cal', 'i-check', 'i-peek', 'i-archive', 'i-game', 'i-gomoku', 'i-plaza', 'i-house', 'i-smile', 'i-weather'].map(s => s.slice(2)));
const ICON_RENDER = ['smooth', 'pixel'];
const NEW_FIELDS = ['files', 'font', 'icons', 'icon_render'];
const b64Bytes = b => b.length / 4 * 3 - (b.endsWith('==') ? 2 : b.endsWith('=') ? 1 : 0);
// the longest base64 text a file of `cap` bytes can have: a longer one is over the cap, said before the alphabet is read (a
// regular expression over tens of megabytes runs out of stack: a restored record has no size cap of its own)
const b64Max = cap => Math.ceil(cap / 3) * 4;
// the first n bytes (or, with `last`, the last n) of base64 text, without decoding the rest
function b64Part(b, n, last){
  const chars = Math.ceil(n / 3) * 4 + (last ? 4 : 0);
  let s = '';
  try { s = atob(last ? b.slice(Math.max(0, b.length - chars)) : b.slice(0, chars)); } catch { return null; }
  const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return last ? out.subarray(Math.max(0, out.length - n)) : out.subarray(0, n);
}
const u32 = (x, i) => ((x[i] << 24) >>> 0) + (x[i + 1] << 16) + (x[i + 2] << 8) + x[i + 3];
const u16 = (x, i) => (x[i] << 8) + x[i + 1];
// a WOFF2 font, read from its 48-byte header only: the signature, the flavour, the length it gives against the bytes
// there are, a table count that fits, the reserved field. Anything else (TTF, WOFF1, a picture renamed) is `font`; over
// the cap is `font-too-big`, from the base64 length, before anything is decoded. The browser's own sanitiser (OTS in
// Chromium and Firefox) is the second reader: ModuLook.tryFont loads it before anything is saved.
function fontWhy(v){
  if (typeof v !== 'string' || !v.startsWith(FILE_HEAD.woff2)) return 'font';
  const b = v.slice(FILE_HEAD.woff2.length);
  if (b.length > b64Max(FILE_CAPS.font)) return 'font-too-big';
  if (!B64.test(b)) return 'font';
  const n = b64Bytes(b);
  if (n > FILE_CAPS.font) return 'font-too-big';
  if (n < 48) return 'font';
  const h = b64Part(b, 48); if (!h) return 'font';
  const sig = String.fromCharCode(h[0], h[1], h[2], h[3]), flavor = u32(h, 4), tables = u16(h, 12);
  if (sig !== 'wOF2') return 'font';
  if (![0x00010000, 0x4f54544f, 0x74727565].includes(flavor)) return 'font';   // TrueType, 'OTTO', 'true'
  if (u32(h, 8) !== n) return 'font';                                          // truncated, or bytes added after it
  if (tables < 1 || tables > FILE_CAPS.fontTables || u16(h, 14) !== 0) return 'font';
  const packed = u32(h, 20);
  if (!packed || 48 + tables * 2 + packed > n) return 'font';
  return svgTable(b, n, tables);
}
// the font's table directory (right after the header, read without decompressing anything): a font that carries an `SVG `
// table (glyphs drawn as SVG documents) is refused, as an SVG icon is; a directory that runs past the file or holds a
// number that does not fit is `font`. Each entry: a flags byte (its low 6 bits the index of a known tag, 63: a 4-byte tag
// follows), the table's length, and for a transformed table its transformed length (UIntBase128 each, WOFF2 §5).
// (`COLR` colour glyphs are drawn as the font's own vector layers, no document: not refused.) A font with bitmap glyph
// tables is refused alike: `sbix` (which may hold JPEG or TIFF glyphs), `CBDT`/`CBLC`, `EBDT`/`EBLC` (their known indices
// 37, 32, 33, 15, 16, or their own tags), since they bring picture decoding in through a font, which PNG-only keeps out.
const BITMAP_TABLES = [15, 16, 32, 33, 37], BITMAP_TAGS = ['EBDT', 'EBLC', 'CBDT', 'CBLC', 'sbix'];
function svgTable(b, n, tables){
  const d = b64Part(b, Math.min(n, 48 + tables * 15)); if (!d) return 'font';
  let i = 48;
  const b128 = () => { let v = 0; for (let k = 0; k < 5; k++){ if (i >= d.length) return -1; const x = d[i++]; if (k === 0 && x === 0x80) return -1; if (v & 0xfe000000) return -1; v = ((v << 7) | (x & 0x7f)) >>> 0; if (!(x & 0x80)) return v; } return -1; };
  for (let t = 0; t < tables; t++){
    if (i >= d.length) return 'font';
    const flags = d[i++], known = flags & 0x3f, ver = flags >> 6;
    let tag = '';
    if (known === 63){ if (i + 4 > d.length) return 'font'; tag = String.fromCharCode(d[i], d[i + 1], d[i + 2], d[i + 3]); i += 4; }
    if (known === 36 || tag === 'SVG ') return 'font';
    if (BITMAP_TABLES.includes(known) || BITMAP_TAGS.includes(tag)) return 'font';
    const gl = known === 10 || known === 11 || tag === 'glyf' || tag === 'loca';   // glyf, loca: version 0 is the transform
    if (b128() < 0) return 'font';
    if ((gl ? ver === 0 : ver !== 0) && b128() < 0) return 'font';
  }
  return '';
}
// a PNG icon: its 8-byte signature, IHDR first with a size of 1 to 128 pixels each way and not interlaced (a 128 px tile
// gains nothing from Adam7, and its rows are where an engine's filter-byte check is skipped: WebKit drew one whose rows say
// filter 9), IEND last, at most 12 KB
const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], PNG_END = [0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82];
function iconBytes(v){
  if (typeof v !== 'string' || !v.startsWith(FILE_HEAD.png)) return -1;
  const b = v.slice(FILE_HEAD.png.length);
  if (b.length > b64Max(FILE_CAPS.icon) || !B64.test(b)) return -1;
  const n = b64Bytes(b);
  if (n > FILE_CAPS.icon || n < 57) return -1;
  const h = b64Part(b, 29), t = b64Part(b, 12, true); if (!h || !t) return -1;
  if (PNG_SIG.some((x, i) => h[i] !== x) || PNG_END.some((x, i) => t[i] !== x)) return -1;
  if (u32(h, 8) !== 13 || String.fromCharCode(h[12], h[13], h[14], h[15]) !== 'IHDR') return -1;
  if (h[28] !== 0) return -1;   // interlaced (IHDR's last byte)
  const w = u32(h, 16), ht = u32(h, 20);
  if (w < 1 || ht < 1 || w > FILE_CAPS.iconPx || ht > FILE_CAPS.iconPx) return -1;
  if (badChunks(b64Part(b, n))) return -1;
  return n;
}
// the chunks, walked by their lengths over the whole file (at most 12 KB): refused when one runs past the end, when one's
// CRC is not the CRC-32 of its type and data (WebKit draws such a PNG), or for an animated PNG (APNG: an acTL, fcTL or fdAT
// chunk), since a tile on her home screen does not move
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++){ let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(x, from, to){ let c = 0xffffffff; for (let i = from; i < to; i++) c = CRC_T[(c ^ x[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function badChunks(x){
  if (!x) return true;
  for (let i = 8; i + 8 <= x.length;){
    const len = u32(x, i), type = String.fromCharCode(x[i + 4], x[i + 5], x[i + 6], x[i + 7]);
    if (type === 'acTL' || type === 'fcTL' || type === 'fdAT' || i + 12 + len > x.length) return true;
    if (crc32(x, i + 4, i + 8 + len) !== u32(x, i + 8 + len)) return true;
    if (type === 'IEND') return false;
    i += 12 + len;
  }
  return true;
}
function textOk(v){
  if (typeof v !== 'string' || !v.startsWith(FILE_HEAD.txt)) return false;
  const b = v.slice(FILE_HEAD.txt.length);
  return b.length <= b64Max(FILE_CAPS.text) && B64.test(b) && b64Bytes(b) <= FILE_CAPS.text;
}
// the new fields of look 0.6 (`files`, `font`, `icons`, `icon_render`) → the reasons they fail: `file` (a name with a path
// or an ending not on the list, a reference to a file not in `files`, a file nothing references), `font`, `font-too-big`,
// `icon`. Pure; the same reader for check() and for assets().
function filesWhy(p){
  const why = [];
  if (p.files != null && !plain(p.files)) return ['file'];
  const files = plain(p.files) ? p.files : {}, names = Object.keys(files), used = new Set();
  for (const n of names) if (!FILE_NAME.test(n) || typeof files[n] !== 'string') why.push('file');
  const ref = (n, end, code) => { if (typeof n !== 'string' || !n.endsWith(end)) why.push(code); else if (!Object.prototype.hasOwnProperty.call(files, n)) why.push('file'); else used.add(n); };
  if (p.font != null){
    const f = p.font;
    if (!plain(f)) why.push('font');
    else {
      if (!line(f.name, 40) || !line(f.version, 40) || !line(f.licence, 80)) why.push('font');
      for (const k of ['source', 'subset']) if (f[k] != null && !line(f[k], 200)) why.push('font');
      if (f.origin_sha256 != null && !/^[0-9a-f]{64}$/.test(String(f.origin_sha256))) why.push('font');
      ref(f.file, '.woff2', 'font'); ref(f.licence_file, '.txt', 'font');
    }
  }
  if (names.filter(n => n.endsWith('.woff2')).length > 1) why.push('font');   // one font per pack
  if (p.icons != null){
    if (!plain(p.icons)) why.push('icon');
    else for (const [id, n] of Object.entries(p.icons)){ if (!ICON_IDS.includes(id)) why.push('icon'); ref(n, '.png', 'icon'); }
  }
  if (p.icon_render != null && !ICON_RENDER.includes(p.icon_render)) why.push('icon');
  let icons = 0;
  for (const n of names){
    const v = files[n];
    if (!used.has(n)) why.push('file');
    if (typeof v !== 'string') continue;
    if (n.endsWith('.woff2')){ const w = fontWhy(v); if (w) why.push(w); }
    else if (n.endsWith('.png')){ const k = iconBytes(v); if (k < 0) why.push('icon'); else icons += k; }
    else if (n.endsWith('.txt') && !textOk(v)) why.push('file');
  }
  if (icons > FILE_CAPS.icons) why.push('icon');
  return why;
}
// a look 0.6 package's files as ModuLook wears them → { font: { data, name } | null, icons: { id: data }, render }, or null
// (nothing to wear, or files that fail filesWhy). Pure. ModuLook asks for it again whenever it reads a record from her
// store (a restored backup is never trusted as it came).
function assets(p){
  if (!plain(p) || !NEW_FIELDS.some(k => p[k] != null) || filesWhy(p).length) return null;
  const files = plain(p.files) ? p.files : {}, icons = {};
  if (plain(p.icons)) for (const [id, n] of Object.entries(p.icons)) icons[id] = files[n];
  const font = plain(p.font) ? { data: files[p.font.file], name: String(p.font.name) } : null;
  if (!font && !Object.keys(icons).length) return null;
  return { font, icons, render: p.icon_render === 'pixel' ? 'pixel' : 'smooth' };
}
// itemAssets(item, { modu? }) → what ModuLook may wear from an item: assets(item.package) for a look 0.6 package (is06) that
// the whole check() accepts, null for any other, whatever its package holds (a pack that dodges the 0.6 test gains nothing
// from its files: never worn, never tried, never shown; and a record the install door would refuse, for its files or for any
// other reason (requires, its fingerprint, its label, its state, its size), wears no font and no icon whichever door brings
// it: a restored backup, a second tab's write). Pure. (is06 and check are defined below.)
function itemAssets(item, opts){ return is06(item) && plain(item.package) && check(item, opts || {}).ok ? assets(item.package) : null; }

const failure = (code, why, msg) => Object.assign(new Error(msg || code), { code, why: why || [code] });
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
const chars = s => [...String(s)].length;
const clone = v => JSON.parse(JSON.stringify(v));

// ---------- the canonical text and the fingerprint ----------
// JSON, object keys sorted, no spaces, non-ASCII left as it is; values are strings, whole numbers, booleans, lists
// and objects. Python: json.dumps(p, sort_keys=True, separators=(',', ':'), ensure_ascii=False). Throws on a value
// the two would not write alike (null, a fraction, a number past 2^53, a key that is not ASCII, a broken surrogate).
const LONE = /[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/;
function canonical(v){
  if (typeof v === 'string'){ if (LONE.test(v)) throw failure('package', ['package'], 'broken text'); return JSON.stringify(v); }
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number'){ if (!Number.isSafeInteger(v)) throw failure('package', ['package'], 'not a whole number'); return String(v === 0 ? 0 : v); }
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (plain(v)){
    return '{' + Object.keys(v).sort().map(k => { if (!/^[\x20-\x7e]*$/.test(k)) throw failure('package', ['package'], 'key not ASCII'); return JSON.stringify(k) + ':' + canonical(v[k]); }).join(',') + '}';
  }
  throw failure('package', ['package'], 'a value the canonical text cannot hold');
}
const utf8 = s => new TextEncoder().encode(s);

// SHA-256 of our own, for a page on plain http (no crypto.subtle there) and for check(), which is pure
const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
function sha256(bytes){
  const n = bytes.length, total = ((n + 9 + 63) >> 6) << 6, m = new Uint8Array(total);
  m.set(bytes); m[n] = 0x80;
  const bits = n * 8, dv = new DataView(m.buffer);
  dv.setUint32(total - 8, Math.floor(bits / 0x100000000)); dv.setUint32(total - 4, bits >>> 0);
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]), W = new Uint32Array(64);
  const r = (x, k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < total; o += 64){
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++){
      const s0 = r(W[i-15], 7) ^ r(W[i-15], 18) ^ (W[i-15] >>> 3), s1 = r(W[i-2], 17) ^ r(W[i-2], 19) ^ (W[i-2] >>> 10);
      W[i] = (W[i-16] + s0 + W[i-7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++){
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return [...H].map(x => x.toString(16).padStart(8, '0')).join('');
}
const hex = buf => [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
// fingerprint(pkg) → Promise<'sha256:…'>: crypto.subtle where the page has it, our own SHA-256 where it has not
async function fingerprint(pkg, opts = {}){
  const bytes = utf8(canonical(pkg));
  const subtle = !opts.own && globalThis.crypto && globalThis.crypto.subtle;
  if (subtle){ try { return 'sha256:' + hex(await subtle.digest('SHA-256', bytes)); } catch {} }
  return 'sha256:' + sha256(bytes);
}

// ---------- pictures: a data: picture is a picture only if its first bytes say so ----------
function pictureOk(s){
  const m = PICTURE.exec(String(s || '')); if (!m) return false;
  let head = '';
  try { head = atob(m[2].slice(0, 24)); } catch { return false; }
  const b = i => head.charCodeAt(i);
  if (m[1] === 'png') return head.slice(1, 4) === 'PNG' && b(0) === 0x89;
  if (m[1] === 'jpeg') return b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff;
  return head.slice(0, 4) === 'RIFF' && head.slice(8, 12) === 'WEBP';
}

// ---------- the one url() a pack's css may carry ----------
// A pack is worn with its css held to one rule of this file's own (before ModuLook's cleaner, which is not the only
// guard): the only url() is a PNG picture written inside the pack, quoted, in lower case, nothing else in the brackets,
// whose first bytes are a PNG. Every other url() (an address, //, another data: type, svg, unquoted, upper case, a quote
// closed early), an escape (\), image-set(), src(), @import and @font-face cuts the declaration or statement that holds
// it; the rest of the css is worn as it is.
const PNG_URL = /url\((["'])(data:image\/png;base64,[A-Za-z0-9+/]+={0,2})\1\)/g;
const LOUD = /\\|@import|@font-face|image-set\(|(^|[^\w-])src\(/i;
function loudPart(s){
  if (LOUD.test(s)) return true;
  const all = (s.match(/url\(/gi) || []).length;
  let good = 0;
  for (const m of s.matchAll(PNG_URL)) if (pictureOk(m[2])) good++;
  return all !== good;
}
// packCSS(css) → the css a pack is worn with: unchanged when nothing in it is loud, else without each loud part (a part
// runs to the next ; { or } outside quotes, brackets and comments; each comment becomes one space then, which keeps the
// words on its two sides apart as the browser keeps them)
function packCSS(css){ return wornCSS(css).css; }
// wornCSS(css) → { css, cut }: the same, and how many parts were cut (the trial bar counts them, with what the cleaner drops)
function wornCSS(css){
  css = typeof css === 'string' ? css : '';
  if (!loudPart(css)) return { css, cut: 0 };
  const parts = []; let cur = '', q = '', depth = 0;
  for (let i = 0; i < css.length; i++){
    const c = css[i];
    if (q){ cur += c; if (c === q) q = ''; continue; }
    if (c === '/' && css[i + 1] === '*'){ const e = css.indexOf('*/', i + 2); i = e < 0 ? css.length : e + 1; cur += ' '; continue; }
    if (c === '"' || c === "'"){ q = c; cur += c; continue; }
    if (c === '(') depth++;
    else if (c === ')' && depth > 0) depth--;
    if (depth === 0 && (c === ';' || c === '{' || c === '}')){ parts.push([cur, c]); cur = ''; continue; }
    cur += c;
  }
  parts.push([cur, '']);
  let cut = 0;
  const out = parts.map(([s, sep]) => { if (!loudPart(s)) return s + sep; cut++; return sep === '{' ? '@cut' + sep : sep; }).join('');
  return { css: out, cut };
}

// ---------- the Modu running here ----------
// the page says which Modu it is (opts.modu, its <meta name="modu-version">); the core reads no page. Without it,
// min_modu is not compared.
function moduVersion(opts){ return opts && opts.modu ? String(opts.modu) : ''; }
// keys that would reach an object's prototype when copied (Object.assign, a spread): never in an item, at any depth
const PROTO_KEYS = ['__proto__', 'constructor', 'prototype'];
function protoKey(v){
  if (Array.isArray(v)) return v.some(protoKey);
  if (plain(v)) return Object.keys(v).some(k => PROTO_KEYS.includes(k) || protoKey(v[k]));
  return false;
}
const nums = v => String(v || '').replace(/^v/i, '').split('.').map(x => parseInt(x, 10) || 0);
function older(a, b){   // is version a before b, number by number
  const x = nums(a), y = nums(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++){ const p = x[i] || 0, q = y[i] || 0; if (p !== q) return p < q; }
  return false;
}

// ---------- the label checks ----------
const langMap = (m, max, need) => plain(m) && Object.keys(m).every(k => /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(k) && typeof m[k] === 'string' && chars(m[k]) <= max) && (!need || (typeof m.zh === 'string' && m.zh.trim()));
const line = (s, max) => typeof s === 'string' && !!s.trim() && chars(s) <= max;
// every text in a look package but `css` and a picture: no code, no address
const CODE = /<|javascript:|https?:|\/\/[a-z0-9]/i;
function texts(v, out = []){
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach(x => texts(x, out));
  else if (plain(v)) Object.values(v).forEach(x => texts(x, out));
  return out;
}
function lookPackage(p, why, v06){
  if (p.look != null && !plain(p.look)) why.push('package');
  const look = plain(p.look) ? p.look : {};
  for (const k of Object.keys(LOOK_CHOICES)) if (k in look && typeof look[k] !== 'string') why.push('package');
  if ('wall' in look && typeof look.wall !== 'string') why.push('package');
  if (p.wall != null && !pictureOk(p.wall)) why.push('picture');
  if (p.css != null && typeof p.css !== 'string') why.push('package');
  if (typeof p.css === 'string' && p.css.length > MAX_CSS) why.push('css-too-long');
  // a picture field (the wall, a later wall_night) is checked as a picture; every other text holds no code and no address
  // (look 0.6, v06: the item is a look 0.6 package, is06 below. Then `files` has its own reader, filesWhy, and a data: text
  // that is not a picture anywhere else is `file`. Any other package takes exactly the base's path, whatever its `files`,
  // `font`, `icons` or `icon_render` hold: to this reader they are unknown fields, kept and never worn)
  for (const [k, v] of Object.entries(p)){
    if (k === 'css' || (v06 && k === 'files')) continue;
    if (typeof v === 'string' && /^data:image\//.test(v)){ if (!pictureOk(v)) why.push('picture'); continue; }
    if (v06 && texts(v).some(s => /^\s*data:(?!image\/)/i.test(s))) why.push('file');
    if (texts(v).some(s => CODE.test(s))) why.push('address');
  }
  if (v06) why.push(...filesWhy(p));
}
// IS IT A LOOK 0.6 PACKAGE: decided once, by one positive test. A look item whose `requires` names look/0.6 or later is one
// (so an older Modu refuses it with `requires` and never wears it half drawn); every other item is not, and goes down the
// look 0.5 reader's path untouched: the 0.6 code never reads its fields, and nothing in it is ever worn (itemAssets: null)
// One parse decides both this test and the `requires` check below, so they cannot disagree: contract(r) → { name, major,
// minor, plain } or null (plain: a text written without a leading zero). A contract read (by number, as `requires` reads it) as
// look 0.6 or later is taken only when written plainly (look/0.6): that makes the item look 0.6. Any other spelling of it
// (look/00.6, look/0.06, look/000.6) is not look 0.6 and is refused by `requires`, exactly as the base refuses it, on the
// base's path; so no spelling reaches her store without the 0.6 reader having read its files.
const contract = r => { const m = /^([a-z][a-z0-9-]*)\/(\d+)\.(\d+)$/.exec(String(r)); return m ? { name: m[1], major: +m[2], minor: +m[3], plain: typeof r === 'string' && r === m[1] + '/' + +m[2] + '.' + +m[3] } : null; };
const SAYS_06 = c => !!c && c.name === 'look' && c.major === 0 && c.minor >= 6;
const is06 = item => plain(item) && item.kind === 'look' && Array.isArray(item.requires) && item.requires.some(r => { const c = contract(r); return SAYS_06(c) && c.plain; });
// check(item, { modu? }) → { ok, why[], kind, mature, preview }: pure. `why` names each failure:
// shape · format · id · id-ours · id-reserved · kind · kind-later · version · title · words · notes · author · terms ·
// fingerprint-prefix · fingerprint · size · too-big · label-too-big · min-modu · requires · needs · wants · with-him ·
// state · package · picture · address · css-too-long · key · (look 0.6) font · font-too-big · icon · file
function check(item, opts = {}){
  const why = [];
  if (!plain(item)) return { ok: false, why: ['shape'], kind: '', mature: false, preview: false };
  const fm = /^modu-item\/(\d+)\.(\d+)$/.exec(typeof item.format === 'string' ? item.format : '');
  if (!fm || fm[1] !== '0') return { ok: false, why: ['format'], kind: String(item.kind || ''), mature: false, preview: false };
  const kind = typeof item.kind === 'string' ? item.kind : '';
  const id = typeof item.id === 'string' ? item.id : '';
  if (!ID.test(id) || id.length > 48) why.push('id');
  else {
    const top = id.split('.')[0];
    if (top === 'modu'){ const key = id + '@' + item.version, o = Object.prototype.hasOwnProperty.call(OURS, key) ? OURS[key] : null;
      if (!o || o[0] !== item.fingerprint || o[1] !== labelPrint(item)) why.push(Object.keys(CAP).includes(id.split('.')[1]) ? 'id-ours' : 'id-reserved'); }
    else if (top === 'card') why.push('id-reserved');
    else if (top !== 'x') why.push('id');
  }
  if (!KINDS_NOW.includes(kind)) why.push(KINDS_LATER.includes(kind) ? 'kind-later' : 'kind');
  if (typeof item.version !== 'string' || !SEMVER.test(item.version)) why.push('version');
  if (!langMap(item.title, 12, true)) why.push('title');
  if (item.words != null && !langMap(item.words, 80)) why.push('words');
  if (item.notes != null && !langMap(item.notes, 200)) why.push('notes');
  if (!line(item.author, 40)) why.push('author');
  if (!line(item.terms, 120)) why.push('terms');
  // a key that reaches a prototype (__proto__, constructor, prototype) is refused anywhere in the file
  if (protoKey(item)) why.push('key');
  // the whole label, without its contents, has a cap: unknown fields are kept, so they cannot be any size. Measured
  // from the item's own entries (a copy with Object.assign would turn an own "__proto__" into a prototype and lose it)
  let label = 0;
  try { label = utf8(JSON.stringify(Object.fromEntries(Object.entries(item).filter(([k]) => k !== 'package')))).length; } catch { why.push('shape'); }
  if (label > LABEL_CAP) why.push('label-too-big');
  // the contents: their canonical text, its size and fingerprint
  const fp = typeof item.fingerprint === 'string' ? item.fingerprint : '';
  if (!/^sha256:/.test(fp)) why.push('fingerprint-prefix');
  if (!plain(item.package)) why.push('package');
  else {
    let text = null;
    try { text = canonical(item.package); } catch { why.push('package'); }
    if (text != null){
      const bytes = utf8(text);
      if (item.size !== bytes.length) why.push('size');
      if (bytes.length > (CAP[kind] || MAX_CAP)) why.push('too-big');
      if (/^sha256:/.test(fp) && fp !== 'sha256:' + sha256(bytes)) why.push('fingerprint');
    }
    if (kind === 'look') lookPackage(item.package, why, is06(item));
  }
  if (item.min_modu != null){
    if (typeof item.min_modu !== 'string' || !/^v?\d+(\.\d+){0,3}$/.test(item.min_modu)) why.push('min-modu');
    else { const here = moduVersion(opts); if (here && older(here, item.min_modu)) why.push('min-modu'); }
  }
  // requires: every contract named must be one this reader speaks (same major, that minor or later), read by the same
  // parse as is06; a contract read as look 0.6 or later is taken only as written plainly (contract, above)
  const req = item.requires == null ? [] : item.requires;
  if (!Array.isArray(req) || !req.every(r => { const c = contract(r), s = c && SPEAKS[c.name]; return !!s && c.major === s[0] && c.minor <= s[1] && (c.plain || !SAYS_06(c)); })) why.push('requires');
  const needs = item.needs == null ? [] : item.needs, wants = item.wants == null ? [] : item.wants;
  const known = n => NEEDS.includes(String(n).split(':')[0]);
  if (!Array.isArray(needs) || !needs.every(known) || ((kind === 'look' || kind === 'play') && needs.length)) why.push('needs');
  if (!Array.isArray(wants) || ((kind === 'look' || kind === 'play') && wants.length)) why.push('wants');
  if (item.with_him != null && (kind === 'look' || kind === 'play')) why.push('with-him');
  const state = item.state == null ? 'listed' : item.state;
  if (state !== 'listed') why.push('state');   // pending, removed, and a state nobody knows: not installed
  const mature = item.rating != null && item.rating !== 'all';   // a rating nobody knows is read as mature
  const preview = item.preview != null && pictureOk(item.preview);   // a preview that is not a picture: none is drawn
  const uniq = [...new Set(why)];
  return { ok: !uniq.length, why: uniq, kind, mature, preview };
}

// parse(text) → item: a file's text as an item. A file bigger than the largest cap plus the label's is refused before it is read.
function parse(text){
  text = String(text || '');
  if (text.length > MAX_CAP + LABEL_CAP && utf8(text).length > MAX_CAP + LABEL_CAP) throw failure('too-big');
  let j; try { j = JSON.parse(text.replace(/^﻿/, '')); } catch { throw failure('shape'); }
  if (!plain(j)) throw failure('shape');
  return j;
}
// isItem(json): the importer's sign of an item file (format starts modu-item/)
const isItem = j => plain(j) && typeof j.format === 'string' && /^modu-item\//.test(j.format);

// ---------- a look out, as an item ----------
const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
// the look a package draws: every choice this Modu knows, an unknown value as its default
function lookFields(pkg){
  const look = plain(pkg && pkg.look) ? pkg.look : {}, out = {};
  for (const [k, ok] of Object.entries(LOOK_CHOICES)) out[k] = ok.includes(look[k]) ? look[k] : ok[0];
  out.wall = pkg && typeof pkg.wall === 'string' && pictureOk(pkg.wall) ? pkg.wall : WALL_CHOICES.includes(look.wall) ? look.wall : '';
  return out;
}
// fromLook(snapshot, { title, author, terms, maker, name, modu }) → Promise<item>: a saved look (look 0.4's snapshot) as a
// 美化包. The id is x.<maker>.look.<name>; a maker or name that has no a-z or digits becomes `me` and the snapshot's id.
// Its min_modu is this Modu's leading numbers only: a build's page may say more than its version, which is no version by
// check's own rule, so the whole label would make every Modu refuse the file.
const leadingVersion = v => (/^v?(\d+(?:\.\d+){0,3})/i.exec(String(v || '')) || [])[1] || '';
async function fromLook(snap, o = {}){
  if (!plain(snap) || !plain(snap.look)) throw failure('shape');
  const look = {}, pkg = { look };
  for (const k of Object.keys(LOOK_CHOICES)) if (typeof snap.look[k] === 'string' && snap.look[k]) look[k] = snap.look[k];
  const w = snap.look.wall;
  if (w === 'room') look.wall = 'room';
  else if (typeof w === 'string' && pictureOk(w)) pkg.wall = w;
  if (typeof snap.css === 'string' && snap.css && snap.cssOn !== false) pkg.css = snap.css;
  const maker = (slug(o.maker || o.author).slice(0, 16).replace(/-+$/, '')) || 'me';
  const name = (slug(o.name || o.title || snap.name).slice(0, 48 - 8 - maker.length).replace(/-+$/, '')) || slug(snap.id).slice(0, 20) || 'look';
  const title = String(o.title || snap.name || '').trim();
  const item = {
    format: FORMAT, id: `x.${maker}.look.${name}`, kind: 'look', version: String(o.version || '1.0.0'),
    title: { zh: [...(title || name)].slice(0, 12).join('') }, author: [...String(o.author || '').trim()].slice(0, 40).join('') || maker,
    terms: [...String(o.terms || '').trim()].slice(0, 120).join(''),
    fingerprint: '', size: 0, min_modu: leadingVersion(moduVersion(o)) || '0.5.4', requires: ['look/0.4'], needs: [], wants: [],
    rating: 'all', x: {}, package: pkg,
  };
  item.fingerprint = await fingerprint(pkg); item.size = utf8(canonical(pkg)).length;
  return item;
}
// the item as the file she sends: <id>-<version>.modu.json, the text
function file(item){ return { name: `${item.id}-${item.version}.modu.json`, text: JSON.stringify(item, null, 1) }; }

// ---------- install, remove, switch: a look ----------
// The look API is ModuLook's public face, passed in or the page's own; the page's 美化 state (the look in use)
// is passed in too (`current`), and the page applies the fields it gets back (`apply`), as with useLookSnapshot.
const recordId = id => String(id).replace(/\./g, '_');
// the page passes ModuLook (lookApi); the core reaches for no page global
const lookApi = o => (o && o.lookApi) || null;
const sameLook = (a, b) => ['skin', 'night', 'bubble', 'font', 'sticker', 'wall'].every(k => String((a && a[k]) ?? '') === String((b && b[k]) ?? ''));
async function get(id){ return M.myRecords.get(TYPE, recordId(id)); }
async function installed(){ return M.myRecords.list(TYPE); }
// the wallpaper a pack goes on with: shrunk to phone size on the way in (o.fit, the page's own shrinking) when it is big,
// BEFORE anything is saved, so the saved look, the look she wears and 安装前's comparison all hold the same picture
const FIT_OVER = 900000;
async function fields(item, o){
  const f = lookFields(item.package);
  if (typeof f.wall === 'string' && f.wall.length > FIT_OVER && typeof o.fit === 'function'){ try { const w = await o.fit(f.wall); if (w && pictureOk(w)) f.wall = w; } catch {} }
  return f;
}
// put the pack on: its CSS (marked as a pack's, so the cleaner's stricter pack rules apply), saved with its look as one of
// her saved looks, then that saved look used (useLookSnapshot)
// look 0.6: the pack's font and icons go with it as data (packId: its record; assets: what to wear now, before the record
// is written). A ModuLook of 0.5 passes over both and wears the pack without them.
// packId is passed only for a pack that carries a font or icons ('' for one that has none, so an update that drops them
// takes them off, and a pack without them writes no packId and costs no read of her store)
// o.stored: setOn without `modu` (its caller gave no version, so check cannot judge min_modu): no copy is handed over, so
// its font and icons go on only once ModuLook's read of her store has confirmed them (until then her CSS is worn without them)
function wear(L, item, f, o, a = itemAssets(item, o)){
  const opts = { pack: true, packId: a ? recordId(item.id) : '', packFp: a ? item.fingerprint : '' };
  if (!o.stored) opts.assets = a;
  L.setUserCSS(packCSS(item.package.css), opts);
  const snap = L.saveLookSnapshot(o.packName || item.title.zh, f); if (!snap) return null;
  const got = L.useLookSnapshot(snap.id);
  try { if (typeof o.apply === 'function') o.apply(got); } catch(e){ throw Object.assign(e instanceof Error ? e : new Error(String(e)), { snap }); }   // the saved look it made goes with an undo
  return snap;
}
// how many saved looks an install adds (安装前, unless kept from the same pack, and the pack's own), and which of hers
// would be pushed out of 我的外观 (it keeps MAX_LOOKS): the oldest
async function room(item, o = {}){
  const L = lookApi(o); if (!L) throw failure('no-look');
  const old = await M.myRecords.get(TYPE, recordId(item.id));
  const keepBefore = !!(old && old.on && old.before && L.getLookSnapshot(old.before));
  const frees = old && old.look && L.getLookSnapshot(old.look) ? 1 : 0;
  const list = L.looks(), max = L.MAX_LOOKS || 20, over = list.length - frees + (keepBefore ? 1 : 2) - max;
  return { adds: keepBefore ? 1 : 2, drop: over > 0 ? list.filter(s => !(old && s.id === old.look)).slice(-over).map(s => ({ id: s.id, name: s.name })) : [] };
}
function inUse(L, rec, current){
  const s = rec.look && L.getLookSnapshot(rec.look), uc = L.userCSS();
  const css = s ? s.css || '' : packCSS(rec.item.package.css);
  return sameLook(s ? s.look : lookFields(rec.item.package), current) && uc.css === css && uc.on;
}
function back(L, rec, o){
  const f = rec.before && L.useLookSnapshot(rec.before);
  if (!f) return false;
  if (typeof o.apply === 'function') o.apply(f);
  return true;
}
// install(item, { current, apply, lookApi, from, granted, beforeName, packName, modu, fit, dropOldest }) → Promise<record>.
// `current` (the look she wears now, the page's 美化 state) and `lookApi` (ModuLook) are required. Refused (error.code):
// 'refused' (error.why) when check() says no; 'room' (error.drop: the saved looks it would push out) when 我的外观 is
// full and she has not said yes (dropOldest); 'full' when the browser's storage takes no more; 'store' when the record
// cannot be written. On 'full' and 'store' her look is put back as it was: nothing is left half on.
async function install(item, o = {}){
  const c = check(item, o);
  if (!c.ok) throw failure('refused', c.why);
  const L = lookApi(o); if (!L) throw failure('no-look');
  if (!plain(o.current)) throw failure('current');
  const r0 = await room(item, o);
  if (r0.drop.length && o.dropOldest !== true) throw Object.assign(failure('room'), { drop: r0.drop });
  // look 0.6: the font is loaded by the page's own engine (its sanitiser) and each icon decoded, before anything is
  // saved; one that will not load refuses the install (`font`, `icon`) and her look is untouched. A ModuLook without
  // tryFont / tryIcon (0.5) is not asked: it wears the pack without them.
  const a = itemAssets(item, o);
  if (a && a.font && typeof L.tryFont === 'function'){ try { await L.tryFont(a.font.data); } catch { throw failure('refused', ['font']); } }
  if (a && typeof L.tryIcon === 'function'){ for (const v of Object.values(a.icons)){ try { await L.tryIcon(v); } catch { throw failure('refused', ['icon']); } } }
  const f = await fields(item, o);
  const rid = recordId(item.id), old = await M.myRecords.get(TYPE, rid);
  // look 0.6: whatever happens from here (the record written, a refusal, a throw from her page's apply or from undo), what
  // the pack carries is read from her store again once it is over: the install's own copy never outlives it
  const stored = () => { if (typeof L.packStored === 'function') L.packStored(rid); };
  try {
    // 安装前: the look she has now. Installing over a pack of the same id that is on keeps the first 安装前.
    let before = old && old.on && old.before && L.getLookSnapshot(old.before) ? old.before : '';
    let made = '', snap = null;
    if (!before){ const s = L.saveLookSnapshot(o.beforeName || '安装前', o.current); if (!s) throw failure('full'); before = made = s.id; }
    if (old && old.look) L.removeLookSnapshot(old.look);
    const undo = () => { try { back(L, { before }, o); } finally { if (made) L.removeLookSnapshot(made); if (snap) L.removeLookSnapshot(snap.id); } };
    try { snap = wear(L, item, f, o, a); } catch(e){ snap = (e && e.snap) || null; undo(); throw e; }
    if (!snap){ undo(); throw failure('full'); }
    const from = plain(o.from) ? { source: String(o.from.source || 'file'), way: String(o.from.way || 'file') } : { source: 'file', way: 'file' };
    let r;
    try { r = await M.myRecords.commit(TYPE, { id: rid, item: clone(item), from, on: true, granted: [], before, look: snap.id, contacts: [] }, { writer: 'plaza', app: 'plaza' }); }
    catch(e){ undo(); throw Object.assign(failure('store'), { cause: e }); }
    if (!r || !r.ok){ undo(); throw failure('store'); }
    return r.record;
  } finally { stored(); }
}
// remove(id, { current, apply, forget }) → Promise<{ removed, restored }>: if the pack is still the look in use, 安装前
// comes back; if she has changed things since, her look stays and only the record goes. forget: its saved look goes too (撤销).
async function remove(id, o = {}){
  const L = lookApi(o), rec = await get(id);
  if (!rec) return { removed: false, restored: false };
  let restored = false;
  if (L && rec.on && inUse(L, rec, o.current)) restored = back(L, rec, o);
  if (L && restored && rec.before) L.removeLookSnapshot(rec.before);
  if (L && o.forget && rec.look) L.removeLookSnapshot(rec.look);
  await M.myRecords.remove(TYPE, recordId(id));
  // look 0.6: its font and icons come off now, also when she kept her look (a saved look that names it wears without them)
  if (L && typeof L.forgetPack === 'function') L.forgetPack(recordId(id));
  return { removed: true, restored };
}
// setOn(id, on, { current, apply, modu? }) → Promise<record>: off returns to 安装前 (when the pack is in use); on puts it on again
async function setOn(id, on, o = {}){
  const L = lookApi(o), rec = await get(id);
  if (!rec) return null;
  if (!!on === (rec.on !== false)) return rec;
  // look 0.6: whatever happens (the record written, a throw from her page's apply), what the pack carries is read from her
  // store again once it is over
  try {
    if (!on){ if (L && inUse(L, rec, o.current)) back(L, rec, o); }
    else if (L){
      const s = L.saveLookSnapshot(o.beforeName || '安装前', o.current || {}); if (!s) throw failure('full');
      if (rec.before && rec.before !== s.id) L.removeLookSnapshot(rec.before);
      rec.before = s.id;
      const snap = rec.look && L.getLookSnapshot(rec.look);
      if (snap){ const f = L.useLookSnapshot(snap.id); if (typeof o.apply === 'function') o.apply(f); }
      // the record comes from her store, and itemAssets asks the whole check (its fingerprint, and with o.modu this Modu's
      // min_modu), so what setOn hands over is already confirmed: worn at once. A caller that gives no `modu` takes the
      // safe path (o.stored): nothing handed over, worn once ModuLook's read of her store has confirmed it
      else { const n = wear(L, rec.item, await fields(rec.item, o), Object.assign({}, o, { stored: !o.modu })); if (n) rec.look = n.id; }
    }
    const r = await M.myRecords.commit(TYPE, Object.assign({}, rec, { on: !!on, rev: undefined }), { writer: 'plaza', app: 'plaza' });
    return r.record;
  } finally { if (L && typeof L.packStored === 'function') L.packStored(recordId(id)); }
}

// the one member ModuCore.plaza, added only when the core has none (a core of her own may bring its own, or none)
const plaza = Object.freeze({
  version: VERSION, FORMAT, TYPE, CAP: Object.freeze(Object.assign({}, CAP)), LABEL_CAP,
  check, canonical, fingerprint, parse, isItem, fromLook, file, lookFields, recordId,
  install, remove, setOn, installed, get, room,
  // look 0.6: what a pack's files wear, the icon ids, the caps, what the pack rule cuts from its css
  assets, itemAssets, wornCSS, ICON_IDS, FILE_CAPS, SPEAKS: Object.freeze(Object.fromEntries(Object.entries(SPEAKS).map(([k, v]) => [k, Object.freeze(v.slice())]))),
});
if (M && !('plaza' in M)) M.plaza = plaza;
})(globalThis.ModuCore);
