$('switchChar').onclick = () => go('chats');
$('memRow').onclick = () => go('memory');   

function safeSheet(){
  sheet(`<h3>${esc(T('safe.title'))}</h3><p>${esc(T(SAFE ? 'safe.text' : 'safe.enter.text'))}</p>` + (SAFE
    ? `<button class="btn" id="safeReset">${esc(T('safe.reset'))}</button><button class="btn2" id="safeLeave">${esc(T('safe.leave'))}</button><button class="btn2" data-close>${esc(T('safe.stay'))}</button>`
    : `<button class="btn" id="safeEnter">${esc(T('safe.enter'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`), el => {
    const b = id => el.querySelector('#' + id);
    if (b('safeReset')) b('safeReset').onclick = () => window.ModuSafe.leave(true);
    if (b('safeLeave')) b('safeLeave').onclick = () => window.ModuSafe.leave(false);
    if (b('safeEnter')) b('safeEnter').onclick = () => window.ModuSafe.enter();
  });
}
$('safeMode').onclick = safeSheet;


const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const STANDALONE = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);


function plainErr(e, pre){ const k = e && e.code ? pre + e.code : ''; return k && k in WORDS ? T(k) : e && /[\u4e00-\u9fff]/.test(e.message || '') ? e.message : T(pre + 'other'); }
let exporting = false, restoring = false;   
$('exportBtn').onclick = async () => {
  if (exporting) return; exporting = true;
  
  try {
    const r = await window.ModuBackup.exportCompanion(M);
    
    if (window.ModuBackup.hostSave){
      const got = await window.ModuBackup.save(r.blob, r.filename);
      if (got && got.saved){ toast(T('shell.export.done', { file: r.filename })); $('vExport').textContent = T('settings.export.saved') + ' ›'; }
      else toast(T('shell.export.not'));
      return;
    }
    window.ModuBackup.save(r.blob, r.filename);
    if (IOS) toast(T('settings.export.ready', { file: r.filename }));
    else { toast(T('settings.export.done', { file: r.filename })); $('vExport').textContent = T('settings.export.saved') + ' ›'; }
  }
  catch(e){ toast(T('settings.export.fail') + plainErr(e, 'settings.export.err.')); }
  finally { exporting = false; }
};
$('importBtn').onclick = () => { if (DEMO) { toast(T('settings.import.demo')); return; } $('importFile').click(); };

