






var vbNow = null, vbDrawn = null;
var vbOpen = new WeakSet(), vbWhyOf = new WeakMap();


var VB_MAX_SECS = 20;

function vbCan(){
  const n = typeof voiceNow === 'function' ? voiceNow() : null;
  return !!(n && (n.mode === 'service' || (n.mode === 'phone' && 'speechSynthesis' in window)));
}
function vbActive(){ return look.voiceBubble === true && vbCan(); }

function vbWhyOff(){
  const mine = typeof voiceMineRec === 'function' ? voiceMineRec() : null;
  const svc = mine && mine.engine && mine.engine !== 'browser' && mine.engine !== 'phone';
  return svc ? 'voice.bubble.off.svc' : 'voice.bubble.off.voice';
}



function vbSecs(words){
  const s = String(words || '');
  const han = (s.match(/[぀-ヿ㐀-䶿一-鿿가-힯豈-﫿]/g) || []).length;
  const lat = (s.match(/[A-Za-z0-9]+(?:['’][A-Za-z]+)*/g) || []).length;
  return Math.max(1, Math.ceil(han / 4 + lat / 2.5));
}

function vbSay(parts){ return parts.filter(p => p.kind === 'say').map(p => p.text).join('\n'); }



function vbFits(m, parts){
  if (!m || m.is_user || m.is_system || isGone(m) || cardKind(m) || cardApp(m) || isSceneMsg(m)) return null;
  parts = parts || hisParts(m);
  if (!parts.length || parts.some(p => p.kind !== 'say' && p.kind !== 'act')) return null;
  const text = vbSay(parts), words = text && typeof voiceWords === 'function' ? voiceWords(text) : '';
  if (!words) return null;
  const secs = vbSecs(words);
  return secs > VB_MAX_SECS ? null : { text, secs };
}







var VB_CHANCE = 30, VB_CHANCE_REACH = 60, VB_DAY_MAX = 3;

function vbRoll(key){
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++){ h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h % 100;
}
function vbLucky(m){
  const x = m.extra || {}, key = String(x.modu_id || m.send_date || '');
  if (!key) return false;
  const reach = !!(x.modu_reach && typeof x.modu_reach === 'object' && x.modu_reach.kind !== 'reply-later');
  return vbRoll(key) < (reach ? VB_CHANCE_REACH : VB_CHANCE);
}
function vbDayOf(m){ const d = M.msgDate ? M.msgDate(m) : null; return d && !isNaN(d) ? d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() : ''; }

var vbTick = null;
function vbChosen(m){
  const day = vbDayOf(m); if (!day) return false;
  if (!vbTick){ vbTick = { days: null, picked: new Map() }; Promise.resolve().then(() => { vbTick = null; }); }
  if (!vbTick.days){ const days = new Map(); for (const x of S.msgs) { if (!x || x.is_user) continue; const k = vbDayOf(x); if (!k) continue; if (!days.has(k)) days.set(k, []); days.get(k).push(x); } vbTick.days = days; }
  let set = vbTick.picked.get(day);
  if (!set){
    set = new Set();
    for (const x of vbTick.days.get(day) || []) { if (set.size >= VB_DAY_MAX) break; if (vbLucky(x) && vbFits(x)) set.add(x); }
    vbTick.picked.set(day, set);
  }
  return set.has(m);
}


function voiceEls(m, parts){
  const on = vbActive(); vbDrawn = on;
  if (!on || !parts) return null;
  const fit = vbFits(m, parts); if (!fit || !vbChosen(m)) return null;
  const text = fit.text, secs = fit.secs;
  const said = parts.filter(p => p.kind === 'say').map(partWords).join('\n');
  const out = []; let put = false;
  for (const p of parts){
    if (p.kind !== 'say') { out.push(own(partEl(p, m), m, partWords(p))); continue; }
    if (put) continue; put = true;
    out.push(own(vbEl(m, secs), m, said));
    const f = ofMsg(vbFoot(m), m); f.vbQuiet = true; out.push(f);
    if (vbOpen.has(m)) { const t = own(vbText(text), m, said); t.vbQuiet = true; out.push(t); }
  }
  return out;
}


function vbEl(m, secs){
  const d = document.createElement('div'); d.className = 'b ta vb'; d.setAttribute('role', 'button'); d.tabIndex = 0;
  d.style.setProperty('--vbs', String(secs)); d.dataset.secs = String(secs);
  d.innerHTML = '<svg class="vb-g" viewBox="0 0 16 16" aria-hidden="true"><path class="vb-play" d="M4.5 2.8v10.4L13 8z"/><rect class="vb-stop" x="4" y="4" width="8" height="8" rx="1.5"/></svg><span class="vb-w" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="vb-s"></span>';
  d.querySelector('.vb-s').textContent = secs + '″';
  vbMark(d, !!(vbNow && vbNow.m === m));
  d.onclick = () => vbTap(m);
  d.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vbTap(m); } };
  return d;
}
function vbMark(d, on){
  d.classList.toggle('vb-on', on); d.setAttribute('aria-pressed', String(on));
  d.setAttribute('aria-label', on ? T('chat.vb.stop') : T('chat.vb.label', { n: d.dataset.secs }));
}

function vbFoot(m){
  const f = document.createElement('div'); f.className = 'vb-foot';
  f.innerHTML = '<button type="button" class="vb-conv"></button><span class="vb-why" role="status"></span>';
  const b = f.querySelector('.vb-conv');
  b.textContent = T(vbOpen.has(m) ? 'chat.vb.hide' : 'chat.vb.conv'); b.setAttribute('aria-expanded', String(vbOpen.has(m)));
  b.onclick = () => vbFlip(m, f);
  f.querySelector('.vb-why').textContent = vbWhyOf.get(m) || '';
  return f;
}

function vbText(text){ const t = bubble(text, false); t.classList.add('vb-text'); return t; }

function vbFlip(m, foot){
  const open = !vbOpen.has(m);
  if (open) vbOpen.add(m); else vbOpen.delete(m);
  const b = foot.querySelector('.vb-conv'); b.textContent = T(open ? 'chat.vb.hide' : 'chat.vb.conv'); b.setAttribute('aria-expanded', String(open));
  const next = foot.nextElementSibling, shown = next && next.classList.contains('vb-text') ? next : null;
  if (!open) { if (shown) shown.remove(); return; }
  if (shown) return;
  const v = foot.previousElementSibling, said = v && v.moduPart != null ? v.moduPart : '';
  const parts = hisParts(m), t = own(vbText(vbSay(parts)), m, said);
  foot.after(t);
  
  const log = $('log'), below = log ? t.getBoundingClientRect().bottom - log.getBoundingClientRect().bottom : 0;
  if (below > 0) log.scrollTop += below + 8;
}

function vbPaint(){ for (const d of document.querySelectorAll('#log .vb')) vbMark(d, !!(vbNow && d.moduMsg === vbNow.m)); }
function vbWhy(m, text){
  if (text) vbWhyOf.set(m, text); else vbWhyOf.delete(m);
  for (const d of document.querySelectorAll('#log .vb')) if (d.moduMsg === m) { const f = d.nextElementSibling, w = f && f.querySelector('.vb-why'); if (w) w.textContent = text || ''; }
}


function vbTap(m){
  if (vbNow && vbNow.m === m) { vbStop(); return; }
  const parts = hisParts(m), text = vbSay(parts);
  if (!text) return;
  if (typeof svcUnlock === 'function') svcUnlock();
  const n = typeof voiceNow === 'function' ? voiceNow() : null, phone = !(n && n.mode === 'service');
  const run = vbNow = { m, stopped: false, failed: '', sync: true, started: false, who: M.currentId || '' };
  vbWhy(m, ''); vbPaint();
  const name = S.name || T('photo.him');
  speak(text, { whole: true,
    start: () => { run.started = true; },
    fail: e => { run.failed = (e && e.code) || 'other'; },
    end: ok => {
      if (vbNow !== run) return;   
      vbNow = null; vbPaint();
      
      
      const code = run.failed || (!ok && !run.stopped && (run.sync || (phone && !run.started)) ? 'other' : '');
      if (code && code !== 'stopped' && typeof voiceErrKey === 'function') vbWhy(m, T(voiceErrKey(code), { name }));
    } });
  run.sync = false;
}
function vbStop(){
  const r = vbNow; if (!r) return;
  r.stopped = true; vbNow = null;
  if (typeof svcStop === 'function') svcStop();
  if ('speechSynthesis' in window) try { speechSynthesis.cancel(); } catch {}
  vbPaint();
}


function vbLeave(){ vbStop(); }
M.on(ev => { if (ev === 'loaded' && vbNow && vbNow.who !== (M.currentId || '')) vbStop(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) vbStop(); });


function vbSync(){
  if (vbDrawn === null || typeof current === 'undefined' || current !== 'chat') return;
  if (vbActive() !== vbDrawn) renderChat();
}

function renderVoiceBubble(){
  const row = $('vbSwitch'); if (!row) return;
  const name = S.name || T('photo.him'), can = vbCan(), n = can ? voiceNow() : null;
  $('vbSw').classList.toggle('on', can && look.voiceBubble === true);
  $('vbTitle').textContent = T('voice.bubble', { name });
  $('vbSub').textContent = T(!can ? vbWhyOff() : n.mode === 'service' ? 'voice.bubble.sub' : 'voice.bubble.sub.phone', { name });
  row.setAttribute('aria-disabled', String(!can));
}
if ($('vbSwitch')) $('vbSwitch').onclick = () => {
  if (!vbCan()) { toast(T(vbWhyOff(), { name: S.name || T('photo.him') })); renderVoiceBubble(); return; }
  look.voiceBubble = look.voiceBubble !== true; saveLook();
  if (!look.voiceBubble) vbStop();
  renderVoiceBubble();
};
