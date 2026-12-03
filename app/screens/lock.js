// ---------- 锁屏 ----------
function renderLock(){
  setAvatars(); renderPresence();
  const last = lastHis();
  $('lkLine').textContent = last ? preview(hisLine(last.mes)) || T('chat.raw.empty', { name: S.name }) : '';   // cleaned as his bubbles; nothing left: the chat's grey words
  const d = last && M.msgDate(last); $('lkWhen').textContent = d ? stampText(d) : '';
  $('lkNote').hidden = !last;
  $('presence').hidden = !S.name;
  showCode(qs.get('lock') === '1' && needCode());
}
// 锁屏密码 (lock.js). Cosmetic: it makes Modu open like a phone; nothing is encrypted.
// Asked once per visit when it is on; never in the demo or in screenshots (?shot=1), unless ?lock=1.
const Lk = window.ModuLock;
let lockTarget = '', code = '';
function needCode(){ return Lk.on() && !Lk.unlocked() && (qs.get('lock') === '1' || (!DEMO && !qs.has('shot'))); }
function unlock(){ const t = lockTarget && lockTarget !== 'lock' && lockTarget !== 'import' ? lockTarget : 'home'; lockTarget = ''; showCode(false); go(t); }
function showCode(on){
  code = ''; drawCode();
  $('lkCode').hidden = !on; $('lk').hidden = on;
  $('lkAsk').textContent = T('lock.code.ask');
  $('lkFirst').hidden = !Lk.isDefault(); $('lkForgot').hidden = Lk.isDefault();
}
function drawCode(){ $('lkDots').querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < code.length)); }
function keyIn(k){
  if (k === 'del') { code = code.slice(0, -1); drawCode(); return; }
  if (code.length >= Lk.LEN) return;
  code += k; drawCode();
  if (code.length < Lk.LEN) return;
  if (Lk.check(code)) { Lk.markUnlocked(); setTimeout(unlock, 120); return; }
  // wrong: the dots shake and empty; no lockout
  const dots = $('lkDots'); dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
  $('lkAsk').textContent = T('lock.code.wrong');
  setTimeout(() => { code = ''; drawCode(); }, 380);
}
// back after a while without a reload: the phone asks again, and opens where she was (lock.js AWAY)
document.addEventListener('visibilitychange', () => { if (!document.hidden && current && current !== 'lock' && needCode()) { lockTarget = current; go('lock'); } });
$('lkKeys').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) keyIn(b.dataset.k); });
$('lkCancel').onclick = () => showCode(false);
// 忘记密码. The lock is a phone's look, not a safe (lock.js), so a forgotten code never shuts her out of Modu: the
// sheet says so, and puts the first code back behind a deliberate step: a press held for FORGOT_HOLD ms while the button
// fills (one let go early, or a finger slid off, does nothing; a tap that began while the sheet was opening never reaches it,
// SHEET_GUARD). Any finished press (a tap, a keyboard, VoiceOver / TalkBack, which send a click after a short down / up) only
// asks again (再按一次); a second press, at least FORGOT_GAP and at most FORGOT_WAIT ms later, does it, so a fast double tap
// cannot (and a page's own single .click() never can).
// Then she is let in, as with her code. Nothing else changes: his chats, memories and settings stay as they are.
const FORGOT_HOLD = 1500, FORGOT_GAP = 500, FORGOT_WAIT = 5000;
$('lkForgot').onclick = () => sheet(`<h3>${esc(T('lock.forgot.title'))}</h3><p>${esc(T('lock.forgot.text'))}</p>
  <button class="btn hold" id="lkReset" data-danger aria-describedby="lkHow"><i></i><span>${esc(T('lock.forgot.hold'))}</span></button>
  <div class="foot" id="lkHow" style="text-align:center;margin:8px 0 6px">${esc(T('lock.forgot.how'))}</div>
  <button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
  const b = el.querySelector('#lkReset');
  let t = 0, armedAt = 0;
  const stop = () => { clearTimeout(t); t = 0; b.classList.remove('filling'); };
  const done = () => {
    stop(); if (!b.isConnected || !$('scrim').classList.contains('open')) return;
    Lk.reset(); Lk.markUnlocked(); closeSheet(); toast(T('lock.forgot.done')); setTimeout(unlock, 120);
  };
  b.addEventListener('pointerdown', e => { if (e.button > 0) return; stop(); void b.offsetWidth; b.classList.add('filling'); t = setTimeout(done, FORGOT_HOLD); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { if (t) stop(); });
  // a touch stays with the button it began on (pointer capture), so sliding off is measured, not left to pointerleave
  b.addEventListener('pointermove', e => { if (!t) return; const r = b.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) stop(); });
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('click', () => {
    const now = performance.now(), since = now - armedAt;
    if (armedAt && since >= FORGOT_GAP && since <= FORGOT_WAIT){ done(); return; }
    if (armedAt && since < FORGOT_GAP) return;   // the second tap of a fast double tap: still only asked
    armedAt = now; b.querySelector('span').textContent = T('lock.forgot.again');
  });
});
document.addEventListener('keydown', e => { if (current !== 'lock' || $('lkCode').hidden || $('scrim').classList.contains('open')) return; if (/^\d$/.test(e.key)) keyIn(e.key); else if (e.key === 'Backspace') keyIn('del'); else if (e.key === 'Escape') showCode(false); });
// unlock: a tap, or a swipe up; with the passcode on, the keypad comes first
// A swipe counts as soon as the finger has gone up far enough, not when it lifts: Safari and via浏览器 can take the
// gesture for themselves mid-way, and then the page hears pointercancel and never pointerup. Touch events are heard too (the
// browser is told to leave the gesture alone), and the first of the two to arrive decides; y0 cleared means it is decided.
// The tap that opens the keypad must not also type, and the tap that opens the phone (passcode off) must not also open
// what is under it on home: the page changes on the finger's lift, and the click the browser sends after that lift lands
// on whatever is now under the finger. Only that one click is caught: when a finger or pen (never a mouse) lifted to open,
// a click within 700 ms at the same spot (12 px) that lands on a key (or, opening the phone, on a screen but the lock).
// The next press (pointerdown) or key (keydown) ends the catch. Any other click (her next tap, a screen reader's, the
// page's own, a click somewhere else) goes on as ever.
let lkEat = null, lkWhere = null;
const lkDone = () => { lkEat = null; };
addEventListener('pointerdown', lkDone, true);
addEventListener('keydown', lkDone, true);
addEventListener('click', e => {
  const g = lkEat; if (!g || !lkWhere) return;
  if (performance.now() - g.t > 700){ lkEat = null; return; }
  if (Math.abs(e.clientX - g.x) > 12 || Math.abs(e.clientY - g.y) > 12) return;
  if (!(e.target && e.target.closest && lkWhere(e.target))) return;
  lkEat = null; e.stopPropagation(); e.preventDefault();
}, true);
(() => {
  const lk = $('lk'); let y0 = null;
  // lift: { x, y } where a finger or pen lifted to open, or null (a mouse, a swipe that opened mid-way)
  const open = lift => { y0 = null; lkEat = null;
    if (lift) lkEat = { t: performance.now(), x: lift.x, y: lift.y };
    if (needCode()){ lkWhere = t => !!t.closest('#lkKeys'); showCode(true); }
    else { lkWhere = t => !!t.closest('.screen') && !t.closest('#s-lock'); unlock(); } };
  const down = y => { y0 = y; };
  const moved = y => { if (y0 !== null && y0 - y > 40) open(null); };
  const up = (y, lift) => { if (y0 === null) return; const dy = y0 - y; y0 = null; if (dy > 40 || Math.abs(dy) < 8) open(lift); };
  const finger = e => e.pointerType === 'touch' || e.pointerType === 'pen';
  lk.addEventListener('pointerdown', e => down(e.clientY));
  lk.addEventListener('pointermove', e => moved(e.clientY));
  lk.addEventListener('pointerup', e => up(e.clientY, finger(e) ? { x: e.clientX, y: e.clientY } : null));
  lk.addEventListener('touchstart', e => down(e.touches[0].clientY), { passive: true });
  lk.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); moved(e.touches[0].clientY); }, { passive: false });
  lk.addEventListener('touchend', e => { const t = e.changedTouches[0]; up(t.clientY, { x: t.clientX, y: t.clientY }); });
})();

