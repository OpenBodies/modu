// ---------- 身体: 虚拟形象 + 关联设备 ----------
const MOOD_LABEL = e => T('mood.' + (STICKERS[e] ? e : 'neutral'));
function moodChip(el, e){ const em = moodEmoji(e); el.innerHTML = (em ? `<span class="emoji">${esc(em)}</span>` : em === '' ? '' : `<svg class="ic"><use href="#${STICKERS[e] || 'm-neutral'}"/></svg>`) + esc(MOOD_LABEL(e)); }
function lastMood(){ const m = lastHis(); return (m && m.extra && m.extra.modu_emotion) || 'neutral'; }
// 虚拟形象: his VRM drawn live in the card when there is one (avatar.js), else his picture
let bodyFace = null;
async function renderBody(){
  setAvatars();
  moodChip($('bodyMood'), lastMood());
  const vrm = await vrmSource();
  $('bodyHeading').textContent = T(vrm ? 'body.heading.vrm' : 'body.heading');
  $('bodyText').textContent = T(vrm ? 'body.text.vrm' : DEV ? 'body.text.dev' : 'body.text');
  $('vVrm').textContent = (vrm ? vrm.name : T('body.model.none')) + ' ›';
  $('voiceSw2').classList.toggle('on', !!look.voice);
  $('sBridge2').value = settings.bridge || '';
  renderBridge(M.bridge.status ? { status: M.bridge.status, drivers: M.bridge.drivers } : { status:'off', drivers:[] });
  $('teaserFace').style.backgroundImage = S.avatarURL ? `url("${S.avatarURL}")` : '';
  if (vrm && !bodyFace){
    bodyFace = 'loading'; $('teaserFace').classList.add('live');
    try {
      const A = await import('./avatar.js');
      const f = await A.mount($('teaserFace'), vrm.url, { portrait:true });
      if (current !== 'body') { f.dispose(); bodyFace = null; return; }
      bodyFace = f; f.setEmotion(lastMood());
    } catch(e){ console.warn('avatar:', e); bodyFace = null; $('teaserFace').classList.remove('live'); }
  }
}
function leaveBody(){ if (bodyFace && bodyFace !== 'loading') bodyFace.dispose(); bodyFace = null; $('teaserFace').classList.remove('live'); }
for (const t of document.querySelectorAll('[data-tab]')) t.onclick = () => {
  for (const x of document.querySelectorAll('[data-tab]')) x.classList.toggle('on', x === t);
  $('tab-avatar').hidden = t.dataset.tab !== 'avatar'; $('tab-devices').hidden = t.dataset.tab !== 'devices';
};
$('pickVrm').onclick = () => $('vrmFile').click();
$('vrmFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; await M.setBodyModel(f); vrmCache = undefined; leaveBody(); toast(T('body.model.done')); renderBody(); };
$('voiceSwitch2').onclick = () => { look.voice = !look.voice; saveLook(); renderBody(); };
$('sBridge2').onchange = () => { settings.bridge = $('sBridge2').value.trim(); persist(); M.bridgeConnect(settings.bridge); };
// Which VRM: the one she picked (kept in this browser), else ?vrm=<url>, else, on this PC only,
// ../samples/face.vrm if it is there (gitignored: a developer's own model); else none, and the call
// shows his picture.
let vrmCache;
async function vrmSource(){
  if (vrmCache !== undefined) return vrmCache;
  const own = await M.bodyModel();
  if (own) return vrmCache = { name: own.name, url: URL.createObjectURL(own.blob) };
  // the local face.vrm is a developer's, so it is only looked for with the developer switch on (no 404 for her)
  const want = qs.get('vrm') || (DEV && /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? '../samples/face.vrm' : '');
  if (want) try { const r = await fetch(want, { method:'HEAD' }); if (r.ok) return vrmCache = { name: want.split('/').pop(), url: want }; } catch {}
  return vrmCache = null;
}