function askSame(p){
  return new Promise(resolve => {
    const scrim = $('scrim'), out = e => { if (e.target === scrim || e.target.closest('[data-close]')) done(null); };
    const done = v => { scrim.removeEventListener('click', out); resolve(v); };
    scrim.addEventListener('click', out);
    sheet(`<h3></h3><p></p><button class="btn" id="sameOpen"></button><button class="btn2" id="sameAgain"></button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
      el.querySelector('h3').textContent = T('settings.import.same.title', { name: p.same.name });
      el.querySelector('p').textContent = T('settings.import.same.text', { name: p.same.name });
      el.querySelector('#sameOpen').textContent = T('settings.import.same.open', { name: p.same.name });
      el.querySelector('#sameAgain').textContent = T('settings.import.same.again');
      el.querySelector('#sameOpen').onclick = () => { closeSheet(); done('open'); };
      el.querySelector('#sameAgain').onclick = () => { closeSheet(); done('again'); };
    });
  });
}
$('importFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f || restoring) return;
  restoring = true;
  try {
    const p = await window.ModuBackup.peek(f, M);
    if (p.same){
      const a = await askSame(p);
      if (a === 'open'){ if (await M.openContact(p.same.id)) go('chat'); else toast(T('import.toast.notopened')); }
      if (a !== 'again') return;
    }
    let root;
    if (PICK) { toast(T('import.toast.pick')); root = await window.showDirectoryPicker({ mode:'readwrite', id:'modu' }); }
    else root = M.phoneRoot();
    const r = await window.ModuBackup.importCompanion(f, root, M);
    toast(T('settings.import.done', { name: r.name })); go('chat');
    if (!PICK) keepNotice({ persisted: r.persisted });   
  } catch(err){
    if (err.name === 'AbortError') return;
    if (String(err.code).startsWith('storage-')) problem(T('save.fail.title'), T('settings.import.fail') + plainErr(err, 'settings.import.err.'), failLine(err));
    else toast(T('settings.import.fail') + plainErr(err, 'settings.import.err.'));
  } finally { restoring = false; }
};




M.on((ev, d) => { if (ev !== 'storage') return; if (d && d.where === 'memory') storageWarn({ ok: false, why: 'no-indexeddb', kind: 'memory' }); else keepNotice(d); });



const keepTold = new Set();
let keepWaiting = '';
function keepNotice(d){
  if (!d || d.persisted !== false) return;
  const k = IOS && !STANDALONE ? 'keep.ios' : 'keep.other', seen = 'modu-keep-told';
  if (keepTold.has(k) || keepWaiting === k) return;
  try { if (localStorage.getItem(seen) === k) return; } catch {}
  const told = () => { keepTold.add(k); try { localStorage.setItem(seen, k); } catch {} };
  keepWaiting = k;
  setTimeout(() => {
    const name = S.name || T('about.him');
    if (k === 'keep.other') { keepWaiting = ''; told(); toast(T('keep.other', { name })); return; }
    sheetLater(`<h3></h3><p></p><button class="btn" id="keepExport">${esc(T('settings.export'))}</button><button class="btn2" id="keepOk">${esc(T('ok'))}</button>`, el => {
      keepWaiting = '';
      el.querySelector('h3').textContent = T('keep.ios.title', { name }); el.querySelector('p').textContent = T('keep.ios.text', { name });
      el.querySelector('#keepExport').onclick = () => { told(); closeSheet(); $('exportBtn').click(); };
      el.querySelector('#keepOk').onclick = () => { told(); closeSheet(); };
    });
  }, 900);
}




const UA = navigator.userAgent, HARMONY = /OpenHarmony/i.test(UA) && !/Android/i.test(UA), ANDROID = /Android/i.test(UA);
const CHROME = ANDROID && /Chrome\//.test(UA) && !/HuaweiBrowser|HONORBrowser|HarmonyOS|MiuiBrowser|HeyTapBrowser|VivoBrowser|SamsungBrowser|UCBrowser|QQBrowser|Quark|EdgA|OPR\/|\bQQ\/|MicroMessenger|; wv\)/.test(UA);
$('installBtn').hidden = STANDALONE || !(IOS || ANDROID || HARMONY);
$('installBtn').onclick = () => {
  const k = IOS ? 'install.ios' : HARMONY ? 'install.harmony' : CHROME ? 'install.android' : 'install.other';
  sheet(`<h3>${esc(T('install.title'))}</h3><p style="white-space:pre-line">${esc(T(k))}</p><button class="btn" data-close>${esc(T('ok'))}</button>`);
};

$('aboutBtn').onclick = () => {
  const name = S.name || T('about.him');
  sheet(`<h3>${esc(T('about.title'))}</h3>` + ['about.words', 'about.kept', 'about.peek', 'about.money', 'about.model'].map(k => `<p>${esc(T(k, { name }))}</p>`).join('') +
    `<p class="sub">${esc(T('about.version', { v: VERSION }))}</p>` +
    
    (window.ModuShellLink ? `<p class="sub" id="aboutShell">${esc(T('about.shell', { v: window.ModuShellLink.shell }))}</p>` : '') +
    `<button class="btn" data-close>${esc(T('ok'))}</button>`);
};

let devTaps = 0, devTapT = 0;
$('versionRow').onclick = () => {
  clearTimeout(devTapT); devTapT = setTimeout(() => devTaps = 0, 3000);
  devTaps++;
  if (devTaps >= 7) { devTaps = 0; setDev(!DEV); renderSettings(); toast(T(DEV ? 'settings.dev.on' : 'settings.dev.offed')); return; }
  if (devTaps >= 4) toast(T(DEV ? 'settings.dev.left.off' : 'settings.dev.left', { n: 7 - devTaps }));
};
$('devOff').onclick = () => { setDev(false); renderSettings(); toast(T('settings.dev.offed')); };

function renderBridge(b){
  const t = b.status === 'off' ? '' : T('settings.bridge.' + b.status);
  $('vBridge').hidden = !t;
  $('vBridge').textContent = t + (b.status === 'on' && b.drivers.length ? ' · ' + b.drivers.join('、') : '');
  $('vBridge2').textContent = t ? $('vBridge').textContent : T('dev.bridge.none');
  const sc = b.status === 'on' && b.drivers.includes('stackchan');
  $('scChip').textContent = T(sc ? 'dev.on' : b.status === 'on' ? 'dev.bridge.only' : 'dev.off');
  $('scChip').classList.toggle('ok', sc);
  $('scSub').textContent = T(sc ? 'dev.stackchan.on' : 'dev.stackchan.sub');
}


function askBridge(url){
  sheet(`<h3>${esc(T('settings.bridge.ask'))}</h3><p>${esc(T('settings.bridge.ask.text'))}</p><p id="bAskAddr" style="word-break:break-all">${esc(url)}</p><button class="btn" id="bAllow">${esc(T('settings.bridge.allow'))}</button><button class="btn2" id="bDeny" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('#bAllow').onclick = () => { settings.bridge = url; persist(); $('sBridge').value = $('sBridge2').value = url; M.bridgeConnect(url); closeSheet(); };
  });
}

