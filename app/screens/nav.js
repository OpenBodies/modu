
let current = '';
let soonKey = '', soonFrom = '';   
const ON_WALL = ['lock', 'home'];










let stack = [], depth = 0, booted = false, extra = [];   
let popping = false, landDepth = 0, landTimer = 0, landTries = 0;
const baseOf = a => String(a || '').split('@')[0];
function hist(kind, addr){
  
  
  const url = location.pathname + location.search + '#' + addr;
  
  if (popping){ if (kind === 'push'){ depth++; stack.length = depth; } stack[depth] = addr; try { history.replaceState(history.state, '', url); } catch {} return; }
  try {
    if (kind === 'push'){ depth++; stack.length = depth; history.pushState({ moduBack: depth, addr }, '', url); }
    else history.replaceState({ moduBack: depth, addr }, '', url);
    stack[depth] = addr;
  } catch {}
}

function physNow(){ const st = history.state; return st && typeof st.moduBack === 'number' ? st.moduBack + (st.extra || 0) : null; }
const pushedExtras = () => extra.filter(x => x.pushed).length;



function stepBack(){
  landDepth = popping ? Math.min(landDepth, depth) : depth;
  if (popping) return;
  const at = physNow(), want = landDepth + pushedExtras();
  if (at != null && at > want) moveBack(at - want); else finish();
}
function moveBack(n){ popping = true; landTries = 0; armLand(); try { history.go(-n); } catch { finish(); } }

function armLand(){
  clearTimeout(landTimer);
  landTimer = setTimeout(() => {
    const at = physNow(), want = landDepth + pushedExtras();
    if (at == null || at <= want) landedAt(); else if (++landTries >= 20) moveBack(at - want); else armLand();
  }, 500);
}
function landedAt(){   
  const at = physNow(), want = landDepth + pushedExtras();
  if (at != null && at > want){ clearTimeout(landTimer); moveBack(at - want); return; }
  if (at != null && at < want){ for (const x of extra) x.pushed = false; landDepth = Math.min(landDepth, Math.max(0, at)); }   
  finish();
}
function finish(){
  clearTimeout(landTimer); popping = false;
  if (!pushedExtras()){   
    const later = stack.slice(landDepth + 1, depth + 1); depth = landDepth;
    hist('replace', stack[depth] || current);
    for (const a of later) hist('push', a);
  }
  extra.forEach((x, i) => { if (!x.pushed) try { history.pushState({ moduBack: depth, addr: stack[depth], extra: i + 1 }, '', location.href); x.pushed = true; } catch {} });
}
function cutTo(i){ extra = []; depth = Math.min(depth, i); stack.length = depth + 1; stepBack(); }

function pushExtra(undo){
  if (!booted) return false;
  const x = { undo, pushed: false }; extra.push(x);
  if (!popping) try { history.pushState({ moduBack: depth, addr: stack[depth], extra: extra.length }, '', location.href); x.pushed = true; } catch {}
  return true;
}

function dropExtraAt(i){
  if (i < 0 || i >= extra.length) return;
  const moved = extra.slice(i).some(x => x.pushed);
  for (const x of extra.slice(i + 1)) x.pushed = false;
  extra.splice(i, 1);
  if (moved) stepBack();
}
const lastExtra = test => { for (let i = extra.length - 1; i >= 0; i--) if (test(extra[i])) return i; return -1; };



function innerStep(on, undo){
  const i = lastExtra(x => x.inner);
  if (on && i < 0){ pushExtra(() => undo()); extra[extra.length - 1].inner = true; }
  else if (!on && i >= 0) dropExtraAt(i);
}
function below(name){ for (let i = depth - 1; i >= 0; i--) if (baseOf(stack[i]) === name) return i; return -1; }
function navStep(from, name, addr, opts){
  if (opts.nav === 'pop'){ if (stack[depth] !== addr) hist('replace', addr); return; }   
  
  if (!booted){ booted = true; const st = history.state; depth = st && typeof st.moduBack === 'number' ? st.moduBack : 0; stack = []; hist('replace', addr); return; }
  if (extra.length){ extra = []; stepBack(); }   
  if (name === 'home'){ stack[0] = addr; if (depth > 0) cutTo(0); else hist('replace', addr); return; }
  
  if (!from && baseOf(stack[depth]) === name){ hist('replace', addr); return; }
  if (opts.nav === 'replace' || name === 'lock' || from === 'lock' || from === name){ hist('replace', addr); return; }
  const i = below(name); if (i >= 0){ stack[i] = addr; cutTo(i); return; }
  
  
  if (from === 'import' || from === 'call' || from === 'soon'){ hist('replace', addr); return; }
  hist('push', addr);
}


