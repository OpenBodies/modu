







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
