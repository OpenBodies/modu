











(function(M){
'use strict';

const VERSION = '0.1', FORMAT = 'modu-item/0.1', TYPE = 'plaza';

const CAP = { look: 3 * 1048576, play: 512 * 1024, app: 2 * 1048576, game: 2 * 1048576 };
const KINDS_NOW = ['look'];                                    

const KINDS_LATER = Object.keys(CAP).filter(k => !KINDS_NOW.includes(k)).concat(['stickers', 'honor']);
const LABEL_CAP = 200 * 1024, MAX_CAP = Math.max(...Object.values(CAP));



const SPEAKS = { look: [0, 6], parts: [0, 1] };

const NEEDS = ['store', 'words', 'say-as-him', 'ask-him', 'tell-him', 'chat-line', 'notify', 'net'];


const OURS = Object.freeze({
  "modu.game.cangbao@1.0.0": Object.freeze(["sha256:fc9a10a68ea615490ec557b0f6b801eb6ce4f4da85a166a970af6144cd0d97f2", "sha256:424ee931d3f6c8fb03f2f99543bd7eb8a0f484633d888f1f6c6ff8c1ddc7b3be"]),
  "modu.game.cangbao@1.0.1": Object.freeze(["sha256:013d426c0927e3da376a2f063be93fe733d227614657896bc043a9f91ad1b190", "sha256:c7c3fded404f3940d5b113c0ed63f2cc5706e5b15e308c07d4dfff2fa4d53845"]),
  "modu.game.hetang@1.0.0": Object.freeze(["sha256:cbf781354a3327631a9ab5bacc82062be4c3d9118675cde69db38d8c1c9eb3eb", "sha256:457637909c0f69918d7e5ca1d70f87927b14b6190dea1461a74a3b16c6b6999e"]),
  "modu.game.hetang@1.0.1": Object.freeze(["sha256:f2bc1195609226abf7deedc8038c460486c0231b0def524e2d4acd3f2b59b1e5", "sha256:4758d2900b713bd27f7321503b8b967e199e95f3312f3f333f73c18496356dd1"]),
  "modu.game.yiju@1.0.0": Object.freeze(["sha256:0e8e513b1d160b2a830c14630efe0015ef35bc2bf2712c00db86c7f8b7122e15", "sha256:15a3173b8a6d0eb79eea4cb91572112d9f93b2dd7bbb4ae17600c325bb2eca1d"]),
  "modu.game.yiju@1.0.1": Object.freeze(["sha256:43c1478231f1f40d7333090a2ed17e8a4a13603cd85adbafdf795020c19667c3", "sha256:51f19750cfae7b5d3848f03276c983686463d267e5bca5470b8c346787b34d14"]),
  "modu.game.zuoyou@1.0.0": Object.freeze(["sha256:dc6a774d4b15331a996db150a7e00f76250072b759325effee8d77083cb88eba", "sha256:ca2f1dfc1ff1262f09a21688692fc8d4d973ff7d035a37f77fdb991faac00612"]),
  "modu.game.zuoyou@1.0.1": Object.freeze(["sha256:f75b749ab7b1448fc10a6da2e5eb1eddfbc71f97f24fe4de2f09607dc17324ad", "sha256:343828c6ebf99b95c08e06bf20535e38c08ea73fb88a757b593e8f9afb6187ab"]),
  "modu.look.blossom@1.0.0": Object.freeze(["sha256:1f65c06397f4e02bfeb23265cbabb2571a234f4775f55496985eca00504a3a47", "sha256:8737842c98f125d05f990cab2de01e4a8f34445b649af9e73adfac3ca8cfae81"]),
  "modu.look.blossom@1.0.1": Object.freeze(["sha256:1f65c06397f4e02bfeb23265cbabb2571a234f4775f55496985eca00504a3a47", "sha256:c50e1a1970920a572305f0a3e256872ffcca1374c8f25aab2087e8448b8ea14e"]),
  "modu.look.denim@1.0.0": Object.freeze(["sha256:a93c54bfebb6567c591fbe81a87578a2037a0d60e3c5aa0929a3a3c0f13a2353", "sha256:c1aee7cdb60a8bd40ba257003c97f5567a372b01150e05ac03a17a90831e5072"]),
  "modu.look.denim@1.0.1": Object.freeze(["sha256:a93c54bfebb6567c591fbe81a87578a2037a0d60e3c5aa0929a3a3c0f13a2353", "sha256:7f42bbc1aa3b79189ffbc86d7769696a4410a293434f24abe6ffb0fb1685c8bc"]),
  "modu.look.font-caveat@1.0.0": Object.freeze(["sha256:f664ade4bbb2a85ef78a25e5144a33be050a95f2d17fe14139cec55453839421", "sha256:f56c0794a160f863ae30c645840038c304f3593d9d77ca15249109b60a90afbb"]),
  "modu.look.font-kuaile@1.0.0": Object.freeze(["sha256:91e6a08592adab1e4ea64f67fa49d45f710f9e14af032d008efe2c6cbe3483b2", "sha256:ba8dbadb1ffa1ad00fb78ee162320cd5c388ecd5ec81a4c0d8b4755f57916e67"]),
  "modu.look.font-maiyuan@1.0.0": Object.freeze(["sha256:75d34649e51f990ac9f86577e6b9eb1f935810ae8bdde0ef89a5abb16fc23cf9", "sha256:269f5c491ec395ec60d727a551718cbda77e37ab4d0cf1dea540601ddb27b940"]),
  "modu.look.font-mksans@1.0.0": Object.freeze(["sha256:9ba93163a3ff8b9b037b823a358709c4d43d29abaedac56ad116dc7836407532", "sha256:cecf2059fc896916d96943a688a1500f6a7b44983771e22659c5e7168b6dceb5"]),
  "modu.look.font-pinyon@1.0.0": Object.freeze(["sha256:bdd311654521915ebdf0e0da85beed3f3e9f619b2d50679caab7ca66f694f1dd", "sha256:cd1ebaf17e495aac09f951ddb33f9ba18f4506345088a44088695e953190ce70"]),
  "modu.look.font-rubikmono@1.0.0": Object.freeze(["sha256:e7feba0ad88a19ff44e139428fd402a6209284f83b9a9cc1f0c9c174dbd617f7", "sha256:48d6334d325d24293d50c8993e591a1ce05da9ce3dc0b488ad7e935ea9332b43"]),
  "modu.look.font-vibes@1.0.0": Object.freeze(["sha256:cf10139e5d45f47514ed6f3af264cce960c84d0e7a439cd567acc28b52f93a72", "sha256:b08fc27cf19dacaa4cd57d6fd0760e5638e129cc0b9b62c1280959f5aa2183f1"]),
  "modu.look.font-youqu@1.0.0": Object.freeze(["sha256:cde2da7fe189531cbca911726041384fccfbcb433d11c508d3e1354abc963bee", "sha256:b7536980806055c0f2fdb578c5da73ed7ec5f380091967720fe4b91e3fdfba4a"]),
  "modu.look.font-zhimang@1.0.0": Object.freeze(["sha256:83df3564df220fb3490023854eb34829aeaf4774d47aba664d513dcd2be07a3b", "sha256:9f0b7672348f2d0d17047367a4cd1d0dfea16c91bb246d330c20a424d654cc39"]),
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


function labelPrint(item){ try { return 'sha256:' + sha256(utf8(canonical(Object.fromEntries(Object.entries(item).filter(([k]) => k !== 'package'))))); } catch { return ''; } }
const ID = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*){2,5}$/;
const SEMVER = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/;

const LOOK_CHOICES = { skin: ['rouguang', 'modu'], night: ['auto', 'on', 'off'], bubble: ['round', 'square'], font: ['system', 'serif'], sticker: ['line', 'kaomoji', 'both'] };

const WALL_CHOICES = ['', 'room'];
const MAX_CSS = 100000;
const PICTURE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;





const FILE_NAME = /^[a-z0-9][a-z0-9-]{0,40}\.(woff2|png|txt)$/;
const FILE_HEAD = { woff2: 'data:font/woff2;base64,', png: 'data:image/png;base64,', txt: 'data:text/plain;base64,' };
const B64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const FILE_CAPS = Object.freeze({ font: 1.5 * 1048576, icon: 12 * 1024, icons: 384 * 1024, iconPx: 128, text: 16 * 1024, fontTables: 64 });



const ICON_IDS = Object.freeze(['i-chat', 'i-video', 'i-book', 'i-gear', 'i-body', 'i-palette', 'i-sound', 'i-box',
  'i-moments', 'i-diary', 'i-mail', 'i-album', 'i-music', 'i-bag', 'i-food', 'i-wallet', 'i-cal', 'i-check', 'i-peek', 'i-archive', 'i-game', 'i-gomoku', 'i-plaza', 'i-house', 'i-smile', 'i-weather'].map(s => s.slice(2)));
const ICON_RENDER = ['smooth', 'pixel'];
const NEW_FIELDS = ['files', 'font', 'icons', 'icon_render'];
const b64Bytes = b => b.length / 4 * 3 - (b.endsWith('==') ? 2 : b.endsWith('=') ? 1 : 0);


const b64Max = cap => Math.ceil(cap / 3) * 4;

function b64Part(b, n, last){
  const chars = Math.ceil(n / 3) * 4 + (last ? 4 : 0);
  let s = '';
  try { s = atob(last ? b.slice(Math.max(0, b.length - chars)) : b.slice(0, chars)); } catch { return null; }
  const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return last ? out.subarray(Math.max(0, out.length - n)) : out.subarray(0, n);
}
const u32 = (x, i) => ((x[i] << 24) >>> 0) + (x[i + 1] << 16) + (x[i + 2] << 8) + x[i + 3];
const u16 = (x, i) => (x[i] << 8) + x[i + 1];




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
  if (![0x00010000, 0x4f54544f, 0x74727565].includes(flavor)) return 'font';   
  if (u32(h, 8) !== n) return 'font';                                          
  if (tables < 1 || tables > FILE_CAPS.fontTables || u16(h, 14) !== 0) return 'font';
  const packed = u32(h, 20);
  if (!packed || 48 + tables * 2 + packed > n) return 'font';
  return svgTable(b, n, tables);
}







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
    const gl = known === 10 || known === 11 || tag === 'glyf' || tag === 'loca';   
    if (b128() < 0) return 'font';
    if ((gl ? ver === 0 : ver !== 0) && b128() < 0) return 'font';
  }
  return '';
}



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
  if (h[28] !== 0) return -1;   
  const w = u32(h, 16), ht = u32(h, 20);
  if (w < 1 || ht < 1 || w > FILE_CAPS.iconPx || ht > FILE_CAPS.iconPx) return -1;
  if (badChunks(b64Part(b, n))) return -1;
  return n;
}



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
  if (names.filter(n => n.endsWith('.woff2')).length > 1) why.push('font');   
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



