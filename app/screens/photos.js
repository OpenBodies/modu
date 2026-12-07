


const PH = window.ModuPhoto || null;




function photoFill(d, m, k, cap){
  if (!PH || !m) return;
  
  if (!PH.ready() && !PH.everMade()) return;
  
  const c = PH.bind();
  
  if (!photoHis(c, m)) return;
  d.classList.add('photo');
  PH.kept(m, k, cap, c).then(r => {
    if (!d.isConnected) return;   
    if (r && r.img) { photoShow(d, r); return; }
    if (!PH.ready()) return;
    const t = M.msgDate(m), fresh = t && Date.now() - t < 10 * 60 * 1000, s = PH.settings();
    if (fresh && s.auto && PH.autoLeft() > 0) photoMake(d, m, k, cap, true, c);
    else photoButton(d, m, k, cap, null, c);
  }).catch(() => {});
}

function photoHis(c, m){ return !(c && c.H && typeof c.H.msg === 'function' && !c.H.msg(m)); }
function photoButton(d, m, k, cap, why, c){
  photoClear(d);
  const b = document.createElement('button'); b.type = 'button'; b.className = 'ph-dev';
  
  b.textContent = why ? T(photoErrKey(why), { name: S.name }) + ' · ' + T(['unreadable', 'garbled', 'slow'].includes(why) ? 'photo.again.paid' : 'photo.again') : T('photo.develop');
  b.onclick = e => { e.stopPropagation(); photoMake(d, m, k, cap, false, c); };
  d.appendChild(b);
}

function photoErrKey(code){ const P = PH && PH.provider(PH.settings().provider); return code === 'key' && P && P.chat ? 'photo.err.key.chat' : 'photo.err.' + code; }
function photoClear(d){ for (const x of d.querySelectorAll('.ph-dev,.ph-wait')) x.remove(); }
function photoMake(d, m, k, cap, auto, c){
  photoClear(d);
  const w = document.createElement('span'); w.className = 'ph-wait'; w.textContent = T('photo.waiting'); d.appendChild(w);
  PH.make(m, k, cap, { auto, ctx: c }).then(r => photoShow(d, r)).catch(e => {
    const code = (e && e.code) || 'other';
    
    if (code === 'moved') { const c2 = PH.bind(); if (d.isConnected && photoHis(c2, m)) photoButton(d, m, k, cap, null, c2); else photoClear(d); return; }
    if (code === 'daily' || code === 'nokey' || code === 'tap') photoButton(d, m, k, cap, null, c);
    else photoButton(d, m, k, cap, ['key', 'busy', 'money', 'refused', 'model', 'net', 'empty', 'unreadable', 'noservice', 'notpicture', 'text', 'nochat', 'garbled', 'slow'].includes(code) ? code : 'other', c);
  });
}
function photoShow(d, r){
  if (!PH.isData(r)) return;   
  photoClear(d);
  if (d.querySelector('img.ph')) return;
  const log = d.closest('#log'), atEnd = log && log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  const img = document.createElement('img'); img.className = 'ph'; img.alt = r.cap || T('chat.photo'); img.src = r.img; img.decoding = 'async';
  img.onclick = e => { e.stopPropagation(); photoBig(r); };
  img.onload = () => { if (log && atEnd) log.scrollTop = 1e9; };
  d.insertBefore(img, d.firstChild);
  
  for (const n of [...d.childNodes]) if (n.nodeType === 3 && n.textContent.trim() === T('chat.photo')) n.remove();
}
function photoBig(r){
  if (!PH.isData(r)) return;
  sheet(`<img class="ph-big" alt="${esc(r.cap || '')}" src="${esc(r.img)}"><p>${esc(r.cap || '')}</p><button class="btn2" data-close>${esc(T('photo.close'))}</button>`);
}


