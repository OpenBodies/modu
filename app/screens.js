window.ModuScreens = 1;   



(function(){
if (window.ModuBootFailed) return;   
const M = window.ModuCore, S = M.store;

const A = window.ModuApps;

const D = window.ModuDrafts;
const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const DEMO = qs.has('demo');

const VERSION = (document.querySelector('meta[name="modu-version"]') || {}).content || '';



let DEV = qs.has('dev') ? qs.get('dev') === '1' : (() => { try { return localStorage.getItem('modu-dev') === '1'; } catch { return false; } })();
function applyDev(){ for (const el of document.querySelectorAll('[data-dev]')) el.hidden = !DEV; }
function setDev(on){ DEV = !!on; try { if (DEV) localStorage.setItem('modu-dev', '1'); else localStorage.removeItem('modu-dev'); } catch {} applyDev(); holdBeta(); watchApps(); if (typeof showVoice === 'function') showVoice(); }

function holdBeta(){ if (A && A.hold) for (const id of BETA_APPS) A.hold(id, !DEV); }


const PICK = !DEMO && M.canPickFolder() && qs.get('store') !== 'phone';
if (DEMO) M.ephemeral = true;
if (DEMO) D.tabOnly = true;   
if (qs.has('shot')) document.documentElement.dataset.shot = '1';


const SKINS = ['rouguang', 'modu'];

const SOON_APPS = [['moments','i-moments'], ['diary','i-diary'], ['mail','i-mail'], ['album','i-album'], ['music','i-music'], ['shop','i-bag'], ['food','i-food'], ['wallet','i-wallet'],
  ['home','i-house'], ['theme','i-shirt'], ['game','i-game'], ['stickers','i-smile'], ['calendar','i-cal'], ['todo','i-check'], ['weather','i-weather'], ['peek','i-peek']];





const BETA_SOON = { 'body': 'body', 'call': 'call', 'app:call': 'call', 'app:game': 'game', 'app:mail': 'mail' };
const BETA_APPS = ['call', 'game', 'mail'];
const SOON_PAGE = { body: { icon:'i-body' }, call: { icon:'i-video', go:'chat' }, game: { icon:'i-game', go:'app:gomoku' }, mail: { icon:'i-mail' } };
const SOON_ICON = Object.assign({ call:'i-phone', proactive:'i-moon', more:'i-dots', pack:'i-palette', music:'i-music' }, Object.fromEntries(SOON_APPS));


let WORDS = {};


let WORDS_EN = {}, wordsEnRead = false;



const LANGS = ['zh', 'en'], CHOICES = ['zh', 'en', 'system'];





const ENGLISH_READY = false;


const LANG_FROM_PHONE = false;
function langOfPhone(nav){ return /^zh/i.test(String(nav || '')) ? 'zh' : 'en'; }
const phoneLang = () => langOfPhone(typeof navigator !== 'undefined' && navigator.language);
function langOfChoice(c){ return !ENGLISH_READY ? 'zh' : c === 'system' ? phoneLang() : LANGS.includes(c) ? c : LANG_FROM_PHONE ? phoneLang() : 'zh'; }
let CHOICE = !ENGLISH_READY ? '' : (() => { let kept = null; try { kept = localStorage.getItem('modu-lang'); } catch {} return CHOICES.includes(kept) ? kept : ''; })();
let LANG = langOfChoice(CHOICE);
function setPageLang(){ try { document.documentElement.lang = LANG === 'en' ? 'en' : 'zh-CN'; } catch {} }
setPageLang();
function wordsLang(){ return LANG; }   
function wordsChoice(){ return CHOICE || 'zh'; }   


function readWordsText(t, into, en){
  for (const line of t.split(/\r?\n/)){
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const i = line.indexOf('='); if (i < 0) continue;
    into[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/\\n/g, '\n');
    if (en) into[line.slice(0, i).trim()] = into[line.slice(0, i).trim()].replace(/\\s/g, ' ');
  }
}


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



async function setWordsLang(lang){
  if (!ENGLISH_READY || !CHOICES.includes(lang)) return LANG;
  const to = langOfChoice(lang);
  if (to === 'en' && !(await loadWordsEn())){ try { toast(T('settings.lang.fail')); } catch {} return LANG; }
  CHOICE = lang; LANG = to;
  try { localStorage.setItem('modu-lang', lang); } catch {}
  setPageLang(); redrawWords();
  return LANG;
}

function redrawWords(){
  applyWords();
  try {
    if (typeof renderPage2 === 'function') renderPage2();
    if (current === 'settings'){ renderSettings(); if (window.ModuScheduler) ModuScheduler.render(); }
    else if (current === 'home') renderHome();
    else if (current === 'lock') renderLock();
    else if (current === 'chats') renderChats();
    if (typeof renderPresence === 'function') renderPresence();   
  } catch(e){ console.error(e); }
}


function heWord(){
  let p = '';
  try {
    if (current === 'import' && staged && staged.card){ const x = staged.card.extensions && staged.card.extensions.modu; p = staged.pronoun ? staged.pronoun.pronouns : (x && x.pronouns) || ''; }
    else if (S.name) p = M.pronouns().raw;
  } catch {}
  return /^she/i.test(p) ? '她' : /^they/i.test(p) ? 'TA' : '他';
}




const HE_KEYS = /^(he|him|his|he_is|He|Him|His|He_is)$/, HE_ZH = /^(他|她|TA)$/;
const HE_EN = { '他': { he:'he', him:'him', his:'his', he_is:'he is' }, '她': { he:'she', him:'her', his:'her', he_is:'she is' }, 'TA': { he:'they', him:'them', his:'their', he_is:'they are' } };
function T(key, vars){
  const en = ENGLISH_READY && LANG === 'en' && key in WORDS_EN;
  let s = en ? WORDS_EN[key] : key in WORDS ? WORDS[key] : key;
  if (!en && s.includes('他') && !/\.pronoun\.(he|she|they)$/.test(key)){ const h = heWord(); if (h !== '他') s = s.replace(/(其)?他/g, (m, q) => q ? m : h); }
  if (s.includes('{code}') && window.ModuLock) s = s.split('{code}').join(window.ModuLock.DEFAULT);  
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => !(k in vars) || (en && HE_KEYS.test(k) && HE_ZH.test(String(vars[k]))) ? m : vars[k]);
  if (en && /\{(he|him|his|he_is|He|Him|His|He_is)\}/.test(s)){
    const w = HE_EN[heWord()];
    s = s.replace(/\{(he|him|his|he_is|He|Him|His|He_is)\}/g, (m, k) => { const v = w[k.toLowerCase()]; return k[0] === 'H' ? v[0].toUpperCase() + v.slice(1) : v; });
  }
  return s;
}


window.ModuWords = Object.freeze({ T: (k, v) => T(k, v), wordsLang, wordsChoice, setWordsLang, langOfPhone, fromPhone: LANG_FROM_PHONE, englishReady: ENGLISH_READY });

function applyWords(){
  for (const el of document.querySelectorAll('[data-t]')){ if (el._tw !== undefined && el.textContent !== el._tw) continue; el.textContent = el._tw = T(el.dataset.t); }
  for (const el of document.querySelectorAll('[data-tp]')) el.placeholder = T(el.dataset.tp);
  for (const el of document.querySelectorAll('[data-ta]')) el.setAttribute('aria-label', T(el.dataset.ta));
}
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


let current = '';
let soonKey = '', soonFrom = '';   
const ON_WALL = ['lock', 'home'];










let stack = [], depth = 0, booted = false, extra = [];   
let popping = false, landDepth = 0, landTimer = 0, landTries = 0;
const baseOf = a => String(a || '').split('@')[0];
function hist(kind, addr){
  
  
  const url = location.pathname + location.search + '#' + addr;
  
  if (popping){ if (kind === 'push'){ depth++; stack.length = depth; } stack[depth] = addr; try { history.replaceState(history.state, '', url); } catch {} return; }
  try {
    if (kind === 'push'){ depth++; stack.length = depth; history.pushState({ moduBack: depth, addr }, '', url); }
    else history.replaceState({ moduBack: depth, addr }, '', url);
    stack[depth] = addr;
  } catch {}
}

function physNow(){ const st = history.state; return st && typeof st.moduBack === 'number' ? st.moduBack + (st.extra || 0) : null; }
const pushedExtras = () => extra.filter(x => x.pushed).length;



function stepBack(){
  landDepth = popping ? Math.min(landDepth, depth) : depth;
  if (popping) return;
  const at = physNow(), want = landDepth + pushedExtras();
  if (at != null && at > want) moveBack(at - want); else finish();
}
function moveBack(n){ popping = true; landTries = 0; armLand(); try { history.go(-n); } catch { finish(); } }

function armLand(){
  clearTimeout(landTimer);
  landTimer = setTimeout(() => {
    const at = physNow(), want = landDepth + pushedExtras();
    if (at == null || at <= want) landedAt(); else if (++landTries >= 20) moveBack(at - want); else armLand();
  }, 500);
}
function landedAt(){   
  const at = physNow(), want = landDepth + pushedExtras();
  if (at != null && at > want){ clearTimeout(landTimer); moveBack(at - want); return; }
  if (at != null && at < want){ for (const x of extra) x.pushed = false; landDepth = Math.min(landDepth, Math.max(0, at)); }   
  finish();
}
function finish(){
  clearTimeout(landTimer); popping = false;
  if (!pushedExtras()){   
    const later = stack.slice(landDepth + 1, depth + 1); depth = landDepth;
    hist('replace', stack[depth] || current);
    for (const a of later) hist('push', a);
  }
  extra.forEach((x, i) => { if (!x.pushed) try { history.pushState({ moduBack: depth, addr: stack[depth], extra: i + 1 }, '', location.href); x.pushed = true; } catch {} });
}
function cutTo(i){ extra = []; depth = Math.min(depth, i); stack.length = depth + 1; stepBack(); }

function pushExtra(undo){
  if (!booted) return false;
  const x = { undo, pushed: false }; extra.push(x);
  if (!popping) try { history.pushState({ moduBack: depth, addr: stack[depth], extra: extra.length }, '', location.href); x.pushed = true; } catch {}
  return true;
}

function dropExtraAt(i){
  if (i < 0 || i >= extra.length) return;
  const moved = extra.slice(i).some(x => x.pushed);
  for (const x of extra.slice(i + 1)) x.pushed = false;
  extra.splice(i, 1);
  if (moved) stepBack();
}
const lastExtra = test => { for (let i = extra.length - 1; i >= 0; i--) if (test(extra[i])) return i; return -1; };



function innerStep(on, undo){
  const i = lastExtra(x => x.inner);
  if (on && i < 0){ pushExtra(() => undo()); extra[extra.length - 1].inner = true; }
  else if (!on && i >= 0) dropExtraAt(i);
}
function below(name){ for (let i = depth - 1; i >= 0; i--) if (baseOf(stack[i]) === name) return i; return -1; }
function navStep(from, name, addr, opts){
  if (opts.nav === 'pop'){ if (stack[depth] !== addr) hist('replace', addr); return; }   
  
  if (!booted){ booted = true; const st = history.state; depth = st && typeof st.moduBack === 'number' ? st.moduBack : 0; stack = []; hist('replace', addr); return; }
  if (extra.length){ extra = []; stepBack(); }   
  if (name === 'home'){ stack[0] = addr; if (depth > 0) cutTo(0); else hist('replace', addr); return; }
  
  if (!from && baseOf(stack[depth]) === name){ hist('replace', addr); return; }
  if (opts.nav === 'replace' || name === 'lock' || from === 'lock' || from === name){ hist('replace', addr); return; }
  const i = below(name); if (i >= 0){ stack[i] = addr; cutTo(i); return; }
  
  
  if (from === 'import' || from === 'call' || from === 'soon'){ hist('replace', addr); return; }
  hist('push', addr);
}


const usable = a => a && (S.name || ['chats', 'home', 'settings', 'report'].includes(baseOf(a)));   
function barBack(to = 'home'){
  let i = to === 'home' ? depth - 1 : below(to);
  if (to === 'home') while (i >= 0 && stack[i] && !usable(stack[i])) i--;
  if (i < 0){ go(to, { nav: 'replace' }); return; }
  if (!stack[i] && !popping){ history.go(i - depth - pushedExtras()); return; }   
  const addr = stack[i] || 'home'; cutTo(i); go(addr, { nav: 'pop' });
}
addEventListener('popstate', e => {
  if (popping){ landedAt(); return; }
  const k = lastExtra(x => x.pushed);
  if (k >= 0){ const [x] = extra.splice(k, 1); try { x.undo(); } catch(err){ console.error(err); } return; }   
  const st = e.state && typeof e.state.moduBack === 'number' ? e.state : null;
  const d = st ? st.moduBack : 0, addr = st ? st.addr : (location.hash.slice(1) || 'home');
  depth = d; stack.length = d + 1; stack[d] = addr; extra = [];
  if ($('scrim').classList.contains('open')) closeSheet();
  if (current === 'lock'){ lockTarget = addr; return; }   
  if (!usable(addr)){ if (d > 0) history.back(); else go('home'); return; }
  go(addr, { nav: 'pop' });
});
const NOBODY_OK = ['import', 'chats', 'lock', 'home', 'settings', 'soon', 'nobody', 'report'];
function go(name, opts = {}){
  if (name === 'avatar') name = 'body';   
  
  
  const asked = name, held = !DEV && BETA_SOON[name.replace(/@.*$/, '')];
  
  
  
  if (!held && !S.name && name === 'chat') name = 'chats';
  else if (!held && !S.name && !NOBODY_OK.includes(name)) name = 'nobody';
  if (held){ if (current !== 'soon') soonFrom = current && current !== 'lock' ? (location.hash.slice(1) || current) : 'home'; soonKey = held; name = 'soon'; }
  else if (name === 'soon') name = 'home';   
  
  const route = /^app:([a-z][a-z0-9-]*)(?:@([A-Za-z0-9_-]+))?$/.exec(name);
  if (route){
    name = 'app:' + route[1];
    const a = A.get(route[1]);
    if (a && a.status === 'ready' && a.scope === 'contact' && !forApp(a, opts.contact || route[2] || '', opts)) return;
  }
  
  if (name === 'call' && opts.contact && opts.contact !== M.currentId && M.contacts.some(c => c.id === opts.contact)) { callFor(opts.contact); return; }
  
  if (name === 'call' && !held && current !== 'call' && S.name && typeof callNoVoice === 'function' && callNoVoice()) return;
  if (current === 'call' && name !== 'call') endCall();
  if (current === 'body' && name !== 'body') leaveBody();
  if (current === 'chat' && name !== 'chat' && typeof vbLeave === 'function') vbLeave();   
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
  
  const addr = held ? asked : app && app.scope === 'contact' && M.currentId ? name + '@' + M.currentId : name;
  navStep(from, name, addr, opts);
  
  if (!$('phone').classList.contains('ready')) setTimeout(() => $('phone').classList.add('ready'), 50);
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); if (g.classList.contains('back')) barBack(g.dataset.go); else go(g.dataset.go); return; }
  const s = e.target.closest('[data-soon]'); if (s) { e.preventDefault(); soonCard(s.dataset.soon); return; }
  const ap = e.target.closest('[data-app]'); if (ap) { e.preventDefault(); go('app:' + ap.dataset.app); return; }
  const p = e.target.closest('[data-pick]'); if (p) { e.preventDefault(); pick(p.dataset.pick); }
});

$('island').onclick = () => { if (current === 'lock') return; Lk.markLocked(); lockTarget = current === 'import' ? 'home' : current; go('lock'); };





function contactNow(){
  const c = M.current();
  if (c) return Object.freeze({ id: c.id, name: c.name || S.name, avatar: c.avatar || '' });
  return S.name ? Object.freeze({ id: M.currentId || '', name: S.name, avatar: S.avatarURL || '' }) : null;
}

const herStore = () => M.myRecords;
function appCtx(){ return { core: M, T, go, toast, sheet, closeSheet, back: () => barBack('home'), inner: innerStep, drafts: D, contact: contactNow(), mine: herStore() }; }








let appOpts = { action:'', from:'' };
const appSessions = new Map();   
function newSession(appId, o = {}, key = appId){   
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
  
  if (app.scope === 'contact' && !el.querySelector('[data-with]')){ const bar = el.querySelector('.bar'); if (bar) bar.insertAdjacentHTML('beforeend', withChip(app)); }
}

function closeApp(id){
  const set = appSessions.get(id), all = set ? [...set] : [];
  A.close(id);   
  appSessions.delete(id);
  return Promise.all(all.map(s => s.end()));
}
function withChip(app){
  const c = contactNow(); if (!c) return '';
  return `<button class="withchip" type="button" data-with="${esc(app.id)}" aria-label="${esc(T('apps.with.switch'))}"><span class="av xs"${c.avatar ? ` style="background-image:url(&quot;${esc(c.avatar)}&quot;)"` : ''}></span><span class="wn">${esc(T('apps.with', { name: c.name }))}</span></button>`;
}


function forApp(a, want, opts){
  if (!want){
    if (M.contacts.length > 1 && !opts.picked) { pickContact(a, opts); return false; }
    return true;
  }
  if (want === M.currentId) return true;
  if (!M.contacts.some(c => c.id === want)) return true;   
  switchFor(a, want, opts);
  return false;
}
async function switchFor(a, id, opts){
  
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
      if (current === 'app:' + a.id && c.id === M.currentId) return;   
      go('app:' + a.id, Object.assign({}, opts, { contact: c.id, picked: true }));
    });
  });
}
document.addEventListener('click', e => {
  const w = e.target.closest('[data-with]'); if (!w) return;
  e.preventDefault(); const a = A.get(w.dataset.with); if (a) pickContact(a, appOpts);
});




const badges = new Map(), watched = new Set();
function drawBadge(id){
  const t = document.querySelector(`#soonGrid [data-app="${id}"]`), n = badges.get(id) || 0; if (!t) return;
  let b = t.querySelector('.badge'); if (!b) { b = document.createElement('b'); b.className = 'badge'; t.appendChild(b); }
  b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n;
}
function setBadge(id, n){ n = Math.max(0, Math.floor(Number(n) || 0)); if ((badges.get(id) || 0) === n && document.querySelector(`#soonGrid [data-app="${id}"] .badge`)) return; badges.set(id, n); drawBadge(id); }
function notify(text, o = {}){
  if (window.ModuScheduler && ModuScheduler.hold && ModuScheduler.hold(text, o, notify)) return;   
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


function toast(t){ const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1800); }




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
  
  if (sheetFresh() || early || (danger && e.detail !== 0 && !(sheetDown && danger.contains(sheetDown)))){ e.stopImmediatePropagation(); e.preventDefault(); }
}, true);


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
  if (!$('scrim').classList.contains('open')) pushExtra(sheetUndo);   
  clearTimeout(sheetGone); sheetShut = false;   
  $('sheet').innerHTML = html; $('scrim').classList.add('open');
  sheetAt = performance.now(); sheetDown = null; downEarly = false;
  if (onReady) onReady($('sheet'));
  dangerAway($('sheet'));
}


const sheetQueue = [];
function sheetLater(html, onReady){ sheetQueue.push([html, onReady]); nextSheet(); }
function nextSheet(){ if (!sheetQueue.length || $('scrim').classList.contains('open')) return; const [h, f] = sheetQueue.shift(); sheet(h, f); }



let sheetGone = 0, sheetShut = false;
function sheetFramesOut(){ if (sheetShut && !$('scrim').classList.contains('open')) for (const f of $('sheet').querySelectorAll('iframe')) f.remove(); }
new MutationObserver(sheetFramesOut).observe($('sheet'), { childList: true, subtree: true });
function sheetUndo(){
  $('scrim').classList.remove('open');
  clearTimeout(sheetGone); sheetGone = setTimeout(() => { sheetShut = true; sheetFramesOut(); }, 300);
  if (sheetQueue.length) setTimeout(nextSheet, 260);
}
function closeSheet(){ dropExtraAt(lastExtra(x => x.undo === sheetUndo)); sheetUndo(); }   
$('scrim').addEventListener('click', e => { if (e.target === $('scrim') || e.target.closest('[data-close]')) closeSheet(); });
function esc(s){ return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function soonCard(k){
  if (SOON_PAGE[k] && BETA_SOON['app:' + k]) { go('app:' + k); return; }   
  if (!SOON_ICON[k]) return;
  sheet(`<h3><svg class="ic"><use href="#${SOON_ICON[k]}"/></svg>${esc(T('soon.' + k + '.title'))}<span class="tag">${esc(T('tag.soon'))}</span></h3><p>${esc(T('soon.' + k + '.text'))}</p><button class="btn" data-close>${esc(T('ok'))}</button>`);
}


function renderSoon(){
  const p = SOON_PAGE[soonKey] || {}, name = S.name || '';
  $('soonTitle').textContent = T('soon.page.' + soonKey + '.title');
  $('soonIcon').setAttribute('href', '#' + (p.icon || 'i-dots'));
  $('soonText').textContent = T('soon.page.' + soonKey, { name });
  $('soonGo').hidden = !p.go;
  if (p.go){ $('soonGo').textContent = T('soon.page.' + soonKey + '.go', { name }); $('soonGo').onclick = () => go(p.go); }
  $('s-soon').dataset.what = soonKey;
  
  $('soonKept').hidden = true;
  if (soonKey === 'mail') Promise.resolve().then(() => M.records.list('letter')).then(l => {   
    if (current !== 'soon' || soonKey !== 'mail' || !(Array.isArray(l) && l.some(r => r && r.text))) return;
    $('soonKept').textContent = T('soon.page.mail.kept'); $('soonKept').hidden = false;
  }).catch(() => {});   
}
$('soonBack').onclick = () => go(soonFrom && soonFrom !== 'soon' ? soonFrom : 'home');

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

const preview = t => { t = M.photoTags ? M.photoTags(t, T('chat.photo')).text : t; return plain(window.ModuStickers ? ModuStickers.tags(t, T('chat.sticker')).text : t); };
function setAvatars(){
  for (const el of document.querySelectorAll('[data-av]')) el.style.backgroundImage = S.avatarURL ? `url("${S.avatarURL}")` : '';
  for (const el of document.querySelectorAll('[data-name]')) el.textContent = S.name;
}

function lastHis(){ return [...S.msgs].reverse().find(m => !m.is_user && !cardKind(m) && !(m.extra && m.extra.modu_deleted)); }
function greeting(h){ return T(h < 5 ? 'greet.night' : h < 11 ? 'greet.morning' : h < 13 ? 'greet.noon' : h < 18 ? 'greet.afternoon' : h < 23 ? 'greet.evening' : 'greet.night'); }



if (/^\d{1,2}:\d{2}$/.test(qs.get('at') || '')) { const [h, m] = qs.get('at').split(':').map(Number); M.setClock(() => { const d = new Date(); d.setHours(h, m, 0, 0); return d; }); }



else if ((DEMO || qs.has('shot')) && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(qs.get('at') || '')) { const t0 = +new Date(qs.get('at')), base = Date.now(); if (t0) M.setClock(() => new Date(t0 + (Date.now() - base))); }
function tick(){
  const d = M.now();
  $('sbTime').textContent = hm(d); $('clock').textContent = hm(d); $('lkTime').textContent = hm(d);
  $('date').textContent = `${md(d)} ${WEEK[d.getDay()]}`;
  $('lkDate').textContent = `${md(d)} ${WEEK[d.getDay()]}`;
  $('greet').textContent = greeting(d.getHours());
  $('wxIcon').setAttribute('href', d.getHours() >= 6 && d.getHours() < 18 ? '#i-sun' : '#i-moon');
}
M.clock.on(tick); tick();   


let replyComing = false;
function renderPresence(){
  
  
  
  const own = M.presence({ own: true }), p = unreachable() ? 'away' : own;
  $('presence').dataset.state = p; $('presenceText').textContent = T('presence.' + p);
  $('homePresence').textContent = T('presence.' + p);
  $('chatPresence').textContent = replyComing ? T('chat.typing') : T('presence.' + p);
}
function setReplyComing(on){ if (replyComing !== on){ replyComing = on; renderPresence(); } }

M.clock.on(() => renderPresence());


function renderLock(){
  setAvatars(); renderPresence();
  const last = lastHis();
  $('lkLine').textContent = last ? preview(hisLine(last.mes)) || T('chat.raw.empty', { name: S.name }) : '';   
  const d = last && M.msgDate(last); $('lkWhen').textContent = d ? stampText(d) : '';
  $('lkNote').hidden = !last;
  $('presence').hidden = !S.name;
  showCode(qs.get('lock') === '1' && needCode());
}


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
  
  const dots = $('lkDots'); dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
  $('lkAsk').textContent = T('lock.code.wrong');
  setTimeout(() => { code = ''; drawCode(); }, 380);
}

document.addEventListener('visibilitychange', () => { if (!document.hidden && current && current !== 'lock' && needCode()) { lockTarget = current; go('lock'); } });
$('lkKeys').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) keyIn(b.dataset.k); });
$('lkCancel').onclick = () => showCode(false);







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
  
  b.addEventListener('pointermove', e => { if (!t) return; const r = b.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) stop(); });
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('click', () => {
    const now = performance.now(), since = now - armedAt;
    if (armedAt && since >= FORGOT_GAP && since <= FORGOT_WAIT){ done(); return; }
    if (armedAt && since < FORGOT_GAP) return;   
    armedAt = now; b.querySelector('span').textContent = T('lock.forgot.again');
  });
});
document.addEventListener('keydown', e => { if (current !== 'lock' || $('lkCode').hidden || $('scrim').classList.contains('open')) return; if (/^\d$/.test(e.key)) keyIn(e.key); else if (e.key === 'Backspace') keyIn('del'); else if (e.key === 'Escape') showCode(false); });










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



let taking = Promise.resolve();


let chosen = {}, pickOpen = false;
function takeFiles(files){ taking = taking.then(() => takeNow(files)).catch(e => console.error(e)); return taking; }
async function takeNow(files){
  if (!files.length) return;
  if (!pending.length){ delete chosen.opening; delete chosen.as; openSeen = ''; }   
  const before = staged && staged.card && !staged.caiApp ? staged.card : null, names = new Set(files.map(f => f.name));
  for (const f of files){ pending = pending.filter(p => p.f.name !== f.name); pending.push({ kind: 'file:' + f.name, f }); }
  await restage();
  
  const p = staged && staged.report && staged.report.pick;
  const other = before && p && (p.cards || []).some(c => names.has(c.file) && c.name !== before.name);
  if (other){ pending = pending.filter(q => names.has(q.f.name)); chosen = {}; await restage(); if (staged) note(T('import.fresh')); }
}


const PICTURE_ONLY = new Set(['no-card', 'photo']);
async function restage(){
  note(''); offerBackup(null);
  const was = staged && staged.caiApp && staged.caiApp.choice;
  try {
    for (const k of Object.keys(chosen)) if (k !== 'opening' && k !== 'as' && !pending.some(p => p.f.name === chosen[k])) delete chosen[k];
    staged = await M.stageImport(pending.map(p => p.f), { pick: chosen });
    
    { const mine = pending.find(p => p.kind.startsWith('new:')); if (mine && staged.card && staged.report && staged.report.card && !staged.caiApp && staged.card.name === JSON.parse(await mine.f.text()).data.name){ staged.made = true; staged.source = 'Modu'; } }
    
    if (staged.caiApp && was) staged = await M.chooseCaiChat(staged, was);
    
    if (staged.report && staged.report.loose) note(T('import.addon.nobody'), true);
    const bk = ((staged.report && staged.report.failed) || []).find(x => x.why === 'backup');
    if (bk) offerBackup((pending.find(p => p.f.name === bk.file) || {}).f);
    showStaged(); applyWords();
  }
  catch(e){
    const list = e.failed || [{ file: e.file, why: e.code }];
    const bk = list.find(x => x.why === 'backup');
    const f = bk && (pending.find(p => p.f.name === bk.file) || {}).f;
    
    const pics = new Set(e.pictures || []);
    const keep = pending.filter(p => pics.has(p.f.name) || list.some(x => x.file === p.f.name && x.why === 'no-card'));
    staged = null; pending = keep; showStaged();
    if (keep.length && list.every(x => PICTURE_ONLY.has(x.why))) { $('dropSub').textContent = T('import.drop.picture.ok'); note(T('import.picture.only')); }
    else { note(whyText(e), true); if (keep.length) $('dropSub').textContent = T('import.drop.picture.ok'); }
    offerBackup(f);
  }
}

const whyKey = code => 'import.why.' + String(code || '').replace(/-/g, '.');
function whyText(e){
  const list = e.failed && e.failed.length ? e.failed : e.code && WORDS[whyKey(e.code)] ? [{ file: e.file || '', why: e.code }] : null;
  return list ? list.map(x => x.said || T(whyKey(x.why), { file: x.file, max: x.max || 50 }) + doText(x.why)).concat(lateLines(e.kindLate)).join('\n') : T('import.error.read') + plainError(e);
}

const plainError = e => /[\u4e00-\u9fff]/.test(String(e && e.message || '')) ? e.message : T('import.error.plain');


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

const failLine = e => (M.saveFailure ? M.saveFailure(e) : String(e && e.name || ''));   
function copyLine(t){
  const told = () => toast(T('diag.copied'));
  try { navigator.clipboard.writeText(t).then(told, () => toast(T('diag.hold'))); } catch { toast(T('diag.hold')); }
}
$('impDiag').querySelector('button').onclick = () => copyLine($('impDiag').querySelector('span').textContent);
function showDiag(e){ const t = failLine(e); $('impDiag').querySelector('span').textContent = t; $('impDiag').hidden = !t; }

function problem(title, text, line, o = {}){
  (o.later ? sheetLater : sheet)(`<h3></h3><p></p>${line ? `<div class="diag"><span></span></div><button class="btn2" id="pbCopy">${esc(T('diag.copy'))}</button>` : ''}${o.remove ? `<button class="btn2" id="pbRemove">${esc(T('chats.delete'))}</button>` : ''}<button class="btn" data-close>${esc(T('ok'))}</button>`, el => {
    el.querySelector('h3').textContent = title; el.querySelector('p').textContent = text;
    if (line){ el.querySelector('.diag span').textContent = line; el.querySelector('#pbCopy').onclick = () => copyLine(line); }
    if (o.remove) el.querySelector('#pbRemove').onclick = () => { closeSheet(); setTimeout(o.remove, 300); };
  });
}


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
  $('start').textContent = T(starting ? 'import.saving' : 'import.start');   
  $('impName').placeholder = T('import.name.type');
  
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
  
  if (!has && staged && (gotMem || gotLore)){
    $('dropSub').textContent = [gotLore ? T('import.drop.lore.ok') : '', gotMem ? T('import.card.memory', { n: staged.memory.length }) : ''].filter(Boolean).join(' · ');
    note([T(S.name && S.card ? 'import.memory.alone.open' : 'import.memory.alone', { name: S.name })].concat(failedLines(staged.report)).join('\n'));
  } else if (!has && staged && staged.report && (staged.report.failed || []).length) note(failedLines(staged.report).join('\n'), true);
  else if (!has && staged && staged.image) note(T('import.picture.only'));   
  
  const noName = has && !cai && !staged.name;
  $('impName').hidden = !noName; if (!noName) $('impName').value = '';
  const ready = has && !(cai && cai.needs.length) && !(noName && !$('impName').value.trim());
  $('card').hidden = !(has && (!cai || gotChat || gotCard)); $('start').hidden = !ready;
  $('caiSwap').hidden = !(cai && gotChat);
  
  if (cai && $('card').hidden && failedLines(staged.report).length) note(failedLines(staged.report).join('\n'), true);
  if ($('card').hidden){ $('cardName').textContent = $('cardCount').textContent = $('cardFrom').textContent = ''; return; }   
  $('cardName').textContent = staged.name || $('impName').value.trim() || T('import.card.noname');
  $('cardCount').textContent = receipt(staged).join('\n');
  $('cardFrom').textContent = staged.sample ? T('import.card.from.sample') : staged.persona ? T('import.card.from.persona', { file: staged.persona.file }) : staged.made ? T('import.card.from.new') : T('import.card.from', { source: staged.source });
  $('cardAv').style.backgroundImage = staged.image ? `url("${URL.createObjectURL(staged.image)}")` : '';
}

function longDay(ms, year){ const d = new Date(ms); return (year === false ? '' : d.getFullYear() + '年') + `${d.getMonth() + 1}月${d.getDate()}日`; }
function receipt(st){
  const r = st.report || {}, out = [];
  if (r.card) out.push(T('import.card.card'));
  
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
  
  if (r.caiApp && r.caiApp.guessed) out.push(T(r.caiApp.swapped ? 'import.caiapp.swapped' : 'import.caiapp.guess'));
  if (r.caiApp && r.caiApp.user) out.push(T('import.caiapp.user'));
  
  out.push(...folderLines(r.folderParts, true));
  if (r.stateBad) out.push(T('import.state.bad', { n: r.stateBad }));
  
  
  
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
  } else if (r.depthPrompt) out.push(T('import.unused.title') + '：', T('import.unused.depth'));   
  else if (u && u.none) out.push(T('import.unused.none'));
  
  if (r.photo) out.push(T('import.photo.nocard'));
  out.push(...itemLines(r.items), ...lateLines(r.kindLate));
  out.push(...failedLines(r));
  return out;
}


const lateLines = late => (late || []).map(x => T('import.kind.late', { file: x.file }));
const itemLines = items => [].concat(...(items || []).map(x => [x.title || x.file].concat(x.lines || [])));


const failedLines = r => ((r && r.failed) || []).map(x => x.said || T(whyKey(x.why), { file: x.file, max: x.max || 50 }) + doText(x.why));
const doText = code => { const k = 'import.do.' + String(code || '').replace(/-/g, '.'); return k in WORDS ? T(k) : ''; };

async function applyKinds(st){
  if (!(st && st.items && st.items.length) || typeof M.stageImport.apply !== 'function') return [];   
  const res = await M.stageImport.apply(st);
  return res.map(x => x.ok ? (x.lines && x.lines.length ? x.lines.join('，') : T('import.items.done', { file: x.file })) : (x.said || T('import.items.failed', { file: x.file })));
}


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


function openPickBox(){
  let b = $('openPick'); if (b) return b;
  b = document.createElement('div'); b.className = 'caipick openpick'; b.id = 'openPick'; b.hidden = true;
  b.innerHTML = '<div class="gtitle" id="openAsk"></div><div class="picks" id="openBtns"></div><div class="note" id="openFoot"></div>';
  $('pronPick').before(b); return b;   
}


function scrollOwn(el){
  try {
    let sc = el.parentElement;
    while (sc && sc.id !== 's-import' && !(/(auto|scroll)/.test(getComputedStyle(sc).overflowY) && sc.scrollHeight > sc.clientHeight)) sc = sc.parentElement;
    if (!sc || !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) return;
    sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8;
  } catch {}
}
let openSeen = '';   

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
    
    const t = openingText(o.text, staged.name);
    b.innerHTML = '<b></b>'; b.querySelector('b').textContent = T('import.open.n', { n: k + 1 }) + '  ' + (t.length > 60 ? t.slice(0, 60) + '…' : t);
    b.title = t;
    b.onclick = () => {
      if (o.i === p.taken || starting) return;
      
      const pron = staged && staged.pronoun && staged.pronoun.from === 'her' ? staged.pronoun.pronouns : '';
      chosen = Object.assign({}, chosen, { opening: o.i });
      taking = taking.then(restage).then(() => { if (pron && staged){ staged = M.answerPronoun(staged, pron); showStaged(); applyWords(); } }).catch(e => console.error(e));
    };
    btns.appendChild(b);
  });
  
  const key = (staged.report.pick && staged.report.pick.taken) || staged.name || '?';
  if (openSeen !== key){ openSeen = key; requestAnimationFrame(() => scrollOwn(box)); }
}

