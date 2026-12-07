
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
