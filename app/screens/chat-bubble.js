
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





