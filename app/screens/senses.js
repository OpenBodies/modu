




const SNS = window.ModuSenses || null;
let photoOpen = false;   
function sensesSee(){
  const v = SNS ? SNS.see(settings) : { state: 'unknown', model: settings.model || '' }, name = S.name || T('photo.him'), model = v.model, svc = senseSvcName(v.svc);
  if (v.mind) return { v, big: T('senses.see.mind.no', { name }), sub: T('senses.see.mind.no', { name }) };
  const by = { yes: v.by === 'list' ? T('senses.see.list', { svc }) : T('senses.see.yes', { model }), maybe: T('senses.see.maybe'), unknown: T('senses.see.unknown'), nomodel: T('senses.see.nomodel'),
    no: v.by === 'name' ? T('senses.see.no.name') : T('senses.see.no') }[v.state] || T('senses.see.unknown');
  
  return { v, big: v.state === 'yes' ? T('senses.see.big.yes') : by, sub: by };
}
function renderSensesBlock(){
  const box = $('sensesBlock'); if (!box) return;
  if (!SNS) { box.innerHTML = ''; return; }
  const name = S.name || T('photo.him'), s = sensesSee(), P = window.ModuPhoto, ps = P ? P.settings() : null, prov = ps && P.provider(ps.provider);
  const send = P && P.ready() ? T('senses.send.yes', { svc: prov ? prov.name : '' }) : T('senses.send.no');
  const open = photoOpen;
  box.innerHTML = `<div class="gtitle">${esc(T('senses.title'))}</div>
<div class="group">
  <button class="opt" id="snSee"><span style="flex:1"><span>${esc(T('senses.see'))}</span><small id="snSeeV">${esc(s.sub)}</small></span><span class="val">›</span></button>
  <button class="opt" id="snSend" aria-expanded="${open}"><span style="flex:1"><span>${esc(T('senses.send', { name }))}</span><small>${esc(send)}</small></span><span class="val">${open ? '⌃' : '›'}</span></button>
  <button class="opt" id="snVoice" data-dev><span style="flex:1"><span>${esc(T('senses.voice', { name }))}</span><small id="snVoiceV"></small></span><span class="val">›</span></button>
  <button class="opt" id="snFace" data-dev><span style="flex:1"><span>${esc(T('senses.face', { name }))}</span><small id="snFaceV">${esc(T('senses.face.none'))}</small></span><span class="val">›</span></button>
  <div class="opt" id="snHear" data-dev><span style="flex:1"><span>${esc(T('senses.hear'))}</span><small id="snHearV"></small></span></div>
</div>
<div class="foot">${esc(T('senses.foot'))}</div>`;
  $('snSee').onclick = () => sensesSheet();
  
  $('snSend').onclick = () => { photoOpen = !photoOpen; const pb = $('photoBlock'); if (pb) pb.hidden = !photoOpen; renderSensesBlock(); if (photoOpen && typeof renderPhotoBlock === 'function') renderPhotoBlock(); };
  { const pb = $('photoBlock'); if (pb) pb.hidden = !open; }
  
  const va = typeof voiceApproved === 'function' ? voiceApproved() : null;
  $('snVoiceV').textContent = va ? T('senses.voice.phone', { voice: String(va.name || va.voice || va.engine || '') }) : T('senses.voice.none');
  $('snVoice').onclick = () => go('voice');
  
  $('snFace').onclick = () => go('body');
  Promise.resolve(M.bodyModel ? M.bodyModel() : null).then(f => { const el = $('snFaceV'); if (el && f) el.textContent = T('senses.face.vrm', { file: String(f.name || 'VRM') }); }).catch(() => {});
  
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, chrome = /Chrome\//.test(navigator.userAgent) && !/Edg\//.test(navigator.userAgent);
  $('snHearV').textContent = T(!SR ? 'senses.hear.no' : chrome ? 'senses.hear.google' : 'senses.hear.yes');
  applyDev();
}

