// ---------- 设置 ----------
// a preset that came with his card is the card's settings: one read-only line with its size, no block names
// (they can name what is meant to stay hidden). Only a preset she added herself (搬家, later) lists its blocks with
// switches. Modu's own default preset is not listed.
function renderPresetBox(){
  const P = M.presetLayer ? M.presetLayer() : null, blocks = P && P.source !== 'default' && P.preset ? P.preset.blocks : [];
  $('presetBox').hidden = !blocks.length; const box = $('presetList'); box.innerHTML = '';
  $('presetFoot').textContent = T(P && P.mine ? 'layers.preset.foot.mine' : 'layers.preset.foot');
  if (!blocks.length) return;
  if (!P.mine){ const d = document.createElement('div'); d.className = 'opt'; d.id = 'presetCard'; d.innerHTML = '<span></span>'; d.firstChild.textContent = T('layers.preset.card', { n: blocks.length }); box.appendChild(d); return; }
  for (const b of blocks){
    const d = document.createElement('button'); d.className = 'opt'; d.dataset.block = b.id; d.innerHTML = '<span></span><span class="switch"></span>';
    d.firstChild.textContent = b.name; d.lastChild.classList.toggle('on', !!b.on);
    d.onclick = async () => { try { await M.presetSwitch(b.id, !b.on); } catch(e){ toast(e.message); } renderPresetBox(); };
    box.appendChild(d);
  }
}
// the card's own regex, params (with how many hidden settings, never their names) and contacts, one read-only
// line each; Modu's defaults are not listed
function renderCardBox(){
  const box = $('cardList'), lines = []; box.innerHTML = '';
  const rx = M.regex ? new Set(['prompt', 'display'].map(s => M.regex.layer(s)).filter(l => l.source !== 'default').flatMap(l => l.scripts)).size : 0;
  if (rx) lines.push(T('layers.card.regex', { n: rx }));
  const cf = S.cardFolder || {}, nState = M.state ? Object.keys(M.state.declared()).length : 0;
  if (cf.params || (M.params && M.params.info().writer === 'hand')) lines.push(T('layers.card.params') + (nState ? T('layers.card.state', { n: nState }) : ''));
  else if (nState) lines.push(T('layers.card.state.only', { n: nState }));
  const fd = cf.contacts && M.folderData, ppl = fd && fd.contacts ? [].concat(Array.isArray(fd.contacts) ? fd.contacts : fd.contacts.contacts || fd.contacts.people || []).filter(p => p && String(p.name || p.label || '').trim()).length : 0;
  if (ppl) lines.push(T('layers.card.contacts', { n: ppl }));
  for (const l of lines){ const d = document.createElement('div'); d.className = 'opt'; d.innerHTML = '<span></span>'; d.firstChild.textContent = l; box.appendChild(d); }
  $('cardBox').hidden = !lines.length;
}
function renderSettings(){
  setAvatars();
  for (const b of document.querySelectorAll('[data-provider]')) b.classList.toggle('on', b.dataset.provider === settings.provider);
  $('customRows').hidden = settings.provider !== 'custom';
  // an address of a known service saved in another form (an old https://openrouter.ai/api) is saved as the service's own
  const known = settings.provider === 'custom' && M.modelServices.find(x => x.id === M.serviceOf(settings.endpoint));
  if (known && settings.endpoint !== known.endpoint && (!settings.service || settings.service === known.id)){ settings.endpoint = known.endpoint; persist(); }
  const svc = svcOf(settings);   // the service by name, where to get its key; 地址 only for 自己填
  // no model yet (a fresh profile on a real hostname): 还没选, and no empty 地址 box until she picks 自己填
  const none = noModelYet(settings);
  $('vService').textContent = (none ? T('model.svc.none') : svcName(svc)) + ' ›'; $('vServiceHow').textContent = T(none ? 'model.how.none' : 'model.how.' + svc); $('endpointRow').hidden = none || svc !== 'own';
  $('sEndpoint').value = settings.provider === 'custom' ? settings.endpoint : '';
  $('sModel').value = settings.provider === 'custom' ? settings.model : '';
  $('sKey').value = settings.key || '';
  $('rememberSw').classList.toggle('on', !!settings.remember);
  $('sBridge').value = settings.bridge || ''; $('sWindow').value = settings.window || 40;
  $('vPron').textContent = label(PRON(), M.pronouns().raw || 'he/him') + ' ›';
  renderPresetBox(); renderCardBox(); renderAppOptsBox();   // 应用: each app's own options (app-options.js)
  // his card folder and its regex may still be loading just after he moved in: draw the two boxes again once they are read
  Promise.resolve(M.cardsRead).then(() => { if (!$('s-settings').hidden){ renderPresetBox(); renderCardBox(); } });
  const c = M.current();
  $('vFolder').textContent = DEMO ? T('settings.chatlog.demo') : !S.writable ? T('settings.chatlog.none') : c && c.where === 'phone' ? T('settings.chatlog.phone') : T('settings.chatlog.folder', { folder: S.folderName });
  $('vMemCount').textContent = T('settings.memory.count', { n: S.memory.length });
  $('vVersion').textContent = T('settings.version', { v: VERSION });
  applyDev();
  // 本机's token row: only with 本机 chosen, and only when 本机 itself shows (the developer switch)
  $('localRows').hidden = !DEV || settings.provider !== 'local'; $('sToken').value = settings.token || '';
  $('lockSw').classList.toggle('on', Lk.on()); $('lockChange').hidden = !Lk.on();
  // nobody here: 设置 still opens (model, 锁屏, 导入备份, 关于); his rows and 导出备份 wait for him
  $('himBlock').hidden = !S.name; $('exportBtn').hidden = !S.name;
  if (!S.name){ $('presetBox').hidden = true; $('cardBox').hidden = true; }
}
// 锁屏密码: on / off, and a new code typed twice. Stored hashed (lock.js), never as she typed it.
$('lockBtn').onclick = () => { Lk.setOn(!Lk.on()); if (Lk.on()) Lk.markUnlocked(); renderSettings(); toast(T(Lk.on() ? 'settings.lock.turned.on' : 'settings.lock.turned.off')); };
$('lockChange').onclick = () => sheet(`<h3>${esc(T('settings.lock.change'))}</h3><p>${esc(T('settings.lock.new'))}</p>
  <input type="password" id="lkNew1" inputmode="numeric" maxlength="6" autocomplete="new-password" data-tp="settings.lock.code1">
  <input type="password" id="lkNew2" inputmode="numeric" maxlength="6" autocomplete="new-password" data-tp="settings.lock.code2">
  <button class="btn" id="lkSave">${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
  for (const i of el.querySelectorAll('input')) { i.type = 'password'; i.placeholder = T(i.dataset.tp); i.style.cssText = 'width:100%;box-sizing:border-box;margin-bottom:12px;padding:10px 12px;border-radius:12px;border:1px solid var(--m-line);background:var(--m-ta);color:var(--m-fg);font-size:18px;letter-spacing:.3em'; }
  el.querySelector('#lkSave').onclick = () => {
    const a = el.querySelector('#lkNew1').value.trim(), b = el.querySelector('#lkNew2').value.trim();
    if (!/^\d{6}$/.test(a)) { toast(T('settings.lock.bad')); return; }
    if (a !== b) { toast(T('settings.lock.mismatch')); return; }
    Lk.set(a); Lk.markUnlocked(); closeSheet(); renderSettings(); toast(T('settings.lock.done'));
  };
});
