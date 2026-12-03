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