function assets(p){
  if (!plain(p) || !NEW_FIELDS.some(k => p[k] != null) || filesWhy(p).length) return null;
  const files = plain(p.files) ? p.files : {}, icons = {};
  if (plain(p.icons)) for (const [id, n] of Object.entries(p.icons)) icons[id] = files[n];
  const font = plain(p.font) ? { data: files[p.font.file], name: String(p.font.name) } : null;
  if (!font && !Object.keys(icons).length) return null;
  return { font, icons, render: p.icon_render === 'pixel' ? 'pixel' : 'smooth' };
}







function itemAssets(item, opts){ return maskParts(is06(item) && plain(item.package) && check(item, opts || {}).ok ? assets(item.package) : null, partsOf(item)); }
function maskParts(a, ps){
  if (!a || !ps) return a;
  const font = ps.includes('font') ? a.font : null, icons = ps.includes('icons') ? a.icons : {};
  return font || Object.keys(icons).length ? { font, icons, render: a.render } : null;
}

const failure = (code, why, msg) => Object.assign(new Error(msg || code), { code, why: why || [code] });
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
const chars = s => [...String(s)].length;
const clone = v => JSON.parse(JSON.stringify(v));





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

async function fingerprint(pkg, opts = {}){
  const bytes = utf8(canonical(pkg));
  const subtle = !opts.own && globalThis.crypto && globalThis.crypto.subtle;
  if (subtle){ try { return 'sha256:' + hex(await subtle.digest('SHA-256', bytes)); } catch {} }
  return 'sha256:' + sha256(bytes);
}


