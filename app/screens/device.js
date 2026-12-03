$('switchChar').onclick = () => go('chats');
$('memRow').onclick = () => go('memory');   // the count opens 记忆
// 安全模式 (safe.js): the way back when a look breaks the page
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
// 备份 (backup.js): export his folder as one .zip; import one back as a new contact
// an iPhone / iPad (Safari asks before a download, and she may say no): the toast says it is ready, not saved
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const STANDALONE = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
// what she sees when a backup goes wrong is plain words: a known code has its own line, a sentence the core or
// backup.js wrote in Chinese stays, raw JS text never
function plainErr(e, pre){ const k = e && e.code ? pre + e.code : ''; return k && k in WORDS ? T(k) : e && /[\u4e00-\u9fff]/.test(e.message || '') ? e.message : T(pre + 'other'); }
let exporting = false, restoring = false;   // a second tap while the first is still working does nothing
$('exportBtn').onclick = async () => {
  if (exporting) return; exporting = true;
  // one .zip, said as one file, and the row keeps saying it was saved (a toast alone is easy to miss)
  try {
    const r = await window.ModuBackup.exportCompanion(M);
    // a host's save sheet (the Android shell, ModuBackup.hostSave): saved only when she saved it there, never "in 下载"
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
// the same backup restored again: she is asked (open him / one more / cancel). → 'open' | 'again' | null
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
    if (!PICK) keepNotice({ persisted: r.persisted });   // 换手机: the same once-only line as after her own import
  } catch(err){
    if (err.name === 'AbortError') return;
    if (String(err.code).startsWith('storage-')) problem(T('save.fail.title'), T('settings.import.fail') + plainErr(err, 'settings.import.err.'), failLine(err));
    else toast(T('settings.import.fail') + plainErr(err, 'settings.import.err.'));
  } finally { restoring = false; }
};
// after she moves her own companion into this phone the core asks the browser to keep him
// ('storage'). Not kept: said once. On an iPhone not opened from the home screen, Safari clears a site after 7 days
// without a visit, and private browsing loses him when the tab closes. A home-screen web app has its own storage, so the
// way to keep him is a backup carried over: 导出备份 here, then import it in the home-screen 小手机; elsewhere, a backup.
M.on((ev, d) => { if (ev !== 'storage') return; if (d && d.where === 'memory') storageWarn({ ok: false, why: 'no-indexeddb', kind: 'memory' }); else keepNotice(d); });
// the sheet waits for an open one (the default char's question) to close; it counts as seen only when
// one of its own buttons is tapped (a stray tap on the backdrop does not); and with localStorage blocked (an in-app browser,
// old private mode) it is said once per visit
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
// 放到手机桌面: the steps for the phone she is on. iPhone: Safari's 添加到主屏幕. Android in Chrome: its
// 添加到主屏幕 / 安装应用 (the manifest makes it an app with no address bar). Anywhere else (Huawei's own app, QQ, WeChat,
// which may only make a bookmark that opens with its bars): open it in Chrome. HarmonyOS NEXT (no Android, no Chrome):
// Huawei's own app is the only way, its own steps. Not shown on a computer, nor once she opened 小手机 from the home screen.
const UA = navigator.userAgent, HARMONY = /OpenHarmony/i.test(UA) && !/Android/i.test(UA), ANDROID = /Android/i.test(UA);
const CHROME = ANDROID && /Chrome\//.test(UA) && !/HuaweiBrowser|HONORBrowser|HarmonyOS|MiuiBrowser|HeyTapBrowser|VivoBrowser|SamsungBrowser|UCBrowser|QQBrowser|Quark|EdgA|OPR\/|\bQQ\/|MicroMessenger|; wv\)/.test(UA);
$('installBtn').hidden = STANDALONE || !(IOS || ANDROID || HARMONY);
$('installBtn').onclick = () => {
  const k = IOS ? 'install.ios' : HARMONY ? 'install.harmony' : CHROME ? 'install.android' : 'install.other';
  sheet(`<h3>${esc(T('install.title'))}</h3><p style="white-space:pre-line">${esc(T(k))}</p><button class="btn" data-close>${esc(T('ok'))}</button>`);
};
// 关于: the true facts about how his things are made and kept, said once, here, in plain words
$('aboutBtn').onclick = () => {
  const name = S.name || T('about.him');
  sheet(`<h3>${esc(T('about.title'))}</h3>` + ['about.words', 'about.kept', 'about.peek', 'about.money', 'about.model'].map(k => `<p>${esc(T(k, { name }))}</p>`).join('') +
    `<p class="sub">${esc(T('about.version', { v: VERSION }))}</p>` +
    // inside the Android app: the shell's version (app/shell.js says what it wired, window.ModuShellLink)
    (window.ModuShellLink ? `<p class="sub" id="aboutShell">${esc(T('about.shell', { v: window.ModuShellLink.shell }))}</p>` : '') +
    `<button class="btn" data-close>${esc(T('ok'))}</button>`);
};
// 版本: seven taps turn the developer switch on or off (like a phone's 关于手机 → 版本号)
let devTaps = 0, devTapT = 0;
$('versionRow').onclick = () => {
  clearTimeout(devTapT); devTapT = setTimeout(() => devTaps = 0, 3000);
  devTaps++;
  if (devTaps >= 7) { devTaps = 0; setDev(!DEV); renderSettings(); toast(T(DEV ? 'settings.dev.on' : 'settings.dev.offed')); return; }
  if (devTaps >= 4) toast(T(DEV ? 'settings.dev.left.off' : 'settings.dev.left', { n: 7 - devTaps }));
};
$('devOff').onclick = () => { setDev(false); renderSettings(); toast(T('settings.dev.offed')); };
// the bridge, shown in 设置 → 高级 and in 身体 → 关联设备 (StackChan is one of its drivers)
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

// a bridge address from a link that is not this computer: nothing connects until she answers
function askBridge(url){
  sheet(`<h3>${esc(T('settings.bridge.ask'))}</h3><p>${esc(T('settings.bridge.ask.text'))}</p><p id="bAskAddr" style="word-break:break-all">${esc(url)}</p><button class="btn" id="bAllow">${esc(T('settings.bridge.allow'))}</button><button class="btn2" id="bDeny" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('#bAllow').onclick = () => { settings.bridge = url; persist(); $('sBridge').value = $('sBridge2').value = url; M.bridgeConnect(url); closeSheet(); };
  });
}

