window.ModuScreens = 1;   // the page's guard after <script src="screens.js"> looks for this (a file that did not arrive)
// app/screens.js: the page's screens in one file, loaded by app/index.html. It is the files in app/screens/ joined,
// in the order of app/screens/index.json, inside the one function they share. Do not edit it here: edit the
// file in app/screens/ and join the files again the same way.
(function(){
if (window.ModuBootFailed) return;   // a file above did not arrive; the line above says so
const M = window.ModuCore, S = M.store;
// Page-2 apps live in apps/<id>/ and register with window.ModuApps (apps/registry.js).
const A = window.ModuApps;
// 草稿: what she typed and has not sent yet, kept per companion and per box (drafts.js)
const D = window.ModuDrafts;
const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const DEMO = qs.has('demo');
// The build version, from its one place: <meta name="modu-version"> above (设置 → 关于 → 版本).
const VERSION = (document.querySelector('meta[name="modu-version"]') || {}).content || '';
// 开发者选项. Off by default. Seven taps on 设置 → 关于 → 版本 turn it on (or off),
// kept on this device (localStorage modu-dev); ?dev=1 / ?dev=0 for one visit. With it on, every element
// marked data-dev shows: 本机 (the local model server), 设置 → 高级 with the face page, the VRM file in 身体, the call's note.
let DEV = qs.has('dev') ? qs.get('dev') === '1' : (() => { try { return localStorage.getItem('modu-dev') === '1'; } catch { return false; } })();
function applyDev(){ for (const el of document.querySelectorAll('[data-dev]')) el.hidden = !DEV; }
function setDev(on){ DEV = !!on; try { if (DEV) localStorage.setItem('modu-dev', '1'); else localStorage.removeItem('modu-dev'); } catch {} applyDev(); holdBeta(); watchApps(); }
// the unfinished apps are held (开发中) unless the switch is on; turning it on gives them back
function holdBeta(){ if (A && A.hold) for (const id of BETA_APPS) A.hold(id, !DEV); }
// Where a new companion's folder goes: a folder she picks (computer Chrome / Edge), or this browser's
// own storage (phones; also ?store=phone for testing on a computer). The demo keeps nothing.
const PICK = !DEMO && M.canPickFolder() && qs.get('store') !== 'phone';
if (DEMO) M.ephemeral = true;
if (DEMO) D.tabOnly = true;   // the demo saves nothing: her drafts last for this tab only
if (qs.has('shot')) document.documentElement.dataset.shot = '1';
// Skins: one CSS file each (skins/<id>.css) over layout.css, each with a preview picture
// (skins/<id>.webp). Modu 柔光 is the default.
const SKINS = ['rouguang', 'modu'];
// Page 2 of the home screen: the apps still being built, in this order.
const SOON_APPS = [['moments','i-moments'], ['diary','i-diary'], ['mail','i-mail'], ['album','i-album'], ['music','i-music'], ['shop','i-bag'], ['food','i-food'], ['wallet','i-wallet'],
  ['home','i-house'], ['theme','i-shirt'], ['game','i-game'], ['stickers','i-smile'], ['calendar','i-cal'], ['todo','i-check'], ['weather','i-weather'], ['peek','i-peek']];
// What is not finished yet, behind the developer switch. Outside developer mode each of these
// opens the one 开发中 page (#s-soon) instead: 形象 (身体, the 形象 tile), 视频通话 (the call screen, and the app `call`:
// the dock), 游戏 (the app `game`; 五子棋 is its own app and stays) and 信箱 (the app `mail`; real paper-and-ink letters
// later). The three apps are also held in the registry (ModuApps.hold): no ＋ action, no ··· entry, no invite from him,
// not on his phone, and 信箱 writes and announces no letter. go: where its one button takes her, if anywhere.
const BETA_SOON = { 'body': 'body', 'call': 'call', 'app:call': 'call', 'app:game': 'game', 'app:mail': 'mail' };
const BETA_APPS = ['call', 'game', 'mail'];
const SOON_PAGE = { body: { icon:'i-body' }, call: { icon:'i-video', go:'chat' }, game: { icon:'i-game', go:'app:gomoku' }, mail: { icon:'i-mail' } };
const SOON_ICON = Object.assign({ call:'i-phone', proactive:'i-moon', more:'i-dots', pack:'i-palette', music:'i-music' }, Object.fromEntries(SOON_APPS));

// ---------- words: every line of text lives in words.txt (edited by hand); English in words.en.txt ----------
let WORDS = {};
// the English lines (words.en.txt, the same names): read only when the phone is in English. A name missing there
// shows its Chinese line, never the raw name (INTERFACES §3, words 0.3)
let WORDS_EN = {}, wordsEnRead = false;
// the phone's own words in 中文 or English: prefs modu-lang. It may hold 'zh', 'en' or 'system' (follow the phone's own
// language, to come later), so no rename is needed when those are offered. Anything else counts as nothing kept.
// What he says follows the chat (the core's context), never this.
const LANGS = ['zh', 'en'], CHOICES = ['zh', 'en', 'system'];
// English is NOT offered in words 0.3: the loader, words.en.txt and the
// placeholders are built and checked, but nothing switches the phone to English until part 2 has taken every line written
// for him at its sink in the base language. This constant is the one switch, and only part 2 sets it; no URL, hash,
// storage, pref, import, page call or navigator.language can. While it is false the phone is 中文 whatever modu-lang
// holds, modu-lang is neither read nor written, and words.en.txt is never fetched.
const ENGLISH_READY = false;
// the first start is 中文, always: nothing kept never reads the phone.
// langOfPhone stays for 'system'.
const LANG_FROM_PHONE = false;
function langOfPhone(nav){ return /^zh/i.test(String(nav || '')) ? 'zh' : 'en'; }
const phoneLang = () => langOfPhone(typeof navigator !== 'undefined' && navigator.language);
function langOfChoice(c){ return !ENGLISH_READY ? 'zh' : c === 'system' ? phoneLang() : LANGS.includes(c) ? c : LANG_FROM_PHONE ? phoneLang() : 'zh'; }
let CHOICE = !ENGLISH_READY ? '' : (() => { let kept = null; try { kept = localStorage.getItem('modu-lang'); } catch {} return CHOICES.includes(kept) ? kept : ''; })();
let LANG = langOfChoice(CHOICE);
function setPageLang(){ try { document.documentElement.lang = LANG === 'en' ? 'en' : 'zh-CN'; } catch {} }
setPageLang();
function wordsLang(){ return LANG; }   // what the phone shows: 'zh' | 'en'
function wordsChoice(){ return CHOICE || 'zh'; }   // what she chose: 'zh' | 'en' | 'system' ('zh' while English is not offered)
// one words file into an object: name = text, # notes, \n a new line; in words.en.txt only, \s a space kept at either end
// (a Chinese line may one day quote a regex)
function readWordsText(t, into, en){
  for (const line of t.split(/\r?\n/)){
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const i = line.indexOf('='); if (i < 0) continue;
    into[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/\\n/g, '\n');
    if (en) into[line.slice(0, i).trim()] = into[line.slice(0, i).trim()].replace(/\\s/g, ' ');
  }
}
// a busy phone or server can drop the request once (a refused words.txt leaves raw keys on every screen),
// and an error page is not words: asked up to three times before going on without
async function fetchWords(file, into, en){
  for (let n = 1; n <= 3; n++){
    try {
      const r = await fetch(file, { cache:'no-cache' });
      if (!r.ok) throw new Error(file + ': ' + r.status);
      readWordsText(await r.text(), into, en);
      return true;
    } catch { if (n < 3) await new Promise(r => setTimeout(r, 400 * n)); }
  }
  return false;
}
async function loadWordsEn(){ if (!ENGLISH_READY) return false; if (!wordsEnRead) wordsEnRead = await fetchWords('words.en.txt', WORDS_EN, true); return wordsEnRead; }
async function loadWords(){ await Promise.all([fetchWords('words.txt', WORDS), LANG === 'en' ? loadWordsEn() : null]); }
// 设置 → 语言 (part 2): reads the file, keeps it, draws the words again; nothing else changes. English that cannot be
// read (offline, refused) keeps the language she had and says so in one line. While English is not offered it refuses
// to leave 中文 and keeps nothing.
async function setWordsLang(lang){
  if (!ENGLISH_READY || !CHOICES.includes(lang)) return LANG;
  const to = langOfChoice(lang);
  if (to === 'en' && !(await loadWordsEn())){ try { toast(T('settings.lang.fail')); } catch {} return LANG; }
  CHOICE = lang; LANG = to;
  try { localStorage.setItem('modu-lang', lang); } catch {}
  setPageLang(); redrawWords();
  return LANG;
}
// the words on screen again: every data-t, home's second page, and the screen she is on (设置, where she switched)
function redrawWords(){
  applyWords();
  try {
    if (typeof renderPage2 === 'function') renderPage2();
    if (current === 'settings'){ renderSettings(); if (window.ModuScheduler) ModuScheduler.render(); }
    else if (current === 'home') renderHome();
    else if (current === 'lock') renderLock();
    else if (current === 'chats') renderChats();
    if (typeof renderPresence === 'function') renderPresence();   // the chat's 他在 line, at once rather than at the next clock beat
  } catch(e){ console.error(e); }
}
// the words say 他 for him; when his pronoun is 她 or TA (pronouns.json, or her answer in 搬家 before he is
// saved) every word says that instead. 其他 is not him; the 他 / 她 / TA choices themselves stay as they are.
function heWord(){
  let p = '';
  try {
    if (current === 'import' && staged && staged.card){ const x = staged.card.extensions && staged.card.extensions.modu; p = staged.pronoun ? staged.pronoun.pronouns : (x && x.pronouns) || ''; }
    else if (S.name) p = M.pronouns().raw;
  } catch {}
  return /^she/i.test(p) ? '她' : /^they/i.test(p) ? 'TA' : '他';
}
// English cannot swap one word: he / she / they change other words too. An English line says {he} {him} {his}
// {he_is} ({He} {Him} {His} {He_is} with a capital), filled from the same pronoun. A var of the same name that the
// caller passes wins (a game's score {her} {his} is a count, not him), unless what it passes is the Chinese word itself
// (日历 and 清单 pass him: 他 / 她 / TA for their Chinese lines): an English line then says him in English.
const HE_KEYS = /^(he|him|his|he_is|He|Him|His|He_is)$/, HE_ZH = /^(他|她|TA)$/;
const HE_EN = { '他': { he:'he', him:'him', his:'his', he_is:'he is' }, '她': { he:'she', him:'her', his:'her', he_is:'she is' }, 'TA': { he:'they', him:'them', his:'their', he_is:'they are' } };
function T(key, vars){
  const en = ENGLISH_READY && LANG === 'en' && key in WORDS_EN;
  let s = en ? WORDS_EN[key] : key in WORDS ? WORDS[key] : key;
  if (!en && s.includes('他') && !/\.pronoun\.(he|she|they)$/.test(key)){ const h = heWord(); if (h !== '他') s = s.replace(/(其)?他/g, (m, q) => q ? m : h); }
  if (s.includes('{code}') && window.ModuLock) s = s.split('{code}').join(window.ModuLock.DEFAULT);  // the lock's first code, kept in lock.js only
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => !(k in vars) || (en && HE_KEYS.test(k) && HE_ZH.test(String(vars[k]))) ? m : vars[k]);
  if (en && /\{(he|him|his|he_is|He|Him|His|He_is)\}/.test(s)){
    const w = HE_EN[heWord()];
    s = s.replace(/\{(he|him|his|he_is|He|Him|His|He_is)\}/g, (m, k) => { const v = w[k.toLowerCase()]; return k[0] === 'H' ? v[0].toUpperCase() + v.slice(1) : v; });
  }
  return s;
}
// the page's face for the words (INTERFACES §3): a host or a check reads the choice (and, once English is offered,
// switches it); apps get T as ctx.T. A frozen object: no caller can change what it holds.
window.ModuWords = Object.freeze({ T: (k, v) => T(k, v), wordsLang, wordsChoice, setWordsLang, langOfPhone, fromPhone: LANG_FROM_PHONE, englishReady: ENGLISH_READY });
// a word drawn into the page by data-t is drawn again when his pronoun changes, unless the page has since put its own text there
function applyWords(){
  for (const el of document.querySelectorAll('[data-t]')){ if (el._tw !== undefined && el.textContent !== el._tw) continue; el.textContent = el._tw = T(el.dataset.t); }
  for (const el of document.querySelectorAll('[data-tp]')) el.placeholder = T(el.dataset.tp);
  for (const el of document.querySelectorAll('[data-ta]')) el.setAttribute('aria-label', T(el.dataset.ta));
}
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

// ---------- navigation ----------
let current = '';
let soonKey = '', soonFrom = '';   // which 开发中 page shows, and the address she came from (#app:music@<his id> keeps him)
const ON_WALL = ['lock', 'home'];
// Where she came from. The way she came is the page's own history: one entry per step forward, pushed as she
// taps (stack[i] = the address at history depth i, depth = where she is; each entry's state is { moduBack: i, addr }). A
// back button on a screen is an "up" step, never a step forward: a back that says home (设置, 记忆, 聊天, 美化, 声音, 身体,
// every app's) goes one entry back, so 设置 → 记忆 → back is 设置 and 聊天 → ⋯ → 记忆 → back is the chat; a back that names a
// screen (the chat's 聊天) goes back to it if it is on the way, else takes the place of the screen she leaves. Android's back
// (and a browser's) moves through the same entries (popstate), so it always agrees, and nothing is ever pushed from popstate.
// Coming to a screen already on the way goes back to it (no loops; hanging up goes back to the chat under the call); home is
// the start of every way; the lock screen and 搬家 take the place of the one they cover. Above the screen's own entry there
// may be small steps that are not screens (`extra`): an open sheet, an app's inner view (ctx.inner); the system back undoes
// the top one only (closes the sheet, leaves the letter), and they are taken away when she leaves the screen.
let stack = [], depth = 0, booted = false, extra = [];   // extra: [{ undo, pushed }], oldest first
let popping = false, landDepth = 0, landTimer = 0, landTries = 0;
const baseOf = a => String(a || '').split('@')[0];
function hist(kind, addr){
  // while a move back of the page's own is on its way, the way is written here only; history is brought up to it when the
  // move lands (finish): pushed at once, an entry would be under the move back, and the move could leave the page
  const url = location.pathname + location.search + '#' + addr;
  // (the address bar shows the screen at once all the same: only the URL of the entry it stands on now, its state kept)
  if (popping){ if (kind === 'push'){ depth++; stack.length = depth; } stack[depth] = addr; try { history.replaceState(history.state, '', url); } catch {} return; }
  try {
    if (kind === 'push'){ depth++; stack.length = depth; history.pushState({ moduBack: depth, addr }, '', url); }
    else history.replaceState({ moduBack: depth, addr }, '', url);
    stack[depth] = addr;
  } catch {}
}
// Where history really stands: the depth in the entry's state, plus its place among the extra steps above the screen
function physNow(){ const st = history.state; return st && typeof st.moduBack === 'number' ? st.moduBack + (st.extra || 0) : null; }
const pushedExtras = () => extra.filter(x => x.pushed).length;
// Bring history to the page's way (the page shows it already): back to landDepth plus the extra steps still standing. Only
// ever one move on its way: a browser may drop a move asked for while another is still going, or take its time. A move goes
// on from where a popstate shows history has landed; a moment without one only looks again (history.state) and waits.
function stepBack(){
  landDepth = popping ? Math.min(landDepth, depth) : depth;
  if (popping) return;
  const at = physNow(), want = landDepth + pushedExtras();
  if (at != null && at > want) moveBack(at - want); else finish();
}
function moveBack(n){ popping = true; landTries = 0; armLand(); try { history.go(-n); } catch { finish(); } }
// (after 10 s with history still where it was, the move was lost, not slow: it is asked for once more)
function armLand(){
  clearTimeout(landTimer);
  landTimer = setTimeout(() => {
    const at = physNow(), want = landDepth + pushedExtras();
    if (at == null || at <= want) landedAt(); else if (++landTries >= 20) moveBack(at - want); else armLand();
  }, 500);
}
function landedAt(){   // a popstate while a move was on its way: where it has landed
  const at = physNow(), want = landDepth + pushedExtras();
  if (at != null && at > want){ clearTimeout(landTimer); moveBack(at - want); return; }
  if (at != null && at < want){ for (const x of extra) x.pushed = false; landDepth = Math.min(landDepth, Math.max(0, at)); }   // went further (her own back too)
  finish();
}
function finish(){
  clearTimeout(landTimer); popping = false;
  if (!pushedExtras()){   // standing on the screen's own entry: its address, then the steps she took forward meanwhile
    const later = stack.slice(landDepth + 1, depth + 1); depth = landDepth;
    hist('replace', stack[depth] || current);
    for (const a of later) hist('push', a);
  }
  extra.forEach((x, i) => { if (!x.pushed) try { history.pushState({ moduBack: depth, addr: stack[depth], extra: i + 1 }, '', location.href); x.pushed = true; } catch {} });
}
function cutTo(i){ extra = []; depth = Math.min(depth, i); stack.length = depth + 1; stepBack(); }
// an extra step (a sheet, an app's inner view): pushed now, or when a move on its way has landed
function pushExtra(undo){
  if (!booted) return false;
  const x = { undo, pushed: false }; extra.push(x);
  if (!popping) try { history.pushState({ moduBack: depth, addr: stack[depth], extra: extra.length }, '', location.href); x.pushed = true; } catch {}
  return true;
}
// an extra step taken away wherever it stands: the ones above it are put back after it (finish)
function dropExtraAt(i){
  if (i < 0 || i >= extra.length) return;
  const moved = extra.slice(i).some(x => x.pushed);
  for (const x of extra.slice(i + 1)) x.pushed = false;
  extra.splice(i, 1);
  if (moved) stepBack();
}
const lastExtra = test => { for (let i = extra.length - 1; i >= 0; i--) if (test(extra[i])) return i; return -1; };
// ctx.inner(on, undo): an app says, each time it draws, whether it stands in an inner view (外卖's 东西, an open letter);
// going in adds one entry (the system back calls undo, which brings the app back to its first view), coming out by
// itself takes the entry away
function innerStep(on, undo){
  const i = lastExtra(x => x.inner);
  if (on && i < 0){ pushExtra(() => undo()); extra[extra.length - 1].inner = true; }
  else if (!on && i >= 0) dropExtraAt(i);
}
function below(name){ for (let i = depth - 1; i >= 0; i--) if (baseOf(stack[i]) === name) return i; return -1; }
function navStep(from, name, addr, opts){
  if (opts.nav === 'pop'){ if (stack[depth] !== addr) hist('replace', addr); return; }   // history has moved already
  // the first screen of this load: an entry an earlier load of this tab left (a reload) is used again, never one more pushed
  if (!booted){ booted = true; const st = history.state; depth = st && typeof st.moduBack === 'number' ? st.moduBack : 0; stack = []; hist('replace', addr); return; }
  if (extra.length){ extra = []; stepBack(); }   // a sheet or an app's inner step on top goes with the screen she leaves
  if (name === 'home'){ stack[0] = addr; if (depth > 0) cutTo(0); else hist('replace', addr); return; }
  // the page let go of the screen first (switching person in an app, a call from 通话): the same app for someone else takes its place
  if (!from && baseOf(stack[depth]) === name){ hist('replace', addr); return; }
  if (opts.nav === 'replace' || name === 'lock' || from === 'lock' || from === name){ hist('replace', addr); return; }
  const i = below(name); if (i >= 0){ stack[i] = addr; cutTo(i); return; }
  // a 开发中 page is a dead end that takes no place on the way: its one button (先去聊天, 五子棋) takes its place, so back from
  // there never comes to it again and goes on to where she was before it (视频通话 → 先去聊天 → back was 聊天 ↔ 开发中)
  if (from === 'import' || from === 'call' || from === 'soon'){ hist('replace', addr); return; }
  hist('push', addr);
}
// a back button on a screen (data-go names where it leads when there is no way back), and an app's ctx.back(). The page
// shows the screen at once and lets history follow (stepBack), so a tap that comes before history has moved is not lost
const usable = a => a && (S.name || ['chats', 'home', 'settings', 'report'].includes(baseOf(a)));   // his screens are gone with him
function barBack(to = 'home'){
  let i = to === 'home' ? depth - 1 : below(to);
  if (to === 'home') while (i >= 0 && stack[i] && !usable(stack[i])) i--;
  if (i < 0){ go(to, { nav: 'replace' }); return; }
  if (!stack[i] && !popping){ history.go(i - depth - pushedExtras()); return; }   // an entry an earlier load left: history knows where it leads
  const addr = stack[i] || 'home'; cutTo(i); go(addr, { nav: 'pop' });
}
addEventListener('popstate', e => {
  if (popping){ landedAt(); return; }
  const k = lastExtra(x => x.pushed);
  if (k >= 0){ const [x] = extra.splice(k, 1); try { x.undo(); } catch(err){ console.error(err); } return; }   // a sheet, an app's inner step
  const st = e.state && typeof e.state.moduBack === 'number' ? e.state : null;
  const d = st ? st.moduBack : 0, addr = st ? st.addr : (location.hash.slice(1) || 'home');
  depth = d; stack.length = d + 1; stack[d] = addr; extra = [];
  if ($('scrim').classList.contains('open')) closeSheet();
  if (current === 'lock'){ lockTarget = addr; return; }   // locked: the keypad stays; behind it she has stepped back
  if (!usable(addr)){ if (d > 0) history.back(); else go('home'); return; }
  go(addr, { nav: 'pop' });
});
const NOBODY_OK = ['import', 'chats', 'lock', 'home', 'settings', 'soon', 'nobody', 'report'];
function go(name, opts = {}){
  if (name === 'avatar') name = 'body';   // an old 虚拟形象 address opens 身体
  // outside developer mode, 形象 / 视频通话 / 游戏 / 信箱 open the 开发中 page; the address keeps
  // what she asked for, so a reload comes back to the same page
  const asked = name, held = !DEV && BETA_SOON[name.replace(/@.*$/, '')];
  // with nobody open, the phone itself still works: lock, home, 聊天 (添加联系人), 搬家 and 设置. His chat is
  // 聊天 with 添加联系人, as before; any other screen that is his (记忆, 身体, 美化, his apps) says in one line that nobody is
  // here yet and leads to 搬家
  if (!held && !S.name && name === 'chat') name = 'chats';
  else if (!held && !S.name && !NOBODY_OK.includes(name)) name = 'nobody';
  if (held){ if (current !== 'soon') soonFrom = current && current !== 'lock' ? (location.hash.slice(1) || current) : 'home'; soonKey = held; name = 'soon'; }
  else if (name === 'soon') name = 'home';   // a bare #soon (no page named): home, never an empty 开发中 page
  // 'app:<id>@<contact id>' (the address of a contact-scoped app) or go('app:<id>', { contact })
  const route = /^app:([a-z][a-z0-9-]*)(?:@([A-Za-z0-9_-]+))?$/.exec(name);
  if (route){
    name = 'app:' + route[1];
    const a = A.get(route[1]);
    if (a && a.status === 'ready' && a.scope === 'contact' && !forApp(a, opts.contact || route[2] || '', opts)) return;
  }
  // 视频通话 for someone (the 通话 app's 联系人 / 最近通话): he is opened first, then called
  if (name === 'call' && opts.contact && opts.contact !== M.currentId && M.contacts.some(c => c.id === opts.contact)) { callFor(opts.contact); return; }
  if (current === 'call' && name !== 'call') endCall();
  if (current === 'body' && name !== 'body') leaveBody();
  if (current.startsWith('app:') && name !== current) closeApp(current.slice(4));
  const app = name.startsWith('app:') && A.get(name.slice(4));
  if (name.startsWith('app:') && !(app && app.status === 'ready')) name = 'home';
  if (app) appOpts = Object.assign({ action:'', from:'' }, opts);
  const sid = app ? appScreen(app.id).id : 's-' + name;
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== sid;
  const from = current;
  current = name;
  if (typeof musicTick === 'function') musicTick(name === 'home');
  $('phone').toggleAttribute('data-on-wall', ON_WALL.includes(name) || name === 'call');
  if (name === 'lock') renderLock();
  if (name === 'home') renderHome();
  if (name === 'chats') renderChats();
  if (name === 'import') { $('impBack').hidden = !M.contacts.length; showFirstRun(); }
  if (name === 'chat') { renderChat(true); setTimeout(chatPin, 0); }
  if (name === 'memory') renderMemory();
  if (name === 'settings') { renderSettings(); if (window.ModuScheduler) ModuScheduler.render(); }
  if (name === 'beauty') renderBeauty();
  if (name === 'voice') renderVoice();
  if (name === 'body') renderBody();
  if (name === 'call') startCall();
  if (name === 'soon') renderSoon();
  if (app) mountApp(app);
  // a contact-scoped app's address names him too (#app:<id>@<contact id>), so a reload comes back to the same person
  const addr = held ? asked : app && app.scope === 'contact' && M.currentId ? name + '@' + M.currentId : name;
  navStep(from, name, addr, opts);
  // the first screen appears at once; later ones slide in
  if (!$('phone').classList.contains('ready')) setTimeout(() => $('phone').classList.add('ready'), 50);
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); if (g.classList.contains('back')) barBack(g.dataset.go); else go(g.dataset.go); return; }
  const s = e.target.closest('[data-soon]'); if (s) { e.preventDefault(); soonCard(s.dataset.soon); return; }
  const ap = e.target.closest('[data-app]'); if (ap) { e.preventDefault(); go('app:' + ap.dataset.app); return; }
  const p = e.target.closest('[data-pick]'); if (p) { e.preventDefault(); pick(p.dataset.pick); }
});
// the island locks the phone, like a side button (with the passcode on, it is asked again)
$('island').onclick = () => { if (current === 'lock') return; Lk.markLocked(); lockTarget = current === 'import' ? 'home' : current; go('lock'); };

// what the page gives an app: to mount(el, ctx), and to card(msg, ctx) / cardTap(msg, ctx)
// ctx.drafts: what she half-typed in an app, per companion and per field (drafts.js)
// ctx.contact (the companion it is for: { id, name, avatar }, read-only, fixed for the mount) and
// ctx.mine (her phone's records: the core's myRecords); for a mount also ctx.session, ctx.action, ctx.withChip
function contactNow(){
  const c = M.current();
  if (c) return Object.freeze({ id: c.id, name: c.name || S.name, avatar: c.avatar || '' });
  return S.name ? Object.freeze({ id: M.currentId || '', name: S.name, avatar: S.avatarURL || '' }) : null;
}
// her store is handed on as it is (its calls are awaited where they are made, in the app)
const herStore = () => M.myRecords;
function appCtx(){ return { core: M, T, go, toast, sheet, closeSheet, back: () => barBack('home'), inner: innerStep, drafts: D, contact: contactNow(), mine: herStore() }; }

