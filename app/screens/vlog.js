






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
