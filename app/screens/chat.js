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

