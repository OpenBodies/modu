// ---------- navigation ----------
let current = '';
let soonKey = '', soonFrom = '';   // which 开发中 page shows, and the address she came from (#app:music@<his id> keeps him)
const ON_WALL = ['lock', 'home'];
// Where she came from. The way she came is the page's own history: one entry per step forward, pushed as she
// taps (stack[i] = the address at history depth i, depth = where she is; each entry's state is { moduBack: i, addr }). A
// back button on a screen is an "up" step, never a step forward: a back that says home (设置, 记忆, 聊天, 美化, 声音, 身体,
// every app's) goes one entry back, so 设置 → 记忆 → back is 设置 and 聊天 → ⋯ → 记忆 → back is the chat; a back that names a
// screen (the chat's 聊天) goes back to it if it is on the way, else takes the place of the screen she leaves. Android's back
// (and a browser's) moves through the same entries (popstate), so it always agrees, and nothing is ever pushed from popstate.
// Coming to a screen already on the way goes back to it (no loops; hanging up goes back to the chat under the call); home is
// the start of every way; the lock screen and 搬家 take the place of the one they cover. Above the screen's own entry there
// may be small steps that are not screens (`extra`): an open sheet, an app's inner view (ctx.inner); the system back undoes
// the top one only (closes the sheet, leaves the letter), and they are taken away when she leaves the screen.
let stack = [], depth = 0, booted = false, extra = [];   // extra: [{ undo, pushed }], oldest first
let popping = false, landDepth = 0, landTimer = 0, landTries = 0;
const baseOf = a => String(a || '').split('@')[0];
function hist(kind, addr){
  // while a move back of the page's own is on its way, the way is written here only; history is brought up to it when the
  // move lands (finish): pushed at once, an entry would be under the move back, and the move could leave the page
  const url = location.pathname + location.search + '#' + addr;
  // (the address bar shows the screen at once all the same: only the URL of the entry it stands on now, its state kept)
  if (popping){ if (kind === 'push'){ depth++; stack.length = depth; } stack[depth] = addr; try { history.replaceState(history.state, '', url); } catch {} return; }
  try {
    if (kind === 'push'){ depth++; stack.length = depth; history.pushState({ moduBack: depth, addr }, '', url); }
    else history.replaceState({ moduBack: depth, addr }, '', url);
    stack[depth] = addr;
  } catch {}
}
// Where history really stands: the depth in the entry's state, plus its place among the extra steps above the screen
function physNow(){ const st = history.state; return st && typeof st.moduBack === 'number' ? st.moduBack + (st.extra || 0) : null; }
const pushedExtras = () => extra.filter(x => x.pushed).length;
// Bring history to the page's way (the page shows it already): back to landDepth plus the extra steps still standing. Only
// ever one move on its way: a browser may drop a move asked for while another is still going, or take its time. A move goes
// on from where a popstate shows history has landed; a moment without one only looks again (history.state) and waits.
function stepBack(){
  landDepth = popping ? Math.min(landDepth, depth) : depth;
  if (popping) return;
  const at = physNow(), want = landDepth + pushedExtras();
  if (at != null && at > want) moveBack(at - want); else finish();
}
function moveBack(n){ popping = true; landTries = 0; armLand(); try { history.go(-n); } catch { finish(); } }
// (after 10 s with history still where it was, the move was lost, not slow: it is asked for once more)
function armLand(){
  clearTimeout(landTimer);
  landTimer = setTimeout(() => {
    const at = physNow(), want = landDepth + pushedExtras();
    if (at == null || at <= want) landedAt(); else if (++landTries >= 20) moveBack(at - want); else armLand();
  }, 500);
}
function landedAt(){   // a popstate while a move was on its way: where it has landed
  const at = physNow(), want = landDepth + pushedExtras();
  if (at != null && at > want){ clearTimeout(landTimer); moveBack(at - want); return; }
  if (at != null && at < want){ for (const x of extra) x.pushed = false; landDepth = Math.min(landDepth, Math.max(0, at)); }   // went further (her own back too)
  finish();
}
function finish(){
  clearTimeout(landTimer); popping = false;
  if (!pushedExtras()){   // standing on the screen's own entry: its address, then the steps she took forward meanwhile
    const later = stack.slice(landDepth + 1, depth + 1); depth = landDepth;
    hist('replace', stack[depth] || current);
    for (const a of later) hist('push', a);
  }
  extra.forEach((x, i) => { if (!x.pushed) try { history.pushState({ moduBack: depth, addr: stack[depth], extra: i + 1 }, '', location.href); x.pushed = true; } catch {} });
}
function cutTo(i){ extra = []; depth = Math.min(depth, i); stack.length = depth + 1; stepBack(); }
// an extra step (a sheet, an app's inner view): pushed now, or when a move on its way has landed
function pushExtra(undo){
  if (!booted) return false;
  const x = { undo, pushed: false }; extra.push(x);
  if (!popping) try { history.pushState({ moduBack: depth, addr: stack[depth], extra: extra.length }, '', location.href); x.pushed = true; } catch {}
  return true;
}
// an extra step taken away wherever it stands: the ones above it are put back after it (finish)
function dropExtraAt(i){
  if (i < 0 || i >= extra.length) return;
  const moved = extra.slice(i).some(x => x.pushed);
  for (const x of extra.slice(i + 1)) x.pushed = false;
  extra.splice(i, 1);
  if (moved) stepBack();
}
const lastExtra = test => { for (let i = extra.length - 1; i >= 0; i--) if (test(extra[i])) return i; return -1; };
// ctx.inner(on, undo): an app says, each time it draws, whether it stands in an inner view (外卖's 东西, an open letter);
// going in adds one entry (the system back calls undo, which brings the app back to its first view), coming out by
// itself takes the entry away
function innerStep(on, undo){
  const i = lastExtra(x => x.inner);
  if (on && i < 0){ pushExtra(() => undo()); extra[extra.length - 1].inner = true; }
  else if (!on && i >= 0) dropExtraAt(i);
}
function below(name){ for (let i = depth - 1; i >= 0; i--) if (baseOf(stack[i]) === name) return i; return -1; }
function navStep(from, name, addr, opts){
  if (opts.nav === 'pop'){ if (stack[depth] !== addr) hist('replace', addr); return; }   // history has moved already
  // the first screen of this load: an entry an earlier load of this tab left (a reload) is used again, never one more pushed
  if (!booted){ booted = true; const st = history.state; depth = st && typeof st.moduBack === 'number' ? st.moduBack : 0; stack = []; hist('replace', addr); return; }
  if (extra.length){ extra = []; stepBack(); }   // a sheet or an app's inner step on top goes with the screen she leaves
  if (name === 'home'){ stack[0] = addr; if (depth > 0) cutTo(0); else hist('replace', addr); return; }
  // the page let go of the screen first (switching person in an app, a call from 通话): the same app for someone else takes its place
  if (!from && baseOf(stack[depth]) === name){ hist('replace', addr); return; }
  if (opts.nav === 'replace' || name === 'lock' || from === 'lock' || from === name){ hist('replace', addr); return; }
  const i = below(name); if (i >= 0){ stack[i] = addr; cutTo(i); return; }
  // a 开发中 page is a dead end that takes no place on the way: its one button (先去聊天, 五子棋) takes its place, so back from
  // there never comes to it again and goes on to where she was before it (视频通话 → 先去聊天 → back was 聊天 ↔ 开发中)
  if (from === 'import' || from === 'call' || from === 'soon'){ hist('replace', addr); return; }
  hist('push', addr);
}
// a back button on a screen (data-go names where it leads when there is no way back), and an app's ctx.back(). The page
// shows the screen at once and lets history follow (stepBack), so a tap that comes before history has moved is not lost
const usable = a => a && (S.name || ['chats', 'home', 'settings', 'report'].includes(baseOf(a)));   // his screens are gone with him
function barBack(to = 'home'){
  let i = to === 'home' ? depth - 1 : below(to);
  if (to === 'home') while (i >= 0 && stack[i] && !usable(stack[i])) i--;
  if (i < 0){ go(to, { nav: 'replace' }); return; }
  if (!stack[i] && !popping){ history.go(i - depth - pushedExtras()); return; }   // an entry an earlier load left: history knows where it leads
  const addr = stack[i] || 'home'; cutTo(i); go(addr, { nav: 'pop' });
}
addEventListener('popstate', e => {
  if (popping){ landedAt(); return; }
  const k = lastExtra(x => x.pushed);
  if (k >= 0){ const [x] = extra.splice(k, 1); try { x.undo(); } catch(err){ console.error(err); } return; }   // a sheet, an app's inner step
  const st = e.state && typeof e.state.moduBack === 'number' ? e.state : null;
  const d = st ? st.moduBack : 0, addr = st ? st.addr : (location.hash.slice(1) || 'home');
  depth = d; stack.length = d + 1; stack[d] = addr; extra = [];
  if ($('scrim').classList.contains('open')) closeSheet();
  if (current === 'lock'){ lockTarget = addr; return; }   // locked: the keypad stays; behind it she has stepped back
  if (!usable(addr)){ if (d > 0) history.back(); else go('home'); return; }
  go(addr, { nav: 'pop' });
});
const NOBODY_OK = ['import', 'chats', 'lock', 'home', 'settings', 'soon', 'nobody', 'report'];
function go(name, opts = {}){
  if (name === 'avatar') name = 'body';   // an old 虚拟形象 address opens 身体
  // outside developer mode, 形象 / 视频通话 / 游戏 / 信箱 open the 开发中 page; the address keeps
  // what she asked for, so a reload comes back to the same page
  const asked = name, held = !DEV && BETA_SOON[name.replace(/@.*$/, '')];
  // with nobody open, the phone itself still works: lock, home, 聊天 (添加联系人), 搬家 and 设置. His chat is
  // 聊天 with 添加联系人, as before; any other screen that is his (记忆, 身体, 美化, his apps) says in one line that nobody is
  // here yet and leads to 搬家
  if (!held && !S.name && name === 'chat') name = 'chats';
  else if (!held && !S.name && !NOBODY_OK.includes(name)) name = 'nobody';
  if (held){ if (current !== 'soon') soonFrom = current && current !== 'lock' ? (location.hash.slice(1) || current) : 'home'; soonKey = held; name = 'soon'; }
  else if (name === 'soon') name = 'home';   // a bare #soon (no page named): home, never an empty 开发中 page
  // 'app:<id>@<contact id>' (the address of a contact-scoped app) or go('app:<id>', { contact })
  const route = /^app:([a-z][a-z0-9-]*)(?:@([A-Za-z0-9_-]+))?$/.exec(name);
  if (route){
    name = 'app:' + route[1];
    const a = A.get(route[1]);
    if (a && a.status === 'ready' && a.scope === 'contact' && !forApp(a, opts.contact || route[2] || '', opts)) return;
  }
  // 视频通话 for someone (the 通话 app's 联系人 / 最近通话): he is opened first, then called
  if (name === 'call' && opts.contact && opts.contact !== M.currentId && M.contacts.some(c => c.id === opts.contact)) { callFor(opts.contact); return; }
  if (current === 'call' && name !== 'call') endCall();
  if (current === 'body' && name !== 'body') leaveBody();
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
  // a contact-scoped app's address names him too (#app:<id>@<contact id>), so a reload comes back to the same person
  const addr = held ? asked : app && app.scope === 'contact' && M.currentId ? name + '@' + M.currentId : name;
  navStep(from, name, addr, opts);
  // the first screen appears at once; later ones slide in
  if (!$('phone').classList.contains('ready')) setTimeout(() => $('phone').classList.add('ready'), 50);
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); if (g.classList.contains('back')) barBack(g.dataset.go); else go(g.dataset.go); return; }
  const s = e.target.closest('[data-soon]'); if (s) { e.preventDefault(); soonCard(s.dataset.soon); return; }
  const ap = e.target.closest('[data-app]'); if (ap) { e.preventDefault(); go('app:' + ap.dataset.app); return; }
  const p = e.target.closest('[data-pick]'); if (p) { e.preventDefault(); pick(p.dataset.pick); }
});
// the island locks the phone, like a side button (with the passcode on, it is asked again)
$('island').onclick = () => { if (current === 'lock') return; Lk.markLocked(); lockTarget = current === 'import' ? 'home' : current; go('lock'); };

// what the page gives an app: to mount(el, ctx), and to card(msg, ctx) / cardTap(msg, ctx)
// ctx.drafts: what she half-typed in an app, per companion and per field (drafts.js)
// ctx.contact (the companion it is for: { id, name, avatar }, read-only, fixed for the mount) and
// ctx.mine (her phone's records: the core's myRecords); for a mount also ctx.session, ctx.action, ctx.withChip
function contactNow(){
  const c = M.current();
  if (c) return Object.freeze({ id: c.id, name: c.name || S.name, avatar: c.avatar || '' });
  return S.name ? Object.freeze({ id: M.currentId || '', name: S.name, avatar: S.avatarURL || '' }) : null;
}
// her store is handed on as it is (its calls are awaited where they are made, in the app)
const herStore = () => M.myRecords;
function appCtx(){ return { core: M, T, go, toast, sheet, closeSheet, back: () => barBack('home'), inner: innerStep, drafts: D, contact: contactNow(), mine: herStore() }; }