// ---------- app sessions and contact-scoped apps ----------
// ctx.session.begin({ title }) → s: s.turn(told, opts) (the core's turn, his words never into the chat),
// s.log({ who, what, line, title?, detail? }), s.hold(line) (what his chat
// turns see while it is open: the activity block), s.end({ card }) (closes it; card { line (or mes), id?,
// type?, title? } adds one neutral grey line to the chat). The page ends every session a mount began
// when the app is closed, whichever way she leaves (back, home bar, switching person), so the
// app's own unmount may call s.end({ card }) first and nothing is ever left open.
let appOpts = { action:'', from:'' };
const appSessions = new Map();   // app id → Set of the sessions its mount began
function newSession(appId, o = {}, key = appId){   // key: whose set it is in (the call screen's call is not the 通话 app's mount)
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title = String(o.title || '').slice(0, 20);
  const set = appSessions.get(key) || new Set(); appSessions.set(key, set);
  let open = true, ended = null;
  const ready = (async () => await M.beginSession({ app: appId, title, id }))().catch(e => { console.error(e); return null; });
  const s = {
    id, app: appId, title, contact: M.currentId || '', ready,
    get open(){ return open; },
    turn: async (told, opts) => await M.turn(told, Object.assign({ app: appId }, opts)),
    async log(e = {}){ await ready; return await M.logEvent(Object.assign({ title: title || undefined }, e, { app: appId, session: id })); },
    async hold(line){ await ready; return open ? await M.holdSession(id, line) : null; },
    end(eo = {}){
      if (ended) return ended;
      open = false; set.delete(s);
      ended = (async () => { await ready; return await M.endSession(id, { card: (eo && eo.card) || null }); })().catch(e => { console.error(e); return { session:null, card:null }; });
      return ended;
    },
  };
  set.add(s);
  return s;
}
function mountApp(app){
  closeApp(app.id);
  const el = appScreen(app.id), ctx = Object.assign(appCtx(), {
    session: { begin: o => newSession(app.id, o) },
    action: String(appOpts.action || ''), from: String(appOpts.from || ''),
    withChip: () => withChip(app),
  });
  A.open(app.id, el, ctx);
  // a contact-scoped app's header shows his face and 和 <name>; a tap switches person (ending the session first)
  if (app.scope === 'contact' && !el.querySelector('[data-with]')){ const bar = el.querySelector('.bar'); if (bar) bar.insertAdjacentHTML('beforeend', withChip(app)); }
}
// → a Promise that settles when every session of that mount has ended (its card, if any, is in the chat)
function closeApp(id){
  const set = appSessions.get(id), all = set ? [...set] : [];
  A.close(id);   // the app's own unmount runs first, so it can end its session with a card
  appSessions.delete(id);
  return Promise.all(all.map(s => s.end()));
}
function withChip(app){
  const c = contactNow(); if (!c) return '';
  return `<button class="withchip" type="button" data-with="${esc(app.id)}" aria-label="${esc(T('apps.with.switch'))}"><span class="av xs"${c.avatar ? ` style="background-image:url(&quot;${esc(c.avatar)}&quot;)"` : ''}></span><span class="wn">${esc(T('apps.with', { name: c.name }))}</span></button>`;
}
// a contact-scoped app opened for someone: → true to open it now (he is the one open); otherwise this
// opens him first, or shows the picker (more than one companion, none named), and returns false
function forApp(a, want, opts){
  if (!want){
    if (M.contacts.length > 1 && !opts.picked) { pickContact(a, opts); return false; }
    return true;
  }
  if (want === M.currentId) return true;
  if (!M.contacts.some(c => c.id === want)) return true;   // not one of hers (an old address): the one open now
  switchFor(a, want, opts);
  return false;
}
async function switchFor(a, id, opts){
  // switching person ends the session first (its summary card goes into the chat of the one she was with)
  if (current === 'app:' + a.id) { const ending = closeApp(a.id); current = ''; await ending; }
  let ok = false;
  try { ok = await M.openContact(id); } catch {}
  if (!ok) { toast(T('import.toast.notopened')); if (!current) go('home'); return; }
  go('app:' + a.id, Object.assign({}, opts, { contact: M.currentId }));
}
function pickContact(a, opts = {}){
  const list = M.contacts;
  sheet(`<h3></h3><div class="opts contactpick">${list.map((c, i) => `<button data-who="${i}"><span class="pk"><span class="av xs"${c.avatar ? ` style="background-image:url(&quot;${esc(c.avatar)}&quot;)"` : ''}></span>${esc(c.name || '')}</span>${c.id === M.currentId ? `<span class="tag">${esc(T('apps.pick.now'))}</span>` : ''}</button>`).join('')}</div><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('h3').textContent = T('apps.pick.title');
    el.querySelectorAll('[data-who]').forEach(b => b.onclick = () => {
      const c = list[Number(b.dataset.who)]; closeSheet(); if (!c) return;
      if (current === 'app:' + a.id && c.id === M.currentId) return;   // the one she is already with
      go('app:' + a.id, Object.assign({}, opts, { contact: c.id, picked: true }));
    });
  });
}
document.addEventListener('click', e => {
  const w = e.target.closest('[data-with]'); if (!w) return;
  e.preventDefault(); const a = A.get(w.dataset.with); if (a) pickContact(a, appOpts);
});
// An app may keep watch while it is closed. watch(ctx) is called once, when the page is up, with
// the mount ctx plus badge(n) (a count on its tile; 0 = none) and notify(text, { tag }) (the phone's own notice;
// while the page is out of sight, the system notification instead, but only if she already allowed it for this
// page: Modu never asks for it).
const badges = new Map(), watched = new Set();
function drawBadge(id){
  const t = document.querySelector(`#soonGrid [data-app="${id}"]`), n = badges.get(id) || 0; if (!t) return;
  let b = t.querySelector('.badge'); if (!b) { b = document.createElement('b'); b.className = 'badge'; t.appendChild(b); }
  b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n;
}
function setBadge(id, n){ n = Math.max(0, Math.floor(Number(n) || 0)); if ((badges.get(id) || 0) === n && document.querySelector(`#soonGrid [data-app="${id}"] .badge`)) return; badges.set(id, n); drawBadge(id); }
function notify(text, o = {}){
  if (window.ModuScheduler && ModuScheduler.hold && ModuScheduler.hold(text, o, notify)) return;   // held through her quiet hours
  if (document.visibilityState !== 'visible'){
    try { if ('Notification' in window && Notification.permission === 'granted') { new Notification(S.name || 'Modu', { body: text, tag: o.tag || undefined, icon: 'brand/modu-icon-192.png' }); return; } } catch {}
  }
  toast(text);
}
function watchApps(){
  for (const a of A.list()) if (a.status === 'ready' && typeof a.watch === 'function' && !watched.has(a.id)){
    watched.add(a.id);
    try { a.watch(Object.assign(appCtx(), { badge: n => setBadge(a.id, n), notify })); } catch(e){ console.error(`app ${a.id}:`, e); }
  }
}

// ---------- small shared bits ----------
function toast(t){ const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1800); }
// a sheet slides up under her finger, so the second tap of a fast double tap (on 开始) would land on whatever
// button is passing. Every sheet takes no tap for SHEET_GUARD ms after it opens (a tap that began then is dropped whole);
// a button that cannot be undone (data-danger: 替换, 删除) takes only a tap that began on it (or a keyboard / screen-reader
// press, which has no pointer), and is never put where the tap that opened the sheet was. Only her own taps are held (isTrusted): a page's own .click() goes through.
const SHEET_GUARD = 350;
let sheetAt = -1e9, sheetDown = null, downEarly = false, lastTap = null;
const sheetFresh = () => performance.now() - sheetAt < SHEET_GUARD;
document.addEventListener('pointerdown', e => { if (e.isTrusted) lastTap = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
for (const t of ['pointerdown', 'mousedown', 'touchstart']) $('scrim').addEventListener(t, e => {
  if (!e.isTrusted) return;
  if (sheetFresh()){ if (t === 'pointerdown'){ downEarly = true; sheetDown = null; } e.stopPropagation(); return; }
  if (t === 'pointerdown'){ downEarly = false; sheetDown = e.target; }
}, { capture: true, passive: true });
$('scrim').addEventListener('click', e => {
  const early = downEarly; downEarly = false;
  if (!e.isTrusted) return;
  const danger = e.target.closest && e.target.closest('[data-danger]');
  // after the guard, a click with no pointer (e.detail 0: Enter / Space, a screen reader) is her own deliberate press
  if (sheetFresh() || early || (danger && e.detail !== 0 && !(sheetDown && danger.contains(sheetDown)))){ e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
// the danger button is moved off the spot of the opening tap (above the other buttons, else below them): measured where the
// sheet will stop, not where it is in its slide
function dangerAway(el){
  const tap = lastTap && performance.now() - lastTap.t < 1500 ? lastTap : null;
  if (!tap) return;
  const dy = (() => { try { return new DOMMatrix(getComputedStyle(el).transform).m42 || 0; } catch { return 0; } })();
  for (const b of el.querySelectorAll('[data-danger]')){
    const under = () => { const r = b.getBoundingClientRect(); return tap.x >= r.left - 8 && tap.x <= r.right + 8 && tap.y >= r.top - dy - 24 && tap.y <= r.bottom - dy + 24; };
    if (!under()) continue;
    const others = [...el.querySelectorAll('button:not([data-danger])')].filter(x => x.parentNode === b.parentNode);
    if (others.length){ others[0].before(b); if (!under()) continue; others[others.length - 1].after(b); if (!under()) continue; }
    b.style.marginTop = '64px';
  }
}
function sheet(html, onReady){
  if (!$('scrim').classList.contains('open')) pushExtra(sheetUndo);   // the system back closes the sheet only
  $('sheet').innerHTML = html; $('scrim').classList.add('open');
  sheetAt = performance.now(); sheetDown = null; downEarly = false;
  if (onReady) onReady($('sheet'));
  dangerAway($('sheet'));
}
// a sheet nobody asked for just now (the keep-him line, the default char's question) never replaces an open
// one: it waits until that one is closed
const sheetQueue = [];
function sheetLater(html, onReady){ sheetQueue.push([html, onReady]); nextSheet(); }
function nextSheet(){ if (!sheetQueue.length || $('scrim').classList.contains('open')) return; const [h, f] = sheetQueue.shift(); sheet(h, f); }
function sheetUndo(){ $('scrim').classList.remove('open'); if (sheetQueue.length) setTimeout(nextSheet, 260); }
function closeSheet(){ dropExtraAt(lastExtra(x => x.undo === sheetUndo)); sheetUndo(); }   // its history entry goes too, wherever it stands
$('scrim').addEventListener('click', e => { if (e.target === $('scrim') || e.target.closest('[data-close]')) closeSheet(); });
function esc(s){ return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function soonCard(k){
  if (SOON_PAGE[k] && BETA_SOON['app:' + k]) { go('app:' + k); return; }   // a held app's tile opens its 开发中 page
  if (!SOON_ICON[k]) return;
  sheet(`<h3><svg class="ic"><use href="#${SOON_ICON[k]}"/></svg>${esc(T('soon.' + k + '.title'))}<span class="tag">${esc(T('tag.soon'))}</span></h3><p>${esc(T('soon.' + k + '.text'))}</p><button class="btn" data-close>${esc(T('ok'))}</button>`);
}
// the 开发中 page: the thing's name and icon, 这个功能还在开发中, one line on what it will be, and
// (for 游戏 and 视频通话) one button to what she can do now (五子棋, the chat)
function renderSoon(){
  const p = SOON_PAGE[soonKey] || {}, name = S.name || '';
  $('soonTitle').textContent = T('soon.page.' + soonKey + '.title');
  $('soonIcon').setAttribute('href', '#' + (p.icon || 'i-dots'));
  $('soonText').textContent = T('soon.page.' + soonKey, { name });
  $('soonGo').hidden = !p.go;
  if (p.go){ $('soonGo').textContent = T('soon.page.' + soonKey + '.go', { name }); $('soonGo').onclick = () => go(p.go); }
  $('s-soon').dataset.what = soonKey;
  // 信箱: when they have letters, one line that every one is kept (they are in his folder; the app is only held)
  $('soonKept').hidden = true;
  if (soonKey === 'mail') Promise.resolve().then(() => M.records.list('letter')).then(l => {   // (a remote core's records are calls: never read as a value)
    if (current !== 'soon' || soonKey !== 'mail' || !(Array.isArray(l) && l.some(r => r && r.text))) return;
    $('soonKept').textContent = T('soon.page.mail.kept'); $('soonKept').hidden = false;
  }).catch(() => {});   // not data-soon: that is a 开发中 tile's tap
}
$('soonBack').onclick = () => go(soonFrom && soonFrom !== 'soon' ? soonFrom : 'home');
// One sheet with choices; returns via cb(value).
function choose(title, items, value, cb){
  sheet(`<h3>${esc(title)}</h3><div class="opts">${items.map(([v, label, dim]) => `<button data-v="${esc(v)}" class="${v === value ? 'on' : ''}" ${dim ? 'disabled style="opacity:.45"' : ''}>${esc(label)}</button>`).join('')}</div><button class="btn2" data-close>${esc(T('cancel'))}</button>`,
    el => el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { closeSheet(); cb(b.dataset.v); }));
}
const WEEK = ['周日','周一','周二','周三','周四','周五','周六'];
const pad = n => String(n).padStart(2,'0');
function hm(d){ return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function md(d){ return `${d.getMonth()+1}月${d.getDate()}日`; }
function iso(d){ return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function stampText(d){
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return hm(d);
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return '昨天 ' + hm(d);
  return (d.getFullYear() === now.getFullYear() ? '' : d.getFullYear() + '年') + md(d) + ' ' + hm(d);
}
function dayText(isoDay){ const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDay || ''); if (!m) return ''; return `${Number(m[2])}月${Number(m[3])}日`; }
function plain(t){ return t.replace(/\*([^*]+)\*/g, '').replace(/\s+/g, ' ').trim() || t; }
// a preview (lock screen, home, chat list) shows his photo tag as [照片], never the tag's raw text
const preview = t => plain(M.photoTags ? M.photoTags(t, T('chat.photo')).text : t);
function setAvatars(){
  for (const el of document.querySelectorAll('[data-av]')) el.style.backgroundImage = S.avatarURL ? `url("${S.avatarURL}")` : '';
  for (const el of document.querySelectorAll('[data-name]')) el.textContent = S.name;
}
function lastHis(){ return [...S.msgs].reverse().find(m => !m.is_user && !cardKind(m)); }
function greeting(h){ return T(h < 5 ? 'greet.night' : h < 11 ? 'greet.morning' : h < 13 ? 'greet.noon' : h < 18 ? 'greet.afternoon' : h < 23 ? 'greet.evening' : 'greet.night'); }

// ---------- clock ----------
// ?at=15:20 pins the clock (for screenshots); otherwise the phone's own time
if (/^\d{1,2}:\d{2}$/.test(qs.get('at') || '')) { const [h, m] = qs.get('at').split(':').map(Number); M.setClock(() => { const d = new Date(); d.setHours(h, m, 0, 0); return d; }); }
// ?at=2026-11-02T12:00:05 (for tests): the clock starts at that moment (her local time) and runs on from there, so a
// test that reloads the page keeps one day whatever the hour it runs at (it passes the time it has reached each load).
// Only with ?demo or ?shot (a test's page): a real page load never writes her data under a date years off
else if ((DEMO || qs.has('shot')) && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(qs.get('at') || '')) { const t0 = +new Date(qs.get('at')), base = Date.now(); if (t0) M.setClock(() => new Date(t0 + (Date.now() - base))); }
function tick(){
  const d = M.now();
  $('sbTime').textContent = hm(d); $('clock').textContent = hm(d); $('lkTime').textContent = hm(d);
  $('date').textContent = `${md(d)} ${WEEK[d.getDay()]}`;
  $('lkDate').textContent = `${md(d)} ${WEEK[d.getDay()]}`;
  $('greet').textContent = greeting(d.getHours());
  $('wxIcon').setAttribute('href', d.getHours() >= 6 && d.getHours() < 18 ? '#i-sun' : '#i-moon');
}
M.clock.on(tick); tick();   // the face moves with the one clock (app/core/clock.js), no timer of its own

// ---------- presence: 他在 / 睡着了 / 在忙, from the body seam (core.js presence) ----------
let replyComing = false;
function renderPresence(){
  // never 他在 while he cannot be reached (her last message did not get to him)
  // the labels come from his own state (presence({ own: true })), never from "a turn is running": sending shows
  // nothing; the chat's top bar says 对方正在输入… only while a reply of his is actually coming in (replyComing)
  const own = M.presence({ own: true }), p = unreachable() ? 'away' : own;
  $('presence').dataset.state = p; $('presenceText').textContent = T('presence.' + p);
  $('homePresence').textContent = T('presence.' + p);
  $('chatPresence').textContent = replyComing ? T('chat.typing') : T('presence.' + p);
}
function setReplyComing(on){ if (replyComing !== on){ replyComing = on; renderPresence(); } }
// every label, on every screen, on every beat: lock, home and chat header are one reading of presence at now()
M.clock.on(() => renderPresence());

// ---------- 锁屏 ----------
function renderLock(){
  setAvatars(); renderPresence();
  const last = lastHis();
  $('lkLine').textContent = last ? preview(hisLine(last.mes)) || T('chat.raw.empty', { name: S.name }) : '';   // cleaned as his bubbles; nothing left: the chat's grey words
  const d = last && M.msgDate(last); $('lkWhen').textContent = d ? stampText(d) : '';
  $('lkNote').hidden = !last;
  $('presence').hidden = !S.name;
  showCode(qs.get('lock') === '1' && needCode());
}
// 锁屏密码 (lock.js). Cosmetic: it makes Modu open like a phone; nothing is encrypted.
// Asked once per visit when it is on; never in the demo or in screenshots (?shot=1), unless ?lock=1.
const Lk = window.ModuLock;
let lockTarget = '', code = '';
function needCode(){ return Lk.on() && !Lk.unlocked() && (qs.get('lock') === '1' || (!DEMO && !qs.has('shot'))); }
function unlock(){ const t = lockTarget && lockTarget !== 'lock' && lockTarget !== 'import' ? lockTarget : 'home'; lockTarget = ''; showCode(false); go(t); }
function showCode(on){
  code = ''; drawCode();
  $('lkCode').hidden = !on; $('lk').hidden = on;
  $('lkAsk').textContent = T('lock.code.ask');
  $('lkFirst').hidden = !Lk.isDefault(); $('lkForgot').hidden = Lk.isDefault();
}
function drawCode(){ $('lkDots').querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < code.length)); }
function keyIn(k){
  if (k === 'del') { code = code.slice(0, -1); drawCode(); return; }
  if (code.length >= Lk.LEN) return;
  code += k; drawCode();
  if (code.length < Lk.LEN) return;
  if (Lk.check(code)) { Lk.markUnlocked(); setTimeout(unlock, 120); return; }
  // wrong: the dots shake and empty; no lockout
  const dots = $('lkDots'); dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
  $('lkAsk').textContent = T('lock.code.wrong');
  setTimeout(() => { code = ''; drawCode(); }, 380);
}
// back after a while without a reload: the phone asks again, and opens where she was (lock.js AWAY)
document.addEventListener('visibilitychange', () => { if (!document.hidden && current && current !== 'lock' && needCode()) { lockTarget = current; go('lock'); } });
$('lkKeys').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) keyIn(b.dataset.k); });
$('lkCancel').onclick = () => showCode(false);
// 忘记密码. The lock is a phone's look, not a safe (lock.js), so a forgotten code never shuts her out of Modu: the
// sheet says so, and puts the first code back behind a deliberate step: a press held for FORGOT_HOLD ms while the button
// fills (one let go early, or a finger slid off, does nothing; a tap that began while the sheet was opening never reaches it,
// SHEET_GUARD). Any finished press (a tap, a keyboard, VoiceOver / TalkBack, which send a click after a short down / up) only
// asks again (再按一次); a second press, at least FORGOT_GAP and at most FORGOT_WAIT ms later, does it, so a fast double tap
// cannot (and a page's own single .click() never can).
// Then she is let in, as with her code. Nothing else changes: his chats, memories and settings stay as they are.
const FORGOT_HOLD = 1500, FORGOT_GAP = 500, FORGOT_WAIT = 5000;
$('lkForgot').onclick = () => sheet(`<h3>${esc(T('lock.forgot.title'))}</h3><p>${esc(T('lock.forgot.text'))}</p>
  <button class="btn hold" id="lkReset" data-danger aria-describedby="lkHow"><i></i><span>${esc(T('lock.forgot.hold'))}</span></button>
  <div class="foot" id="lkHow" style="text-align:center;margin:8px 0 6px">${esc(T('lock.forgot.how'))}</div>
  <button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
  const b = el.querySelector('#lkReset');
  let t = 0, armedAt = 0;
  const stop = () => { clearTimeout(t); t = 0; b.classList.remove('filling'); };
  const done = () => {
    stop(); if (!b.isConnected || !$('scrim').classList.contains('open')) return;
    Lk.reset(); Lk.markUnlocked(); closeSheet(); toast(T('lock.forgot.done')); setTimeout(unlock, 120);
  };
  b.addEventListener('pointerdown', e => { if (e.button > 0) return; stop(); void b.offsetWidth; b.classList.add('filling'); t = setTimeout(done, FORGOT_HOLD); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { if (t) stop(); });
  // a touch stays with the button it began on (pointer capture), so sliding off is measured, not left to pointerleave
  b.addEventListener('pointermove', e => { if (!t) return; const r = b.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) stop(); });
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('click', () => {
    const now = performance.now(), since = now - armedAt;
    if (armedAt && since >= FORGOT_GAP && since <= FORGOT_WAIT){ done(); return; }
    if (armedAt && since < FORGOT_GAP) return;   // the second tap of a fast double tap: still only asked
    armedAt = now; b.querySelector('span').textContent = T('lock.forgot.again');
  });
});
document.addEventListener('keydown', e => { if (current !== 'lock' || $('lkCode').hidden || $('scrim').classList.contains('open')) return; if (/^\d$/.test(e.key)) keyIn(e.key); else if (e.key === 'Backspace') keyIn('del'); else if (e.key === 'Escape') showCode(false); });
// unlock: a tap, or a swipe up; with the passcode on, the keypad comes first
// A swipe counts as soon as the finger has gone up far enough, not when it lifts: Safari and via浏览器 can take the
// gesture for themselves mid-way, and then the page hears pointercancel and never pointerup. Touch events are heard too (the
// browser is told to leave the gesture alone), and the first of the two to arrive decides; y0 cleared means it is decided.
// The tap that opens the keypad must not also type, and the tap that opens the phone (passcode off) must not also open
// what is under it on home: the page changes on the finger's lift, and the click the browser sends after that lift lands
// on whatever is now under the finger. Only that one click is caught: when a finger or pen (never a mouse) lifted to open,
// a click within 700 ms at the same spot (12 px) that lands on a key (or, opening the phone, on a screen but the lock).
// The next press (pointerdown) or key (keydown) ends the catch. Any other click (her next tap, a screen reader's, the
// page's own, a click somewhere else) goes on as ever.
let lkEat = null, lkWhere = null;
const lkDone = () => { lkEat = null; };
addEventListener('pointerdown', lkDone, true);
addEventListener('keydown', lkDone, true);
addEventListener('click', e => {
  const g = lkEat; if (!g || !lkWhere) return;
  if (performance.now() - g.t > 700){ lkEat = null; return; }
  if (Math.abs(e.clientX - g.x) > 12 || Math.abs(e.clientY - g.y) > 12) return;
  if (!(e.target && e.target.closest && lkWhere(e.target))) return;
  lkEat = null; e.stopPropagation(); e.preventDefault();
}, true);
(() => {
  const lk = $('lk'); let y0 = null;
  // lift: { x, y } where a finger or pen lifted to open, or null (a mouse, a swipe that opened mid-way)
  const open = lift => { y0 = null; lkEat = null;
    if (lift) lkEat = { t: performance.now(), x: lift.x, y: lift.y };
    if (needCode()){ lkWhere = t => !!t.closest('#lkKeys'); showCode(true); }
    else { lkWhere = t => !!t.closest('.screen') && !t.closest('#s-lock'); unlock(); } };
  const down = y => { y0 = y; };
  const moved = y => { if (y0 !== null && y0 - y > 40) open(null); };
  const up = (y, lift) => { if (y0 === null) return; const dy = y0 - y; y0 = null; if (dy > 40 || Math.abs(dy) < 8) open(lift); };
  const finger = e => e.pointerType === 'touch' || e.pointerType === 'pen';
  lk.addEventListener('pointerdown', e => down(e.clientY));
  lk.addEventListener('pointermove', e => moved(e.clientY));
  lk.addEventListener('pointerup', e => up(e.clientY, finger(e) ? { x: e.clientX, y: e.clientY } : null));
  lk.addEventListener('touchstart', e => down(e.touches[0].clientY), { passive: true });
  lk.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); moved(e.touches[0].clientY); }, { passive: false });
  lk.addEventListener('touchend', e => { const t = e.changedTouches[0]; up(t.clientY, { x: t.clientX, y: t.clientY }); });
})();

// ---------- 搬家 ----------
// the chips under the drop box: a tap on c.ai or 酒馆 shows how to bring him from there (the note under them)
const HOW = { cai: 'import.caiapp.how', st: 'import.st.how' };
function pickSource(c){
  if (!c || !HOW[c.dataset.src]) return;
  for (const x of document.querySelectorAll('#s-import .src [data-src]')) x.setAttribute('aria-pressed', String(x === c));
  $('impHow').dataset.t = HOW[c.dataset.src]; $('impHow').textContent = T(HOW[c.dataset.src]);
}
document.querySelector('#s-import .src').addEventListener('click', e => pickSource(e.target.closest('[data-src]')));
document.querySelector('#s-import .src').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickSource(e.target.closest('[data-src]')); } });
let staged = null;
const drop = $('drop');
['dragenter','dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave','drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => takeFiles([...e.dataTransfer.files]));
$('files').onchange = e => { takeFiles([...e.target.files]); e.target.value = ''; };
let pending = [];
// the files may arrive together or one at a time, and are kept by name: two pictures or two chats are both kept, and the
// core takes the png that has a card and asks which card / chat when there are two. A new card after a card starts
// afresh, so one companion's regex or 世界书 never moves in with another. Picks run one after another.
let taking = Promise.resolve();
// her choice in the 用哪一份 / 搬哪一个 picker ({ card | chat: file }); every file stays picked, so she can
// change it (换一个 opens the list again)
let chosen = {}, pickOpen = false;
function takeFiles(files){ taking = taking.then(() => takeNow(files)).catch(e => console.error(e)); return taking; }
async function takeNow(files){
  if (!files.length) return;
  if (!pending.length){ delete chosen.opening; delete chosen.as; openSeen = ''; }   // a new pick: what she chose for the one before is not his
  const before = staged && staged.card && !staged.caiApp ? staged.card : null, names = new Set(files.map(f => f.name));
  for (const f of files){ pending = pending.filter(p => p.f.name !== f.name); pending.push({ kind: 'file:' + f.name, f }); }
  await restage();
  // a card of another companion in this pick: start afresh with this pick alone (read again only then, and only these files)
  const p = staged && staged.report && staged.report.pick;
  const other = before && p && (p.cards || []).some(c => names.has(c.file) && c.name !== before.name);
  if (other){ pending = pending.filter(q => names.has(q.f.name)); chosen = {}; await restage(); if (staged) note(T('import.fresh')); }
}
// stage what is pending. Nothing in it usable → say which file and why (never a raw error) and keep none of it; but a picture
// alone (a png with no card in it) is kept: the card or chat may come in the next pick and take it as his picture
const PICTURE_ONLY = new Set(['no-card', 'photo']);
async function restage(){
  note(''); offerBackup(null);
  const was = staged && staged.caiApp && staged.caiApp.choice;
  try {
    for (const k of Object.keys(chosen)) if (k !== 'opening' && k !== 'as' && !pending.some(p => p.f.name === chosen[k])) delete chosen[k];
    staged = await M.stageImport(pending.map(p => p.f), { pick: chosen });
    // the card she made in 新建一个 (st.made: its manifest says so, and 搬家 says 新建的 rather than 来自 酒馆)
    { const mine = pending.find(p => p.kind.startsWith('new:')); if (mine && staged.card && staged.report && staged.report.card && !staged.caiApp && staged.card.name === JSON.parse(await mine.f.text()).data.name){ staged.made = true; staged.source = 'Modu'; } }
    // more files of the same c.ai export (the picture after the chats): what she already chose stays
    if (staged.caiApp && was) staged = await M.chooseCaiChat(staged, was);
    // files a card folder brings, picked on their own with nobody open: say where they belong
    if (staged.report && staged.report.loose) note(T('import.addon.nobody'), true);
    const bk = ((staged.report && staged.report.failed) || []).find(x => x.why === 'backup');
    if (bk) offerBackup((pending.find(p => p.f.name === bk.file) || {}).f);
    showStaged(); applyWords();
  }
  catch(e){
    const list = e.failed || [{ file: e.file, why: e.code }];
    const bk = list.find(x => x.why === 'backup');
    const f = bk && (pending.find(p => p.f.name === bk.file) || {}).f;
    // a picture picked before a broken file stays too (e.pictures), for the card or chat that comes next
    const pics = new Set(e.pictures || []);
    const keep = pending.filter(p => pics.has(p.f.name) || list.some(x => x.file === p.f.name && x.why === 'no-card'));
    staged = null; pending = keep; showStaged();
    if (keep.length && list.every(x => PICTURE_ONLY.has(x.why))) { $('dropSub').textContent = T('import.drop.picture.ok'); note(T('import.picture.only')); }
    else { note(whyText(e), true); if (keep.length) $('dropSub').textContent = T('import.drop.picture.ok'); }
    offerBackup(f);
  }
}
// a refusal in her words: each file and why (words.txt import.why.*), or one plain line
const whyKey = code => 'import.why.' + String(code || '').replace(/-/g, '.');
function whyText(e){
  const list = e.failed && e.failed.length ? e.failed : e.code && WORDS[whyKey(e.code)] ? [{ file: e.file || '', why: e.code }] : null;
  return list ? list.map(x => x.said || T(whyKey(x.why), { file: x.file, max: x.max || 50 }) + doText(x.why)).concat(lateLines(e.kindLate)).join('\n') : T('import.error.read') + plainError(e);
}
// our own errors are plain Chinese; anything else (a browser's English) becomes one plain line
const plainError = e => /[\u4e00-\u9fff]/.test(String(e && e.message || '')) ? e.message : T('import.error.plain');
// a backup picked here is handed to 设置 → 导入备份 itself (its input and its own handler: the same restore, the
// same questions and clean-up), never a copy of it
let backupFile = null;
function offerBackup(f){ backupFile = f || null; $('impBackup').hidden = !backupFile; }
$('impBackup').onclick = () => {
  if (!backupFile || starting) return;
  if (DEMO) { toast(T('settings.import.demo')); return; }
  const t = new DataTransfer(); t.items.add(backupFile);
  $('importFile').files = t.files; $('importFile').dispatchEvent(new Event('change'));
  staged = null; pending = []; offerBackup(null); note(''); showStaged();
};
function note(t, err){ $('impNote').textContent = t; $('impNote').classList.toggle('err', !!err); $('impDiag').hidden = true; }
// what went wrong, as one line she can copy to us: no guess needed, and nothing of hers in it (core saveFailure)
const failLine = e => (M.saveFailure ? M.saveFailure(e) : String(e && e.name || ''));   // a core of her own may not have it
function copyLine(t){
  const told = () => toast(T('diag.copied'));
  try { navigator.clipboard.writeText(t).then(told, () => toast(T('diag.hold'))); } catch { toast(T('diag.hold')); }
}
$('impDiag').querySelector('button').onclick = () => copyLine($('impDiag').querySelector('span').textContent);
function showDiag(e){ const t = failLine(e); $('impDiag').querySelector('span').textContent = t; $('impDiag').hidden = !t; }
// a failure too long for a toast: what happened, the line to copy, and (o.remove) the way to take a dead row out
function problem(title, text, line, o = {}){
  (o.later ? sheetLater : sheet)(`<h3></h3><p></p>${line ? `<div class="diag"><span></span></div><button class="btn2" id="pbCopy">${esc(T('diag.copy'))}</button>` : ''}${o.remove ? `<button class="btn2" id="pbRemove">${esc(T('chats.delete'))}</button>` : ''}<button class="btn" data-close>${esc(T('ok'))}</button>`, el => {
    el.querySelector('h3').textContent = title; el.querySelector('p').textContent = text;
    if (line){ el.querySelector('.diag span').textContent = line; el.querySelector('#pbCopy').onclick = () => copyLine(line); }
    if (o.remove) el.querySelector('#pbRemove').onclick = () => { closeSheet(); setTimeout(o.remove, 300); };
  });
}
// his row would not open: the core's sentence and what the browser really said, never only 无法打开. Files that are gone
// can only be taken out of the list, and only by her
function cannotOpen(c, e){
  const why = /[\u4e00-\u9fff]/.test(e && e.message || '') ? e.message.replace('\u8fd9\u4e2a\u6587\u4ef6\u5939', '\u8fd9\u4e2a\u8054\u7cfb\u4eba') : T('import.toast.notopened');
  problem(T('open.fail.title', { name: c.name }), why, e && e.code !== 'files-missing' && e.code !== 'card-missing' ? failLine(e) : '', e && (e.code === 'files-missing' || e.code === 'card-missing') ? { remove: () => deleteSheet(c) } : {});
}
function showStaged(){
  const cai = staged && staged.caiApp;
  const has = !!(staged && (staged.card || staged.msgs.length || cai));
  const gotCard = staged && staged.card, gotChat = staged && staged.msgs.length;
  drop.classList.toggle('got', !!has);
  $('dropMain').textContent = has && !(gotCard && gotChat) ? T('import.drop.more') : T('import.drop');
  const gotMem = staged && staged.memory && staged.memory.length;
  const gotLore = staged && staged.report && staged.report.lore && staged.report.lore.length;
  const gotPic = staged && (staged.image || (cai && cai.pictures.length));
  $('dropSub').textContent = cai ? [T(cai.chats.length ? 'import.drop.caiapp.ok' : 'import.drop.caiapp.chat')].concat(gotPic ? [T('import.drop.picture.ok')] : []).join(' · ')
    : has ? [T(gotCard ? 'import.drop.card.ok' : 'import.drop.card'), T(gotChat ? 'import.drop.chat.ok' : 'import.drop.chat')].concat(gotLore ? [T('import.drop.lore.ok')] : [], gotMem ? [T('import.drop.memory.ok')] : []).join(' · ')
    : [T('import.drop.both')].concat(gotPic ? [T('import.drop.picture.ok')] : []).join(' · ');
  renderCaiPick(); renderPronPick(); renderManyPick(); renderOpenPick(); renderAsPick(); $('impName').hidden = true;
  $('start').textContent = T(starting ? 'import.saving' : 'import.start');   // a pick made while he moves in keeps 正在搬…
  $('impName').placeholder = T('import.name.type');
  // only files another module's kind took (stageImport.addKind: a 美化包 file): what it says came in, and its button
  const items = (staged && staged.report && staged.report.items) || [];
  if (!has && items.length && !(staged && staged.addOn)){
    $('dropSub').textContent = items.map(x => x.title || x.file).join(' · ');
    $('card').hidden = false; $('start').hidden = false; $('caiSwap').hidden = true;
    if (!starting) $('start').textContent = items[0].button || T('import.items.go');
    $('cardName').textContent = items.length === 1 ? (items[0].title || items[0].file) : T('import.items.n', { n: items.length });
    $('cardFrom').textContent = '';
    $('cardCount').textContent = itemLines(items).concat(failedLines(staged.report)).join('\n');
    $('cardAv').style.backgroundImage = '';
    return;
  }
  // no card or chat, only files a card folder brings: they go beside the open companion's card (never into it)
  const addOn = !has && staged && staged.addOn;
  if (addOn){
    $('dropSub').textContent = T('import.drop.addon', { name: S.name });
    $('card').hidden = false; $('start').hidden = false; $('caiSwap').hidden = true;
    $('start').textContent = T('import.addon.go', { name: S.name });
    $('cardName').textContent = S.name; $('cardFrom').textContent = '';
    $('cardCount').textContent = folderLines(staged.report.addOn, false).join('\n');
    $('cardAv').style.backgroundImage = S.avatarURL ? `url("${S.avatarURL}")` : '';
    return;
  }
  if (!has && staged && staged.report && (staged.report.unknown || []).length) note(T('import.unknown.only', { names: staged.report.unknown.join('、') }), true);
  // memories or a 世界书 picked with no card or chat: say what was read and what is still needed
  if (!has && staged && (gotMem || gotLore)){
    $('dropSub').textContent = [gotLore ? T('import.drop.lore.ok') : '', gotMem ? T('import.card.memory', { n: staged.memory.length }) : ''].filter(Boolean).join(' · ');
    note([T(S.name && S.card ? 'import.memory.alone.open' : 'import.memory.alone', { name: S.name })].concat(failedLines(staged.report)).join('\n'));
  } else if (!has && staged && staged.report && (staged.report.failed || []).length) note(failedLines(staged.report).join('\n'), true);
  else if (!has && staged && staged.image) note(T('import.picture.only'));   // a picture first: his card or chat may come next
  // a chat that never says his name: she gives one before he moves in (never "companion")
  const noName = has && !cai && !staged.name;
  $('impName').hidden = !noName; if (!noName) $('impName').value = '';
  const ready = has && !(cai && cai.needs.length) && !(noName && !$('impName').value.trim());
  $('card').hidden = !(has && (!cai || gotChat || gotCard)); $('start').hidden = !ready;
  $('caiSwap').hidden = !(cai && gotChat);
  // what the c.ai export left unused (a 酒馆 card picked with it) is said even before his card shows
  if (cai && $('card').hidden && failedLines(staged.report).length) note(failedLines(staged.report).join('\n'), true);
  if ($('card').hidden){ $('cardName').textContent = $('cardCount').textContent = $('cardFrom').textContent = ''; return; }   // no stale lines
  $('cardName').textContent = staged.name || $('impName').value.trim() || T('import.card.noname');
  $('cardCount').textContent = receipt(staged).join('\n');
  $('cardFrom').textContent = staged.sample ? T('import.card.from.sample') : staged.persona ? T('import.card.from.persona', { file: staged.persona.file }) : staged.made ? T('import.card.from.new') : T('import.card.from', { source: staged.source });
  $('cardAv').style.backgroundImage = staged.image ? `url("${URL.createObjectURL(staged.image)}")` : '';
}
// what 搬家 understood, one line each, before 开始聊天 (core's staged.report)
function longDay(ms, year){ const d = new Date(ms); return (year === false ? '' : d.getFullYear() + '年') + `${d.getMonth() + 1}月${d.getDate()}日`; }
function receipt(st){
  const r = st.report || {}, out = [];
  if (r.card) out.push(T('import.card.card'));
  // which parts of his card go into who he is here, and the opening he starts with
  if (r.card && Array.isArray(r.used)){
    const parts = r.used.filter(k => k !== 'first_mes' || !r.openings).map(k => T('import.part.' + k.replace(/_/g, '.')));
    if (r.cardLore) parts.push(T('import.part.lore', { n: r.cardLore }));
    if (parts.length) out.push(T('import.used', { parts: parts.join('、') }));
    if (!r.used.includes('description') && !r.used.includes('personality') && !r.cardLore) out.push(T('import.used.nopersona'));
  }
  if (r.openings){ const k = r.openings.list.findIndex(o => o.i === r.openings.taken); out.push(T('import.openings.line', { n: r.openings.n, k: k + 1 })); }
  const c = r.chat;
  if (c){
    let line = T('import.card.chat', { n: c.msgs });
    if (c.first && c.last) line += T('import.card.range', { from: longDay(c.first), to: longDay(c.last, new Date(c.first).getFullYear() !== new Date(c.last).getFullYear()) });
    out.push(line);
    const why = [];
    if (c.skipped && c.skipped.broken) why.push(T('import.skip.broken', { n: c.skipped.broken }));
    if (c.skipped && c.skipped.notMessage) why.push(T('import.skip.notmessage', { n: c.skipped.notMessage }));
    if (why.length) out.push(T('import.card.skipped', { n: (c.skipped.broken || 0) + (c.skipped.notMessage || 0), why: why.join('，') }));
    if (c.undated) out.push(T('import.card.undated', { n: c.undated }));
    if (c.future) out.push(T('import.card.future', { n: c.future }));
  } else if (st.msgs.length) out.push(T('import.card.chat', { n: st.msgs.length }));
  if (r.mismatch) out.push(T('import.mismatch.line', { chat: r.mismatch.chat, card: r.mismatch.card }));
  for (const b of r.lore || []) out.push(T('import.card.lore', { name: b.name, n: b.entries }));
  const mem = r.memory || { n: (st.memory || []).length, dated: 0 };
  if (mem.n) out.push(T('import.card.memory', { n: mem.n }) + (mem.dated ? T('import.card.memory.dated', { n: mem.dated }) : ''));
  // the c.ai app's export does not say who said what: say so (the swap is under the card)
  if (r.caiApp && r.caiApp.guessed) out.push(T(r.caiApp.swapped ? 'import.caiapp.swapped' : 'import.caiapp.guess'));
  if (r.caiApp && r.caiApp.user) out.push(T('import.caiapp.user'));
  // each file that came beside the card and what it became (counts only: no block, script or person names)
  out.push(...folderLines(r.folderParts, true));
  if (r.stateBad) out.push(T('import.state.bad', { n: r.stateBad }));
  // the parts of the card kept as they are but never run or used here (scripts, front-ends, links, the
  // author's notes, other openings), and files that were not recognised; or that everything was used
  // the other openings are chosen above when she can choose (r.openings), never "unused" then
  const u0 = r.unused, u = u0 && r.openings && u0.greetings ? Object.assign({}, u0, { greetings: 0, none: !(u0.script || u0.mvu || u0.html || u0.link || u0.sampling || u0.notes) }) : u0, unknown = r.unknown || [];
  if ((u && !u.none) || unknown.length){
    out.push(T('import.unused.title') + '：');
    if (u && u.script) out.push(T('import.unused.script', { n: u.script }));
    if (u && u.mvu) out.push(T('import.unused.mvu', { n: u.mvu }));
    if (u && u.html) out.push(T('import.unused.html', { n: u.html }));
    if (u && u.link) out.push(T('import.unused.link', { n: u.link }));
    if (u && u.sampling) out.push(T('import.unused.sampling'));
    if (u && u.notes) out.push(T('import.unused.notes'));
    if (u && u.greetings) out.push(T('import.unused.greetings', { n: u.greetings }));
    if (unknown.length) out.push(T('import.unused.files', { names: unknown.join('、') }));
    if (r.depthPrompt) out.push(T('import.unused.depth'));
  } else if (r.depthPrompt) out.push(T('import.unused.title') + '：', T('import.unused.depth'));   // never 都用上了 then
  else if (u && u.none) out.push(T('import.unused.none'));
  // a picture with no card in it (from 相册: the card is stripped), and each file that could not be used, and why
  if (r.photo) out.push(T('import.photo.nocard'));
  out.push(...itemLines(r.items), ...lateLines(r.kindLate));
  out.push(...failedLines(r));
  return out;
}
// a file another module's kind took: its title, then the lines that kind says came in
// a file another module's kind did not decide about in time: read as usual, and said (never silent)
const lateLines = late => (late || []).map(x => T('import.kind.late', { file: x.file }));
const itemLines = items => [].concat(...(items || []).map(x => [x.title || x.file].concat(x.lines || [])));
// a file an added kind refused carries its own sentence (said); the built-in refusals are worded here
// each with what to do next where words.txt has it (import.do.<code>): what happened alone leaves her stuck
const failedLines = r => ((r && r.failed) || []).map(x => x.said || T(whyKey(x.why), { file: x.file, max: x.max || 50 }) + doText(x.why));
const doText = code => { const k = 'import.do.' + String(code || '').replace(/-/g, '.'); return k in WORDS ? T(k) : ''; };
// her yes for the files an added kind took: each kind's apply; what each says back, or why it did not go in
async function applyKinds(st){
  if (!(st && st.items && st.items.length) || typeof M.stageImport.apply !== 'function') return [];   // a core of her own may not have the hook
  const res = await M.stageImport.apply(st);
  return res.map(x => x.ok ? (x.lines && x.lines.length ? x.lines.join('，') : T('import.items.done', { file: x.file })) : (x.said || T('import.items.failed', { file: x.file })));
}
// two cards or two chats in one pick: the one taken is marked; a tap on another takes that one instead
// (the others are put back out of the pick); every file stays picked; once she has chosen, the choice is shown with 换一个, which opens the list again
function renderManyPick(){
  const p = staged && staged.report && staged.report.pick, box = $('manyBtns');
  $('manyPick').hidden = !p; box.innerHTML = ''; if (!p) return;
  const cards = p.cards || [], chats = p.chats || [], kind = cards.length ? 'card' : 'chat';
  const taken = p.taken || (cards[0] || chats[0] || {}).file;
  const done = chosen[kind] === taken && !pickOpen;
  $('manyAsk').textContent = T(done ? 'import.pick.' + kind + '.done' : 'import.pick.' + kind);
  const list = cards.length ? cards.map(c => ({ file: c.file, b: c.name || c.file, s: c.file })) : chats.map(c => ({ file: c.file, b: c.file, s: T('import.pick.chat.n', { n: c.msgs }) }));
  for (const x of done ? list.filter(y => y.file === taken) : list){
    const b = document.createElement('button'); b.className = 'pick' + (x.file === taken ? ' on' : ''); b.dataset.file = x.file;
    b.innerHTML = '<b></b><small></small>'; b.querySelector('b').textContent = x.b; b.querySelector('small').textContent = x.s;
    b.onclick = () => { if (done) return; pickOpen = false; chosen = Object.assign({}, chosen, { [kind]: x.file }); if (kind === 'card') delete chosen.opening; if (x.file === taken) { renderManyPick(); return; } taking = taking.then(restage).catch(() => {}); };
    box.appendChild(b);
  }
  if (done){
    const b = document.createElement('button'); b.className = 'pick'; b.id = 'manyAgain'; b.textContent = T('import.pick.again');
    b.onclick = () => { pickOpen = true; renderManyPick(); };
    box.appendChild(b);
  }
}
// a card with several openings and no chat beside it: she picks the one he starts with (core: pick.opening); the others
// stay in the card as they came. The box is made here, beside the other pickers, the first time it is needed
function openPickBox(){
  let b = $('openPick'); if (b) return b;
  b = document.createElement('div'); b.className = 'caipick openpick'; b.id = 'openPick'; b.hidden = true;
  b.innerHTML = '<div class="gtitle" id="openAsk"></div><div class="picks" id="openBtns"></div><div class="note" id="openFoot"></div>';
  $('pronPick').before(b); return b;   // above 他 / 她 / TA: the first thing she is asked about this card
}
// bring an element to the top of 搬家's own scrolling box: only that box moves, never the page or the phone frame (an
// ancestor she cannot scroll back: scrollIntoView moved it, and his chat then opened shifted)
function scrollOwn(el){
  try {
    let sc = el.parentElement;
    while (sc && sc.id !== 's-import' && !(/(auto|scroll)/.test(getComputedStyle(sc).overflowY) && sc.scrollHeight > sc.clientHeight)) sc = sc.parentElement;
    if (!sc || !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) return;
    sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8;
  } catch {}
}
let openSeen = '';   // the card whose openings were last brought into view (once per card, not on every pick)
// an opening as she reads it on the button: no *action* marks, her name for {{user}}, his for {{char}}, one line
const openingText = (t, name) => String(t || '').replace(/\{\{char\}\}/gi, name || 'TA').replace(/\{\{user\}\}/gi, T('import.open.you')).replace(/[*_]+/g, '').replace(/\s+/g, ' ').trim();
function renderOpenPick(){
  const p = staged && !staged.caiApp && staged.report && staged.report.openings;
  const box = p ? openPickBox() : $('openPick'); if (!box) return;
  box.hidden = !p; const btns = $('openBtns'); btns.innerHTML = ''; if (!p) return;
  $('openAsk').textContent = T('import.open.ask', { n: p.n });
  $('openFoot').textContent = T('import.open.foot');
  p.list.forEach((o, k) => {
    const b = document.createElement('button'); b.className = 'pick' + (o.i === p.taken ? ' on' : ''); b.dataset.opening = o.i;
    b.setAttribute('aria-pressed', String(o.i === p.taken));
    // one line each, so all of them fit on a small phone at once: its number, then how it begins
    const t = openingText(o.text, staged.name);
    b.innerHTML = '<b></b>'; b.querySelector('b').textContent = T('import.open.n', { n: k + 1 }) + '  ' + (t.length > 60 ? t.slice(0, 60) + '…' : t);
    b.title = t;
    b.onclick = () => {
      if (o.i === p.taken || starting) return;
      // what she already answered (his pronoun) stays when the pick is read again
      const pron = staged && staged.pronoun && staged.pronoun.from === 'her' ? staged.pronoun.pronouns : '';
      chosen = Object.assign({}, chosen, { opening: o.i });
      taking = taking.then(restage).then(() => { if (pron && staged){ staged = M.answerPronoun(staged, pron); showStaged(); applyWords(); } }).catch(e => console.error(e));
    };
    btns.appendChild(b);
  });
  // a new card with openings: the question is brought into view (below the drop box it would sit under the fold)
  const key = (staged.report.pick && staged.report.pick.taken) || staged.name || '?';
  if (openSeen !== key){ openSeen = key; requestAnimationFrame(() => scrollOwn(box)); }
}
// a .txt or Word file picked with no card: 搬家 read it as his 人设 or as their memories, and she can say it is the other
function renderAsPick(){
  const list = (staged && staged.report && staged.report.asText) || [];
  let box = $('impAs');
  if (!list.length){ if (box) box.hidden = true; return; }
  if (!box){ box = document.createElement('div'); box.id = 'impAs'; (($('openPick') || $('manyPick'))).after(box); }
  box.hidden = false; box.innerHTML = '';
  for (const a of list){   // one switch per .txt / .docx she picked
    const b = document.createElement('button'); b.className = 'link'; b.dataset.file = a.file;
    const other = a.as === 'persona' ? 'memory' : 'persona';
    b.textContent = T('import.as.' + other, { file: a.file });
    b.onclick = () => { if (starting) return; chosen = Object.assign({}, chosen, { as: Object.assign({}, chosen.as, { [a.file]: other }) }); taking = taking.then(restage).catch(e => console.error(e)); };
    box.appendChild(b);
  }
}
$('impName').addEventListener('input', () => { if (!staged) return; $('start').hidden = !$('impName').value.trim(); $('cardName').textContent = $('impName').value.trim() || T('import.card.noname'); });
// one line per file of a card folder: what it became. With the card, its 世界书 already has its own line above.
// A preset picked later on its own is hers (its switches are in 设置), not the card's.
function folderLines(parts, withCard){
  // her pronoun note says which word; her params, how many hidden settings it brings and how many cannot be used
  // (counts only, never their names)
  const PW = { 'he/him': 'he', 'she/her': 'she', 'they/them': 'they' };
  return (parts || []).filter(p => !(withCard && p.kind === 'lore')).map(p => T('import.folder.' + p.kind + (!withCard && p.kind === 'preset' ? '.mine' : ''), { file: p.file, n: p.n, p: p.pronouns ? T('import.pronoun.' + PW[p.pronouns]) : '' }) +
    (p.kind === 'params' && p.state ? T('import.folder.params.state', { n: p.state }) : '') + (p.kind === 'params' && p.bad ? T('import.folder.params.bad', { n: p.bad }) : ''));
}
// 他 / 她 / TA, asked once when the card does not say; her answer is kept beside the card, never in it
function renderPronPick(){
  const p = staged && staged.report && staged.report.pronoun;
  $('pronPick').hidden = !(p && p.ask); if ($('pronPick').hidden) return;
  $('pronAsk').textContent = T('import.pronoun.ask', { name: staged.name || 'TA' });
  $('pronFoot').textContent = T('import.pronoun.foot', { name: staged.name || 'TA' });   // with his name, never a raw {name}
  const box = $('pronBtns'); box.innerHTML = '';
  for (const [v, w] of [['he/him', 'import.pronoun.he'], ['she/her', 'import.pronoun.she'], ['they/them', 'import.pronoun.they']]){
    const b = document.createElement('button'); b.className = 'pick' + (staged.pronoun && staged.pronoun.from === 'her' && staged.pronoun.pronouns === v ? ' on' : ''); b.dataset.pronoun = v;
    b.textContent = T(w); b.onclick = () => { staged = M.answerPronoun(staged, v); showStaged(); applyWords(); };   // the receipt says it at once
    box.appendChild(b);
  }
}
// the c.ai app's export: which chat is his, who he is, his picture (core's staged.caiApp)
function chatSpan(c){
  if (!c.first) return T('import.caiapp.chat.undated', { n: c.n });
  const y = new Date(c.first).getFullYear() !== new Date(c.last).getFullYear();
  return longDay(c.first) === longDay(c.last) ? T('import.caiapp.chat.one', { n: c.n, from: longDay(c.first) }) : T('import.caiapp.chat.row', { n: c.n, from: longDay(c.first), to: longDay(c.last, y) });
}
async function chooseCai(choice){
  if (!staged || !staged.caiApp) return;
  try { staged = await M.chooseCaiChat(staged, choice); note(''); showStaged(); }
  catch(e){ note(T('import.error.read') + plainError(e), true); }
}
function renderCaiPick(){
  const cai = staged && staged.caiApp;
  $('caiPick').hidden = !cai; if (!cai) return;
  const ch = cai.choice || {};
  const chats = $('caiChats'); chats.innerHTML = '';
  $('caiChatsT').hidden = !cai.chats.length;
  for (const c of cai.chats){
    const b = document.createElement('button'); b.className = 'pick' + (String(ch.chat) === String(c.id) ? ' on' : ''); b.dataset.chat = c.id;
    b.innerHTML = '<b></b><small></small>'; b.querySelector('b').textContent = c.firstLine || '…'; b.querySelector('small').textContent = chatSpan(c);
    b.onclick = () => chooseCai({ chat: c.id });
    chats.appendChild(b);
  }
  const who = $('caiWho'); who.innerHTML = '';
  cai.characters.forEach((c, i) => {
    const b = document.createElement('button'); b.className = 'pick' + (ch.character === i ? ' on' : ''); b.dataset.character = i;
    b.textContent = c.name; b.onclick = () => { $('caiName').value = ''; chooseCai({ character: i }); };
    who.appendChild(b);
  });
  who.hidden = !cai.characters.length;
  if (document.activeElement !== $('caiName')) $('caiName').value = ch.character == null ? (ch.name || '') : '';
  const pics = $('caiPics'); pics.innerHTML = '';
  $('caiPicsT').hidden = pics.hidden = cai.pictures.length < 2;
  if (cai.pictures.length > 1) cai.pictures.forEach((n, i) => {
    const b = document.createElement('button'); b.className = 'pthumb' + (ch.picture === i ? ' on' : ''); b.dataset.picture = i; b.setAttribute('aria-label', n);
    if (ch.picture === i && staged.image) b.style.backgroundImage = `url("${URL.createObjectURL(staged.image)}")`;
    b.onclick = () => chooseCai({ picture: i });
    pics.appendChild(b);
  });
}
let caiTyping = null;
$('caiName').addEventListener('input', () => { clearTimeout(caiTyping); caiTyping = setTimeout(() => chooseCai({ name: $('caiName').value }), 300); });
$('caiName').addEventListener('change', () => { clearTimeout(caiTyping); chooseCai({ name: $('caiName').value }); });
$('caiSwap').onclick = () => chooseCai({ swap: !(staged && staged.caiApp && staged.caiApp.choice.swap) });
let starting = false, movingName = '';   // a second tap while the first is still moving him in does nothing
// while he moves in the button says so and takes no tap; a big chat takes seconds on a phone
function moving(on){ const b = $('start'); b.disabled = on; if (on) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); if (on) b.textContent = T('import.saving'); }
$('start').onclick = () => startImport();
// the chat is someone else's than the card (周野's chat, 温叙's card): she says whether they move in together,
// only the card moves in (the chat is put out of this pick), or neither yet
function askMismatch(mm, o){
  sheet(`<h3></h3><p></p><button class="btn" id="mmBoth"></button><button class="btn2" id="mmCard">${esc(T('import.mismatch.card'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('h3').textContent = T('import.mismatch.title', { chat: mm.chat, card: mm.card });
    el.querySelector('p').textContent = T('import.mismatch.text', { chat: mm.chat, card: mm.card });
    el.querySelector('#mmBoth').textContent = T('import.mismatch.both');
    el.querySelector('#mmBoth').onclick = () => { closeSheet(); startImport(Object.assign({}, o, { joined: true })); };
    el.querySelector('#mmCard').onclick = () => {
      closeSheet();
      const chats = new Set([mm.file].concat(((staged && staged.report && staged.report.pick && staged.report.pick.chats) || []).map(c => c.file)));
      pending = pending.filter(q => !chats.has(q.f.name)); delete chosen.chat;
      taking = taking.then(restage).then(() => startImport(Object.assign({}, o, { joined: true }))).catch(e => console.error(e));
    };
  });
}
// a companion of the same name is already here: she says replace (he goes once the new one is in), keep both, or
// cancel, before anything is saved
function askTwin(twin, o = {}){
  // keeping both is the safe choice and the primary button; 替换 says it cannot be undone
  sheet(`<h3></h3><p></p><button class="btn" id="twinBoth">${esc(T('import.twin.both'))}</button><button class="btn2" id="twinNew" data-danger>${esc(T('import.twin.replace'))}</button><button class="btn2" id="twinCancel" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('h3').textContent = T('import.twin.title', { name: twin.name });
    // on her computer the old one only leaves the list (his folder stays, as 删除 says); on the phone he is gone
    const onDisk = twin.where === 'folder';
    el.querySelector('p').textContent = T(onDisk ? 'import.twin.text.folder' : 'import.twin.text', { name: twin.name });
    // which one goes: with two of that name she must see who she is agreeing to lose, as 聊天 shows him
    const same = M.contacts.filter(c => c.name === twin.name).length, said = twin.last ? preview(twin.last).split('\n').pop() : '';
    const who = document.createElement('p'); who.dataset.twinGoes = '';
    who.textContent = [T(same > 1 ? 'import.twin.goes.many' : 'import.twin.goes', { n: same }), twin.lastAt ? stampText(new Date(twin.lastAt)) : '', said].filter(Boolean).join(' · ');
    el.querySelector('p').after(who);
    el.querySelector('#twinNew').textContent = T(onDisk ? 'import.twin.replace.folder' : 'import.twin.replace');
    el.querySelector('#twinNew').onclick = () => { closeSheet(); startImport(Object.assign({}, o, { replace: twin })); };
    el.querySelector('#twinBoth').onclick = () => { closeSheet(); startImport(Object.assign({}, o, { both: true })); };
  });
}
async function startImport(o = {}){
  if (!staged || starting) return;
  if (!staged.name && $('impName').value.trim()) staged = Object.assign({}, staged, { name: $('impName').value.trim() });
  const addOn = !staged.card && !staged.msgs.length && staged.addOn;
  // only files another module's kind took: applied on this yes, nothing of a companion is saved
  if (!addOn && !staged.card && !staged.msgs.length && !staged.caiApp && staged.items && staged.items.length){
    starting = true; moving(true);
    const mine = staged;
    try {
      const said = await applyKinds(mine);
      if (staged === mine){ staged = null; pending = []; }
      moving(false); showStaged(); note(said.join('\n'));
    } finally { starting = false; moving(false); if (staged) showStaged(); }
    return;
  }
  const mm = !addOn && !o.joined && staged.report && staged.report.mismatch;
  if (mm) { askMismatch(mm, o); return; }
  const twin = !addOn && !DEMO && !o.replace && !o.both && M.contacts.find(c => c.name === staged.name);
  if (twin) { askTwin(twin, o); return; }
  starting = true; moving(true);
  // a slow phone: after a while she is told it is still saving (no outcome is claimed, nothing to tap: the button stays
  // 正在搬…, and he opens by himself once the storage answers)
  const slow = setTimeout(() => { if (starting) note(T('import.saving.slow')); }, SLOW_SAVE_MS);
  const mine = staged, name = staged.name; movingName = name;
  try {
    // files picked on their own for the open companion: beside his card, then back to his chat
    if (addOn){
      await M.addBesideCard(mine);
      if (staged === mine){ staged = null; pending = []; } moving(false); showStaged(); toast(T('import.addon.done', { name: S.name })); go('chat');
      return;
    }
    const firstBefore = DEMO ? null : await M.firstCompanion();
    // a companion leaves only on her own yes: here, the one she said 替换 for. He goes once the new one is safely in;
    // the core keeps that plan in her kv before saving and finishes it at the next start if a reload cuts in
    const remove = o.replace ? [{ id: o.replace.id }] : [];
    if (DEMO) await M.loadStaged(mine);
    else if (PICK){
      toast(T('import.toast.pick'));
      const root = await window.showDirectoryPicker({ mode:'readwrite', id:'modu' });
      await M.saveImport(mine, root, { remove });
    } else await M.saveImport(mine, M.phoneRoot(), { remove });
    // files another module's kind took, picked with him: applied once he is safely in
    if (mine.items && mine.items.length) applyKinds(mine).then(said => { if (said.length) toast(said.join('\n')); }, e => console.error(e));
    for (const x of remove) if (!M.contacts.some(c => c.id === x.id)) D.forget(x.id);
    // one calibration call reads his card into params.json (never for a hand-made params file, never twice)
    if (!DEMO) Promise.resolve().then(() => M.calibrate()).catch(() => {});
    // a pick she made while he moved in is hers to keep: only what was saved is cleared
    if (staged === mine){ staged = null; pending = []; }
    moving(false); showStaged();
    // she went back while he moved in: she stays where she is and is told, never pulled into his chat later
    if (current === 'import' && !staged) go('chat'); else toast(T('import.saved.away', { name }));
    // the default companion she wrote to: she is asked whether to keep him. One she never wrote to simply stays in 聊天
    if (firstBefore && firstBefore.used && firstBefore.id !== M.currentId && !(o.replace && o.replace.id === firstBefore.id)){
      const c = M.contacts.find(x => x.id === firstBefore.id); if (c) deleteSheet(c, { first: true });
    }
  } catch(e){ if (e.name !== 'AbortError'){ note(T('import.error.save') + plainError(e), true); showDiag(e); } }
  finally { clearTimeout(slow); if ($('impNote').textContent === T('import.saving.slow')) note(''); starting = false; moving(false); if (staged) showStaged(); }
}
const SLOW_SAVE_MS = 15000;
$('openOld').hidden = !PICK;
$('openOld').onclick = async () => {
  if (!PICK) { toast(T('import.toast.noopen')); return; }
  try { await M.loadFromDir(await window.showDirectoryPicker({ mode:'readwrite', id:'modu' })); go('home'); }
  catch(e){ if (e.name !== 'AbortError') note(plainError(e), true); }
};
$('appMove').onclick = () => openImport();

// ---------- 聊天 list ----------
function renderChats(){
  const box = $('clist'); box.innerHTML = '';
  // 添加联系人: always the first row; it opens 搬家
  const add = document.createElement('button'); add.className = 'citem add'; add.id = 'addRow';
  add.innerHTML = `<div class="av"><svg class="ic"><use href="#i-plus"/></svg></div><div class="cmid"><b></b></div>`;
  add.querySelector('b').textContent = T('chats.add.row'); add.onclick = openImport; box.appendChild(add);
  if (!M.contacts.length){ const e = document.createElement('div'); e.className = 'empty'; e.textContent = T(M.contactsUnread ? 'chats.unread' : 'chats.empty'); box.appendChild(e); return; }
  for (const c of M.contacts){
    const b = document.createElement('button'); b.className = 'citem' + (c.id === M.currentId ? ' on' : '');
    const d = c.lastAt ? new Date(c.lastAt) : null;
    b.innerHTML = `<div class="av"></div><div class="cmid"><b></b><small></small></div><small class="t"></small>`;
    b.querySelector('.av').style.backgroundImage = c.avatar ? `url("${c.avatar}")` : '';
    b.querySelector('b').textContent = c.name; b.querySelector('.cmid small').textContent = c.filesMissing ? T('chats.missing') : c.last ? preview(hisLine(c.last, { other: true, name: c.name })).split('\n').pop() || T('chat.raw.empty', { name: c.name }) : '';   // cleaned as his bubbles; nothing left: the chat's grey words
    b.querySelector('.t').textContent = d ? stampText(d) : '';
    b.dataset.id = c.id;
    b.onclick = async () => {
      if (b.dataset.held) { delete b.dataset.held; return; }
      try { if (await M.openContact(c.id)) go('chat'); else toast(T('import.toast.notopened')); }
      catch(e){ cannotOpen(c, e); }
    };
    // a long press (or a right click) asks to delete him
    let held = null;
    b.addEventListener('pointerdown', () => { held = setTimeout(() => { b.dataset.held = '1'; deleteSheet(c); }, 600); });
    for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, () => clearTimeout(held));
    b.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(held); deleteSheet(c); });
    box.appendChild(b);
  }
}
// back in 搬家 while he is still moving in: said, so she does not pick his files again
function openImport(){ staged = null; pending = []; chosen = {}; pickOpen = false; offerBackup(null); note(''); showStaged(); if (starting) note(T('import.moving', { name: movingName })); go('import'); }
$('addContact').onclick = openImport;
$('nobodyGo').onclick = openImport;
// the first start could not put the default companion here: one line on 搬家 with the reason, never silent, and a way
// to try again. The phone also tries by itself, a few times, while she is here (firstRunAgain)
function showFirstRun(){
  const why = !M.contacts.length && M.firstRunError;
  $('impFirst').hidden = !why; $('impFirst').textContent = why ? T('import.first.fail', { why }) : '';
  $('impFirstAgain').hidden = !why;
}
const FIRST_AGAIN = [3000, 15000, 60000];
const seedFirst = () => M.firstRun('../samples/', { lang: qs.get('lang') === 'en' ? 'en' : 'zh' });
function afterFirst(){ showFirstRun(); if (current === 'home') renderHome(); if (current === 'chats') renderChats(); }
function firstRunAgain(n = 0){
  if (!M.firstRunError || M.contacts.length) return;
  if (n >= FIRST_AGAIN.length){ problem(T('first.fail.title'), M.firstRunError, M.firstRunDetail, { later: true }); return; }
  setTimeout(async () => {
    if (M.contacts.length) return;
    await seedFirst(); afterFirst();
    if (M.firstRunError) firstRunAgain(n + 1);
  }, FIRST_AGAIN[n]);
}
$('impFirstAgain').onclick = async () => { await seedFirst(); afterFirst(); if (M.firstRunError) toast(M.firstRunError); };
// this browser cannot keep what she brings: said once a visit, once she is past the lock, and on 搬家 for as long as it is
// so. A picture-sized write that only took too long is no reason to alarm her (another tab may be saving)
let storageTold = false;
function storageWarn(r){
  if (!r || r.ok || (r.small === 'ok' && r.big === 'no-answer')) return;
  const text = T('storage.' + (r.why || 'writes'));
  $('impStore').hidden = false; $('impStore').textContent = text;
  if (storageTold) return; storageTold = true;
  const line = ['出错记录', r.kind, r.small !== 'ok' ? r.small : r.big].join(' · ');
  const tell = () => { if (current === 'lock' || !current) return setTimeout(tell, 800); problem(T('storage.title'), text, r.why === 'no-indexeddb' ? '' : line, { later: true }); };
  tell();
}
// 新建一个: his name, one line about him, a greeting (optional) and a few lines of personality. core newCard makes a
// V2 card of it, and it is staged like a card she picked (pending, restage), so 开始聊天 saves him the same way
$('impNew').onclick = () => {
  if (starting) { note(T('import.moving', { name: movingName })); return; }
  sheet(`<h3></h3><input type="text" id="nwName" maxlength="60" autocomplete="off" enterkeyhint="next"><input type="text" id="nwDesc" autocomplete="off" enterkeyhint="next">
    <textarea id="nwGreet" rows="2"></textarea><textarea id="nwPers" rows="4"></textarea><p class="foot" id="nwFoot"></p>
    <button class="btn" id="nwMake"></button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    const q = id => el.querySelector('#' + id);
    el.querySelector('h3').textContent = T('import.new.title');
    q('nwName').placeholder = T('import.new.name'); q('nwDesc').placeholder = T('import.new.desc');
    q('nwGreet').placeholder = T('import.new.greet'); q('nwPers').placeholder = T('import.new.pers');
    q('nwFoot').textContent = T('import.new.foot'); q('nwMake').textContent = T('import.new.make');
    q('nwMake').onclick = async () => {
      const o = { name: q('nwName').value, description: q('nwDesc').value, first_mes: q('nwGreet').value, personality: q('nwPers').value };
      if (!o.name.trim()) { toast(T('import.new.noname')); q('nwName').focus(); return; }
      if (!o.description.trim()) { toast(T('import.new.nodesc')); q('nwDesc').focus(); return; }
      let f; try { f = M.newCard(o); } catch(e){ toast(T('import.new.noname')); return; }
      closeSheet();
      // a new companion starts afresh: nothing picked before moves in with him
      pending = [{ kind: 'new:' + f.name, f }]; chosen = {}; pickOpen = false;
      taking = taking.then(restage).catch(e => console.error(e));
      await taking;
    };
    setTimeout(() => q('nwName').focus(), 50);
  });
};
// 删除联系人: asked first. His in-browser folder goes with him; a folder on her computer stays there.
// o.first: the default companion, asked about once her own has moved in: 留着 is remembered, and she stays where she is
function deleteSheet(c, o = {}){
  const why = o.first ? 'import.first.text' : c.where === 'phone' ? 'chats.delete.text.phone' : c.where === 'folder' ? 'chats.delete.text.folder' : 'chats.delete.text.demo';
  // 删除 cannot be undone (data-danger: a tap of its own, never under the finger); the default char's question comes by
  // itself after a move, so it waits for an open sheet to close
  (o.first ? sheetLater : sheet)(`<h3></h3><p></p><button class="btn" id="delGo" data-danger>${esc(T('chats.delete'))}</button><button class="btn2" ${o.first ? 'id="delKeep"' : 'data-close'}>${esc(T(o.first ? 'import.first.keep' : 'cancel'))}</button>`, el => {
    el.querySelector('h3').textContent = T(o.first ? 'import.first.title' : 'chats.delete.title', { name: c.name });
    el.querySelector('p').textContent = T(why, { name: c.name });
    if (o.first) el.querySelector('#delKeep').onclick = async () => { closeSheet(); try { await M.firstCompanion({ keep: true }); } catch {} };
    el.querySelector('#delGo').onclick = async () => {
      closeSheet();
      try { await M.removeContact(c.id, { files:true }); D.forget(c.id); toast(T('chats.delete.done')); }
      catch(e){ toast(T('chats.delete.fail') + e.message); }
      if (!o.first) go('chats');
    };
  });
}

// ---------- 桌面 ----------
function renderHome(){
  setAvatars(); renderPresence();
  const last = lastHis();
  // nobody open is not always nobody here: she may have contacts that did not open, a list that would not read, or a
  // default companion that did not arrive
  const empty = M.contactsUnread ? 'home.unread' : M.contacts.length ? 'home.closed' : M.firstRunError ? 'home.first.fail' : 'home.nobody';
  $('lastLine').textContent = last ? preview(M.splitBubbles(hisLine(last.mes)).pop() || hisLine(last.mes)) || T('chat.raw.empty', { name: S.name }) : S.name ? '' : T(empty + '.sub');   // cleaned as his bubbles; nothing left: the chat's grey words
  if (!S.name) document.querySelector('.w.him b').textContent = T(empty);
  const d = last && M.msgDate(last); $('lastTime').textContent = d ? stampText(d) : '';
  const since = M.togetherSince();
  $('days').textContent = since ? T('home.days', { n: Math.floor((new Date(iso(new Date())) - new Date(iso(since))) / 864e5) + 1 }) : '';
  $('days').hidden = !since;
  $('musicBy').textContent = T('music.by', { name: S.name });
  renderMusic();
  renderCal(); renderTodo();
}
// page 2 and the dots. An app from apps/<id>/ that says it is ready takes its tile; the rest stay 开发中.
function renderPage2(){
  for (const a of A.list(2)) if (!SOON_ICON[a.id]) { SOON_APPS.push([a.id, a.icon]); SOON_ICON[a.id] = a.icon; }
  // the apps that work come first; the 开发中 ones share one row at the bottom of the page
  const ready = SOON_APPS.filter(([k]) => { const a = A.get(k); return a && a.status === 'ready'; });
  const soon = SOON_APPS.filter(x => !ready.includes(x));
  $('soonGrid').innerHTML = ready.map(([k]) => { const a = A.get(k);
    return `<button class="app" data-app="${k}"><i><svg class="ic"><use href="#${a.icon}"/></svg></i><span data-t="${esc(a.title)}"></span></button>`; }).join('');
  $('soonRow').innerHTML = soon.map(([k, ic]) =>
    `<button class="app soon" data-soon="${k}"><i><svg class="ic"><use href="#${ic}"/></svg></i><span data-t="app.${k}"></span><span class="tag" data-t="tag.soon"></span></button>`).join('');
  for (const el of document.querySelectorAll('#soonGrid [data-t], #soonRow [data-t]')) el.textContent = T(el.dataset.t);
  for (const id of badges.keys()) drawBadge(id);
}
// an app's screen: an empty <section> made the first time it opens
function appScreen(id){
  let el = $('s-app-' + id);
  if (!el){ el = document.createElement('section'); el.className = 'screen appscreen'; el.id = 's-app-' + id; el.hidden = true; $('s-home').parentNode.appendChild(el); }
  return el;
}
renderPage2(); A.on(ev => { if (ev === 'apps') renderPage2(); });
$('pages').addEventListener('scroll', () => { const i = Math.round($('pages').scrollLeft / $('pages').clientWidth); $('dots').querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', i === j)); }, { passive:true });
$('dots').onclick = e => { const b = e.target.closest('[data-page]'); if (b) $('pages').scrollTo({ left: Number(b.dataset.page) * $('pages').clientWidth, behavior:'smooth' }); };
// 一起听 (home widget): a ready app with the id 'music' and a widget(ctx) fills this
// widget ({ title, sub, playing, at, dur }, seconds) and gets her taps (widgetTap('prev'|'play'|'next', ctx));
// without one, the widget is a demo picture.
function musicApp(){ const a = A.get('music'); return a && a.status === 'ready' && typeof a.widget === 'function' ? a : null; }
const mmss = n => { n = Math.max(0, Math.round(Number(n) || 0)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
function renderMusic(){
  const a = musicApp(); let v = null;
  if (a) { try { v = a.widget(appCtx()); } catch(e){ console.error(e); } }
  $('musicTitle').textContent = v ? v.title || '' : T('music.title');
  if (v) $('musicBy').textContent = v.sub || '';
  $('musicPlayIcon').setAttribute('href', v && v.playing ? '#' + (v.pauseIcon || 'i-play') : '#i-play');
  const dur = v ? Number(v.dur) || 0 : 206, at = v ? Number(v.at) || 0 : 72;
  $('musicProg').style.width = dur ? Math.min(100, at / dur * 100) + '%' : '0%';
  $('musicAt').textContent = mmss(at); $('musicDur').textContent = mmss(dur);
  $('music').classList.toggle('on', !!(v && v.playing));
}
for (const b of document.querySelectorAll('[data-music]')) b.onclick = async e => {
  e.stopPropagation(); const a = musicApp();
  if (!a || typeof a.widgetTap !== 'function') { toast(T('music.soon')); return; }
  try { await a.widgetTap(b.dataset.music, appCtx()); } catch(err){ console.error(err); }
  renderMusic();
};
var musicTimer = 0;   // the song moves on while the home screen shows (a timer only then; the core's one clock is for everything else)
function musicTick(on){ clearInterval(musicTimer); musicTimer = on ? setInterval(() => { if (current === 'home' && musicApp()) renderMusic(); }, 1000) : 0; }

// 日历 and 清单: her calendar and her list are on HER phone, records in her own store
// (myRecords) that the apps 日历 (apps/calendar) and 清单 (apps/todo) own. The page keeps no copy of
// them and no code of its own for them: each widget is drawn from its app's widget(ctx); a tap on a task
// ticks it (widgetTap('tick:<id>')), any other tap opens the app's quick sheet (widgetTap('open'), drawn
// by the app), or the app if it has none.
// Without the app (taken out of index.json) the widget just says it is empty.
function homeApp(id){ const a = A.get(id); return a && a.status === 'ready' && typeof a.widget === 'function' ? a : null; }
const widgetSeq = {};
async function fromApp(id){
  const a = homeApp(id), my = widgetSeq[id] = (widgetSeq[id] || 0) + 1;
  let v = null; if (a) { try { v = await a.widget(appCtx()); } catch(e){ console.error(e); } }
  return my === widgetSeq[id] ? v || {} : null;   // null: a newer draw is on its way
}
async function renderCal(){
  const d = M.now(), v = await fromApp('calendar'); if (!v) return;
  const items = (Array.isArray(v.items) ? v.items : []).slice(0, 2);
  $('cal').innerHTML = `<div class="wd">${esc(WEEK[d.getDay()])}</div><div class="dd">${d.getDate()}</div>` +
    (items.length ? items.map(it => `<div class="ev"><span><small>${esc(it.label || '')}</small><b>${esc(it.what || '')}</b></span></div>`).join('') : `<span class="empty">${esc(T('cal.empty'))}</span>`) +
    // this week as a strip along the bottom, today ringed; with two plans there is no room for it
    (items.length > 1 ? '' : `<div class="wk">${[0,1,2,3,4,5,6].map(i => { const x = new Date(d); x.setDate(d.getDate() - d.getDay() + i); return `<i class="${i === d.getDay() ? 'on' : ''}">${x.getDate()}</i>`; }).join('')}</div>`);
}
async function widgetOpen(id){
  const a = homeApp(id); if (!a) return;
  if (typeof a.widgetTap !== 'function') { go('app:' + id); return; }
  try { await a.widgetTap('open', appCtx()); } catch(err){ console.error(err); }
}
$('cal').onclick = () => widgetOpen('calendar');
async function renderTodo(){
  const v = await fromApp('todo'); if (!v) return;
  const items = Array.isArray(v.items) ? v.items : [], total = Number(v.total) || items.length;
  $('todo').innerHTML = `<div class="wt"><span>${esc(T('todo.title'))}</span><small>${total ? esc(T('todo.left', { n: Number(v.left) || 0 })) : ''}</small></div>` +
    (items.length ? items.slice(0, 4).map(it => `<button class="ti ${it.done ? 'done' : ''}" data-ti="${esc(it.id)}"><span class="ck"></span><span>${esc(it.t)}</span></button>`).join('') : `<span class="empty">${esc(T('todo.empty'))}</span>`);
}
$('todo').onclick = async e => {
  const a = homeApp('todo'); if (!a) return;
  const b = e.target.closest('[data-ti]');
  if (b && typeof a.widgetTap === 'function') { try { await a.widgetTap('tick:' + b.dataset.ti, appCtx()); } catch(err){ console.error(err); } renderTodo(); return; }
  widgetOpen('todo');
};
// her phone changed (in an app, or on the backup's restore): draw the two widgets again
M.on((ev, d) => { if (ev === 'records' && d && d.owner === 'her'){ if (d.type === 'calendar') renderCal(); if (d.type === 'todo') renderTodo(); } });

// ---------- 聊天 ----------
const STICKERS = { joy:'m-joy', sadness:'m-sadness', anger:'m-anger', surprise:'m-surprise', relief:'m-relief' };
// each of his moods is a standard phone emoji, not a drawn sticker (words.txt mood.<mood>.emoji; empty = none)
const moodEmoji = e => STICKERS[e] ? T('mood.' + e + '.emoji') : null;
function bubble(text, me){
  const d = document.createElement('div'); d.className = 'b ' + (me ? 'me' : 'ta');
  // c.ai and 酒馆 write actions between asterisks; show them quieter, without the asterisks
  for (const part of text.split(/(\*[^*]+\*)/)){
    if (!part) continue;
    if (/^\*[^*]+\*$/.test(part)) { const s = document.createElement('span'); s.className = 'act'; s.textContent = part.slice(1, -1); d.appendChild(s); }
    else d.appendChild(document.createTextNode(part));
  }
  return d;
}
// 美化 → 表情: 'line' (the line-drawn sticker), 'kaomoji' (颜文字 from kaomoji.txt), 'both'
function sticker(e){
  const id = STICKERS[e]; if (!id || look.sticker === 'kaomoji') return null;
  const em = moodEmoji(e); if (em === '') return null;
  // an emoji is shown at text size (.sticker.emo), not as a big tile; only a drawn sticker stays big
  const d = document.createElement('div'); d.className = em ? 'sticker emo' : 'sticker'; d.dataset.emotion = e;
  if (em) { const s = document.createElement('span'); s.className = 'emoji'; s.textContent = em; d.appendChild(s); }
  else d.innerHTML = `<svg class="ic"><use href="#${id}"/></svg>`;
  return d;
}
// every reply carries his mood (for the body and his face), but the chat shows it as a sticker (or
// kaomoji) only now and then: when his mood changed since his reply before, and with at least three replies of his
// between two stickers. Read in chat order (renderChat starts it again), so the same chat always shows the same ones.
let moodPrev = '', moodGap = 9;
function moodTurn(m){
  const e = m.extra && m.extra.modu_emotion; if (!e) return false;
  const show = !!STICKERS[e] && e !== moodPrev && moodGap >= 3;
  moodPrev = e; moodGap = show ? 0 : moodGap + 1;
  return show;
}
// his mood as a kaomoji under his bubbles (kaomoji.js; the same reply always gets the same one)
function kao(m){
  const e = m.extra && m.extra.modu_emotion;
  if (!STICKERS[e] || (look.sticker !== 'kaomoji' && look.sticker !== 'both') || !window.ModuKaomoji) return null;
  const t = window.ModuKaomoji.pick(e, `${m.send_date}|${m.mes}`); if (!t) return null;
  const d = document.createElement('div'); d.className = 'kao'; d.dataset.emotion = e; d.textContent = t; return d;
}
// 心声: what he thinks and does not say (extra.modu_inner), a quiet line under his reply,
// closed until she taps it. 聊天 ⋯ → 心声 switches it off (then it is not asked for either).
function inner(m){
  const t = m.extra && m.extra.modu_inner; if (!t || look.inner === 'off') return null;
  const d = document.createElement('button'); d.type = 'button'; d.className = 'inner';
  d.setAttribute('aria-expanded', 'false'); d.setAttribute('aria-label', T('chat.inner.tap'));
  d.innerHTML = `<span class="inner-k">${esc(T('chat.inner'))}</span><span class="inner-t"></span>`;
  d.onclick = () => { const open = d.getAttribute('aria-expanded') !== 'true'; d.setAttribute('aria-expanded', String(open)); d.querySelector('.inner-t').textContent = open ? t : ''; };
  return d;
}
// Chat cards: a message with extra.modu_card = { app, … } is drawn by that app.
// Its card(msg, ctx) gives { icon, title, sub, foot, done } (or a Promise of it); the page draws the card
// and redraws it when a record of the app's types changes; a tap calls its cardTap(msg, ctx). Without the
// app, or when card() gives nothing, the message is a plain bubble.
function cardApp(m){ const c = m && m.extra && m.extra.modu_card, a = c && typeof c.app === 'string' && A.get(c.app); return a && typeof a.card === 'function' ? a : null; }
function appCard(m){
  const a = cardApp(m); if (!a) return null;
  const d = document.createElement('button'); d.type = 'button'; d.className = 'appcard ' + (m.is_user ? 'me' : 'ta'); d.dataset.card = a.id; d.modu = m;
  d.onclick = () => { if (typeof a.cardTap === 'function') { try { a.cardTap(m, appCtx()); } catch(e){ console.error(e); } } };
  fillCard(d); return d;
}
async function fillCard(d){
  const a = A.get(d.dataset.card); let v = null;
  try { v = a && await a.card(d.modu, appCtx()); } catch(e){ console.error(e); }
  if (!v) { if (!d.childElementCount && d.parentNode) d.replaceWith(bubble(d.modu.mes, d.modu.is_user)); return; }
  d.innerHTML = `<i><svg class="ic"><use href="#${esc(v.icon || a.icon)}"/></svg></i><span class="ac-m"><b class="ac-t"></b><small class="ac-s"></small></span><small class="ac-f"></small>`;
  d.querySelector('.ac-t').textContent = v.title || ''; d.querySelector('.ac-s').textContent = v.sub || ''; d.querySelector('.ac-f').textContent = v.foot || '';
  d.classList.toggle('done', !!v.done);
}
// A neutral card (a 酒馆 system message with extra.modu_card.kind) is a grey line in the middle of the chat,
// not her bubble and not his: 'summary' (an app session's end) and 'invite' (his invitation)
function cardKind(m){ const c = m && m.is_system && m.extra && m.extra.modu_card; return c && (c.kind === 'summary' || c.kind === 'invite') ? c.kind : ''; }
function neutralCard(m){
  const k = cardKind(m); if (!k) return null;
  const d = document.createElement('div'); d.className = 'sysline cardline ' + k; d.dataset.kind = k;
  const c = m.extra.modu_card, a = c.app && A.get(c.app); if (a) d.dataset.app = a.id;
  d.textContent = m.mes;
  if (k === 'invite' && window.ModuScheduler) return ModuScheduler.inviteCard(d, m);   // 好啊 / 下次吧
  // an app with cardTap may open its card (通话's transcript): the line is then a button
  if (a && typeof a.cardTap === 'function'){
    d.classList.add('tap'); d.setAttribute('role', 'button'); d.tabIndex = 0;
    d.onclick = () => { try { const r = a.cardTap(m, appCtx()); if (r && r.catch) r.catch(e => console.error(e)); } catch(e){ console.error(e); } };
    d.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); d.click(); } };
  }
  return d;
}
let lastStampAt = 0;
function stamp(m, to = $('log')){
  const d = M.msgDate(m);
  if (d && (!lastStampAt || lastStampAt === -1 || d - lastStampAt > 5 * 60 * 1000)) { const s = document.createElement('div'); s.className = 'stamp'; s.textContent = stampText(d); to.appendChild(s); }
  // a message with no time (or only one that cannot be true) is marked once as 时间不详, never given a time
  if (!d && lastStampAt !== -1) { const s = document.createElement('div'); s.className = 'stamp'; s.textContent = T('chat.stamp.undated'); to.appendChild(s); }
  lastStampAt = d || -1;
}
// what he does is a quiet line in the chat with no bubble (美化 → 他的动作 off: not shown, not asked for)
function actLine(t){ const d = document.createElement('div'); d.className = 'actline'; d.textContent = t; return d; }
// a photo he sends (a tag in his words, core photoTags; his greeting too) is a bubble of its own, [照片] and what it
// shows, never the raw "[照片: …]" text. The tag is lifted out first, before the display regex (which breaks lines after a 。)
// and before the reply is cut into bubbles, so a 。 inside it cannot split it
const PHOTO_MARK = '\u0001';
function hisParts(m){
  const ph = M.photoTags ? M.photoTags(m.mes, `\n${PHOTO_MARK}\n`) : { text: m.mes, photos: [] };
  ph.text = shown(ph.text, 'him');
  let k = 0;
  return M.splitParts(ph.text, { name: S.name, pronoun: M.pronouns().zh, actions: look.actions !== 'off' })
    .map(p => p.text === PHOTO_MARK ? { kind: 'photo', text: ph.photos[k++] || '' } : p.text.includes(PHOTO_MARK) ? { kind: p.kind, text: p.text.split(PHOTO_MARK).join(T('chat.photo')) } : p);
}
function photoEl(cap){
  const d = bubble(T('chat.photo'), false); d.dataset.photo = '';
  if (cap) { const s = document.createElement('span'); s.className = 'act'; s.textContent = ' ' + cap; d.appendChild(s); }
  return d;
}
// display-side regex (the card's own, else Modu's default) changes only what the screen shows, as text;
// the stored chat stays as it is. Its markers are read here: the mood is already his sticker, an unknown marker is dropped
// Nothing left of his words: what Modu's own cleaning leaves of
// them, perhaps nothing (then no bubble), never the raw text with a card's machinery in it; hers falls back to as she typed it
function shown(t, who){
  if (!M.regex || !t) return t;
  const r = M.regex.markers(M.regex.display(t, { who }));
  if (r.text || who !== 'him' || !M.regex.clean) return r.text || t;
  return M.regex.markers(M.regex.clean(t)).text;
}
// His last words as a preview shows them (home, the lock screen, the 聊天 list, the call's caption and voice): cleaned as his
// bubbles are, '' when nothing of his is left. other: a companion who is not open (no script of his card's runs here,
// Modu's own cleaning only, with his name for {{char}})
function hisLine(mes, o = {}){
  const t = String(mes == null ? '' : mes);
  if (!t || !M.regex) return t;
  return o.other ? (M.regex.clean ? M.regex.markers(M.regex.clean(t, { char: o.name || '' })).text : t) : shown(t, 'him');
}
// a reply of his with nothing left to show once a card's machinery is out: a grey line in the phone's words, drawn from
// his saved message each time (so after a reload too), never saved itself and never his bubble
function emptyLine(){ const d = document.createElement('div'); d.className = 'sysline rawempty'; d.textContent = T('chat.raw.empty', { name: S.name }); return d; }
const partEl = p => p.kind === 'act' ? actLine(p.text) : p.kind === 'photo' ? photoEl(p.text) : bubble(p.text, false);
// ----- 线下: a scene turn drawn as prose -----
// His turn in 线下 (extra.modu_where 'scene', ModuCore.scene) is prose: one paragraph per line he wrote, never cut into
// bubbles. No mark is carried through the cleaning (a mark can be in his text, and a card's display regex can cut it).
// Each line is cleaned on its own, as his bubbles are (shown), and a line the regex breaks at a 。 is put back together;
// the whole turn is cleaned too, and a line is kept only when what is left of it is still in what is left of the whole, so
// a block that spans lines (a card's status panel in a code fence) goes even where no line of it looks like machinery.
// Drawn as text only (bubble's own text nodes and action spans), never as HTML.
// → the paragraphs left ([] when nothing of his is left: then the grey line, as for a bubble)
const isSceneMsg = m => !!(m && M.scene && typeof M.scene.isScene === 'function' && M.scene.isScene(m));
const flatOf = t => String(t == null ? '' : t).replace(/\s+/g, '');
// cleaned as his bubbles are (shown: the display regex, and Modu's cleaning when nothing is left), the lines the regex
// breaks put back together; his *actions* and his 。 stay, as prose has them. → one string
const sceneClean = t => String(shown(t, 'him') || '').split('\n').map(x => x.trim()).filter(Boolean).join('');
function sceneParas(m){
  const lines = M.scene.paragraphs(m.mes); if (!lines.length) return [];
  const whole = sceneClean(m.mes), all = flatOf(whole);   // as he wrote it, blank lines and all: the cleaning reads paragraphs
  if (!all) return [];
  const out = [];
  for (const l of lines){ const p = sceneClean(l); if (p && all.includes(flatOf(p))) out.push(p); }
  // nothing matched line by line (the whole was rewritten in another way): what is left of the whole, as one paragraph
  return out.length ? out : [whole];
}
function proseEl(paras){
  const d = document.createElement('div'); d.className = 'prose';
  for (const p of paras){ const q = document.createElement('p'); q.append(...bubble(p, false).childNodes); d.appendChild(q); }
  return d;
}
// his scene turn: the prose (or the grey line), his 心声; his mood is read for the sticker order but no sticker is drawn
function sceneTurnEls(m){
  moodTurn(m);
  const ps = sceneParas(m), out = [ps.length ? proseEl(ps) : null].filter(Boolean);
  if (!ps.length && m.mes) out.push(emptyLine());
  const n = inner(m); if (n) out.push(n);
  return out;
}
// the quiet mark where texting turns into a scene and back (chat cards and app cards left out); lastWhere is read in chat
// order, as the stamps are (chatStateAt sets it for a window). The line is `.sysline.scenemark.in` into the scene and
// `.sysline.scenemark.out` back to texting (INTERFACES, "The chat (the page)"). Never 'chat' or 'scene': 'chat' is the
// chat log's own class (.chat: padding, overflow, flex:1), and on the line it cut the text in half or grew a tall blank
// block; 'scene' is her scene bubble's class (.b.me.scene), so a rule for her bubble would land on the line too
let lastWhere = 'chat';
function sceneMark(m, log){
  if (!m || cardKind(m) || cardApp(m) || m.is_system) return;
  const w = isSceneMsg(m) ? 'scene' : 'chat';
  if (w !== lastWhere){ const s = document.createElement('div'); s.className = 'sysline scenemark ' + (w === 'scene' ? 'in' : 'out'); s.textContent = T(w === 'scene' ? 'chat.scene.mark.in' : 'chat.scene.mark.out', { name: S.name }); log.appendChild(s); }
  lastWhere = w;
}
// ----- end: 线下 -----
// His reply is shown as several short bubbles and action lines (core.js splitParts); history appears at once.
// drawn: the messages on screen now. Her message joins the chat before it is saved and is announced after, so a redraw
// during a slow save (已读 arriving, on a long chat) has drawn it already, and the announcement must not draw it again.
let drawn = new WeakSet();
function addMsg(m, log = $('log')){
  drawn.add(m);
  stamp(m, log); sceneMark(m, log);
  const nc = neutralCard(m); if (nc) { log.appendChild(nc); return; }
  const card = appCard(m); if (card) { log.appendChild(card); return; }
  if (!m.is_user && isSceneMsg(m)) { for (const e of sceneTurnEls(m)) log.appendChild(e); return; }   // 线下: prose
  if (m.is_user) { const hb = bubble(shown(m.mes, 'her'), true); if (isSceneMsg(m)) hb.classList.add('scene'); log.appendChild(hb); if (unsent(m)) log.appendChild(unsentLine('', doorFailed(m))); const rm = window.ModuScheduler && ModuScheduler.readMark(m); if (rm) log.appendChild(rm); return; }
  const parts = hisParts(m);
  for (const part of parts) log.appendChild(partEl(part));
  if (!parts.length && m.mes) log.appendChild(emptyLine());
  const mood = moodTurn(m);
  const st = mood && sticker(m.extra.modu_emotion); if (st) log.appendChild(st);
  const k = mood && kao(m); if (k) log.appendChild(k);
  const n = inner(m); if (n) log.appendChild(n);
}
// A new reply arrives one bubble after another, with his typing between them.
let playing = Promise.resolve();
function playMsg(m){
  setReplyComing(true);
  playing = playing.then(async () => {
    const log = $('log'); stamp(m); sceneMark(m, log);
    const nc = neutralCard(m); if (nc) { nc.classList.add('pop'); log.appendChild(nc); log.scrollTop = 1e9; return; }
    const card = appCard(m); if (card) { card.classList.add('pop'); log.appendChild(card); log.scrollTop = 1e9; return; }
    // 线下: his scene turn comes as one piece of prose, no typing between parts
    if (isSceneMsg(m)) { for (const [i, e] of sceneTurnEls(m).entries()) { if (i && e.classList.contains('inner')) await wait(400); e.classList.add('pop'); log.appendChild(e); log.scrollTop = 1e9; } return; }
    const parts = hisParts(m), mood = moodTurn(m);
    if (!parts.length && m.mes) { const e = emptyLine(); e.classList.add('pop'); log.appendChild(e); log.scrollTop = 1e9; }
    for (let i = 0; i < parts.length; i++){
      if (i) { showTyping(true); await wait(Math.min(1500, 450 + parts[i].text.length * 35)); showTyping(false); }
      const b = partEl(parts[i]); b.classList.add('pop'); log.appendChild(b); log.scrollTop = 1e9;
    }
    const st = mood && sticker(m.extra.modu_emotion); if (st) { await wait(300); st.classList.add('pop'); log.appendChild(st); log.scrollTop = 1e9; }
    const k = mood && kao(m); if (k) { await wait(st ? 150 : 300); k.classList.add('pop'); log.appendChild(k); log.scrollTop = 1e9; }
    const n = inner(m); if (n) { await wait(400); n.classList.add('pop'); log.appendChild(n); log.scrollTop = 1e9; }
  }).finally(() => setReplyComing(false));
  return playing;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
// a long chat (a 20k-message import) is drawn as a window, the latest CHAT_WIN messages, and earlier
// ones in small batches (CHAT_MORE, one per task, so a slow phone never freezes for long) while she is within CHAT_NEAR of
// the top, her place kept. Stamps and stickers read the chat in order, so a window starts from the state a full draw would
// have had there, and looks the same. go('chat') starts at the latest window; a redraw (心声 switched, 已读 arriving) keeps
// what was drawn and where she was.
const CHAT_WIN = 100, CHAT_MORE = 25, CHAT_NEAR = 1500;
const chatWin = { msgs: null, start: 0, armed: false, mood: [], more: 0 };
// the sticker state before message i is read once per chat and kept (mood[i]), so a batch starts at no cost
function chatStateAt(i){
  const mood = chatWin.mood; if (!mood.length) mood.push(['', 9]);
  if (mood.length <= i){
    [moodPrev, moodGap] = mood[mood.length - 1];
    for (let k = mood.length - 1; k < i; k++){ const m = S.msgs[k]; if (!m.is_user && !cardKind(m) && !cardApp(m)) moodTurn(m); mood.push([moodPrev, moodGap]); }
  }
  [moodPrev, moodGap] = mood[i];
  lastStampAt = i ? M.msgDate(S.msgs[i - 1]) || -1 : 0;
  // 线下: where the message before the window happened, so its first quiet mark is right
  lastWhere = 'chat'; for (let k = i - 1; k >= 0; k--){ const m = S.msgs[k]; if (!m || m.is_system || cardKind(m) || cardApp(m)) continue; lastWhere = isSceneMsg(m) ? 'scene' : 'chat'; break; }
}
function chatMore(){
  const log = $('log'), to = chatWin.start; if (!to || chatWin.msgs !== S.msgs) return;
  const from = Math.max(0, to - CHAT_MORE), after = [lastStampAt, moodPrev, moodGap, lastWhere], box = document.createDocumentFragment();
  chatStateAt(from);
  for (let i = from; i < to; i++) addMsg(S.msgs[i], box);
  [lastStampAt, moodPrev, moodGap, lastWhere] = after;   // 线下: the next mark reads the newest message drawn, not the older chunk
  const h = log.scrollHeight, top = log.scrollTop;
  log.prepend(box); chatWin.start = from; log.dataset.from = from;
  // her place is kept by hand from the measured growth (scroll anchoring is off on #log: Safari has none, so every browser
  // behaves the same), and set, not added
  log.scrollTop = top + log.scrollHeight - h;
}
// arming does not wait for the scroll event of the pin to the end (it may never come, and then scrolling to the top
// would load nothing): it is set as soon as she is pinned there, or put back mid-chat by a redraw
function chatArm(){ if ($('log').scrollTop > CHAT_NEAR) chatWin.armed = true; }
function chatPin(){ $('log').scrollTop = 1e9; chatArm(); }
const chatNeed = () => { const log = $('log'); return chatWin.start && chatWin.msgs === S.msgs && log.clientHeight && log.scrollTop < CHAT_NEAR; };
function chatPull(){
  if (chatWin.more) return;
  const step = () => { chatWin.more = 0; if (!chatNeed()) return; chatMore(); if (chatNeed()) chatWin.more = setTimeout(step, 0); };
  chatWin.more = setTimeout(step, 0);
}
$('log').style.overflowAnchor = 'none';
$('log').addEventListener('scroll', () => {
  if ($('log').scrollTop > CHAT_NEAR) chatWin.armed = true;   // armed once she has been away from the top (the first pin to the end)
  else if (chatWin.armed) chatPull();
}, { passive: true });
function renderChat(fresh){
  const log = $('log'), same = !fresh && chatWin.msgs === S.msgs;
  const fromEnd = same && log.clientHeight ? log.scrollHeight - log.scrollTop : null;   // a redraw puts her back where she was
  setAvatars(); renderPresence(); log.innerHTML = ''; drawn = new WeakSet();
  restoreDraft();
  if (!same) { clearTimeout(chatWin.more); Object.assign(chatWin, { msgs: S.msgs, start: Math.max(0, S.msgs.length - CHAT_WIN), armed: false, mood: [], more: 0 }); }
  chatWin.start = Math.min(chatWin.start, S.msgs.length); log.dataset.from = chatWin.start;   // the first message drawn (for checks)
  chatStateAt(chatWin.start);
  const box = document.createDocumentFragment();
  for (let i = chatWin.start; i < S.msgs.length; i++) addMsg(S.msgs[i], box);
  log.appendChild(box);
  // a window too short to scroll gets earlier messages at once (nothing to scroll means no scroll to ask for them)
  while (chatWin.start && log.clientHeight && log.scrollHeight - log.clientHeight < CHAT_NEAR) chatMore();
  if (fromEnd != null) { log.scrollTop = log.scrollHeight - fromEnd; chatArm(); }
  else if (!fresh && !same && current === 'chat') chatPin();   // his chat was read again under her (another array): at the end, as on opening
  // the sign is his who is answering: back in his chat it is up again, in another companion's chat it is not (L2)
  if (typingFor) { const his = typingFor === M.currentId; setReplyComing(his); if (his) showTyping(true); }
  else if (replyComing) showTyping(true);
  $('voiceIcon').setAttribute('href', look.voice ? '#i-sound' : '#i-mute');
  renderScene();
}
// ----- 线下: the switch in the chat -----
// 聊天 ⋯ → 线下 turns it on for him (ModuCore.scene, kept in his folder); while it is on a bar over the type box says so and
// takes her back to texting with a tap. Both are disabled while a reply of his is coming (the core holds on its own too).
// A core with no ModuCore.scene: no row, no bar.
function sceneBar(){
  let b = $('sceneBar');
  if (!b && M.scene){ b = document.createElement('button'); b.type = 'button'; b.id = 'sceneBar'; b.className = 'scenebar'; b.hidden = true;
    b.innerHTML = '<span class="sb-on"></span><span class="sb-back"></span>'; b.onclick = () => sceneFlip(false); $('sendForm').before(b); }
  return b;
}
function renderScene(){
  const b = sceneBar(); if (!b) return;
  const on = !!(M.scene && M.scene.is()), wait = busy || replyComing;
  b.hidden = !on || current === 'call'; b.disabled = wait;
  b.querySelector('.sb-on').textContent = T('chat.scene.on'); b.querySelector('.sb-back').textContent = T('chat.scene.back');
  $('s-chat').classList.toggle('inscene', on);
}
async function sceneFlip(on){
  if (!M.scene || busy || replyComing) return;
  try { await M.scene.set(on); } catch(e){ console.error(e); toast(T('chat.scene.fail')); }
  renderScene();
}
if (M.scene && M.scene.on) M.scene.on(() => renderScene());
// ----- end: 线下 -----
function showTyping(on){
  let t = $('typing');
  const log = current === 'call' ? $('s-call') : $('log');
  if (on && !t) { t = document.createElement('div'); t.className = 'typing'; t.id = 'typing'; t.innerHTML = '<span>·</span><span>·</span><span>·</span>'; if (current === 'call') $('caption').before(t); else { log.appendChild(t); log.scrollTop = 1e9; } }
  if (!on && t) t.remove();
}
let busy = false;
var typingFor = null;   // whose turn is on its way (the companion's id), so his sign shows in his chat only; var: renderChat may run first
// The type box: grows with what she types up to about five lines, then scrolls inside; the send
// button stays at its foot. Her half-typed message is kept for this companion (drafts.js).
const TEXT_MAX = 5;
function fitText(){
  const t = $('text'), cs = getComputedStyle(t), line = parseFloat(cs.lineHeight) || 22;
  const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
  t.style.height = 'auto';
  const want = Math.min(t.scrollHeight + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth), line * TEXT_MAX + pad);
  t.style.height = Math.ceil(want) + 'px';
  t.classList.toggle('full', t.scrollHeight > t.clientHeight + 1);
}
function textChanged(){ $('sendBtn').hidden = !$('text').value.trim(); $('plusBtn').hidden = !$('sendBtn').hidden; fitText(); }
function restoreDraft(){ $('text').value = D.get('chat'); textChanged(); }
$('text').addEventListener('input', () => { D.set('chat', $('text').value); textChanged(); });
// Enter sends; Shift+Enter, or Enter while choosing characters (拼音), is not a send
$('text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); const f = $('sendForm'); if (f.requestSubmit) f.requestSubmit(); else f.onsubmit({ preventDefault(){} }); } });
// the phone's keyboard: the phone fits the part of the screen the keyboard leaves, so the box and
// its send button stay in sight (visualViewport; Android also resizes by itself, interactive-widget)
function fitViewport(){
  const v = window.visualViewport, r = document.documentElement;
  // a short computer window (a laptop at 200% scaling) shrinks the whole phone, like zooming the page out,
  // instead of squashing it into a short wide box
  if (window.innerWidth > 500) r.style.setProperty('--fit', Math.max(.5, Math.min(1, (window.innerHeight - 32) / 862)).toFixed(3));
  else r.style.removeProperty('--fit');
  if (!v || window.innerWidth > 500) { r.style.removeProperty('--vvh'); r.style.removeProperty('--vvt'); delete r.dataset.kbd; return; }
  // zoomed in with two fingers, the phone stays as it was (following the zoomed view would squash it)
  if (v.scale > 1.01) return;
  // only the keyboard shrinks the phone (more than 40 px: a hardware keyboard's shortcut bar counts too);
  // otherwise it is pinned to the screen's edges (layout.css), since an iPhone home-screen app can say the screen is
  // shorter than it is and the phone would stop short of the bottom
  const a = document.activeElement, typing = a && a.matches && a.matches('input,textarea,select,[contenteditable]');
  if (!typing || v.height > window.innerHeight - 40) { r.style.removeProperty('--vvh'); r.style.removeProperty('--vvt'); delete r.dataset.kbd; return; }
  // data-kbd while the keyboard is up: the home indicator is under it, no room left for it (layout.css)
  r.style.setProperty('--vvh', Math.round(v.height) + 'px'); r.style.setProperty('--vvt', Math.round(v.offsetTop) + 'px'); r.dataset.kbd = '';
  if (current === 'chat' && document.activeElement === $('text')) $('log').scrollTop = 1e9;
}
if (window.visualViewport) { visualViewport.addEventListener('resize', fitViewport); visualViewport.addEventListener('scroll', fitViewport); }
window.addEventListener('resize', fitViewport);
// a message of hers that did not reach him (core: extra.modu_unsent, kept in her chat file) says so
// under it, in the phone's own words, also after a reload; what went wrong is for developers only.
// A later message that gets through takes the earlier ones with it, and the mark comes off.
function unsent(m){ return !!(m && m.is_user && m.extra && m.extra.modu_unsent); }   // hoisted: renderPresence may run first
// code: the door's code when his mind is outside (extra.modu_door_failed.code, or the error's): 'version' says why in the
// phone's words; every other failure stays 消息发送失败
function unsentLine(detail, code){
  const s = document.createElement('div'); s.className = 'sysline unsent';
  s.textContent = code === 'version' ? T('door.version', { name: S.name }) : T('chat.unsent');
  if (code === 'version') s.classList.add('door');
  if (detail) { const d = document.createElement('small'); d.dataset.dev = ''; d.hidden = !DEV; d.textContent = ' ' + detail; s.appendChild(d); }
  return s;
}
function doorFailed(m){ return (m && m.extra && m.extra.modu_door_failed && m.extra.modu_door_failed.code) || ''; }   // hoisted, as unsent
// The door's word on her chat turn, from his mind outside (a card's turn sends no 'door' event): he cannot take a turn
// (door.unsupported), or he would not (a 'refused' turn, with his why). A grey line in the phone's own words, never his
// bubble and never a toast; drawn as it happens, not kept in her chat
function doorLine(text){ const s = document.createElement('div'); s.className = 'sysline door'; s.textContent = text; return s; }
function doorSaid(d){
  if (!d || d.call !== 'turn') return;
  const why = String(d.why || '').trim().slice(0, 200);
  const text = d.op === 'unsupported' ? T('door.unsupported', { name: S.name })
    : d.op === 'refused' ? (why ? T('door.refused', { name: S.name, why }) : T('chat.door.refused', { name: S.name })) : '';
  if (text) { $('log').appendChild(doorLine(text)); $('log').scrollTop = 1e9; }
}
// he cannot be reached right now: her last message did not get to him, and nothing came after it
function unreachable(){ const last = S.msgs[S.msgs.length - 1]; return unsent(last); }
// 线下: whose turn is on its way ({ id, name }, taken when she sends), so the switch's wait names him, and her words go back
// to his own draft if the switch refuses to send (code 'moved')
let sayingFor = null;
function keepDraftFor(who, text){
  try {
    const k = D.key('chat', who.id), s = D.tabOnly ? window.sessionStorage : window.localStorage, was = s.getItem(k) || '';
    s.setItem(k, was.trim() ? was + '\n' + text : text);
  } catch(e){ console.error(e); }
  if (M.currentId === who.id && current === 'chat') restoreDraft();   // still (or again) his chat: back in the box
}
async function say(text){
  if (!text || busy) return;
  busy = true; sayingFor = { id: M.currentId, name: S.name }; const mine = sayingFor; renderScene();   // 线下: the switch waits while she is sending
  try {
    const o = Object.assign({ window: settings.window, inner: look.inner !== 'off', actions: look.actions !== 'off', call: current === 'call' }, window.ModuScheduler ? ModuScheduler.sendOptions() : {});
    if (M.scene) await M.scene.send(text, settings, o);   // 线下: her turn through the switch (texting when it is off)
    else await M.send(text, settings, o);
  }
  catch(err){
    showTyping(false); renderPresence();
    // 线下: she opened someone else before this first message could go: it went nowhere, and she is told so
    if (err && err.code === 'moved') { keepDraftFor(mine, text); toast(T('chat.scene.moved', { name: mine.name })); return; }
    if (current === 'call') { $('caption').textContent = T('chat.unsent') + (DEV ? ' ' + err.message : ''); return; }
    // for developers, the plain reason (errWords: 模型名可能不对, 没有余额 …) and the service's number
    $('log').appendChild(unsentLine(err && err.code ? errWords(err) + (err.status ? ` (HTTP ${err.status})` : '') : err.message, err && M.door && M.door.outside() ? err.code : '')); $('log').scrollTop = 1e9;
  }
  finally {
    busy = false; typingFor = null; sayingFor = null; showTyping(false); renderScene();
    // the header's 对方正在输入… comes down too, once his bubbles (if any) have played: no reply, a failure, 已读 only
    const p = playing; p.then(() => { if (!busy && p === playing) setReplyComing(false); });
  }
}
$('sendForm').onsubmit = e => {
  e.preventDefault();
  // while he is still answering her last one, what she typed stays in the box (say would drop it, and it would be gone)
  const text = $('text').value.trim(); if (!text || busy) return;
  $('text').value = ''; D.clear('chat'); textChanged();
  say(text);
};
M.on((ev, data) => {
  if (ev === 'message' && cardKind(data)) { if (current === 'chat') { addMsg(data); $('log').scrollTop = 1e9; } return; }   // a neutral card: nobody's words
  if (ev === 'message' && current === 'chat') { showTyping(false); if (data.is_user) { if (!drawn.has(data)) addMsg(data); $('log').scrollTop = 1e9; } else playMsg(data); }
  if (ev === 'message' && !data.is_user) { for (const s of document.querySelectorAll('#log .sysline.unsent')) s.remove(); renderPresence(); }
  // the lock screen (and home) follow what came while she was away: the catch-up's messages arrive after the
  // screen is drawn, so it is drawn again then (his newest message as the notification), never the old one until she unlocks
  if ((ev === 'message' && !data.is_user && !cardKind(data)) || ev === 'loaded') { if (current === 'lock' && !$('lk').hidden) renderLock(); else if (current === 'home') renderHome(); }
  if (ev === 'message' && !data.is_user && look.voice && current !== 'call' && !cardApp(data)) { const t = hisParts(data).filter(p => p.kind === 'say').map(p => p.text).join('\n'); if (t) speak(t); }
  if (ev === 'records' && current === 'chat') for (const d of $('log').querySelectorAll('.appcard')) { const a = A.get(d.dataset.card); if (a && (a.records || []).includes(data.type)) fillCard(d); }
  if (ev === 'message' && current === 'call') callHears(data);
  if (ev === 'phase' && data === 'speaking' && (current === 'chat' || current === 'call') && (!typingFor || typingFor === M.currentId)) { showTyping(true); if (current === 'chat') setReplyComing(true); }
  // her own turn (busy: say() is waiting) while his mind thinks: the typing sign is up from then on, not only once the
  // answer is in (R05). An app's turn and a reply he books for later (asleep: no 'thinking') show nothing
  if (ev === 'phase' && data === 'thinking' && busy && current === 'chat') { typingFor = M.currentId; showTyping(true); setReplyComing(true); }
  if (ev === 'door' && busy && current === 'chat') doorSaid(data);
  if (ev === 'phase' && current === 'call') $('noface').dataset.phase = data;
  // 线下: the switch waits while he answers, and is free again once his reply has played
  if ((ev === 'phase' || ev === 'message') && current === 'chat') { renderScene(); playing.then(() => setTimeout(renderScene, 0)); }
  if (ev === 'loaded' && M.scene) M.scene.ready().then(() => { if (current === 'chat') renderScene(); });
  if (ev === 'presence') renderPresence();
  if (ev === 'memory' && current === 'memory' && !document.querySelector('#mem textarea')) renderMemory();
  if (ev === 'memoryjob') { memJob = data && data.running ? data : null; if (current === 'memory') renderJob(); }
  if (ev === 'avatar') setAvatars();
  if (ev === 'bridge') renderBridge(data);
  if (ev === 'error'){ const at = String(data).indexOf('出错记录'); if (at < 0) toast(data); else problem(T('save.fail.title'), String(data).slice(0, at), String(data).slice(at), { later: true }); }
  if (ev === 'loaded') setAvatars();
  if (ev === 'loaded' || ev === 'pronouns') { applyWords(); renderPresence(); }   // the words follow his pronoun
  if (ev === 'contacts' && current === 'chats') renderChats();
});
$('voiceBtn').onclick = () => { look.voice = !look.voice; saveLook(); $('voiceIcon').setAttribute('href', look.voice ? '#i-sound' : '#i-mute'); toast(T(look.voice ? 'chat.voice.on' : 'chat.voice.off')); };
$('micBtn').onclick = () => toast(T('chat.mic'));
// ＋ in the chat: a sheet of every ready app's chatActions (钱包's 发红包 and 转账,
// 一起听…); a tap calls that app's chatAction(id, ctx) with the same ctx as mount. No app offers one: a toast.
function chatActions(){
  const out = [];
  for (const a of A.list()) if (a.status === 'ready' && Array.isArray(a.chatActions) && typeof a.chatAction === 'function')
    for (const x of a.chatActions) if (x && x.id) out.push({ app: a, id: String(x.id), icon: x.icon || a.icon, title: x.title || a.title });
  return out;
}
$('plusBtn').onclick = () => {
  const list = chatActions();
  if (!list.length) { toast(T('chat.plus')); return; }
  sheet(`<div class="opts chatacts">${list.map((x, i) => `<button data-act="${i}"><span><svg class="ic"><use href="#${esc(x.icon)}"/></svg>${esc(T(x.title))}</span></button>`).join('')}</div><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
      const x = list[Number(b.dataset.act)]; closeSheet();
      try { const r = x.app.chatAction(x.id, appCtx()); if (r && r.catch) r.catch(e => console.error(e)); } catch(e){ console.error(e); }
    });
  });
};
// the chat's own settings: 主动 is a switch here;
// every ready app's contactActions ([{ id, title }]) are listed here too, for him: a tap opens that app
// for the one whose chat this is (go('app:<id>', { contact, action })); the app reads ctx.action
function contactActions(){
  const out = [];
  for (const a of A.list()) if (a.status === 'ready' && Array.isArray(a.contactActions))
    for (const x of a.contactActions) if (x && x.id) out.push({ app: a, id: String(x.id), title: x.title || a.title });
  return out;
}
$('chatMenu').onclick = () => sheet(`<h3></h3><div class="opts">${contactActions().map((x, i) => `<button data-cact="${i}">${esc(T(x.title, { name: S.name }))}</button>`).join('')}${DEV ? `<button id="cmCall">${esc(T('chat.menu.call'))}</button>` : ''}<button id="cmMem">${esc(T('chat.menu.memory'))}</button><button id="cmDerive">${esc(T('chat.menu.derive'))}</button><button id="cmDel">${esc(T('chat.menu.delete'))}</button>
  ${M.scene ? `<button id="cmScene"><span>${esc(T('chat.menu.scene'))}</span><span class="switch ${M.scene.is() ? 'on' : ''}"></span></button>` : ''}
  <button id="cmInner"><span>${esc(T('chat.menu.inner'))}</span><span class="switch ${look.inner !== 'off' ? 'on' : ''}"></span></button>
  <button id="cmPro"><span>${esc(T('chat.menu.proactive'))}<span class="tag">${esc(T('tag.soon'))}</span></span><span class="switch off"></span></button></div><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
  el.querySelector('h3').textContent = S.name;
  const cacts = contactActions();
  el.querySelectorAll('[data-cact]').forEach(b => b.onclick = () => { const x = cacts[Number(b.dataset.cact)]; closeSheet(); if (x) go('app:' + x.app.id, { contact: M.currentId, action: x.id, from: 'chat' }); });
  // 视频通话 is 开发中: his chat points to it only with the developer switch on (the camera above too)
  if (el.querySelector('#cmCall')) el.querySelector('#cmCall').onclick = () => { closeSheet(); go('call'); };
  el.querySelector('#cmMem').onclick = () => { closeSheet(); go('memory'); };
  el.querySelector('#cmDerive').onclick = () => { closeSheet(); derive(); };
  el.querySelector('#cmDel').onclick = () => { const c = M.current(); if (c) deleteSheet(c); };
  el.querySelector('#cmPro').onclick = () => soonCard('proactive');
  // 线下: on or off for him; not while a reply of his is coming
  if (el.querySelector('#cmScene')) el.querySelector('#cmScene').onclick = async () => {
    if (busy || replyComing) {   // the one answering may be someone else: name him, not the chat she has open
      const c = typingFor && (M.contacts || []).find(x => x && x.id === typingFor);
      toast(T('chat.scene.wait', { name: (sayingFor && sayingFor.name) || (c && c.name) || S.name })); return;
    }
    await sceneFlip(!M.scene.is()); el.querySelector('#cmScene .switch').classList.toggle('on', M.scene.is()); closeSheet();
  };
  el.querySelector('#cmInner').onclick = () => { look.inner = look.inner === 'off' ? 'tap' : 'off'; saveLook(); el.querySelector('#cmInner .switch').classList.toggle('on', look.inner !== 'off'); renderChat(); };
  // 聊天设置 first, where WeChat has it
  el.querySelector('.opts').insertAdjacentHTML('afterbegin', `<button id="cmSet"><span>${esc(T('chat.menu.settings'))}</span><span class="val">›</span></button>`);
  el.querySelector('#cmSet').onclick = () => chatSettings();
});

// ---------- 聊天设置 ----------
// His picture, hers, her name, her pronoun and the chat background, in one sheet: from 聊天 ⋯ or a tap on his picture or
// name at the top of the chat. His picture goes in his folder (as 美化 does it); hers, her name and her
// pronoun are her profile in her own store (her profile record, her-store.js), so they stay hers whoever is open; the chat
// background is a look of this phone (look.chatBg, like the wallpaper), shrunk to phone size. Nothing leaves the device.
const herProfile = () => M.herProfile ? M.herProfile() : { name:'', avatar:'', pronouns:'' };
const HER_PRON = () => [['she/her', T('settings.pronoun.she')], ['he/him', T('settings.pronoun.he')], ['they/them', T('settings.pronoun.they')]];
const CHAT_BG = () => [['', T('chat.set.bg.default')], ['photo', T('chat.set.bg.photo')]];
function chatSettings(){
  const me = herProfile(), av = (url, id) => `<span class="av sm" ${id}${url ? ` style="background-image:url('${esc(url)}')"` : ''}></span>`;
  sheet(`<h3>${esc(T('chat.set.title'))}</h3><div class="opts chatset">
    <button id="csHis"><span></span><span class="val">${av(S.avatarURL, 'data-av')} ›</span></button>
    <button id="csMine"><span>${esc(T('chat.set.mine'))}</span><span class="val">${av(me.avatar, 'data-herav')} ›</span></button>
    <button id="csName"><span>${esc(T('chat.set.name'))}</span><span class="val"><span class="cs-honor" id="csNameHonor" hidden></span><span id="csNameV"></span> ›</span></button>
    <button id="csHonor"${'honors' in M ? '' : ' hidden'}><span>${esc(T('honor.title'))}</span><span class="val"><span id="csHonorV"></span> ›</span></button>
    <button id="csPron"><span>${esc(T('chat.set.pron'))}</span><span class="val">${esc(label(HER_PRON(), me.pronouns || 'she/her'))} ›</span></button>
    <button id="csBg"><span>${esc(T('chat.set.bg'))}</span><span class="val">${esc(look.chatBg ? T('chat.set.bg.custom') : T('chat.set.bg.default'))} ›</span></button>
    </div><button class="btn2" data-close>${esc(T('ok'))}</button>`, el => {
    el.querySelector('#csHis span').textContent = T('chat.set.his', { name: S.name });
    el.querySelector('#csNameV').textContent = me.name || T('chat.set.name.none');
    el.querySelector('#csHis').onclick = () => { closeSheet(); $('avatarFile').click(); };
    el.querySelector('#csMine').onclick = () => { closeSheet(); $('herAvatarFile').click(); };
    el.querySelector('#csName').onclick = () => herNameSheet();
    el.querySelector('#csHonor').onclick = () => honorSheet();
    honorRows(el);   // 我的称号 (screens/honor.js): how many she has, and the one beside her name
    el.querySelector('#csPron').onclick = () => choose(T('chat.set.pron'), HER_PRON(), me.pronouns || 'she/her', v => saveHer({ pronouns: v }, 'chat.set.saved'));
    el.querySelector('#csBg').onclick = () => choose(T('chat.set.bg'), CHAT_BG(), look.chatBg ? 'photo' : '', v => {
      if (v === 'photo') $('chatBgFile').click(); else { look.chatBg = ''; saveLook(); chatSettings(); }
    });
  });
}
async function saveHer(patch, said){
  try { await M.setHerProfile(patch); toast(T(said)); } catch(e){ toast(T('chat.set.fail')); }
  chatSettings();
}
function herNameSheet(){
  const me = herProfile();
  sheet(`<h3>${esc(T('chat.set.name'))}</h3><p></p><input type="text" id="herName" maxlength="30" value="${esc(me.name)}" placeholder="${esc(T('chat.set.name.placeholder'))}"><button class="btn" id="herNameOk">${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('p').textContent = T('chat.set.name.hint', { name: S.name });
    const inp = el.querySelector('#herName'), ok = () => saveHer({ name: inp.value.trim() }, 'chat.set.saved');
    el.querySelector('#herNameOk').onclick = ok; inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) ok(); };
  });
}
// a picture she picked, made small enough for this phone's storage: a square one (cut toward the top, where a face is) or
// one no longer than max on its long side
function shrinkPicture(f, max, square){
  return new Promise((res, rej) => {
    const img = new Image(); img.onload = () => {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      if (square){ const s = Math.min(img.width, img.height); c.width = c.height = Math.min(max, s); g.drawImage(img, (img.width - s) / 2, (img.height - s) * 0.22, s, s, 0, 0, c.width, c.height); }
      else { const k = Math.min(1, max / Math.max(img.width, img.height)); c.width = img.width * k; c.height = img.height * k; g.drawImage(img, 0, 0, c.width, c.height); }
      URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', .82));
    }; img.onerror = () => { URL.revokeObjectURL(img.src); rej(new Error('picture')); }; img.src = URL.createObjectURL(f);
  });
}
$('herAvatarFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { await saveHer({ avatar: await shrinkPicture(f, 240, true) }, 'chat.set.done'); } catch { toast(T('chat.set.fail')); } };
$('chatBgFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { look.chatBg = await shrinkPicture(f, 1200, false); saveLook(); toast(T('chat.set.done')); } catch { toast(T('chat.set.fail')); }
};
for (const el of [document.querySelector('#s-chat .bar .av'), document.querySelector('#s-chat .bar .whobox')]) if (el){ el.style.cursor = 'pointer'; el.addEventListener('click', () => chatSettings()); }

// ---------- 声音 (browser voice) ----------
function voices(){
  if (!('speechSynthesis' in window)) return [];
  const all = speechSynthesis.getVoices().filter(v => /^zh|^en/i.test(v.lang));
  return all.filter(v => /^zh/i.test(v.lang)).concat(all.filter(v => !/^zh/i.test(v.lang)));
}
// his voice is a man's unless she picks another (voice.js): a known male voice, else one not known to
// be a woman's; none → nothing is read, and she is told once where to pick one
const VOICE = window.ModuVoice;
// a bad default voice is worse than none: no voice at all unless his card
// or his params carry an approved one: then no 朗读, no 声音, no 说话 or 声音 in the call, and nothing is read
function voiceOffered(){ return !!(VOICE && VOICE.offered && VOICE.offered(S.card || null, M.params ? M.params.get() : null)); }
function voiceApproved(){ return VOICE && VOICE.approved ? VOICE.approved(S.card || null, M.params ? M.params.get() : null) : null; }
function showVoice(){
  const on = voiceOffered();
  for (const el of [$('voiceBtn'), $('voiceSwitch2'), $('callMic'), $('callSpk'), document.querySelector('#s-home .app[data-go="voice"]')]) if (el) el.style.display = on ? '' : 'none';
  if (!on && current === 'voice') go('home');
}
M.on(ev => { if (ev === 'loaded' || ev === 'params') showVoice(); });
showVoice();
// the dev face page (设置 → 开发者) reads his lines aloud only when he has an approved device voice and her voice
// switch is on: then the link names that voice (?voice=on&vname=); otherwise it opens silent (the face page is off by default)
$('faceLink').onclick = () => {
  const a = voiceApproved(), v = a && look.voice && (!a.engine || a.engine === 'browser') ? hisVoice('') : null;
  $('faceLink').href = '../face/index.html' + (v && v.name ? '?voice=on&vname=' + encodeURIComponent(v.name) : '');
};
function hisVoice(t){ const a = voiceApproved(); return VOICE ? VOICE.pick(('speechSynthesis' in window) ? speechSynthesis.getVoices() : [], { lang: (a && a.lang) || VOICE.langOf(t), name: look.voiceName || (a && a.name) || '' }) : null; }
let toldNoMale = false;
// cb.start / cb.end let the video call move his mouth while the voice plays
function speak(t, cb = {}, waited){
  if (!('speechSynthesis' in window) || !voiceOffered()) { if (cb.end) cb.end(false); return; }
  // the list of voices comes a moment after the page opens (Chrome): wait for it once, so the first message
  // is not read by the browser's default voice (often a woman's)
  if (!waited && !speechSynthesis.getVoices().length && speechSynthesis.addEventListener){
    let done = false; const go = () => { if (done) return; done = true; speechSynthesis.removeEventListener('voiceschanged', go); speak(t, cb, true); };
    speechSynthesis.addEventListener('voiceschanged', go); setTimeout(go, 1500); return;
  }
  const u = new SpeechSynthesisUtterance(plain(t));
  const v = hisVoice(t);
  if (!v && speechSynthesis.getVoices().length) { if (!toldNoMale) { toldNoMale = true; toast(T('voice.nomale.toast')); } if (cb.end) cb.end(false); return; }
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = VOICE && VOICE.langOf(t) === 'en' ? 'en-US' : 'zh-CN';
  u.rate = Number(look.rate) || 1;
  let started = false;
  u.onstart = () => { started = true; if (cb.start) cb.start(); };
  u.onend = u.onerror = () => { if (cb.end) cb.end(started); };
  speechSynthesis.cancel(); speechSynthesis.speak(u);
  // no voice within 3 s (none installed, or audio still locked): say so, the caller falls back
  if (cb.end) setTimeout(() => { if (!started) { speechSynthesis.cancel(); cb.end(false); } }, 3000);
}
const RATES = () => [['0.8', T('voice.rate.slow')], ['1', T('voice.rate.normal')], ['1.25', T('voice.rate.fast')]];
function renderVoice(){
  $('voiceSw').classList.toggle('on', !!look.voice);
  const vs = voices(), dflt = hisVoice('你好');
  const chosen = look.voiceName && vs.some(v => v.name === look.voiceName) ? look.voiceName : dflt ? dflt.name : '';
  $('voicePick').innerHTML = vs.length ? (chosen ? '' : `<option value="" selected>${esc(T('voice.nomale'))}</option>`) + vs.map(v => `<option ${v.name === chosen ? 'selected' : ''}>${esc(v.name)}</option>`).join('') : `<option>${esc(T('voice.voice.default'))}</option>`;
  $('vRate').textContent = (RATES().find(r => Number(r[0]) === Number(look.rate)) || RATES()[1])[1] + ' ›';
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { if (current === 'voice') renderVoice(); };
$('voiceSwitch').onclick = () => { look.voice = !look.voice; saveLook(); renderVoice(); };
$('voicePick').onchange = () => { look.voiceName = $('voicePick').value; saveLook(); };
$('voiceTry').onclick = () => { const last = lastHis(); speak(last ? last.mes : T('voice.try.default')); };

// ---------- 记忆 ----------
// grouped (按时间: by month; 按类别: summary, his, hers, brought), pinned first, with a search.
// A long list opens with only its first group open; a closed group draws nothing until tapped.
let memSort = 'time'; try { if (localStorage.getItem('modu-memory-sort') === 'kind') memSort = 'kind'; } catch {}
const memOpen = new Map();   // group key → open, for this visit
const MEM_TOOLS_FROM = 6, MEM_OPEN_ALL = 60;
function memWhen(it){ return it.kind === 'summary' && it.to && it.to !== it.date ? T('memory.range', { from: dayText(it.date), to: dayText(it.to) }) : dayText(it.date); }
function memCard(it){
  const c = document.createElement('button'); c.className = 'mcard' + (it.kind === 'summary' ? ' sum' : '');
  const tags = [memWhen(it)];
  if (it.voice === 'hers') tags.push(T('memory.tag.hers'));
  if (it.pinned) tags.push(T('memory.group.pinned'));
  const small = tags.filter(Boolean).join(' · ');
  c.innerHTML = `${esc(it.text)}${small ? `<small>${esc(small)}</small>` : ''}`;
  c.onclick = () => editCard(c, it);
  return c;
}
const newest = (a, b) => (b.date || '').localeCompare(a.date || '') || (b.file || '').localeCompare(a.file || '');
function memGroups(all){
  const pinned = all.filter(m => m.pinned).sort(newest), rest = all.filter(m => !m.pinned);
  const groups = [];
  if (pinned.length) groups.push({ key: 'pinned', label: T('memory.group.pinned'), items: pinned });
  if (memSort === 'kind'){
    const sums = rest.filter(m => m.kind === 'summary').sort(newest);
    const facts = rest.filter(m => m.kind !== 'summary');
    groups.push({ key: 'summary', label: T('memory.group.summary'), items: sums },
                { key: 'his', label: T('memory.group.his', { name: S.name || 'TA' }), items: facts.filter(m => m.voice !== 'hers' && m.voice !== 'imported').sort(newest) },
                { key: 'hers', label: T('memory.group.hers'), items: facts.filter(m => m.voice === 'hers').sort(newest) },
                { key: 'imported', label: T('memory.group.imported'), items: facts.filter(m => m.voice === 'imported').sort(newest) });
  } else {
    // his latest summary stays on top; then the rest by month, newest first
    const sum = rest.filter(m => m.kind === 'summary').slice(-1)[0];
    if (sum) groups.push({ key: 'top', label: T('memory.group.summary'), items: [sum] });
    const months = new Map();
    for (const m of rest.filter(m => m.kind !== 'summary').sort(newest)){
      const d = /^(\d{4})-(\d{2})/.exec(m.date || ''), k = d ? d[1] + '-' + d[2] : 'nodate';
      if (!months.has(k)) months.set(k, { key: 'm' + k, label: d ? T('memory.group.month', { y: d[1], m: Number(d[2]) }) : T('memory.group.nodate'), items: [] });
      months.get(k).items.push(m);
    }
    groups.push(...months.values());
  }
  return groups.filter(g => g.items.length);
}
// with her own memory, 记忆 says so, shows what it recalled lately, and links out
function renderOutsideMemory(box){
  const src = M.memorySource, name = S.name || 'TA';
  const c = document.createElement('div'); c.className = 'mcard msource';
  c.innerHTML = `<b></b><p></p>${src.last ? '<small class="mlast" style="white-space:pre-line"></small>' : ''}<div class="row">${src.link ? '<a class="btn2" target="_blank" rel="noopener noreferrer"></a>' : ''}<button class="back"></button></div>`;
  c.querySelector('b').textContent = T('memory.source.title');
  c.querySelector('p').textContent = T('memory.source.text', { name, source: src.id });
  if (src.last) c.querySelector('.mlast').textContent = src.last;
  if (src.link){ const a = c.querySelector('a'); a.href = src.link; a.textContent = T('memory.source.open'); }
  c.querySelector('.back').textContent = T('memory.source.back');
  c.querySelector('.back').onclick = async () => { src.use(null); await M.refreshLife(); renderMemory(); };
  box.appendChild(c);
  renderWaiting(box, src, name);
}
// while her own memory cannot be reached, what happened waits on the phone for him: 记忆 says so, and how many turns
// wait. Nothing is written as memory meanwhile.
let memWaitSeq = 0;   // only the newest look draws: two memorywait events close together leave one card
async function renderWaiting(box, src, name){
  if (typeof src.waiting !== 'function') return;   // a core without the queue
  const mine = ++memWaitSeq;
  let all = 0, turns = 0;
  try { all = await src.waiting(); turns = await src.waiting('chat'); } catch { all = 0; }
  if (mine !== memWaitSeq) return;
  for (const old of box.querySelectorAll('.mwait')) old.remove();
  if (!all || !box.isConnected) return;
  const w = document.createElement('div'); w.className = 'mcard mwait'; w.setAttribute('role', 'status');
  w.innerHTML = '<b></b><small></small>';
  w.querySelector('b').textContent = T('memory.wait.title', { name });
  w.querySelector('small').textContent = turns ? T('memory.wait.turns', { name, n: turns }) : T('memory.wait.other', { name, n: all });
  box.appendChild(w);
}
let memSourceSaid = '';
M.on((ev, d) => { if (ev === 'memorysource' && d && d.ok === false && memSourceSaid !== d.id){ memSourceSaid = d.id; toast(T('memory.source.off', { source: d.id })); } });
M.on(ev => { if (ev === 'memorywait' && current === 'memory' && M.memorySource && M.memorySource.outside && !document.querySelector('#mem textarea')) renderMemory(); });
if (M.memorySource && M.memorySource.own) M.memorySource.own.useSettings(() => settings);   // a core elsewhere may have none
function renderMemory(){
  const box = $('mem'), all = S.memory, q = $('memSearch').value.trim().toLowerCase();
  box.innerHTML = '';
  if (M.memorySource && M.memorySource.outside){ $('memTools').hidden = true; renderOutsideMemory(box); return; }
  renderFail(box);
  renderJob();   // 正在整理…, first, while the core works
  $('memTools').hidden = all.length < MEM_TOOLS_FROM && !q;
  for (const b of document.querySelectorAll('#memTools [data-sort]')) b.classList.toggle('on', b.dataset.sort === memSort);
  if (!all.length){ if (!memJob) { const e = document.createElement('div'); e.className = 'empty'; e.textContent = T('memory.empty'); box.appendChild(e); } return; }
  const frag = document.createDocumentFragment();
  if (q){
    const found = all.filter(m => String(m.text || '').toLowerCase().includes(q)).sort((a, b) => (!!b.pinned - !!a.pinned) || newest(a, b));
    const h = document.createElement('div'); h.className = 'hint'; h.textContent = found.length ? T('memory.found', { n: found.length }) : T('memory.found.none'); frag.appendChild(h);
    for (const it of found) frag.appendChild(memCard(it));
  } else {
    const groups = memGroups(all), many = all.length > MEM_OPEN_ALL;
    let first = true;
    for (const g of groups){
      // a long list: pinned, his latest summary and the first group open, the rest closed until she taps them
      const open = memOpen.has(g.key) ? memOpen.get(g.key) : (!many || g.key === 'pinned' || g.key === 'top' || first);
      if (g.key !== 'pinned' && g.key !== 'top') first = false;
      const h = document.createElement('button'); h.className = 'mgroup' + (open ? ' on' : ''); h.dataset.key = g.key;
      h.innerHTML = '<span></span><small></small>'; h.querySelector('span').textContent = g.label; h.querySelector('small').textContent = g.items.length;
      h.setAttribute('aria-expanded', open ? 'true' : 'false');
      h.onclick = () => { memOpen.set(g.key, !open); renderMemory(); };
      frag.appendChild(h);
      if (open) for (const it of g.items) frag.appendChild(memCard(it));
    }
    const h = document.createElement('div'); h.className = 'hint'; h.textContent = T('memory.hint'); frag.appendChild(h);
  }
  box.appendChild(frag);
}
let memTyping = null;
$('memSearch').addEventListener('input', () => { clearTimeout(memTyping); memTyping = setTimeout(renderMemory, 120); });
for (const b of document.querySelectorAll('#memTools [data-sort]')) b.onclick = () => {
  memSort = b.dataset.sort; memOpen.clear(); try { localStorage.setItem('modu-memory-sort', memSort); } catch {}
  renderMemory();
};
// whose words a memory is in. Only his and hers can be turned round (an imported one keeps its wording).
function whoChoice(voice){
  return `<div class="who"><button data-v="hers" class="${voice === 'hers' ? 'on' : ''}">${esc(T('memory.who.mine'))}</button><button data-v="his" class="${voice !== 'hers' ? 'on' : ''}">${esc(T('memory.who.his', { name: S.name || 'TA' }))}</button></div>`;
}
function editCard(c, it){
  if (c.querySelector('textarea')) return;
  const div = document.createElement('div'); div.className = c.className;
  const turnable = it.kind !== 'summary' && it.voice !== 'imported';
  div.innerHTML = `<textarea></textarea>${turnable ? whoChoice(it.voice) : ''}<div class="row"><button class="del">${esc(T('delete'))}</button><button class="pin">${esc(T(it.pinned ? 'memory.unpin' : 'memory.pin'))}</button><button class="cancel">${esc(T('cancel'))}</button><button class="ok">${esc(T('save'))}</button></div>`;
  div.querySelector('textarea').value = it.text; c.replaceWith(div);
  const ta = div.querySelector('textarea'); ta.focus(); ta.style.height = ta.scrollHeight + 'px';
  let voice = it.voice === 'hers' ? 'hers' : 'his';
  for (const b of div.querySelectorAll('.who button')) b.onclick = () => { voice = b.dataset.v; for (const x of div.querySelectorAll('.who button')) x.classList.toggle('on', x === b); };
  div.querySelector('.cancel').onclick = renderMemory;
  div.querySelector('.ok').onclick = async () => { const t = ta.value.trim(); if (!t) return; await M.editMemory(it, t, turnable ? { voice } : {}); renderMemory(); toast(T('memory.toast.saved')); };
  div.querySelector('.pin').onclick = async () => { const on = !it.pinned; await M.pinMemory(it, on); renderMemory(); toast(T(on ? 'memory.toast.pinned' : 'memory.toast.unpinned')); };
  div.querySelector('.del').onclick = async () => { await M.deleteMemory(it); renderMemory(); toast(T('memory.toast.deleted')); };
}
$('memPen').onclick = () => sheet(`<h3>${esc(T('memory.title'))}</h3><div class="opts"><button id="mAdd">${esc(T('memory.add'))}</button><button id="mDerive">${esc(T('memory.derive'))}</button>${M.memorySource && M.memorySource.own ? `<button id="mMeaning">${esc(T('memory.meaning'))}</button>` : ''}</div><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
  // she says whose words they are before it is saved: "我" is her, or "我" is him
  el.querySelector('#mAdd').onclick = () => sheet(`<h3>${esc(T('memory.add'))}</h3><textarea id="mText" rows="3"></textarea><p>${esc(T('memory.add.who'))}</p><div class="opts" id="mWho"><button data-v="hers">${esc(T('memory.add.who.mine'))}</button><button data-v="his">${esc(T('memory.add.who.his', { name: S.name || 'TA' }))}</button></div><button class="btn" id="mSave">${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el2 => {
    el2.querySelector('#mText').focus();
    let voice = '';
    for (const b of el2.querySelectorAll('#mWho button')) b.onclick = () => { voice = b.dataset.v; for (const x of el2.querySelectorAll('#mWho button')) x.classList.toggle('on', x === b); };
    el2.querySelector('#mSave').onclick = async () => {
      const t = $('mText').value.trim(); if (!t) return;
      if (!voice){ toast(T('memory.add.who.need')); return; }
      closeSheet(); await M.addMemory(t, 'fact', { voice }); renderMemory();
    };
  });
  el.querySelector('#mDerive').onclick = () => { closeSheet(); derive(); };
  // finding by meaning with her own key (off by default); the key stays with her other settings, in this browser
  const mm = el.querySelector('#mMeaning');
  if (mm) mm.onclick = () => { const m = settings.meaning || {}; sheet(`<h3>${esc(T('memory.meaning'))}</h3><p>${esc(T('memory.meaning.sub', { name: S.name || 'TA' }))}</p><input id="mmEnd" placeholder="${esc(T('memory.meaning.endpoint'))}"><input id="mmModel" placeholder="${esc(T('memory.meaning.model'))}"><input id="mmKey" type="password" autocomplete="off" placeholder="${esc(T('memory.meaning.key'))}"><button class="btn" id="mmOn"></button><button class="btn2" id="mmForget">${esc(T('memory.meaning.forget'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el3 => {
    $('mmEnd').value = m.endpoint || ''; $('mmModel').value = m.model || ''; $('mmKey').value = m.key || '';
    $('mmOn').textContent = T(m.on ? 'memory.meaning.off' : 'memory.meaning.on');
    $('mmOn').onclick = () => { settings.meaning = { on: !m.on, endpoint: $('mmEnd').value.trim(), model: $('mmModel').value.trim(), key: $('mmKey').value.trim() }; persist(); closeSheet(); toast(T('memory.meaning.saved')); };
    $('mmForget').onclick = async () => { await M.memorySource.own.forgetVectors(); closeSheet(); toast(T('memory.meaning.forgot')); };
  }); };
});
// 整理 is a job of the core (derive in the core, the event 'memoryjob'): it goes on while she is elsewhere,
// and 记忆 shows it at the top, 正在整理… with how far along it is, until it is done (not a toast that goes).
// The page knows the job only from the core's events, so a core running elsewhere works the same.
let memJob = null;
function renderJob(){
  const box = $('mem'), j = memJob;
  let card = box.querySelector('.mjob');
  if (!j) { if (card) card.remove(); return; }
  if (!card) { card = document.createElement('div'); card.className = 'mcard mjob'; card.setAttribute('role', 'status'); card.innerHTML = '<b></b><small></small><div class="mjob-bar"><i></i></div>'; box.prepend(card); }
  card.querySelector('b').textContent = T('memory.job.working');
  card.querySelector('small').textContent = j.total > 1 ? T('memory.job.progress', { done: j.done, total: j.total, n: j.found }) : T('memory.job.one');
  card.classList.toggle('parts', j.total > 1);
  card.querySelector('i').style.width = j.total > 1 ? Math.max(4, Math.round(j.done / j.total * 100)) + '%' : '';
}
// why the last 整理 came to nothing: a toast is gone before she can read it, so this stays at the top of 记忆, with 复制原文,
// until she closes it or taps 整理 again. Only here and only for him: nothing is saved.
let memFail = null;
function renderFail(box){
  if (!memFail || memFail.who !== M.currentId) return;
  const card = document.createElement('div'); card.className = 'mcard mfail'; card.setAttribute('role', 'alert');
  card.innerHTML = '<div class="opt why"></div><button class="btn2" type="button"></button>';
  showWhy(card.firstChild, memFail);
  card.lastChild.textContent = T('ok'); card.lastChild.onclick = () => { memFail = null; card.remove(); };
  box.prepend(card);
}
async function derive(){
  if (current !== 'memory') toast(T('memory.job.working'));
  if (memJob) return;   // the same job: never a second one
  const fail = (text, raw) => { memFail = { who: M.currentId, text, raw: raw || text }; };
  memFail = null; const was = document.querySelector('#mem .mfail'); if (was) was.remove();
  try {
    const items = await M.deriveMemory(settings);
    if (!items.length && items.unread) fail(T('memory.toast.unread'));
    toast(items.length ? T('memory.toast.done', { n: items.length }) : T(items.unread ? 'memory.toast.unread' : 'memory.toast.none'));
  }
  catch(e){ fail(T('memory.toast.failed') + errWords(e), rawOf(e, settings)); toast(T('memory.toast.failed') + e.message.slice(0, 30)); }
  finally { if (current === 'memory' && !document.querySelector('#mem textarea')) renderMemory(); }
}

// ---------- 身体: 虚拟形象 + 关联设备 ----------
const MOOD_LABEL = e => T('mood.' + (STICKERS[e] ? e : 'neutral'));
function moodChip(el, e){ const em = moodEmoji(e); el.innerHTML = (em ? `<span class="emoji">${esc(em)}</span>` : em === '' ? '' : `<svg class="ic"><use href="#${STICKERS[e] || 'm-neutral'}"/></svg>`) + esc(MOOD_LABEL(e)); }
function lastMood(){ const m = lastHis(); return (m && m.extra && m.extra.modu_emotion) || 'neutral'; }
// 虚拟形象: his VRM drawn live in the card when there is one (avatar.js), else his picture
let bodyFace = null;
async function renderBody(){
  setAvatars();
  moodChip($('bodyMood'), lastMood());
  const vrm = await vrmSource();
  $('bodyHeading').textContent = T(vrm ? 'body.heading.vrm' : 'body.heading');
  $('bodyText').textContent = T(vrm ? 'body.text.vrm' : DEV ? 'body.text.dev' : 'body.text');
  $('vVrm').textContent = (vrm ? vrm.name : T('body.model.none')) + ' ›';
  $('voiceSw2').classList.toggle('on', !!look.voice);
  $('sBridge2').value = settings.bridge || '';
  renderBridge(M.bridge.status ? { status: M.bridge.status, drivers: M.bridge.drivers } : { status:'off', drivers:[] });
  $('teaserFace').style.backgroundImage = S.avatarURL ? `url("${S.avatarURL}")` : '';
  if (vrm && !bodyFace){
    bodyFace = 'loading'; $('teaserFace').classList.add('live');
    try {
      const A = await import('./avatar.js');
      const f = await A.mount($('teaserFace'), vrm.url, { portrait:true });
      if (current !== 'body') { f.dispose(); bodyFace = null; return; }
      bodyFace = f; f.setEmotion(lastMood());
    } catch(e){ console.warn('avatar:', e); bodyFace = null; $('teaserFace').classList.remove('live'); }
  }
}
function leaveBody(){ if (bodyFace && bodyFace !== 'loading') bodyFace.dispose(); bodyFace = null; $('teaserFace').classList.remove('live'); }
for (const t of document.querySelectorAll('[data-tab]')) t.onclick = () => {
  for (const x of document.querySelectorAll('[data-tab]')) x.classList.toggle('on', x === t);
  $('tab-avatar').hidden = t.dataset.tab !== 'avatar'; $('tab-devices').hidden = t.dataset.tab !== 'devices';
};
$('pickVrm').onclick = () => $('vrmFile').click();
$('vrmFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; await M.setBodyModel(f); vrmCache = undefined; leaveBody(); toast(T('body.model.done')); renderBody(); };
$('voiceSwitch2').onclick = () => { look.voice = !look.voice; saveLook(); renderBody(); };
$('sBridge2').onchange = () => { settings.bridge = $('sBridge2').value.trim(); persist(); M.bridgeConnect(settings.bridge); };
// Which VRM: the one she picked (kept in this browser), else ?vrm=<url>, else, on this PC only,
// ../samples/face.vrm if it is there (gitignored: a developer's own model); else none, and the call
// shows his picture.
let vrmCache;
async function vrmSource(){
  if (vrmCache !== undefined) return vrmCache;
  const own = await M.bodyModel();
  if (own) return vrmCache = { name: own.name, url: URL.createObjectURL(own.blob) };
  // the local face.vrm is a developer's, so it is only looked for with the developer switch on (no 404 for her)
  const want = qs.get('vrm') || (DEV && /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? '../samples/face.vrm' : '');
  if (want) try { const r = await fetch(want, { method:'HEAD' }); if (r.ok) return vrmCache = { name: want.split('/').pop(), url: want }; } catch {}
  return vrmCache = null;
}

// ---------- 视频通话 ----------
// With the 通话 app (apps/call) a call is its session: her words and his go to him
// through s.turn and stay out of the chat; when it ends, one card in the chat (通话时长, a gist; a tap shows the
// transcript). Without that app, each line of the call is a chat message.
let call = null;
const callApp = () => { const a = A.get('call'); return a && a.status === 'ready' && typeof a.live === 'function' ? a : null; };
async function callFor(id){
  if (current.startsWith('app:')) { const ending = closeApp(current.slice(4)); current = ''; await ending; }
  let ok = false;
  try { ok = await M.openContact(id); } catch {}
  if (!ok) { toast(T('import.toast.notopened')); if (!current) go('home'); return; }
  go('call');
}
async function startCall(){
  setAvatars(); renderPresence();
  if (call) return;
  const c = call = { t0: Date.now(), face: null, timer: null, ended: false, live: null };
  const ca = callApp();
  if (ca) try { c.live = ca.live(Object.assign(appCtx(), { session: { begin: o => newSession('call', o, 'call:live') } })); } catch(e){ console.error('call:', e); }
  $('caption').textContent = ''; $('callForm').hidden = true; $('callKeys').classList.remove('on');
  $('callSpk').classList.toggle('on', look.voice !== false);
  moodChip($('callMood'), lastMood()); $('noface').dataset.mood = lastMood(); $('noface').dataset.phase = 'idle';
  c.timer = setInterval(() => { const s = Math.floor((Date.now() - c.t0) / 1000); $('callTime').textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; }, 1000);
  $('callTime').textContent = '00:00';
  $('vrmHost').innerHTML = ''; $('noface').hidden = true;
  const src = await vrmSource();
  if (src){
    try {
      const A = await import('./avatar.js');
      const face = await A.mount($('vrmHost'), src.url);
      if (c.ended) { face.dispose(); return; }
      c.face = face; face.setEmotion(lastMood());
      return;
    } catch(e){ console.warn('avatar:', e); }
  }
  if (c.ended) return;
  $('noface').hidden = false;
  // with no VRM he is his own picture, breathing, in his mood's colour; the file note is for developers only
  $('nofaceNote').textContent = DEV ? T(src ? 'call.noface.fail' : 'call.noface') : '';
}
function endCall(){
  if (!call) return;
  call.ended = true; clearInterval(call.timer);
  if (call.face) call.face.dispose();
  if (call.live) { const l = call.live; Promise.resolve().then(() => l.end()).catch(e => console.error(e)); }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (rec) try { rec.stop(); } catch {}
  $('vrmHost').innerHTML = ''; call = null;
}
// his reply in the call: caption, mood, voice, and his mouth while the voice plays
function callHears(m){
  if (m.is_user || !call) return;
  const e = (m.extra && m.extra.modu_emotion) || 'neutral';
  moodChip($('callMood'), e); $('noface').dataset.mood = e;
  if (call.face) call.face.setEmotion(e);
  const said = hisLine(m.mes);   // his words cleaned as his bubbles: the caption and the voice never carry a card's machinery
  $('caption').textContent = said ? plain(said) : '';
  const talk = on => { if (call && call.face) call.face.setTalking(on); $('noface').classList.toggle('talk', on); };
  const timed = () => { talk(true); setTimeout(() => talk(false), Math.min(12000, 1500 + plain(said).length * 120)); };
  if (!said) return;
  if ($('callSpk').classList.contains('on')) speak(said, { start: () => talk(true), end: ok => { if (ok) talk(false); else timed(); } });
  else timed();
}
// her words in a call: to the call's session (never the chat); without the 通话 app, a chat message
async function callSay(text){
  const c = call; if (!c || !c.live) return say(text);
  if (!text || busy) return;
  busy = true;
  try { const r = await c.live.say(text); if (call === c && r && r.text) callHears({ is_user:false, mes: r.text, extra:{ modu_emotion: r.mood || 'neutral' } }); }
  catch(err){ if (call === c) $('caption').textContent = T('chat.unsent') + (DEV ? ' ' + err.message : ''); }
  finally { busy = false; showTyping(false); }
}
$('callEnd').onclick = () => go('chat');
$('callSpk').onclick = () => { $('callSpk').classList.toggle('on'); $('callSpkIcon').setAttribute('href', $('callSpk').classList.contains('on') ? '#i-sound' : '#i-mute'); if (!$('callSpk').classList.contains('on') && 'speechSynthesis' in window) speechSynthesis.cancel(); };
$('callKeys').onclick = () => { const on = $('callForm').hidden; $('callForm').hidden = !on; $('callKeys').classList.toggle('on', on); if (on) $('callText').focus(); };
$('callForm').onsubmit = e => { e.preventDefault(); const t = $('callText').value.trim(); if (!t) return; $('callText').value = ''; $('caption').textContent = ''; callSay(t); };
// the mic: the browser's own speech recognition where it exists (Chrome, Edge); else type instead
let rec = null;
$('callMic').onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast(T('call.mic.none')); $('callForm').hidden = false; $('callKeys').classList.add('on'); return; }
  if (rec) { try { rec.stop(); } catch {} return; }
  rec = new SR(); rec.lang = 'zh-CN'; rec.interimResults = true; rec.maxAlternatives = 5;
  // his names, heard right: the recognizer is told them where it can take a hint (Chrome's phrases),
  // and what it heard is mended from its other guesses and from names that sound the same (voice.js)
  const his = VOICE ? VOICE.names(S.card, S.name) : [];
  try { if (window.SpeechRecognitionPhrase && 'phrases' in rec) rec.phrases = his.map(n => new SpeechRecognitionPhrase(n, 5)); } catch {}
  const heard = r => { const alts = Array.from({ length: r.length }, (_, i) => r[i].transcript); return VOICE ? VOICE.fixHeard(alts[0], his, alts).text : alts[0]; };
  $('callMic').classList.add('on'); $('caption').textContent = T('call.listening');
  rec.onresult = ev => { const r = ev.results[ev.results.length - 1]; $('caption').textContent = heard(r); if (r.isFinal) { const t = heard(r).trim(); $('caption').textContent = ''; if (t) callSay(t); } };
  rec.onerror = ev => { toast(T('call.mic.fail')); };
  rec.onend = () => { rec = null; $('callMic').classList.remove('on'); };
  try { rec.start(); } catch { rec = null; $('callMic').classList.remove('on'); }
};

// ---------- 美化 ----------
const NIGHT = () => [['auto', T('beauty.night.auto')], ['on', T('beauty.night.on')], ['off', T('beauty.night.off')]];
const BUBBLE = () => [['round', T('beauty.bubble.round')], ['square', T('beauty.bubble.square')]];
const FONT = () => [['system', T('beauty.font.system')], ['serif', T('beauty.font.serif')]];
const STICKER = () => [['line', T('beauty.sticker.line')], ['kaomoji', T('beauty.sticker.kaomoji')], ['both', T('beauty.sticker.both')]];
const WALL = () => [['', T('beauty.wall.default')], ['room', T('beauty.wall.room')], ['photo', T('beauty.wall.photo')]];
const PRON = () => [['he/him', T('settings.pronoun.he')], ['she/her', T('settings.pronoun.she')], ['they/them', T('settings.pronoun.they')]];
const label = (list, v) => (list.find(x => x[0] === v) || list[0])[1];
function applyLook(){
  const r = document.documentElement;
  if (!SKINS.includes(look.skin)) look.skin = 'rouguang';
  const href = `skins/${look.skin}.css`; if ($('skin').getAttribute('href') !== href) $('skin').setAttribute('href', href);
  r.dataset.skin = look.skin; r.dataset.night = look.night; r.dataset.bubble = look.bubble; r.dataset.font = look.font;
  r.dataset.wall = look.wall === 'room' ? 'room' : look.wall ? 'photo' : '';
  $('wpImg').style.backgroundImage = look.wall && look.wall !== 'room' ? `url("${look.wall}")` : '';
  // her own chat background (聊天设置), under a light veil so the bubbles and times stay readable;
  // only a plain base64 picture (as shrinkPicture makes it), never a value that could close the url( )
  const cb = typeof look.chatBg === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(look.chatBg) ? look.chatBg : '';
  $('s-chat').classList.toggle('chatbg', !!cb); $('s-chat').style.setProperty('--chatbg', cb ? `url("${cb}")` : 'none');
  // the phone's own top bar (Android, a home-screen app) follows 夜间: on or off as she set it, or the phone's own
  $('tcDay').content = look.night === 'on' ? '#262628' : '#f6f3ee'; $('tcNight').content = look.night === 'off' ? '#f6f3ee' : '#262628';
}
function renderBeauty(){
  setAvatars();
  $('looks').innerHTML = SKINS.map(s => `<button class="look ${s === look.skin ? 'on' : ''}" data-skin="${s}"><div class="shot" style="background-image:url('skins/${s}.webp')"></div><span>${esc(T('beauty.skin.' + s))}</span></button>`).join('');
  // a tap always answers: the skin it switched to, or that this one is already on (and that her own
  // CSS, when it is on, sits over the skin)
  $('looks').querySelectorAll('[data-skin]').forEach(b => b.onclick = () => {
    const name = T('beauty.skin.' + b.dataset.skin), uc = L.userCSS();
    if (b.dataset.skin === look.skin) return toast(T('beauty.skin.already', { name }));
    look.skin = b.dataset.skin; saveLook(); renderBeauty();
    toast(T(uc.on && uc.css.trim() ? 'beauty.skin.done.css' : 'beauty.skin.done', { name }));
  });
  $('vNight').textContent = label(NIGHT(), look.night) + ' ›';
  $('vWall').textContent = (look.wall && look.wall !== 'room' ? T('beauty.wall.custom') : label(WALL(), look.wall)) + ' ›';
  $('vBubble').textContent = label(BUBBLE(), look.bubble) + ' ›';
  $('vFont').textContent = label(FONT(), look.font) + ' ›';
  $('vSticker').textContent = label(STICKER(), look.sticker) + ' ›';
  $('actSw').classList.toggle('on', look.actions !== 'off');
  const uc = L.userCSS();
  $('vCss').textContent = T(!uc.css.trim() ? 'beauty.css.none' : uc.on ? 'beauty.css.on' : 'beauty.css.off') + ' ›';
  renderLooks();
}
$('actSwitch').onclick = () => { look.actions = look.actions === 'off' ? 'on' : 'off'; saveLook(); renderBeauty(); };
// 我的外观: whole-look snapshots (skin, night, wallpaper, bubbles, font, her CSS), look.js
function isCurrentLook(s){ const uc = L.userCSS(); return L.LOOK_FIELDS.every(k => (s.look[k] ?? '') === (look[k] ?? '')) && (s.css || '') === uc.css && (s.cssOn !== false) === uc.on; }
function renderLooks(){
  const list = L.looks();
  $('lookList').innerHTML = list.map(s => `<button class="opt" data-look="${esc(s.id)}"><span>${esc(s.name || T('beauty.saved.unnamed'))}</span><span class="val">${isCurrentLook(s) ? esc(T('beauty.saved.current')) + ' · ' : ''}${esc(md(new Date(s.at)))} ›</span></button>`).join('')
    + `<button class="opt" id="lookSave"><span data-t="beauty.saved.save">${esc(T('beauty.saved.save'))}</span><span class="val">${list.length ? '' : esc(T('beauty.saved.none')) + ' '}›</span></button>`
    + (PK ? `<button class="opt" id="lookImport"><span data-t="beauty.pack">${esc(T('beauty.pack'))}</span><span class="val">›</span></button>` : '');
  if (PK) $('lookImport').onclick = packPick;
  $('lookSave').onclick = () => nameSheet(T('beauty.saved.save'), T('beauty.saved.name.default', { n: list.length + 1 }), name => {
    if (L.saveLookSnapshot(name, look)) toast(T('beauty.saved.done')); else toast(T('beauty.saved.full'));
    renderBeauty();
  });
  $('lookList').querySelectorAll('[data-look]').forEach(b => b.onclick = async () => {
    const s = L.getLookSnapshot(b.dataset.look); if (!s) return;
    // a look that came as a 美化包 (its record names this saved look) can be removed as a pack: 安装前 comes back
    let pack = null; if (PK) { try { pack = (await PK.installed()).find(r => r.look === s.id) || null; } catch {} }
    sheet(`<h3>${esc(s.name || T('beauty.saved.unnamed'))}</h3><p>${esc(T('beauty.saved.when', { from: md(new Date(s.at)) + ' ' + hm(new Date(s.at)) }))}</p>
      <button class="btn" id="lookUse">${esc(T('beauty.saved.use'))}</button>
      ${PK ? `<button class="btn2" id="lookExport">${esc(T('beauty.pack.export'))}</button>` : ''}${pack ? `<button class="btn2" id="lookUnpack">${esc(T('beauty.pack.remove'))}</button>` : ''}
      <button class="btn2" id="lookRename">${esc(T('beauty.saved.rename'))}</button><button class="btn2" id="lookDel">${esc(T('delete'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
      el.querySelector('#lookUse').onclick = () => { closeSheet(); const f = L.useLookSnapshot(s.id); if (f) { Object.assign(look, f); saveLook(); renderBeauty(); toast(T('beauty.saved.used')); } };
      const ex = el.querySelector('#lookExport'); if (ex) ex.onclick = () => packExportSheet(s);
      const un = el.querySelector('#lookUnpack'); if (un) un.onclick = async () => { closeSheet(); const r = await PK.remove(pack.item.id, packOpts()); renderBeauty(); toast(T(r.restored ? 'beauty.pack.removed' : 'beauty.pack.removed.kept')); };
      el.querySelector('#lookRename').onclick = () => nameSheet(T('beauty.saved.rename'), s.name, name => { L.renameLookSnapshot(s.id, name); renderBeauty(); });
      el.querySelector('#lookDel').onclick = () => { closeSheet(); L.removeLookSnapshot(s.id); renderBeauty(); toast(T('beauty.saved.deleted')); };
    });
  });
}
function nameSheet(title, value, cb){
  sheet(`<h3>${esc(title)}</h3><input type="text" id="lookName" maxlength="30" value="${esc(value || '')}" placeholder="${esc(T('beauty.saved.name'))}"><button class="btn" id="lookOk">${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    const inp = el.querySelector('#lookName'), ok = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return; } closeSheet(); cb(v); };
    el.querySelector('#lookOk').onclick = ok; inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
  });
}
// 自定义 CSS: look.js cleans it so it only reaches inside the phone
const L = window.ModuLook;
// 美化包: the 广场's item file (window.ModuPlaza, from the core); without it 我的外观 has no 导出 or 导入美化包
const PK = window.ModuPlaza || null;
function cssToast(r){
  if (r.css && r.fixed && r.fixed.length) return toast(T('beauty.css.fixed', { name: r.fixed.map(id => T('beauty.css.part.' + id)).join('、') }));
  toast(!r.css ? T('beauty.css.nothing') : r.dropped.length ? T('beauty.css.done.some', { n: r.dropped.length }) : T('beauty.css.done'));
}
$('cssBtn').onclick = () => {
  const uc = L.userCSS();
  sheet(`<h3>${esc(T('beauty.css'))}</h3><p>${esc(T('beauty.css.hint'))}</p>
    <textarea id="cssBox" rows="9" spellcheck="false" autocapitalize="off" style="font-size:16px;line-height:1.5" placeholder="${esc(T('beauty.css.placeholder'))}">${esc(uc.css)}</textarea>
    <button class="btn" id="cssApply">${esc(T('beauty.css.apply'))}</button>
    ${uc.css.trim() ? `<button class="btn2" id="cssOnOff">${esc(T(uc.on ? 'beauty.css.turnoff' : 'beauty.css.turnon'))}</button><button class="btn2" id="cssClear">${esc(T('beauty.css.clear'))}</button>` : ''}
    <button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('#cssApply').onclick = () => { const t = el.querySelector('#cssBox').value; closeSheet(); if (!t.trim()) { L.setUserCSS(''); toast(T('beauty.css.cleared')); } else cssToast(L.setUserCSS(t, { pack: uc.pack && t.replace(/\r\n?/g, '\n') === uc.css.replace(/\r\n?/g, '\n') })); renderBeauty(); };   // a pack's text, unchanged, stays a pack's; edited, it is hers
    const oo = el.querySelector('#cssOnOff'); if (oo) oo.onclick = () => { closeSheet(); const r = L.setUserCSSOn(!uc.on); if (uc.on) toast(T('beauty.css.off')); else cssToast(r); renderBeauty(); };
    const cl = el.querySelector('#cssClear'); if (cl) cl.onclick = () => { closeSheet(); L.setUserCSS(''); toast(T('beauty.css.cleared')); renderBeauty(); };
  });
};
// 复制主题说明: the skin contract in her words, ready to paste into any AI
$('briefBtn').onclick = async () => {
  const text = L.brief(T);
  try { await navigator.clipboard.writeText(text); toast(T('beauty.css.brief.done')); return; } catch {}
  // no clipboard (an old browser, or not https): show it, selected, to copy by hand
  sheet(`<h3>${esc(T('beauty.css.brief'))}</h3><p>${esc(T('beauty.css.brief.fail'))}</p><textarea rows="10" readonly style="font-size:16px">${esc(text)}</textarea><button class="btn2" data-close>${esc(T('ok'))}</button>`,
    el => { const ta = el.querySelector('textarea'); ta.focus(); ta.select(); });
};
function pick(k){
  if (k === 'night') return choose(T('beauty.night'), NIGHT(), look.night, v => { look.night = v; saveLook(); renderBeauty(); });
  if (k === 'bubble') return choose(T('beauty.bubble'), BUBBLE(), look.bubble, v => { look.bubble = v; saveLook(); renderBeauty(); });
  if (k === 'sticker') return choose(T('beauty.sticker'), STICKER(), look.sticker, v => { look.sticker = v; saveLook(); renderBeauty(); });
  if (k === 'font') return choose(T('beauty.font'), FONT(), look.font, v => { look.font = v; saveLook(); renderBeauty(); });
  if (k === 'wall') return choose(T('beauty.wall'), WALL(), look.wall && look.wall !== 'room' ? 'photo' : look.wall, v => { if (v === 'photo') $('wallFile').click(); else { look.wall = v; saveLook(); renderBeauty(); } });
  if (k === 'rate') return choose(T('voice.rate'), RATES(), String(look.rate), v => { look.rate = Number(v); saveLook(); renderVoice(); });
  if (k === 'pronoun') return choose(T('settings.pronoun'), PRON(), M.pronouns().raw || 'he/him', async v => { await M.setPronouns(v); renderSettings(); });
}
$('pickAvatar').onclick = () => $('avatarFile').click();
$('avatarFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { await M.setAvatar(f); renderBeauty(); toast(T('beauty.avatar.done')); } };
$('wallFile').onchange = e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  // shrink to phone size so it fits in the browser's storage
  const img = new Image(); img.onload = () => {
    const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    look.wall = c.toDataURL('image/jpeg', .82); saveLook(); renderBeauty(); URL.revokeObjectURL(img.src);
  }; img.src = URL.createObjectURL(f);
};

// ---------- 美化包, the 广场's items (ModuPlaza) ----------
// A saved look goes out as one file, a file comes back in, and an install can be undone.
// The file comes in through the importer (搬家's own reader) and is checked by ModuPlaza; nothing here reads a format.
// The pack goes on through ModuLook as a saved look does, so her CSS is cleaned and kept readable, and safe mode leaves it out.
const packLang = m => (m && (m.zh || m.en || Object.values(m)[0])) || '';
const packNow = () => { const o = {}; for (const k of L.LOOK_FIELDS) o[k] = look[k]; return o; };
// the Modu running here, for min_modu (the core reads no page: it is passed in)
const packModu = () => { const m = document.querySelector('meta[name="modu-version"]'); return m ? m.content : ''; };
// the fields ModuLook gives back go on as 美化 puts a saved look on
function packWear(f){ Object.assign(look, f); saveLook(); renderBeauty(); }
// a big wallpaper is shrunk to phone size on the way in, before the pack is saved or worn (ModuPlaza calls it as `fit`)
function packShrink(src){
  return new Promise(res => { const img = new Image(); img.onload = () => {
    const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    res(c.toDataURL('image/jpeg', .82)); }; img.onerror = () => res(''); img.src = src; });
}
const packOpts = extra => Object.assign({ lookApi: L, modu: packModu(), current: packNow(), apply: packWear, fit: packShrink, beforeName: T('beauty.pack.before') }, extra || {});
// the 开发中 row for 导入美化包 gives way to the real one in 我的外观
{ const soon = document.querySelector('#s-beauty [data-soon="pack"]'); if (PK && soon) soon.style.display = 'none'; }
function packPick(){
  // no `accept`: Chinese phone browsers grey out a .json or a .modu.json.txt in the picker (as 导入备份)
  const inp = document.createElement('input'); inp.type = 'file'; inp.hidden = true;
  inp.onchange = () => { const f = inp.files && inp.files[0]; inp.remove(); if (f) packIn(f); };
  document.body.appendChild(inp); inp.click();
}
// why a file cannot go on, in her words (a reason with no line of its own: 读不出来)
const packWhy = k => ('beauty.pack.bad.' + k) in WORDS ? T('beauty.pack.bad.' + k) : T('beauty.pack.bad.other');
// 美化包 files come in through the importer's file-kind hook (stageImport.addKind), so 搬家 and 导入美化包 read them the
// same way: an item file is staged as a look (its label checked by ModuPlaza), never as a card, a chat or "unknown".
// 搬家's yes opens the same install sheet as 导入美化包.
if (PK && typeof M.stageImport === 'function' && typeof M.stageImport.addKind === 'function'){
  M.stageImport.addKind({ kind: 'look',
    match: async p => PK.isItem(await p.json()),
    stage: async (f, p) => {
      if (p.size > PK.CAP.look + PK.LABEL_CAP) throw Object.assign(new Error(packWhy('too-big')), { code: 'too-big' });
      const item = await p.json(), c = PK.check(item, { modu: packModu() });
      if (!c.ok) throw Object.assign(new Error(packWhy(c.why[0])), { code: c.why[0] });
      const name = packLang(item.title);
      return { title: T('beauty.pack.item', { name }), lines: [T('beauty.pack.by', { author: item.author })], data: item };
    },
    apply: async item => {
      const c = PK.check(item, { modu: packModu() });
      if (!c.ok) throw Object.assign(new Error(packWhy(c.why[0])), { code: c.why[0] });
      const r = await packAsk(item, c);
      if (!r.installed) throw Object.assign(new Error(r.said || T('beauty.pack.notnow')), { code: 'not-now' });
      return { lines: [T('beauty.pack.done', { name: packLang(item.title) })] };
    },
  });
}
// 导入美化包: the importer stages the file; a look it took is in staged.items, a look it refused in the failure's list
async function packStage(f){
  let st;
  try { st = await M.stageImport([f]); }
  catch(e){ const x = ((e && e.failed) || []).find(z => z.kind === 'look'); throw Object.assign(new Error('refused'), { why: [x ? x.why : e && e.code === 'big' ? 'too-big' : 'notpack'] }); }
  const it = ((st && st.items) || []).find(x => x.kind === 'look');
  if (!it) throw Object.assign(new Error('refused'), { why: ['notpack'] });
  return it.data;
}
async function packIn(f){
  toast(T('beauty.pack.reading'));
  let item;
  try { item = await packStage(f); }
  catch(e){ return packRefused((e && e.why) || ['notpack']); }
  const c = PK.check(item, { modu: packModu() });
  if (!c.ok) return packRefused(c.why);
  packAsk(item, c);
}
// the 正在读 toast goes as soon as there is an answer (it would sit over the sheet's heading)
const packQuiet = () => { clearTimeout(toast.t); $('toast').classList.remove('show'); };
function packRefused(why){
  packQuiet();
  const first = [...new Set(why.map(packWhy))];
  sheet(`<h3>${esc(T('beauty.pack.bad'))}</h3><p class="packwhy" id="packWhy">${esc(first[0])}</p>${first.length > 1 ? `<p class="packmore">${esc(T('beauty.pack.bad.more', { n: first.length - 1 }))}</p>` : ''}
    <button class="btn2" data-close>${esc(T('ok'))}</button>`);
}
// a sheet that answers: → the value of the button she tapped, or null when it went any other way (the system back, the
// scrim, another sheet in its place), so a caller waiting on it never waits for ever
function packSheet(html, buttons){
  return new Promise(resolve => {
    let done = false, first = null;
    const end = v => { if (done) return; done = true; obs.disconnect(); resolve(v); };
    const obs = new MutationObserver(() => { if (!$('scrim').classList.contains('open') || !(first && $('sheet').contains(first))) end(null); });
    sheet(html, el => { for (const [sel, v] of Object.entries(buttons)){ const b = el.querySelector(sel); if (b) b.onclick = () => end(v); } first = el.querySelector(Object.keys(buttons)[0]); });
    obs.observe($('scrim'), { attributes: true, attributeFilter: ['class'] }); obs.observe($('sheet'), { childList: true });
  });
}
// the install sheet, the same from 导入美化包 and from 搬家 → Promise<{ installed, said }>
async function packAsk(item, c){
  packQuiet();
  await packSettle();   // a trial still running ends first (its pack comes off): one trial, one bar, never under this sheet
  const name = packLang(item.title), p = item.package || {}, f = PK.lookFields(p);
  const shot = c.preview ? item.preview : p.wall && f.wall === p.wall ? p.wall : `skins/${f.skin}.webp`;
  const v = await packSheet(`<h3>${esc(T('beauty.pack.ask'))}</h3>
    <div class="packcard"><div class="packshot" style="background-image:url('${esc(shot)}')"></div><div class="packlabel"><b>${esc(name)}</b>
      <span>${esc(T('beauty.pack.by', { author: item.author }))}</span>${/^x\./.test(item.id) ? `<span class="packnot">${esc(T('beauty.pack.notours'))}</span>` : ''}</div></div>
    ${packLang(item.words) ? `<p>${esc(packLang(item.words))}</p>` : ''}<p class="packterms">${esc(T('beauty.pack.terms', { terms: item.terms }))}</p>
    ${(window.ModuPlaza && typeof window.ModuPlaza.itemAssets === 'function' && window.ModuPlaza.itemAssets(item) || {}).font && p.font.name ? `<p class="packterms" id="packFont">${esc(T('beauty.pack.font', { name: p.font.name, version: p.font.version || '', licence: p.font.licence || '' }))}</p>` : ''}
    ${c.mature ? `<p class="packmature">${esc(T('beauty.pack.mature'))}</p>` : ''}<p>${esc(T('beauty.pack.change'))}</p>
    <button class="btn" id="packGo">${esc(T('beauty.pack.install'))}</button><button class="btn2" id="packNo">${esc(T('beauty.pack.no'))}</button>`, { '#packGo': 'go', '#packNo': 'no' });
  if (v !== 'go'){ if (v === 'no') closeSheet(); return { installed: false, said: T('beauty.pack.notnow') }; }
  return packPut(item, name, false);
}
// on her yes: install; 我的外观 full → she is asked which saved looks it would push out; storage full or the record not
// written → her look is back as it was and she is told so in plain words
async function packPut(item, name, dropOldest){
  const p = item.package || {};
  try {
    const rec = await PK.install(item, packOpts({ from: { source: 'file', way: 'file' }, packName: name, dropOldest }));
    closeSheet();
    packTrial(item, rec, name, typeof p.css === 'string' && p.css ? (w => w.cut + L.cleanCSS(w.css, { pack: true }).dropped.length)(PK.wornCSS ? PK.wornCSS(p.css) : { css: p.css, cut: 0 }) : 0);   // what the pack rule cut, then what the cleaner dropped
    return { installed: true };
  } catch(err){
    const code = err && err.code;
    if (code === 'room'){
      const v = await packSheet(`<h3>${esc(T('beauty.pack.room.title'))}</h3><p id="packRoom">${esc(T('beauty.pack.room', { max: L.MAX_LOOKS || 20, names: err.drop.map(s => s.name || T('beauty.saved.unnamed')).join('、') }))}</p>
        <button class="btn" id="packRoomGo">${esc(T('beauty.pack.room.go'))}</button><button class="btn2" id="packRoomNo">${esc(T('beauty.pack.no'))}</button>`, { '#packRoomGo': 'go', '#packRoomNo': 'no' });
      if (v === 'go') return packPut(item, name, true);
      if (v === 'no') closeSheet();
      return { installed: false, said: T('beauty.pack.notnow') };
    }
    if (code === 'full' || code === 'store'){ closeSheet(); const said = T('beauty.pack.' + code); toast(said); return { installed: false, said }; }
    const why = (err && err.why) || ['other']; packRefused(why);
    return { installed: false, said: packWhy(why[0]) };
  }
}
// ---- right after it goes on, the pack is on trial ----
// A pack could cover the screen or hide the sheets (its CSS reaches everything inside the phone). So the question
// 保留 / 撤销 is asked in a bar outside the phone, in its own shadow root, which no pack's CSS can select (every rule of a
// pack is put under .phone) and which is the last thing on the page, above anything inside the phone. Without her 保留
// the pack comes off by itself after PACK_TRIAL seconds, and also after a reload (the trial is kept in this browser).
// 30 s, and the bar says so in words with the seconds counting down
const PACK_TRIAL = 30, PACK_PENDING = 'modu-pack-pending';
// The seconds left are drawn by CSS from the same animation that ends the trial: a registered custom property counts
// PACK_TRIAL → 0 in whole steps beside the bar that empties, on one element, so the number shown is the clock that takes
// the pack off. Registered once for the page (a pack's rules sit under .phone and cannot reach the shadow root's own).
// An engine without CSS.registerProperty shows the line without a number.
const PACK_COUNT = (() => { try { if (!(window.CSS && CSS.registerProperty)) return false;
  for (const [name, syntax] of [['--modu-pack-left', '<number>'], ['--modu-pack-s', '<integer>']])
    try { CSS.registerProperty({ name, syntax, inherits: true, initialValue: '0' }); } catch(e){ if (!(e && e.name === 'InvalidModificationError')) throw e; }
  return true; } catch { return false; } })();
// one trial at a time: a new install first settles the one still running (its pack comes off, as if its time ran out),
// so no second timer is left behind and no second bar lies over the next install sheet
let packLive = null;
async function packSettle(){ const t = packLive; if (t) await t.end('auto', true); }
function packTrial(item, rec, name, cut){
  if (packLive) packLive.end('auto', true);
  try { localStorage.setItem(PACK_PENDING, JSON.stringify({ id: item.id, before: rec.before, look: rec.look })); } catch {}
  const old = document.getElementById('modu-pack-keep'); if (old) old.remove();
  const host = document.createElement('div'); host.id = 'modu-pack-keep';
  host.style.cssText = 'position:fixed;inset:auto 0 0 0;z-index:2147483647;display:block';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host{all:initial}
    .bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));width:min(calc(100vw - 24px),400px);box-sizing:border-box;
      z-index:2147483647;background:#1d1b19;color:#faf8f5;border-radius:16px;padding:14px 14px 12px;font:15px/1.55 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;
      box-shadow:0 10px 32px rgba(0,0,0,.4);text-align:left;visibility:visible;opacity:1;pointer-events:auto}
    p{margin:0 0 10px} p.cut{font-size:13px;color:#cfc8bf}
    .row{display:flex;gap:10px} button{flex:1;font:inherit;border:0;border-radius:12px;padding:10px 8px;min-height:44px;cursor:pointer}
    #packKeep{background:#faf8f5;color:#1d1b19;font-weight:600} #packUndo{background:#3b3733;color:#faf8f5}
    .left{height:4px;border-radius:2px;background:#3b3733;margin:0 0 10px;overflow:hidden}
    .left i{display:block;height:100%;background:#faf8f5;transform-origin:left}
    p.count{font-size:14px;color:#faf8f5} .n{font-weight:700;font-variant-numeric:tabular-nums}
    .sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
    ${PACK_COUNT
      // one element, one start: the bar's width, the number and the line near the end all run on .bar's animations
      ? `.bar{animation:modu-pack-drain ${PACK_TRIAL}s linear forwards,modu-pack-count ${PACK_TRIAL}s steps(${PACK_TRIAL},end) forwards,modu-pack-soon ${PACK_TRIAL - 10}s linear forwards}
    .left i{transform:scaleX(var(--modu-pack-left))} .n{counter-reset:modu-pack-s var(--modu-pack-s)} .n::before{content:counter(modu-pack-s)}
    @keyframes modu-pack-drain{from{--modu-pack-left:1}to{--modu-pack-left:0}}
    @keyframes modu-pack-count{from{--modu-pack-s:${PACK_TRIAL}}to{--modu-pack-s:0}}`
      // without registered properties: the line that empties is the bar's own transform animation, and its end ends the trial
      : `.bar{animation:modu-pack-soon ${PACK_TRIAL - 10}s linear forwards} .left i{animation:modu-pack-bar ${PACK_TRIAL}s linear forwards}
    @keyframes modu-pack-bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}`}
    @keyframes modu-pack-soon{from{outline-color:transparent}to{outline-color:transparent}}</style>
    <div class="bar" role="alertdialog" aria-labelledby="packOn"><p id="packOn">${esc(T('beauty.pack.trial.on', { name }))}</p>${cut ? `<p class="cut">${esc(T('beauty.pack.done.cut', { name, n: cut }))}</p>` : ''}
    <p class="count" id="packCount" aria-hidden="true">${PACK_COUNT ? T('beauty.pack.trial.left', { n: '\u0001' }).split('\u0001').map(esc).join('<b class="n"></b>') : esc(T('beauty.pack.trial.left.plain', { n: PACK_TRIAL }))}</p>
    <p class="sr" id="packSay" role="status" aria-live="polite"></p>
    <div class="left" aria-hidden="true"><i id="packLeft"></i></div><div class="row"><button id="packUndo">${esc(T('beauty.pack.undo'))}</button><button id="packKeep">${esc(T('beauty.pack.keep'))}</button></div></div>`;
  document.body.appendChild(host);
  // the time left is drawn by CSS (no timer of the page's own): the bar empties and the seconds count down on .bar's own
  // animations, and the end of modu-pack-drain ends the trial, so the number she sees is the clock that takes the pack off.
  // A screen reader hears the time at the start and once more 10 s before the end (modu-pack-soon), never every second:
  // the live line is put in empty and filled on the next frame, since a region inserted with its text is seldom read.
  // The one clock's beat (ModuCore.clock, every 10 s) is the backstop when the animation does not run (a hidden tab, an
  // engine that skips it). It reads the time left from the animation itself, so it never ends the trial before the
  // number she sees reaches the end; only an animation whose time does not move at all is ended by the clock, two beats late.
  let over = false;
  const startedAt = M.now ? M.now().getTime() : Date.now();
  const stop = () => {
    over = true; if (offBeat) offBeat(); host.remove();
    if (packLive === me) packLive = null;
    // the pending trial is this one's only when its id says so
    try { const p = JSON.parse(localStorage.getItem(PACK_PENDING) || 'null'); if (p && p.id === item.id) localStorage.removeItem(PACK_PENDING); } catch {}
  };
  // how: 'keep' (her 保留), 'undo' (her 撤销: the pack is forgotten), 'auto' (time ran out, or another install came:
  // the pack stays as a saved look in 我的外观, and unless quiet a sheet says so)
  const end = async (how, quiet) => {
    if (over) return; stop();
    if (how === 'keep') return toast(T('beauty.pack.kept', { name }));
    const r = await PK.remove(item.id, packOpts({ forget: how === 'undo' }));
    renderBeauty();
    if (quiet) return;
    if (how === 'auto' && r.restored) sheet(`<h3>${esc(T('beauty.pack.undone.auto'))}</h3><p id="packAuto">${esc(T('beauty.pack.undone.auto.kept', { name, n: PACK_TRIAL }))}</p><button class="btn" data-close>${esc(T('ok'))}</button>`);
    else toast(T(r.restored ? 'beauty.pack.undone' : 'beauty.pack.undone.kept'));
  };
  const me = { id: item.id, end };
  packLive = me;
  const bar = root.querySelector('.bar');
  bar.addEventListener('animationend', e => {
    if (e.target !== bar) return;
    if (e.animationName === 'modu-pack-drain') end('auto');
    else if (e.animationName === 'modu-pack-soon' && !over) say.textContent = T('beauty.pack.trial.soon', { n: 10 });
  });
  // the fallback's line that empties is the bar's own animation on its inner line
  root.getElementById('packLeft').addEventListener('animationend', e => { if (e.animationName === 'modu-pack-bar') end('auto'); });
  const say = root.getElementById('packSay');
  (window.requestAnimationFrame || (f => setTimeout(f, 16)))(() => { if (!over && !say.textContent) say.textContent = T('beauty.pack.trial.on', { name }) + ' ' + T('beauty.pack.trial.left', { n: PACK_TRIAL }); });
  const MS = PACK_TRIAL * 1000;
  const drainLeft = () => { try { const a = (root.getAnimations ? root.getAnimations() : []).find(x => x.animationName === 'modu-pack-drain' || x.animationName === 'modu-pack-bar');
    return a && typeof a.currentTime === 'number' ? MS - a.currentTime : null; } catch { return null; } };
  const offBeat = M.clock && typeof M.clock.on === 'function' ? M.clock.on(t => {
    const left = drainLeft(), since = t - startedAt;
    if (left === null ? since >= MS + 1000 : left <= 0 || since >= MS + 20000) end('auto');
  }) : null;
  root.getElementById('packKeep').onclick = () => end('keep');
  root.getElementById('packUndo').onclick = () => end('undo');
}
// a trial the page did not see end (she reloaded, or the phone closed the tab): the pack comes off now, before anything draws
(function packTrialLeft(){
  let p = null; try { p = JSON.parse(localStorage.getItem(PACK_PENDING) || 'null'); } catch {}
  if (!p || !PK) return;
  try { localStorage.removeItem(PACK_PENDING); } catch {}
  const f = p.before && L.useLookSnapshot(p.before);
  if (f){ Object.assign(look, f); saveLook(); }
  if (p.before) L.removeLookSnapshot(p.before);
  // the pack itself stays a saved look in 我的外观, as when the trial's time runs out (only her own 撤销 forgets it)
  // its record goes too (the pack is no longer the look in use, so only the record is removed)
  setTimeout(() => { PK.remove(p.id, packOpts()).catch(() => {}); }, 0);
})();
function packExportSheet(s){
  const me = (M.herProfile && M.herProfile().name) || '';
  sheet(`<h3>${esc(T('beauty.pack.export'))}</h3><p>${esc(T('beauty.pack.export.hint'))}</p>
    <label class="packf"><span>${esc(T('beauty.pack.export.title'))}</span><input type="text" id="packTitle" maxlength="12" value="${esc([...(s.name || '')].slice(0, 12).join(''))}"></label>
    <label class="packf"><span>${esc(T('beauty.pack.export.author'))}</span><input type="text" id="packAuthor" maxlength="40" value="${esc(me)}"></label>
    <label class="packf"><span>${esc(T('beauty.pack.export.terms'))}</span><textarea id="packTerms" rows="2" maxlength="120" style="font-size:16px">${esc(T('beauty.pack.export.terms.default'))}</textarea></label>
    <button class="btn" id="packOut">${esc(T('beauty.pack.export.go'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    const v = id => el.querySelector(id).value.trim();
    el.querySelector('#packOut').onclick = async () => {
      const title = v('#packTitle'), author = v('#packAuthor'), terms = v('#packTerms');
      if (!title) return el.querySelector('#packTitle').focus();
      if (!author) return el.querySelector('#packAuthor').focus();
      if (!terms) return el.querySelector('#packTerms').focus();
      closeSheet();
      try {
        const item = await PK.fromLook(s, { title, author, terms, modu: packModu() }), out = PK.file(item);
        window.ModuBackup.save(new Blob([out.text], { type: 'application/json' }), out.name);
        toast(T(IOS ? 'beauty.pack.export.ready' : 'beauty.pack.export.done', { file: out.name }));
      } catch(e){ toast(T('beauty.pack.export.fail') + ((e && e.message) || '')); }
    };
  });
}

// ---------- 设置 ----------
// a preset that came with his card is the card's settings: one read-only line with its size, no block names
// (they can name what is meant to stay hidden). Only a preset she added herself (搬家, later) lists its blocks with
// switches. Modu's own default preset is not listed.
function renderPresetBox(){
  const P = M.presetLayer ? M.presetLayer() : null, blocks = P && P.source !== 'default' && P.preset ? P.preset.blocks : [];
  $('presetBox').hidden = !blocks.length; const box = $('presetList'); box.innerHTML = '';
  $('presetFoot').textContent = T(P && P.mine ? 'layers.preset.foot.mine' : 'layers.preset.foot');
  if (!blocks.length) return;
  if (!P.mine){ const d = document.createElement('div'); d.className = 'opt'; d.id = 'presetCard'; d.innerHTML = '<span></span>'; d.firstChild.textContent = T('layers.preset.card', { n: blocks.length }); box.appendChild(d); return; }
  for (const b of blocks){
    const d = document.createElement('button'); d.className = 'opt'; d.dataset.block = b.id; d.innerHTML = '<span></span><span class="switch"></span>';
    d.firstChild.textContent = b.name; d.lastChild.classList.toggle('on', !!b.on);
    d.onclick = async () => { try { await M.presetSwitch(b.id, !b.on); } catch(e){ toast(e.message); } renderPresetBox(); };
    box.appendChild(d);
  }
}
// the card's own regex, params (with how many hidden settings, never their names) and contacts, one read-only
// line each; Modu's defaults are not listed
function renderCardBox(){
  const box = $('cardList'), lines = []; box.innerHTML = '';
  const rx = M.regex ? new Set(['prompt', 'display'].map(s => M.regex.layer(s)).filter(l => l.source !== 'default').flatMap(l => l.scripts)).size : 0;
  if (rx) lines.push(T('layers.card.regex', { n: rx }));
  const cf = S.cardFolder || {}, nState = M.state ? Object.keys(M.state.declared()).length : 0;
  if (cf.params || (M.params && M.params.info().writer === 'hand')) lines.push(T('layers.card.params') + (nState ? T('layers.card.state', { n: nState }) : ''));
  else if (nState) lines.push(T('layers.card.state.only', { n: nState }));
  const fd = cf.contacts && M.folderData, ppl = fd && fd.contacts ? [].concat(Array.isArray(fd.contacts) ? fd.contacts : fd.contacts.contacts || fd.contacts.people || []).filter(p => p && String(p.name || p.label || '').trim()).length : 0;
  if (ppl) lines.push(T('layers.card.contacts', { n: ppl }));
  for (const l of lines){ const d = document.createElement('div'); d.className = 'opt'; d.innerHTML = '<span></span>'; d.firstChild.textContent = l; box.appendChild(d); }
  $('cardBox').hidden = !lines.length;
}
function renderSettings(){
  setAvatars();
  for (const b of document.querySelectorAll('[data-provider]')) b.classList.toggle('on', b.dataset.provider === settings.provider);
  $('customRows').hidden = settings.provider !== 'custom';
  // an address of a known service saved in another form (an old https://openrouter.ai/api) is saved as the service's own
  const known = settings.provider === 'custom' && M.modelServices.find(x => x.id === M.serviceOf(settings.endpoint));
  if (known && settings.endpoint !== known.endpoint && (!settings.service || settings.service === known.id)){ settings.endpoint = known.endpoint; persist(); }
  const svc = svcOf(settings);   // the service by name, where to get its key; 地址 only for 自己填
  // no model yet (a fresh profile on a real hostname): 还没选, and no empty 地址 box until she picks 自己填
  const none = noModelYet(settings);
  $('vService').textContent = (none ? T('model.svc.none') : svcName(svc)) + ' ›'; $('vServiceHow').textContent = T(none ? 'model.how.none' : 'model.how.' + svc); $('endpointRow').hidden = none || svc !== 'own';
  $('sEndpoint').value = settings.provider === 'custom' ? settings.endpoint : '';
  $('sModel').value = settings.provider === 'custom' ? settings.model : '';
  $('sKey').value = settings.key || '';
  $('rememberSw').classList.toggle('on', !!settings.remember);
  $('sBridge').value = settings.bridge || ''; $('sWindow').value = settings.window || 40;
  $('vPron').textContent = label(PRON(), M.pronouns().raw || 'he/him') + ' ›';
  renderPresetBox(); renderCardBox(); renderAppOptsBox();   // 应用: each app's own options (app-options.js)
  // his card folder and its regex may still be loading just after he moved in: draw the two boxes again once they are read
  Promise.resolve(M.cardsRead).then(() => { if (!$('s-settings').hidden){ renderPresetBox(); renderCardBox(); } });
  const c = M.current();
  $('vFolder').textContent = DEMO ? T('settings.chatlog.demo') : !S.writable ? T('settings.chatlog.none') : c && c.where === 'phone' ? T('settings.chatlog.phone') : T('settings.chatlog.folder', { folder: S.folderName });
  $('vMemCount').textContent = T('settings.memory.count', { n: S.memory.length });
  $('vVersion').textContent = T('settings.version', { v: VERSION });
  applyDev();
  // 本机's token row: only with 本机 chosen, and only when 本机 itself shows (the developer switch)
  $('localRows').hidden = !DEV || settings.provider !== 'local'; $('sToken').value = settings.token || '';
  $('lockSw').classList.toggle('on', Lk.on()); $('lockChange').hidden = !Lk.on();
  // nobody here: 设置 still opens (model, 锁屏, 导入备份, 关于); his rows and 导出备份 wait for him
  $('himBlock').hidden = !S.name; $('exportBtn').hidden = !S.name;
  if (!S.name){ $('presetBox').hidden = true; $('cardBox').hidden = true; }
}
// 锁屏密码: on / off, and a new code typed twice. Stored hashed (lock.js), never as she typed it.
$('lockBtn').onclick = () => { Lk.setOn(!Lk.on()); if (Lk.on()) Lk.markUnlocked(); renderSettings(); toast(T(Lk.on() ? 'settings.lock.turned.on' : 'settings.lock.turned.off')); };
$('lockChange').onclick = () => sheet(`<h3>${esc(T('settings.lock.change'))}</h3><p>${esc(T('settings.lock.new'))}</p>
  <input type="password" id="lkNew1" inputmode="numeric" maxlength="6" autocomplete="new-password" data-tp="settings.lock.code1">
  <input type="password" id="lkNew2" inputmode="numeric" maxlength="6" autocomplete="new-password" data-tp="settings.lock.code2">
  <button class="btn" id="lkSave">${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
  for (const i of el.querySelectorAll('input')) { i.type = 'password'; i.placeholder = T(i.dataset.tp); i.style.cssText = 'width:100%;box-sizing:border-box;margin-bottom:12px;padding:10px 12px;border-radius:12px;border:1px solid var(--m-line);background:var(--m-ta);color:var(--m-fg);font-size:18px;letter-spacing:.3em'; }
  el.querySelector('#lkSave').onclick = () => {
    const a = el.querySelector('#lkNew1').value.trim(), b = el.querySelector('#lkNew2').value.trim();
    if (!/^\d{6}$/.test(a)) { toast(T('settings.lock.bad')); return; }
    if (a !== b) { toast(T('settings.lock.mismatch')); return; }
    Lk.set(a); Lk.markUnlocked(); closeSheet(); renderSettings(); toast(T('settings.lock.done'));
  };
});
function persist(){ M.saveSettings(settings); }
for (const b of document.querySelectorAll('[data-provider]')) b.onclick = () => {
  if (b.dataset.provider === settings.provider) return;   // tapping the one already chosen changes nothing
  settings.provider = b.dataset.provider;
  if (settings.provider === 'local') Object.assign(settings, { endpoint: M.DEFAULT_SETTINGS.endpoint, model: M.DEFAULT_SETTINGS.model, key:'' });
  else Object.assign(settings, { service: M.modelServices[0].id, endpoint: M.modelServices[0].endpoint, model:'' });   // OpenRouter first, as most bring
  persist(); renderSettings(); $('vConn').textContent = '›'; showWhy($('connWhy'), null); showWhy($('fetchWhy'), null); showWhy($('serviceWhy'), null);
};
// --- the service by name, its model list, and what went wrong in plain words ------------------------------
// 设置 → 模型 and 小事用的模型 (app/scheduler.js, through window.ModuModelSetup) share these.
function svcName(id){ return T('model.svc.' + (id || 'own')); }
// which service a setting is: the one she picked, else the one its address is (an older setting has only an address), else 自己填
function svcOf(s){ return (s && s.service) || (s && M.serviceOf(s.endpoint)) || 'own'; }
// no model yet: nothing saved and no model on this site (askLocal below), 其他模型服务 with no service and no address
function noModelYet(s){ return !!s && s.provider === 'custom' && !s.service && !String(s.endpoint || '').trim(); }
function pickService(cur, cb){ choose(T('model.svc.pick'), [...M.modelServices.map(x => [x.id, svcName(x.id)]), ['own', svcName('own')]], cur, cb); }
// she picked a service: its address is filled in (自己填 keeps one she typed); a model name of another service means nothing
// here, and one service's key never goes to another, so a real change clears the key too. → true when a key
// was cleared (the line under the row says so)
function useService(s, id){
  const was = svcOf(s), known = M.modelServices.find(x => x.id === id);
  s.service = id;
  if (known) s.endpoint = known.endpoint; else if (M.serviceOf(s.endpoint) !== 'own') s.endpoint = '';
  if (id === was) return false;
  s.model = '';
  const had = !!String(s.key || '').trim(); s.key = '';
  return had;
}
// one line she can act on (words.txt model.err.<code>), and the whole of what the service said, for 复制原文 (never her key)
function errWords(e){
  if (!(e && e.code)) return String((e && e.message) || e);   // an error with no code (a host's own) says what it says
  const k = 'model.err.' + e.code, w = T(k); return w !== k ? w : String(e.message || e);
}
const rawOf = (e, s) => e && (e.detail || e.status) ? [`${T('settings.modelname')}: ${(s && s.model) || ''}`, `${T('settings.endpoint')}: ${M.normEndpoint(s && s.endpoint)}`, e.detail || `HTTP ${e.status}`].join('\n') : '';
async function copyText(t){
  try { await navigator.clipboard.writeText(t); toast(T('model.copied')); return; } catch {}
  sheet(`<h3>${esc(T('model.copy'))}</h3><textarea rows="8" readonly style="font-size:12.5px">${esc(t)}</textarea><button class="btn2" data-close>${esc(T('ok'))}</button>`, el => { const ta = el.querySelector('textarea'); ta.focus(); ta.select(); });
}
// what a tap found, kept under its row until the next tap: { text, raw? }. The raw text shows with the developer switch on;
// 复制原文 is there for everyone, to paste where she asks for help.
function showWhy(el, o){
  if (!el) return;
  if (!o){ el.hidden = true; el.textContent = ''; return; }
  el.hidden = false; el.dataset.state = o.raw ? 'bad' : 'ok';
  el.innerHTML = `<span class="say"></span>` + (o.raw ? `<small class="raw" data-dev></small><button class="copy" type="button">${esc(T('model.copy'))}</button>` : '');
  el.querySelector('.say').textContent = o.text;
  if (o.raw){ const r = el.querySelector('.raw'); r.textContent = o.raw; r.hidden = !DEV; el.querySelector('.copy').onclick = () => copyText(o.raw); }
}
const money = n => n >= 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n * 1000) / 1000);
// the list as a sheet: a search box (OpenRouter's has several hundred), the first 60 that match, each with its price when the
// service gives one; a tap is the choice → onPick(model)
function modelSheet(list, cur, onPick){
  const priced = list.some(m => m.price);
  sheet(`<h3>${esc(T('model.fetch.title'))}</h3><input type="search" id="mSearch" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(T('model.fetch.search'))}">
    <div class="mnote" id="mCount"></div><div class="opts mlist" id="mList"></div>${priced ? `<div class="mnote">${esc(T('model.fetch.price'))}</div>` : ''}<button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    const box = el.querySelector('#mList'), q = el.querySelector('#mSearch'), count = el.querySelector('#mCount');
    const draw = () => {
      const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const hits = list.map((m, i) => [m, i]).filter(([m]) => words.every(w => (m.id + ' ' + m.name).toLowerCase().includes(w)));
      const shown = hits.slice(0, 60);
      box.innerHTML = shown.map(([m, i]) => {
        const sub = [m.name !== m.id ? m.name : '', m.free ? T('model.fetch.free') : m.price ? `$${money(m.price.in)} / $${money(m.price.out)}` : ''].filter(Boolean).join(' · ');
        return `<button type="button" data-i="${i}" class="${m.id === cur ? 'on' : ''}"><span><span>${esc(m.id)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
      }).join('') || `<div class="mnote">${esc(T('model.fetch.none'))}</div>`;
      count.textContent = hits.length > shown.length ? T('model.fetch.more', { n: hits.length, shown: shown.length }) : T('model.fetch.count', { n: hits.length });
      for (const b of box.querySelectorAll('[data-i]')) b.onclick = () => { closeSheet(); onPick(list[Number(b.dataset.i)]); };
    };
    q.oninput = draw; draw();
  });
}
// 拉取模型 for a setting s ({ endpoint, key, model }): val = the row's value span, why = the line under it
async function fetchModels(s, val, why, onPick){
  val.textContent = T('model.fetch.working'); showWhy(why, null);
  let list;
  try { list = await M.listModels(s); }
  catch(e){ val.textContent = '›'; showWhy(why, { text: errWords(e), raw: rawOf(e, s) }); return; }
  val.textContent = '›';
  if (!list.length) return showWhy(why, { text: T('model.fetch.empty') });
  modelSheet(list, s.model, m => { onPick(m); showWhy(why, { text: T('model.fetch.picked', { model: m.id }) }); });
}
// the host of an address ('' for none): a key belongs to one host
function hostOf(u){ try { return new URL(String(u || '')).host.toLowerCase(); } catch { return ''; } }
window.ModuModelSetup = { svcName, svcOf, pickService, useService, errWords, rawOf, showWhy, fetchModels, hostOf };
// 用量 (app/scheduler.js) names the model she is on: drawn again when it changes
const usageAgain = () => { if (window.ModuScheduler && ModuScheduler.usingAgain) ModuScheduler.usingAgain(); };
$('sService').onclick = () => pickService(noModelYet(settings) ? '' : svcOf(settings), id => {
  const cleared = useService(settings, id); persist(); renderSettings(); showWhy($('fetchWhy'), null); usageAgain();
  showWhy($('serviceWhy'), cleared ? { text: T('model.key.cleared') } : null);
});
$('fetchModels').onclick = () => fetchModels(settings, $('vFetch'), $('fetchWhy'), m => { settings.model = m.id; persist(); $('sModel').value = m.id; usageAgain(); });
$('sEndpoint').onchange = () => {
  const was = hostOf(settings.endpoint); settings.endpoint = M.normEndpoint($('sEndpoint').value); $('sEndpoint').value = settings.endpoint;
  // under 自己填, another host (relay A → relay B) never gets A's key
  const cleared = !!(was && hostOf(settings.endpoint) !== was && String(settings.key || '').trim()); if (cleared){ settings.key = ''; $('sKey').value = ''; }
  persist(); if (cleared) showWhy($('serviceWhy'), { text: T('model.key.cleared') });
};
$('sModel').onchange = () => { settings.model = $('sModel').value.trim(); persist(); usageAgain(); showWhy($('fetchWhy'), null); };   // the 已选好 X line would no longer be true
$('sKey').onchange = () => { settings.key = $('sKey').value; persist(); showWhy($('serviceWhy'), null); };
$('sToken').onchange = () => { settings.token = $('sToken').value.trim(); persist(); };
$('sWindow').onchange = () => { settings.window = Number($('sWindow').value) || 40; persist(); };
$('sBridge').onchange = () => { settings.bridge = $('sBridge').value.trim(); persist(); M.bridgeConnect(settings.bridge); };
// 记住 off, chosen by her (here or on the first-run sheet), is kept as one plain mark, never her settings: the first-run sheet
// starts with 记住 on, except for someone who turned it off
// The mark is the page's own (like modu-dev): the core's prefs are not on its public face, so a host that passes its own
// prefs keeps her settings there and this mark in the page's localStorage (INTERFACES §10).
const KEEP_OFF = 'modu-remember-off';
function choseOff(){ try { return localStorage.getItem(KEEP_OFF) === '1'; } catch { return false; } }
function markKeep(on){ try { if (on) localStorage.removeItem(KEEP_OFF); else localStorage.setItem(KEEP_OFF, '1'); } catch {} }
$('rememberBtn').onclick = () => { settings.remember = !settings.remember; markKeep(settings.remember); persist(); renderSettings(); };
// what it found stays under the row in plain words (not a toast cut to 40 characters and gone in 1.8 s),
// until she taps again; on success it names the model that answered, so she can see which one she is on
$('testConn').onclick = async () => {
  const why = $('connWhy');
  $('vConn').textContent = T('settings.test.working'); showWhy(why, null);
  try {
    if (settings.provider === 'custom' && !String(settings.model || '').trim()) throw Object.assign(new Error(T('model.err.nomodel')), { code: 'nomodel' });
    await M.testConnection(settings); $('vConn').textContent = T('settings.test.ok');
    showWhy(why, { text: T('model.test.ok', { model: settings.model }) });
    // with a companion open, also check that his whole card reached the model
    if (M.store.name){
      $('vConn').textContent = T('settings.test.card.working');
      const r = await M.checkCardArrived(settings);
      $('vConn').textContent = T(r.ok ? 'settings.test.card.ok' : 'settings.test.card.bad');
      if (!r.ok) showWhy(why, { text: T(r.whole ? 'settings.test.card.name' : 'settings.test.card.cut', { name: M.store.name }) });
    }
  }
  catch(e){ $('vConn').textContent = T('settings.test.fail'); showWhy(why, { text: errWords(e), raw: rawOf(e, settings) }); }
};

