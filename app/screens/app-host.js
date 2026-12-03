// ---------- app sessions and contact-scoped apps ----------
// ctx.session.begin({ title }) → s: s.turn(told, opts) (the core's turn, his words never into the chat),
// s.log({ who, what, line, title?, detail? }), s.hold(line) (what his chat
// turns see while it is open: the activity block), s.end({ card }) (closes it; card { line (or mes), id?,
// type?, title? } adds one neutral grey line to the chat). The page ends every session a mount began
// when the app is closed, whichever way she leaves (back, home bar, switching person), so the
// app's own unmount may call s.end({ card }) first and nothing is ever left open.
let appOpts = { action:'', from:'' };
const appSessions = new Map();   // app id → Set of the sessions its mount began
function newSession(appId, o = {}, key = appId){   // key: whose set it is in (the call screen's call is not the 通话 app's mount)
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title = String(o.title || '').slice(0, 20);
  const set = appSessions.get(key) || new Set(); appSessions.set(key, set);
  let open = true, ended = null;
  const ready = (async () => await M.beginSession({ app: appId, title, id }))().catch(e => { console.error(e); return null; });
  const s = {
    id, app: appId, title, contact: M.currentId || '', ready,
    get open(){ return open; },
    turn: async (told, opts) => await M.turn(told, Object.assign({ app: appId }, opts)),
    async log(e = {}){ await ready; return await M.logEvent(Object.assign({ title: title || undefined }, e, { app: appId, session: id })); },
    async hold(line){ await ready; return open ? await M.holdSession(id, line) : null; },
    end(eo = {}){
      if (ended) return ended;
      open = false; set.delete(s);
      ended = (async () => { await ready; return await M.endSession(id, { card: (eo && eo.card) || null }); })().catch(e => { console.error(e); return { session:null, card:null }; });
      return ended;
    },
  };
  set.add(s);
  return s;
}
function mountApp(app){
  closeApp(app.id);
  const el = appScreen(app.id), ctx = Object.assign(appCtx(), {
    session: { begin: o => newSession(app.id, o) },
    action: String(appOpts.action || ''), from: String(appOpts.from || ''),
    withChip: () => withChip(app),
  });
  A.open(app.id, el, ctx);
  // a contact-scoped app's header shows his face and 和 <name>; a tap switches person (ending the session first)
  if (app.scope === 'contact' && !el.querySelector('[data-with]')){ const bar = el.querySelector('.bar'); if (bar) bar.insertAdjacentHTML('beforeend', withChip(app)); }
}
// → a Promise that settles when every session of that mount has ended (its card, if any, is in the chat)
function closeApp(id){
  const set = appSessions.get(id), all = set ? [...set] : [];
  A.close(id);   // the app's own unmount runs first, so it can end its session with a card
  appSessions.delete(id);
  return Promise.all(all.map(s => s.end()));
}
function withChip(app){
  const c = contactNow(); if (!c) return '';
  return `<button class="withchip" type="button" data-with="${esc(app.id)}" aria-label="${esc(T('apps.with.switch'))}"><span class="av xs"${c.avatar ? ` style="background-image:url(&quot;${esc(c.avatar)}&quot;)"` : ''}></span><span class="wn">${esc(T('apps.with', { name: c.name }))}</span></button>`;
}
// a contact-scoped app opened for someone: → true to open it now (he is the one open); otherwise this
// opens him first, or shows the picker (more than one companion, none named), and returns false
function forApp(a, want, opts){
  if (!want){
    if (M.contacts.length > 1 && !opts.picked) { pickContact(a, opts); return false; }
    return true;
  }
  if (want === M.currentId) return true;
  if (!M.contacts.some(c => c.id === want)) return true;   // not one of hers (an old address): the one open now
  switchFor(a, want, opts);
  return false;
}
async function switchFor(a, id, opts){
  // switching person ends the session first (its summary card goes into the chat of the one she was with)
  if (current === 'app:' + a.id) { const ending = closeApp(a.id); current = ''; await ending; }
  let ok = false;
  try { ok = await M.openContact(id); } catch {}
  if (!ok) { toast(T('import.toast.notopened')); if (!current) go('home'); return; }
  go('app:' + a.id, Object.assign({}, opts, { contact: M.currentId }));
}
function pickContact(a, opts = {}){
  const list = M.contacts;
  sheet(`<h3></h3><div class="opts contactpick">${list.map((c, i) => `<button data-who="${i}"><span class="pk"><span class="av xs"${c.avatar ? ` style="background-image:url(&quot;${esc(c.avatar)}&quot;)"` : ''}></span>${esc(c.name || '')}</span>${c.id === M.currentId ? `<span class="tag">${esc(T('apps.pick.now'))}</span>` : ''}</button>`).join('')}</div><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('h3').textContent = T('apps.pick.title');
    el.querySelectorAll('[data-who]').forEach(b => b.onclick = () => {
      const c = list[Number(b.dataset.who)]; closeSheet(); if (!c) return;
      if (current === 'app:' + a.id && c.id === M.currentId) return;   // the one she is already with
      go('app:' + a.id, Object.assign({}, opts, { contact: c.id, picked: true }));
    });
  });
}
document.addEventListener('click', e => {
  const w = e.target.closest('[data-with]'); if (!w) return;
  e.preventDefault(); const a = A.get(w.dataset.with); if (a) pickContact(a, appOpts);
});
// An app may keep watch while it is closed. watch(ctx) is called once, when the page is up, with
// the mount ctx plus badge(n) (a count on its tile; 0 = none) and notify(text, { tag }) (the phone's own notice;
// while the page is out of sight, the system notification instead, but only if she already allowed it for this
// page: Modu never asks for it).
const badges = new Map(), watched = new Set();
function drawBadge(id){
  const t = document.querySelector(`#soonGrid [data-app="${id}"]`), n = badges.get(id) || 0; if (!t) return;
  let b = t.querySelector('.badge'); if (!b) { b = document.createElement('b'); b.className = 'badge'; t.appendChild(b); }
  b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n;
}
function setBadge(id, n){ n = Math.max(0, Math.floor(Number(n) || 0)); if ((badges.get(id) || 0) === n && document.querySelector(`#soonGrid [data-app="${id}"] .badge`)) return; badges.set(id, n); drawBadge(id); }
function notify(text, o = {}){
  if (window.ModuScheduler && ModuScheduler.hold && ModuScheduler.hold(text, o, notify)) return;   // held through her quiet hours
  if (document.visibilityState !== 'visible'){
    try { if ('Notification' in window && Notification.permission === 'granted') { new Notification(S.name || 'Modu', { body: text, tag: o.tag || undefined, icon: 'brand/modu-icon-192.png' }); return; } } catch {}
  }
  toast(text);
}
function watchApps(){
  for (const a of A.list()) if (a.status === 'ready' && typeof a.watch === 'function' && !watched.has(a.id)){
    watched.add(a.id);
    try { a.watch(Object.assign(appCtx(), { badge: n => setBadge(a.id, n), notify })); } catch(e){ console.error(`app ${a.id}:`, e); }
  }
}

