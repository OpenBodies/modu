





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
