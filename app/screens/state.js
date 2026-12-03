let settings = M.loadSettings();
// Modu's own defaults (他, memories in Simplified Chinese, the banned words) are settings the
// page gives the core; the core alone is neutral. settings.defaults, if she ever saves her own, wins.
M.setDefaults(Object.assign({}, M.MODU_DEFAULTS, settings.defaults || {}));
// her name, picture and pronoun (聊天设置), read from her own store once, before anything is sent
M.loadHerProfile().catch(() => {});
// ?bridge= from a link: a localhost address connects at once; any other address waits
// until she allows it in a sheet, so a crafted link cannot send the chat somewhere else unseen.
function bridgeIsLocal(url){ try { const u = new URL(url); return /^wss?:$/.test(u.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname); } catch { return false; } }
let bridgeAsk = '';
if (qs.get('bridge')) { if (bridgeIsLocal(qs.get('bridge'))) settings.bridge = qs.get('bridge'); else bridgeAsk = qs.get('bridge'); }
// Safe mode (safe.js): the saved look is left out for this visit, and nothing here saves over it.
const SAFE = !!(window.ModuSafe && window.ModuSafe.on);
const look = Object.assign({ skin:'rouguang', night:'auto', wall:'', chatBg:'', bubble:'round', font:'system', sticker:'line', inner:'tap', actions:'on', voice:false, voiceName:'', rate:1 }, window.ModuSafe ? window.ModuSafe.saved() : readLocal('modu-look'));
if (!SAFE && qs.get('skin')) look.skin = qs.get('skin');
if (qs.get('night')) look.night = qs.get('night');   // day or night from the address cannot break the page, so safe mode keeps it
if (!SAFE && qs.get('wall')) look.wall = qs.get('wall');
if (!SAFE && qs.get('sticker')) look.sticker = qs.get('sticker');   // ?sticker=line|kaomoji|both, for trying (not saved)
function readLocal(k){ try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch { return {}; } }
function writeLocal(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
// URL switches (?skin= ?night= ?wall=) are for trying a look; they are not saved
const lookFromURL = SAFE || qs.has('skin') || qs.has('night') || qs.has('wall') || qs.has('sticker');
function saveLook(){ if (!lookFromURL) writeLocal('modu-look', look); applyLook(); if (window.ModuLook) window.ModuLook.applyUserCSS(); }   // her CSS is measured again for the new look (readable text)