function renderAsPick(){
  const list = (staged && staged.report && staged.report.asText) || [];
  let box = $('impAs');
  if (!list.length){ if (box) box.hidden = true; return; }
  if (!box){ box = document.createElement('div'); box.id = 'impAs'; (($('openPick') || $('manyPick'))).after(box); }
  box.hidden = false; box.innerHTML = '';
  for (const a of list){   
    const b = document.createElement('button'); b.className = 'link'; b.dataset.file = a.file;
    const other = a.as === 'persona' ? 'memory' : 'persona';
    b.textContent = T('import.as.' + other, { file: a.file });
    b.onclick = () => { if (starting) return; chosen = Object.assign({}, chosen, { as: Object.assign({}, chosen.as, { [a.file]: other }) }); taking = taking.then(restage).catch(e => console.error(e)); };
    box.appendChild(b);
  }
}
$('impName').addEventListener('input', () => { if (!staged) return; $('start').hidden = !$('impName').value.trim(); $('cardName').textContent = $('impName').value.trim() || T('import.card.noname'); });


function folderLines(parts, withCard){
  
  
  const PW = { 'he/him': 'he', 'she/her': 'she', 'they/them': 'they' };
  return (parts || []).filter(p => !(withCard && p.kind === 'lore')).map(p => T('import.folder.' + p.kind + (!withCard && p.kind === 'preset' ? '.mine' : ''), { file: p.file, n: p.n, p: p.pronouns ? T('import.pronoun.' + PW[p.pronouns]) : '' }) +
    (p.kind === 'params' && p.state ? T('import.folder.params.state', { n: p.state }) : '') + (p.kind === 'params' && p.bad ? T('import.folder.params.bad', { n: p.bad }) : ''));
}

function renderPronPick(){
  const p = staged && staged.report && staged.report.pronoun;
  $('pronPick').hidden = !(p && p.ask); if ($('pronPick').hidden) return;
  $('pronAsk').textContent = T('import.pronoun.ask', { name: staged.name || 'TA' });
  $('pronFoot').textContent = T('import.pronoun.foot', { name: staged.name || 'TA' });   
  const box = $('pronBtns'); box.innerHTML = '';
  for (const [v, w] of [['he/him', 'import.pronoun.he'], ['she/her', 'import.pronoun.she'], ['they/them', 'import.pronoun.they']]){
    const b = document.createElement('button'); b.className = 'pick' + (staged.pronoun && staged.pronoun.from === 'her' && staged.pronoun.pronouns === v ? ' on' : ''); b.dataset.pronoun = v;
    b.textContent = T(w); b.onclick = () => { staged = M.answerPronoun(staged, v); showStaged(); applyWords(); };   
    box.appendChild(b);
  }
}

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
let starting = false, movingName = '';   

function moving(on){ const b = $('start'); b.disabled = on; if (on) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); if (on) b.textContent = T('import.saving'); }
$('start').onclick = () => startImport();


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


let twinAsking = false;   
async function askTwin(twin, o = {}){
  if (twinAsking) return;
  
  
  let edits = false;
  twinAsking = true;
  try { edits = 'cardLayer' in M ? await M.cardLayer.has(twin.id) : false; } catch { edits = null; } finally { twinAsking = false; }
  
  sheet(`<h3></h3><p></p><button class="btn" id="twinBoth">${esc(T('import.twin.both'))}</button><button class="btn2" id="twinNew" data-danger>${esc(T('import.twin.replace'))}</button><button class="btn2" id="twinCancel" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('h3').textContent = T('import.twin.title', { name: twin.name });
    
    const onDisk = twin.where === 'folder';
    el.querySelector('p').textContent = T(onDisk ? 'import.twin.text.folder' : 'import.twin.text', { name: twin.name });
    
    const same = M.contacts.filter(c => c.name === twin.name).length, said = twin.last ? preview(twin.last).split('\n').pop() : '';
    const who = document.createElement('p'); who.dataset.twinGoes = '';
    who.textContent = [T(same > 1 ? 'import.twin.goes.many' : 'import.twin.goes', { n: same }), twin.lastAt ? stampText(new Date(twin.lastAt)) : '', said].filter(Boolean).join(' · ');
    el.querySelector('p').after(who);
    if (edits !== false){ const e = document.createElement('p'); e.dataset.twinEdits = ''; e.textContent = T(edits === null ? 'import.twin.edits.maybe' : onDisk ? 'import.twin.edits.folder' : 'import.twin.edits', { name: twin.name }); who.after(e); }
    el.querySelector('#twinNew').textContent = T(onDisk ? 'import.twin.replace.folder' : 'import.twin.replace');
    el.querySelector('#twinNew').onclick = () => { closeSheet(); startImport(Object.assign({}, o, { replace: twin })); };
    el.querySelector('#twinBoth').onclick = () => { closeSheet(); startImport(Object.assign({}, o, { both: true })); };
  });
}
async function startImport(o = {}){
  if (!staged || starting) return;
  if (!staged.name && $('impName').value.trim()) staged = Object.assign({}, staged, { name: $('impName').value.trim() });
  const addOn = !staged.card && !staged.msgs.length && staged.addOn;
  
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
  
  
  const slow = setTimeout(() => { if (starting) note(T('import.saving.slow')); }, SLOW_SAVE_MS);
  const mine = staged, name = staged.name; movingName = name;
  try {
    
    if (addOn){
      await M.addBesideCard(mine);
      if (staged === mine){ staged = null; pending = []; } moving(false); showStaged(); toast(T('import.addon.done', { name: S.name })); go('chat');
      return;
    }
    const firstBefore = DEMO ? null : await M.firstCompanion();
    
    
    const remove = o.replace ? [{ id: o.replace.id }] : [];
    if (DEMO) await M.loadStaged(mine);
    else if (PICK){
      toast(T('import.toast.pick'));
      const root = await window.showDirectoryPicker({ mode:'readwrite', id:'modu' });
      await M.saveImport(mine, root, { remove });
    } else await M.saveImport(mine, M.phoneRoot(), { remove });
    
    if (mine.items && mine.items.length) applyKinds(mine).then(said => { if (said.length) toast(said.join('\n')); }, e => console.error(e));
    for (const x of remove) if (!M.contacts.some(c => c.id === x.id)) D.forget(x.id);
    
    if (!DEMO) Promise.resolve().then(() => M.calibrate()).catch(() => {});
    
    if (staged === mine){ staged = null; pending = []; }
    moving(false); showStaged();
    
    if (current === 'import' && !staged) go('chat'); else toast(T('import.saved.away', { name }));
    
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


function renderChats(){
  const box = $('clist'); box.innerHTML = '';
  
  const add = document.createElement('button'); add.className = 'citem add'; add.id = 'addRow';
  add.innerHTML = `<div class="av"><svg class="ic"><use href="#i-plus"/></svg></div><div class="cmid"><b></b></div>`;
  add.querySelector('b').textContent = T('chats.add.row'); add.onclick = openImport; box.appendChild(add);
  if (!M.contacts.length){ const e = document.createElement('div'); e.className = 'empty'; e.textContent = T(M.contactsUnread ? 'chats.unread' : 'chats.empty'); box.appendChild(e); return; }
  for (const c of M.contacts){
    const b = document.createElement('button'); b.className = 'citem' + (c.id === M.currentId ? ' on' : '');
    const d = c.lastAt ? new Date(c.lastAt) : null;
    b.innerHTML = `<div class="av"></div><div class="cmid"><b></b><small></small></div><small class="t"></small>`;
    b.querySelector('.av').style.backgroundImage = c.avatar ? `url("${c.avatar}")` : '';
    b.querySelector('b').textContent = c.name; b.querySelector('.cmid small').textContent = c.filesMissing ? T('chats.missing') : c.last ? preview(hisLine(c.last, { other: true, name: c.name })).split('\n').pop() || T('chat.raw.empty', { name: c.name }) : '';   
    b.querySelector('.t').textContent = d ? stampText(d) : '';
    b.dataset.id = c.id;
    b.onclick = async () => {
      if (b.dataset.held) { delete b.dataset.held; return; }
      try { if (await M.openContact(c.id)) go('chat'); else toast(T('import.toast.notopened')); }
      catch(e){ cannotOpen(c, e); }
    };
    
    let held = null;
    b.addEventListener('pointerdown', () => { held = setTimeout(() => { b.dataset.held = '1'; deleteSheet(c); }, 600); });
    for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, () => clearTimeout(held));
    b.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(held); deleteSheet(c); });
    box.appendChild(b);
  }
}

function openImport(){ staged = null; pending = []; chosen = {}; pickOpen = false; offerBackup(null); note(''); showStaged(); if (starting) note(T('import.moving', { name: movingName })); go('import'); }
$('addContact').onclick = openImport;
$('nobodyGo').onclick = openImport;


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
      
      pending = [{ kind: 'new:' + f.name, f }]; chosen = {}; pickOpen = false;
      taking = taking.then(restage).catch(e => console.error(e));
      await taking;
    };
    setTimeout(() => q('nwName').focus(), 50);
  });
};


function deleteSheet(c, o = {}){
  const why = o.first ? 'import.first.text' : c.where === 'phone' ? 'chats.delete.text.phone' : c.where === 'folder' ? 'chats.delete.text.folder' : 'chats.delete.text.demo';
  
  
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


function renderHome(){
  setAvatars(); renderPresence();
  const last = lastHis();
  
  
  const empty = M.contactsUnread ? 'home.unread' : M.contacts.length ? 'home.closed' : M.firstRunError ? 'home.first.fail' : 'home.nobody';
  $('lastLine').textContent = last ? preview(M.splitBubbles(hisLine(last.mes)).pop() || hisLine(last.mes)) || T('chat.raw.empty', { name: S.name }) : S.name ? '' : T(empty + '.sub');   
  if (!S.name) document.querySelector('.w.him b').textContent = T(empty);
  const d = last && M.msgDate(last); $('lastTime').textContent = d ? stampText(d) : '';
  const since = M.togetherSince();
  $('days').textContent = since ? T('home.days', { n: Math.floor((new Date(iso(new Date())) - new Date(iso(since))) / 864e5) + 1 }) : '';
  $('days').hidden = !since;
  $('musicBy').textContent = T('music.by', { name: S.name });
  renderMusic();
  renderCal(); renderTodo();
}


const lineUse = ic => { const l = 'l' + String(ic || '').slice(1); return /^i-[a-z]+$/.test(ic) && document.getElementById(l) ? `<use class="ln" href="#${l}"/>` : ''; };

function renderPage2(){
  for (const a of A.list(2)) if (!SOON_ICON[a.id]) { SOON_APPS.push([a.id, a.icon]); SOON_ICON[a.id] = a.icon; }
  
  const ready = SOON_APPS.filter(([k]) => { const a = A.get(k); return a && a.status === 'ready'; });
  const soon = SOON_APPS.filter(x => !ready.includes(x));
  $('soonGrid').innerHTML = ready.map(([k]) => { const a = A.get(k);
    return `<button class="app" data-app="${k}"><i><svg class="ic"><use href="#${a.icon}"/>${lineUse(a.icon)}</svg></i><span data-t="${esc(a.title)}"></span></button>`; }).join('');
  $('soonRow').innerHTML = soon.map(([k, ic]) =>
    `<button class="app soon" data-soon="${k}"><i><svg class="ic"><use href="#${ic}"/>${lineUse(ic)}</svg></i><span data-t="app.${k}"></span><span class="tag" data-t="tag.soon"></span></button>`).join('');
  for (const el of document.querySelectorAll('#soonGrid [data-t], #soonRow [data-t]')) el.textContent = T(el.dataset.t);
  for (const id of badges.keys()) drawBadge(id);
}

function appScreen(id){
  let el = $('s-app-' + id);
  if (!el){ el = document.createElement('section'); el.className = 'screen appscreen'; el.id = 's-app-' + id; el.hidden = true; $('s-home').parentNode.appendChild(el); }
  return el;
}
renderPage2(); A.on(ev => { if (ev === 'apps') renderPage2(); });
$('pages').addEventListener('scroll', () => { const i = Math.round($('pages').scrollLeft / $('pages').clientWidth); $('dots').querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', i === j)); }, { passive:true });
$('dots').onclick = e => { const b = e.target.closest('[data-page]'); if (b) $('pages').scrollTo({ left: Number(b.dataset.page) * $('pages').clientWidth, behavior:'smooth' }); };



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
var musicTimer = 0;   
function musicTick(on){ clearInterval(musicTimer); musicTimer = on ? setInterval(() => { if (current === 'home' && musicApp()) renderMusic(); }, 1000) : 0; }







function homeApp(id){ const a = A.get(id); return a && a.status === 'ready' && typeof a.widget === 'function' ? a : null; }
const widgetSeq = {};
async function fromApp(id){
  const a = homeApp(id), my = widgetSeq[id] = (widgetSeq[id] || 0) + 1;
  let v = null; if (a) { try { v = await a.widget(appCtx()); } catch(e){ console.error(e); } }
  return my === widgetSeq[id] ? v || {} : null;   
}
async function renderCal(){
  const d = M.now(), v = await fromApp('calendar'); if (!v) return;
  const items = (Array.isArray(v.items) ? v.items : []).slice(0, 2);
  $('cal').innerHTML = `<div class="wd">${esc(WEEK[d.getDay()])}</div><div class="dd">${d.getDate()}</div>` +
    (items.length ? items.map(it => `<div class="ev"><span><small>${esc(it.label || '')}</small><b>${esc(it.what || '')}</b></span></div>`).join('') : `<span class="empty">${esc(T('cal.empty'))}</span>`) +
    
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

M.on((ev, d) => { if (ev === 'records' && d && d.owner === 'her'){ if (d.type === 'calendar') renderCal(); if (d.type === 'todo') renderTodo(); } });


const STICKERS = { joy:'m-joy', sadness:'m-sadness', anger:'m-anger', surprise:'m-surprise', relief:'m-relief' };

const moodEmoji = e => STICKERS[e] ? T('mood.' + e + '.emoji') : null;
function bubble(text, me){
  const d = document.createElement('div'); d.className = 'b ' + (me ? 'me' : 'ta');
  
  for (const part of text.split(/(\*[^*]+\*)/)){
    if (!part) continue;
    if (/^\*[^*]+\*$/.test(part)) { const s = document.createElement('span'); s.className = 'act'; s.textContent = part.slice(1, -1); d.appendChild(s); }
    else d.appendChild(document.createTextNode(part));
  }
  return d;
}

function sticker(e){
  const id = STICKERS[e]; if (!id || look.sticker === 'kaomoji') return null;
  const em = moodEmoji(e); if (em === '') return null;
  
  const d = document.createElement('div'); d.className = em ? 'sticker emo' : 'sticker'; d.dataset.emotion = e;
  if (em) { const s = document.createElement('span'); s.className = 'emoji'; s.textContent = em; d.appendChild(s); }
  else d.innerHTML = `<svg class="ic"><use href="#${id}"/></svg>`;
  return d;
}



let moodPrev = '', moodGap = 9;
function moodTurn(m){
  const e = m.extra && m.extra.modu_emotion; if (!e) return false;
  const show = !!STICKERS[e] && e !== moodPrev && moodGap >= 3;
  moodPrev = e; moodGap = show ? 0 : moodGap + 1;
  return show;
}

function kao(m){
  const e = m.extra && m.extra.modu_emotion;
  if (!STICKERS[e] || (look.sticker !== 'kaomoji' && look.sticker !== 'both') || !window.ModuKaomoji) return null;
  const t = window.ModuKaomoji.pick(e, `${m.send_date}|${m.mes}`); if (!t) return null;
  const d = document.createElement('div'); d.className = 'kao'; d.dataset.emotion = e; d.textContent = t; return d;
}


function inner(m){
  const t = m.extra && m.extra.modu_inner; if (!t || look.inner === 'off') return null;
  const d = document.createElement('button'); d.type = 'button'; d.className = 'inner';
  d.setAttribute('aria-expanded', 'false'); d.setAttribute('aria-label', T('chat.inner.tap'));
  d.innerHTML = `<span class="inner-k">${esc(T('chat.inner'))}</span><span class="inner-t"></span>`;
  d.onclick = () => { const open = d.getAttribute('aria-expanded') !== 'true'; d.setAttribute('aria-expanded', String(open)); d.querySelector('.inner-t').textContent = open ? t : ''; };
  return d;
}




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


function cardKind(m){ const c = m && m.is_system && m.extra && m.extra.modu_card; return c && (c.kind === 'summary' || c.kind === 'invite') ? c.kind : ''; }
function neutralCard(m){
  const k = cardKind(m); if (!k) return null;
  const d = document.createElement('div'); d.className = 'sysline cardline ' + k; d.dataset.kind = k;
  const c = m.extra.modu_card, a = c.app && A.get(c.app); if (a) d.dataset.app = a.id;
  d.textContent = m.mes;
  if (k === 'invite' && window.ModuScheduler) return ModuScheduler.inviteCard(d, m);   
  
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
  
  if (!d && lastStampAt !== -1) { const s = document.createElement('div'); s.className = 'stamp'; s.textContent = T('chat.stamp.undated'); to.appendChild(s); }
  lastStampAt = d || -1;
}

function actLine(t){ const d = document.createElement('div'); d.className = 'actline'; d.textContent = t; return d; }



const PHOTO_MARK = '\u0001', STICKER_MARK = '\u0003';   
function hisParts(m){
  const ph = M.photoTags ? M.photoTags(m.mes, `\n${PHOTO_MARK}\n`) : { text: m.mes, photos: [] };
  
  const sk = window.ModuStickers ? ModuStickers.tags(ph.text, `\n${STICKER_MARK}\n`) : { text: ph.text, names: [] };
  
  if (window.ModuStickers) ph.photos = ph.photos.map(c => ModuStickers.tags(c, n => `「${n}」`).text);
  ph.text = shown(sk.text, 'him');
  let k = 0, j = 0;
  return M.splitParts(ph.text, { name: S.name, pronoun: M.pronouns().zh, actions: look.actions !== 'off' })
    .map(p => p.text === PHOTO_MARK ? { kind: 'photo', k, text: ph.photos[k++] || '' } : p.text.includes(PHOTO_MARK) ? (k += p.text.split(PHOTO_MARK).length - 1, { kind: p.kind, text: p.text.split(PHOTO_MARK).join(T('chat.photo')) }) : p)
    
    .map(p => { if (p.text === STICKER_MARK) return { kind: 'sticker', text: sk.names[j++] || '' }; if (!p.text.includes(STICKER_MARK)) return p; const bits = p.text.split(STICKER_MARK); j += bits.length - 1; return { kind: p.kind, text: bits.join(T('chat.sticker')) }; })
    
    
    .filter(p => p.kind !== 'sticker' || (p.text && (!window.ModuStickers || !ModuStickers.loaded || ModuStickers.find(p.text, { his: true }))));
}
function photoEl(cap, m, k){
  const d = bubble(T('chat.photo'), false); d.dataset.photo = '';
  if (cap) { const s = document.createElement('span'); s.className = 'act'; s.textContent = ' ' + cap; d.appendChild(s); }
  if (m && typeof photoFill === 'function') photoFill(d, m, k, cap);   
  return d;
}




function shown(t, who){
  if (!M.regex || !t) return t;
  const r = M.regex.markers(M.regex.display(t, { who }));
  if (r.text || who !== 'him' || !M.regex.clean) return r.text || t;
  return M.regex.markers(M.regex.clean(t)).text;
}



function hisLine(mes, o = {}){
  const t = String(mes == null ? '' : mes);
  if (!t || !M.regex) return t;
  return o.other ? (M.regex.clean ? M.regex.markers(M.regex.clean(t, { char: o.name || '' })).text : t) : shown(t, 'him');
}


function emptyLine(){ const d = document.createElement('div'); d.className = 'sysline rawempty'; d.textContent = T('chat.raw.empty', { name: S.name }); return d; }
const partEl = (p, m) => p.kind === 'act' ? actLine(p.text) : p.kind === 'photo' ? photoEl(p.text, m, p.k) : p.kind === 'sticker' ? stickerEl(p.text, false) : bubble(p.text, false);

const partWords = p => p.kind === 'photo' ? (T('chat.photo') + (p.text ? ' ' + p.text : '')) : p.kind === 'sticker' ? T('chat.sticker') : plain(String(p.text || ''));








const isSceneMsg = m => !!(m && M.scene && typeof M.scene.isScene === 'function' && M.scene.isScene(m));
const flatOf = t => String(t == null ? '' : t).replace(/\s+/g, '');


const sceneClean = t => String(shown(t, 'him') || '').split('\n').map(x => x.trim()).filter(Boolean).join('');
function sceneParas(m){
  
  const mes = window.ModuStickers ? ModuStickers.strip(m.mes) : m.mes;
  const lines = M.scene.paragraphs(mes); if (!lines.length) return [];
  const whole = sceneClean(mes), all = flatOf(whole);   
  if (!all) return [];
  const out = [];
  for (const l of lines){ const p = sceneClean(l); if (p && all.includes(flatOf(p))) out.push(p); }
  
  return out.length ? out : [whole];
}
function proseEl(paras){
  const d = document.createElement('div'); d.className = 'prose';
  for (const p of paras){ const q = document.createElement('p'); q.append(...bubble(p, false).childNodes); d.appendChild(q); }
  return d;
}

function sceneTurnEls(m){
  moodTurn(m);
  const ps = sceneParas(m), out = [ps.length ? proseEl(ps) : null].filter(Boolean);
  if (!ps.length && m.mes) out.push(emptyLine());
  const n = inner(m); if (n) out.push(n);
  return out;
}





let lastWhere = 'chat';
function sceneMark(m, log){
  if (!m || cardKind(m) || cardApp(m) || m.is_system) return;
  const w = isSceneMsg(m) ? 'scene' : 'chat';
  if (w !== lastWhere){ const s = document.createElement('div'); s.className = 'sysline scenemark ' + (w === 'scene' ? 'in' : 'out'); s.textContent = T(w === 'scene' ? 'chat.scene.mark.in' : 'chat.scene.mark.out', { name: S.name }); log.appendChild(s); }
  lastWhere = w;
}




let drawn = new WeakSet();




const isGone = m => !!(m && m.extra && (m.extra.modu_recalled || m.extra.modu_deleted));

function own(el, m, part){ if (el){ el.moduMsg = m; el.moduOf = m; if (part !== undefined) el.moduPart = part; } return el; }
const ofMsg = (el, m) => { if (el) el.moduOf = m; return el; };
function quotedEl(m){
  const q = m.extra && m.extra.modu_quote; if (!q || !(q.text || q.gone)) return null;
  const d = document.createElement('div'); d.className = 'quoted';
  
  d.textContent = !q.text ? T('chat.edit.quoted.gone') : T(q.who === 'her' ? 'chat.edit.quoting.her' : 'chat.edit.quoting.him', { name: S.name, text: preview(String(q.text)) });
  return d;
}
function recalledLine(m){
  const s = document.createElement('div'); s.className = 'sysline recalled'; s.textContent = T('chat.edit.recalled');
  if (typeof reEditFor === 'function') reEditFor(s, m);   
  return s;
}

function addMsg(m, log = $('log')){
  drawn.add(m);
  if (isGone(m) && !(m.is_user && m.extra.modu_recalled)) return;   
  stamp(m, log); sceneMark(m, log);
  if (isGone(m)) { log.appendChild(recalledLine(m)); return; }
  const nc = neutralCard(m); if (nc) { log.appendChild(nc); return; }
  const card = appCard(m); if (card) { log.appendChild(card); return; }
  if (!m.is_user && isSceneMsg(m)) { for (const e of sceneTurnEls(m)) log.appendChild(own(e, m)); return; }   
  if (m.is_user) {
    
    
    const pe = typeof herPhotoEl === 'function' ? herPhotoEl(m) : null; if (pe) log.appendChild(own(pe, m));
    if (!pe || String(m.mes || '').trim()) { const sn = window.ModuStickers && ModuStickers.only(m.mes), hb = sn ? stickerEl(sn, true) : bubble(shown(m.mes, 'her'), true); if (isSceneMsg(m)) hb.classList.add('scene'); log.appendChild(own(hb, m)); }
    const qd = quotedEl(m); if (qd) log.appendChild(own(qd, m));
    const pn = pe ? picNote(m) : null; if (pn) log.appendChild(ofMsg(pn, m));
    if (unsent(m)) log.appendChild(unsentLine('', doorFailed(m))); const rm = window.ModuScheduler && ModuScheduler.readMark(m); if (rm) log.appendChild(rm); return; }
  const parts = hisParts(m);
  
  const vb = typeof voiceEls === 'function' ? voiceEls(m, parts) : null;
  if (vb) for (const e of vb) log.appendChild(e);
  else for (const part of parts) log.appendChild(own(partEl(part, m), m, partWords(part)));
  if (!parts.length && m.mes) log.appendChild(own(emptyLine(), m, ''));
  const mood = moodTurn(m);
  
  const st = mood && !parts.some(p => p.kind === 'sticker') && sticker(m.extra.modu_emotion); if (st) log.appendChild(ofMsg(st, m));
  const k = mood && kao(m); if (k) log.appendChild(ofMsg(k, m));
  const n = inner(m); if (n) log.appendChild(ofMsg(n, m));
}

let playing = Promise.resolve();
function playMsg(m){
  setReplyComing(true);
  playing = playing.then(async () => {
    const log = $('log'); stamp(m); sceneMark(m, log);
    const nc = neutralCard(m); if (nc) { nc.classList.add('pop'); log.appendChild(nc); log.scrollTop = 1e9; return; }
    const card = appCard(m); if (card) { card.classList.add('pop'); log.appendChild(card); log.scrollTop = 1e9; return; }
    
    if (isSceneMsg(m)) { for (const [i, e] of sceneTurnEls(m).entries()) { if (i && e.classList.contains('inner')) await wait(400); e.classList.add('pop'); log.appendChild(own(e, m)); log.scrollTop = 1e9; } return; }
    const parts = hisParts(m), mood = moodTurn(m);
    if (!parts.length && m.mes) { const e = own(emptyLine(), m, ''); e.classList.add('pop'); log.appendChild(e); log.scrollTop = 1e9; }
    
    const vb = typeof voiceEls === 'function' ? voiceEls(m, parts) : null;
    for (let i = 0; i < (vb ? vb.length : parts.length); i++){
      if (i && !(vb && vb[i].vbQuiet)) { showTyping(true); await wait(Math.min(1500, 450 + (vb ? String(vb[i].moduPart || '') : parts[i].text).length * 35)); showTyping(false); }
      const b = vb ? vb[i] : own(partEl(parts[i], m), m, partWords(parts[i])); b.classList.add('pop'); log.appendChild(b); log.scrollTop = 1e9;
    }
    const st = mood && !parts.some(p => p.kind === 'sticker') && sticker(m.extra.modu_emotion); if (st) { await wait(300); st.classList.add('pop'); log.appendChild(ofMsg(st, m)); log.scrollTop = 1e9; }
    const k = mood && kao(m); if (k) { await wait(st ? 150 : 300); k.classList.add('pop'); log.appendChild(ofMsg(k, m)); log.scrollTop = 1e9; }
    const n = inner(m); if (n) { await wait(400); n.classList.add('pop'); log.appendChild(ofMsg(n, m)); log.scrollTop = 1e9; }
  }).finally(() => setReplyComing(false));
  return playing;
}
const wait = ms => new Promise(r => setTimeout(r, ms));





const CHAT_WIN = 100, CHAT_MORE = 25, CHAT_NEAR = 1500;
const chatWin = { msgs: null, start: 0, armed: false, mood: [], more: 0 };

function chatStateAt(i){
  const mood = chatWin.mood; if (!mood.length) mood.push(['', 9]);
  if (mood.length <= i){
    [moodPrev, moodGap] = mood[mood.length - 1];
    for (let k = mood.length - 1; k < i; k++){ const m = S.msgs[k]; if (!m.is_user && !cardKind(m) && !cardApp(m)) moodTurn(m); mood.push([moodPrev, moodGap]); }
  }
  [moodPrev, moodGap] = mood[i];
  lastStampAt = i ? M.msgDate(S.msgs[i - 1]) || -1 : 0;
  
  lastWhere = 'chat'; for (let k = i - 1; k >= 0; k--){ const m = S.msgs[k]; if (!m || m.is_system || cardKind(m) || cardApp(m)) continue; lastWhere = isSceneMsg(m) ? 'scene' : 'chat'; break; }
}
function chatMore(){
  const log = $('log'), to = chatWin.start; if (!to || chatWin.msgs !== S.msgs) return;
  const from = Math.max(0, to - CHAT_MORE), after = [lastStampAt, moodPrev, moodGap, lastWhere], box = document.createDocumentFragment();
  chatStateAt(from);
  for (let i = from; i < to; i++) addMsg(S.msgs[i], box);
  [lastStampAt, moodPrev, moodGap, lastWhere] = after;   
  const h = log.scrollHeight, top = log.scrollTop;
  log.prepend(box); chatWin.start = from; log.dataset.from = from;
  
  
  log.scrollTop = top + log.scrollHeight - h;
}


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
  if ($('log').scrollTop > CHAT_NEAR) chatWin.armed = true;   
  else if (chatWin.armed) chatPull();
}, { passive: true });
function renderChat(fresh){
  const log = $('log'), same = !fresh && chatWin.msgs === S.msgs;
  const fromEnd = same && log.clientHeight ? log.scrollHeight - log.scrollTop : null;   
  setAvatars(); renderPresence(); log.innerHTML = ''; drawn = new WeakSet();
  restoreDraft();
  if (!same) { clearTimeout(chatWin.more); Object.assign(chatWin, { msgs: S.msgs, start: Math.max(0, S.msgs.length - CHAT_WIN), armed: false, mood: [], more: 0 }); }
  chatWin.start = Math.min(chatWin.start, S.msgs.length); log.dataset.from = chatWin.start;   
  chatStateAt(chatWin.start);
  const box = document.createDocumentFragment();
  for (let i = chatWin.start; i < S.msgs.length; i++) addMsg(S.msgs[i], box);
  log.appendChild(box);
  
  while (chatWin.start && log.clientHeight && log.scrollHeight - log.clientHeight < CHAT_NEAR) chatMore();
  if (fromEnd != null) { log.scrollTop = log.scrollHeight - fromEnd; chatArm(); }
  else if (!fresh && !same && current === 'chat') chatPin();   
  
  if (typingFor) { const his = typingFor === M.currentId; setReplyComing(his); if (his) showTyping(true); }
  else if (replyComing) showTyping(true);
  $('voiceIcon').setAttribute('href', look.voice ? '#i-sound' : '#i-mute');
  renderScene();
}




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

function showTyping(on){
  let t = $('typing');
  const log = current === 'call' ? $('s-call') : $('log');
  if (on && !t) { t = document.createElement('div'); t.className = 'typing'; t.id = 'typing'; t.innerHTML = '<span>·</span><span>·</span><span>·</span>'; if (current === 'call') $('caption').before(t); else { log.appendChild(t); log.scrollTop = 1e9; } }
  if (!on && t) t.remove();
}
let busy = false;
var typingFor = null;   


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

$('text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); const f = $('sendForm'); if (f.requestSubmit) f.requestSubmit(); else f.onsubmit({ preventDefault(){} }); } });


function fitViewport(){
  const v = window.visualViewport, r = document.documentElement;
  
  
  if (window.innerWidth > 500) r.style.setProperty('--fit', Math.max(.5, Math.min(1, (window.innerHeight - 32) / 862)).toFixed(3));
  else r.style.removeProperty('--fit');
  if (!v || window.innerWidth > 500) { r.style.removeProperty('--vvh'); r.style.removeProperty('--vvt'); delete r.dataset.kbd; return; }
  
  if (v.scale > 1.01) return;
  
  
  
  const a = document.activeElement, typing = a && a.matches && a.matches('input,textarea,select,[contenteditable]');
  if (!typing || v.height > window.innerHeight - 40) { r.style.removeProperty('--vvh'); r.style.removeProperty('--vvt'); delete r.dataset.kbd; return; }
  
  r.style.setProperty('--vvh', Math.round(v.height) + 'px'); r.style.setProperty('--vvt', Math.round(v.offsetTop) + 'px'); r.dataset.kbd = '';
  if (current === 'chat' && document.activeElement === $('text')) $('log').scrollTop = 1e9;
}
if (window.visualViewport) { visualViewport.addEventListener('resize', fitViewport); visualViewport.addEventListener('scroll', fitViewport); }
window.addEventListener('resize', fitViewport);



function unsent(m){ return !!(m && m.is_user && m.extra && m.extra.modu_unsent); }   


function unsentLine(detail, code){
  const s = document.createElement('div'); s.className = 'sysline unsent';
  s.textContent = code === 'version' ? T('door.version', { name: S.name }) : T('chat.unsent');
  if (code === 'version') s.classList.add('door');
  if (detail) { const d = document.createElement('small'); d.dataset.dev = ''; d.hidden = !DEV; d.textContent = ' ' + detail; s.appendChild(d); }
  return s;
}
function doorFailed(m){ return (m && m.extra && m.extra.modu_door_failed && m.extra.modu_door_failed.code) || ''; }   



function doorLine(text){ const s = document.createElement('div'); s.className = 'sysline door'; s.textContent = text; return s; }
function doorSaid(d){
  if (!d || d.call !== 'turn') return;
  const why = String(d.why || '').trim().slice(0, 200);
  const text = d.op === 'unsupported' ? T('door.unsupported', { name: S.name })
    : d.op === 'refused' ? (why ? T('door.refused', { name: S.name, why }) : T('chat.door.refused', { name: S.name })) : '';
  if (text) { $('log').appendChild(doorLine(text)); $('log').scrollTop = 1e9; }
}

function unreachable(){ const last = S.msgs[S.msgs.length - 1]; return unsent(last); }


let sayingFor = null;
function keepDraftFor(who, text){
  try {
    const k = D.key('chat', who.id), s = D.tabOnly ? window.sessionStorage : window.localStorage, was = s.getItem(k) || '';
    s.setItem(k, was.trim() ? was + '\n' + text : text);
  } catch(e){ console.error(e); }
  if (M.currentId === who.id && current === 'chat') restoreDraft();   
}

async function say(text, more){
  if ((!text && !(more && more.pic)) || busy) return;
  busy = true; sayingFor = { id: M.currentId, name: S.name }; const mine = sayingFor; renderScene();   
  try {
    
    
    const pics = more ? more : typeof herPicCarry === 'function' ? await herPicCarry() : {};
    if (!pics) { keepDraftFor(mine, text); return; }
    const o = Object.assign({ window: settings.window, inner: look.inner !== 'off', actions: look.actions !== 'off', call: current === 'call' }, window.ModuScheduler ? ModuScheduler.sendOptions() : {}, pics);
    { const q = current === 'chat' ? takeQuote() : null; if (q) o.quote = q; }   
    if (M.scene) await M.scene.send(text, settings, o);   
    else await M.send(text, settings, o);
  }
  catch(err){
    showTyping(false); renderPresence();
    
    if (err && err.code === 'moved') { keepDraftFor(mine, text); toast(T('chat.scene.moved', { name: mine.name })); return; }
    if (current === 'call') { $('caption').textContent = callUnsent(err); return; }
    
    $('log').appendChild(unsentLine(err && err.code ? errWords(err) + (err.status ? ` (HTTP ${err.status})` : '') : err.message, err && M.door && M.door.outside() ? err.code : '')); $('log').scrollTop = 1e9;
  }
  finally {
    busy = false; typingFor = null; sayingFor = null; showTyping(false); renderScene();
    
    const p = playing; p.then(() => { if (!busy && p === playing) setReplyComing(false); });
  }
}
$('sendForm').onsubmit = e => {
  e.preventDefault();
  
  const text = $('text').value.trim(); if (!text || busy) return;
  $('text').value = ''; D.clear('chat'); textChanged();
  say(text);
};
M.on((ev, data) => {
  if (ev === 'message' && cardKind(data)) { if (current === 'chat') { addMsg(data); $('log').scrollTop = 1e9; } return; }   
  if (ev === 'message' && current === 'chat') { showTyping(false); if (data.is_user) { if (!drawn.has(data)) addMsg(data); $('log').scrollTop = 1e9; } else playMsg(data); }
  if (ev === 'message' && !data.is_user) { for (const s of document.querySelectorAll('#log .sysline.unsent')) s.remove(); renderPresence(); }
  
  
  if ((ev === 'message' && !data.is_user && !cardKind(data)) || ev === 'loaded') { if (current === 'lock' && !$('lk').hidden) renderLock(); else if (current === 'home') renderHome(); }
  if (ev === 'message' && !data.is_user && look.voice && current !== 'call' && !cardApp(data)) { const t = hisParts(data).filter(p => p.kind === 'say').map(p => p.text).join('\n'); if (t) speak(t, { from: data }); }
  if (ev === 'records' && current === 'chat') for (const d of $('log').querySelectorAll('.appcard')) { const a = A.get(d.dataset.card); if (a && (a.records || []).includes(data.type)) fillCard(d); }
  if (ev === 'message' && current === 'call') callHears(data);
  if (ev === 'phase' && data === 'speaking' && (current === 'chat' || current === 'call') && (!typingFor || typingFor === M.currentId)) { showTyping(true); if (current === 'chat') setReplyComing(true); }
  
  
  if (ev === 'phase' && data === 'thinking' && busy && current === 'chat') { typingFor = M.currentId; showTyping(true); setReplyComing(true); }
  if (ev === 'door' && busy && current === 'chat') doorSaid(data);
  if (ev === 'phase' && current === 'call') $('noface').dataset.phase = data;
  
  if ((ev === 'phase' || ev === 'message') && current === 'chat') { renderScene(); playing.then(() => setTimeout(renderScene, 0)); }
  if (ev === 'loaded' && M.scene) M.scene.ready().then(() => { if (current === 'chat') renderScene(); });
  if (ev === 'presence') renderPresence();
  if (ev === 'memory' && current === 'memory' && !document.querySelector('#mem textarea')) renderMemory();
  if (ev === 'memoryjob') { memJob = data && data.running ? data : null; if (current === 'memory') renderJob(); }
  if (ev === 'avatar') setAvatars();
  if (ev === 'bridge') renderBridge(data);
  if (ev === 'error'){ const at = String(data).indexOf('出错记录'); if (at < 0) toast(data); else problem(T('save.fail.title'), String(data).slice(0, at), String(data).slice(at), { later: true }); }
  if (ev === 'loaded') setAvatars();
  if (ev === 'loaded' || ev === 'pronouns') { applyWords(); renderPresence(); }   
  if (ev === 'contacts' && current === 'chats') renderChats();
});
$('voiceBtn').onclick = () => { look.voice = !look.voice; saveLook(); if (look.voice && typeof svcUnlock === 'function') svcUnlock(); else if (typeof svcStop === 'function') svcStop(); $('voiceIcon').setAttribute('href', look.voice ? '#i-sound' : '#i-mute'); toast(T(look.voice ? 'chat.voice.on' : 'chat.voice.off')); };
$('micBtn').onclick = () => toast(T('chat.mic'));


function chatActions(){
  const out = [];
  for (const a of A.list()) if (a.status === 'ready' && Array.isArray(a.chatActions) && typeof a.chatAction === 'function')
    for (const x of a.chatActions) if (x && x.id) out.push({ app: a, id: String(x.id), icon: x.icon || a.icon, title: x.title || a.title });
  return out;
}
$('plusBtn').onclick = () => {
  
  const list = chatActions(), pics = typeof herPicRows === 'function' ? herPicRows() : [];
  if (!list.length && !pics.length) { toast(T('chat.plus')); return; }
  sheet(`<div class="opts chatacts">${pics.map(x => `<button data-pic="${esc(x.id)}"><span><svg class="ic"><use href="#${esc(x.icon)}"/></svg>${esc(T(x.title))}</span></button>`).join('')}${list.map((x, i) => `<button data-act="${i}"><span><svg class="ic"><use href="#${esc(x.icon)}"/></svg>${esc(T(x.title))}</span></button>`).join('')}</div><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelectorAll('[data-pic]').forEach(b => b.onclick = () => { closeSheet(); herPicTap(b.dataset.pic); });
    el.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
      const x = list[Number(b.dataset.act)]; closeSheet();
      try { const r = x.app.chatAction(x.id, appCtx()); if (r && r.catch) r.catch(e => console.error(e)); } catch(e){ console.error(e); }
    });
  });
};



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
  
  if (el.querySelector('#cmCall')) el.querySelector('#cmCall').onclick = () => { closeSheet(); go('call'); };
  el.querySelector('#cmMem').onclick = () => { closeSheet(); go('memory'); };
  el.querySelector('#cmDerive').onclick = () => { closeSheet(); derive(); };
  el.querySelector('#cmDel').onclick = () => { const c = M.current(); if (c) deleteSheet(c); };
  el.querySelector('#cmPro').onclick = () => soonCard('proactive');
  
  if (el.querySelector('#cmScene')) el.querySelector('#cmScene').onclick = async () => {
    if (busy || replyComing) {   
      const c = typingFor && (M.contacts || []).find(x => x && x.id === typingFor);
      toast(T('chat.scene.wait', { name: (sayingFor && sayingFor.name) || (c && c.name) || S.name })); return;
    }
    await sceneFlip(!M.scene.is()); el.querySelector('#cmScene .switch').classList.toggle('on', M.scene.is()); closeSheet();
  };
  el.querySelector('#cmInner').onclick = () => { look.inner = look.inner === 'off' ? 'tap' : 'off'; saveLook(); el.querySelector('#cmInner .switch').classList.toggle('on', look.inner !== 'off'); renderChat(); };
  
  el.querySelector('.opts').insertAdjacentHTML('afterbegin', `<button id="cmSet"><span>${esc(T('chat.menu.settings'))}</span><span class="val">›</span></button>`);
  el.querySelector('#cmSet').onclick = () => chatSettings();
});





