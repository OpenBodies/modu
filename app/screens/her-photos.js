




const HP = window.ModuHerPhoto || null, SN = window.ModuSenses || null;
let picBusy = false;

function picInputs(){
  let a = $('picAlbum');
  if (!a){
    a = document.createElement('input'); a.type = 'file'; a.accept = 'image/*'; a.multiple = true; a.id = 'picAlbum'; a.hidden = true;
    const b = document.createElement('input'); b.type = 'file'; b.accept = 'image/*'; b.setAttribute('capture', 'environment'); b.id = 'picCamera'; b.hidden = true;
    for (const i of [a, b]){ i.onchange = () => { const fs = [...(i.files || [])]; i.value = ''; if (fs.length) picPicked(fs); }; document.body.appendChild(i); }
  }
  return { album: a, camera: $('picCamera') };
}

function herPicRows(){ return HP ? [{ id: 'album', icon: 'i-album', title: 'pic.album' }, { id: 'camera', icon: 'i-camera', title: 'pic.camera' }] : []; }
function herPicTap(id){ const p = picInputs(); (id === 'camera' ? p.camera : p.album).click(); }


function senseSvcName(svc){
  if (!svc) return '';
  if (svc === 'local') return T('settings.local');
  return M.modelServices && M.modelServices.some(x => x.id === svc) ? svcName(svc) : svc;
}

function picWhere(){
  const v = SN ? SN.see(settings) : { state: 'unknown' }, name = S.name, model = v.model || '', svc = senseSvcName(v.svc);
  if (v.mind) return { key: 'pic.to.mind.no', text: T('pic.to.mind.no', { name }), place: 'phone', how: false };
  if (v.state === 'yes'){
    
    let later = false; try { later = !!(window.ModuScheduler && ModuScheduler.sendOptions().later); } catch (e) { console.error(e); }
    const key = later ? 'pic.to.later' : 'pic.to.chat';
    return { key, text: T(key, { name, svc }), place: 'chat:' + v.svc, svc, router: v.svc === 'openrouter' || v.svc === 'siliconflow' };
  }
  if (v.state === 'nomodel') return { key: 'senses.see.nomodel', text: T('senses.see.nomodel'), place: 'phone', how: true };
  
  if (SN && SN.needsTest(settings)) return { key: 'pic.to.unknown', text: T('pic.to.unknown', { model }), place: 'chat:' + v.svc, svc, testing: true };
  if (v.state === 'no') return { key: 'pic.to.no', text: T('pic.to.no', { name, model }), place: 'phone', how: true };
  return { key: 'pic.to.tried', text: T('pic.to.tried', { name, model }), place: 'phone', how: true };
}

function picFirst(w){
  if (!SN || SN.told(w.place)) return '';
  const name = S.name;
  const body = w.place === 'phone' ? T('senses.see.where', { name }) : T('pic.first.body', { name, dest: w.router ? T('pic.dest.router', { svc: w.svc }) : w.svc, svc: w.svc });
  return `<div class="pic-first"><b>${esc(T('pic.first.title', { name }))}</b><p>${esc(body)}</p></div>`;
}