function pictureOk(s){
  const m = PICTURE.exec(String(s || '')); if (!m) return false;
  let head = '';
  try { head = atob(m[2].slice(0, 24)); } catch { return false; }
  const b = i => head.charCodeAt(i);
  if (m[1] === 'png') return head.slice(1, 4) === 'PNG' && b(0) === 0x89;
  if (m[1] === 'jpeg') return b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff;
  return head.slice(0, 4) === 'RIFF' && head.slice(8, 12) === 'WEBP';
}







const PNG_URL = /url\((["'])(data:image\/png;base64,[A-Za-z0-9+/]+={0,2})\1\)/g;
const LOUD = /\\|@import|@font-face|image-set\(|(^|[^\w-])src\(/i;
function loudPart(s){
  if (LOUD.test(s)) return true;
  const all = (s.match(/url\(/gi) || []).length;
  let good = 0;
  for (const m of s.matchAll(PNG_URL)) if (pictureOk(m[2])) good++;
  return all !== good;
}



function packCSS(css){ return wornCSS(css).css; }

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




function moduVersion(opts){ return opts && opts.modu ? String(opts.modu) : ''; }

const PROTO_KEYS = ['__proto__', 'constructor', 'prototype'];
function protoKey(v){
  if (Array.isArray(v)) return v.some(protoKey);
  if (plain(v)) return Object.keys(v).some(k => PROTO_KEYS.includes(k) || protoKey(v[k]));
  return false;
}
const nums = v => String(v || '').replace(/^v/i, '').split('.').map(x => parseInt(x, 10) || 0);
function older(a, b){   
  const x = nums(a), y = nums(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++){ const p = x[i] || 0, q = y[i] || 0; if (p !== q) return p < q; }
  return false;
}


const langMap = (m, max, need) => plain(m) && Object.keys(m).every(k => /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(k) && typeof m[k] === 'string' && chars(m[k]) <= max) && (!need || (typeof m.zh === 'string' && m.zh.trim()));
const line = (s, max) => typeof s === 'string' && !!s.trim() && chars(s) <= max;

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
  
  
  
  
  for (const [k, v] of Object.entries(p)){
    if (k === 'css' || (v06 && k === 'files')) continue;
    if (typeof v === 'string' && /^data:image\//.test(v)){ if (!pictureOk(v)) why.push('picture'); continue; }
    if (v06 && texts(v).some(s => /^\s*data:(?!image\/)/i.test(s))) why.push('file');
    if (texts(v).some(s => CODE.test(s))) why.push('address');
  }
  if (v06) why.push(...filesWhy(p));
}








const contract = r => { const m = /^([a-z][a-z0-9-]*)\/(\d+)\.(\d+)$/.exec(String(r)); return m ? { name: m[1], major: +m[2], minor: +m[3], plain: typeof r === 'string' && r === m[1] + '/' + +m[2] + '.' + +m[3] } : null; };
const SAYS_06 = c => !!c && c.name === 'look' && c.major === 0 && c.minor >= 6;
const is06 = item => plain(item) && item.kind === 'look' && Array.isArray(item.requires) && item.requires.some(r => { const c = contract(r); return SAYS_06(c) && c.plain; });





const SAYS_PARTS = c => !!c && c.name === 'parts' && c.major === 0 && c.minor >= 1;
const isParts = item => plain(item) && item.kind === 'look' && Array.isArray(item.requires) && item.requires.some(r => { const c = contract(r); return SAYS_PARTS(c) && c.plain; });

const PART_NAMES = Object.freeze(['style', 'font', 'icons', 'bubbles']);


function partsOf(item){
  if (!isParts(item) || !plain(item.package) || !Array.isArray(item.package.parts)) return null;
  const ps = PART_NAMES.filter(n => item.package.parts.includes(n));
  return ps.length ? ps : null;
}
function partsWhy(p, why){
  const ps = p.parts;
  if (!Array.isArray(ps) || !ps.length || ps.length > 16 || !ps.every(x => typeof x === 'string' && /^[a-z][a-z0-9-]{0,23}$/.test(x))
    || new Set(ps).size !== ps.length || !ps.some(x => PART_NAMES.includes(x))) why.push('parts');
  const look = plain(p.look) ? p.look : {};
  if ('frame' in look && (typeof look.frame !== 'string' || !/^[a-z]{0,16}$/.test(look.frame))) why.push('parts');
}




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
  
  if (protoKey(item)) why.push('key');
  
  
  let label = 0;
  try { label = utf8(JSON.stringify(Object.fromEntries(Object.entries(item).filter(([k]) => k !== 'package')))).length; } catch { why.push('shape'); }
  if (label > LABEL_CAP) why.push('label-too-big');
  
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
    if (kind === 'look' && isParts(item)) partsWhy(item.package, why);
  }
  if (item.min_modu != null){
    if (typeof item.min_modu !== 'string' || !/^v?\d+(\.\d+){0,3}$/.test(item.min_modu)) why.push('min-modu');
    else { const here = moduVersion(opts); if (here && older(here, item.min_modu)) why.push('min-modu'); }
  }
  
  
  const req = item.requires == null ? [] : item.requires;
  if (!Array.isArray(req) || !req.every(r => { const c = contract(r), s = c && SPEAKS[c.name]; return !!s && c.major === s[0] && c.minor <= s[1] && (c.plain || (!SAYS_06(c) && !SAYS_PARTS(c))); })) why.push('requires');
  const needs = item.needs == null ? [] : item.needs, wants = item.wants == null ? [] : item.wants;
  const known = n => NEEDS.includes(String(n).split(':')[0]);
  if (!Array.isArray(needs) || !needs.every(known) || ((kind === 'look' || kind === 'play') && needs.length)) why.push('needs');
  if (!Array.isArray(wants) || ((kind === 'look' || kind === 'play') && wants.length)) why.push('wants');
  if (item.with_him != null && (kind === 'look' || kind === 'play')) why.push('with-him');
  const state = item.state == null ? 'listed' : item.state;
  if (state !== 'listed') why.push('state');   
  const mature = item.rating != null && item.rating !== 'all';   
  const preview = item.preview != null && pictureOk(item.preview);   
  const uniq = [...new Set(why)];
  return { ok: !uniq.length, why: uniq, kind, mature, preview };
}


function parse(text){
  text = String(text || '');
  if (text.length > MAX_CAP + LABEL_CAP && utf8(text).length > MAX_CAP + LABEL_CAP) throw failure('too-big');
  let j; try { j = JSON.parse(text.replace(/^﻿/, '')); } catch { throw failure('shape'); }
  if (!plain(j)) throw failure('shape');
  return j;
}

const isItem = j => plain(j) && typeof j.format === 'string' && /^modu-item\//.test(j.format);


const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function lookFields(pkg){
  const look = plain(pkg && pkg.look) ? pkg.look : {}, out = {};
  for (const [k, ok] of Object.entries(LOOK_CHOICES)) out[k] = ok.includes(look[k]) ? look[k] : ok[0];
  out.wall = pkg && typeof pkg.wall === 'string' && pictureOk(pkg.wall) ? pkg.wall : WALL_CHOICES.includes(look.wall) ? look.wall : '';
  return out;
}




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

function file(item){ return { name: `${item.id}-${item.version}.modu.json`, text: JSON.stringify(item, null, 1) }; }




const recordId = id => String(id).replace(/\./g, '_');

const lookApi = o => (o && o.lookApi) || null;
const sameLook = (a, b) => ['skin', 'night', 'bubble', 'font', 'sticker', 'wall'].every(k => String((a && a[k]) ?? '') === String((b && b[k]) ?? ''));
async function get(id){ return M.myRecords.get(TYPE, recordId(id)); }
async function installed(){ return M.myRecords.list(TYPE); }


const FIT_OVER = 900000;
async function fields(item, o){
  const f = lookFields(item.package);
  if (typeof f.wall === 'string' && f.wall.length > FIT_OVER && typeof o.fit === 'function'){ try { const w = await o.fit(f.wall); if (w && pictureOk(w)) f.wall = w; } catch {} }
  return partFields(item, f, o.current);
}




const PART_FIELDS = Object.freeze({ style: ['skin', 'night', 'wall'], font: ['font'], icons: [], bubbles: ['bubble'] });
function partFields(item, f, current){
  const ps = partsOf(item); if (!ps) return f;
  const out = {}, cur = plain(current) ? current : {};
  for (const k of Object.keys(cur)) if (!PROTO_KEYS.includes(k)) out[k] = cur[k];
  for (const p of ps) for (const k of PART_FIELDS[p]) out[k] = f[k];
  const look = plain(item.package.look) ? item.package.look : {};
  if (ps.includes('style')) out.style = '';
  if (ps.includes('icons')) out.icons = '';
  if (ps.includes('bubbles')) out.frame = typeof look.frame === 'string' ? look.frame : '';
  return out;
}








function wear(L, item, f, o, a = itemAssets(item, o)){
  const opts = { pack: true, packId: a ? recordId(item.id) : '', packFp: a ? item.fingerprint : '' };
  if (!o.stored) opts.assets = a;
  L.setUserCSS(packCSS(item.package.css), opts);
  const snap = L.saveLookSnapshot(o.packName || item.title.zh, f); if (!snap) return null;
  const got = L.useLookSnapshot(snap.id);
  try { if (typeof o.apply === 'function') o.apply(got); } catch(e){ throw Object.assign(e instanceof Error ? e : new Error(String(e)), { snap }); }   
  return snap;
}


async function room(item, o = {}){
  const L = lookApi(o); if (!L) throw failure('no-look');
  const old = await M.myRecords.get(TYPE, recordId(item.id));
  const keepBefore = !!(typeof o.before === 'string' && o.before && L.getLookSnapshot(o.before)) || !!(old && old.on && old.before && L.getLookSnapshot(old.before));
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







const lightParts = item => { const ps = partsOf(item); return !!ps && !ps.includes('style'); };
async function install(item, o = {}){
  const c = check(item, o);
  if (!c.ok) throw failure('refused', c.why);
  if (lightParts(item)) throw failure('parts');
  const L = lookApi(o); if (!L) throw failure('no-look');
  if (!plain(o.current)) throw failure('current');
  const r0 = await room(item, o);
  if (r0.drop.length && o.dropOldest !== true) throw Object.assign(failure('room'), { drop: r0.drop });
  
  
  
  const a = itemAssets(item, o);
  if (a && a.font && typeof L.tryFont === 'function'){ try { await L.tryFont(a.font.data); } catch { throw failure('refused', ['font']); } }
  if (a && typeof L.tryIcon === 'function'){ for (const v of Object.values(a.icons)){ try { await L.tryIcon(v); } catch { throw failure('refused', ['icon']); } } }
  const f = await fields(item, o);
  const rid = recordId(item.id), old = await M.myRecords.get(TYPE, rid);
  
  
  const stored = () => { if (typeof L.packStored === 'function') L.packStored(rid); };
  try {
    
    
    
    let before = typeof o.before === 'string' && o.before && L.getLookSnapshot(o.before) ? o.before : old && old.on && old.before && L.getLookSnapshot(old.before) ? old.before : '';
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






async function add(item, o = {}){
  const c = check(item, o);
  if (!c.ok) throw failure('refused', c.why);
  const rid = recordId(item.id), old = await M.myRecords.get(TYPE, rid), L = lookApi(o);
  if (old && old.on !== false) throw failure('on');
  const from = plain(o.from) ? { source: String(o.from.source || 'file'), way: String(o.from.way || 'file') } : { source: 'file', way: 'file' };
  let r;
  try { r = await M.myRecords.commit(TYPE, { id: rid, item: clone(item), from, on: false, granted: [], before: old && old.before ? old.before : '', look: '', contacts: [] }, { writer: 'plaza', app: 'plaza' }); }
  catch(e){ throw Object.assign(failure('store'), { cause: e }); }
  if (!r || !r.ok) throw failure('store');
  if (L && old && old.look) L.removeLookSnapshot(old.look);
  return r.record;
}


async function remove(id, o = {}){
  const L = lookApi(o), rec = await get(id);
  if (!rec) return { removed: false, restored: false };
  let restored = false;
  if (L && rec.on && inUse(L, rec, o.current)) restored = back(L, rec, o);
  if (L && restored && rec.before) L.removeLookSnapshot(rec.before);
  if (L && o.forget && rec.look) L.removeLookSnapshot(rec.look);
  await M.myRecords.remove(TYPE, recordId(id));
  
  if (L && typeof L.forgetPack === 'function') L.forgetPack(recordId(id));
  return { removed: true, restored };
}

async function setOn(id, on, o = {}){
  const L = lookApi(o), rec = await get(id);
  if (!rec) return null;
  if (!!on === (rec.on !== false)) return rec;
  if (on && rec.item && lightParts(rec.item)) throw failure('parts');
  
  
  try {
    if (!on){ if (L && inUse(L, rec, o.current)) back(L, rec, o); }
    else if (L){
      
      if (typeof o.before === 'string' && o.before && L.getLookSnapshot(o.before)) rec.before = o.before;
      else {
        const s = L.saveLookSnapshot(o.beforeName || '安装前', o.current || {}); if (!s) throw failure('full');
        if (rec.before && rec.before !== s.id) L.removeLookSnapshot(rec.before);
        rec.before = s.id;
      }
      
      
      const parts = !!partsOf(rec.item);
      if (parts && rec.look){ L.removeLookSnapshot(rec.look); rec.look = ''; }
      const snap = rec.look && L.getLookSnapshot(rec.look);
      if (snap){ const f = L.useLookSnapshot(snap.id); if (typeof o.apply === 'function') o.apply(f); }
      
      
      
      else { const n = wear(L, rec.item, await fields(rec.item, o), Object.assign({}, o, { stored: !o.modu })); if (n) rec.look = n.id; }
    }
    const r = await M.myRecords.commit(TYPE, Object.assign({}, rec, { on: !!on, rev: undefined }), { writer: 'plaza', app: 'plaza' });
    return r.record;
  } finally { if (L && typeof L.packStored === 'function') L.packStored(recordId(id)); }
}


const plaza = Object.freeze({
  version: VERSION, FORMAT, TYPE, CAP: Object.freeze(Object.assign({}, CAP)), LABEL_CAP,
  check, canonical, fingerprint, parse, isItem, fromLook, file, lookFields, recordId,
  
  partsOf, PART_NAMES,
  install, remove, setOn, installed, get, room,
  
  add, adds: '0.1',
  
  assets, itemAssets, wornCSS, ICON_IDS, FILE_CAPS, SPEAKS: Object.freeze(Object.fromEntries(Object.entries(SPEAKS).map(([k, v]) => [k, Object.freeze(v.slice())]))),
});
if (M && !('plaza' in M)) M.plaza = plaza;
})(globalThis.ModuCore);
