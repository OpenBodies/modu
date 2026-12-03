// ---------- clock ----------
// ?at=15:20 pins the clock (for screenshots); otherwise the phone's own time
if (/^\d{1,2}:\d{2}$/.test(qs.get('at') || '')) { const [h, m] = qs.get('at').split(':').map(Number); M.setClock(() => { const d = new Date(); d.setHours(h, m, 0, 0); return d; }); }
// ?at=2026-11-02T12:00:05 (for tests): the clock starts at that moment (her local time) and runs on from there, so a
// test that reloads the page keeps one day whatever the hour it runs at (it passes the time it has reached each load).
// Only with ?demo or ?shot (a test's page): a real page load never writes her data under a date years off
else if ((DEMO || qs.has('shot')) && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(qs.get('at') || '')) { const t0 = +new Date(qs.get('at')), base = Date.now(); if (t0) M.setClock(() => new Date(t0 + (Date.now() - base))); }
function tick(){
  const d = M.now();
  $('sbTime').textContent = hm(d); $('clock').textContent = hm(d); $('lkTime').textContent = hm(d);
  $('date').textContent = `${md(d)} ${WEEK[d.getDay()]}`;
  $('lkDate').textContent = `${md(d)} ${WEEK[d.getDay()]}`;
  $('greet').textContent = greeting(d.getHours());
  $('wxIcon').setAttribute('href', d.getHours() >= 6 && d.getHours() < 18 ? '#i-sun' : '#i-moon');
}
M.clock.on(tick); tick();   // the face moves with the one clock (app/core/clock.js), no timer of its own

// ---------- presence: 他在 / 睡着了 / 在忙, from the body seam (core.js presence) ----------
let replyComing = false;
function renderPresence(){
  // never 他在 while he cannot be reached (her last message did not get to him)
  // the labels come from his own state (presence({ own: true })), never from "a turn is running": sending shows
  // nothing; the chat's top bar says 对方正在输入… only while a reply of his is actually coming in (replyComing)
  const own = M.presence({ own: true }), p = unreachable() ? 'away' : own;
  $('presence').dataset.state = p; $('presenceText').textContent = T('presence.' + p);
  $('homePresence').textContent = T('presence.' + p);
  $('chatPresence').textContent = replyComing ? T('chat.typing') : T('presence.' + p);
}
function setReplyComing(on){ if (replyComing !== on){ replyComing = on; renderPresence(); } }
// every label, on every screen, on every beat: lock, home and chat header are one reading of presence at now()
M.clock.on(() => renderPresence());