async function picPicked(files){
  if (!HP) return;
  const st = { pics: [], notes: [] };
  if (files.length > HP.MAX) st.notes.push(T('pic.max', { n: HP.MAX }));
  const take = files.slice(0, HP.MAX);
  picSheet(st, true);
  for (const f of take){
    try { const p = await HP.shrink(f); st.pics.push(p); if (p.gif) st.notes.push(T('pic.gif')); }
    catch (e) { st.notes.push(T('pic.err.' + (['big', 'heic', 'notphoto', 'unreadable'].includes(e && e.code) ? e.code : 'unreadable'))); }
    if ($('picSheet')) picSheet(st, false);
  }
  if (!st.pics.length && $('picSheet')) picSheet(st, false);
}
function picSheet(st, loading){
  const w = picWhere(), cap = $('picCap') ? $('picCap').value : '';
  const thumbs = st.pics.map((p, i) => `<button type="button" class="pic-thumb" data-i="${i}" aria-label="${esc(T('pic.remove'))}"><img alt="" src="${esc(p.img)}"><span aria-hidden="true">×</span></button>`).join('');
  const notes = [...new Set(st.notes)].map(n => `<p class="pic-warn">${esc(n)}</p>`).join('');
  sheet(`<div id="picSheet"><div class="pic-thumbs">${thumbs}${loading ? `<span class="pic-thumb wait">${esc(T('pic.shrinking'))}</span>` : ''}</div>${notes}
    <textarea id="picCap" rows="2" maxlength="2000" placeholder="${esc(T('pic.caption'))}">${esc(cap)}</textarea>
    <p class="pic-to" id="picTo" data-key="${esc(w.key)}">${esc(w.text)}${w.how ? ` <button type="button" class="pic-how" id="picHow">${esc(T('pic.to.how'))}</button>` : ''}</p>
    ${st.pics.length ? picFirst(w) : ''}
    <button class="btn" id="picGo"${st.pics.length && !loading ? '' : ' disabled'}>${esc(T('pic.send'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button></div>`, el => {
    for (const b of el.querySelectorAll('.pic-thumb[data-i]')) b.onclick = () => { st.pics.splice(Number(b.dataset.i), 1); picSheet(st, false); };
    if (el.querySelector('#picHow')) el.querySelector('#picHow').onclick = () => sensesSheet();
    el.querySelector('#picGo').onclick = () => picGo(st, w);
  });
}
const picWait = ms => new Promise(r => setTimeout(r, ms));

async function picGo(st, w){
  if (!HP || picBusy || !st.pics.length) return;
  if (busy) { toast(T('pic.wait', { name: S.name })); return; }
  const c = HP.bind(), name = S.name, cap = ($('picCap') ? $('picCap').value : '').trim();
  picBusy = true; const go = $('picGo'); if (go) go.disabled = true;
  try {
    
    if (SN && SN.needsTest(settings) && !HP.moved(c)) {
      const line = $('picTo'); if (line) line.textContent = T('senses.try.working', { model: SN.see(settings).model });
      await SN.preflight(settings);
    }
    const d = HP.decide(settings);
    const ids = await HP.keep(c, st.pics);   
    if (!ids.length) { toast(T('pic.err.unreadable')); return; }
    if (SN && st.pics.length && !SN.told(w.place)) SN.markTold(w.place);
    closeSheet();
    
    if (HP.moved(c)) { await HP.away(c, cap, ids, d.seen); toast(T('pic.away', { name })); return; }
    for (let i = 0; i < 600 && busy; i++) await picWait(200);   
    if (HP.moved(c)) { await HP.away(c, cap, ids, d.seen); toast(T('pic.away', { name })); return; }
    const since = +M.now();
    await say(cap, Object.assign({ pic: { ids, seen: d.seen, why: d.why || undefined }, pictures: d.pictures }, d.pictures ? {} : { picsWhy: d.why }));
    
    if (HP.takes && !HP.takes() && await HP.marked(c, ids, d.seen, since, cap) && current === 'chat' && !HP.moved(c)) renderChat();
  } catch (e) { console.error(e); toast(T('pic.err.keep')); }
  finally { picBusy = false; }
}





async function herPicCarry(){
  if (!HP || typeof HP.carry !== 'function') return {};
  let o = HP.carry(settings);
  if (o.ask && o.ask.test && SN) {
    toast(T('senses.try.working', { model: SN.see(settings).model }));
    try { await SN.preflight(settings); } catch (e) { console.error(e); }
    o = HP.carry(settings);
  }
  
  if (!o.ask) return o.pictures ? o : { picsWhy: HP.decide(settings).why || '' };
  if (o.ask.test) return { picsWhy: 'untried' };   
  const svc = senseSvcName(o.ask.svc), w = { place: o.ask.place, svc, router: o.ask.router };
  const ok = await new Promise(res => {
    
    
    let said = false; const seen = new MutationObserver(() => { if (!$('picCarry') || !$('scrim').classList.contains('open')) end(false); });
    const end = v => { if (said) return; said = true; seen.disconnect(); res(v); };
    sheet(`<div id="picCarry">${picFirst(w)}<button class="btn" id="picCarryGo">${esc(T('pic.send'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button></div>`, el => {
      el.querySelector('#picCarryGo').onclick = () => { end(true); closeSheet(); };
    });
    seen.observe($('scrim'), { attributes: true, attributeFilter: ['class'] }); seen.observe($('sheet'), { childList: true });
  });
  if (!ok) return null;
  if (SN) SN.markTold(w.place);
  return { pictures: true };
}


