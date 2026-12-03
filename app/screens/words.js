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