function sensesSheet(){
  if (!SNS) return;
  const name = S.name || T('photo.him'), s = sensesSee(), v = s.v, svc = senseSvcName(v.svc), model = v.model;
  
  const yes = v.state === 'yes';
  const how = v.mind ? '' : { list: T(yes ? 'senses.see.how.list' : 'senses.see.how.list.no', { svc }), test: T(yes ? 'senses.see.how.test' : 'senses.see.how.test.no'), name: T('senses.see.how.name'), use: T('senses.see.how.use') }[v.by] || '';
  const who = v.mind ? T('pic.to.mind.no', { name }) + (v.mind.host ? ` (${v.mind.host})` : '') : v.state === 'nomodel' ? '' : v.state === 'yes' ? T('senses.see.who', { model, svc }) : v.state === 'no' ? T('senses.see.cant', { model, name }) : T('senses.see.who', { model, svc });
  const router = v.svc === 'openrouter' || v.svc === 'siliconflow';
  const to = v.mind ? '' : v.state === 'yes' ? T(router ? 'senses.see.to.router' : 'senses.see.to.chat', { svc }) : '';
  sheet(`<h3>${esc(T('senses.see'))}</h3>
  <p class="sn-big" id="snState" data-state="${esc(v.mind ? 'mind' : v.state)}">${esc(s.big)}</p>
  ${who ? `<p class="mnote" id="snWho">${esc(who)}</p>` : ''}${how ? `<p class="mnote" id="snHow">${esc(how)}</p>` : ''}
  ${!v.mind && v.state === 'no' ? `<p class="mnote">${esc(T('senses.see.pick'))}</p><button class="btn2" id="snSwitch">${esc(T('senses.see.switch'))} ›</button>` : ''}
  ${!v.mind && v.state !== 'nomodel' ? `<button class="btn2" id="snTry">${esc(T('senses.try'))}</button><p class="mnote">${esc(T('senses.try.note'))}</p><div class="opt why" id="snTryWhy" hidden></div>` : ''}
  ${v.state === 'nomodel' && !v.mind ? `<button class="btn2" id="snModel">${esc(T('senses.see.setmodel'))} ›</button>` : ''}
  <p class="mnote">${esc(T('senses.see.where', { name }))}${to ? ' ' + esc(to) : ''}</p>
  <button class="btn2" data-close>${esc(T('photo.close'))}</button>`, el => {
    const q = id => el.querySelector('#' + id);
    if (q('snTry')) q('snTry').onclick = () => sensesTry(el);
    if (q('snSwitch')) q('snSwitch').onclick = () => sensesSwitch();
    if (q('snModel')) q('snModel').onclick = () => { closeSheet(); go('settings'); setTimeout(() => { const r = $('sService'); if (r) r.scrollIntoView({ block: 'center' }); }, 300); };
  });
}

async function sensesTry(el){
  const b = el.querySelector('#snTry'), MS = window.ModuModelSetup || {};
  const model = SNS.see(settings).model;
  b.disabled = true; b.textContent = T('senses.try.working', { model });
  let r; try { r = await SNS.test(settings); } catch (e) { r = { ok: false, state: 'unknown', why: (e && e.code) || 'other', detail: String((e && e.message) || '') }; }
  b.disabled = false; b.textContent = T('senses.try');
  const text = r.why === 'yes' ? T('senses.try.yes', { model }) : r.why === 'wrong' ? T('senses.try.wrong', { model }) : r.why === 'refused' ? T('senses.try.refused', { model })
    : r.why === 'timeout' ? T('senses.try.timeout', { model }) : (MS.errWords ? MS.errWords({ code: r.why, message: r.detail }) : r.why);
  const raw = r.ok ? '' : r.detail ? [`${T('settings.modelname')}: ${model}`, r.status ? `HTTP ${r.status}` : '', r.detail].filter(Boolean).join('\n') : '';
  
  renderSensesBlock();
  if (!$('scrim').classList.contains('open') || !document.getElementById('snTryWhy')) return;
  sensesSheet();
  const w2 = document.getElementById('snTryWhy'); if (!w2) return;
  if (MS.showWhy) MS.showWhy(w2, { text, raw }); else { w2.hidden = false; w2.textContent = text; }
  w2.dataset.why = r.why;
}

async function sensesSwitch(){
  closeSheet();
  let list; try { list = await M.listModels(settings); } catch (e) {
    go('settings'); setTimeout(() => { const MS = window.ModuModelSetup; if (MS && MS.showWhy) MS.showWhy($('fetchWhy'), { text: MS.errWords(e), raw: MS.rawOf(e, settings) }); const r = $('fetchModels'); if (r) r.scrollIntoView({ block: 'center' }); }, 300);
    return;
  }
  const sees = (list || []).filter(m => Array.isArray(m.takes) && m.takes.includes('image'));
  modelSheet(sees.length ? sees : list || [], settings.model, m => {
    settings.model = m.id; persist(); if (Array.isArray(m.takes) && SNS) SNS.remember(settings, { see: m.takes.includes('image') ? 'yes' : 'no', by: 'list' });
    if (!$('s-settings').hidden) renderSettings(); else renderSensesBlock();
    toast(T('model.fetch.picked', { model: m.id }));
  });
}
if (SNS) M.on(ev => { if (ev === 'loaded' && !$('s-settings').hidden) renderSensesBlock(); });
