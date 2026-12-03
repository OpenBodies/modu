// ---------- start ----------
applyLook();
L.applyUserCSS();
fitViewport();
// No service worker (one left Safari on an iPhone blank; the manifest alone makes the phone app). One left
// from an older version on this phone is taken away (sw.js removes itself too).
if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
// 开屏: once per visit (this tab), gone within 1.2 s, a tap skips it; the phone boots underneath.
// Never in screenshots (?shot=1) unless ?splash=1, which keeps it on screen to be photographed.
(function splash(){
  const el = $('splash'), shot = qs.has('shot'), force = qs.get('splash') === '1';
  let seen = false; try { seen = sessionStorage.getItem('modu-splash') === '1'; sessionStorage.setItem('modu-splash', '1'); } catch {}
  if (!force && (shot || seen)) { el.remove(); return; }
  el.hidden = false;
  const gone = () => el.remove();
  el.onclick = () => { el.classList.add('out'); setTimeout(gone, 420); };
  if (shot) return;
  // on screen about 0.7 s, less if the page was slow to start, so it is gone by about 1.1 s after the page began
  const hold = Math.max(150, Math.min(700, 700 - performance.now()));
  el.style.setProperty('--splash-hold', hold + 'ms'); el.classList.add('run');
  el.addEventListener('animationend', e => { if (e.animationName === 'splash-out') gone(); });
  setTimeout(gone, hold + 600);   // and if animationend never comes, it still goes
})();
if (settings.bridge) M.bridgeConnect(settings.bridge);
if (qs.get('presence')) M.setPresence(qs.get('presence'));   // for trying the lock screen
// For screenshots: ?page=2 opens the home screen's second page, ?tab=devices the 身体 devices tab,
// ?tap=<selector> taps one thing (a sheet, a choice) after the screen opens, ?scroll=<selector> scrolls it into view.
function openAt(){
  if (SAFE) setTimeout(safeSheet, 400);
  if (qs.get('page') === '2') requestAnimationFrame(() => { $('pages').scrollLeft = $('pages').clientWidth; });
  if (qs.get('tab')) { const t = document.querySelector(`[data-tab="${qs.get('tab')}"]`); if (t) t.click(); }
  if (qs.get('scroll')) setTimeout(() => { const t = document.querySelector(qs.get('scroll')); if (t) t.scrollIntoView({ block:'center' }); }, 200);
  if (qs.get('tap')) setTimeout(() => { const t = document.querySelector(qs.get('tap')); if (t) t.click(); }, 300);
}
(async () => {
  await Promise.all([loadWords(), A.ready, window.ModuKaomoji ? window.ModuKaomoji.load() : null]); applyWords(); applyDev(); holdBeta(); renderPage2(); watchApps(); tick(); if (window.ModuScheduler) ModuScheduler.init({ T, toast, go, sheet, choose, esc, $, settings: () => settings, persist, current: () => current, name: () => S.name, redrawChat: () => { if (current === 'chat') renderChat(); } }); showStaged(); renderBridge({ status:'off', drivers:[] });
  if (bridgeAsk) askBridge(bridgeAsk);
  if (DEMO){
    // ?demo=1: the default companion char with a sample chat (samples/char_zh*); ?demo=en: char in English; anything else: char
    const who = { en:'char_en' }[qs.get('demo')] || 'char_zh';
    try { staged = await M.loadDemo('../samples/', who); showStaged(); }
    catch(e){ note(T('import.demo.fail'), true); }
    const want = location.hash.slice(1);
    if (qs.has('go') || (want && want !== 'import')) { await M.loadStaged(staged); staged = null; go(qs.get('go') || want); openAt(); return; }
    go('import'); openAt(); return;
  }
  // Everyone she has brought home is in this browser's contacts. A fresh install (no companion ever)
  // first gets the default companion char (samples/char_zh.png; char_en.png with ?lang=en; core firstRun). Then it opens like a phone: the lock
  // screen, then home (or the screen she was on). The last companion is opened if the browser allows it
  // without asking; otherwise 聊天 lists them (one tap lets the browser ask).
  if (M.storageCheck) M.storageCheck().then(storageWarn);   // beside the start, never holding it up (a core of her own may not have it)
  await M.loadContacts();
  await seedFirst();
  showFirstRun(); firstRunAgain();
  const last = M.current() || M.contacts[0];
  let opened = false;
  // a folder that will not open is said in plain words (the core's sentence), never a blank phone
  if (last && await M.canOpenWithoutAsking(last)) { try { opened = await M.openContact(last.id); } catch(e){ toast(T('boot.open.fail', { name: last.name, why: /[\u4e00-\u9fff]/.test(e && e.message || '') ? e.message : T('import.toast.notopened') })); } }
  const want = location.hash.slice(1);
  lockTarget = !opened && M.contacts.length ? 'chats' : want && want !== 'lock' && want !== 'import' ? want : 'home';
  if (!want || want === 'lock' || needCode()) go('lock'); else unlock();
  openAt();
})();