const CE = 'chatEdit' in M ? M.chatEdit : null;   
if (CE && A && A.options && A.options.declare) A.options.declare('chat', [
  { key: 'edit.quote', kind: 'switch', title: 'chat.opts.quote', default: true, told: false },
  { key: 'edit.edit', kind: 'switch', title: 'chat.opts.edit', foot: 'chat.opts.edit.foot', default: true, told: false },
  { key: 'edit.recall', kind: 'switch', title: 'chat.opts.recall', foot: 'chat.opts.recall.foot', default: true, told: false },
  { key: 'edit.delete', kind: 'switch', title: 'chat.opts.delete', foot: 'chat.opts.recall.foot', default: true, told: false },
  { key: 'edit.regenerate', kind: 'switch', title: 'chat.opts.regenerate', foot: 'chat.opts.regenerate.foot', default: true, told: false },
  
  { key: 'edit.his', kind: 'choice', title: 'chat.opts.his', foot: 'chat.opts.his.foot', default: 'auto', told: false,
    choices: [{ value: 'auto', title: 'chat.opts.his.auto' }, { value: 'on', title: 'options.on' }, { value: 'off', title: 'options.off' }] },
], { title: 'chat.opts.title', icon: 'i-chat', scope: 'contact' });
const outsideMind = () => !!(M.door && M.door.outside && M.door.outside());

const EDIT_OPT = !(A && A.options) ? {} : {
  quote: () => A.options.get('chat', 'edit.quote'), edit: () => A.options.get('chat', 'edit.edit'),
  recall: () => A.options.get('chat', 'edit.recall'), delete: () => A.options.get('chat', 'edit.delete'),
  regenerate: () => A.options.get('chat', 'edit.regenerate'), his: () => A.options.get('chat', 'edit.his'),
};
function editOn(op){
  const v = EDIT_OPT[op] ? EDIT_OPT[op]() : undefined;
  if (op === 'his') return v === 'on' || (v !== 'off' && !outsideMind());
  return v === undefined ? true : !!v;
}

function editActions(m){
  if (!CE || !m) return [];
  let ks = []; try { ks = CE.kinds(m) || []; } catch(e){ console.error(e); return []; }
  const sticker = !!(window.ModuStickers && ModuStickers.only(m.mes));
  const out = ks.filter(k => {
    if (k === 'edit' && sticker) return false;
    if (k === 'delete' && !m.is_user) return editOn('his');
    return editOn(k);
  });
  
  if (ks.length && !sticker) out.unshift('copy');
  return out;
}
function editCopy(text){
  const done = () => toast(T('chat.edit.done.copy'));
  const old = () => { const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} t.remove(); if (ok) done(); else toast(T('chat.edit.copy.fail')); };
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, old); return; } } catch {}
  old();
}

function msgEl(t){ for (let n = t; n && n !== $('log'); n = n.parentElement) if (n.moduMsg) return n; return null; }
const partsOf = m => [...$('log').children].filter(e => e.moduMsg === m);
let held = null, heldAt = 0, menuAt = 0;
function pressEnd(){ if (held){ clearTimeout(held.t); held = null; } }
$('log').addEventListener('pointerdown', e => {
  if (e.button > 0 || !CE) return; const el = msgEl(e.target); if (!el) return;
  pressEnd(); held = { el, x: e.clientX, y: e.clientY, t: setTimeout(() => { held = null; heldAt = performance.now(); editMenu(el); }, 520) };
});
$('log').addEventListener('pointermove', e => { if (held && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 10) pressEnd(); }, { passive: true });
for (const t of ['pointerup', 'pointercancel', 'pointerleave']) $('log').addEventListener(t, pressEnd);
$('log').addEventListener('scroll', pressEnd, { passive: true });

$('log').addEventListener('contextmenu', e => { const el = CE && msgEl(e.target); if (!el) return; e.preventDefault(); pressEnd(); if (performance.now() - menuAt > 800) editMenu(el); });

$('log').addEventListener('click', e => { if (performance.now() - heldAt < 600 && msgEl(e.target)){ e.preventDefault(); e.stopPropagation(); } }, true);

function editMenu(el){
  const m = el.moduMsg, acts = editActions(m); if (!acts.length) return;
  menuAt = performance.now();
  for (const x of partsOf(m)) x.classList.add('picked');
  const said = m.is_user ? (window.ModuStickers && ModuStickers.only(m.mes) ? T('chat.sticker') : preview(shown(m.mes, 'her'))) : (el.moduPart != null ? el.moduPart : preview(hisLine(m.mes)));
  const row = (k, danger) => `<button data-edit="${k}"${danger ? ' data-danger' : ''}>${esc(T('chat.edit.' + k))}</button>`;
  sheet(`<p class="edit-said"></p><div class="opts editacts">${acts.map(k => row(k, false)).join('')}</div><button class="btn2" data-close>${esc(T('cancel'))}</button>`, s => {
    s.querySelector('.edit-said').textContent = said.length > 60 ? said.slice(0, 60) + '…' : said;
    s.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { closeSheet(); editDo(b.dataset.edit, m, el); });
  });
}


new MutationObserver(() => { if ($('scrim').classList.contains('open')) return;
  for (const x of $('log').querySelectorAll('.picked')) x.classList.remove('picked');
  for (const x of $('sheet').querySelectorAll('.edit-said, #edText')) { if ('value' in x && x.tagName === 'TEXTAREA') x.value = ''; else x.textContent = ''; } }).observe($('scrim'), { attributes: true, attributeFilter: ['class'] });

function editWait(){ if (!(busy || replyComing || (CE && CE.busy()))) return false; toast(T('chat.edit.wait', { name: S.name })); return true; }