const usable = a => a && (S.name || ['chats', 'home', 'settings', 'report'].includes(baseOf(a)));   
function barBack(to = 'home'){
  let i = to === 'home' ? depth - 1 : below(to);
  if (to === 'home') while (i >= 0 && stack[i] && !usable(stack[i])) i--;
  if (i < 0){ go(to, { nav: 'replace' }); return; }
  if (!stack[i] && !popping){ history.go(i - depth - pushedExtras()); return; }   
  const addr = stack[i] || 'home'; cutTo(i); go(addr, { nav: 'pop' });
}
addEventListener('popstate', e => {
  if (popping){ landedAt(); return; }
  const k = lastExtra(x => x.pushed);
  if (k >= 0){ const [x] = extra.splice(k, 1); try { x.undo(); } catch(err){ console.error(err); } return; }   
  const st = e.state && typeof e.state.moduBack === 'number' ? e.state : null;
  const d = st ? st.moduBack : 0, addr = st ? st.addr : (location.hash.slice(1) || 'home');
  depth = d; stack.length = d + 1; stack[d] = addr; extra = [];
  if ($('scrim').classList.contains('open')) closeSheet();
  if (current === 'lock'){ lockTarget = addr; return; }   
  if (!usable(addr)){ if (d > 0) history.back(); else go('home'); return; }
  go(addr, { nav: 'pop' });
});
const NOBODY_OK = ['import', 'chats', 'lock', 'home', 'settings', 'soon', 'nobody', 'report'];
function go(name, opts = {}){
  if (name === 'avatar') name = 'body';   
  
  
  const asked = name, held = !DEV && BETA_SOON[name.replace(/@.*$/, '')];
  
  
  
  if (!held && !S.name && name === 'chat') name = 'chats';
  else if (!held && !S.name && !NOBODY_OK.includes(name)) name = 'nobody';
  if (held){ if (current !== 'soon') soonFrom = current && current !== 'lock' ? (location.hash.slice(1) || current) : 'home'; soonKey = held; name = 'soon'; }
  else if (name === 'soon') name = 'home';   
  
  const route = /^app:([a-z][a-z0-9-]*)(?:@([A-Za-z0-9_-]+))?$/.exec(name);
  if (route){
    name = 'app:' + route[1];
    const a = A.get(route[1]);
    if (a && a.status === 'ready' && a.scope === 'contact' && !forApp(a, opts.contact || route[2] || '', opts)) return;
  }
  
  if (name === 'call' && opts.contact && opts.contact !== M.currentId && M.contacts.some(c => c.id === opts.contact)) { callFor(opts.contact); return; }
  
  if (name === 'call' && !held && current !== 'call' && S.name && typeof callNoVoice === 'function' && callNoVoice()) return;
  if (current === 'call' && name !== 'call') endCall();
  if (current === 'body' && name !== 'body') leaveBody();
  if (current === 'chat' && name !== 'chat' && typeof vbLeave === 'function') vbLeave();   
  if (current.startsWith('app:') && name !== current) closeApp(current.slice(4));
  const app = name.startsWith('app:') && A.get(name.slice(4));
  if (name.startsWith('app:') && !(app && app.status === 'ready')) name = 'home';
  if (app) appOpts = Object.assign({ action:'', from:'' }, opts);
  const sid = app ? appScreen(app.id).id : 's-' + name;
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== sid;
  const from = current;
  current = name;
  if (typeof musicTick === 'function') musicTick(name === 'home');
  $('phone').toggleAttribute('data-on-wall', ON_WALL.includes(name) || name === 'call');
  if (name === 'lock') renderLock();
  if (name === 'home') renderHome();
  if (name === 'chats') renderChats();
  if (name === 'import') { $('impBack').hidden = !M.contacts.length; showFirstRun(); }
  if (name === 'chat') { renderChat(true); setTimeout(chatPin, 0); }
  if (name === 'memory') renderMemory();
  if (name === 'settings') { renderSettings(); if (window.ModuScheduler) ModuScheduler.render(); }
  if (name === 'beauty') renderBeauty();
  if (name === 'voice') renderVoice();
  if (name === 'body') renderBody();
  if (name === 'call') startCall();
  if (name === 'soon') renderSoon();
  if (app) mountApp(app);
  
  const addr = held ? asked : app && app.scope === 'contact' && M.currentId ? name + '@' + M.currentId : name;
  navStep(from, name, addr, opts);
  
  if (!$('phone').classList.contains('ready')) setTimeout(() => $('phone').classList.add('ready'), 50);
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); if (g.classList.contains('back')) barBack(g.dataset.go); else go(g.dataset.go); return; }
  const s = e.target.closest('[data-soon]'); if (s) { e.preventDefault(); soonCard(s.dataset.soon); return; }
  const ap = e.target.closest('[data-app]'); if (ap) { e.preventDefault(); go('app:' + ap.dataset.app); return; }
  const p = e.target.closest('[data-pick]'); if (p) { e.preventDefault(); pick(p.dataset.pick); }
});

$('island').onclick = () => { if (current === 'lock') return; Lk.markLocked(); lockTarget = current === 'import' ? 'home' : current; go('lock'); };





function contactNow(){
  const c = M.current();
  if (c) return Object.freeze({ id: c.id, name: c.name || S.name, avatar: c.avatar || '' });
  return S.name ? Object.freeze({ id: M.currentId || '', name: S.name, avatar: S.avatarURL || '' }) : null;
}

const herStore = () => M.myRecords;
function appCtx(){ return { core: M, T, go, toast, sheet, closeSheet, back: () => barBack('home'), inner: innerStep, drafts: D, contact: contactNow(), mine: herStore() }; }

