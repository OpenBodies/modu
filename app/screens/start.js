
applyLook();
L.applyUserCSS();
fitViewport();


if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});


(function splash(){
  const el = $('splash'), shot = qs.has('shot'), force = qs.get('splash') === '1';
  let seen = false; try { seen = sessionStorage.getItem('modu-splash') === '1'; sessionStorage.setItem('modu-splash', '1'); } catch {}
  if (!force && (shot || seen)) { el.remove(); return; }
  el.hidden = false;
  const gone = () => el.remove();
  el.onclick = () => { el.classList.add('out'); setTimeout(gone, 420); };
  if (shot) return;
  
  const hold = Math.max(150, Math.min(700, 700 - performance.now()));
  el.style.setProperty('--splash-hold', hold + 'ms'); el.classList.add('run');
  el.addEventListener('animationend', e => { if (e.animationName === 'splash-out') gone(); });
  setTimeout(gone, hold + 600);   
})();
if (settings.bridge) M.bridgeConnect(settings.bridge);
if (qs.get('presence')) M.setPresence(qs.get('presence'));   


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
    
    const who = { en:'char_en' }[qs.get('demo')] || 'char_zh';
    try { staged = await M.loadDemo('../samples/', who); showStaged(); }
    catch(e){ note(T('import.demo.fail'), true); }
    const want = location.hash.slice(1);
    if (qs.has('go') || (want && want !== 'import')) { await M.loadStaged(staged); staged = null; go(qs.get('go') || want); openAt(); return; }
    go('import'); openAt(); return;
  }
  
  
  
  
  if (M.storageCheck) M.storageCheck().then(storageWarn);   
  await M.loadContacts();
  await seedFirst();
  showFirstRun(); firstRunAgain();
  const last = M.current() || M.contacts[0];
  let opened = false;
  
  if (last && await M.canOpenWithoutAsking(last)) { try { opened = await M.openContact(last.id); } catch(e){ toast(T('boot.open.fail', { name: last.name, why: /[\u4e00-\u9fff]/.test(e && e.message || '') ? e.message : T('import.toast.notopened') })); } }
  const want = location.hash.slice(1);
  lockTarget = !opened && M.contacts.length ? 'chats' : want && want !== 'lock' && want !== 'import' ? want : 'home';
  if (!want || want === 'lock' || needCode()) go('lock'); else unlock();
  openAt();
})();
