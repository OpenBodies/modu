let settings = M.loadSettings();


M.setDefaults(Object.assign({}, M.MODU_DEFAULTS, settings.defaults || {}));

M.loadHerProfile().catch(() => {});


function bridgeIsLocal(url){ try { const u = new URL(url); return /^wss?:$/.test(u.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname); } catch { return false; } }
let bridgeAsk = '';
if (qs.get('bridge')) { if (bridgeIsLocal(qs.get('bridge'))) settings.bridge = qs.get('bridge'); else bridgeAsk = qs.get('bridge'); }

const SAFE = !!(window.ModuSafe && window.ModuSafe.on);
const look = Object.assign({ skin:'rouguang', night:'auto', wall:'', chatBg:'', bubble:'round', font:'system', sticker:'line', inner:'tap', actions:'on', voice:false, voiceName:'', rate:1 }, window.ModuSafe ? window.ModuSafe.saved() : readLocal('modu-look'));
if (!SAFE && qs.get('skin')) look.skin = qs.get('skin');
if (qs.get('night')) look.night = qs.get('night');   
if (!SAFE && qs.get('wall')) look.wall = qs.get('wall');
if (!SAFE && qs.get('sticker')) look.sticker = qs.get('sticker');   

for (const k of ['style', 'icons', 'frame', 'font']) if (!SAFE && qs.has(k)) look[k] = qs.get(k);
function readLocal(k){ try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch { return {}; } }
function writeLocal(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }

const lookFromURL = SAFE || qs.has('skin') || qs.has('night') || qs.has('wall') || qs.has('sticker') || ['style', 'icons', 'frame', 'font'].some(k => qs.has(k));
function saveLook(){ if (!lookFromURL) writeLocal('modu-look', look); applyLook(); if (window.ModuLook) window.ModuLook.applyUserCSS(); }   