// --- a model before the first message -------------------------------------------------------------------------------
// 本机 here. The core's own default is unchanged (DEFAULT_SETTINGS: 本机 at localModelAddress(location)),
// so any other page on the core keeps it. Modu's page decides what an absent setting means for her: on the PC itself
// (file:, or plain http on 127.0.0.1 / localhost / [::1]: her own PC) 本机 as always. Anywhere else it asks
// once, quietly, whether a model server answers at that address (page and model behind one front door, his VM): a non-empty
// model list from GET …/models (3 s at most), or a 401 / 403 in JSON (a model server that wants its token: her first send
// says so and 去设置模型 opens 设置) is 'yes', and 本机 stays. Anything else (404, a web page, an empty list, no answer) is 'no':
// with nothing saved, the page's setting for this visit becomes no model yet (其他模型服务, no address), so nothing is sent
// and her first message opens the sheet. A server that answers only /chat/completions and not /models cannot be told
// from a static site without sending her words: it gets the sheet too, and 本机 is one tap away in 设置 (developer switch).
// Asked at the start when nothing is saved (remember is off: loadSettings marks a saved one), or when a saved 本机 has no
// token of its own; a saved 'no' keeps what she saved and her first message opens the sheet with a plain line.
const ON_PC = location.protocol === 'file:' || (location.protocol === 'http:' && /^(127\.0\.0\.1|localhost|\[::1\])$/i.test(location.hostname));
let localHere = ON_PC ? 'yes' : 'unknown', localAsk = null;
const localMine = s => !!String((s && s.token) || '').trim();   // a saved 本机 with its own token is her own setup: never second-guessed
function askLocal(){
  if (localAsk) return localAsk;
  const s = { provider:'local', endpoint: M.DEFAULT_SETTINGS.endpoint, token: String(settings.token || '').trim() };
  const late = new Promise(r => setTimeout(() => r('no'), 3000));
  localAsk = Promise.race([Promise.resolve().then(() => M.listModels(s)).then(l => Array.isArray(l) && l.length ? 'yes' : 'no', e => /^HTTP 40[13] \s*[{[]/.test(String((e && e.detail) || '')) ? 'yes' : 'no'), late]).then(v => {
    localHere = v;
    // nothing saved and no model here: no model yet, for this visit (saved only if she turns 记住 on later)
    if (v === 'no' && !settings.remember && settings.provider === 'local'){ Object.assign(settings, { provider:'custom', endpoint:'', model:'' }); if (current === 'settings') renderSettings(); }
    return v;
  });
  return localAsk;
}
if (!ON_PC && settings.provider === 'local' && !localMine(settings)) askLocal();
// What is still missing before her chat turn can go: '' when nothing is, 'wait' while the quiet ask above is out, else
// 'local' (a saved 本机 that does not answer here), 'service', 'key' or 'model'. 自己填 may need no key and no model name (a
// relay of her own that picks one: a saved address with no model was always sent as it is).
function modelMissing(s){
  if (!s) return '';
  if (s.provider === 'local'){
    if (ON_PC || localMine(s) || localHere === 'yes') return '';
    return localHere === 'no' ? 'local' : 'wait';
  }
  if (!String(s.endpoint || '').trim()) return 'service';
  const own = svcOf(s) === 'own';
  if (!own && !String(s.key || '').trim()) return 'key';
  if (!own && !String(s.model || '').trim()) return 'model';
  return '';
}
// her message, with no model set up: nothing is sent (no failure, no 消息发送失败). One sheet asks for a model in plain
// words; what she typed stays in the box and goes as soon as a model answers. Every other send goes on as before.
let herTurn = 0;   // when her last chat message went to the model: its failure is told in a sheet (modelerror below)
const sendGo = $('sendForm').onsubmit;
$('sendForm').onsubmit = e => {
  const text = $('text').value.trim(), miss = text && current === 'chat' ? modelMissing(settings) : '';
  if (miss && e && e.preventDefault) e.preventDefault();
  if (miss === 'wait'){ toast(T('first.model.asking')); askLocal().then(() => { if (current === 'chat' && $('text').value.trim() === text) $('sendForm').onsubmit({ preventDefault(){} }); }); return; }
  if (miss){ modelFirst(true); return; }
  if (text) herTurn = Date.now();
  return sendGo(e);
};
// the sheet: 1 a service by name (its address filled in, never shown), 2 its key with where to get one, 3 a model from
// its list or typed. 连接 asks the model once (测试连接); only an answer saves it. 自己填 and 本机 stay in 设置.
// What she filled in is kept for this visit (fmDraft, never saved) until a model answers, so the model list, 以后再说 or a
// closed sheet loses nothing. waiting: she has a message in the box, sent once a model answers.
let fmDraft = null;
function modelFirst(waiting){
  const name = S.name || '';
  const had = settings.provider === 'custom' && M.modelServices.some(x => x.id === svcOf(settings)) && String(settings.endpoint || '').trim();
  const d = fmDraft || (fmDraft = Object.assign(had ? { service: svcOf(settings), endpoint: settings.endpoint, key: settings.key || '', model: settings.model || '' } : { service: '', endpoint: '', key: '', model: '' }, { remember: !!settings.remember || !choseOff() }));
  sheet(`<div class="fmodel"><h3></h3><p class="fm-note" hidden></p><p class="fm-text"></p>
    <div class="fm-step" data-fstep="svc"></div><div class="opts fm-svc">${M.modelServices.map(x => `<button type="button" data-fsvc="${esc(x.id)}"><span>${esc(svcName(x.id))}</span></button>`).join('')}</div>
    <div class="fm-step" data-fstep="key"></div><small class="fm-how" id="fmHow"></small>
    <small class="fm-here" id="fmHere"></small>
    <input type="password" id="fmKey" autocomplete="off" spellcheck="false" autocapitalize="off">
    <div class="fm-step" data-fstep="model"></div>
    <div class="opts fm-pick"><button type="button" id="fmFetch"><span></span><span class="val" id="fmFetchVal">›</span></button></div>
    <div class="opt why" id="fmFetchWhy" hidden></div>
    <input type="text" id="fmModel" autocomplete="off" spellcheck="false" autocapitalize="off">
    <div class="opts fm-keep"><button type="button" id="fmRemember"><span><span></span><small class="fm-keepsay"></small></span><span class="switch"></span></button></div>
    <div class="opt why" id="fmWhy" hidden></div>
    <button class="btn" id="fmGo"></button><button class="btn2" id="fmMore"></button><button class="btn2" data-close></button></div>`, el => {
    const q = id => el.querySelector('#' + id), mine = el.querySelector('.fmodel');
    el.querySelector('h3').textContent = T('first.model.title', { name });
    // a saved 本机 that does not answer on this site: said first, in plain words
    if (settings.provider === 'local'){ const n = el.querySelector('.fm-note'); n.hidden = false; n.textContent = T('first.model.nolocal', { name }); }
    el.querySelector('.fm-text').textContent = T('first.model.text', { name });
    for (const s of el.querySelectorAll('[data-fstep]')) s.textContent = T('first.model.' + s.dataset.fstep);
    q('fmKey').placeholder = T('first.model.key.ph'); q('fmModel').placeholder = T('first.model.model.ph');
    q('fmFetch').firstChild.textContent = T('first.model.pick');
    q('fmRemember').firstChild.firstChild.textContent = T('first.model.remember');
    q('fmHere').textContent = T('first.model.remember.here');
    q('fmGo').textContent = T(waiting ? 'first.model.go' : 'first.model.go.nomsg');
    q('fmMore').textContent = T('first.model.more'); el.querySelector('[data-close]').textContent = T('first.model.later');
    const draw = () => {
      for (const b of el.querySelectorAll('[data-fsvc]')) b.classList.toggle('on', b.dataset.fsvc === d.service);
      q('fmHow').textContent = d.service ? T('model.how.' + d.service) : T('first.model.need.svc');
      q('fmKey').value = d.key; q('fmModel').value = d.model;
      q('fmRemember').lastChild.classList.toggle('on', d.remember);
      el.querySelector('.fm-keepsay').textContent = T(d.remember ? 'first.model.remember.on' : 'first.model.remember.off');
    };
    for (const b of el.querySelectorAll('[data-fsvc]')) b.onclick = () => {
      const x = M.modelServices.find(s => s.id === b.dataset.fsvc); if (!x || x.id === d.service) return;
      // one service's key and model names never go to another
      Object.assign(d, { service: x.id, endpoint: x.endpoint, key: '', model: '' }); showWhy(q('fmFetchWhy'), null); showWhy(q('fmWhy'), null); draw();
    };
    q('fmKey').oninput = () => { d.key = q('fmKey').value.trim(); };
    q('fmModel').oninput = () => { d.model = q('fmModel').value.trim(); };
    q('fmRemember').onclick = () => { d.remember = !d.remember; markKeep(d.remember); draw(); };
    const need = () => !d.service ? 'svc' : !d.key ? 'key' : !d.model ? 'model' : '';
    q('fmFetch').onclick = () => {
      const n = need(); if (n === 'svc' || n === 'key'){ showWhy(q('fmFetchWhy'), { text: T('first.model.need.' + n) }); return; }
      // the list is a sheet of its own: it comes back here with the model she tapped
      fetchModels(Object.assign({}, settings, { provider:'custom' }, d), q('fmFetchVal'), q('fmFetchWhy'), m => { d.model = m.id; modelFirst(waiting); });
    };
    q('fmMore').onclick = () => { closeSheet(); go('settings'); };
    q('fmGo').onclick = async () => {
      const n = need(); if (n){ showWhy(q('fmWhy'), { text: T('first.model.need.' + n) }); return; }
      const use = Object.assign({}, settings, { provider:'custom', service: d.service, endpoint: d.endpoint, key: d.key, model: d.model });
      q('fmGo').disabled = true; q('fmGo').textContent = T('first.model.working'); showWhy(q('fmWhy'), null);
      try { await M.testConnection(use); }
      catch(e){ q('fmGo').disabled = false; q('fmGo').textContent = T(waiting ? 'first.model.go' : 'first.model.go.nomsg'); showWhy(q('fmWhy'), { text: errWords(e), raw: rawOf(e, use) }); return; }
      Object.assign(settings, { provider:'custom', service: d.service, endpoint: d.endpoint, key: d.key, model: d.model, remember: d.remember });
      fmDraft = null; persist(); usageAgain(); toast(T('first.model.ok'));
      // only this sheet closes (an answer that comes late never closes another one)
      if (mine.isConnected && $('scrim').classList.contains('open')) closeSheet();
      if (current === 'settings') renderSettings();
      if (waiting && current === 'chat' && $('text').value.trim()) $('sendForm').onsubmit({ preventDefault(){} });
    };
    draw();
  });
}
// her message did not reach him: what happened and what to do next, in one sheet, while she is in his chat. The chat
// keeps its own 消息发送失败 under her message; this says why. Only for her own turn (herTurn), never a side call's.
const FAIL_NEXT = { net:'net', busy:'later', server:'later', key:'setup', credit:'setup', denied:'setup', policy:'setup', model:'setup', nomodel:'setup', address:'setup', notmodel:'setup', noaddress:'setup', long:'again', thought:'again', filtered:'again', empty:'again' };
M.on((ev, data) => {
  // her turn is over once he answered, did not answer, is asleep, or the turn ended (idle comes after its modelerror)
  if ((ev === 'message' && data && !data.is_user) || ev === 'noreply' || ev === 'deferred' || (ev === 'phase' && data === 'idle')) { herTurn = 0; return; }
  // own: the call was hers (her chat turn passes extra.own); a side call failing meanwhile is not her message
  if (ev !== 'modelerror' || !data || !data.own || !herTurn || current !== 'chat' || Date.now() - herTurn > 6e5) return;
  herTurn = 0;
  const name = S.name || '', next = FAIL_NEXT[data.code] || 'again';
  sheetLater(`<h3></h3><p class="fm-what"></p><p class="fm-next"></p>${next === 'setup' ? '<button class="btn" id="cfSetup"></button>' : ''}<button class="btn2" data-close></button>`, el => {
    el.querySelector('h3').textContent = T('chat.fail.title', { name });
    el.querySelector('.fm-what').textContent = errWords({ code: data.code, message: '' });
    el.querySelector('.fm-next').textContent = T('chat.fail.next.' + next, { name });
    el.querySelector('[data-close]').textContent = T('chat.fail.ok');
    // 本机 or her own address: her own brain is fixed in 设置, never swapped for a cloud service from here
    const b = el.querySelector('#cfSetup'), hers = settings.provider === 'local' || svcOf(settings) === 'own';
    if (b){ b.textContent = T('chat.fail.setup'); b.onclick = () => { closeSheet(); if (hers) go('settings'); else setTimeout(() => modelFirst(false), 260); }; }
  });
});
$('switchChar').onclick = () => go('chats');
$('memRow').onclick = () => go('memory');   // the count opens 记忆
// 安全模式 (safe.js): the way back when a look breaks the page
function safeSheet(){
  sheet(`<h3>${esc(T('safe.title'))}</h3><p>${esc(T(SAFE ? 'safe.text' : 'safe.enter.text'))}</p>` + (SAFE
    ? `<button class="btn" id="safeReset">${esc(T('safe.reset'))}</button><button class="btn2" id="safeLeave">${esc(T('safe.leave'))}</button><button class="btn2" data-close>${esc(T('safe.stay'))}</button>`
    : `<button class="btn" id="safeEnter">${esc(T('safe.enter'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`), el => {
    const b = id => el.querySelector('#' + id);
    if (b('safeReset')) b('safeReset').onclick = () => window.ModuSafe.leave(true);
    if (b('safeLeave')) b('safeLeave').onclick = () => window.ModuSafe.leave(false);
    if (b('safeEnter')) b('safeEnter').onclick = () => window.ModuSafe.enter();
  });
}
$('safeMode').onclick = safeSheet;
// 备份 (backup.js): export his folder as one .zip; import one back as a new contact
// an iPhone / iPad (Safari asks before a download, and she may say no): the toast says it is ready, not saved
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const STANDALONE = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
// what she sees when a backup goes wrong is plain words: a known code has its own line, a sentence the core or
// backup.js wrote in Chinese stays, raw JS text never
function plainErr(e, pre){ const k = e && e.code ? pre + e.code : ''; return k && k in WORDS ? T(k) : e && /[\u4e00-\u9fff]/.test(e.message || '') ? e.message : T(pre + 'other'); }
let exporting = false, restoring = false;   // a second tap while the first is still working does nothing
$('exportBtn').onclick = async () => {
  if (exporting) return; exporting = true;
  // one .zip, said as one file, and the row keeps saying it was saved (a toast alone is easy to miss)
  try {
    const r = await window.ModuBackup.exportCompanion(M);
    // a host's save sheet (the Android shell, ModuBackup.hostSave): saved only when she saved it there, never "in 下载"
    if (window.ModuBackup.hostSave){
      const got = await window.ModuBackup.save(r.blob, r.filename);
      if (got && got.saved){ toast(T('shell.export.done', { file: r.filename })); $('vExport').textContent = T('settings.export.saved') + ' ›'; }
      else toast(T('shell.export.not'));
      return;
    }
    window.ModuBackup.save(r.blob, r.filename);
    if (IOS) toast(T('settings.export.ready', { file: r.filename }));
    else { toast(T('settings.export.done', { file: r.filename })); $('vExport').textContent = T('settings.export.saved') + ' ›'; }
  }
  catch(e){ toast(T('settings.export.fail') + plainErr(e, 'settings.export.err.')); }
  finally { exporting = false; }
};
$('importBtn').onclick = () => { if (DEMO) { toast(T('settings.import.demo')); return; } $('importFile').click(); };
// the same backup restored again: she is asked (open him / one more / cancel). → 'open' | 'again' | null
function askSame(p){
  return new Promise(resolve => {
    const scrim = $('scrim'), out = e => { if (e.target === scrim || e.target.closest('[data-close]')) done(null); };
    const done = v => { scrim.removeEventListener('click', out); resolve(v); };
    scrim.addEventListener('click', out);
    sheet(`<h3></h3><p></p><button class="btn" id="sameOpen"></button><button class="btn2" id="sameAgain"></button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
      el.querySelector('h3').textContent = T('settings.import.same.title', { name: p.same.name });
      el.querySelector('p').textContent = T('settings.import.same.text', { name: p.same.name });
      el.querySelector('#sameOpen').textContent = T('settings.import.same.open', { name: p.same.name });
      el.querySelector('#sameAgain').textContent = T('settings.import.same.again');
      el.querySelector('#sameOpen').onclick = () => { closeSheet(); done('open'); };
      el.querySelector('#sameAgain').onclick = () => { closeSheet(); done('again'); };
    });
  });
}
$('importFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f || restoring) return;
  restoring = true;
  try {
    const p = await window.ModuBackup.peek(f, M);
    if (p.same){
      const a = await askSame(p);
      if (a === 'open'){ if (await M.openContact(p.same.id)) go('chat'); else toast(T('import.toast.notopened')); }
      if (a !== 'again') return;
    }
    let root;
    if (PICK) { toast(T('import.toast.pick')); root = await window.showDirectoryPicker({ mode:'readwrite', id:'modu' }); }
    else root = M.phoneRoot();
    const r = await window.ModuBackup.importCompanion(f, root, M);
    toast(T('settings.import.done', { name: r.name })); go('chat');
    if (!PICK) keepNotice({ persisted: r.persisted });   // 换手机: the same once-only line as after her own import
  } catch(err){
    if (err.name === 'AbortError') return;
    if (String(err.code).startsWith('storage-')) problem(T('save.fail.title'), T('settings.import.fail') + plainErr(err, 'settings.import.err.'), failLine(err));
    else toast(T('settings.import.fail') + plainErr(err, 'settings.import.err.'));
  } finally { restoring = false; }
};
// after she moves her own companion into this phone the core asks the browser to keep him
// ('storage'). Not kept: said once. On an iPhone not opened from the home screen, Safari clears a site after 7 days
// without a visit, and private browsing loses him when the tab closes. A home-screen web app has its own storage, so the
// way to keep him is a backup carried over: 导出备份 here, then import it in the home-screen 小手机; elsewhere, a backup.
M.on((ev, d) => { if (ev !== 'storage') return; if (d && d.where === 'memory') storageWarn({ ok: false, why: 'no-indexeddb', kind: 'memory' }); else keepNotice(d); });
// the sheet waits for an open one (the default char's question) to close; it counts as seen only when
// one of its own buttons is tapped (a stray tap on the backdrop does not); and with localStorage blocked (an in-app browser,
// old private mode) it is said once per visit
const keepTold = new Set();
let keepWaiting = '';
function keepNotice(d){
  if (!d || d.persisted !== false) return;
  const k = IOS && !STANDALONE ? 'keep.ios' : 'keep.other', seen = 'modu-keep-told';
  if (keepTold.has(k) || keepWaiting === k) return;
  try { if (localStorage.getItem(seen) === k) return; } catch {}
  const told = () => { keepTold.add(k); try { localStorage.setItem(seen, k); } catch {} };
  keepWaiting = k;
  setTimeout(() => {
    const name = S.name || T('about.him');
    if (k === 'keep.other') { keepWaiting = ''; told(); toast(T('keep.other', { name })); return; }
    sheetLater(`<h3></h3><p></p><button class="btn" id="keepExport">${esc(T('settings.export'))}</button><button class="btn2" id="keepOk">${esc(T('ok'))}</button>`, el => {
      keepWaiting = '';
      el.querySelector('h3').textContent = T('keep.ios.title', { name }); el.querySelector('p').textContent = T('keep.ios.text', { name });
      el.querySelector('#keepExport').onclick = () => { told(); closeSheet(); $('exportBtn').click(); };
      el.querySelector('#keepOk').onclick = () => { told(); closeSheet(); };
    });
  }, 900);
}
// 放到手机桌面: the steps for the phone she is on. iPhone: Safari's 添加到主屏幕. Android in Chrome: its
// 添加到主屏幕 / 安装应用 (the manifest makes it an app with no address bar). Anywhere else (Huawei's own app, QQ, WeChat,
// which may only make a bookmark that opens with its bars): open it in Chrome. HarmonyOS NEXT (no Android, no Chrome):
// Huawei's own app is the only way, its own steps. Not shown on a computer, nor once she opened 小手机 from the home screen.
const UA = navigator.userAgent, HARMONY = /OpenHarmony/i.test(UA) && !/Android/i.test(UA), ANDROID = /Android/i.test(UA);
const CHROME = ANDROID && /Chrome\//.test(UA) && !/HuaweiBrowser|HONORBrowser|HarmonyOS|MiuiBrowser|HeyTapBrowser|VivoBrowser|SamsungBrowser|UCBrowser|QQBrowser|Quark|EdgA|OPR\/|\bQQ\/|MicroMessenger|; wv\)/.test(UA);
$('installBtn').hidden = STANDALONE || !(IOS || ANDROID || HARMONY);
$('installBtn').onclick = () => {
  const k = IOS ? 'install.ios' : HARMONY ? 'install.harmony' : CHROME ? 'install.android' : 'install.other';
  sheet(`<h3>${esc(T('install.title'))}</h3><p style="white-space:pre-line">${esc(T(k))}</p><button class="btn" data-close>${esc(T('ok'))}</button>`);
};
// 关于: the true facts about how his things are made and kept, said once, here, in plain words
$('aboutBtn').onclick = () => {
  const name = S.name || T('about.him');
  sheet(`<h3>${esc(T('about.title'))}</h3>` + ['about.words', 'about.kept', 'about.peek', 'about.money', 'about.model'].map(k => `<p>${esc(T(k, { name }))}</p>`).join('') +
    `<p class="sub">${esc(T('about.version', { v: VERSION }))}</p>` +
    // inside the Android app: the shell's version (app/shell.js says what it wired, window.ModuShellLink)
    (window.ModuShellLink ? `<p class="sub" id="aboutShell">${esc(T('about.shell', { v: window.ModuShellLink.shell }))}</p>` : '') +
    `<button class="btn" data-close>${esc(T('ok'))}</button>`);
};
// 版本: seven taps turn the developer switch on or off (like a phone's 关于手机 → 版本号)
let devTaps = 0, devTapT = 0;
$('versionRow').onclick = () => {
  clearTimeout(devTapT); devTapT = setTimeout(() => devTaps = 0, 3000);
  devTaps++;
  if (devTaps >= 7) { devTaps = 0; setDev(!DEV); renderSettings(); toast(T(DEV ? 'settings.dev.on' : 'settings.dev.offed')); return; }
  if (devTaps >= 4) toast(T(DEV ? 'settings.dev.left.off' : 'settings.dev.left', { n: 7 - devTaps }));
};
$('devOff').onclick = () => { setDev(false); renderSettings(); toast(T('settings.dev.offed')); };
// the bridge, shown in 设置 → 高级 and in 身体 → 关联设备 (StackChan is one of its drivers)
function renderBridge(b){
  const t = b.status === 'off' ? '' : T('settings.bridge.' + b.status);
  $('vBridge').hidden = !t;
  $('vBridge').textContent = t + (b.status === 'on' && b.drivers.length ? ' · ' + b.drivers.join('、') : '');
  $('vBridge2').textContent = t ? $('vBridge').textContent : T('dev.bridge.none');
  const sc = b.status === 'on' && b.drivers.includes('stackchan');
  $('scChip').textContent = T(sc ? 'dev.on' : b.status === 'on' ? 'dev.bridge.only' : 'dev.off');
  $('scChip').classList.toggle('ok', sc);
  $('scSub').textContent = T(sc ? 'dev.stackchan.on' : 'dev.stackchan.sub');
}

// a bridge address from a link that is not this computer: nothing connects until she answers
function askBridge(url){
  sheet(`<h3>${esc(T('settings.bridge.ask'))}</h3><p>${esc(T('settings.bridge.ask.text'))}</p><p id="bAskAddr" style="word-break:break-all">${esc(url)}</p><button class="btn" id="bAllow">${esc(T('settings.bridge.allow'))}</button><button class="btn2" id="bDeny" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('#bAllow').onclick = () => { settings.bridge = url; persist(); $('sBridge').value = $('sBridge2').value = url; M.bridgeConnect(url); closeSheet(); };
  });
}

// ---------- 问题报告: the report (core report.js, INTERFACES "The report") ----------
// One screen, #report: her tester code (asked once, kept), the self-check (check.html) and the report itself, shown as
// it will go, then one button. With an inbox set (ModuCore.report.inbox / setSender) the button sends it; until then it
// copies it, to paste in the group. A core of her own without the report: the screen says so and offers the self-check.
// The screen brings its own section, so the page needs no markup for it; it draws itself each time it is shown.
const RP = 'report' in M ? M.report : null;   // asked with `in`: a core of one's own (a remote one) may not have it
let rpLast = null, rpBusy = false;
const rpEl = document.createElement('section');
rpEl.className = 'screen'; rpEl.id = 's-report'; rpEl.hidden = true;
rpEl.innerHTML = `<div class="pad-top"></div>
  <div class="bar"><button class="back" data-go="home" aria-label="back"><svg class="ic"><use href="#i-back"/></svg></button><div class="title" data-t="report.title"></div></div>
  <div class="list">
    <div class="foot" data-t="report.lead"></div>
    <div class="group rp-ask" id="rpAsk" hidden>
      <p class="rp-asktext" data-t="report.code.ask"></p>
      <label class="opt"><span data-t="report.code"></span><input id="rpCode" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" data-tp="report.code.place"></label>
      <button class="opt" id="rpCodeSave"><span data-t="report.code.save"></span><span class="val">›</span></button>
      <button class="opt" id="rpCodeSkip"><span data-t="report.code.skip"></span><span class="val">›</span></button>
    </div>
    <div class="group">
      <button class="opt" id="rpCodeRow"><span data-t="report.code"></span><span class="val" id="rpCodeVal"></span></button>
      <a class="opt" id="rpCheck" href="check.html#report"><span class="rp-two"><span data-t="report.check"></span><small id="rpCheckSub"></small></span><span class="val">›</span></a>
    </div>
    <pre class="rp-text" id="rpText"></pre>
    <button class="btn" id="rpGo"></button>
    <div class="foot" id="rpFoot"></div>
  </div>`;
$('scrim').parentNode.insertBefore(rpEl, $('scrim'));
const rpQ = id => rpEl.querySelector('#' + id);
function reportAsk(show){
  rpQ('rpAsk').hidden = !show;
  if (show) rpQ('rpCode').value = RP ? RP.tester() : '';
}
// the button is busy while the report is being made (it then copies the text she sees, made a moment ago)
function reportBusy(on){ rpBusy = on; rpQ('rpGo').disabled = on; rpQ('rpGo').setAttribute('aria-busy', on ? 'true' : 'false'); }
let rpSendFailed = false, rpRound = 0;
const reportSends = () => !!RP && RP.canSend() && !rpSendFailed;
async function reportRender(){
  if (!RP){
    rpQ('rpText').textContent = T('report.none'); rpQ('rpGo').hidden = true; rpQ('rpCodeRow').hidden = true; rpQ('rpFoot').textContent = '';
    rpQ('rpCheckSub').textContent = T('report.check.sub'); return;
  }
  const code = RP.tester();
  rpQ('rpCodeVal').textContent = (code || T('report.code.none')) + ' ›';
  if (!RP.asked() && rpQ('rpAsk').hidden) reportAsk(true);   // asked once: until she saves a code or says she has none
  const c = RP.checkFound();
  rpQ('rpCheckSub').textContent = c ? T('report.check.at', { at: c.at || '?', no: c.no }) : T('report.check.none');
  const send = reportSends();
  rpQ('rpGo').textContent = T(send ? 'report.send' : 'report.copy');
  rpQ('rpFoot').textContent = send ? '' : T('report.noinbox');
  rpQ('rpText').textContent = rpLast ? rpLast.text : T('report.making');
  const round = ++rpRound; reportBusy(true);
  let r = null; try { r = await RP.make({ version: VERSION }); } catch {}
  if (round !== rpRound) return;   // a newer drawing is on its way
  rpLast = r; reportBusy(false);
  if (!rpEl.hidden) rpQ('rpText').textContent = rpLast ? rpLast.text : T('report.fail');
}
// the old way to copy: the text selected and the browser's copy; false when it would not
function reportExec(){
  try {
    const r = document.createRange(); r.selectNodeContents(rpQ('rpText')); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    return !!(document.execCommand && document.execCommand('copy'));
  } catch { return false; }
}
// copy inside her tap, before anything is awaited: an iPhone allows the clipboard only there. The clipboard, else the
// old way; when neither takes it, the text stays selected and she is told to hold it
function reportCopyNow(t){
  if (navigator.clipboard && navigator.clipboard.writeText){
    let p; try { p = navigator.clipboard.writeText(t); } catch { p = Promise.reject(new Error('clipboard')); }
    p.then(() => toast(T('report.copied')), () => { if (reportExec()) toast(T('report.copied')); else toast(T('report.hold')); });
    return;
  }
  toast(T(reportExec() ? 'report.copied' : 'report.hold'));
}
rpQ('rpGo').onclick = () => {
  if (!RP || rpBusy) return;
  if (!rpLast){ toast(T('report.fail')); reportRender(); return; }   // it could not be made: said, and tried again
  // copy (also the tap after a failed send; the one after that sends again)
  if (!reportSends()){ reportCopyNow(rpLast.text); rpSendFailed = false; reportRender(); return; }
  reportBusy(true);
  (async () => {
    let r = null; try { r = await RP.make({ version: VERSION }); } catch {}
    if (!r){ toast(T('report.fail')); reportBusy(false); return; }
    rpLast = r; rpQ('rpText').textContent = r.text;
    const s = await RP.send({ report: r });
    if (s.sent) toast(T('report.sent'));
    else { rpSendFailed = true; toast(T('report.send.fail')); }   // the next tap copies (a tap of her own: the clipboard allows it)
    reportBusy(false); reportRender();
  })().catch(() => { toast(T('report.fail')); reportBusy(false); });
};
rpQ('rpCodeRow').onclick = () => { reportAsk(rpQ('rpAsk').hidden); if (!rpQ('rpAsk').hidden) rpQ('rpCode').focus(); };
rpQ('rpCodeSave').onclick = () => {
  const v = rpQ('rpCode').value.trim();
  if (!v){ toast(T('report.code.bad')); return; }
  const kept = RP && RP.setTester(v);
  if (!kept){ toast(T('report.code.bad')); return; }
  rpQ('rpCode').blur(); reportAsk(false); toast(T('report.code.saved')); reportRender();
};
rpQ('rpCode').addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); rpQ('rpCodeSave').click(); } });
rpQ('rpCodeSkip').onclick = () => { if (RP) RP.setTester(''); rpQ('rpCode').blur(); reportAsk(false); reportRender(); };
// drawn each time the screen is shown (go('report') shows it by its id, s-report)
new MutationObserver(() => { if (!rpEl.hidden) reportRender(); }).observe(rpEl, { attributes: true, attributeFilter: ['hidden'] });
// ---------- 设置 → 应用: each app's own options (apps 0.6, ModuApps.options) ----------
// 设置 has one 应用 list: a row for every ready app that declared options (index.json order), then the screens that are
// not apps and declared theirs (the chat). A row opens #appopts, which draws each option by its kind: a switch, a choice,
// a number, two times (time-range), a line of text. A kind it does not know is not drawn (its default holds). A contact
// option is his, the one open now, under 和<name>; a phone option is this phone's. Each says whether he is told. The
// screen brings its own section, so the page needs no markup for it beyond the list's box in 设置.
const AO = A && A.options ? A.options : null;
const AO_KINDS = ['switch', 'choice', 'number', 'time-range', 'text'];
let aoId = '';
try { aoId = sessionStorage.getItem('modu-appopts') || ''; } catch {}
const aoEl = document.createElement('section');
aoEl.className = 'screen'; aoEl.id = 's-appopts'; aoEl.hidden = true;
aoEl.innerHTML = `<div class="pad-top"></div>
  <div class="bar"><button class="back" data-go="settings" aria-label="back"><svg class="ic"><use href="#i-back"/></svg></button><div class="title" id="aoTitle"></div></div>
  <div class="list" id="aoList"></div>`;