function editTold(r, name){ if (r && r.partial) toast(T(r.failed && r.failed.length === 1 && r.failed[0] === 'her-photo' ? 'chat.edit.partial.photo' : 'chat.edit.partial', { name })); else if (r && r.told === 'untold') toast(T('chat.edit.untold', { name })); }   
async function editDo(op, m, el){
  if (op === 'quote'){ await setQuote(m, m.is_user ? null : el.moduPart); return; }
  if (op === 'copy'){ editCopy(m.is_user ? shown(m.mes, 'her') : (el.moduPart != null && el.moduPart !== '' ? el.moduPart : plain(hisLine(m.mes)))); return; }
  if (editWait()) return;
  const name = S.name, who = M.currentId;
  if (op === 'recall'){ const words = m.mes, r = await CE.recall(m); if (!r.ok){ editRefused(r, name); return; } if (!r.removed && words && M.currentId === who) reEdit = { m, text: words }; renderChat(); toast(T('chat.edit.done.recall')); editTold(r, name); return; }
  if (op === 'delete'){ deleteAsk(m); return; }
  if (op === 'edit'){ editAsk(m); return; }
  if (op === 'regenerate') regenerate(m);
}
function editRefused(r, name){ toast(T(r && r.code === 'busy' ? 'chat.edit.wait' : r && r.code === 'later' ? 'chat.edit.regen.later' : r && r.code === 'empty' ? 'chat.edit.regen.empty' : 'chat.edit.none', { name: name == null ? S.name : name })); }
function deleteAsk(m){
  const his = !m.is_user, n = his ? partsOf(m).length : 0;
  const lines = [his ? T('chat.edit.delete.his.told', { name: S.name }) : T('chat.edit.delete.her.told', { name: S.name })];
  if (his && n > 1) lines.unshift(T('chat.edit.delete.his.parts', { n }));
  if (!(m.extra && m.extra.modu_unsent)) lines.push(T('chat.edit.memory', { name: S.name }));
  sheet(`<h3></h3>${lines.map(() => '<p class="edit-note"></p>').join('')}<button class="btn" data-danger id="edDel">${esc(T('chat.edit.delete'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, s => {
    s.querySelector('h3').textContent = T(his ? 'chat.edit.delete.his.title' : 'chat.edit.delete.her.title', { name: S.name });
    s.querySelectorAll('.edit-note').forEach((p, i) => { p.textContent = lines[i]; });
    s.querySelector('#edDel').onclick = async () => {
      closeSheet(); if (editWait()) return;
      const name = S.name, r = await CE.remove(m); if (!r.ok){ editRefused(r, name); return; }
      renderChat(); toast(T('chat.edit.done.delete')); editTold(r, name);
    };
  });
}
function editAsk(m){
  sheet(`<h3>${esc(T('chat.edit.title.edit'))}</h3><textarea id="edText" rows="4" maxlength="8000"></textarea><p class="edit-note"></p><p class="edit-note"></p><button class="btn" id="edSave">${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, s => {
    const ta = s.querySelector('#edText'); ta.value = m.mes;
    const notes = s.querySelectorAll('.edit-note'); notes[0].textContent = T('chat.edit.told.edit', { name: S.name }); notes[1].textContent = T('chat.edit.memory', { name: S.name });
    s.querySelector('#edSave').onclick = async () => {
      const text = ta.value.trim(); if (!text){ toast(T('chat.edit.empty')); return; }
      closeSheet(); if (editWait()) return;
      const name = S.name, r = await CE.edit(m, text); if (!r.ok){ editRefused(r, name); return; }
      renderChat(); if (r.told !== 'same') { toast(T('chat.edit.done.edit')); editTold(r, name); }
    };
  });
}


async function regenerate(m){
  const name = S.name;
  busy = true; typingFor = M.currentId; renderScene();
  for (const x of [...$('log').children].filter(e => e.moduOf === m)) x.remove();   
  showTyping(true); setReplyComing(true);
  let r = null;
  try {
    const o = Object.assign({ window: settings.window, inner: look.inner !== 'off', actions: look.actions !== 'off', settings }, window.ModuScheduler ? ModuScheduler.sendOptions() : {});
    delete o.later;   
    r = await CE.regenerate(m, o);
  } catch(e){ console.error(e); r = { ok: false, code: 'failed' }; }
  finally { busy = false; typingFor = null; showTyping(false); renderScene(); }
  if (!r || !r.ok){
    if (r && r.code === 'moved') return;   
    setReplyComing(false); if (current === 'chat') renderChat();
    if (r && r.code === 'failed') toast(T('chat.edit.regen.fail', { name }) + (DEV && r.why ? ` (${r.why})` : '')); else editRefused(r, name);
    return;
  }
  const p = playing; p.then(() => { if (!busy && p === playing) setReplyComing(false); });
}

var quoting = null;   
function quoteBar(){
  let b = $('quoteBar');
  if (!b){ b = document.createElement('div'); b.id = 'quoteBar'; b.className = 'quotebar'; b.hidden = true;
    b.innerHTML = '<span class="qb-t"></span><button type="button" class="qb-x">×</button>'; $('sendForm').before(b);
    b.querySelector('.qb-x').onclick = () => setQuote(null); }
  return b;
}



async function setQuote(m, part){
  const words = m ? (part == null ? (window.ModuStickers && ModuStickers.only(m.mes) ? T('chat.sticker') : (m.is_user ? shown(m.mes, 'her') : hisLine(m.mes))) : part) : null;
  const contact = M.currentId;
  let q = null; if (m && CE){ try { q = await CE.quote(m, words); } catch(e){ console.error(e); } }
  quoting = q && q.id && M.currentId === contact ? q : null;
  if (quoting) quoting.contact = contact;
  if (!quoting && !$('quoteBar')) return;   
  const b = quoteBar(); b.hidden = !quoting;
  b.querySelector('.qb-x').setAttribute('aria-label', T('chat.edit.quote.cancel'));
  if (quoting) { b.querySelector('.qb-t').textContent = T(quoting.who === 'her' ? 'chat.edit.quoting.her' : 'chat.edit.quoting.him', { name: S.name, text: preview(quoting.text) }); $('text').focus(); }
}

function takeQuote(){
  
  const q = quoting && quoting.contact === M.currentId ? { who: quoting.who, text: quoting.text, id: quoting.id, taken: quoting.taken } : null;
  setQuote(null); return q;
}
M.on((ev, d) => {
  if (ev === 'loaded' && quoting) setQuote(null);
  
  
  if (ev !== 'edited' || !d) return;
  
  
  if (d.here === false || (d.companion != null && String(d.companion) !== String(M.currentId || ''))) return;
  
  if (quoting && d.id && quoting.id === d.id) setQuote(null);
  if (d.op === 'regenerate' && d.msg){
    if (current === 'chat') playMsg(d.msg);
    if (look.voice && current !== 'call'){ const t = hisParts(d.msg).filter(p => p.kind === 'say').map(p => p.text).join('\n'); if (t) speak(t, { from: d.msg, fresh: true }); }
    if (current === 'lock' && !$('lk').hidden) renderLock(); else if (current === 'home') renderHome();
    return;
  }
  if (current === 'chat') renderChat();
  if (current === 'lock' && !$('lk').hidden) renderLock(); else if (current === 'home') renderHome();
});

var reEdit = null;   
function reEditFor(line, m){
  if (!reEdit || reEdit.m !== m) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'reedit'; b.textContent = T('chat.edit.reedit');
  b.onclick = () => { const t = $('text'), was = t.value; t.value = was.trim() ? was + '\n' + reEdit.text : reEdit.text; D.set('chat', t.value); textChanged(); t.focus(); reEdit = null; b.remove(); };
  line.append(' ', b);
}







const herProfile = () => M.herProfile ? M.herProfile() : { name:'', avatar:'', pronouns:'' };
const HER_PRON = () => [['she/her', T('settings.pronoun.she')], ['he/him', T('settings.pronoun.he')], ['they/them', T('settings.pronoun.they')]];
const CHAT_BG = () => [['', T('chat.set.bg.default')], ['photo', T('chat.set.bg.photo')]];


const archiveApp = () => { const a = window.ModuApps && ModuApps.get('archive'); return a && a.status === 'ready' ? a : null; };
function openArchive(part){
  const a = archiveApp(); if (!a) return;
  closeSheet(); if (a.api && a.api.focus) a.api.focus(part);
  go('app:archive', { contact: M.currentId });
}
function chatSettings(){
  const me = herProfile(), arc = !!archiveApp(), av =(url, id) => `<span class="av sm" ${id}${url ? ` style="background-image:url('${esc(url)}')"` : ''}></span>`;
  sheet(`<h3>${esc(T('chat.set.title'))}</h3><div class="opts chatset">
    <button id="csHis"><span></span><span class="val">${av(S.avatarURL, 'data-av')} ›</span></button>
    <button id="csArchive"${arc ? '' : ' hidden'}><span></span><span class="val">›</span></button>
    <button id="csMine"><span>${esc(T('chat.set.mine'))}</span><span class="val">${av(me.avatar, 'data-herav')} ›</span></button>
    <button id="csName"><span>${esc(T('chat.set.name'))}</span><span class="val"><span class="cs-honor" id="csNameHonor" hidden></span><span id="csNameV"></span> ›</span></button>
    <button id="csAbout"${arc ? '' : ' hidden'}><span>${esc(T('chat.set.about'))}</span><span class="val"><span id="csAboutV"></span> ›</span></button>
    <button id="csHonor"${'honors' in M ? '' : ' hidden'}><span>${esc(T('honor.title'))}</span><span class="val"><span id="csHonorV"></span> ›</span></button>
    <button id="csPron"><span>${esc(T('chat.set.pron'))}</span><span class="val">${esc(label(HER_PRON(), me.pronouns || 'she/her'))} ›</span></button>
    <button id="csBg"><span>${esc(T('chat.set.bg'))}</span><span class="val">${esc(look.chatBg ? T('chat.set.bg.custom') : T('chat.set.bg.default'))} ›</span></button>
    </div><button class="btn2" data-close>${esc(T('ok'))}</button>`, el => {
    el.querySelector('#csHis span').textContent = T('chat.set.his', { name: S.name });
    el.querySelector('#csNameV').textContent = me.name || T('chat.set.name.none');
    el.querySelector('#csArchive span').textContent = T('chat.set.archive', { name: S.name });
    el.querySelector('#csArchive').onclick = () => openArchive('who');
    el.querySelector('#csAbout').onclick = () => openArchive('me');
    
    const arcApi = archiveApp() && archiveApp().api;
    if (arcApi && arcApi.noteFor) Promise.resolve(arcApi.noteFor(M.currentId)).then(n => { const v = el.querySelector('#csAboutV'); if (v) v.textContent = T(n ? 'chat.set.about.some' : 'chat.set.about.none'); }, () => {});
    el.querySelector('#csHis').onclick = () => { closeSheet(); $('avatarFile').click(); };
    el.querySelector('#csMine').onclick = () => { closeSheet(); $('herAvatarFile').click(); };
    el.querySelector('#csName').onclick = () => herNameSheet();
    el.querySelector('#csHonor').onclick = () => honorSheet();
    honorRows(el);   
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


function voices(){
  if (!('speechSynthesis' in window)) return [];
  const all = speechSynthesis.getVoices().filter(v => /^zh|^en/i.test(v.lang));
  return all.filter(v => /^zh/i.test(v.lang)).concat(all.filter(v => !/^zh/i.test(v.lang)));
}


const VOICE = window.ModuVoice;



function voiceOffered(){ return !!(VOICE && VOICE.offered && VOICE.offered(S.card || null, M.params ? M.params.get() : null)) || !!(typeof voiceNow === 'function' && voiceNow()); }
function voiceApproved(){ return VOICE && VOICE.approved ? VOICE.approved(S.card || null, M.params ? M.params.get() : null) : null; }



const VOICE_TILE_ALL = true;
function voiceTileShown(){ return voiceOffered() || DEV || (VOICE_TILE_ALL && !!window.ModuVoiceWire); }
function showVoice(){
  const on = voiceOffered();
  for (const el of [$('voiceBtn'), $('voiceSwitch2'), $('callMic'), $('callSpk')]) if (el) el.style.display = on ? '' : 'none';
  
  
  if (!on && DEV) for (const el of [$('callMic'), $('callSpk')]) if (el) el.style.display = '';
  const tile = document.querySelector('#s-home .app[data-go="voice"]'), shown = voiceTileShown();
  if (tile) tile.style.display = shown ? '' : 'none';
  if (!shown && current === 'voice') go('home');
  if (typeof vbSync === 'function') vbSync();   
}
M.on(ev => { if (ev === 'loaded' || ev === 'params') showVoice(); });
showVoice();


$('faceLink').onclick = () => {
  const a = voiceApproved(), v = a && look.voice && (!a.engine || a.engine === 'browser') ? hisVoice('') : null;
  $('faceLink').href = '../face/index.html' + (v && v.name ? '?voice=on&vname=' + encodeURIComponent(v.name) : '');
};
function hisVoice(t){ const a = voiceApproved(), n = typeof voiceNow === 'function' ? voiceNow() : null, mine = n && n.mode === 'phone' && n.by === 'her' ? n.name : ''; return VOICE ? VOICE.pick(('speechSynthesis' in window) ? speechSynthesis.getVoices() : [], { lang: (a && a.lang) || VOICE.langOf(t), name: look.voiceName || mine || (a && a.name) || '' }) : null; }
let toldNoMale = false;





const edgeOn = () => DEV && qs.get('tts') === 'edge';
const EDGE_ZH = 'zh-CN-YunxiNeural', EDGE_EN = 'en-US-BrianNeural';
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
let edgeAudio = null, edgeFailed = false, edgeTold = false, edgeTurn = 0, edgeErrors = 0, edgeEnd = null;

function edgeUnlock(){ if (!edgeOn() || edgeFailed) return; edgeEndNow(); edgeTurn++; try { edgeAudio = edgeAudio || new Audio(); edgeAudio.src = SILENT_WAV; edgeAudio.play().catch(() => {}); } catch {} }

const edgeEndNow = () => { const e = edgeEnd; edgeEnd = null; if (e) e(); };
function edgeStop(){ edgeEndNow(); edgeTurn++; if (edgeAudio) try { edgeAudio.pause(); edgeAudio.removeAttribute('src'); edgeAudio.load(); } catch {} }
const edgeRate = () => { const r = Math.round(((Number(look.rate) || 1) - 1) * 100); return (r < 0 ? '' : '+') + Math.max(-50, Math.min(50, r)) + '%'; };
function edgeSpeak(t, cb){
  edgeEndNow();   
  const text = plain(t).slice(0, 500), turn = ++edgeTurn;
  const voice = /[㐀-鿿]/.test(text) ? EDGE_ZH : EDGE_EN;
  const a = edgeAudio = edgeAudio || new Audio();
  let started = false, over = false;
  const live = () => !over && turn === edgeTurn;
  const end = ok => { if (!live()) return; over = true; if (cb.end) cb.end(ok); };
  
  const fail = forGood => {
    if (!live()) return;
    if (started) return end(true);
    over = true; edgeStop();
    if (forGood && ++edgeErrors >= 3) edgeFailed = true;
    if (!edgeTold) { edgeTold = true; toast(T('call.voice.edge.fail')); }
    speak(t, Object.assign({}, cb, { device: true }));
  };
  a.onplaying = () => { if (!live() || started) return; started = true; if (cb.start) cb.start(); };
  a.onended = () => { edgeErrors = 0; end(started); };
  edgeEnd = () => end(true);   
  a.onerror = () => { if (a.getAttribute('src') && a.src !== SILENT_WAV) fail(true); };
  a.src = '/tts?' + new URLSearchParams({ v: voice, t: text, r: edgeRate() });
  
  a.play().catch(e => { if (e && e.name === 'NotAllowedError') fail(false); });
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  
  setTimeout(() => { if (!started) fail(false); }, 10000);
}


function speak(t, cb = {}, waited){
  
  
  if (!cb.device && !waited && typeof voiceNow === 'function'){ const n = voiceNow(); if (n && n.mode === 'service') { if (cb.from && !svcMayRead(cb.from, cb.fresh)) { svcLockedHint(cb.from, cb.fresh); if (cb.end) cb.end(false); return; } return svcSpeak(t, Object.assign({ whole: !!cb.from }, cb), n); } }
  if (cb.trial && !cb.device && edgeOn() && !edgeFailed && !voiceApproved()) return edgeSpeak(t, cb);
  
  if (cb.end && !cb.once) { const e = cb.end; let done = false; cb = Object.assign({}, cb, { once: true, end: ok => { if (!done) { done = true; e(ok); } } }); }
  if (!('speechSynthesis' in window) || !(voiceOffered() || (cb.trial && DEV))) { if (cb.end) cb.end(false); return; }
  
  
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
  
  if (cb.end) setTimeout(() => { if (!started) { speechSynthesis.cancel(); cb.end(false); } }, 3000);
}
const RATES = () => [['0.8', T('voice.rate.slow')], ['1', T('voice.rate.normal')], ['1.25', T('voice.rate.fast')]];
function renderVoice(){
  $('voiceSw').classList.toggle('on', !!look.voice);
  const vs = voices(), dflt = hisVoice('你好');
  const chosen = look.voiceName && vs.some(v => v.name === look.voiceName) ? look.voiceName : dflt ? dflt.name : '';
  $('voicePick').innerHTML = vs.length ? (chosen ? '' : `<option value="" selected>${esc(T('voice.nomale'))}</option>`) + vs.map(v => `<option ${v.name === chosen ? 'selected' : ''}>${esc(v.name)}</option>`).join('') : `<option>${esc(T('voice.voice.default'))}</option>`;
  $('vRate').textContent = (RATES().find(r => Number(r[0]) === Number(look.rate)) || RATES()[1])[1] + ' ›';
  
  
  
  const n = typeof voiceNow === 'function' ? voiceNow() : null, svc = !!(n && n.mode === 'service');
  for (const el of [$('voicePick') && $('voicePick').closest('.opt'), document.querySelector('#s-voice [data-pick="rate"]')]) if (el) el.hidden = svc || (!DEV && !(n && n.mode === 'phone'));
  if (typeof renderVoiceSvc === 'function') renderVoiceSvc();
  if (typeof renderVoiceBubble === 'function') renderVoiceBubble();   
  
  if (typeof voiceMineSure === 'function' && !voiceMineRec()) voiceMineSure();
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { if (current === 'voice') renderVoice(); };

$('voiceSwitch').onclick = () => { look.voice = !look.voice; saveLook(); if (look.voice && typeof svcUnlock === 'function') svcUnlock(); else if (typeof svcStop === 'function') svcStop(); renderVoice(); };
$('voicePick').onchange = () => { look.voiceName = $('voicePick').value; saveLook(); };


$('voiceTry').onclick = () => {
  if (typeof svcUnlock === 'function') svcUnlock();
  const last = lastHis();
  const t = last ? hisParts(last).filter(p => p.kind === 'say').map(p => p.text).join('\n') : T('voice.try.default');
  const n = typeof voiceNow === 'function' ? voiceNow() : null;
  if (n && n.mode === 'service' && !voiceWords(t)) { toast(T('voice.err.empty', { name: S.name || T('photo.him') })); return; }
  speak(t || T('voice.try.default'));
};




let memSort = 'time'; try { if (localStorage.getItem('modu-memory-sort') === 'kind') memSort = 'kind'; } catch {}
const memOpen = new Map();   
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


let memWaitSeq = 0;   
async function renderWaiting(box, src, name){
  if (typeof src.waiting !== 'function') return;   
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
if (M.memorySource && M.memorySource.own) M.memorySource.own.useSettings(() => settings);   
function renderMemory(){
  const box = $('mem'), all = S.memory, q = $('memSearch').value.trim().toLowerCase();
  box.innerHTML = '';
  if (M.memorySource && M.memorySource.outside){ $('memTools').hidden = true; renderOutsideMemory(box); return; }
  renderFail(box);
  renderJob();   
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
  
  const mm = el.querySelector('#mMeaning');
  if (mm) mm.onclick = () => { const m = settings.meaning || {}; sheet(`<h3>${esc(T('memory.meaning'))}</h3><p>${esc(T('memory.meaning.sub', { name: S.name || 'TA' }))}</p><input id="mmEnd" placeholder="${esc(T('memory.meaning.endpoint'))}"><input id="mmModel" placeholder="${esc(T('memory.meaning.model'))}"><input id="mmKey" type="password" autocomplete="off" placeholder="${esc(T('memory.meaning.key'))}"><button class="btn" id="mmOn"></button><button class="btn2" id="mmForget">${esc(T('memory.meaning.forget'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el3 => {
    $('mmEnd').value = m.endpoint || ''; $('mmModel').value = m.model || ''; $('mmKey').value = m.key || '';
    $('mmOn').textContent = T(m.on ? 'memory.meaning.off' : 'memory.meaning.on');
    $('mmOn').onclick = () => { settings.meaning = { on: !m.on, endpoint: $('mmEnd').value.trim(), model: $('mmModel').value.trim(), key: $('mmKey').value.trim() }; persist(); closeSheet(); toast(T('memory.meaning.saved')); };
    $('mmForget').onclick = async () => { await M.memorySource.own.forgetVectors(); closeSheet(); toast(T('memory.meaning.forgot')); };
  }); };
});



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
  if (memJob) return;   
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


const MOOD_LABEL = e => T('mood.' + (STICKERS[e] ? e : 'neutral'));
function moodChip(el, e){ const em = moodEmoji(e); el.innerHTML = (em ? `<span class="emoji">${esc(em)}</span>` : em === '' ? '' : `<svg class="ic"><use href="#${STICKERS[e] || 'm-neutral'}"/></svg>`) + esc(MOOD_LABEL(e)); }
function lastMood(){ const m = lastHis(); return (m && m.extra && m.extra.modu_emotion) || 'neutral'; }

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



let vrmCache;
async function vrmSource(){
  if (vrmCache !== undefined) return vrmCache;
  const own = await M.bodyModel();
  if (own) return vrmCache = { name: own.name, url: URL.createObjectURL(own.blob) };
  
  const want = qs.get('vrm') || (DEV && /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? '../samples/face.vrm' : '');
  if (want) try { const r = await fetch(want, { method:'HEAD' }); if (r.ok) return vrmCache = { name: want.split('/').pop(), url: want }; } catch {}
  return vrmCache = null;
}









let call = null, callKindNext = 'video';
const callApp = () => { const a = A.get('call'); return a && a.status === 'ready' && typeof a.live === 'function' ? a : null; };
async function callFor(id){
  
  if (window.ModuVoiceWire && ModuVoiceWire.ready() && typeof svcUnlock === 'function') svcUnlock();
  if (current.startsWith('app:')) { const ending = closeApp(current.slice(4)); current = ''; await ending; }
  let ok = false;
  try { ok = await M.openContact(id); } catch {}
  if (!ok) { toast(T('import.toast.notopened')); if (!current) go('home'); return; }
  go('call');
}

function callVoice(){ callKindNext = 'voice'; go('call'); }



const callVoiceOn = () => call ? call.spk : !!voiceNow();
function callShowVoice(){
  const on = callVoiceOn();
  $('callSpk').classList.toggle('on', on); $('callSpkIcon').setAttribute('href', on ? '#i-sound' : '#i-mute');
}


function ringTone(){
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return () => {};
  let ac = null, timer = null, stopped = false;
  try { ac = new AC(); if (ac.state === 'suspended' && ac.resume) ac.resume().catch(() => {}); } catch { return () => {}; }
  const note = (f, at, d) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.08, at + 0.04); g.gain.exponentialRampToValueAtTime(0.0008, at + d);
    o.start(at); o.stop(at + d + 0.05);
  };
  const ring = () => { if (stopped) return; try { const t = ac.currentTime + 0.05; note(660, t, 0.5); note(880, t + 0.32, 0.7); } catch {} };
  ring(); timer = setInterval(ring, 2600);
  
  return () => { if (stopped) return; stopped = true; clearInterval(timer); setTimeout(() => { try { if (ac.state !== 'closed') ac.close().catch(() => {}); } catch {} }, 900); };
}

function primeSpeech(){ edgeUnlock(); try { if ('speechSynthesis' in window && window.SpeechSynthesisUtterance){ const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch {} }
const CALL_RING_MS = () => 2200 + Math.floor(Math.random() * 1600);
function startCall(){
  setAvatars(); renderPresence(); showVoice();
  if (call) return;
  const kind = callKindNext === 'voice' ? 'voice' : 'video'; callKindNext = 'video';
  const vn = voiceNow();
  const c = call = { kind, spk: !!vn, t0: 0, face: null, timer: null, ring: null, ringStop: () => {}, ended: false, live: null, voiceNoted: false };
  
  vlogBegin('call'); $('callLog').hidden = !vlogs.call;
  vlogAdd('call', 'call.start', { kind, voice: vn ? vn.mode : 'none', visibility: document.visibilityState });
  
  if (vlogs.call) { try { if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: 'microphone' }).then(s => vlogAdd('call', 'mic.permission', { state: s && s.state }), e => vlogAdd('call', 'mic.permission', { state: 'unknown', name: e && e.name })); else vlogAdd('call', 'mic.permission', { state: 'unknown', api: false }); } catch (e) { vlogAdd('call', 'mic.permission', { state: 'unknown', name: e && e.name }); } }
  const scr = $('s-call'); scr.dataset.kind = kind; scr.dataset.state = 'ring';
  $('caption').textContent = ''; $('callForm').hidden = true; $('callKeys').classList.remove('on');
  callShowVoice();
  
  if (callVoiceOn()) { if (vn && vn.mode === 'service') svcUnlock(); else primeSpeech(); }
  moodChip($('callMood'), lastMood()); $('noface').dataset.mood = lastMood(); $('noface').dataset.phase = 'idle'; $('noface').classList.remove('talk');
  $('callTime').textContent = T('call.ringing');
  $('vrmHost').innerHTML = ''; $('noface').hidden = false; $('nofaceNote').textContent = ''; $('noface').classList.toggle('full', callFull && kind === 'video');
  c.ringStop = ringTone();
  c.ring = setTimeout(() => connectCall(c), CALL_RING_MS());
}

async function connectCall(c){
  if (c.ended || call !== c) return;
  c.ringStop(); c.ring = null; c.t0 = Date.now();
  $('s-call').dataset.state = 'live';
  const ca = callApp();
  if (ca) try { c.live = ca.live(Object.assign(appCtx(), { kind: c.kind, session: { begin: o => newSession('call', o, 'call:live') } })); } catch(e){ console.error('call:', e); }
  c.timer = setInterval(() => { const s = Math.floor((Date.now() - c.t0) / 1000); $('callTime').textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; }, 1000);
  $('callTime').textContent = '00:00';
  if (c.kind !== 'video') return;
  const who = Object.freeze({ id: M.currentId || '', name: S.name || '', avatar: S.avatarURL || '', mood: lastMood(), kind: 'video' });
  const got = window.ModuFaces ? await window.ModuFaces.mountFirst($('vrmHost'), who, () => c.ended || call !== c) : null;
  if (c.ended || call !== c) { if (got) got.handle.dispose(); return; }
  if (got) { c.face = got.handle; c.face.setEmotion(lastMood()); $('noface').hidden = true; return; }
  
  $('nofaceNote').textContent = DEV ? T(callVrmFailed ? 'call.noface.fail' : 'call.noface') : '';
}

let callVrmFailed = false;


if (DEV && window.ModuFaces && /^(deno|xiaolang)$/.test(qs.get('face') || '')) { const s = document.createElement('script'); s.src = 'faces-test.js'; document.head.appendChild(s); }
if (window.ModuFaces) window.ModuFaces.add({
  id: 'vrm',
  async can(){ callVrmFailed = false; return !!(await vrmSource()); },
  async mount(host){
    const src = await vrmSource(); if (!src) return null;
    try { const AV = await import('./avatar.js'); return await AV.mount(host, src.url); }
    catch(e){ callVrmFailed = true; throw e; }
  },
}, { last: true });
function endCall(){
  if (!call) return;
  vlogAdd('call', 'call.end');
  call.ended = true; clearInterval(call.timer); clearTimeout(call.ring); call.ringStop();
  call.held = null; call.waiting = [];
  edgeStop(); svcStop();   
  if (call.face) call.face.dispose();
  if (call.live) { const l = call.live; Promise.resolve().then(() => l.end()).catch(e => console.error(e)); }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  micEnd(recGen);
  if (!micClosing) micSession('off');   
  $('vrmHost').innerHTML = ''; $('noface').classList.remove('talk'); $('s-call').dataset.state = 'ring'; call = null;
}

function callHears(m){
  if (m.is_user || !call) return;
  const e = (m.extra && m.extra.modu_emotion) || 'neutral';
  moodChip($('callMood'), e); $('noface').dataset.mood = e;
  if (call.face) call.face.setEmotion(e);
  
  
  
  
  const line = hisLine(window.ModuStickers ? ModuStickers.strip(m.mes) : m.mes);
  const said = (M.photoTags ? M.photoTags(line, '').text : line).trim();
  $('caption').textContent = said ? plain(said) : '';
  const talk = on => { if (call && call.face) call.face.setTalking(on); $('noface').classList.toggle('talk', on); };
  const timed = () => { talk(true); setTimeout(() => talk(false), Math.min(12000, 1500 + plain(said).length * 120)); };
  if (!said) return;
  
  
  const c = call, vn = voiceNow(), end = ok => { if (ok) talk(false); else timed(); };
  const out = () => {
    if (call !== c || c.ended) return;
    
    
    if (rec) { c.held = out; return; }
    if (micClosing) { micReleased().then(out); return; }
    try { if (navigator.audioSession) { const ty = navigator.audioSession.type; vlogAdd('call', 'audioSession.read', { session: ty }); if (ty === MIC_SESSION.rec) micSession('play'); } } catch {}
    vlogAdd('call', 'his.voice', { via: callVoiceOn() && vn ? vn.mode : 'none', len: said.length });
    if (callVoiceOn() && vn && vn.mode === 'service') svcSpeak(said, { start: () => talk(true), end, call: true }, vn);
    else if (callVoiceOn() && vn) speak(said, { trial: !!vn.dev, start: () => talk(true), end });
    else timed();
  };
  
  
  vlogAdd('call', 'his.answer', { len: said.length, listening: !!rec, closing: !!micClosing });
  if (rec) { c.held = out; return; }
  
  micReleased().then(out);
}



function callUnsent(err){
  const why = err && err.code ? errWords(err) : '';
  return T('chat.unsent') + (why ? '：' + why : '') + (DEV && err && err.message && err.message !== why ? ' ' + err.message : '');
}
async function callSay(text){
  const c = call; if (!c) return;
  
  if (c.ended || $('s-call').dataset.state !== 'live') return;
  if (!text) return;
  
  
  if (busy) { (c.waiting = c.waiting || []).push(text); if (c.waiting.length === 1) callSayLater(c); return; }
  if (!c.live) return say(text);
  
  if (busy) { (c.waiting = c.waiting || []).push(text); if (c.waiting.length === 1) callSayLater(c); return; }
  busy = true;
  try { const r = await c.live.say(text); if (call === c && r && r.text) callHears({ is_user:false, mes: r.text, extra:{ modu_emotion: r.mood || 'neutral' } }); }
  catch(err){ if (call === c) $('caption').textContent = callUnsent(err); }
  finally { busy = false; showTyping(false); }
}
async function callSayLater(c){
  for (let i = 0; busy && i < 600 && call === c && !c.ended; i++) await new Promise(r => setTimeout(r, 200));
  const t = (c.waiting || []).join('\n'); c.waiting = [];
  if (t && call === c && !c.ended) callSay(t);
}
const callLive = () => call && !call.ended && $('s-call').dataset.state === 'live';
$('callEnd').onclick = () => go('chat');

let callFull = false;
$('noface').onclick = () => { if (!call || call.kind !== 'video' || !callLive()) return; callFull = !callFull; $('noface').classList.toggle('full', callFull); };
$('callVoiceBtn').onclick = () => callVoice();
$('callSpk').onclick = () => {
  if (!call) return;
  call.spk = !call.spk;
  const vn = voiceNow();
  if (call.spk) { if (vn && vn.mode === 'service') svcUnlock(); else primeSpeech(); }
  callShowVoice();
  if (!callVoiceOn()) { if ('speechSynthesis' in window) speechSynthesis.cancel(); edgeStop(); svcStop(); }
};
$('callKeys').onclick = () => { if (!callLive()) return; const on = $('callForm').hidden; $('callForm').hidden = !on; $('callKeys').classList.toggle('on', on); if (on) $('callText').focus(); };
$('callForm').onsubmit = e => { e.preventDefault(); const t = $('callText').value.trim(); if (call && callVoiceOn()) svcTapOpen(!t); if (!t) return; $('callText').value = ''; $('caption').textContent = ''; callSay(t); };






const CALL_NO_REPLAY = '#callEnd, #callMic, #callSpk, #callForm';

$('s-call').addEventListener('click', e => { if (!call || !callVoiceOn()) return; const t = e.target, on = s => t && t.closest && t.closest(s); if (on('#callMic') || on('#callLog')) return; svcTapOpen(!on(CALL_NO_REPLAY)); }, true);
$('callLog').onclick = () => vlogCallSheet();







let rec = null, recGen = 0, recDog = null, recCap = null, recStop = null;
const MIC_DEAF_MS = 10000, MIC_LONG_MS = 30000, MIC_STOP_MS = 2000, MIC_MAX_MS = 60000;








const MIC_RELEASE_MS = 1500;
let micClosing = null;
function micReleased(){ return micClosing ? micClosing.p : Promise.resolve(); }



const MIC_SESSION = { rec: 'play-and-record', play: 'playback', off: 'auto' };
function micSession(mode){ try { const a = navigator.audioSession; vlogAdd('call', 'audioSession.set', a && 'type' in a ? { from: a.type, to: MIC_SESSION[mode] } : { exists: false }); if (a && 'type' in a && a.type !== MIC_SESSION[mode]) a.type = MIC_SESSION[mode]; } catch (e) { vlogAdd('call', 'audioSession.set.threw', { name: e && e.name }); } }
function micLetClose(r, started){
  let done = null;
  const me = { p: new Promise(res => { done = res; }) };
  const t0 = performance.now();
  
  const fin = by => { clearTimeout(t); vlogAdd('call', 'mic.closed', { by: by || 'timeout', started, ms: Math.round(performance.now() - t0) }); try { r.onend = r.onerror = null; } catch {} if (micClosing === me) { micClosing = null; if (!rec) micSession(call && !call.ended ? 'play' : 'off'); } done(); };
  const t = setTimeout(() => fin(started ? 'timeout' : 'not started'), started ? MIC_RELEASE_MS : 0);
  micClosing = me;
  if (started) try { r.onend = () => fin('its end'); r.onerror = () => {}; } catch {}
}
function micEnd(gen, why){
  if (gen !== recGen) return;
  recGen++; clearTimeout(recDog); recDog = null; clearTimeout(recCap); recCap = null; recStop = null;
  const r = rec; rec = null;
  if (r) { for (const k of ['onresult', 'onerror', 'onend', 'onstart', 'onaudiostart', 'onspeechstart', 'onnomatch']) try { r[k] = null; } catch {} micLetClose(r, !!r.__started && !r.__ended); vlogAdd('call', r.abort ? 'sr.abort() called' : 'sr.stop() called', { listen: gen, why: why || '' }); try { if (r.abort) r.abort(); else r.stop(); } catch (e) { vlogAdd('call', 'sr.abort() threw', { name: e && e.name, message: e && e.message }); } }
  $('callMic').classList.remove('on');
  if ($('caption').textContent === T('call.listening')) $('caption').textContent = '';
  if (why) toast(T(why));
  
  const c = call, h = c && !c.ended ? c.held : null; if (c) c.held = null;
  if (h) micReleased().then(() => { if (call === c && !c.ended) h(); });
}

function callQuiet(){
  edgeStop(); svcStop(); if ('speechSynthesis' in window) speechSynthesis.cancel();
  try { if (navigator.mediaSession) navigator.mediaSession.playbackState = 'none'; } catch {}
}
$('callMic').onclick = () => {
  if (!callLive()) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast(T('call.mic.none')); $('callForm').hidden = false; $('callKeys').classList.add('on'); return; }
  if (rec) { if (recStop) recStop(); return; }
  callQuiet();   
  if (call) call.held = null;
  
  const gen = ++recGen, r = rec = new SR(); r.lang = 'zh-CN'; r.interimResults = true; r.maxAlternatives = 5;
  const mine = f => ev => { if (gen === recGen && rec === r) f(ev); };
  
  let said = '', stopping = false;
  
  
  const dog = ms => { if (stopping) return; clearTimeout(recDog); recDog = setTimeout(() => { if (said.trim()) finish(said); else micEnd(gen, 'call.mic.deaf'); }, ms); };
  
  const finish = (t, why) => {
    if (gen !== recGen) return;
    t = String(t || '').trim(); $('caption').textContent = '';
    if (t && call) call.held = null;
    micEnd(gen, why);
    if (t) callSay(t);
  };
  recStop = () => {
    if (stopping) return;   
    stopping = true; clearTimeout(recDog); clearTimeout(recCap); recCap = null;   
    vlogAdd('call', 'sr.stop() called', { listen: gen, by: 'her tap' });
    try { r.stop(); } catch (e) { vlogAdd('call', 'sr.stop() threw', { name: e && e.name, message: e && e.message }); }
    recDog = setTimeout(() => finish(said), MIC_STOP_MS);
  };
  
  
  const his = VOICE ? VOICE.names(S.card, S.name) : [];
  try { if (window.SpeechRecognitionPhrase && 'phrases' in r) r.phrases = his.map(n => new SpeechRecognitionPhrase(n, 5)); } catch {}
  const heard = x => { const alts = Array.from({ length: x.length }, (_, i) => x[i].transcript); return VOICE ? VOICE.fixHeard(alts[0], his, alts).text : alts[0]; };
  $('callMic').classList.add('on'); $('caption').textContent = T('call.listening');
  dog(MIC_DEAF_MS);
  recCap = setTimeout(() => finish('', 'call.mic.long'), MIC_MAX_MS);   
  r.onspeechstart = mine(() => dog(MIC_LONG_MS));
  r.onresult = mine(ev => {
    dog(MIC_LONG_MS);
    const x = ev.results[ev.results.length - 1]; said = heard(x); $('caption').textContent = said;
    if (x.isFinal) finish(said);   
  });
  r.onerror = mine(ev => { const e = ev && ev.error; if (stopping && e === 'aborted') { finish(said); return; } micEnd(gen, e === 'aborted' ? '' : e === 'not-allowed' || e === 'service-not-allowed' ? 'call.mic.denied' : e === 'no-speech' ? 'call.mic.deaf' : 'call.mic.fail'); });
  
  
  r.onend = mine(() => { r.__ended = true; if (stopping || said.trim()) finish(said); else micEnd(gen, 'call.mic.deaf'); });
  r.onnomatch = mine(() => { if (!said.trim()) micEnd(gen, 'call.mic.fail'); });
  vlogRecognizer(r, gen);
  vlogAdd('call', 'sr.new', { listen: gen, ctor: window.SpeechRecognition ? 'SpeechRecognition' : 'webkitSpeechRecognition', lang: r.lang, continuous: r.continuous, interimResults: r.interimResults, visibility: document.visibilityState });
  micSession('rec');
  vlogAdd('call', 'sr.start() called', { listen: gen, tapActive: navigator.userActivation ? navigator.userActivation.isActive : 'unknown' });
  try { r.start(); r.__started = true; } catch (e) { vlogAdd('call', 'sr.start() threw', { listen: gen, name: e && e.name, message: e && e.message }); micEnd(gen, 'call.mic.fail'); }
};

const NIGHT = () => [['auto', T('beauty.night.auto')], ['on', T('beauty.night.on')], ['off', T('beauty.night.off')]];

const STICKER = () => [['line', T('beauty.sticker.line')], ['kaomoji', T('beauty.sticker.kaomoji')], ['both', T('beauty.sticker.both')]];
const WALL = () => [['', T('beauty.wall.default')], ['room', T('beauty.wall.room')], ['photo', T('beauty.wall.photo')]];
const PRON = () => [['he/him', T('settings.pronoun.he')], ['she/her', T('settings.pronoun.she')], ['they/them', T('settings.pronoun.they')]];
const label = (list, v) => (list.find(x => x[0] === v) || list[0])[1];
function applyLook(){
  const r = document.documentElement;
  partNorm();   
  if (!SKINS.includes(look.skin)) look.skin = 'rouguang';
  const href = `skins/${look.skin}.css`; if ($('skin').getAttribute('href') !== href) $('skin').setAttribute('href', href);
  r.dataset.skin = look.skin; r.dataset.night = look.night; r.dataset.bubble = look.bubble; r.dataset.font = look.font;
  r.dataset.wall = look.wall === 'room' ? 'room' : look.wall ? 'photo' : '';
  $('wpImg').style.backgroundImage = look.wall && look.wall !== 'room' ? `url("${look.wall}")` : '';
  
  
  const cb = typeof look.chatBg === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(look.chatBg) ? look.chatBg : '';
  $('s-chat').classList.toggle('chatbg', !!cb); $('s-chat').style.setProperty('--chatbg', cb ? `url("${cb}")` : 'none');
  
  $('tcDay').content = look.night === 'on' ? '#262628' : '#f6f3ee'; $('tcNight').content = look.night === 'off' ? '#f6f3ee' : '#262628';
  
  wearParts();
}
function renderBeauty(){
  setAvatars();
  
  const packOnNow = PK && packCssOn();
  
  
  
  const strip = $('looks'), kept = [...strip.querySelectorAll('[data-pack]')], x = strip.scrollLeft;
  strip.innerHTML = SKINS.map(s => `<button class="look ${s === look.skin && !look.style && !packOnNow ? 'on' : ''}" data-skin="${s}"><div class="shot" style="background-image:url('skins/${s}.webp')"></div><span>${esc(T('beauty.skin.' + s))}</span></button>`).join('')
    + partStyleTiles(packOnNow);   
  for (const n of kept){ n.classList.remove('on'); strip.appendChild(n); }
  strip.scrollLeft = x;
  
  
  
  $('looks').querySelectorAll('[data-skin]').forEach(b => b.onclick = async () => {
    if (PK && packCssOn() && await packOff()){
      if (b.dataset.skin !== look.skin){ look.skin = b.dataset.skin; saveLook(); }
      renderBeauty();
      return toast(T('beauty.packs.back.done', { name: T('beauty.skin.' + look.skin) }));
    }
    const name = T('beauty.skin.' + b.dataset.skin), uc = L.userCSS();
    if (b.dataset.skin === look.skin && !look.style) return toast(T('beauty.skin.already', { name }));
    look.skin = b.dataset.skin; look.style = ''; saveLook(); renderBeauty();
    toast(T(uc.on && uc.css.trim() ? 'beauty.skin.done.css' : 'beauty.skin.done', { name }));
  });
  partStyleWire();
  packTiles();
  renderParts();
  $('vNight').textContent = label(NIGHT(), look.night) + ' ›';
  $('vWall').textContent = (look.wall && look.wall !== 'room' ? T('beauty.wall.custom') : label(WALL(), look.wall)) + ' ›';
  $('vSticker').textContent = label(STICKER(), look.sticker) + ' ›';
  $('actSw').classList.toggle('on', look.actions !== 'off');
  const uc = L.userCSS();
  $('vCss').textContent = T(!uc.css.trim() ? 'beauty.css.none' : uc.on ? 'beauty.css.on' : 'beauty.css.off') + ' ›';
  renderLooks();
}
$('actSwitch').onclick = () => { look.actions = look.actions === 'off' ? 'on' : 'off'; saveLook(); renderBeauty(); };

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
    
    let pack = null; if (PK) { try { pack = (await PK.installed()).find(r => r.look === s.id) || null; } catch {} }
    sheet(`<h3>${esc(s.name || T('beauty.saved.unnamed'))}</h3><p>${esc(T('beauty.saved.when', { from: md(new Date(s.at)) + ' ' + hm(new Date(s.at)) }))}</p>
      <button class="btn" id="lookUse">${esc(T('beauty.saved.use'))}</button>
      ${PK ? `<button class="btn2" id="lookExport">${esc(T('beauty.pack.export'))}</button>` : ''}${pack ? `<button class="btn2" id="lookUnpack">${esc(T('beauty.pack.remove'))}</button>` : ''}
      <button class="btn2" id="lookRename">${esc(T('beauty.saved.rename'))}</button><button class="btn2" id="lookDel">${esc(T('delete'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
      el.querySelector('#lookUse').onclick = async () => {
        closeSheet();
        
        const w = PK && packWornNow();
        if (w && w.before === s.id){ try { await PK.setOn(w.id, false, packOpts({ current: {} })); } catch {} packWornSet(null); }
        
        
        else if (PK && s.cssPack && s.cssOn !== false){
          
          const r = packOfCss({ css: s.css || '', packId: s.packId || '' }, await packRecs());
          const free = !!(r && (packOurs(r.item) || packTrusted(r.item)));
          if (r || !free) return packUseOnTrial(s, r, !free);
        }
        const f = L.useLookSnapshot(s.id); if (f) { Object.assign(look, f); saveLook(); renderBeauty(); toast(T('beauty.saved.used')); }
      };
      const ex = el.querySelector('#lookExport'); if (ex) ex.onclick = () => packExportSheet(s);
      
      const un = el.querySelector('#lookUnpack'); if (un) un.onclick = async () => {
        closeSheet();
        if (!(await packGoneOk(pack))) return;   
        const was = packWorn(pack) && await packOff(); const r = await PK.remove(pack.item.id, packOpts(was ? { current: {} } : {}));
        packTrust(pack.item, false);   
        renderBeauty(); toast(T(was || r.restored ? 'beauty.pack.removed' : 'beauty.pack.removed.kept'));
      };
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

const L = window.ModuLook;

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
    el.querySelector('#cssApply').onclick = () => { const t = el.querySelector('#cssBox').value; closeSheet(); if (!t.trim()) { L.setUserCSS(''); toast(T('beauty.css.cleared')); } else cssToast(L.setUserCSS(t, { pack: uc.pack && t.replace(/\r\n?/g, '\n') === uc.css.replace(/\r\n?/g, '\n') })); renderBeauty(); };   
    const oo = el.querySelector('#cssOnOff'); if (oo) oo.onclick = () => { closeSheet(); const r = L.setUserCSSOn(!uc.on); if (uc.on) toast(T('beauty.css.off')); else cssToast(r); renderBeauty(); };
    const cl = el.querySelector('#cssClear'); if (cl) cl.onclick = () => { closeSheet(); L.setUserCSS(''); toast(T('beauty.css.cleared')); renderBeauty(); };
  });
};

$('briefBtn').onclick = async () => {
  const text = L.brief(T);
  try { await navigator.clipboard.writeText(text); toast(T('beauty.css.brief.done')); return; } catch {}
  
  sheet(`<h3>${esc(T('beauty.css.brief'))}</h3><p>${esc(T('beauty.css.brief.fail'))}</p><textarea rows="10" readonly style="font-size:16px">${esc(text)}</textarea><button class="btn2" data-close>${esc(T('ok'))}</button>`,
    el => { const ta = el.querySelector('textarea'); ta.focus(); ta.select(); });
};
function pick(k){
  if (k === 'night') return choose(T('beauty.night'), NIGHT(), look.night, v => { look.night = v; saveLook(); renderBeauty(); });
  if (k === 'sticker') return choose(T('beauty.sticker'), STICKER(), look.sticker, v => { look.sticker = v; saveLook(); renderBeauty(); });
  if (k === 'wall') return choose(T('beauty.wall'), WALL(), look.wall && look.wall !== 'room' ? 'photo' : look.wall, v => { if (v === 'photo') $('wallFile').click(); else { look.wall = v; saveLook(); renderBeauty(); } });
  if (k === 'rate') return choose(T('voice.rate'), RATES(), String(look.rate), v => { look.rate = Number(v); saveLook(); renderVoice(); });
  if (k === 'pronoun') return choose(T('settings.pronoun'), PRON(), M.pronouns().raw || 'he/him', async v => { await M.setPronouns(v); renderSettings(); });
}
$('pickAvatar').onclick = () => $('avatarFile').click();
$('avatarFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { await M.setAvatar(f); renderBeauty(); toast(T('beauty.avatar.done')); } };
$('wallFile').onchange = e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  
  const img = new Image(); img.onload = () => {
    const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    look.wall = c.toDataURL('image/jpeg', .82); saveLook(); renderBeauty(); URL.revokeObjectURL(img.src);
  }; img.src = URL.createObjectURL(f);
};





const packLang = m => (m && (m.zh || m.en || Object.values(m)[0])) || '';
const packNow = () => { const o = {}; for (const k of L.LOOK_FIELDS) o[k] = look[k]; return o; };

const packModu = () => { const m = document.querySelector('meta[name="modu-version"]'); return m ? m.content : ''; };

function packWear(f){ Object.assign(look, f); saveLook(); renderBeauty(); }

function packShrink(src){
  return new Promise(res => { const img = new Image(); img.onload = () => {
    const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    res(c.toDataURL('image/jpeg', .82)); }; img.onerror = () => res(''); img.src = src; });
}
const packOpts = extra => Object.assign({ lookApi: L, modu: packModu(), current: packNow(), apply: packWear, fit: packShrink, beforeName: T('beauty.pack.before') }, extra || {});

{ const soon = document.querySelector('#s-beauty [data-soon="pack"]'); if (PK && soon) soon.style.display = 'none'; }
function packPick(){
  
  const inp = document.createElement('input'); inp.type = 'file'; inp.hidden = true;
  inp.onchange = () => { const f = inp.files && inp.files[0]; inp.remove(); if (f) packIn(f); };
  document.body.appendChild(inp); inp.click();
}

const packWhy = k => ('beauty.pack.bad.' + k) in WORDS ? T('beauty.pack.bad.' + k) : T('beauty.pack.bad.other');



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
    
    
    
    apply: async (item, opts) => {
      const c = PK.check(item, { modu: packModu() });
      if (!c.ok) throw Object.assign(new Error(packWhy(c.why[0])), { code: c.why[0] });
      const how = opts && opts.how, name = packLang(item.title);
      const r = how && how.seen === true ? await packDirect(item, how.wear !== false, how.from) : await packAsk(item, c);
      if (!r.installed) throw Object.assign(new Error(r.said || T('beauty.pack.notnow')), { code: 'not-now' });
      return { lines: [r.worn === false ? T('beauty.packs.added', { name }) : r.cut ? T('beauty.pack.done.cut', { name, n: r.cut }) : T('beauty.pack.done', { name })] };
    },
  });
}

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

const packQuiet = () => { clearTimeout(toast.t); $('toast').classList.remove('show'); };
function packRefused(why){
  packQuiet();
  const first = [...new Set(why.map(packWhy))];
  sheet(`<h3>${esc(T('beauty.pack.bad'))}</h3><p class="packwhy" id="packWhy">${esc(first[0])}</p>${first.length > 1 ? `<p class="packmore">${esc(T('beauty.pack.bad.more', { n: first.length - 1 }))}</p>` : ''}
    <button class="btn2" data-close>${esc(T('ok'))}</button>`);
}


function packSheet(html, buttons){
  return new Promise(resolve => {
    let done = false, first = null;
    const end = v => { if (done) return; done = true; obs.disconnect(); resolve(v); };
    const obs = new MutationObserver(() => { if (!$('scrim').classList.contains('open') || !(first && $('sheet').contains(first))) end(null); });
    sheet(html, el => { for (const [sel, v] of Object.entries(buttons)){ const b = el.querySelector(sel); if (b) b.onclick = () => end(v); } first = el.querySelector(Object.keys(buttons)[0]); });
    obs.observe($('scrim'), { attributes: true, attributeFilter: ['class'] }); obs.observe($('sheet'), { childList: true });
  });
}

async function packAsk(item, c){
  packQuiet();
  await packSettle();   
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







function packPut(item, name, dropOldest, o = {}){
  if (partLightItem(item)) return partDirect(item, true, o.from || { source: 'file', way: 'file' });
  return packHeld(() => packPutIn(item, name, dropOldest, o));
}
async function packPutIn(item, name, dropOldest, o){
  const p = item.package || {};
  if (o.before === undefined){
    const w = packWornNow(), kept = packKept();
    const wr = w && w.id !== item.id ? await PK.get(w.id).catch(() => null) : null;
    if (w && w.id !== item.id) await packOff({ keep: !!kept });
    await packOthersOff(item.id);
    o = Object.assign({}, o, { before: kept, prev: w && w.id !== item.id && kept ? { id: w.id, before: kept, look: (wr && wr.look) || '' } : null });
  }
  try {
    const rec = await PK.install(item, packOpts({ from: o.from || { source: 'file', way: 'file' }, packName: name, dropOldest, before: o.before || '' }));
    packWornSet({ id: item.id, before: rec.before });
    closeSheet();
    const cut = typeof p.css === 'string' && p.css ? (w => w.cut + L.cleanCSS(w.css, { pack: true }).dropped.length)(PK.wornCSS ? PK.wornCSS(p.css) : { css: p.css, cut: 0 }) : 0;   
    if (o.trial === false){ renderBeauty(); return { installed: true, worn: true, cut }; }
    renderBeauty();
    packTrial(item, rec, name, cut, !!o.soft, o.prev || null);
    return { installed: true, worn: true, trial: true };
  } catch(err){
    const code = err && err.code;
    if (code === 'room'){
      const v = await packSheet(`<h3>${esc(T('beauty.pack.room.title'))}</h3><p id="packRoom">${esc(T('beauty.pack.room', { max: L.MAX_LOOKS || 20, names: err.drop.map(s => s.name || T('beauty.saved.unnamed')).join('、') }))}</p>
        <button class="btn" id="packRoomGo">${esc(T('beauty.pack.room.go'))}</button><button class="btn2" id="packRoomNo">${esc(T('beauty.pack.no'))}</button>`, { '#packRoomGo': 'go', '#packRoomNo': 'no' });
      if (v === 'go') return packPut(item, name, true, o);
      if (v === 'no') closeSheet();
      if (o.prev) await packReWear(o.prev);   
      return { installed: false, said: T('beauty.pack.notnow') };
    }
    if (o.prev) await packReWear(o.prev);
    if (code === 'full' || code === 'store'){ closeSheet(); const said = T('beauty.pack.' + code); toast(said); return { installed: false, said }; }
    const why = (err && err.why) || ['other']; packRefused(why);
    return { installed: false, said: packWhy(why[0]) };
  }
}






const PACK_TRIAL = 30, PACK_PENDING = 'modu-pack-pending';




const PACK_COUNT = (() => { try { if (!(window.CSS && CSS.registerProperty)) return false;
  for (const [name, syntax] of [['--modu-pack-left', '<number>'], ['--modu-pack-s', '<integer>']])
    try { CSS.registerProperty({ name, syntax, inherits: true, initialValue: '0' }); } catch(e){ if (!(e && e.name === 'InvalidModificationError')) throw e; }
  return true; } catch { return false; } })();


let packLive = null;
async function packSettle(){ const t = packLive; if (t) await t.end('auto', true); }





function packTrial(item, rec, name, cut, soft, prev, parts){
  if (packLive) packLive.end('auto', true);
  try { localStorage.setItem(PACK_PENDING, JSON.stringify(parts ? { id: item.id, parts } : { id: item.id, before: rec.before, look: rec.look, soft: !!soft, prev: prev || null })); } catch {}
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
      
      ? `.bar{animation:modu-pack-drain ${PACK_TRIAL}s linear forwards,modu-pack-count ${PACK_TRIAL}s steps(${PACK_TRIAL},end) forwards,modu-pack-soon ${PACK_TRIAL - 10}s linear forwards}
    .left i{transform:scaleX(var(--modu-pack-left))} .n{counter-reset:modu-pack-s var(--modu-pack-s)} .n::before{content:counter(modu-pack-s)}
    @keyframes modu-pack-drain{from{--modu-pack-left:1}to{--modu-pack-left:0}}
    @keyframes modu-pack-count{from{--modu-pack-s:${PACK_TRIAL}}to{--modu-pack-s:0}}`
      
      : `.bar{animation:modu-pack-soon ${PACK_TRIAL - 10}s linear forwards} .left i{animation:modu-pack-bar ${PACK_TRIAL}s linear forwards}
    @keyframes modu-pack-bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}`}
    @keyframes modu-pack-soon{from{outline-color:transparent}to{outline-color:transparent}}</style>
    <div class="bar" role="alertdialog" aria-labelledby="packOn"><p id="packOn">${esc(T('beauty.pack.trial.on', { name }))}</p>${cut ? `<p class="cut">${esc(T('beauty.pack.done.cut', { name, n: cut }))}</p>` : ''}
    <p class="count" id="packCount" aria-hidden="true">${PACK_COUNT ? T('beauty.pack.trial.left', { n: '\u0001' }).split('\u0001').map(esc).join('<b class="n"></b>') : esc(T('beauty.pack.trial.left.plain', { n: PACK_TRIAL }))}</p>
    <p class="sr" id="packSay" role="status" aria-live="polite"></p>
    <div class="left" aria-hidden="true"><i id="packLeft"></i></div><div class="row"><button id="packUndo">${esc(T('beauty.pack.undo'))}</button><button id="packKeep">${esc(T('beauty.pack.keep'))}</button></div></div>`;
  document.body.appendChild(host);
  
  
  
  
  
  
  
  let over = false;
  const startedAt = M.now ? M.now().getTime() : Date.now();
  const stop = () => {
    over = true; if (offBeat) offBeat(); host.remove();
    if (packLive === me) packLive = null;
    
    try { const p = JSON.parse(localStorage.getItem(PACK_PENDING) || 'null'); if (p && p.id === item.id) localStorage.removeItem(PACK_PENDING); } catch {}
  };
  
  
  const end = (how, quiet) => packHeld(() => endIn(how, quiet));   
  const endIn = async (how, quiet) => {
    if (over) return; stop();
    if (how === 'keep'){ packTrust(item, true); return toast(T('beauty.pack.kept', { name })); }
    if (parts){ partUndo(parts); renderBeauty(); if (!quiet) toast(T('beauty.parts.trial.off', { name })); return; }
    
    
    const w = packWornNow(), mineW = !!(w && w.id === item.id), back = !!(prev && mineW);
    if (mineW) await packOff({ keep: back });
    if (soft){
      if (back) await packReWear(prev);
      renderBeauty();
      if (!quiet) toast(T('beauty.packs.trial.off', { name }));
      return;
    }
    const r = await PK.remove(item.id, packOpts(mineW ? { forget: how === 'undo', current: {} } : { forget: how === 'undo' }));
    if (back) await packReWear(prev);
    const restored = mineW || r.restored;
    renderBeauty();
    if (quiet) return;
    if (how === 'auto' && restored) sheet(`<h3>${esc(T('beauty.pack.undone.auto'))}</h3><p id="packAuto">${esc(T('beauty.pack.undone.auto.kept', { name, n: PACK_TRIAL }))}</p><button class="btn" data-close>${esc(T('ok'))}</button>`);
    else toast(T(restored ? 'beauty.pack.undone' : 'beauty.pack.undone.kept'));
  };
  const me = { id: item.id, end };
  packLive = me;
  const bar = root.querySelector('.bar');
  bar.addEventListener('animationend', e => {
    if (e.target !== bar) return;
    if (e.animationName === 'modu-pack-drain') end('auto');
    else if (e.animationName === 'modu-pack-soon' && !over) say.textContent = T('beauty.pack.trial.soon', { n: 10 });
  });
  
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

(function packTrialLeft(){
  let p = null; try { p = JSON.parse(localStorage.getItem(PACK_PENDING) || 'null'); } catch {}
  if (!p || !PK) return;
  try { localStorage.removeItem(PACK_PENDING); } catch {}
  
  if (p.parts){ partUndo(p.parts); return; }
  
  
  
  const pv = p.prev && typeof p.prev.id === 'string' && p.prev.look && L.getLookSnapshot(p.prev.look) ? p.prev : null;
  const w = packWornNow(), mine = !!(w && w.id === p.id);
  let f = null;
  if (pv){ f = L.useLookSnapshot(pv.look); packWornSet({ id: pv.id, before: pv.before }); }
  else {
    const b = (mine && w.before) || p.before;
    f = b && L.useLookSnapshot(b);
    if (b) L.removeLookSnapshot(b);
    if (mine) packWornSet(null);
  }
  if (f){ Object.assign(look, f); saveLook(); }
  setTimeout(() => {
    (p.soft ? PK.setOn(p.id, false, packOpts({ current: {} })) : PK.remove(p.id, packOpts({ current: {} }))).catch(() => {})
      .then(() => pv ? PK.setOn(pv.id, true, packOpts({ before: pv.before })).catch(() => {}) : null);
  }, 0);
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










function packWornNow(){ try { const v = JSON.parse(localStorage.getItem('modu-pack-worn') || 'null'); return v && typeof v.id === 'string' && v.id ? { id: v.id, before: typeof v.before === 'string' ? v.before : '' } : null; } catch { return null; } }
function packWornSet(v){ try { if (v) localStorage.setItem('modu-pack-worn', JSON.stringify({ id: v.id, before: v.before || '' })); else localStorage.removeItem('modu-pack-worn'); } catch {} }
const packRecs = async () => { if (!PK) return []; try { return (await PK.installed()).filter(r => r && r.item && r.item.kind === 'look'); } catch { return []; } };
const packWorn = r => { const w = packWornNow(); return !!(w && r && r.item && r.item.id === w.id); };
const packCssOn = () => !!packWornNow();
const packName = r => packLang(r.item.title) || r.item.id;


const packOurs = item => { if (!/^modu\./.test(String(item && item.id))) return false; try { return !!PK.check(item, { modu: packModu() }).ok; } catch { return false; } };




const PACK_KEPT = 'modu-pack-kept';
const packKeptKey = item => String(item && item.id) + '@' + String(item && item.fingerprint);
function packKeptList(){ try { const v = JSON.parse(localStorage.getItem(PACK_KEPT) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch { return []; } }
const packTrusted = item => packKeptList().includes(packKeptKey(item));
function packTrust(item, on){
  const k = packKeptKey(item), id = String(item && item.id) + '@';
  const list = packKeptList().filter(x => !x.startsWith(id));   
  if (on) list.push(k);
  try { if (list.length) localStorage.setItem(PACK_KEPT, JSON.stringify(list.slice(-200))); else localStorage.removeItem(PACK_KEPT); } catch {}
}








const PACK_UNKNOWN = '?pack';
let packGateHold = 0, packGateT = 0;

async function packHeld(fn){ packGateHold++; try { return await fn(); } finally { packGateHold--; if (!packGateHold) packGateSoon(); } }
const packCssOf = r => { try { return PK.wornCSS ? PK.wornCSS((r.item.package || {}).css || '').css : (r.item.package || {}).css || ''; } catch { return ''; } };
function packOfCss(uc, recs){
  if (uc.packId){ const r = recs.find(x => x.item.id === uc.packId || String(x.item.id).replace(/\./g, '_') === uc.packId); if (r) return r; }   
  const own = r => packCssOf(r) === uc.css || (s => !!s && s.css === uc.css)(r.look && L.getLookSnapshot(r.look));
  const w = packWornNow(), wr = w && recs.find(x => x.item.id === w.id);
  return wr && own(wr) ? wr : recs.find(own) || null;
}

let packGating = false, packGateAgain = false;
function packGateSoon(){
  if (packGateT || !PK) return;
  packGateT = setTimeout(() => {
    packGateT = 0;
    if (packGating){ packGateAgain = true; return; }
    packGating = true;
    packGate().catch(e => console.error('美化包: gate', e)).finally(() => { packGating = false; if (packGateAgain){ packGateAgain = false; packGateSoon(); } });
  }, 0);
}
async function packGate(){
  if (!PK || SAFE || packGateHold || packLive) return;
  try { if (localStorage.getItem(PACK_PENDING)) return; } catch {}   
  
  const uc = L.userCSS(); if (!uc.on || !uc.pack || !uc.css.trim()) return partGate();
  const recs = await packRecs();
  const now = L.userCSS();
  if (packGateHold || packLive || now.css !== uc.css || !now.pack || !now.on) return;
  const r = packOfCss(now, recs);
  if (!r && !recs.length) return;   
  if (r && (packOurs(r.item) || packTrusted(r.item))) return partGate();
  const item = r ? r.item : { id: PACK_UNKNOWN }, name = r ? packName(r) : T('beauty.saved.unnamed');
  const w = packWornNow(), before = w && w.before && L.getLookSnapshot(w.before) ? w.before : '';
  packWornSet({ id: item.id, before });
  renderBeauty();
  packTrial(item, { before, look: (r && r.look) || '' }, name, 0, true, null);
}
if (PK && L && typeof L.onApply === 'function') L.onApply(packGateSoon);
packGateSoon();   
if (PK) M.on((ev, d) => { if (ev === 'records' && d && d.owner === 'her') packGateSoon(); });   

const packKept = () => { const w = packWornNow(); return w && w.before && L.getLookSnapshot(w.before) ? w.before : ''; };


function packAdopt(recs){
  if (packWornNow()) return;
  const uc = L.userCSS(); if (!uc.on || !uc.pack || !uc.css.trim()) return;
  const r = recs.find(x => x.on !== false && x.look && (s => !!s && (s.css || '') === uc.css)(L.getLookSnapshot(x.look)));
  if (r) packWornSet({ id: r.item.id, before: r.before && L.getLookSnapshot(r.before) ? r.before : '' });
}


function packRestore(id, keep){
  const f = id && L.useLookSnapshot(id);
  if (f){ Object.assign(look, f); if (SAFE){ writeLocal('modu-look', Object.assign(readLocal('modu-look'), f)); } saveLook(); }
  if (id && !keep) L.removeLookSnapshot(id);
  return !!f;
}


function packOff(o){ return packHeld(() => packOffIn(o)); }   
async function packOffIn(o){
  const w = packWornNow(); if (!w) return false;
  const rec = PK ? await PK.get(w.id).catch(() => null) : null;
  
  if (rec && rec.on !== false){ try { await PK.setOn(w.id, false, packOpts({ current: {} })); } catch(e){ console.error('美化包: not switched off', e); } }
  
  
  if (o && o.keep){ packWornSet(null); return true; }
  const back = packRestore(w.before, false);
  
  if (!back && L.userCSS().pack) L.setUserCSS('');
  packWornSet(null);
  return true;
}

async function packReWear(prev){
  const rec = PK ? await PK.get(prev.id).catch(() => null) : null;
  
  if (!rec || !L.getLookSnapshot(prev.before)){ if (!packRestore(prev.before) && L.userCSS().pack) L.setUserCSS(''); return false; }
  try {
    if (rec.on !== false) await PK.setOn(prev.id, false, packOpts({ current: {} }));
    await PK.setOn(prev.id, true, packOpts({ before: prev.before }));
    packWornSet({ id: prev.id, before: prev.before });
    return true;
  } catch(e){
    
    console.error('美化包: not put back on', e);
    const f = rec.look && L.useLookSnapshot(rec.look);
    if (f){ Object.assign(look, f); saveLook(); packWornSet({ id: prev.id, before: prev.before }); return true; }
    packRestore(prev.before); return false;
  }
}

async function packOthersOff(id){
  for (const r of await packRecs()) if (r.on !== false && r.item.id !== id){ try { await PK.setOn(r.item.id, false, packOpts({ current: {} })); } catch {} }
}

const packShots = new Map();
const PK_PIC = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
function packShot(r){
  const k = r.item.id + '@' + r.item.fingerprint;
  if (!packShots.has(k)){
    let n = null;
    if (typeof r.item.preview === 'string' && PK_PIC.test(r.item.preview) && r.item.preview.length < 400000){ n = document.createElement('div'); n.className = 'pkpic'; n.style.backgroundImage = `url("${r.item.preview}")`; }
    
    else { n = document.createElement('div'); n.className = 'pkpic pkname'; n.textContent = [...packName(r)][0] || '·'; }
    packShots.set(k, n);
  }
  return packShots.get(k);
}
let packTilesSeq = 0;
async function packTiles(){
  const my = ++packTilesSeq, recs = await packRecs();
  if (my !== packTilesSeq) return;
  const box = $('looks'); if (!box) return;
  packAdopt(recs);
  const x = box.scrollLeft;   
  box.querySelectorAll('[data-pack]').forEach(n => n.remove());
  const w = packWornNow();
  if (w) box.querySelectorAll('[data-skin].on').forEach(n => n.classList.remove('on'));
  for (const r of recs){
    if (partLight(r)) continue;   
    const on = !!(w && w.id === r.item.id);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'look' + (on ? ' on' : ''); b.dataset.pack = r.item.id;
    const shot = document.createElement('div'); shot.className = 'shot pk'; const pv = packShot(r); if (pv) shot.appendChild(pv);
    const name = document.createElement('span'); name.textContent = packName(r);
    b.append(shot, name);
    
    b.onclick = () => on || SAFE ? packSheetOf(r) : packWearRec(r);
    box.appendChild(b);
  }
  box.scrollLeft = x;
  
  let m = $('packsManage');
  if (!m){ m = document.createElement('div'); m.className = 'group packs-manage'; m.id = 'packsManage'; box.insertAdjacentElement('afterend', m); }
  m.hidden = !recs.length;
  m.innerHTML = recs.length ? `<button class="opt" id="packsOpen" type="button"><span>${esc(T('beauty.packs'))}</span><span class="val">${esc(T('beauty.packs.n', { n: recs.length }))} ›</span></button>` : '';
  const op = $('packsOpen'); if (op) op.onclick = packList;
}
function packList(){
  packRecs().then(recs => sheet(`<h3>${esc(T('beauty.packs'))}</h3><div class="group" id="packsList">${recs.map(r => `<button class="opt" type="button" data-pk="${esc(r.item.id)}"><span>${esc(packName(r))}</span><span class="val">${packWorn(r) ? esc(T('beauty.saved.current')) + ' ' : ''}›</span></button>`).join('')}</div>
    <button class="btn2" data-close>${esc(T('ok'))}</button>`, el => {
    el.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { const r = recs.find(x => x.item.id === b.dataset.pk); if (r) packSheetOf(r); });
  }));
}

function packSheetOf(r){
  const worn = packWorn(r), name = packName(r);
  sheet(`<h3 id="packOneName"></h3><p id="packOneBy"></p><p id="packOneWords"></p><p class="packterms" id="packOneTerms"></p><p class="packterms" id="packOneFont"></p>
    ${worn ? `<button class="btn" id="packOneBack">${esc(T('beauty.packs.back'))}</button>` : SAFE ? '' : `<button class="btn" id="packOneWear">${esc(T('beauty.packs.wear'))}</button>`}
    <button class="btn2" id="packOneRm">${esc(T('beauty.packs.remove'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    
    el.querySelector('#packOneName').textContent = name;
    
    el.querySelector('#packOneBy').textContent = T('beauty.pack.by', { author: r.item.author }) + (packOurs(r.item) ? '' : ' · ' + T('beauty.pack.notours'));
    el.querySelector('#packOneTerms').textContent = T('beauty.pack.terms', { terms: r.item.terms });
    
    
    el.querySelector('#packOneWords').textContent = packLang(r.item.words);
    const fo = r.item.package && r.item.package.font;
    if (fo && typeof fo === 'object') el.querySelector('#packOneFont').textContent = T('beauty.fonts.credit', { original: String(fo.original || fo.name || ''), makers: String(fo.makers || r.item.author || ''),
      licence: fo.licence === 'OFL-1.1' ? 'SIL OFL 1.1' : String(fo.licence || ''), size: partMB(Number(r.item.size) || 0) });
    const bk = el.querySelector('#packOneBack'); if (bk) bk.onclick = async () => { closeSheet(); await packSettle(); await packOff(); renderBeauty(); toast(T('beauty.packs.back.done', { name: T('beauty.skin.' + look.skin) })); };
    const wr = el.querySelector('#packOneWear'); if (wr) wr.onclick = () => { closeSheet(); if (partLight(r)) partWear(r, partsOfRec(r)); else packWearRec(r); };
    el.querySelector('#packOneRm').onclick = async () => {
      closeSheet();
      if (!(await packGoneOk(r))) return;   
      try {
        await packSettle();
        partForget(r);   
        const was = packWorn(r) && await packOff();   
        await PK.remove(r.item.id, packOpts({ forget: true, current: {} }));
        packTrust(r.item, false);
        renderBeauty(); toast(T(was ? 'beauty.packs.removed.back' : 'beauty.packs.removed', { name }));
      } catch { toast(T('beauty.packs.bad')); }
    };
  });
}


async function packGoneOk(r){
  let gone = false;
  try {
    const src = packOurs(r.item) && (await PK.sources()).find(x => x && x.builtIn), v = src && PK.view(src);
    gone = !!(v && !v.entries.some(e => !e.removed && e.line && e.line.id === r.item.id));
  } catch {}
  if (!gone) return true;
  const ans = await packSheet(`<h3 id="packGoneAsk">${esc(T('beauty.packs.gone.ask', { name: packName(r) }))}</h3><p id="packGoneWhy">${esc(T('beauty.packs.gone.why'))}</p>
    <button class="btn" id="packGoneGo">${esc(T('beauty.packs.remove'))}</button><button class="btn2" id="packGoneNo">${esc(T('cancel'))}</button>`, { '#packGoneGo': 'go', '#packGoneNo': 'no' });
  closeSheet();
  return ans === 'go';
}


function packUseOnTrial(s, r, trial){ return packHeld(async () => {
  await packSettle();
  if (trial && r && r.look === s.id) return packWearRecIn(r);   
  let before = packKept(), made = '';
  const prevW = packWornNow(), prevR = prevW && PK.get ? await PK.get(prevW.id).catch(() => null) : null;
  const prev = prevW && before ? { id: prevW.id, before, look: (prevR && prevR.look) || '' } : null;
  if (prevW) await packOffIn({ keep: !!before });
  if (!before){
    const sn = L.saveLookSnapshot(T('beauty.pack.before'), packNow());
    if (sn) before = made = sn.id;
    else if (trial){ renderBeauty(); return toast(T('beauty.pack.full')); }   
    else { const f0 = L.useLookSnapshot(s.id); if (f0){ Object.assign(look, f0); saveLook(); } renderBeauty(); return toast(T('beauty.saved.used')); }   
  }
  const f = L.useLookSnapshot(s.id);
  if (!f){ if (made) L.removeLookSnapshot(made); renderBeauty(); return; }
  Object.assign(look, f); saveLook();
  const item = r ? r.item : { id: PACK_UNKNOWN };
  packWornSet({ id: item.id, before });
  if (!trial){ renderBeauty(); return toast(T('beauty.saved.used')); }
  renderBeauty();
  packTrial(item, { before, look: (r && r.look) || '' }, r ? packName(r) : (s.name || T('beauty.saved.unnamed')), 0, true, prev);
}); }



function packWearRec(r){ return packHeld(() => packWearRecIn(r)); }   
async function packWearRecIn(r){
  const name = packName(r), id = r.item.id;
  if (packWorn(r)) return packSheetOf(r);
  await packSettle();
  
  const rm = await PK.room(r.item, { lookApi: L, before: packKept() }).catch(() => ({ drop: [] }));
  if (rm.drop && rm.drop.length){
    const v = await packSheet(`<h3>${esc(T('beauty.pack.room.title'))}</h3><p id="packRoom">${esc(T('beauty.pack.room', { max: L.MAX_LOOKS || 20, names: rm.drop.map(s => s.name || T('beauty.saved.unnamed')).join('、') }))}</p>
      <button class="btn" id="packRoomGo">${esc(T('beauty.pack.room.go'))}</button><button class="btn2" id="packRoomNo">${esc(T('beauty.pack.no'))}</button>`, { '#packRoomGo': 'go', '#packRoomNo': 'no' });
    if (v === 'no') closeSheet();
    if (v !== 'go') return;
    closeSheet();
  }
  const trial = !packOurs(r.item) && !packTrusted(r.item);
  let before = packKept(), made = '';
  const prevW = packWornNow(), prevR = prevW ? await PK.get(prevW.id).catch(() => null) : null;
  const prev = prevW && before ? { id: prevW.id, before, look: (prevR && prevR.look) || '' } : null;
  if (prevW) await packOff({ keep: !!before });   
  await packOthersOff(id);
  if (!before){ const s = L.saveLookSnapshot(T('beauty.pack.before'), packNow()); if (!s){ renderBeauty(); return toast(T('beauty.pack.full')); } before = made = s.id; }
  let rec = null;
  try {
    if (r.on !== false) await PK.setOn(id, false, packOpts({ current: {} }));   
    rec = await PK.setOn(id, true, packOpts({ packName: name, before }));
  } catch(e){
    
    if (made) L.removeLookSnapshot(made); else if (prev) await packReWear(prev); else if (before) packRestore(before);
    renderBeauty(); return toast(T(e && e.code === 'full' ? 'beauty.pack.full' : 'beauty.packs.bad'));
  }
  packWornSet({ id, before });
  renderBeauty();
  if (trial && rec) packTrial(r.item, rec, name, 0, true, prev);
  else toast(T('beauty.packs.worn', { name }));
}

async function packDirect(item, wear, from){
  if (partLightItem(item)) return partDirect(item, wear, from);   
  const name = packLang(item.title);
  await packSettle();
  if (!wear && typeof PK.add === 'function'){   
    try { await PK.add(item, packOpts({ from })); renderBeauty(); return { installed: true, worn: false }; }
    catch(e){
      
      if (!(e && e.code === 'on')) return { installed: false, said: e && e.code === 'store' ? T('beauty.pack.store') : packWhy(((e && e.why) || ['other'])[0]) };
    }
  }
  
  return packPut(item, name, false, { trial: !packOurs(item), soft: true, from });
}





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
  
  const known = settings.provider === 'custom' && M.modelServices.find(x => x.id === M.serviceOf(settings.endpoint));
  if (known && settings.endpoint !== known.endpoint && (!settings.service || settings.service === known.id)){ settings.endpoint = known.endpoint; persist(); }
  const svc = svcOf(settings);   
  
  const none = noModelYet(settings);
  $('vService').textContent = (none ? T('model.svc.none') : svcName(svc)) + ' ›'; $('vServiceHow').textContent = T(none ? 'model.how.none' : 'model.how.' + svc); $('endpointRow').hidden = none || svc !== 'own';
  $('sEndpoint').value = settings.provider === 'custom' ? settings.endpoint : '';
  $('sModel').value = settings.provider === 'custom' ? settings.model : '';
  $('sKey').value = settings.key || '';
  $('rememberSw').classList.toggle('on', !!settings.remember);
  $('sBridge').value = settings.bridge || ''; $('sWindow').value = settings.window || 40;
  $('vPron').textContent = label(PRON(), M.pronouns().raw || 'he/him') + ' ›';
  renderPresetBox(); renderCardBox(); renderAppOptsBox();   
  if (typeof renderSensesBlock === 'function') renderSensesBlock();   
  if (typeof renderPhotoBlock === 'function') renderPhotoBlock();   
  
  Promise.resolve(M.cardsRead).then(() => { if (!$('s-settings').hidden){ renderPresetBox(); renderCardBox(); } });
  const c = M.current();
  $('vFolder').textContent = DEMO ? T('settings.chatlog.demo') : !S.writable ? T('settings.chatlog.none') : c && c.where === 'phone' ? T('settings.chatlog.phone') : T('settings.chatlog.folder', { folder: S.folderName });
  $('vMemCount').textContent = T('settings.memory.count', { n: S.memory.length });
  $('vVersion').textContent = T('settings.version', { v: VERSION });
  applyDev();
  
  $('localRows').hidden = !DEV || settings.provider !== 'local'; $('sToken').value = settings.token || '';
  $('lockSw').classList.toggle('on', Lk.on()); $('lockChange').hidden = !Lk.on();
  
  $('himBlock').hidden = !S.name; $('exportBtn').hidden = !S.name;
  if (!S.name){ $('presetBox').hidden = true; $('cardBox').hidden = true; }
}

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
  if (b.dataset.provider === settings.provider) return;   
  settings.provider = b.dataset.provider;
  if (settings.provider === 'local') Object.assign(settings, { endpoint: M.DEFAULT_SETTINGS.endpoint, model: M.DEFAULT_SETTINGS.model, key:'' });
  else Object.assign(settings, { service: M.modelServices[0].id, endpoint: M.modelServices[0].endpoint, model:'' });   
  persist(); renderSettings(); $('vConn').textContent = '›'; showWhy($('connWhy'), null); showWhy($('fetchWhy'), null); showWhy($('serviceWhy'), null);
};


function svcName(id){ return T('model.svc.' + (id || 'own')); }

function svcOf(s){ return (s && s.service) || (s && M.serviceOf(s.endpoint)) || 'own'; }

function noModelYet(s){ return !!s && s.provider === 'custom' && !s.service && !String(s.endpoint || '').trim(); }
function pickService(cur, cb){ choose(T('model.svc.pick'), [...M.modelServices.map(x => [x.id, svcName(x.id)]), ['own', svcName('own')]], cur, cb); }



function useService(s, id){
  const was = svcOf(s), known = M.modelServices.find(x => x.id === id);
  s.service = id;
  if (known) s.endpoint = known.endpoint; else if (M.serviceOf(s.endpoint) !== 'own') s.endpoint = '';
  if (id === was) return false;
  s.model = '';
  const had = !!String(s.key || '').trim(); s.key = '';
  return had;
}

function errWords(e){
  if (!(e && e.code)) return String((e && e.message) || e);   
  const k = 'model.err.' + e.code, w = T(k); return w !== k ? w : String(e.message || e);
}
const rawOf = (e, s) => e && (e.detail || e.status) ? [`${T('settings.modelname')}: ${(s && s.model) || ''}`, `${T('settings.endpoint')}: ${M.normEndpoint(s && s.endpoint)}`, e.detail || `HTTP ${e.status}`].join('\n') : '';
async function copyText(t){
  try { await navigator.clipboard.writeText(t); toast(T('model.copied')); return; } catch {}
  sheet(`<h3>${esc(T('model.copy'))}</h3><textarea rows="8" readonly style="font-size:12.5px">${esc(t)}</textarea><button class="btn2" data-close>${esc(T('ok'))}</button>`, el => { const ta = el.querySelector('textarea'); ta.focus(); ta.select(); });
}


function showWhy(el, o){
  if (!el) return;
  if (!o){ el.hidden = true; el.textContent = ''; return; }
  el.hidden = false; el.dataset.state = o.raw ? 'bad' : 'ok';
  el.innerHTML = `<span class="say"></span>` + (o.raw ? `<small class="raw" data-dev></small><button class="copy" type="button">${esc(T('model.copy'))}</button>` : '');
  el.querySelector('.say').textContent = o.text;
  if (o.raw){ const r = el.querySelector('.raw'); r.textContent = o.raw; r.hidden = !DEV; el.querySelector('.copy').onclick = () => copyText(o.raw); }
}
const money = n => n >= 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n * 1000) / 1000);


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

async function fetchModels(s, val, why, onPick){
  val.textContent = T('model.fetch.working'); showWhy(why, null);
  let list;
  try { list = await M.listModels(s); }
  catch(e){ val.textContent = '›'; showWhy(why, { text: errWords(e), raw: rawOf(e, s) }); return; }
  val.textContent = '›';
  if (!list.length) return showWhy(why, { text: T('model.fetch.empty') });
  modelSheet(list, s.model, m => { onPick(m); showWhy(why, { text: T('model.fetch.picked', { model: m.id }) }); });
}

function hostOf(u){ try { return new URL(String(u || '')).host.toLowerCase(); } catch { return ''; } }
window.ModuModelSetup = { svcName, svcOf, pickService, useService, errWords, rawOf, showWhy, fetchModels, hostOf };

const usageAgain = () => { if (window.ModuScheduler && ModuScheduler.usingAgain) ModuScheduler.usingAgain(); };
$('sService').onclick = () => pickService(noModelYet(settings) ? '' : svcOf(settings), id => {
  const cleared = useService(settings, id); persist(); renderSettings(); showWhy($('fetchWhy'), null); usageAgain();
  showWhy($('serviceWhy'), cleared ? { text: T('model.key.cleared') } : null);
});
$('fetchModels').onclick = () => fetchModels(settings, $('vFetch'), $('fetchWhy'), m => { settings.model = m.id; persist(); $('sModel').value = m.id; usageAgain(); });
$('sEndpoint').onchange = () => {
  const was = hostOf(settings.endpoint); settings.endpoint = M.normEndpoint($('sEndpoint').value); $('sEndpoint').value = settings.endpoint;
  
  const cleared = !!(was && hostOf(settings.endpoint) !== was && String(settings.key || '').trim()); if (cleared){ settings.key = ''; $('sKey').value = ''; }
  persist(); if (cleared) showWhy($('serviceWhy'), { text: T('model.key.cleared') });
};
$('sModel').onchange = () => { settings.model = $('sModel').value.trim(); persist(); usageAgain(); showWhy($('fetchWhy'), null); };   
$('sKey').onchange = () => { settings.key = $('sKey').value; persist(); showWhy($('serviceWhy'), null); };
$('sToken').onchange = () => { settings.token = $('sToken').value.trim(); persist(); };
$('sWindow').onchange = () => { settings.window = Number($('sWindow').value) || 40; persist(); };
$('sBridge').onchange = () => { settings.bridge = $('sBridge').value.trim(); persist(); M.bridgeConnect(settings.bridge); };




const KEEP_OFF = 'modu-remember-off';
function choseOff(){ try { return localStorage.getItem(KEEP_OFF) === '1'; } catch { return false; } }
function markKeep(on){ try { if (on) localStorage.removeItem(KEEP_OFF); else localStorage.setItem(KEEP_OFF, '1'); } catch {} }
$('rememberBtn').onclick = () => { settings.remember = !settings.remember; markKeep(settings.remember); persist(); renderSettings(); };


$('testConn').onclick = async () => {
  const why = $('connWhy');
  $('vConn').textContent = T('settings.test.working'); showWhy(why, null);
  try {
    if (settings.provider === 'custom' && !String(settings.model || '').trim()) throw Object.assign(new Error(T('model.err.nomodel')), { code: 'nomodel' });
    await M.testConnection(settings); $('vConn').textContent = T('settings.test.ok');
    showWhy(why, { text: T('model.test.ok', { model: settings.model }) });
    
    if (M.store.name){
      $('vConn').textContent = T('settings.test.card.working');
      const r = await M.checkCardArrived(settings);
      $('vConn').textContent = T(r.ok ? 'settings.test.card.ok' : 'settings.test.card.bad');
      if (!r.ok) showWhy(why, { text: T(r.whole ? 'settings.test.card.name' : 'settings.test.card.cut', { name: M.store.name }) });
    }
  }
  catch(e){ $('vConn').textContent = T('settings.test.fail'); showWhy(why, { text: errWords(e), raw: rawOf(e, settings) }); }
};













const ON_PC = location.protocol === 'file:' || (location.protocol === 'http:' && /^(127\.0\.0\.1|localhost|\[::1\])$/i.test(location.hostname));
let localHere = ON_PC ? 'yes' : 'unknown', localAsk = null;
const localMine = s => !!String((s && s.token) || '').trim();   
function askLocal(){
  if (localAsk) return localAsk;
  const s = { provider:'local', endpoint: M.DEFAULT_SETTINGS.endpoint, token: String(settings.token || '').trim() };
  const late = new Promise(r => setTimeout(() => r('no'), 3000));
  localAsk = Promise.race([Promise.resolve().then(() => M.listModels(s)).then(l => Array.isArray(l) && l.length ? 'yes' : 'no', e => /^HTTP 40[13] \s*[{[]/.test(String((e && e.detail) || '')) ? 'yes' : 'no'), late]).then(v => {
    localHere = v;
    
    if (v === 'no' && !settings.remember && settings.provider === 'local'){ Object.assign(settings, { provider:'custom', endpoint:'', model:'' }); if (current === 'settings') renderSettings(); }
    return v;
  });
  return localAsk;
}
if (!ON_PC && settings.provider === 'local' && !localMine(settings)) askLocal();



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


let herTurn = 0;   
const sendGo = $('sendForm').onsubmit;
$('sendForm').onsubmit = e => {
  const text = $('text').value.trim(), miss = text && current === 'chat' ? modelMissing(settings) : '';
  if (miss && e && e.preventDefault) e.preventDefault();
  if (miss === 'wait'){ toast(T('first.model.asking')); askLocal().then(() => { if (current === 'chat' && $('text').value.trim() === text) $('sendForm').onsubmit({ preventDefault(){} }); }); return; }
  if (miss){ modelFirst(true); return; }
  if (text) herTurn = Date.now();
  return sendGo(e);
};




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
      
      Object.assign(d, { service: x.id, endpoint: x.endpoint, key: '', model: '' }); showWhy(q('fmFetchWhy'), null); showWhy(q('fmWhy'), null); draw();
    };
    q('fmKey').oninput = () => { d.key = q('fmKey').value.trim(); };
    q('fmModel').oninput = () => { d.model = q('fmModel').value.trim(); };
    q('fmRemember').onclick = () => { d.remember = !d.remember; markKeep(d.remember); draw(); };
    const need = () => !d.service ? 'svc' : !d.key ? 'key' : !d.model ? 'model' : '';
    q('fmFetch').onclick = () => {
      const n = need(); if (n === 'svc' || n === 'key'){ showWhy(q('fmFetchWhy'), { text: T('first.model.need.' + n) }); return; }
      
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
      
      if (mine.isConnected && $('scrim').classList.contains('open')) closeSheet();
      if (current === 'settings') renderSettings();
      if (waiting && current === 'chat' && $('text').value.trim()) $('sendForm').onsubmit({ preventDefault(){} });
    };
    draw();
  });
}


const FAIL_NEXT = { net:'net', busy:'later', server:'later', key:'setup', credit:'setup', denied:'setup', policy:'setup', model:'setup', nomodel:'setup', address:'setup', notmodel:'setup', noaddress:'setup', long:'again', thought:'again', filtered:'again', empty:'again' };
M.on((ev, data) => {
  
  if ((ev === 'message' && data && !data.is_user) || ev === 'noreply' || ev === 'deferred' || (ev === 'phase' && data === 'idle')) { herTurn = 0; return; }
  
  if (ev !== 'modelerror' || !data || !data.own || !herTurn || current !== 'chat' || Date.now() - herTurn > 6e5) return;
  herTurn = 0;
  const name = S.name || '', next = FAIL_NEXT[data.code] || 'again';
  sheetLater(`<h3></h3><p class="fm-what"></p><p class="fm-next"></p>${next === 'setup' ? '<button class="btn" id="cfSetup"></button>' : ''}<button class="btn2" data-close></button>`, el => {
    el.querySelector('h3').textContent = T('chat.fail.title', { name });
    el.querySelector('.fm-what').textContent = errWords({ code: data.code, message: '' });
    el.querySelector('.fm-next').textContent = T('chat.fail.next.' + next, { name });
    el.querySelector('[data-close]').textContent = T('chat.fail.ok');
    
    const b = el.querySelector('#cfSetup'), hers = settings.provider === 'local' || svcOf(settings) === 'own';
    if (b){ b.textContent = T('chat.fail.setup'); b.onclick = () => { closeSheet(); if (hers) go('settings'); else setTimeout(() => modelFirst(false), 260); }; }
  });
});
$('switchChar').onclick = () => go('chats');
$('memRow').onclick = () => go('memory');   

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


const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const STANDALONE = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);