function renderPhotoBlock(){
  const box = $('photoBlock'); if (!box) return;
  if (!PH) { box.innerHTML = ''; return; }
  const s = PH.settings(), P = PH.provider(s.provider), name = S.name || T('photo.him');
  const sw = on => `<span class="switch${on ? ' on' : ''}"></span>`;
  
  const cs = PH.chatService ? PH.chatService() : null, csName = cs ? photoChatName(cs) : '';
  const svcLabel = p => p.id === 'chat' ? T('photo.svc.chat') : p.id === 'compat' ? T('photo.svc.compat') : p.name;
  const sub = !P ? (PH.suggestChat && PH.suggestChat() ? T('photo.service.none.suggest', { name, svc: csName }) : T('photo.service.none.sub', { name }))
    : P.id === 'chat' ? (cs ? T('photo.service.sub.chat', { svc: csName, name }) : T('photo.err.nochat')) : T('photo.service.sub.' + P.id, { name });
  const ownKey = P && !P.nokey && !P.chat;
  box.innerHTML = `<div class="gtitle">${esc(T('photo.title'))}</div>
<div class="group">
  <button class="opt" data-ph="svc"><span style="flex:1"><span>${esc(T('photo.service'))}</span><small>${esc(sub)}</small></span><span class="val">${esc(P ? (P.chat ? T('photo.svc.chat.short') : P.id === 'compat' ? T('photo.svc.compat.short') : P.name) : T('photo.service.none'))} ›</span></button>
  ${P && P.needsBase ? `<label class="opt"><span>${esc(T('photo.base'))}</span><input data-phf="base" spellcheck="false" autocapitalize="off" inputmode="url" placeholder="${esc(T('photo.base.empty'))}" value="${esc(s.base)}"></label>
  ` : ''}${ownKey ? `<label class="opt"><span>${esc(T('photo.key'))}</span><input data-phf="key" type="password" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="${esc(s.key ? PH.masked(s.key) : T('photo.key.empty'))}" value=""></label>
  ${P.keyUrl ? `<a class="opt" href="${esc(P.keyUrl)}" target="_blank" rel="noopener noreferrer"><span>${esc(T('photo.key.where', { svc: P.name }))}</span><span class="val">›</span></a>` : ''}
  ` : ''}${P ? `<label class="opt"><span>${esc(T('photo.model'))}</span><input data-phf="model" spellcheck="false" autocapitalize="off" placeholder="${esc(P.wire ? T('photo.model.empty') : '')}" value="${esc(s.model)}"></label>
  ${P.wire ? `<div class="opt"><span style="flex:1"><small>${esc(T(P.id === 'openrouter' || (P.chat && cs && cs.service === 'openrouter') ? 'photo.model.where.openrouter' : 'photo.model.where.relay'))}</small></span></div>` : ''}
  <button class="opt" data-ph="models"><span>${esc(T('model.fetch'))}</span><span class="val">›</span></button>
  <button class="opt" data-ph="auto"><span style="flex:1"><span>${esc(T('photo.auto'))}</span><small>${esc(T('photo.auto.sub', { name, n: s.perDay }))}</small></span>${sw(s.auto)}</button>
  <button class="opt" data-ph="per"><span>${esc(T('photo.perday'))}</span><span class="val">${esc(T('photo.perday.n', { n: s.perDay }))} ›</span></button>
  ${S.name ? `<button class="opt" data-ph="look"><span style="flex:1"><span>${esc(T('photo.look', { name }))}</span><small>${esc(T('photo.look.sub', { name }))}</small></span><span class="val">›</span></button>
  <button class="opt" data-ph="try"><span>${esc(T('photo.try'))}</span><span class="val">›</span></button>` : ''}
  <button class="opt" data-ph="forget"><span>${esc(T(P.chat ? 'photo.forget.chat' : 'photo.forget'))}</span><span class="val">›</span></button>` : ''}
</div>
<div class="foot">${esc(T(P ? 'photo.foot' : 'photo.foot.none', { name }))}</div>`;
  const q = sel => box.querySelector(sel);
  
  
  const rec = PH.suggestChat && PH.suggestChat();
  q('[data-ph="svc"]').onclick = () => choose(T('photo.service'), [['', T('photo.service.none')]].concat(PH.PROVIDERS.filter(p => !p.dev || PH.devOn())
    .map(p => [p.id, p.id === 'chat' ? T(rec ? 'photo.svc.chat.rec' : 'photo.svc.chat') + (csName ? ` · ${csName}` : '') : svcLabel(p)])), s.provider, v => {
    if (v === s.provider) return;
    
    PH.save({ provider: v, key: '' }); renderPhotoBlock();
  });
  if (!P) return;
  
  for (const i of box.querySelectorAll('[data-phf]')) i.onchange = () => { const v = i.value.trim(); if (i.dataset.phf === 'key' && !v) return; PH.save({ [i.dataset.phf]: v }); if (i.dataset.phf === 'base') renderPhotoBlock(); };
  q('[data-ph="models"]').onclick = async () => {
    { const kf = q('[data-phf="key"]'), v = kf ? kf.value.trim() : ''; if (v) PH.save({ key: v }); }
    { const bf = q('[data-phf="base"]'), v = bf ? bf.value.trim() : ''; if (v) PH.save({ base: v }); }
    try {
      const list = await PH.models();
      if (!list.length) { toast(T('photo.models.none')); return; }
      choose(T('photo.model'), list.map(x => [x, x]), PH.settings().model, v => { PH.save({ model: v }); renderPhotoBlock(); });
    } catch (e) { toast(T('photo.err.' + ((e && e.code) || 'other'), { name })); }
  };
  q('[data-ph="auto"]').onclick = () => { PH.save({ auto: !s.auto }); renderPhotoBlock(); };
  q('[data-ph="per"]').onclick = () => choose(T('photo.perday'), [1, 3, 6, 10, 20].map(n => [String(n), T('photo.perday.n', { n })]), String(s.perDay), v => { PH.save({ perDay: +v }); renderPhotoBlock(); });
  q('[data-ph="forget"]').onclick = () => { PH.forget(); renderPhotoBlock(); toast(T('photo.forgot')); };
  if (q('[data-ph="look"]')) q('[data-ph="look"]').onclick = () => photoLookSheet();
  if (q('[data-ph="try"]')) q('[data-ph="try"]').onclick = () => photoTry();
}