$('scrim').parentNode.insertBefore(aoEl, $('scrim'));
// what each kind's value reads as, in her words (and in the line he is told)
function aoValue(o, v){
  const name = S.name || '';
  if (o.kind === 'switch') return T(v ? 'options.on' : 'options.off');
  if (o.kind === 'choice'){ const c = (o.choices || []).find(x => x.value === v); return c ? T(c.title, { name }) : ''; }
  if (o.kind === 'time-range') return Array.isArray(v) && v[0] && v[0] !== v[1] ? T('options.range', { from: v[0], to: v[1] }) : T('options.range.none');
  return v == null ? '' : String(v);
}
// a told option's line, for him (the registry logs it, what: 'option')
if (AO) AO.teller(({ id, option, value }) => {
  const e = AO.list().find(x => x.id === id);
  return T('options.told.line', { app: e ? T(e.title) : id, title: T(option.title, { name: S.name || '' }), value: aoValue(option, value) });
});
const aoShown = o => AO_KINDS.includes(o.kind) && (!o.dev || DEV) && (o.scope !== 'contact' || !!S.name);
// the 应用 box in 设置: one row per app with an option she can see now; none, no box
function renderAppOptsBox(){
  const box = $('appOptsBox'), list = $('appOptsList'); if (!box || !list) return;
  const rows = AO && S.name ? AO.list().filter(e => e.options.some(aoShown)) : [];
  list.innerHTML = rows.map(e => `<button class="opt" data-appopts="${esc(e.id)}"><span class="ao-app">${e.icon ? `<svg class="ic"><use href="#${esc(e.icon)}"/></svg>` : ''}<span></span></span><span class="val">›</span></button>`).join('');
  [...list.querySelectorAll('[data-appopts]')].forEach((b, i) => { b.querySelector('.ao-app > span').textContent = T(rows[i].title); b.onclick = () => openAppOpts(rows[i].id); });
  box.hidden = !rows.length;
}
function openAppOpts(id){ aoId = id; try { sessionStorage.setItem('modu-appopts', id); } catch {} go('appopts'); }
function aoRow(o, v){
  const name = S.name || '', told = T(o.told ? 'options.told.yes' : 'options.told.no', { name });
  const sub = esc([o.foot ? T(o.foot, { name }) : '', told].filter(Boolean).join(' · '));
  const head = `<span class="ao-two"><span>${esc(T(o.title, { name }))}</span><small>${sub}</small></span>`;
  const k = esc(o.key);
  if (o.kind === 'switch') return `<button class="opt" data-ao="${k}">${head}<span class="switch${v ? ' on' : ''}"></span></button>`;
  if (o.kind === 'number') return `<label class="opt" data-ao="${k}">${head}<input type="number" inputmode="decimal" value="${esc(v)}"${Number.isFinite(o.min) ? ` min="${o.min}"` : ''}${Number.isFinite(o.max) ? ` max="${o.max}"` : ''}${Number.isFinite(o.step) ? ` step="${o.step}"` : ''}></label>`;
  if (o.kind === 'text') return `<label class="opt" data-ao="${k}">${head}<input value="${esc(v)}" maxlength="500" spellcheck="false"></label>`;
  return `<button class="opt" data-ao="${k}">${head}<span class="val">${esc(aoValue(o, v))} ›</span></button>`;
}
function renderAppOpts(){
  const e = AO && S.name ? AO.list().find(x => x.id === aoId) : null;
  if (!e){ go('settings', { nav: 'replace' }); return; }
  const name = S.name || '', shown = e.options.filter(aoShown);
  $('aoTitle').textContent = T(e.title);
  const group = (scope, title) => {
    const os = shown.filter(o => o.scope === scope); if (!os.length) return '';
    return `<div class="gtitle">${esc(title)}</div><div class="group" data-scope="${scope}">${os.map(o => aoRow(o, AO.get(e.id, o.key))).join('')}</div>`;
  };
  $('aoList').innerHTML = group('contact', T('options.group.contact', { name })) + group('phone', T('options.group.phone'));
  for (const el of $('aoList').querySelectorAll('[data-ao]')){
    const o = e.options.find(x => x.key === el.dataset.ao); if (!o) continue;
    const put = async v => { if (!(await AO.set(e.id, o.key, v))) toast(T('options.bad')); if (current === 'appopts') renderAppOpts(); };
    if (o.kind === 'switch') el.onclick = () => put(!AO.get(e.id, o.key));
    else if (o.kind === 'choice'){
      const cs = o.choices || [];
      el.onclick = () => choose(T(o.title, { name }), cs.map((c, i) => [String(i), T(c.title, { name })]), String(cs.findIndex(c => c.value === AO.get(e.id, o.key))), i => put(cs[Number(i)].value));
    }
    else if (o.kind === 'time-range') el.onclick = () => aoRange(T(o.title, { name }), AO.get(e.id, o.key), put);
    else { const inp = el.querySelector('input'); inp.onchange = () => put(o.kind === 'number' ? Number(inp.value) : inp.value); }
  }
}
// two times, any two: 从 HH:MM 到 HH:MM; the same time twice is none
function aoRange(title, v, cb){
  const [a, b] = Array.isArray(v) ? v : ['', ''];
  sheet(`<h3>${esc(title)}</h3><div class="ao-range"><label><span>${esc(T('options.range.from'))}</span><input type="time" data-from value="${esc(a)}"></label><label><span>${esc(T('options.range.to'))}</span><input type="time" data-to value="${esc(b)}"></label></div>
    <button class="btn" data-save>${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('[data-save]').onclick = () => {
      const f = el.querySelector('[data-from]').value.slice(0, 5), t = el.querySelector('[data-to]').value.slice(0, 5);
      if (!/^\d\d:\d\d$/.test(f) || !/^\d\d:\d\d$/.test(t)){ toast(T('options.range.bad')); return; }
      closeSheet(); cb([f, t]);
    };
  });
}
new MutationObserver(() => { if (!aoEl.hidden) renderAppOpts(); }).observe(aoEl, { attributes: true, attributeFilter: ['hidden'] });
// a companion opened or an app registered: 设置 and this page draw again
if (A) A.on(ev => { if (ev !== 'options' && ev !== 'apps') return; if (current === 'settings') renderAppOptsBox(); else if (current === 'appopts') renderAppOpts(); });
// ---------- 我的称号 (her titles) ----------
// 聊天设置 › 我的称号: the titles on her phone, the one beside her name,
// and the two ways to take one in: 从图片领取 (the saved 称号卡; its QR code is read here, offline) and 输入领取码. A title is
// hers, in her own store: never in his folder, never in his prompt, and nothing is sent anywhere. A badge is always the
// core's draw(): a DOM element built from the record, never HTML text. A core without titles (a self-builder's own) shows
// no 我的称号 row at all.
const honorApi = () => ('honors' in M && M.honors && typeof M.honors.list === 'function' ? M.honors : null);   // asked with `in`: a core of one's own may have none
const honorBadge = (rec, size) => { const h = honorApi(); return h ? h.draw(rec, { size, blank: T('honor.blank') }) : null; };
let honorPicker = null;
function honorFile(){
  if (honorPicker) return honorPicker;
  honorPicker = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true, id: 'honorFile' });
  document.body.appendChild(honorPicker);
  honorPicker.onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f || !honorApi()) return;
    toast(T('honor.reading'));
    let r = null; try { r = await honorApi().fromPicture(f); } catch { r = { ok: false, why: 'picture' }; }
    honorDone(r, 'picture');
  };
  return honorPicker;
}
// what came of a code or a picture, in her words
function honorDone(r, how){
  if (r && r.ok){
    const L = honorApi().look(r.record || { honor: r.honor });
    toast(r.fresh ? T('honor.got', { name: L.zh || T('honor.blank') }) : T('honor.have', { name: L.zh || T('honor.blank') }));
    honorSheet(); return;
  }
  const why = r && r.why || 'unknown';
  $('toast').classList.remove('show');   // 正在读图 is over: the answer is on the sheet
  const key = { empty: 'honor.why.empty', unknown: how === 'picture' ? 'honor.why.unknown.pic' : 'honor.why.unknown', store: 'honor.why.store',
    'no-code': 'honor.why.nocode', picture: 'honor.why.picture', 'too-big': 'honor.why.toobig', 'no-reader': 'honor.why.noreader' }[why] || 'honor.why.unknown';
  if (how === 'typed'){ const el = document.getElementById('honorWhy'); if (el){ el.textContent = T(key); el.hidden = false; return; } }
  honorSheet(T(key));
}
// the list sheet. said: a line to show on top (why a picture was refused)
async function honorSheet(said){
  const h = honorApi(); if (!h) return;
  let mine = [], on = null;
  try { mine = (await h.list()).filter(r => h.look(r).drawn); } catch { mine = []; }   // one bad record never hides the rest
  try { on = await h.shown(); } catch { on = null; }
  sheet(`<h3>${esc(T('honor.title'))}</h3><p class="honor-why" id="honorSaid" role="alert" hidden></p>
    <p class="honor-lead">${esc(T(mine.length ? 'honor.lead' : 'honor.none'))}</p>
    <div class="opts honor-list" id="honorList"></div>
    <button class="btn" id="honorPic">${esc(T('honor.pic'))}</button><button class="btn2" id="honorType">${esc(T('honor.type'))}</button><button class="btn2" id="honorOk">${esc(T('ok'))}</button>`, el => {
    el.querySelector('#honorOk').onclick = () => chatSettings();   // 确认: back to 聊天设置, where 我的称号 was opened
    if (said){ const s = el.querySelector('#honorSaid'); s.textContent = said; s.hidden = false; }
    const list = el.querySelector('#honorList'); list.hidden = !mine.length;
    for (const r of mine){
      const L = h.look(r), b = document.createElement('button'), left = document.createElement('span'), val = document.createElement('span');
      b.className = 'honor-row'; b.dataset.honorId = L.honor; b.setAttribute('aria-pressed', on && on.honor === r.honor ? 'true' : 'false');
      const badge = honorBadge(r, 'md'); if (badge) left.appendChild(badge);
      if (L.en){ const en = document.createElement('small'); en.className = 'honor-en'; en.textContent = L.en; left.appendChild(en); }
      left.className = 'honor-left'; val.className = 'val'; val.textContent = on && on.honor === r.honor ? T('honor.worn') : T('honor.wear');
      b.append(left, val);
      b.onclick = async () => { await h.show(on && on.honor === r.honor ? '' : r.honor); honorSheet(); };
      list.appendChild(b);
    }
    el.querySelector('#honorPic').onclick = () => { if (!h.canRead){ honorSheet(T('honor.why.noreader')); return; } honorFile().click(); };
    el.querySelector('#honorType').onclick = () => honorTypeSheet();
  });
}
function honorTypeSheet(){
  sheet(`<h3>${esc(T('honor.type'))}</h3><p>${esc(T('honor.type.hint'))}</p>
    <input type="text" id="honorCode" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc(T('honor.type.place'))}">
    <p class="honor-why" id="honorWhy" role="alert" hidden></p>
    <button class="btn" id="honorGo">${esc(T('honor.type.go'))}</button><button class="btn2" id="honorBack">${esc(T('cancel'))}</button>`, el => {
    const inp = el.querySelector('#honorCode'), go = el.querySelector('#honorGo');
    const run = async () => {
      if (go.disabled) return; go.disabled = true;
      let r = null; try { r = await honorApi().redeem(inp.value, { got: 'typed' }); } catch { r = { ok: false, why: 'store' }; }
      go.disabled = false; honorDone(r, 'typed');
    };
    go.onclick = run; inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) run(); };
    inp.oninput = () => { el.querySelector('#honorWhy').hidden = true; };
    el.querySelector('#honorBack').onclick = () => honorSheet();
  });
}
// 聊天设置's two places: the row 我的称号 (how many she has) and the one beside her name
async function honorRows(el){
  const h = honorApi(), row = el.querySelector('#csHonor'); if (!row) return;
  if (!h){ row.hidden = true; return; }
  let mine = [], on = null;
  try { mine = (await h.list()).filter(r => h.look(r).drawn); } catch { mine = []; }
  try { on = await h.shown(); } catch { on = null; }
  const n = el.querySelector('#csHonorV'); if (n) n.textContent = mine.length ? T('honor.count', { n: mine.length }) : T('honor.count.none');
  const slot = el.querySelector('#csNameHonor');
  if (slot){ slot.textContent = ''; const b = on && honorBadge(on, 'sm'); if (b) slot.appendChild(b); slot.hidden = !b; }
}
// ---------- start ----------
applyLook();
L.applyUserCSS();
fitViewport();
// No service worker (one left Safari on an iPhone blank; the manifest alone makes the phone app). One left
// from an older version on this phone is taken away (sw.js removes itself too).
if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
// 开屏: once per visit (this tab), gone within 1.2 s, a tap skips it; the phone boots underneath.
// Never in screenshots (?shot=1) unless ?splash=1, which keeps it on screen to be photographed.
(function splash(){
  const el = $('splash'), shot = qs.has('shot'), force = qs.get('splash') === '1';
  let seen = false; try { seen = sessionStorage.getItem('modu-splash') === '1'; sessionStorage.setItem('modu-splash', '1'); } catch {}
  if (!force && (shot || seen)) { el.remove(); return; }
  el.hidden = false;
  const gone = () => el.remove();
  el.onclick = () => { el.classList.add('out'); setTimeout(gone, 420); };
  if (shot) return;
  // on screen about 0.7 s, less if the page was slow to start, so it is gone by about 1.1 s after the page began
  const hold = Math.max(150, Math.min(700, 700 - performance.now()));
  el.style.setProperty('--splash-hold', hold + 'ms'); el.classList.add('run');
  el.addEventListener('animationend', e => { if (e.animationName === 'splash-out') gone(); });
  setTimeout(gone, hold + 600);   // and if animationend never comes, it still goes
})();
if (settings.bridge) M.bridgeConnect(settings.bridge);
if (qs.get('presence')) M.setPresence(qs.get('presence'));   // for trying the lock screen
// For screenshots: ?page=2 opens the home screen's second page, ?tab=devices the 身体 devices tab,
// ?tap=<selector> taps one thing (a sheet, a choice) after the screen opens, ?scroll=<selector> scrolls it into view.
function openAt(){
  if (SAFE) setTimeout(safeSheet, 400);
  if (qs.get('page') === '2') requestAnimationFrame(() => { $('pages').scrollLeft = $('pages').clientWidth; });
  if (qs.get('tab')) { const t = document.querySelector(`[data-tab="${qs.get('tab')}"]`); if (t) t.click(); }
  if (qs.get('scroll')) setTimeout(() => { const t = document.querySelector(qs.get('scroll')); if (t) t.scrollIntoView({ block:'center' }); }, 200);
  if (qs.get('tap')) setTimeout(() => { const t = document.querySelector(qs.get('tap')); if (t) t.click(); }, 300);
}
(async () => {
  await Promise.all([loadWords(), A.ready, window.ModuKaomoji ? window.ModuKaomoji.load() : null]); applyWords(); applyDev(); holdBeta(); renderPage2(); watchApps(); tick(); if (window.ModuScheduler) ModuScheduler.init({ T, toast, go, sheet, choose, esc, $, settings: () => settings, persist, current: () => current, name: () => S.name, redrawChat: () => { if (current === 'chat') renderChat(); } }); showStaged(); renderBridge({ status:'off', drivers:[] });
  if (bridgeAsk) askBridge(bridgeAsk);
  if (DEMO){
    // ?demo=1: the default companion char with a sample chat (samples/char_zh*); ?demo=en: char in English; anything else: char
    const who = { en:'char_en' }[qs.get('demo')] || 'char_zh';
    try { staged = await M.loadDemo('../samples/', who); showStaged(); }
    catch(e){ note(T('import.demo.fail'), true); }
    const want = location.hash.slice(1);
    if (qs.has('go') || (want && want !== 'import')) { await M.loadStaged(staged); staged = null; go(qs.get('go') || want); openAt(); return; }
    go('import'); openAt(); return;
  }
  // Everyone she has brought home is in this browser's contacts. A fresh install (no companion ever)
  // first gets the default companion char (samples/char_zh.png; char_en.png with ?lang=en; core firstRun). Then it opens like a phone: the lock
  // screen, then home (or the screen she was on). The last companion is opened if the browser allows it
  // without asking; otherwise 聊天 lists them (one tap lets the browser ask).
  if (M.storageCheck) M.storageCheck().then(storageWarn);   // beside the start, never holding it up (a core of her own may not have it)
  await M.loadContacts();
  await seedFirst();
  showFirstRun(); firstRunAgain();
  const last = M.current() || M.contacts[0];
  let opened = false;
  // a folder that will not open is said in plain words (the core's sentence), never a blank phone
  if (last && await M.canOpenWithoutAsking(last)) { try { opened = await M.openContact(last.id); } catch(e){ toast(T('boot.open.fail', { name: last.name, why: /[\u4e00-\u9fff]/.test(e && e.message || '') ? e.message : T('import.toast.notopened') })); } }
  const want = location.hash.slice(1);
  lockTarget = !opened && M.contacts.length ? 'chats' : want && want !== 'lock' && want !== 'import' ? want : 'home';
  if (!want || want === 'lock' || needCode()) go('lock'); else unlock();
  openAt();
})();
})();