function plainErr(e, pre){ const k = e && e.code ? pre + e.code : ''; return k && k in WORDS ? T(k) : e && /[\u4e00-\u9fff]/.test(e.message || '') ? e.message : T(pre + 'other'); }
let exporting = false, restoring = false;   
$('exportBtn').onclick = async () => {
  if (exporting) return; exporting = true;
  
  try {
    const r = await window.ModuBackup.exportCompanion(M);
    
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
    if (!PICK) keepNotice({ persisted: r.persisted });   
  } catch(err){
    if (err.name === 'AbortError') return;
    if (String(err.code).startsWith('storage-')) problem(T('save.fail.title'), T('settings.import.fail') + plainErr(err, 'settings.import.err.'), failLine(err));
    else toast(T('settings.import.fail') + plainErr(err, 'settings.import.err.'));
  } finally { restoring = false; }
};




M.on((ev, d) => { if (ev !== 'storage') return; if (d && d.where === 'memory') storageWarn({ ok: false, why: 'no-indexeddb', kind: 'memory' }); else keepNotice(d); });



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




const UA = navigator.userAgent, HARMONY = /OpenHarmony/i.test(UA) && !/Android/i.test(UA), ANDROID = /Android/i.test(UA);
const CHROME = ANDROID && /Chrome\//.test(UA) && !/HuaweiBrowser|HONORBrowser|HarmonyOS|MiuiBrowser|HeyTapBrowser|VivoBrowser|SamsungBrowser|UCBrowser|QQBrowser|Quark|EdgA|OPR\/|\bQQ\/|MicroMessenger|; wv\)/.test(UA);
$('installBtn').hidden = STANDALONE || !(IOS || ANDROID || HARMONY);
$('installBtn').onclick = () => {
  const k = IOS ? 'install.ios' : HARMONY ? 'install.harmony' : CHROME ? 'install.android' : 'install.other';
  sheet(`<h3>${esc(T('install.title'))}</h3><p style="white-space:pre-line">${esc(T(k))}</p><button class="btn" data-close>${esc(T('ok'))}</button>`);
};

$('aboutBtn').onclick = () => {
  const name = S.name || T('about.him');
  sheet(`<h3>${esc(T('about.title'))}</h3>` + ['about.words', 'about.kept', 'about.peek', 'about.money', 'about.model'].map(k => `<p>${esc(T(k, { name }))}</p>`).join('') +
    `<p class="sub">${esc(T('about.version', { v: VERSION }))}</p>` +
    
    (window.ModuShellLink ? `<p class="sub" id="aboutShell">${esc(T('about.shell', { v: window.ModuShellLink.shell }))}</p>` : '') +
    `<button class="btn" data-close>${esc(T('ok'))}</button>`);
};

let devTaps = 0, devTapT = 0;
$('versionRow').onclick = () => {
  clearTimeout(devTapT); devTapT = setTimeout(() => devTaps = 0, 3000);
  devTaps++;
  if (devTaps >= 7) { devTaps = 0; setDev(!DEV); renderSettings(); toast(T(DEV ? 'settings.dev.on' : 'settings.dev.offed')); return; }
  if (devTaps >= 4) toast(T(DEV ? 'settings.dev.left.off' : 'settings.dev.left', { n: 7 - devTaps }));
};
$('devOff').onclick = () => { setDev(false); renderSettings(); toast(T('settings.dev.offed')); };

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