function herPhotoEl(m){
  const p = HP && HP.picOf(m); if (!p) return null;
  const d = document.createElement('div'); d.className = 'b me pic'; d.dataset.pic = String(p.ids.length); d.dataset.ids = p.ids.join(' ');
  const grid = document.createElement('div'); grid.className = 'pic-grid'; grid.dataset.n = String(Math.min(4, p.ids.length)); d.appendChild(grid);
  const c = HP.bind();
  for (const id of p.ids){
    const img = document.createElement('img'); img.className = 'pic-img'; img.alt = T('pic.alt'); img.decoding = 'async'; grid.appendChild(img);
    HP.get(c, id).then(r => {
      if (!HP.isData(r)) { img.classList.add('gone'); return; }
      const log = d.closest('#log'), atEnd = log && log.scrollHeight - log.scrollTop - log.clientHeight < 40;
      img.onload = () => { if (log && atEnd) log.scrollTop = 1e9; };
      img.src = r.img; img.onclick = e => { e.stopPropagation(); picBig(r); };
    }).catch(() => img.classList.add('gone'));
  }
  return d;
}
const PIC_NOTE = { no: 'pic.note.no', nomind: 'pic.note.mind', refused: 'pic.note.refused' };



const PIC_WHY_NOTE = { untried: 'pic.note.untried', nomodel: 'pic.note.nomodel', left: 'pic.note.left', later: 'pic.note.later', untold: 'pic.note.untold' };
function picNote(m){
  const p = HP && HP.picOf(m), k = p && (p.seen === 'no' && PIC_WHY_NOTE[p.why] || PIC_NOTE[p.seen]); if (!k) return null;
  const s = document.createElement('button'); s.type = 'button'; s.className = 'sysline pic-note'; s.dataset.seen = p.seen; if (p.why) s.dataset.why = p.why;
  const again = !!(p.again && !p.done); if (again) s.dataset.again = '1';
  
  s.textContent = T(k, { name: S.name }) + (again ? ' · ' + T(p.why === 'cannot' ? 'pic.note.again.model' : 'pic.note.again') : ''); s.onclick = () => sensesSheet();
  return s;
}
function picBig(r){
  if (!HP || !HP.isData(r)) return;
  sheet(`<img class="ph-big" alt="${esc(T('pic.alt'))}" src="${esc(r.img)}"><button class="btn2" data-close>${esc(T('photo.close'))}</button>`);
}

if (HP) M.on((ev, d) => { if (ev === 'pictures' && current === 'chat' && d && d.contact === (M.currentId || '')) setTimeout(() => { if (current === 'chat') renderChat(); }, 0); });


function picNoteRedraw(ids){
  const log = $('log'), el = log && log.querySelector(`.b.me.pic[data-ids="${CSS.escape(ids.join(' '))}"]`); if (!el) return;
  const m = (M.store.msgs || []).find(x => HP.picOf(x) && HP.picOf(x).ids.join(' ') === ids.join(' ')); if (!m) return;
  let at = el; if (at.nextElementSibling && at.nextElementSibling.matches('.b.me:not(.pic)')) at = at.nextElementSibling;
  if (at.nextElementSibling && at.nextElementSibling.matches('.pic-note')) at.nextElementSibling.remove();
  const pn = picNote(m); if (pn) at.after(pn);
}
if (HP) M.on((ev, d) => { if (ev === 'settled' && current === 'chat' && d && d.contact === (M.currentId || '') && Array.isArray(d.photos)) for (const p of d.photos) { try { picNoteRedraw(p.ids || []); } catch (e) { console.error(e); } } });
