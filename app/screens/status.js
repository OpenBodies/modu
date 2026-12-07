

if (/^\d{1,2}:\d{2}$/.test(qs.get('at') || '')) { const [h, m] = qs.get('at').split(':').map(Number); M.setClock(() => { const d = new Date(); d.setHours(h, m, 0, 0); return d; }); }



else if ((DEMO || qs.has('shot')) && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(qs.get('at') || '')) { const t0 = +new Date(qs.get('at')), base = Date.now(); if (t0) M.setClock(() => new Date(t0 + (Date.now() - base))); }
function tick(){
  const d = M.now();
  $('sbTime').textContent = hm(d); $('clock').textContent = hm(d); $('lkTime').textContent = hm(d);
  $('date').textContent = `${md(d)} ${WEEK[d.getDay()]}`;
  $('lkDate').textContent = `${md(d)} ${WEEK[d.getDay()]}`;
  $('greet').textContent = greeting(d.getHours());
  $('wxIcon').setAttribute('href', d.getHours() >= 6 && d.getHours() < 18 ? '#i-sun' : '#i-moon');
}
M.clock.on(tick); tick();   


let replyComing = false;
function renderPresence(){
  
  
  
  const own = M.presence({ own: true }), p = unreachable() ? 'away' : own;
  $('presence').dataset.state = p; $('presenceText').textContent = T('presence.' + p);
  $('homePresence').textContent = T('presence.' + p);
  $('chatPresence').textContent = replyComing ? T('chat.typing') : T('presence.' + p);
}
function setReplyComing(on){ if (replyComing !== on){ replyComing = on; renderPresence(); } }

M.clock.on(() => renderPresence());