function askBridge(url){
  sheet(`<h3>${esc(T('settings.bridge.ask'))}</h3><p>${esc(T('settings.bridge.ask.text'))}</p><p id="bAskAddr" style="word-break:break-all">${esc(url)}</p><button class="btn" id="bAllow">${esc(T('settings.bridge.allow'))}</button><button class="btn2" id="bDeny" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('#bAllow').onclick = () => { settings.bridge = url; persist(); $('sBridge').value = $('sBridge2').value = url; M.bridgeConnect(url); closeSheet(); };
  });
}






const RP = 'report' in M ? M.report : null;   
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
  if (!RP.asked() && rpQ('rpAsk').hidden) reportAsk(true);   
  const c = RP.checkFound();
  rpQ('rpCheckSub').textContent = c ? T('report.check.at', { at: c.at || '?', no: c.no }) : T('report.check.none');
  const send = reportSends();
  rpQ('rpGo').textContent = T(send ? 'report.send' : 'report.copy');
  rpQ('rpFoot').textContent = send ? '' : T('report.noinbox');
  rpQ('rpText').textContent = rpLast ? rpLast.text : T('report.making');
  const round = ++rpRound; reportBusy(true);
  let r = null; try { r = await RP.make({ version: VERSION }); } catch {}
  if (round !== rpRound) return;   
  rpLast = r; reportBusy(false);
  if (!rpEl.hidden) rpQ('rpText').textContent = rpLast ? rpLast.text : T('report.fail');
}

function reportExec(){
  try {
    const r = document.createRange(); r.selectNodeContents(rpQ('rpText')); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    return !!(document.execCommand && document.execCommand('copy'));
  } catch { return false; }
}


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
  if (!rpLast){ toast(T('report.fail')); reportRender(); return; }   
  
  if (!reportSends()){ reportCopyNow(rpLast.text); rpSendFailed = false; reportRender(); return; }
  reportBusy(true);
  (async () => {
    let r = null; try { r = await RP.make({ version: VERSION }); } catch {}
    if (!r){ toast(T('report.fail')); reportBusy(false); return; }
    rpLast = r; rpQ('rpText').textContent = r.text;
    const s = await RP.send({ report: r });
    if (s.sent) toast(T('report.sent'));
    else { rpSendFailed = true; toast(T('report.send.fail')); }   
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

new MutationObserver(() => { if (!rpEl.hidden) reportRender(); }).observe(rpEl, { attributes: true, attributeFilter: ['hidden'] });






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

function aoValue(o, v){
  const name = S.name || '';
  if (o.kind === 'switch') return T(v ? 'options.on' : 'options.off');
  if (o.kind === 'choice'){ const c = (o.choices || []).find(x => x.value === v); return c ? T(c.title, { name }) : ''; }
  if (o.kind === 'time-range') return Array.isArray(v) && v[0] && v[0] !== v[1] ? T('options.range', { from: v[0], to: v[1] }) : T('options.range.none');
  return v == null ? '' : String(v);
}

if (AO) AO.teller(({ id, option, value }) => {
  const e = AO.list().find(x => x.id === id);
  return T('options.told.line', { app: e ? T(e.title) : id, title: T(option.title, { name: S.name || '' }), value: aoValue(option, value) });
});
const aoShown = o => AO_KINDS.includes(o.kind) && (!o.dev || DEV) && (o.scope !== 'contact' || !!S.name);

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

if (A) A.on(ev => { if (ev !== 'options' && ev !== 'apps') return; if (current === 'settings') renderAppOptsBox(); else if (current === 'appopts') renderAppOpts(); });






const honorApi = () => ('honors' in M && M.honors && typeof M.honors.list === 'function' ? M.honors : null);   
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

function honorDone(r, how){
  if (r && r.ok){
    const L = honorApi().look(r.record || { honor: r.honor });
    toast(r.fresh ? T('honor.got', { name: L.zh || T('honor.blank') }) : T('honor.have', { name: L.zh || T('honor.blank') }));
    honorSheet(); return;
  }
  const why = r && r.why || 'unknown';
  $('toast').classList.remove('show');   
  const key = { empty: 'honor.why.empty', unknown: how === 'picture' ? 'honor.why.unknown.pic' : 'honor.why.unknown', store: 'honor.why.store',
    'no-code': 'honor.why.nocode', picture: 'honor.why.picture', 'too-big': 'honor.why.toobig', 'no-reader': 'honor.why.noreader' }[why] || 'honor.why.unknown';
  if (how === 'typed'){ const el = document.getElementById('honorWhy'); if (el){ el.textContent = T(key); el.hidden = false; return; } }
  honorSheet(T(key));
}

async function honorSheet(said){
  const h = honorApi(); if (!h) return;
  let mine = [], on = null;
  try { mine = (await h.list()).filter(r => h.look(r).drawn); } catch { mine = []; }   
  try { on = await h.shown(); } catch { on = null; }
  sheet(`<h3>${esc(T('honor.title'))}</h3><p class="honor-why" id="honorSaid" role="alert" hidden></p>
    <p class="honor-lead">${esc(T(mine.length ? 'honor.lead' : 'honor.none'))}</p>
    <div class="opts honor-list" id="honorList"></div>
    <button class="btn" id="honorPic">${esc(T('honor.pic'))}</button><button class="btn2" id="honorType">${esc(T('honor.type'))}</button><button class="btn2" id="honorOk">${esc(T('ok'))}</button>`, el => {
    el.querySelector('#honorOk').onclick = () => chatSettings();   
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



const PH = window.ModuPhoto || null;




function photoFill(d, m, k, cap){
  if (!PH || !m) return;
  
  if (!PH.ready() && !PH.everMade()) return;
  
  const c = PH.bind();
  
  if (!photoHis(c, m)) return;
  d.classList.add('photo');
  PH.kept(m, k, cap, c).then(r => {
    if (!d.isConnected) return;   
    if (r && r.img) { photoShow(d, r); return; }
    if (!PH.ready()) return;
    const t = M.msgDate(m), fresh = t && Date.now() - t < 10 * 60 * 1000, s = PH.settings();
    if (fresh && s.auto && PH.autoLeft() > 0) photoMake(d, m, k, cap, true, c);
    else photoButton(d, m, k, cap, null, c);
  }).catch(() => {});
}

function photoHis(c, m){ return !(c && c.H && typeof c.H.msg === 'function' && !c.H.msg(m)); }
function photoButton(d, m, k, cap, why, c){
  photoClear(d);
  const b = document.createElement('button'); b.type = 'button'; b.className = 'ph-dev';
  
  b.textContent = why ? T(photoErrKey(why), { name: S.name }) + ' · ' + T(['unreadable', 'garbled', 'slow'].includes(why) ? 'photo.again.paid' : 'photo.again') : T('photo.develop');
  b.onclick = e => { e.stopPropagation(); photoMake(d, m, k, cap, false, c); };
  d.appendChild(b);
}

function photoErrKey(code){ const P = PH && PH.provider(PH.settings().provider); return code === 'key' && P && P.chat ? 'photo.err.key.chat' : 'photo.err.' + code; }
function photoClear(d){ for (const x of d.querySelectorAll('.ph-dev,.ph-wait')) x.remove(); }
function photoMake(d, m, k, cap, auto, c){
  photoClear(d);
  const w = document.createElement('span'); w.className = 'ph-wait'; w.textContent = T('photo.waiting'); d.appendChild(w);
  PH.make(m, k, cap, { auto, ctx: c }).then(r => photoShow(d, r)).catch(e => {
    const code = (e && e.code) || 'other';
    
    if (code === 'moved') { const c2 = PH.bind(); if (d.isConnected && photoHis(c2, m)) photoButton(d, m, k, cap, null, c2); else photoClear(d); return; }
    if (code === 'daily' || code === 'nokey' || code === 'tap') photoButton(d, m, k, cap, null, c);
    else photoButton(d, m, k, cap, ['key', 'busy', 'money', 'refused', 'model', 'net', 'empty', 'unreadable', 'noservice', 'notpicture', 'text', 'nochat', 'garbled', 'slow'].includes(code) ? code : 'other', c);
  });
}
function photoShow(d, r){
  if (!PH.isData(r)) return;   
  photoClear(d);
  if (d.querySelector('img.ph')) return;
  const log = d.closest('#log'), atEnd = log && log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  const img = document.createElement('img'); img.className = 'ph'; img.alt = r.cap || T('chat.photo'); img.src = r.img; img.decoding = 'async';
  img.onclick = e => { e.stopPropagation(); photoBig(r); };
  img.onload = () => { if (log && atEnd) log.scrollTop = 1e9; };
  d.insertBefore(img, d.firstChild);
  
  for (const n of [...d.childNodes]) if (n.nodeType === 3 && n.textContent.trim() === T('chat.photo')) n.remove();
}
function photoBig(r){
  if (!PH.isData(r)) return;
  sheet(`<img class="ph-big" alt="${esc(r.cap || '')}" src="${esc(r.img)}"><p>${esc(r.cap || '')}</p><button class="btn2" data-close>${esc(T('photo.close'))}</button>`);
}


function renderPhotoBlock(){
  const box = $('photoBlock'); if (!box) return;
  if (!PH) { box.innerHTML = ''; return; }
  const s = PH.settings(), P = PH.provider(s.provider), name = S.name || T('photo.him');
  const sw = on => `<span class="switch${on ? ' on' : ''}"></span>`;
  
  const cs = PH.chatService ? PH.chatService() : null, csName = cs ? photoChatName(cs) : '';
  const svcLabel = p => p.id === 'chat' ? T('photo.svc.chat') : p.id === 'compat' ? T('photo.svc.compat') : p.name;
  const sub = !P ? (PH.suggestChat && PH.suggestChat() ? T('photo.service.none.suggest', { name, svc: csName }) : T('photo.service.none.sub', { name }))
    : P.id === 'chat' ? (cs ? T('photo.service.sub.chat', { svc: csName, name }) : T('photo.err.nochat')) : T('photo.service.sub.' + P.id, { name });
  const ownKey = P && !P.nokey && !P.chat;
  box.innerHTML = `<div class="gtitle">${esc(T('photo.title'))}</div>
<div class="group">
  <button class="opt" data-ph="svc"><span style="flex:1"><span>${esc(T('photo.service'))}</span><small>${esc(sub)}</small></span><span class="val">${esc(P ? (P.chat ? T('photo.svc.chat.short') : P.id === 'compat' ? T('photo.svc.compat.short') : P.name) : T('photo.service.none'))} ›</span></button>
  ${P && P.needsBase ? `<label class="opt"><span>${esc(T('photo.base'))}</span><input data-phf="base" spellcheck="false" autocapitalize="off" inputmode="url" placeholder="${esc(T('photo.base.empty'))}" value="${esc(s.base)}"></label>
  ` : ''}${ownKey ? `<label class="opt"><span>${esc(T('photo.key'))}</span><input data-phf="key" type="password" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="${esc(s.key ? PH.masked(s.key) : T('photo.key.empty'))}" value=""></label>
  ${P.keyUrl ? `<a class="opt" href="${esc(P.keyUrl)}" target="_blank" rel="noopener noreferrer"><span>${esc(T('photo.key.where', { svc: P.name }))}</span><span class="val">›</span></a>` : ''}
  ` : ''}${P ? `<label class="opt"><span>${esc(T('photo.model'))}</span><input data-phf="model" spellcheck="false" autocapitalize="off" placeholder="${esc(P.wire ? T('photo.model.empty') : '')}" value="${esc(s.model)}"></label>
  ${P.wire ? `<div class="opt"><span style="flex:1"><small>${esc(T(P.id === 'openrouter' || (P.chat && cs && cs.service === 'openrouter') ? 'photo.model.where.openrouter' : 'photo.model.where.relay'))}</small></span></div>` : ''}
  <button class="opt" data-ph="models"><span>${esc(T('model.fetch'))}</span><span class="val">›</span></button>
  <button class="opt" data-ph="auto"><span style="flex:1"><span>${esc(T('photo.auto'))}</span><small>${esc(T('photo.auto.sub', { name, n: s.perDay }))}</small></span>${sw(s.auto)}</button>
  <button class="opt" data-ph="per"><span>${esc(T('photo.perday'))}</span><span class="val">${esc(T('photo.perday.n', { n: s.perDay }))} ›</span></button>
  ${S.name ? `<button class="opt" data-ph="look"><span style="flex:1"><span>${esc(T('photo.look', { name }))}</span><small>${esc(T('photo.look.sub', { name }))}</small></span><span class="val">›</span></button>
  <button class="opt" data-ph="try"><span>${esc(T('photo.try'))}</span><span class="val">›</span></button>` : ''}
  <button class="opt" data-ph="forget"><span>${esc(T(P.chat ? 'photo.forget.chat' : 'photo.forget'))}</span><span class="val">›</span></button>` : ''}
</div>
<div class="foot">${esc(T(P ? 'photo.foot' : 'photo.foot.none', { name }))}</div>`;
  const q = sel => box.querySelector(sel);
  
  
  const rec = PH.suggestChat && PH.suggestChat();
  q('[data-ph="svc"]').onclick = () => choose(T('photo.service'), [['', T('photo.service.none')]].concat(PH.PROVIDERS.filter(p => !p.dev || PH.devOn())
    .map(p => [p.id, p.id === 'chat' ? T(rec ? 'photo.svc.chat.rec' : 'photo.svc.chat') + (csName ? ` · ${csName}` : '') : svcLabel(p)])), s.provider, v => {
    if (v === s.provider) return;
    
    PH.save({ provider: v, key: '' }); renderPhotoBlock();
  });
  if (!P) return;
  
  for (const i of box.querySelectorAll('[data-phf]')) i.onchange = () => { const v = i.value.trim(); if (i.dataset.phf === 'key' && !v) return; PH.save({ [i.dataset.phf]: v }); if (i.dataset.phf === 'base') renderPhotoBlock(); };
  q('[data-ph="models"]').onclick = async () => {
    { const kf = q('[data-phf="key"]'), v = kf ? kf.value.trim() : ''; if (v) PH.save({ key: v }); }
    { const bf = q('[data-phf="base"]'), v = bf ? bf.value.trim() : ''; if (v) PH.save({ base: v }); }
    try {
      const list = await PH.models();
      if (!list.length) { toast(T('photo.models.none')); return; }
      choose(T('photo.model'), list.map(x => [x, x]), PH.settings().model, v => { PH.save({ model: v }); renderPhotoBlock(); });
    } catch (e) { toast(T('photo.err.' + ((e && e.code) || 'other'), { name })); }
  };
  q('[data-ph="auto"]').onclick = () => { PH.save({ auto: !s.auto }); renderPhotoBlock(); };
  q('[data-ph="per"]').onclick = () => choose(T('photo.perday'), [1, 3, 6, 10, 20].map(n => [String(n), T('photo.perday.n', { n })]), String(s.perDay), v => { PH.save({ perDay: +v }); renderPhotoBlock(); });
  q('[data-ph="forget"]').onclick = () => { PH.forget(); renderPhotoBlock(); toast(T('photo.forgot')); };
  if (q('[data-ph="look"]')) q('[data-ph="look"]').onclick = () => photoLookSheet();
  if (q('[data-ph="try"]')) q('[data-ph="try"]').onclick = () => photoTry();
}

function photoChatName(cs){
  if (!cs) return '';
  if (cs.service === 'own'){ let host = ''; try { host = new URL(cs.base).host; } catch {} return T('photo.chat.own', { host }); }
  if (cs.service === 'local') return T('photo.chat.local');
  return T('model.svc.' + cs.service);
}

async function photoLookSheet(){
  const c = PH.bind(), name = S.name;   
  const L = (await PH.look(c)) || { text: '', style: '' };
  sheet(`<h3>${esc(T('photo.look', { name }))}</h3><p class="mnote">${esc(T('photo.look.note', { name }))}</p>
  <textarea class="ph-ta" data-l="text" rows="5" placeholder="${esc(T('photo.look.empty'))}">${esc(L.text || '')}</textarea>
  <p class="mnote">${esc(T('photo.style.note'))}</p>
  <textarea class="ph-ta" data-l="style" rows="2" placeholder="${esc(T('photo.style.empty'))}">${esc(L.style || '')}</textarea>
  <button class="btn2" data-l="draft">${esc(T('photo.look.draft'))}</button>
  <button class="btn" data-l="save">${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    const ta = k => el.querySelector(`[data-l="${k}"]`);
    ta('draft').onclick = async () => {
      ta('draft').disabled = true; ta('draft').textContent = T('photo.look.drafting');
      try { const r = await PH.draftLook(c); ta('text').value = r.text || ''; ta('style').value = r.style || ''; if (!r.text) toast(T('photo.look.nothing', { name })); }
      catch { toast(T('photo.look.fail')); }
      ta('draft').disabled = false; ta('draft').textContent = T('photo.look.draft');
    };
    ta('save').onclick = async () => { try { await PH.setLook({ text: ta('text').value.trim(), style: ta('style').value.trim(), by: 'her' }, c); closeSheet(); toast(T('photo.look.saved')); } catch { toast(T('photo.look.fail')); } };
  });
}



function photoTry(){
  const m = { send_date: 'try-' + Date.now(), is_user: false }, cap = T('photo.try.cap'), P = PH.provider(PH.settings().provider);
  sheet(`<h3>${esc(T('photo.try'))}</h3><p class="mnote" data-t>${esc(T('photo.try.cost', { name: S.name || T('photo.him'), svc: P ? (P.chat ? T('photo.svc.chat') : P.id === 'compat' ? T('photo.svc.compat') : P.name) : '' }))}</p><div data-img></div><button class="btn" data-shoot>${esc(T('photo.try.go'))}</button><button class="btn2" data-close>${esc(T('photo.close'))}</button>`, el => {
    const go = el.querySelector('[data-shoot]'), t = el.querySelector('[data-t]');
    go.onclick = () => {
      go.remove(); t.textContent = T('photo.waiting');
      PH.make(m, 0, cap, { auto: false, keep: false }).then(r => {
        t.textContent = r.cap;
        const img = document.createElement('img'); img.className = 'ph-big'; img.alt = r.cap; img.src = r.img; el.querySelector('[data-img]').appendChild(img);
      }).catch(e => {
        const c = (e && e.code) || 'other'; t.style.whiteSpace = 'pre-line';
        
        t.textContent = T(photoErrKey(c), { name: S.name }) + '\n' + T('photo.try.backup', { name: S.name }) + (e && e.detail ? '\n' + e.detail.slice(0, 200) : '');
      });
    };
  });
}
if (PH) M.on(ev => { if (ev === 'loaded' && !$('s-settings').hidden) renderPhotoBlock(); });




const STK = window.ModuStickers || null;
let stkTab = '';




function stickerEl(name, me){
  const k = STK && STK.find(name, { his: !me });
  if (!k && !me){ const d = document.createElement('div'); d.hidden = true; d.dataset.sticker = name; return d; }
  if (!k){
    const d = bubble(T('chat.sticker'), me); d.dataset.sticker = name;
    const s = document.createElement('span'); s.className = 'act'; s.textContent = ' ' + name; d.appendChild(s); return d;
  }
  const d = document.createElement('div'); d.className = 'stk ' + (me ? 'me' : 'ta'); d.dataset.sticker = k.name;
  
  const im = document.createElement('img'); im.alt = k.name; im.decoding = 'async'; im.draggable = false;
  if (k.link) im.referrerPolicy = 'no-referrer';
  im.src = (!me && k.hisSrc) || k.src;
  
  im.onerror = () => { const q = bubble(T('chat.sticker'), me); q.dataset.sticker = k.name; const s = document.createElement('span'); s.className = 'act'; s.textContent = ' ' + k.name; q.appendChild(s); d.replaceWith(q); };
  d.title = k.name; d.appendChild(im);
  return d;
}

if (STK && STK.ready) STK.ready.then(() => { if (typeof current !== 'undefined' && current === 'chat' && $('log').querySelector('[data-sticker]')) renderChat(); });
const stkBtn = document.querySelector('#sendForm [data-soon="stickers"]');
if (stkBtn && STK) { stkBtn.removeAttribute('data-soon'); stkBtn.id = 'stickerBtn'; stkBtn.setAttribute('aria-label', T('stk.open')); stkBtn.onclick = e => { e.preventDefault(); e.stopPropagation(); stickerSheet(); }; }
function stkPacks(){ return STK ? STK.packs : []; }
async function stickerSheet(tab){
  if (!STK) return;
  await STK.ready;
  const ps = stkPacks();
  if (tab !== undefined) stkTab = tab;
  if (!ps.some(p => p.id === stkTab)) stkTab = (ps[0] || {}).id || '';
  const p = ps.find(x => x.id === stkTab), mine = ps.some(x => x.own);
  const tabs = ps.map(x => `<button type="button" class="stk-tab${x.id === stkTab ? ' on' : ''}" data-tab="${esc(x.id)}">${esc(x.own ? x.title : T('stk.pack.modu'))}</button>`).join('');
  const grid = p ? p.stickers.map((k, i) => `<button type="button" class="stk-cell${p.own && !k.captioned ? ' unnamed' : ''}" data-i="${i}" aria-label="${esc(k.name)}"><img alt="" src="${esc(k.src)}" loading="lazy" referrerpolicy="no-referrer">${p.own ? `<small>${esc(STK.autoName(k.name) ? '' : k.name)}</small>` : ''}</button>`).join('') : '';
  
  const waiting = STK.uncaptioned ? STK.uncaptioned().length : 0;
  sheet(`<h3>${esc(T('stk.title'))}</h3>
    <div class="stk-tabs">${tabs}<button type="button" class="stk-tab add" id="stkAdd" aria-label="${esc(T('stk.add'))}">＋ ${esc(T('stk.add.short'))}</button></div>
    ${waiting ? `<div class="stk-ask"><span></span><button type="button" class="btn2" id="stkCapNow">${esc(T('stk.cap.now'))}</button></div>` : ''}
    ${mine ? '' : `<button type="button" class="btn" id="stkImport">${esc(T('stk.import'))}</button><p class="stk-note">${esc(T('stk.hint'))}</p>`}
    ${p ? `<div class="stk-grid">${grid}</div>${p.own ? '' : `<p class="stk-note">${esc(T('stk.pack.modu.note'))}</p>`}` : `<p class="stk-note">${esc(T('stk.empty'))}</p>`}
    <div class="stk-foot"><button type="button" class="btn2" id="stkHis"></button>${mine ? `<button type="button" class="btn2" id="stkManage">${esc(T('stk.manage'))}</button>` : ''}<button type="button" class="btn2" data-close>${esc(T('cancel'))}</button></div>`, el => {
    el.querySelector('#stkHis').textContent = T('stk.his.btn', { name: S.name });
    if (waiting){ el.querySelector('.stk-ask span').textContent = T('stk.cap.prompt', { n: waiting, name: S.name }); el.querySelector('#stkCapNow').onclick = () => stickerCaption(STK.uncaptioned().map(k => k.id)); }
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => stickerSheet(b.dataset.tab));
    el.querySelector('#stkAdd').onclick = () => stickerPick();
    el.querySelector('#stkHis').onclick = () => stickerHisSheet();
    if (el.querySelector('#stkManage')) el.querySelector('#stkManage').onclick = () => stickerManage();
    if (el.querySelector('#stkImport')) el.querySelector('#stkImport').onclick = () => stickerPick();
    el.querySelectorAll('.stk-cell').forEach(b => b.onclick = () => {
      const k = p.stickers[Number(b.dataset.i)]; if (!k) return;
      if (busy) { toast(T('stk.busy', { name: S.name })); return; }
      closeSheet(); say(STK.tagOf(k.name));
    });
  });
}


function stickerPick(){
  const desk = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches && 'webkitdirectory' in document.createElement('input');
  sheet(`<h3>${esc(T('stk.add'))}</h3><p class="stk-own">${esc(T('stk.add.own'))}</p><p class="stk-note">${esc(T('stk.add.how'))}</p><div class="opts">
    <button type="button" id="stkFiles"><span>${esc(T('stk.add.files'))}</span></button>
    ${desk ? `<button type="button" id="stkDir"><span>${esc(T('stk.add.dir'))}</span></button>` : ''}
    <button type="button" id="stkLinks"><span>${esc(T('stk.add.links'))}</span></button>
    </div><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('#stkFiles').onclick = () => stkInput(false);
    el.querySelector('#stkLinks').onclick = () => stickerLinks();
    if (el.querySelector('#stkDir')) el.querySelector('#stkDir').onclick = () => stkInput(true);
  });
}
function stkInput(dir){
  const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.hidden = true;
  if (dir) i.webkitdirectory = true; else i.accept = 'image/png,image/jpeg,image/gif,image/webp,.gif,.png,.jpg,.jpeg,.webp,.zip,.dat,.txt,.json,.tgs,.webm';
  i.onchange = () => { const fs = [...(i.files || [])]; i.remove(); if (fs.length) stickerAdd(fs, dir); };
  document.body.appendChild(i); i.click();
}

function stickerLinks(){
  sheet(`<h3>${esc(T('stk.add.links'))}</h3><p class="stk-note">${esc(T('stk.links.how'))}</p>
    <textarea id="stkLinkText" rows="7" spellcheck="false" placeholder="${esc(T('stk.links.placeholder'))}"></textarea>
    <input id="stkLinkPack" maxlength="16" placeholder="${esc(T('stk.links.pack'))}">
    <p class="stk-note">${esc(T('stk.links.note'))}</p>
    <button class="btn" id="stkLinkGo">${esc(T('stk.links.go'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('#stkLinkGo').onclick = () => {
      const text = el.querySelector('#stkLinkText').value, pack = el.querySelector('#stkLinkPack').value.trim();
      if (!STK.links(text).length) { toast(T('stk.links.none')); return; }
      stickerAdd([], false, { text, pack });
    };
  });
}
async function stickerAdd(files, dir, lk){
  closeSheet(); toast(T('stk.adding'));
  
  const first = files[0] || {}, folder = dir && first && first.webkitRelativePath ? first.webkitRelativePath.split('/')[0] : '';
  const zipName = !dir && files.length === 1 && /\.zip$/i.test(first.name) ? first.name.replace(/\.zip$/i, '') : '';
  let r;
  try { r = lk ? await STK.addLinks(lk.text, { pack: lk.pack || T('stk.pack.mine') }) : await STK.addFiles(files, { pack: folder || zipName || T('stk.pack.mine') }); }
  catch(e){ console.error(e); toast(T('stk.add.fail')); return; }
  
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch {}
  const why = {}; for (const s of r.skipped) why[s.why] = (why[s.why] || 0) + 1;
  const shrunk = r.added.filter(a => a.shrunk).length, moving = r.added.filter(a => a.moving).length;
  
  const lines = [T('stk.added', { n: r.added.length })].concat(shrunk ? [T('stk.shrunk', { n: shrunk })] : [], moving ? [T('stk.moving.kept', { n: moving })] : [], Object.entries(why).map(([w, n]) => T('stk.skip.' + w, { n })));
  
  
  const wait = new Set(STK.uncaptioned().map(k => k.id)), ids = r.added.map(a => a.id).filter(id => wait.has(id));
  if (ids.length) { stickerCaption(ids, { lines, pack: r.pack, fresh: true }); return; }
  sheet(`<h3>${esc(T('stk.title'))}</h3>${lines.map(l => `<p>${esc(l)}</p>`).join('')}<button class="btn2" id="stkBack">${esc(T('ok'))}</button>`, el => {
    const pk = r.added.length ? r.pack : '';
    el.querySelector('#stkBack').onclick = () => stickerSheet(pk || undefined);
  });
}





function stickerCaption(ids, o = {}){
  const byId = new Map(STK.all().map(k => [k.id, k]));
  let ks = ids.map(id => byId.get(id)).filter(Boolean);
  if (!ks.length) { stickerSheet(o.pack); return; }
  const typed = new Map();   
  let warned = false;
  const draw = () => sheet(`<h3>${esc(T('stk.cap.title'))}</h3>${(o.lines || []).map(l => `<p class="stk-note">${esc(l)}</p>`).join('')}
    <p class="stk-own"></p>
    <div class="stk-caps">${ks.map((k, i) => `<div class="stk-cap" data-i="${i}"><img alt="" src="${esc(k.src)}" loading="lazy" referrerpolicy="no-referrer">
      <input type="text" maxlength="${STK.LIMIT.name}" enterkeyhint="next" value="${esc(typed.has(k.id) ? typed.get(k.id) : STK.autoName(k.name) ? '' : k.name)}" placeholder="${esc(T('stk.cap.placeholder'))}">
      ${o.fresh ? `<button type="button" class="stk-drop" aria-label="${esc(T('stk.cap.drop'))}">✕</button>` : ''}</div>`).join('')}</div>
    <p class="stk-note stk-left" hidden></p>
    <button class="btn" id="stkCapSave">${esc(T('stk.cap.save'))}</button><button class="btn2" id="stkCapLater">${esc(T('stk.cap.later'))}</button>`, el => {
    el.querySelector('.stk-own').textContent = T('stk.cap.why', { name: S.name });
    const rows = [...el.querySelectorAll('.stk-cap')], val = row => row.querySelector('input').value.trim();
    const keep = () => rows.forEach(row => typed.set(ks[Number(row.dataset.i)].id, row.querySelector('input').value));
    rows.forEach(row => {
      const inp = row.querySelector('input');
      inp.oninput = () => { row.classList.remove('empty'); if (warned && !left().length) el.querySelector('#stkCapSave').textContent = T('stk.cap.save'); };
      
      inp.onkeydown = e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); const nx = rows[rows.indexOf(row) + 1]; if (nx) nx.querySelector('input').focus(); else el.querySelector('#stkCapSave').click(); };
      
      const x = row.querySelector('.stk-drop');
      if (x) x.onclick = async () => {
        if (!x.classList.contains('sure')) { rows.forEach(r => { const o = r.querySelector('.stk-drop'); if (o && o !== x) { o.classList.remove('sure'); o.textContent = '✕'; } }); x.classList.add('sure'); x.textContent = T('stk.cap.drop.sure'); return; }
        keep(); const k = ks[Number(row.dataset.i)];
        try { await STK.remove(k.id); } catch(e){ console.error(e); }
        ks = ks.filter(x => x.id !== k.id); if (!ks.length) { stickerSheet(o.pack); return; } draw();
      };
    });
    const left = () => rows.filter(row => !val(row));
    el.querySelector('#stkCapSave').onclick = async () => {
      const empty = left();
      if (empty.length && !warned){
        warned = true; empty.forEach(row => row.classList.add('empty'));
        const note = el.querySelector('.stk-left'); note.hidden = false; note.textContent = T('stk.cap.left', { n: empty.length, name: S.name });
        el.querySelector('#stkCapSave').textContent = T('stk.cap.anyway'); empty[0].querySelector('input').focus();
        return;
      }
      try { await STK.caption(rows.map(row => ({ id: ks[Number(row.dataset.i)].id, caption: val(row) }))); }
      catch(e){ console.error(e); toast(T('stk.add.fail')); return; }
      stickerSheet(o.pack);
    };
    el.querySelector('#stkCapLater').onclick = () => stickerSheet(o.pack);
  });
  draw();
}

function stickerManage(pk, unnamedFirst){
  const ps = stkPacks().filter(p => p.own); if (!ps.length) { stickerSheet(); return; }
  const p = ps.find(x => x.id === pk) || ps[0];
  const ks = p.stickers.slice().sort((a, b) => unnamedFirst ? (!b.captioned - !a.captioned) : 0);
  sheet(`<h3>${esc(T('stk.manage'))}</h3>
    <div class="stk-tabs">${ps.map(x => `<button type="button" class="stk-tab${x.id === p.id ? ' on' : ''}" data-tab="${esc(x.id)}">${esc(x.title)}</button>`).join('')}</div>
    <p class="stk-note">${esc(T('stk.manage.how', { name: S.name }))}</p>
    <div class="stk-grid">${ks.map((k, i) => `<button type="button" class="stk-cell${k.captioned ? '' : ' unnamed'}" data-i="${i}"><img alt="" src="${esc(k.src)}" loading="lazy" referrerpolicy="no-referrer"><small>${esc(STK.autoName(k.name) ? '?' : k.name)}</small></button>`).join('')}</div>
    <div class="stk-foot"><button type="button" class="btn2" id="stkPackName">${esc(T('stk.pack.rename'))}</button><button type="button" class="btn2" id="stkDone">${esc(T('ok'))}</button></div>`, el => {
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => stickerManage(b.dataset.tab, unnamedFirst));
    el.querySelector('#stkDone').onclick = () => stickerSheet(p.id);
    el.querySelector('#stkPackName').onclick = () => stickerPackName(p);
    el.querySelectorAll('.stk-cell').forEach(b => b.onclick = () => stickerOne(ks[Number(b.dataset.i)], p, unnamedFirst));
  });
}
function stickerOne(k, p, unnamedFirst){
  if (!k) return;
  sheet(`<h3>${esc(T('stk.one'))}</h3><div class="stk-one"><img alt="" src="${esc(k.src)}" referrerpolicy="no-referrer"></div>
    <p class="stk-note">${esc(T('stk.one.how', { name: S.name }))} ${esc(T('stk.one.unique'))}</p>
    <input type="text" id="stkName" maxlength="${STK.LIMIT.name}" value="${esc(STK.autoName(k.name) ? '' : k.name)}" placeholder="${esc(T('stk.one.placeholder'))}">
    <button class="btn" id="stkSave">${esc(T('save'))}</button><button class="btn2" id="stkDel" data-danger>${esc(T('stk.one.delete'))}</button><button class="btn2" id="stkBack">${esc(T('cancel'))}</button>`, el => {
    const back = () => stickerManage(p.id, unnamedFirst);
    el.querySelector('#stkBack').onclick = back;
    el.querySelector('#stkSave').onclick = async () => { const v = el.querySelector('#stkName').value.trim(); if (v) { try { await STK.rename(k.id, v); } catch(e){ console.error(e); toast(T('stk.add.fail')); } } back(); };
    el.querySelector('#stkDel').onclick = async () => { try { await STK.remove(k.id); toast(T('stk.one.deleted')); } catch(e){ console.error(e); } back(); };
  });
}
function stickerPackName(p){
  sheet(`<h3>${esc(T('stk.pack.rename'))}</h3><input type="text" id="stkPk" maxlength="${STK.LIMIT.name}" value="${esc(p.title)}"><button class="btn" id="stkPkOk">${esc(T('save'))}</button><button class="btn2" id="stkBack">${esc(T('cancel'))}</button>`, el => {
    el.querySelector('#stkBack').onclick = () => stickerManage(p.id);
    el.querySelector('#stkPkOk').onclick = async () => { const v = el.querySelector('#stkPk').value.trim(); if (v && v !== p.title) { try { await STK.renamePack(p.id, v); } catch(e){ console.error(e); toast(T('stk.add.fail')); } } stickerManage(p.id); };
  });
}

function stickerHisSheet(){
  const s = STK.hisSet(), ps = stkPacks();
  sheet(`<h3></h3><div class="opts">
    <button type="button" id="stkOn"><span></span><span class="switch ${s.on ? 'on' : ''}"></span></button>
    ${ps.map((p, i) => `<button type="button" data-pk="${i}"${s.on ? '' : ' disabled'}><span>${esc(p.own ? p.title : T('stk.pack.modu'))} <small>${esc(T('stk.count', { n: p.stickers.filter(k => k.captioned).length }))}</small></span><span class="switch ${s.packs.includes(p.id) ? 'on' : ''}"></span></button>`).join('')}
    </div><p class="stk-note"></p><button class="btn2" id="stkBack">${esc(T('ok'))}</button>`, el => {
    el.querySelector('h3').textContent = T('stk.his', { name: S.name });
    el.querySelector('#stkOn span').textContent = T('stk.his.on', { name: S.name });
    el.querySelector('.stk-note').textContent = T('stk.his.how', { name: S.name });
    el.querySelector('#stkBack').onclick = () => stickerSheet();
    el.querySelector('#stkOn').onclick = async () => { try { await STK.setHis({ on: !STK.hisSet().on }); } catch(e){ console.error(e); toast(T('stk.add.fail')); } stickerHisSheet(); };
    el.querySelectorAll('[data-pk]').forEach(b => b.onclick = async () => {
      const id = ps[Number(b.dataset.pk)].id, cur = STK.hisSet().packs;
      try { await STK.setHis({ packs: cur.includes(id) ? cur.filter(x => x !== id) : cur.concat(id) }); } catch(e){ console.error(e); toast(T('stk.add.fail')); }
      stickerHisSheet();
    });
  });
}