function photoChatName(cs){
  if (!cs) return '';
  if (cs.service === 'own'){ let host = ''; try { host = new URL(cs.base).host; } catch {} return T('photo.chat.own', { host }); }
  if (cs.service === 'local') return T('photo.chat.local');
  return T('model.svc.' + cs.service);
}

async function photoLookSheet(){
  const c = PH.bind(), name = S.name;   
  const L = (await PH.look(c)) || { text: '', style: '' };
  sheet(`<h3>${esc(T('photo.look', { name }))}</h3><p class="mnote">${esc(T('photo.look.note', { name }))}</p>
  <textarea class="ph-ta" data-l="text" rows="5" placeholder="${esc(T('photo.look.empty'))}">${esc(L.text || '')}</textarea>
  <p class="mnote">${esc(T('photo.style.note'))}</p>
  <textarea class="ph-ta" data-l="style" rows="2" placeholder="${esc(T('photo.style.empty'))}">${esc(L.style || '')}</textarea>
  <button class="btn2" data-l="draft">${esc(T('photo.look.draft'))}</button>
  <button class="btn" data-l="save">${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    const ta = k => el.querySelector(`[data-l="${k}"]`);
    ta('draft').onclick = async () => {
      ta('draft').disabled = true; ta('draft').textContent = T('photo.look.drafting');
      try { const r = await PH.draftLook(c); ta('text').value = r.text || ''; ta('style').value = r.style || ''; if (!r.text) toast(T('photo.look.nothing', { name })); }
      catch { toast(T('photo.look.fail')); }
      ta('draft').disabled = false; ta('draft').textContent = T('photo.look.draft');
    };
    ta('save').onclick = async () => { try { await PH.setLook({ text: ta('text').value.trim(), style: ta('style').value.trim(), by: 'her' }, c); closeSheet(); toast(T('photo.look.saved')); } catch { toast(T('photo.look.fail')); } };
  });
}



function photoTry(){
  const m = { send_date: 'try-' + Date.now(), is_user: false }, cap = T('photo.try.cap'), P = PH.provider(PH.settings().provider);
  sheet(`<h3>${esc(T('photo.try'))}</h3><p class="mnote" data-t>${esc(T('photo.try.cost', { name: S.name || T('photo.him'), svc: P ? (P.chat ? T('photo.svc.chat') : P.id === 'compat' ? T('photo.svc.compat') : P.name) : '' }))}</p><div data-img></div><button class="btn" data-shoot>${esc(T('photo.try.go'))}</button><button class="btn2" data-close>${esc(T('photo.close'))}</button>`, el => {
    const go = el.querySelector('[data-shoot]'), t = el.querySelector('[data-t]');
    go.onclick = () => {
      go.remove(); t.textContent = T('photo.waiting');
      PH.make(m, 0, cap, { auto: false, keep: false }).then(r => {
        t.textContent = r.cap;
        const img = document.createElement('img'); img.className = 'ph-big'; img.alt = r.cap; img.src = r.img; el.querySelector('[data-img]').appendChild(img);
      }).catch(e => {
        const c = (e && e.code) || 'other'; t.style.whiteSpace = 'pre-line';
        
        t.textContent = T(photoErrKey(c), { name: S.name }) + '\n' + T('photo.try.backup', { name: S.name }) + (e && e.detail ? '\n' + e.detail.slice(0, 200) : '');
      });
    };
  });
}
if (PH) M.on(ev => { if (ev === 'loaded' && !$('s-settings').hidden) renderPhotoBlock(); });
