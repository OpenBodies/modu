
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