const HP = window.ModuHerPhoto || null, SN = window.ModuSenses || null;
let picBusy = false;

function picInputs(){
  let a = $('picAlbum');
  if (!a){
    a = document.createElement('input'); a.type = 'file'; a.accept = 'image/*'; a.multiple = true; a.id = 'picAlbum'; a.hidden = true;
    const b = document.createElement('input'); b.type = 'file'; b.accept = 'image/*'; b.setAttribute('capture', 'environment'); b.id = 'picCamera'; b.hidden = true;
    for (const i of [a, b]){ i.onchange = () => { const fs = [...(i.files || [])]; i.value = ''; if (fs.length) picPicked(fs); }; document.body.appendChild(i); }
  }
  return { album: a, camera: $('picCamera') };
}

function herPicRows(){ return HP ? [{ id: 'album', icon: 'i-album', title: 'pic.album' }, { id: 'camera', icon: 'i-camera', title: 'pic.camera' }] : []; }
function herPicTap(id){ const p = picInputs(); (id === 'camera' ? p.camera : p.album).click(); }


function senseSvcName(svc){
  if (!svc) return '';
  if (svc === 'local') return T('settings.local');
  return M.modelServices && M.modelServices.some(x => x.id === svc) ? svcName(svc) : svc;
}

function picWhere(){
  const v = SN ? SN.see(settings) : { state: 'unknown' }, name = S.name, model = v.model || '', svc = senseSvcName(v.svc);
  if (v.mind) return { key: 'pic.to.mind.no', text: T('pic.to.mind.no', { name }), place: 'phone', how: false };
  if (v.state === 'yes'){
    
    let later = false; try { later = !!(window.ModuScheduler && ModuScheduler.sendOptions().later); } catch (e) { console.error(e); }
    const key = later ? 'pic.to.later' : 'pic.to.chat';
    return { key, text: T(key, { name, svc }), place: 'chat:' + v.svc, svc, router: v.svc === 'openrouter' || v.svc === 'siliconflow' };
  }
  if (v.state === 'nomodel') return { key: 'senses.see.nomodel', text: T('senses.see.nomodel'), place: 'phone', how: true };
  
  if (SN && SN.needsTest(settings)) return { key: 'pic.to.unknown', text: T('pic.to.unknown', { model }), place: 'chat:' + v.svc, svc, testing: true };
  if (v.state === 'no') return { key: 'pic.to.no', text: T('pic.to.no', { name, model }), place: 'phone', how: true };
  return { key: 'pic.to.tried', text: T('pic.to.tried', { name, model }), place: 'phone', how: true };
}

function picFirst(w){
  if (!SN || SN.told(w.place)) return '';
  const name = S.name;
  const body = w.place === 'phone' ? T('senses.see.where', { name }) : T('pic.first.body', { name, dest: w.router ? T('pic.dest.router', { svc: w.svc }) : w.svc, svc: w.svc });
  return `<div class="pic-first"><b>${esc(T('pic.first.title', { name }))}</b><p>${esc(body)}</p></div>`;
}


async function picPicked(files){
  if (!HP) return;
  const st = { pics: [], notes: [] };
  if (files.length > HP.MAX) st.notes.push(T('pic.max', { n: HP.MAX }));
  const take = files.slice(0, HP.MAX);
  picSheet(st, true);
  for (const f of take){
    try { const p = await HP.shrink(f); st.pics.push(p); if (p.gif) st.notes.push(T('pic.gif')); }
    catch (e) { st.notes.push(T('pic.err.' + (['big', 'heic', 'notphoto', 'unreadable'].includes(e && e.code) ? e.code : 'unreadable'))); }
    if ($('picSheet')) picSheet(st, false);
  }
  if (!st.pics.length && $('picSheet')) picSheet(st, false);
}
function picSheet(st, loading){
  const w = picWhere(), cap = $('picCap') ? $('picCap').value : '';
  const thumbs = st.pics.map((p, i) => `<button type="button" class="pic-thumb" data-i="${i}" aria-label="${esc(T('pic.remove'))}"><img alt="" src="${esc(p.img)}"><span aria-hidden="true">×</span></button>`).join('');
  const notes = [...new Set(st.notes)].map(n => `<p class="pic-warn">${esc(n)}</p>`).join('');
  sheet(`<div id="picSheet"><div class="pic-thumbs">${thumbs}${loading ? `<span class="pic-thumb wait">${esc(T('pic.shrinking'))}</span>` : ''}</div>${notes}
    <textarea id="picCap" rows="2" maxlength="2000" placeholder="${esc(T('pic.caption'))}">${esc(cap)}</textarea>
    <p class="pic-to" id="picTo" data-key="${esc(w.key)}">${esc(w.text)}${w.how ? ` <button type="button" class="pic-how" id="picHow">${esc(T('pic.to.how'))}</button>` : ''}</p>
    ${st.pics.length ? picFirst(w) : ''}
    <button class="btn" id="picGo"${st.pics.length && !loading ? '' : ' disabled'}>${esc(T('pic.send'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button></div>`, el => {
    for (const b of el.querySelectorAll('.pic-thumb[data-i]')) b.onclick = () => { st.pics.splice(Number(b.dataset.i), 1); picSheet(st, false); };
    if (el.querySelector('#picHow')) el.querySelector('#picHow').onclick = () => sensesSheet();
    el.querySelector('#picGo').onclick = () => picGo(st, w);
  });
}
const picWait = ms => new Promise(r => setTimeout(r, ms));

async function picGo(st, w){
  if (!HP || picBusy || !st.pics.length) return;
  if (busy) { toast(T('pic.wait', { name: S.name })); return; }
  const c = HP.bind(), name = S.name, cap = ($('picCap') ? $('picCap').value : '').trim();
  picBusy = true; const go = $('picGo'); if (go) go.disabled = true;
  try {
    
    if (SN && SN.needsTest(settings) && !HP.moved(c)) {
      const line = $('picTo'); if (line) line.textContent = T('senses.try.working', { model: SN.see(settings).model });
      await SN.preflight(settings);
    }
    const d = HP.decide(settings);
    const ids = await HP.keep(c, st.pics);   
    if (!ids.length) { toast(T('pic.err.unreadable')); return; }
    if (SN && st.pics.length && !SN.told(w.place)) SN.markTold(w.place);
    closeSheet();
    
    if (HP.moved(c)) { await HP.away(c, cap, ids, d.seen); toast(T('pic.away', { name })); return; }
    for (let i = 0; i < 600 && busy; i++) await picWait(200);   
    if (HP.moved(c)) { await HP.away(c, cap, ids, d.seen); toast(T('pic.away', { name })); return; }
    const since = +M.now();
    await say(cap, Object.assign({ pic: { ids, seen: d.seen, why: d.why || undefined }, pictures: d.pictures }, d.pictures ? {} : { picsWhy: d.why }));
    
    if (HP.takes && !HP.takes() && await HP.marked(c, ids, d.seen, since, cap) && current === 'chat' && !HP.moved(c)) renderChat();
  } catch (e) { console.error(e); toast(T('pic.err.keep')); }
  finally { picBusy = false; }
}





async function herPicCarry(){
  if (!HP || typeof HP.carry !== 'function') return {};
  let o = HP.carry(settings);
  if (o.ask && o.ask.test && SN) {
    toast(T('senses.try.working', { model: SN.see(settings).model }));
    try { await SN.preflight(settings); } catch (e) { console.error(e); }
    o = HP.carry(settings);
  }
  
  if (!o.ask) return o.pictures ? o : { picsWhy: HP.decide(settings).why || '' };
  if (o.ask.test) return { picsWhy: 'untried' };   
  const svc = senseSvcName(o.ask.svc), w = { place: o.ask.place, svc, router: o.ask.router };
  const ok = await new Promise(res => {
    
    
    let said = false; const seen = new MutationObserver(() => { if (!$('picCarry') || !$('scrim').classList.contains('open')) end(false); });
    const end = v => { if (said) return; said = true; seen.disconnect(); res(v); };
    sheet(`<div id="picCarry">${picFirst(w)}<button class="btn" id="picCarryGo">${esc(T('pic.send'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button></div>`, el => {
      el.querySelector('#picCarryGo').onclick = () => { end(true); closeSheet(); };
    });
    seen.observe($('scrim'), { attributes: true, attributeFilter: ['class'] }); seen.observe($('sheet'), { childList: true });
  });
  if (!ok) return null;
  if (SN) SN.markTold(w.place);
  return { pictures: true };
}


function herPhotoEl(m){
  const p = HP && HP.picOf(m); if (!p) return null;
  const d = document.createElement('div'); d.className = 'b me pic'; d.dataset.pic = String(p.ids.length); d.dataset.ids = p.ids.join(' ');
  const grid = document.createElement('div'); grid.className = 'pic-grid'; grid.dataset.n = String(Math.min(4, p.ids.length)); d.appendChild(grid);
  const c = HP.bind();
  for (const id of p.ids){
    const img = document.createElement('img'); img.className = 'pic-img'; img.alt = T('pic.alt'); img.decoding = 'async'; grid.appendChild(img);
    HP.get(c, id).then(r => {
      if (!HP.isData(r)) { img.classList.add('gone'); return; }
      const log = d.closest('#log'), atEnd = log && log.scrollHeight - log.scrollTop - log.clientHeight < 40;
      img.onload = () => { if (log && atEnd) log.scrollTop = 1e9; };
      img.src = r.img; img.onclick = e => { e.stopPropagation(); picBig(r); };
    }).catch(() => img.classList.add('gone'));
  }
  return d;
}
const PIC_NOTE = { no: 'pic.note.no', nomind: 'pic.note.mind', refused: 'pic.note.refused' };



const PIC_WHY_NOTE = { untried: 'pic.note.untried', nomodel: 'pic.note.nomodel', left: 'pic.note.left', later: 'pic.note.later', untold: 'pic.note.untold' };
function picNote(m){
  const p = HP && HP.picOf(m), k = p && (p.seen === 'no' && PIC_WHY_NOTE[p.why] || PIC_NOTE[p.seen]); if (!k) return null;
  const s = document.createElement('button'); s.type = 'button'; s.className = 'sysline pic-note'; s.dataset.seen = p.seen; if (p.why) s.dataset.why = p.why;
  const again = !!(p.again && !p.done); if (again) s.dataset.again = '1';
  
  s.textContent = T(k, { name: S.name }) + (again ? ' · ' + T(p.why === 'cannot' ? 'pic.note.again.model' : 'pic.note.again') : ''); s.onclick = () => sensesSheet();
  return s;
}
function picBig(r){
  if (!HP || !HP.isData(r)) return;
  sheet(`<img class="ph-big" alt="${esc(T('pic.alt'))}" src="${esc(r.img)}"><button class="btn2" data-close>${esc(T('photo.close'))}</button>`);
}

if (HP) M.on((ev, d) => { if (ev === 'pictures' && current === 'chat' && d && d.contact === (M.currentId || '')) setTimeout(() => { if (current === 'chat') renderChat(); }, 0); });


function picNoteRedraw(ids){
  const log = $('log'), el = log && log.querySelector(`.b.me.pic[data-ids="${CSS.escape(ids.join(' '))}"]`); if (!el) return;
  const m = (M.store.msgs || []).find(x => HP.picOf(x) && HP.picOf(x).ids.join(' ') === ids.join(' ')); if (!m) return;
  let at = el; if (at.nextElementSibling && at.nextElementSibling.matches('.b.me:not(.pic)')) at = at.nextElementSibling;
  if (at.nextElementSibling && at.nextElementSibling.matches('.pic-note')) at.nextElementSibling.remove();
  const pn = picNote(m); if (pn) at.after(pn);
}
if (HP) M.on((ev, d) => { if (ev === 'settled' && current === 'chat' && d && d.contact === (M.currentId || '') && Array.isArray(d.photos)) for (const p of d.photos) { try { picNoteRedraw(p.ids || []); } catch (e) { console.error(e); } } });





const SNS = window.ModuSenses || null;
let photoOpen = false;   
function sensesSee(){
  const v = SNS ? SNS.see(settings) : { state: 'unknown', model: settings.model || '' }, name = S.name || T('photo.him'), model = v.model, svc = senseSvcName(v.svc);
  if (v.mind) return { v, big: T('senses.see.mind.no', { name }), sub: T('senses.see.mind.no', { name }) };
  const by = { yes: v.by === 'list' ? T('senses.see.list', { svc }) : T('senses.see.yes', { model }), maybe: T('senses.see.maybe'), unknown: T('senses.see.unknown'), nomodel: T('senses.see.nomodel'),
    no: v.by === 'name' ? T('senses.see.no.name') : T('senses.see.no') }[v.state] || T('senses.see.unknown');
  
  return { v, big: v.state === 'yes' ? T('senses.see.big.yes') : by, sub: by };
}
function renderSensesBlock(){
  const box = $('sensesBlock'); if (!box) return;
  if (!SNS) { box.innerHTML = ''; return; }
  const name = S.name || T('photo.him'), s = sensesSee(), P = window.ModuPhoto, ps = P ? P.settings() : null, prov = ps && P.provider(ps.provider);
  const send = P && P.ready() ? T('senses.send.yes', { svc: prov ? prov.name : '' }) : T('senses.send.no');
  const open = photoOpen;
  box.innerHTML = `<div class="gtitle">${esc(T('senses.title'))}</div>
<div class="group">
  <button class="opt" id="snSee"><span style="flex:1"><span>${esc(T('senses.see'))}</span><small id="snSeeV">${esc(s.sub)}</small></span><span class="val">›</span></button>
  <button class="opt" id="snSend" aria-expanded="${open}"><span style="flex:1"><span>${esc(T('senses.send', { name }))}</span><small>${esc(send)}</small></span><span class="val">${open ? '⌃' : '›'}</span></button>
  <button class="opt" id="snVoice" data-dev><span style="flex:1"><span>${esc(T('senses.voice', { name }))}</span><small id="snVoiceV"></small></span><span class="val">›</span></button>
  <button class="opt" id="snFace" data-dev><span style="flex:1"><span>${esc(T('senses.face', { name }))}</span><small id="snFaceV">${esc(T('senses.face.none'))}</small></span><span class="val">›</span></button>
  <div class="opt" id="snHear" data-dev><span style="flex:1"><span>${esc(T('senses.hear'))}</span><small id="snHearV"></small></span></div>
</div>
<div class="foot">${esc(T('senses.foot'))}</div>`;
  $('snSee').onclick = () => sensesSheet();
  
  $('snSend').onclick = () => { photoOpen = !photoOpen; const pb = $('photoBlock'); if (pb) pb.hidden = !photoOpen; renderSensesBlock(); if (photoOpen && typeof renderPhotoBlock === 'function') renderPhotoBlock(); };
  { const pb = $('photoBlock'); if (pb) pb.hidden = !open; }
  
  const va = typeof voiceApproved === 'function' ? voiceApproved() : null;
  $('snVoiceV').textContent = va ? T('senses.voice.phone', { voice: String(va.name || va.voice || va.engine || '') }) : T('senses.voice.none');
  $('snVoice').onclick = () => go('voice');
  
  $('snFace').onclick = () => go('body');
  Promise.resolve(M.bodyModel ? M.bodyModel() : null).then(f => { const el = $('snFaceV'); if (el && f) el.textContent = T('senses.face.vrm', { file: String(f.name || 'VRM') }); }).catch(() => {});
  
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, chrome = /Chrome\//.test(navigator.userAgent) && !/Edg\//.test(navigator.userAgent);
  $('snHearV').textContent = T(!SR ? 'senses.hear.no' : chrome ? 'senses.hear.google' : 'senses.hear.yes');
  applyDev();
}

function sensesSheet(){
  if (!SNS) return;
  const name = S.name || T('photo.him'), s = sensesSee(), v = s.v, svc = senseSvcName(v.svc), model = v.model;
  
  const yes = v.state === 'yes';
  const how = v.mind ? '' : { list: T(yes ? 'senses.see.how.list' : 'senses.see.how.list.no', { svc }), test: T(yes ? 'senses.see.how.test' : 'senses.see.how.test.no'), name: T('senses.see.how.name'), use: T('senses.see.how.use') }[v.by] || '';
  const who = v.mind ? T('pic.to.mind.no', { name }) + (v.mind.host ? ` (${v.mind.host})` : '') : v.state === 'nomodel' ? '' : v.state === 'yes' ? T('senses.see.who', { model, svc }) : v.state === 'no' ? T('senses.see.cant', { model, name }) : T('senses.see.who', { model, svc });
  const router = v.svc === 'openrouter' || v.svc === 'siliconflow';
  const to = v.mind ? '' : v.state === 'yes' ? T(router ? 'senses.see.to.router' : 'senses.see.to.chat', { svc }) : '';
  sheet(`<h3>${esc(T('senses.see'))}</h3>
  <p class="sn-big" id="snState" data-state="${esc(v.mind ? 'mind' : v.state)}">${esc(s.big)}</p>
  ${who ? `<p class="mnote" id="snWho">${esc(who)}</p>` : ''}${how ? `<p class="mnote" id="snHow">${esc(how)}</p>` : ''}
  ${!v.mind && v.state === 'no' ? `<p class="mnote">${esc(T('senses.see.pick'))}</p><button class="btn2" id="snSwitch">${esc(T('senses.see.switch'))} ›</button>` : ''}
  ${!v.mind && v.state !== 'nomodel' ? `<button class="btn2" id="snTry">${esc(T('senses.try'))}</button><p class="mnote">${esc(T('senses.try.note'))}</p><div class="opt why" id="snTryWhy" hidden></div>` : ''}
  ${v.state === 'nomodel' && !v.mind ? `<button class="btn2" id="snModel">${esc(T('senses.see.setmodel'))} ›</button>` : ''}
  <p class="mnote">${esc(T('senses.see.where', { name }))}${to ? ' ' + esc(to) : ''}</p>
  <button class="btn2" data-close>${esc(T('photo.close'))}</button>`, el => {
    const q = id => el.querySelector('#' + id);
    if (q('snTry')) q('snTry').onclick = () => sensesTry(el);
    if (q('snSwitch')) q('snSwitch').onclick = () => sensesSwitch();
    if (q('snModel')) q('snModel').onclick = () => { closeSheet(); go('settings'); setTimeout(() => { const r = $('sService'); if (r) r.scrollIntoView({ block: 'center' }); }, 300); };
  });
}

async function sensesTry(el){
  const b = el.querySelector('#snTry'), MS = window.ModuModelSetup || {};
  const model = SNS.see(settings).model;
  b.disabled = true; b.textContent = T('senses.try.working', { model });
  let r; try { r = await SNS.test(settings); } catch (e) { r = { ok: false, state: 'unknown', why: (e && e.code) || 'other', detail: String((e && e.message) || '') }; }
  b.disabled = false; b.textContent = T('senses.try');
  const text = r.why === 'yes' ? T('senses.try.yes', { model }) : r.why === 'wrong' ? T('senses.try.wrong', { model }) : r.why === 'refused' ? T('senses.try.refused', { model })
    : r.why === 'timeout' ? T('senses.try.timeout', { model }) : (MS.errWords ? MS.errWords({ code: r.why, message: r.detail }) : r.why);
  const raw = r.ok ? '' : r.detail ? [`${T('settings.modelname')}: ${model}`, r.status ? `HTTP ${r.status}` : '', r.detail].filter(Boolean).join('\n') : '';
  
  renderSensesBlock();
  if (!$('scrim').classList.contains('open') || !document.getElementById('snTryWhy')) return;
  sensesSheet();
  const w2 = document.getElementById('snTryWhy'); if (!w2) return;
  if (MS.showWhy) MS.showWhy(w2, { text, raw }); else { w2.hidden = false; w2.textContent = text; }
  w2.dataset.why = r.why;
}

async function sensesSwitch(){
  closeSheet();
  let list; try { list = await M.listModels(settings); } catch (e) {
    go('settings'); setTimeout(() => { const MS = window.ModuModelSetup; if (MS && MS.showWhy) MS.showWhy($('fetchWhy'), { text: MS.errWords(e), raw: MS.rawOf(e, settings) }); const r = $('fetchModels'); if (r) r.scrollIntoView({ block: 'center' }); }, 300);
    return;
  }
  const sees = (list || []).filter(m => Array.isArray(m.takes) && m.takes.includes('image'));
  modelSheet(sees.length ? sees : list || [], settings.model, m => {
    settings.model = m.id; persist(); if (Array.isArray(m.takes) && SNS) SNS.remember(settings, { see: m.takes.includes('image') ? 'yes' : 'no', by: 'list' });
    if (!$('s-settings').hidden) renderSettings(); else renderSensesBlock();
    toast(T('model.fetch.picked', { model: m.id }));
  });
}
if (SNS) M.on(ev => { if (ev === 'loaded' && !$('s-settings').hidden) renderSensesBlock(); });






var voiceMine = { who: '', rec: null };
var svcAudio = null, svcRun = null, svcNoted = false;

function voiceMineRec(){ return voiceMine && voiceMine.who && voiceMine.who === (M.currentId || '') ? voiceMine.rec : null; }

function voiceRecs(){
  const H = M.chatOf ? M.chatOf() : null, own = H && H.records ? H.records : null;
  const R = { get: async (t, i) => own ? own.get(t, i) : await M.records.get(t, i),
    put: async (t, r, o) => own ? own.put(t, r, o) : await M.records.put(t, r, o),
    remove: async (t, i) => own ? own.remove(t, i) : await M.records.remove(t, i) };
  return { H, R, who: M.currentId || '' };
}



const VOICE_REREAD = [1200, 4000];
function voiceMineLoad(again = 0){
  const c = voiceRecs();
  if (!again) voiceMine = { who: c.who, rec: null, wait: null };
  if (!c.R || !c.who || voiceMine.who !== c.who) return Promise.resolve(null);
  const p = Promise.resolve(c.R.get('voice', 'his')).then(r => {
    if (voiceMine.who !== c.who || (c.H && typeof c.H.same === 'function' && !c.H.same())) return null;
    const got = r && typeof r === 'object' && r.engine ? r : null;
    if (got) voiceMine.rec = got;
    if (!voiceMine.rec && again < VOICE_REREAD.length) setTimeout(() => { if (voiceMine.who === c.who && !voiceMine.rec) voiceMineLoad(again + 1); }, VOICE_REREAD[again]);
    if (typeof showVoice === 'function') showVoice();
    if (current === 'voice') renderVoiceSvc();
    return voiceMine.rec;
  }).catch(() => null).finally(() => { if (voiceMine.wait === p) voiceMine.wait = null; });
  voiceMine.wait = p;
  return p;
}

function voiceMineSure(){
  if (voiceMineRec()) return Promise.resolve(voiceMineRec());
  const who = M.currentId || '';
  if (voiceMine.who !== who) voiceMine = { who, rec: null, wait: null };
  return Promise.race([voiceMineLoad(1), new Promise(r => setTimeout(() => r(null), 3000))]);
}
M.on(ev => { if (ev === 'loaded') voiceMineLoad(); });


function voiceNow(){
  const card = typeof voiceApproved === 'function' ? voiceApproved() : null;
  if (!window.ModuVoices) return card && (!card.engine || card.engine === 'browser') ? { mode: 'phone', name: String(card.name || ''), dev: false, by: 'card' } : null;
  return window.ModuVoices.which({ mine: voiceMineRec(), card, dev: DEV });
}


function callVoiceSkip(){
  if (!window.ModuVoices) return false;
  let stored = ''; try { stored = localStorage.getItem('modu-callvoice') || ''; } catch {}
  return ModuVoices.testDoor({ host: location.hostname, dev: DEV === true, query: qs.get('callvoice') || '', stored });
}






let callNoVoiceWait = false;
function callNoVoice(){
  if (voiceNow() || callVoiceSkip()) return false;
  if (callNoVoiceWait) return true;
  const kind = callKindNext, who = M.currentId || '', from = current;
  if (window.ModuVoiceWire && ModuVoiceWire.ready()) svcUnlock();
  callNoVoiceWait = true;
  let hint = setTimeout(function tick(){ toast(T('call.dialing')); hint = setTimeout(tick, 1500); }, 300);
  voiceMineSure().then(() => {
    callNoVoiceWait = false; clearTimeout(hint);
    const tw = $('toast'); if (tw && tw.textContent === T('call.dialing')) tw.classList.remove('show');
    if ((M.currentId || '') !== who || current !== from) return;
    if (voiceNow()) { callKindNext = kind; go('call'); return; }
    callRefused();
  });
  return true;
}
function callRefused(){
  callKindNext = 'video';
  const name = S.name || T('photo.him'), svc = window.ModuVoiceWire && window.ModuVoiceWire.ready();
  if (!current) go('home');
  const stale = window.ModuVoiceWire && ModuVoiceWire.keyStale && ModuVoiceWire.keyStale();
  sheet(`<h3>${esc(T('voice.call.none', { name }))}</h3><p class="mnote">${esc(T(svc ? 'voice.call.pick' : 'voice.call.svc', { name }))}</p>${stale ? `<p class="mnote" data-vc="stale">${esc(T('voice.key.again'))}</p>` : ''}
  <button class="btn" data-vc="go">${esc(T('voice.call.go', { name }))}</button><button class="btn2" data-close>${esc(T('voice.call.no'))}</button>`, el => {
    el.querySelector('[data-vc="go"]').onclick = () => { closeSheet(); go('voice'); };
  });
  return true;
}





var svcOpen = false, svcPlayEnd = null;
function svcUnlock(){
  if (!window.ModuVoices) return;
  svcEndPlay();
  if (typeof svcHintGone === 'function') svcHintGone();
  vlogSound('unlock (silent clip) called');
  try { svcAudio = svcAudio || new Audio(); const clip = svcAudio.src = ModuVoices.silentWav(); svcOpen = true;
    if (vlogOn()) for (const ev of ['playing', 'ended']) svcAudio.addEventListener(ev, () => { if (svcAudio.src === clip) vlogSound('unlock ' + ev); }, { once: true });
    const p = svcAudio.play(); if (p && p.then) p.then(() => vlogSound('unlock resolved'), () => {}); if (p && p.catch) p.catch(e => { vlogSound('unlock rejected', { name: e && e.name, message: e && e.message }); if (e && e.name === 'NotAllowedError') svcOpen = false; }); } catch {}
}

function svcEndPlay(){ const f = svcPlayEnd; svcPlayEnd = null; if (f) f(); }

function svcStop(){
  vlogSound('stop (all his sound)');
  svcPending = null;
  const r = svcRun; svcRun = null; if (r) r.stop();
  svcEndPlay();
  if (svcAudio) try { svcAudio.pause(); svcAudio.removeAttribute('src'); svcAudio.load(); } catch {}
}




const SVC_START_MS = 12000, SVC_END_MS = 8000, SVC_QUIET = 0.003, SVC_SHORT = 0.05;

const PICK_MS = 45000;


function svcHollow(blob){
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OAC || !blob || typeof blob.arrayBuffer !== 'function') return Promise.resolve('');
  const look = (async () => {
    const ab = await blob.arrayBuffer(), ctx = new OAC(1, 1, 44100);
    let buf = null;
    try { buf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); } catch (e) { vlogSound('decode refused', { name: e && e.name, message: e && e.message }); return 'bad'; }
    if (!buf || buf.duration < SVC_SHORT) return 'silent';
    let peak = 0;
    for (let ch = 0; ch < buf.numberOfChannels; ch++){ const d = buf.getChannelData(ch); for (let i = 0; i < d.length; i += 3){ const v = Math.abs(d[i]); if (v > peak) peak = v; } }
    return peak < SVC_QUIET ? 'silent' : '';
  })().catch(() => '');
  return Promise.race([look, new Promise(r => setTimeout(() => r(''), 3000))]);
}
function svcPlay(blob, signal, moved){
  svcEndPlay();
  vlogSound('play.blob', { bytes: blob && blob.size, type: blob && blob.type });
  return svcHollow(blob).then(h => {
    vlogSound('play.decoded', { result: h || 'sound or not known' });
    if (signal && signal.aborted) return;
    if (h === 'silent') throw Object.assign(new Error(h), { code: h });
    return svcPlayNow(blob, signal, h === 'bad', moved);
  });
}




function svcLetGo(a){ try { a.removeAttribute('src'); a.load(); } catch {} }
function svcPlayNow(blob, signal, doubt, moved){
  svcEndPlay();
  return new Promise((res, rej) => {
    const a = svcAudio = svcAudio || new Audio(), url = URL.createObjectURL(blob);
    let done = false, began = false, far = 0;
    const dogs = [];
    const fin = (f, x) => { if (done) return; vlogSound('play.end', { ok: f === res, heard: f === res ? x : false, code: f === res ? '' : x && x.code, began, moved: far }); done = true; for (const d of dogs) clearTimeout(d); if (svcPlayEnd === stop) svcPlayEnd = null; a.onended = a.onerror = a.onplaying = a.ondurationchange = a.ontimeupdate = null; if (signal) signal.removeEventListener('abort', onAbort); svcLetGo(a); setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 0); f(x); };
    
    const stop = () => { try { a.pause(); } catch {} fin(res, began); };
    const stuck = () => { try { a.pause(); } catch {} fin(rej, Object.assign(new Error('play'), { code: 'play' })); };
    const onAbort = stop;
    if (signal){ if (signal.aborted) { fin(res); return; } signal.addEventListener('abort', onAbort); }
    svcPlayEnd = stop;
    let tu = false;
    a.ontimeupdate = () => { if (!tu) { tu = true; vlogSound('play.timeupdate first', { at: a.currentTime }); } if (a.currentTime > far) far = a.currentTime; if (moved && began && far >= SVC_SHORT) { const m = moved; moved = null; try { m(); } catch {} } };
    a.onended = () => {
      vlogSound('play.ended', { at: a.currentTime, duration: a.duration });
      if (a.currentTime > far) far = a.currentTime;
      if (began && far >= SVC_SHORT) { fin(res, true); return; }
      const code = doubt ? 'decode' : 'silent';
      fin(rej, Object.assign(new Error(code), { code }));
    };
    a.onerror = () => { vlogSound('play.error', Object.assign({ mediaError: a.error && a.error.code, message: a.error && a.error.message }, vlogEl(a))); fin(rej, Object.assign(new Error('play'), { code: doubt ? 'decode' : 'play' })); };
    a.onplaying = () => { vlogSound('play.playing', { at: a.currentTime }); began = true; };
    a.ondurationchange = () => { vlogSound('play.duration', { duration: a.duration }); if (isFinite(a.duration) && a.duration > 0) dogs.push(setTimeout(stuck, a.duration * 1000 + SVC_END_MS)); };
    dogs.push(setTimeout(() => { if (!began) { vlogSound('play.start limit (12 s)', vlogEl(a)); stuck(); } }, SVC_START_MS));
    a.src = url;
    vlogSound('play() called', Object.assign({ doubt: !!doubt }, vlogEl(a)));
    const p = a.play(); if (p && p.then) p.then(() => vlogSound('play() resolved'), e => vlogSound('play() rejected', { name: e && e.name, message: e && e.message }));
    if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError') svcOpen = false; fin(rej, Object.assign(new Error('play'), { code: e && e.name === 'NotAllowedError' ? 'locked' : 'play' })); });
  });
}





var svcPending = null;
function svcTapOpen(play = true){
  const v = voiceNow(); if (!v || v.mode !== 'service') return;
  if (svcOpen && !svcPending) return;
  svcUnlock();
  if (!play) return;
  const p = svcPending; svcPending = null;
  if (p && call && !call.ended) svcSpeak(p.t, p.cb, p.v);
}


function voiceWords(t){
  let s = String(t == null ? '' : t);
  if (window.ModuStickers) s = ModuStickers.strip(s);
  if (M.photoTags) { try { s = M.photoTags(s, '').text; } catch {} }
  return window.ModuVoices ? ModuVoices.spoken(s) : '';
}




function svcMayRead(m, fresh){
  if (current !== 'chat' || document.visibilityState !== 'visible' || !svcOpen) return false;
  if (!m || m.is_user) return false;
  if (fresh) return true;
  const t = M.msgDate ? M.msgDate(m) : 0;
  return !!t && Date.now() - t < 2 * 60 * 1000;
}



var svcHinted = false;
function svcLockedHint(m, fresh){
  if (svcOpen || svcHinted || current !== 'chat' || document.visibilityState !== 'visible' || !m || m.is_user) return;
  const t = M.msgDate ? M.msgDate(m) : 0;
  if (!fresh && !(t && Date.now() - t < 2 * 60 * 1000)) return;
  const log = $('log'); if (!log) return;
  svcHinted = true;
  const d = document.createElement('div'); d.className = 'vs-locked'; d.setAttribute('role', 'button'); d.tabIndex = 0;
  d.style.cssText = 'margin:6px auto;padding:4px 12px;font-size:12px;opacity:.7;text-align:center;cursor:pointer';
  d.textContent = '▶ ' + T('voice.locked', { name: S.name || T('photo.him') });
  d.onclick = e => { e.stopPropagation(); svcUnlock(); };
  log.appendChild(d); log.scrollTop = 1e9;
}
function svcHintGone(){ for (const x of document.querySelectorAll('.vs-locked')) x.remove(); }





function svcSpeak(t, cb = {}, v = voiceNow()){
  svcStop();
  const E = v && v.mode === 'service' && window.ModuVoices ? ModuVoices.get(v.engine) : null;
  const inCall = !!(cb.call && call && !call.ended);
  if (E && !svcOpen && inCall && voiceWords(t)) { svcPending = { t, cb, v }; vlogSound('his answer waits for her tap (sound locked)'); svcLockedCall(); if (cb.end) cb.end(false); return; }
  const words = E && svcOpen ? voiceWords(t) : '';
  if (!E || !words) { if (cb.end) cb.end(false); return; }
  const run = svcRun = ModuVoices.lines({ text: words, whole: !!cb.whole,
    fetchLine: (p, signal) => { vlogSound('svc.fetch', { engine: v.engine, len: p.length }); const q = Promise.resolve(E.speak(p, { model: v.model, voice: v.voice, signal, seen: vlogSeen })); q.catch(e => vlogSound('svc.fetch.failed', { code: e && e.code, status: e && e.status })); return q; },
    play: svcPlay,
    onStart: () => { if (svcRun === run && cb.start) cb.start(); },
    onEnd: ok => { if (cb.end) cb.end(ok); },
    onFail: e => { if (e && e.code === 'locked' && inCall && call && !call.ended) { svcPending = { t, cb, v }; vlogSound('his answer waits for her tap (sound locked)'); svcLockedCall(); return; } if (cb.fail) { cb.fail(e); return; } svcNote(e); } });   
}
function svcLockedCall(){
  if (!call || call.lockNoted) return;
  call.lockNoted = true;
  toast(T('voice.call.locked', { name: S.name || T('photo.him') }));
}
function svcNote(e){
  const code = (e && e.code) || 'other';
  if (code === 'stopped') return;
  
  if (call) { const n = call.voiceNoted = call.voiceNoted instanceof Set ? call.voiceNoted : new Set(); if (n.has(code)) return; n.add(code); }
  else { const n = svcNoted = svcNoted instanceof Set ? svcNoted : new Set(); if (n.has(code)) return; n.add(code); }
  toast(T('voice.line.fail', { name: S.name || T('photo.him') }) + ' · ' + T(voiceErrKey(code), { name: S.name || T('photo.him') }));
}
const VOICE_ERRS = ['nokey', 'nomodel', 'net', 'slow', 'cut', 'big', 'notaudio', 'format', 'key', 'money', 'busy', 'refused', 'voice', 'model', 'noservice', 'locked', 'play', 'silent', 'decode'];
function voiceErrKey(code){ return 'voice.err.' + (VOICE_ERRS.includes(code) ? code : 'other'); }


