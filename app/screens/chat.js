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