function renderVoiceSvc(){
  const box = $('voiceSvcBlock'); if (!box) return;
  const VW = window.ModuVoiceWire;
  if (!VW || !window.ModuVoices) { box.innerHTML = ''; return; }
  const name = S.name || T('photo.him'), s = VW.settings(), P = VW.service(s.service), v = voiceNow(), mine = voiceMineRec();
  const cs = VW.chatService(), csName = cs && typeof photoChatName === 'function' ? photoChatName(cs) : '';
  const his = !v ? T('voice.his.none', { name }) : v.mode === 'service' ? T('voice.his.svc', { voice: v.voice || T('voice.his.dflt'), model: v.model }) : T('voice.his.phone', { voice: v.name || T('voice.voice.default') });
  const svcName = p => p.id === 'chat' ? T('voice.svc.chat') + (csName ? ` · ${csName}` : '') : p.id === 'compat' ? T('voice.svc.compat') : p.name;
  const sub = !P ? T('voice.svc.none.sub', { name }) : P.chat ? (cs ? T('voice.svc.sub.chat', { svc: csName }) : T('voice.err.nochat')) : T('voice.svc.sub.' + P.id);
  box.innerHTML = `<div class="gtitle">${esc(T('voice.his.title', { name }))}</div>
<div class="group">
  <div class="opt" id="vsHis"><span style="flex:1"><span>${esc(his)}</span>${v && v.by === 'card' ? `<small>${esc(T('voice.his.bycard'))}</small>` : ''}${v && v.dev ? `<small>${esc(T('voice.his.devonly'))}</small>` : ''}</span></div>
  <button class="opt" data-vs="pick"><span>${esc(T('voice.his.pick', { name }))}</span><span class="val">›</span></button>
  ${mine ? `<button class="opt" data-vs="clear"><span>${esc(T('voice.his.clear', { name }))}</span><span class="val">›</span></button>` : ''}
</div>
<div class="gtitle">${esc(T('voice.svc.title'))}</div>
<div class="group">
  <button class="opt" data-vs="svc"><span style="flex:1"><span>${esc(T('voice.svc'))}</span><small>${esc(sub)}</small></span><span class="val">${esc(P ? (P.chat ? T('voice.svc.chat.short') : P.id === 'compat' ? T('voice.svc.compat.short') : P.name) : T('voice.svc.none'))} ›</span></button>
  ${P && P.needsBase ? `<label class="opt"><span>${esc(T('photo.base'))}</span><input data-vsf="base" spellcheck="false" autocapitalize="off" inputmode="url" placeholder="${esc(T('photo.base.empty'))}" value="${esc(s.base)}"></label>` : ''}
  ${P && !P.chat ? `<label class="opt"><span>${esc(T('photo.key'))}</span><input data-vsf="key" type="password" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="${esc(s.key ? VW.masked(s.key) : T(P.needsBase ? 'voice.key.empty.relay' : 'photo.key.empty'))}" value=""></label>
  ${VW.keyStale && VW.keyStale() ? `<div class="opt why" id="vsStale">${esc(T('voice.key.again'))}</div>` : ''}
  ${P.keyUrl ? `<a class="opt" href="${esc(P.keyUrl)}" target="_blank" rel="noopener noreferrer"><span>${esc(T('photo.key.where', { svc: P.name }))}</span><span class="val">›</span></a>` : ''}` : ''}
  ${P ? `<label class="opt"><span>${esc(T('voice.model'))}</span><input data-vsf="model" spellcheck="false" autocapitalize="off" placeholder="${esc(T('voice.model.empty'))}" value="${esc(s.model)}"></label>
  <button class="opt" data-vs="models"><span>${esc(T('voice.models'))}</span><span class="val">›</span></button>
  <button class="opt" data-vs="try"><span style="flex:1"><span>${esc(T('voice.svc.try'))}</span><small>${esc(T('voice.svc.try.sub'))}</small></span><span class="val">›</span></button>
  <div class="opt why" id="vsWhy" hidden></div>
  <button class="opt" data-vs="forget"><span>${esc(T('voice.svc.forget'))}</span><span class="val">›</span></button>` : ''}
</div>
<div class="foot">${esc(T('voice.svc.foot', { name }))}</div>`;
  const q = sel => box.querySelector(sel);
  q('[data-vs="pick"]').onclick = () => voicePickSheet();
  if (q('[data-vs="clear"]')) q('[data-vs="clear"]').onclick = () => voiceChoose(null);
  q('[data-vs="svc"]').onclick = () => choose(T('voice.svc'), [['', T('voice.svc.none')]].concat(VW.SERVICES.map(p => [p.id, svcName(p)])), s.service, x => {
    if (x === s.service) return;
    VW.save({ service: x, key: '' }); renderVoiceSvc();   
  });
  if (!P) return;
  for (const i of box.querySelectorAll('[data-vsf]')) i.onchange = () => { const x = i.value.trim(); if (i.dataset.vsf === 'key' && !x) return; VW.save({ [i.dataset.vsf]: x }); if (i.dataset.vsf !== 'key') renderVoiceSvc(); else i.value = ''; };
  
  const keep = () => { for (const f of ['base', 'key', 'model']) { const el = q(`[data-vsf="${f}"]`), x = el ? el.value.trim() : ''; if (x) VW.save({ [f]: x }); } };
  q('[data-vs="models"]').onclick = async () => {
    keep();
    const b = q('[data-vs="models"] .val'); if (b) b.textContent = '…';
    try {
      const list = await VW.models();
      if (b) b.textContent = '›';
      if (!list.length) { voiceWhy(T('voice.err.nomodels')); return; }
      choose(T('voice.model'), list.map(m => [m.id, m.id + (m.format ? '' : ' ' + T('voice.model.pcm')), !m.format]), VW.settings().model, x => { VW.save({ model: x }); renderVoiceSvc(); });
    } catch (e) { if (b) b.textContent = '›'; voiceWhy(T(e && e.code === 'noservice' ? 'voice.err.nomodels.list' : voiceErrKey(e && e.code), { name }), e); }
  };
  
  q('[data-vs="try"]').onclick = () => { keep(); svcUnlock(); voiceSvcTry(); };
  q('[data-vs="forget"]').onclick = () => { svcStop(); VW.forget(); renderVoiceSvc(); showVoice(); toast(T('voice.svc.forgot')); };
}
function voiceWhy(text, e){
  const w = $('vsWhy'); if (!w) { toast(text); return; }
  const raw = e && (e.status || e.detail) ? [e.status ? 'HTTP ' + e.status : '', e.detail || ''].filter(Boolean).join('\n') : '';
  const MS = window.ModuModelSetup;
  if (MS && MS.showWhy) MS.showWhy(w, { text, raw }); else { w.hidden = false; w.textContent = text + (raw ? '\n' + raw : ''); }
}


async function voiceFirst(model){
  const VW = window.ModuVoiceWire, v = voiceNow();
  if (v && v.mode === 'service' && v.model === model && v.voice) return { voice: v.voice, m: null };
  let list = []; try { list = await VW.models(); } catch {}
  return { voice: '', m: list.find(x => x.id === model) || null };
}
async function voiceSvcTry(){
  const VW = window.ModuVoiceWire, name = S.name || T('photo.him'), s = VW.settings();
  if (!s.model) { voiceWhy(T('voice.err.nomodel')); return; }
  voiceWhy(T('voice.try.working', { model: s.model }));
  const f = await voiceFirst(s.model);
  if (f.m && !f.m.format) { voiceWhy(T('voice.err.format')); return; }
  if (!f.voice) { voiceWhy(T('voice.try.pick', { name })); voicePickSheet(); return; }
  const t0 = Date.now();
  try {
    const blob = await VW.speak(voiceWords(T('voice.try.line')), { model: s.model, voice: f.voice });
    const secs = Math.max(1, Math.round((Date.now() - t0) / 1000));
    await svcPlay(blob);
    voiceWhy(T(secs > 4 ? 'voice.try.ok.slow' : 'voice.try.ok', { model: s.model, voice: f.voice, n: secs }));
  } catch (e) { voiceWhy(T(voiceErrKey(e && e.code), { name }), e); }
}



const voiceHeard = new Map(), voiceGot = new Map();
async function voicePickSheet(){
  const VW = window.ModuVoiceWire, name = S.name || T('photo.him'), s = VW.settings(), who = M.currentId || '';
  const ready = VW.ready() && !!s.model;
  let m = null, err = null;
  if (ready) { try { m = (await VW.models()).find(x => x.id === s.model) || null; } catch (e) { err = e; } }
  if ((M.currentId || '') !== who) return;
  const voices = m && m.voices ? m.voices : null, mine = voiceMineRec();
  
  if (vlogOn() && m) { vlogKnown.add(String(m.id)); for (const x of voices || []) vlogKnown.add(String(x)); }
  
  
  
  const sug = window.ModuVoices ? ModuVoices.suggest(cardVoice()) : null, sugE = sug && ModuVoices.ready(sug.engine) ? ModuVoices.get(sug.engine) : null;
  const sugOk = !!(sugE && (sug.engine !== 'wire' || sug.model));
  const sugRow = sugOk ? `<div class="gtitle">${esc(T('voice.list.card'))}</div><div class="group"><div class="opt vs-row"><span class="vs-name">${esc(sug.voice)} · ${esc(sug.model)}${mine && mine.voice === sug.voice && mine.model === sug.model ? ' ✓' : ''}</span><button class="btn2 vs-play" data-sug-play>▶</button><button class="btn2 vs-use" data-sug-use ${voiceHeard.has(sug.model + '|' + sug.voice) ? '' : 'hidden'}>${esc(T('voice.pick.use'))}</button></div></div>` : '';
  
  
  const row = id => `<div class="opt vs-row"><span class="vs-name">${esc(id)}${mine && mine.voice === id && mine.model === s.model ? ' ✓' : ''}</span><button class="btn2 vs-play" data-play="${esc(id)}" aria-label="${esc(T('voice.try'))}">▶</button><button class="btn2 vs-use" data-use="${esc(id)}" ${voiceHeard.has(s.model + '|' + id) ? '' : 'hidden'}>${esc(T('voice.pick.use'))}</button></div>`;
  sheet(`<h3>${esc(T('voice.pick.title', { name }))}</h3>
  ${sugRow}
  ${!ready ? `<p class="mnote">${esc(T(VW.ready() ? 'voice.pick.nomodel' : 'voice.pick.nosvc'))}</p>` : `<p class="mnote">${esc(T('voice.pick.cost', { model: s.model }))}</p>
  ${m && !m.format ? `<p class="mnote">${esc(T('voice.err.format'))}</p>` : voices ? `<p class="mnote">${esc(T('voice.pick.hear'))}</p>${m && m.mixed ? `<p class="mnote" data-mixed>${esc(T('voice.pick.mixed'))}</p>` : ''}${voices.length > 12 ? `<input class="vs-find" data-find placeholder="${esc(T('voice.pick.find'))}">` : ''}<div class="group vs-list">${voices.map(row).join('')}</div>`
    : `<p class="mnote">${esc(T(err ? voiceErrKey(err.code) : 'voice.pick.type.note', { name }))}</p><div class="group"><label class="opt"><input data-own placeholder="${esc(T('voice.pick.type'))}" spellcheck="false" autocapitalize="off"></label><div class="opt vs-row"><span class="vs-name"></span><button class="btn2 vs-play" data-play-own>▶</button><button class="btn2 vs-use" data-use-own hidden>${esc(T('voice.pick.use'))}</button></div></div>`}`}
  <p class="mnote" data-said hidden></p>
  ${vlogOn() ? `<div class="gtitle">${esc(T('voice.log.title'))}</div><div data-vlog-box><p class="mnote">${esc(T('call.log.note'))}</p><pre class="vlog" data-vlog style="white-space:pre-wrap;word-break:break-all;font-size:11px;max-height:40vh;overflow:auto;user-select:text;-webkit-user-select:text"></pre><button class="btn2" data-vlog-copy>${esc(T('call.log.copy'))}</button></div>` : ''}
  ${DEV ? `<div class="gtitle">${esc(T('voice.list.phone'))}</div><div class="group"><button class="opt" data-phone><span>${esc(T('voice.pick.phone', { name }))}</span><span class="val">›</span></button></div>` : ''}
  <button class="btn2" data-close>${esc(T('photo.close'))}</button>`, el => {
    const said = el.querySelector('[data-said]');
    
    
    const tell = (t, btn) => { const row = btn && btn.closest('.vs-row'); if (t && row && row.parentNode) row.after(said); said.hidden = !t; said.textContent = t || ''; if (t) try { said.scrollIntoView({ block: 'nearest' }); } catch {} };
    
    const logBox = el.querySelector('[data-vlog-box]');
    if (logBox) { if (!vlogs.pick) vlogBegin('pick'); vlogBind(logBox, 'pick'); }
    let tries = 0;
    const play = async (model, id, btn, use, E = VW) => {
      svcUnlock();   
      const k = model + '|' + id, mine = ++tries;
      btn.disabled = true; btn.textContent = '…'; tell('');
      vlogAdd('pick', 'tap', { n: mine, model, voice: id, kept: voiceGot.has(k) });
      
      
      
      
      
      let fetched = false, late = null, gaveUp = false;
      const limit = new Promise((_, rej) => { late = setTimeout(() => { gaveUp = true; vlogAdd('pick', 'tap time limit', Object.assign({ n: mine, fetched }, svcAudio ? vlogEl(svcAudio) : {})); rej(Object.assign(new Error('late'), { code: fetched ? 'play' : 'slow' })); if (fetched) svcEndPlay(); }, PICK_MS); });
      try {
        const run = (async () => {
          let blob = voiceGot.get(k);
          if (!blob) { blob = await E.speak(voiceWords(T('voice.try.line')), { model, voice: id, seen: d => vlogAdd('pick', 'svc.answer', { n: mine, status: d.status, type: d.type, bytes: d.bytes, head: d.head, kind: d.kind || 'none', asked: d.asked }) }); voiceGot.set(k, blob); }
          if (gaveUp) return false;   
          fetched = true;
          if (tries === mine) btn.textContent = '■';
          
          
          return svcPlay(blob, undefined, () => { clearTimeout(late); vlogAdd('pick', 'tap sound moving (limit off)', { n: mine }); });
        })();
        run.catch(() => {});
        const got = await Promise.race([run, limit]);
        
        if (got === true) { voiceHeard.set(k, true); if (use) use.hidden = false; vlogAdd('pick', 'tap heard', { n: mine }); }
        else if (tries === mine) { vlogAdd('pick', 'tap no sound', { n: mine, got: String(got) }); tell(T('voice.err.play', { name }), btn); }
      } catch (e) {
        voiceGot.delete(k);
        vlogAdd('pick', 'tap failed', { n: mine, code: e && e.code, status: e && e.status });
        if (tries === mine) tell(T(voiceErrKey(e && e.code), { name }) + (e && e.detail ? '\n' + e.detail.slice(0, 200) : ''), btn);
      }
      clearTimeout(late);
      btn.disabled = false; btn.textContent = '▶';
    };
    const pick = async (model, id, engine = 'wire') => { if ((M.currentId || '') !== who) { closeSheet(); return; } if (!voiceHeard.has(model + '|' + id)) return; await voiceChoose({ engine, model, voice: id }); closeSheet(); toast(T('voice.pick.done', { name, voice: id })); };
    for (const b of el.querySelectorAll('[data-play]')) b.onclick = () => play(s.model, b.dataset.play, b, el.querySelector(`[data-use="${CSS.escape(b.dataset.play)}"]`));
    for (const b of el.querySelectorAll('[data-use]')) b.onclick = () => pick(s.model, b.dataset.use);
    if (sugOk){ const pb = el.querySelector('[data-sug-play]'), ub = el.querySelector('[data-sug-use]'); pb.onclick = () => play(sug.model, sug.voice, pb, ub, sugE); ub.onclick = () => pick(sug.model, sug.voice, sug.engine); }
    const own = el.querySelector('[data-own]');
    if (own) {
      const pb = el.querySelector('[data-play-own]'), ub = el.querySelector('[data-use-own]');
      own.oninput = () => { ub.hidden = !voiceHeard.has(s.model + '|' + own.value.trim()); };
      pb.onclick = () => { const id = own.value.trim(); if (id) play(s.model, id, pb, ub); };
      ub.onclick = () => { const id = own.value.trim(); if (id) pick(s.model, id); };
    }
    const find = el.querySelector('[data-find]');
    if (find) find.oninput = () => { const x = find.value.trim().toLowerCase(); for (const r of el.querySelectorAll('.vs-row')) r.hidden = !!x && !r.textContent.toLowerCase().includes(x); };
    const ph = el.querySelector('[data-phone]');
    if (ph) ph.onclick = async () => {
      const v = hisVoice('');   
      await voiceChoose({ engine: 'browser', name: look.voiceName || (v && v.name) || '', dev: true });
      closeSheet(); toast(T('voice.pick.done', { name, voice: T('voice.his.phone.short') }));
    };
  });
}

function cardVoice(){
  const c = S.card && S.card.extensions && S.card.extensions.modu && S.card.extensions.modu.voice, p = M.params ? M.params.get() : null;
  return [p && p.voice, c].find(x => x && typeof x === 'object') || null;
}


async function voiceChoose(rec){
  const c = voiceRecs(); if (!c.R || !c.who) return;
  try {
    if (rec) { const r = Object.assign({ id: 'his', by: 'her', at: Date.now() }, rec); await c.R.put('voice', r, { app: 'voice' }); if (voiceMine.who === c.who) voiceMine.rec = r; }
    else { await c.R.remove('voice', 'his'); if (voiceMine.who === c.who) voiceMine.rec = null; }
  } catch { toast(T('voice.pick.fail')); }
  showVoice();
  if (current === 'voice') renderVoice();
}

voiceMineLoad();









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







var vbNow = null, vbDrawn = null;
var vbOpen = new WeakSet(), vbWhyOf = new WeakMap();


var VB_MAX_SECS = 20;

function vbCan(){
  const n = typeof voiceNow === 'function' ? voiceNow() : null;
  return !!(n && (n.mode === 'service' || (n.mode === 'phone' && 'speechSynthesis' in window)));
}
function vbActive(){ return look.voiceBubble === true && vbCan(); }

function vbWhyOff(){
  const mine = typeof voiceMineRec === 'function' ? voiceMineRec() : null;
  const svc = mine && mine.engine && mine.engine !== 'browser' && mine.engine !== 'phone';
  return svc ? 'voice.bubble.off.svc' : 'voice.bubble.off.voice';
}



function vbSecs(words){
  const s = String(words || '');
  const han = (s.match(/[぀-ヿ㐀-䶿一-鿿가-힯豈-﫿]/g) || []).length;
  const lat = (s.match(/[A-Za-z0-9]+(?:['’][A-Za-z]+)*/g) || []).length;
  return Math.max(1, Math.ceil(han / 4 + lat / 2.5));
}

function vbSay(parts){ return parts.filter(p => p.kind === 'say').map(p => p.text).join('\n'); }



function vbFits(m, parts){
  if (!m || m.is_user || m.is_system || isGone(m) || cardKind(m) || cardApp(m) || isSceneMsg(m)) return null;
  parts = parts || hisParts(m);
  if (!parts.length || parts.some(p => p.kind !== 'say' && p.kind !== 'act')) return null;
  const text = vbSay(parts), words = text && typeof voiceWords === 'function' ? voiceWords(text) : '';
  if (!words) return null;
  const secs = vbSecs(words);
  return secs > VB_MAX_SECS ? null : { text, secs };
}







var VB_CHANCE = 30, VB_CHANCE_REACH = 60, VB_DAY_MAX = 3;

function vbRoll(key){
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++){ h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h % 100;
}
function vbLucky(m){
  const x = m.extra || {}, key = String(x.modu_id || m.send_date || '');
  if (!key) return false;
  const reach = !!(x.modu_reach && typeof x.modu_reach === 'object' && x.modu_reach.kind !== 'reply-later');
  return vbRoll(key) < (reach ? VB_CHANCE_REACH : VB_CHANCE);
}
function vbDayOf(m){ const d = M.msgDate ? M.msgDate(m) : null; return d && !isNaN(d) ? d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() : ''; }

var vbTick = null;
function vbChosen(m){
  const day = vbDayOf(m); if (!day) return false;
  if (!vbTick){ vbTick = { days: null, picked: new Map() }; Promise.resolve().then(() => { vbTick = null; }); }
  if (!vbTick.days){ const days = new Map(); for (const x of S.msgs) { if (!x || x.is_user) continue; const k = vbDayOf(x); if (!k) continue; if (!days.has(k)) days.set(k, []); days.get(k).push(x); } vbTick.days = days; }
  let set = vbTick.picked.get(day);
  if (!set){
    set = new Set();
    for (const x of vbTick.days.get(day) || []) { if (set.size >= VB_DAY_MAX) break; if (vbLucky(x) && vbFits(x)) set.add(x); }
    vbTick.picked.set(day, set);
  }
  return set.has(m);
}


function voiceEls(m, parts){
  const on = vbActive(); vbDrawn = on;
  if (!on || !parts) return null;
  const fit = vbFits(m, parts); if (!fit || !vbChosen(m)) return null;
  const text = fit.text, secs = fit.secs;
  const said = parts.filter(p => p.kind === 'say').map(partWords).join('\n');
  const out = []; let put = false;
  for (const p of parts){
    if (p.kind !== 'say') { out.push(own(partEl(p, m), m, partWords(p))); continue; }
    if (put) continue; put = true;
    out.push(own(vbEl(m, secs), m, said));
    const f = ofMsg(vbFoot(m), m); f.vbQuiet = true; out.push(f);
    if (vbOpen.has(m)) { const t = own(vbText(text), m, said); t.vbQuiet = true; out.push(t); }
  }
  return out;
}


function vbEl(m, secs){
  const d = document.createElement('div'); d.className = 'b ta vb'; d.setAttribute('role', 'button'); d.tabIndex = 0;
  d.style.setProperty('--vbs', String(secs)); d.dataset.secs = String(secs);
  d.innerHTML = '<svg class="vb-g" viewBox="0 0 16 16" aria-hidden="true"><path class="vb-play" d="M4.5 2.8v10.4L13 8z"/><rect class="vb-stop" x="4" y="4" width="8" height="8" rx="1.5"/></svg><span class="vb-w" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="vb-s"></span>';
  d.querySelector('.vb-s').textContent = secs + '″';
  vbMark(d, !!(vbNow && vbNow.m === m));
  d.onclick = () => vbTap(m);
  d.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vbTap(m); } };
  return d;
}
function vbMark(d, on){
  d.classList.toggle('vb-on', on); d.setAttribute('aria-pressed', String(on));
  d.setAttribute('aria-label', on ? T('chat.vb.stop') : T('chat.vb.label', { n: d.dataset.secs }));
}

function vbFoot(m){
  const f = document.createElement('div'); f.className = 'vb-foot';
  f.innerHTML = '<button type="button" class="vb-conv"></button><span class="vb-why" role="status"></span>';
  const b = f.querySelector('.vb-conv');
  b.textContent = T(vbOpen.has(m) ? 'chat.vb.hide' : 'chat.vb.conv'); b.setAttribute('aria-expanded', String(vbOpen.has(m)));
  b.onclick = () => vbFlip(m, f);
  f.querySelector('.vb-why').textContent = vbWhyOf.get(m) || '';
  return f;
}

function vbText(text){ const t = bubble(text, false); t.classList.add('vb-text'); return t; }

function vbFlip(m, foot){
  const open = !vbOpen.has(m);
  if (open) vbOpen.add(m); else vbOpen.delete(m);
  const b = foot.querySelector('.vb-conv'); b.textContent = T(open ? 'chat.vb.hide' : 'chat.vb.conv'); b.setAttribute('aria-expanded', String(open));
  const next = foot.nextElementSibling, shown = next && next.classList.contains('vb-text') ? next : null;
  if (!open) { if (shown) shown.remove(); return; }
  if (shown) return;
  const v = foot.previousElementSibling, said = v && v.moduPart != null ? v.moduPart : '';
  const parts = hisParts(m), t = own(vbText(vbSay(parts)), m, said);
  foot.after(t);
  
  const log = $('log'), below = log ? t.getBoundingClientRect().bottom - log.getBoundingClientRect().bottom : 0;
  if (below > 0) log.scrollTop += below + 8;
}

function vbPaint(){ for (const d of document.querySelectorAll('#log .vb')) vbMark(d, !!(vbNow && d.moduMsg === vbNow.m)); }
function vbWhy(m, text){
  if (text) vbWhyOf.set(m, text); else vbWhyOf.delete(m);
  for (const d of document.querySelectorAll('#log .vb')) if (d.moduMsg === m) { const f = d.nextElementSibling, w = f && f.querySelector('.vb-why'); if (w) w.textContent = text || ''; }
}


function vbTap(m){
  if (vbNow && vbNow.m === m) { vbStop(); return; }
  const parts = hisParts(m), text = vbSay(parts);
  if (!text) return;
  if (typeof svcUnlock === 'function') svcUnlock();
  const n = typeof voiceNow === 'function' ? voiceNow() : null, phone = !(n && n.mode === 'service');
  const run = vbNow = { m, stopped: false, failed: '', sync: true, started: false, who: M.currentId || '' };
  vbWhy(m, ''); vbPaint();
  const name = S.name || T('photo.him');
  speak(text, { whole: true,
    start: () => { run.started = true; },
    fail: e => { run.failed = (e && e.code) || 'other'; },
    end: ok => {
      if (vbNow !== run) return;   
      vbNow = null; vbPaint();
      
      
      const code = run.failed || (!ok && !run.stopped && (run.sync || (phone && !run.started)) ? 'other' : '');
      if (code && code !== 'stopped' && typeof voiceErrKey === 'function') vbWhy(m, T(voiceErrKey(code), { name }));
    } });
  run.sync = false;
}
function vbStop(){
  const r = vbNow; if (!r) return;
  r.stopped = true; vbNow = null;
  if (typeof svcStop === 'function') svcStop();
  if ('speechSynthesis' in window) try { speechSynthesis.cancel(); } catch {}
  vbPaint();
}


function vbLeave(){ vbStop(); }
M.on(ev => { if (ev === 'loaded' && vbNow && vbNow.who !== (M.currentId || '')) vbStop(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) vbStop(); });


function vbSync(){
  if (vbDrawn === null || typeof current === 'undefined' || current !== 'chat') return;
  if (vbActive() !== vbDrawn) renderChat();
}

function renderVoiceBubble(){
  const row = $('vbSwitch'); if (!row) return;
  const name = S.name || T('photo.him'), can = vbCan(), n = can ? voiceNow() : null;
  $('vbSw').classList.toggle('on', can && look.voiceBubble === true);
  $('vbTitle').textContent = T('voice.bubble', { name });
  $('vbSub').textContent = T(!can ? vbWhyOff() : n.mode === 'service' ? 'voice.bubble.sub' : 'voice.bubble.sub.phone', { name });
  row.setAttribute('aria-disabled', String(!can));
}
if ($('vbSwitch')) $('vbSwitch').onclick = () => {
  if (!vbCan()) { toast(T(vbWhyOff(), { name: S.name || T('photo.him') })); renderVoiceBubble(); return; }
  look.voiceBubble = look.voiceBubble !== true; saveLook();
  if (!look.voiceBubble) vbStop();
  renderVoiceBubble();
};







const VLOG_MAX = 800;
const vlogs = { call: null, pick: null };
const vlogOn = () => DEV === true;
function vlogBegin(which){
  if (!vlogOn()) { vlogs[which] = null; return; }
  vlogs[which] = { t0: performance.now(), lines: [], seen: null };
  vlogAdd(which, 'ua', { ua: navigator.userAgent });
  let as = 'none'; try { as = navigator.audioSession ? String(navigator.audioSession.type) : 'none'; } catch {}
  vlogAdd(which, 'audioSession', { exists: !!navigator.audioSession, session: as });
}

const vlogCodes = () => new Set([...(typeof VOICE_ERRS !== 'undefined' ? VOICE_ERRS : []), 'stopped', 'other', 'late']);


const vlogKnown = new Set();
const VLOG_KEYISH =/\bsk-|bearer|token|secret|api[-_ ]?key|[A-Za-z0-9_-]{24,}/i;


function vlogSafe(k, v){
  if (v == null) return String(v);
  if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v * 1000) / 1000) : String(v);
  if (typeof v === 'boolean') return String(v);
  const s = String(v);
  if (k === 'ua') return /^[\x20-\x7e]{1,400}$/.test(s) && !/\/\/|[?=@]/.test(s) ? s : '·';
  
  if (k === 'type') { const m = s.split(';')[0].trim().toLowerCase(); return /^[a-z0-9.+-]{1,40}\/[a-z0-9.+-]{1,60}$/.test(m) ? m : '·'; }
  
  if (k === 'head') return /^([0-9a-f]{2}){1,16}$/.test(s) || /^(text|json|html)$/.test(s) ? s : '·';
  
  
  if ((k === 'voice' || k === 'model') && vlogKnown.has(s) && s.length <= 120 && /^[\x21-\x7e]+$/.test(s) && !/\/\/|[?=@]/.test(s)) return s;
  if (k === 'code') return vlogCodes().has(s) ? s : /^[a-z-]{1,24}$/.test(s) && !VLOG_KEYISH.test(s) ? s : '·';
  
  
  if (k === 'message') return s.length <= 160 && /^[\x20-\x7e]*$/.test(s) && !/\/\/|[?=@]/.test(s) && !VLOG_KEYISH.test(s) ? s : '·';
  if (s.length > 80 || !/^[A-Za-z0-9 _.:\/+()-]*$/.test(s) || /\/\/|key/i.test(s) || VLOG_KEYISH.test(s)) return '·';
  return s;
}
function vlogAdd(which, ev, d){
  const L = vlogs[which]; if (!L) return;
  const ms = Math.round(performance.now() - L.t0);
  const parts = d ? Object.keys(d).map(k => k + '=' + vlogSafe(k, d[k])) : [];
  L.lines.push(`+${ms}ms ${vlogSafe('ev', ev)}${parts.length ? ' ' + parts.join(' ') : ''}`);
  if (L.lines.length > VLOG_MAX) L.lines.splice(1, L.lines.length - VLOG_MAX);   
  if (L.seen) try { L.seen(); } catch {}
}

function vlogSound(ev, d){ vlogAdd(call && !call.ended ? 'call' : 'pick', ev, d); }
function vlogText(which){ const L = vlogs[which]; return L ? L.lines.join('\n') : ''; }

function vlogEl(a){ try { return { readyState: a.readyState, networkState: a.networkState, paused: a.paused, muted: a.muted }; } catch { return {}; } }

function vlogSeen(d){ vlogSound('svc.answer', { status: d.status, type: d.type, bytes: d.bytes, head: d.head, kind: d.kind || 'none', asked: d.asked }); }


const VLOG_SR_EVENTS = ['start', 'audiostart', 'soundstart', 'speechstart', 'speechend', 'soundend', 'audioend', 'result', 'nomatch', 'error', 'end'];
function vlogRecognizer(r, gen){
  if (!vlogs.call || !r || typeof r.addEventListener !== 'function') return;
  for (const t of VLOG_SR_EVENTS) try { r.addEventListener(t, ev => {
    const d = { listen: gen };
    if (t === 'result') { try { const x = ev.results[ev.results.length - 1]; d.final = !!x.isFinal; d.len = String((x[0] && x[0].transcript) || '').length; d.alts = x.length; } catch {} }
    if (t === 'error') { d.error = ev && ev.error; d.message = ev && ev.message; }
    vlogAdd('call', 'sr.' + t, d);
  }); } catch {}
}
document.addEventListener('visibilitychange', () => vlogAdd('call', 'visibility', { state: document.visibilityState }));

function vlogCallSheet(){
  if (!vlogs.call) return;
  sheet(`<h3>${esc(T('call.log.title'))}</h3><p class="mnote">${esc(T('call.log.note'))}</p>
  <pre class="vlog" data-vlog style="white-space:pre-wrap;word-break:break-all;font-size:11px;max-height:55vh;overflow:auto;user-select:text;-webkit-user-select:text"></pre>
  <button class="btn" data-vlog-copy>${esc(T('call.log.copy'))}</button><button class="btn2" data-close>${esc(T('photo.close'))}</button>`, el => vlogBind(el, 'call'));
}
function vlogBind(el, which){
  const pre = el.querySelector('[data-vlog]'), cp = el.querySelector('[data-vlog-copy]'), L = vlogs[which];
  if (!pre || !L) return;
  const draw = () => { if (!pre.isConnected) { if (L.seen === draw) L.seen = null; return; } pre.textContent = vlogText(which); pre.scrollTop = 1e9; };
  L.seen = draw; draw();
  if (cp) cp.onclick = () => editCopy(vlogText(which));
}

applyLook();
L.applyUserCSS();
fitViewport();


if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});


(function splash(){
  const el = $('splash'), shot = qs.has('shot'), force = qs.get('splash') === '1';
  let seen = false; try { seen = sessionStorage.getItem('modu-splash') === '1'; sessionStorage.setItem('modu-splash', '1'); } catch {}
  if (!force && (shot || seen)) { el.remove(); return; }
  el.hidden = false;
  const gone = () => el.remove();
  el.onclick = () => { el.classList.add('out'); setTimeout(gone, 420); };
  if (shot) return;
  
  const hold = Math.max(150, Math.min(700, 700 - performance.now()));
  el.style.setProperty('--splash-hold', hold + 'ms'); el.classList.add('run');
  el.addEventListener('animationend', e => { if (e.animationName === 'splash-out') gone(); });
  setTimeout(gone, hold + 600);   
})();
if (settings.bridge) M.bridgeConnect(settings.bridge);
if (qs.get('presence')) M.setPresence(qs.get('presence'));   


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
    
    const who = { en:'char_en' }[qs.get('demo')] || 'char_zh';
    try { staged = await M.loadDemo('../samples/', who); showStaged(); }
    catch(e){ note(T('import.demo.fail'), true); }
    const want = location.hash.slice(1);
    if (qs.has('go') || (want && want !== 'import')) { await M.loadStaged(staged); staged = null; go(qs.get('go') || want); openAt(); return; }
    go('import'); openAt(); return;
  }
  
  
  
  
  if (M.storageCheck) M.storageCheck().then(storageWarn);   
  await M.loadContacts();
  await seedFirst();
  showFirstRun(); firstRunAgain();
  const last = M.current() || M.contacts[0];
  let opened = false;
  
  if (last && await M.canOpenWithoutAsking(last)) { try { opened = await M.openContact(last.id); } catch(e){ toast(T('boot.open.fail', { name: last.name, why: /[\u4e00-\u9fff]/.test(e && e.message || '') ? e.message : T('import.toast.notopened') })); } }
  const want = location.hash.slice(1);
  lockTarget = !opened && M.contacts.length ? 'chats' : want && want !== 'lock' && want !== 'import' ? want : 'home';
  if (!want || want === 'lock' || needCode()) go('lock'); else unlock();
  openAt();
})();
})();
