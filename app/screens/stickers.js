



const STK = window.ModuStickers || null;
let stkTab = '';




function stickerEl(name, me){
  const k = STK && STK.find(name, { his: !me });
  if (!k && !me){ const d = document.createElement('div'); d.hidden = true; d.dataset.sticker = name; return d; }
  if (!k){
    const d = bubble(T('chat.sticker'), me); d.dataset.sticker = name;
    const s = document.createElement('span'); s.className = 'act'; s.textContent = ' ' + name; d.appendChild(s); return d;
  }
  const d = document.createElement('div'); d.className = 'stk ' + (me ? 'me' : 'ta'); d.dataset.sticker = k.name;
  
  const im = document.createElement('img'); im.alt = k.name; im.decoding = 'async'; im.draggable = false;
  if (k.link) im.referrerPolicy = 'no-referrer';
  im.src = (!me && k.hisSrc) || k.src;
  
  im.onerror = () => { const q = bubble(T('chat.sticker'), me); q.dataset.sticker = k.name; const s = document.createElement('span'); s.className = 'act'; s.textContent = ' ' + k.name; q.appendChild(s); d.replaceWith(q); };
  d.title = k.name; d.appendChild(im);
  return d;
}

if (STK && STK.ready) STK.ready.then(() => { if (typeof current !== 'undefined' && current === 'chat' && $('log').querySelector('[data-sticker]')) renderChat(); });
const stkBtn = document.querySelector('#sendForm [data-soon="stickers"]');
if (stkBtn && STK) { stkBtn.removeAttribute('data-soon'); stkBtn.id = 'stickerBtn'; stkBtn.setAttribute('aria-label', T('stk.open')); stkBtn.onclick = e => { e.preventDefault(); e.stopPropagation(); stickerSheet(); }; }
function stkPacks(){ return STK ? STK.packs : []; }
async function stickerSheet(tab){
  if (!STK) return;
  await STK.ready;
  const ps = stkPacks();
  if (tab !== undefined) stkTab = tab;
  if (!ps.some(p => p.id === stkTab)) stkTab = (ps[0] || {}).id || '';
  const p = ps.find(x => x.id === stkTab), mine = ps.some(x => x.own);
  const tabs = ps.map(x => `<button type="button" class="stk-tab${x.id === stkTab ? ' on' : ''}" data-tab="${esc(x.id)}">${esc(x.own ? x.title : T('stk.pack.modu'))}</button>`).join('');
  const grid = p ? p.stickers.map((k, i) => `<button type="button" class="stk-cell${p.own && !k.captioned ? ' unnamed' : ''}" data-i="${i}" aria-label="${esc(k.name)}"><img alt="" src="${esc(k.src)}" loading="lazy" referrerpolicy="no-referrer">${p.own ? `<small>${esc(STK.autoName(k.name) ? '' : k.name)}</small>` : ''}</button>`).join('') : '';
  
  const waiting = STK.uncaptioned ? STK.uncaptioned().length : 0;
  sheet(`<h3>${esc(T('stk.title'))}</h3>
    <div class="stk-tabs">${tabs}<button type="button" class="stk-tab add" id="stkAdd" aria-label="${esc(T('stk.add'))}">＋ ${esc(T('stk.add.short'))}</button></div>
    ${waiting ? `<div class="stk-ask"><span></span><button type="button" class="btn2" id="stkCapNow">${esc(T('stk.cap.now'))}</button></div>` : ''}
    ${mine ? '' : `<button type="button" class="btn" id="stkImport">${esc(T('stk.import'))}</button><p class="stk-note">${esc(T('stk.hint'))}</p>`}
    ${p ? `<div class="stk-grid">${grid}</div>${p.own ? '' : `<p class="stk-note">${esc(T('stk.pack.modu.note'))}</p>`}` : `<p class="stk-note">${esc(T('stk.empty'))}</p>`}
    <div class="stk-foot"><button type="button" class="btn2" id="stkHis"></button>${mine ? `<button type="button" class="btn2" id="stkManage">${esc(T('stk.manage'))}</button>` : ''}<button type="button" class="btn2" data-close>${esc(T('cancel'))}</button></div>`, el => {
    el.querySelector('#stkHis').textContent = T('stk.his.btn', { name: S.name });
    if (waiting){ el.querySelector('.stk-ask span').textContent = T('stk.cap.prompt', { n: waiting, name: S.name }); el.querySelector('#stkCapNow').onclick = () => stickerCaption(STK.uncaptioned().map(k => k.id)); }
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => stickerSheet(b.dataset.tab));
    el.querySelector('#stkAdd').onclick = () => stickerPick();
    el.querySelector('#stkHis').onclick = () => stickerHisSheet();
    if (el.querySelector('#stkManage')) el.querySelector('#stkManage').onclick = () => stickerManage();
    if (el.querySelector('#stkImport')) el.querySelector('#stkImport').onclick = () => stickerPick();
    el.querySelectorAll('.stk-cell').forEach(b => b.onclick = () => {
      const k = p.stickers[Number(b.dataset.i)]; if (!k) return;
      if (busy) { toast(T('stk.busy', { name: S.name })); return; }
      closeSheet(); say(STK.tagOf(k.name));
    });
  });
}


function stickerPick(){
  const desk = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches && 'webkitdirectory' in document.createElement('input');
  sheet(`<h3>${esc(T('stk.add'))}</h3><p class="stk-own">${esc(T('stk.add.own'))}</p><p class="stk-note">${esc(T('stk.add.how'))}</p><div class="opts">
    <button type="button" id="stkFiles"><span>${esc(T('stk.add.files'))}</span></button>
    ${desk ? `<button type="button" id="stkDir"><span>${esc(T('stk.add.dir'))}</span></button>` : ''}
    <button type="button" id="stkLinks"><span>${esc(T('stk.add.links'))}</span></button>
    </div><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('#stkFiles').onclick = () => stkInput(false);
    el.querySelector('#stkLinks').onclick = () => stickerLinks();
    if (el.querySelector('#stkDir')) el.querySelector('#stkDir').onclick = () => stkInput(true);
  });
}
function stkInput(dir){
  const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.hidden = true;
  if (dir) i.webkitdirectory = true; else i.accept = 'image/png,image/jpeg,image/gif,image/webp,.gif,.png,.jpg,.jpeg,.webp,.zip,.dat,.txt,.json,.tgs,.webm';
  i.onchange = () => { const fs = [...(i.files || [])]; i.remove(); if (fs.length) stickerAdd(fs, dir); };
  document.body.appendChild(i); i.click();
}

function stickerLinks(){
  sheet(`<h3>${esc(T('stk.add.links'))}</h3><p class="stk-note">${esc(T('stk.links.how'))}</p>
    <textarea id="stkLinkText" rows="7" spellcheck="false" placeholder="${esc(T('stk.links.placeholder'))}"></textarea>
    <input id="stkLinkPack" maxlength="16" placeholder="${esc(T('stk.links.pack'))}">
    <p class="stk-note">${esc(T('stk.links.note'))}</p>
    <button class="btn" id="stkLinkGo">${esc(T('stk.links.go'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('#stkLinkGo').onclick = () => {
      const text = el.querySelector('#stkLinkText').value, pack = el.querySelector('#stkLinkPack').value.trim();
      if (!STK.links(text).length) { toast(T('stk.links.none')); return; }
      stickerAdd([], false, { text, pack });
    };
  });
}
async function stickerAdd(files, dir, lk){
  closeSheet(); toast(T('stk.adding'));
  
  const first = files[0] || {}, folder = dir && first && first.webkitRelativePath ? first.webkitRelativePath.split('/')[0] : '';
  const zipName = !dir && files.length === 1 && /\.zip$/i.test(first.name) ? first.name.replace(/\.zip$/i, '') : '';
  let r;
  try { r = lk ? await STK.addLinks(lk.text, { pack: lk.pack || T('stk.pack.mine') }) : await STK.addFiles(files, { pack: folder || zipName || T('stk.pack.mine') }); }
  catch(e){ console.error(e); toast(T('stk.add.fail')); return; }
  
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch {}
  const why = {}; for (const s of r.skipped) why[s.why] = (why[s.why] || 0) + 1;
  const shrunk = r.added.filter(a => a.shrunk).length, moving = r.added.filter(a => a.moving).length;
  
  const lines = [T('stk.added', { n: r.added.length })].concat(shrunk ? [T('stk.shrunk', { n: shrunk })] : [], moving ? [T('stk.moving.kept', { n: moving })] : [], Object.entries(why).map(([w, n]) => T('stk.skip.' + w, { n })));
  
  
  const wait = new Set(STK.uncaptioned().map(k => k.id)), ids = r.added.map(a => a.id).filter(id => wait.has(id));
  if (ids.length) { stickerCaption(ids, { lines, pack: r.pack, fresh: true }); return; }
  sheet(`<h3>${esc(T('stk.title'))}</h3>${lines.map(l => `<p>${esc(l)}</p>`).join('')}<button class="btn2" id="stkBack">${esc(T('ok'))}</button>`, el => {
    const pk = r.added.length ? r.pack : '';
    el.querySelector('#stkBack').onclick = () => stickerSheet(pk || undefined);
  });
}





function stickerCaption(ids, o = {}){
  const byId = new Map(STK.all().map(k => [k.id, k]));
  let ks = ids.map(id => byId.get(id)).filter(Boolean);
  if (!ks.length) { stickerSheet(o.pack); return; }
  const typed = new Map();   
  let warned = false;
  const draw = () => sheet(`<h3>${esc(T('stk.cap.title'))}</h3>${(o.lines || []).map(l => `<p class="stk-note">${esc(l)}</p>`).join('')}
    <p class="stk-own"></p>
    <div class="stk-caps">${ks.map((k, i) => `<div class="stk-cap" data-i="${i}"><img alt="" src="${esc(k.src)}" loading="lazy" referrerpolicy="no-referrer">
      <input type="text" maxlength="${STK.LIMIT.name}" enterkeyhint="next" value="${esc(typed.has(k.id) ? typed.get(k.id) : STK.autoName(k.name) ? '' : k.name)}" placeholder="${esc(T('stk.cap.placeholder'))}">
      ${o.fresh ? `<button type="button" class="stk-drop" aria-label="${esc(T('stk.cap.drop'))}">✕</button>` : ''}</div>`).join('')}</div>
    <p class="stk-note stk-left" hidden></p>
    <button class="btn" id="stkCapSave">${esc(T('stk.cap.save'))}</button><button class="btn2" id="stkCapLater">${esc(T('stk.cap.later'))}</button>`, el => {
    el.querySelector('.stk-own').textContent = T('stk.cap.why', { name: S.name });
    const rows = [...el.querySelectorAll('.stk-cap')], val = row => row.querySelector('input').value.trim();
    const keep = () => rows.forEach(row => typed.set(ks[Number(row.dataset.i)].id, row.querySelector('input').value));
    rows.forEach(row => {
      const inp = row.querySelector('input');
      inp.oninput = () => { row.classList.remove('empty'); if (warned && !left().length) el.querySelector('#stkCapSave').textContent = T('stk.cap.save'); };
      
      inp.onkeydown = e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); const nx = rows[rows.indexOf(row) + 1]; if (nx) nx.querySelector('input').focus(); else el.querySelector('#stkCapSave').click(); };
      
      const x = row.querySelector('.stk-drop');
      if (x) x.onclick = async () => {
        if (!x.classList.contains('sure')) { rows.forEach(r => { const o = r.querySelector('.stk-drop'); if (o && o !== x) { o.classList.remove('sure'); o.textContent = '✕'; } }); x.classList.add('sure'); x.textContent = T('stk.cap.drop.sure'); return; }
        keep(); const k = ks[Number(row.dataset.i)];
        try { await STK.remove(k.id); } catch(e){ console.error(e); }
        ks = ks.filter(x => x.id !== k.id); if (!ks.length) { stickerSheet(o.pack); return; } draw();
      };
    });
    const left = () => rows.filter(row => !val(row));
    el.querySelector('#stkCapSave').onclick = async () => {
      const empty = left();
      if (empty.length && !warned){
        warned = true; empty.forEach(row => row.classList.add('empty'));
        const note = el.querySelector('.stk-left'); note.hidden = false; note.textContent = T('stk.cap.left', { n: empty.length, name: S.name });
        el.querySelector('#stkCapSave').textContent = T('stk.cap.anyway'); empty[0].querySelector('input').focus();
        return;
      }
      try { await STK.caption(rows.map(row => ({ id: ks[Number(row.dataset.i)].id, caption: val(row) }))); }
      catch(e){ console.error(e); toast(T('stk.add.fail')); return; }
      stickerSheet(o.pack);
    };
    el.querySelector('#stkCapLater').onclick = () => stickerSheet(o.pack);
  });
  draw();
}

function stickerManage(pk, unnamedFirst){
  const ps = stkPacks().filter(p => p.own); if (!ps.length) { stickerSheet(); return; }
  const p = ps.find(x => x.id === pk) || ps[0];
  const ks = p.stickers.slice().sort((a, b) => unnamedFirst ? (!b.captioned - !a.captioned) : 0);
  sheet(`<h3>${esc(T('stk.manage'))}</h3>
    <div class="stk-tabs">${ps.map(x => `<button type="button" class="stk-tab${x.id === p.id ? ' on' : ''}" data-tab="${esc(x.id)}">${esc(x.title)}</button>`).join('')}</div>
    <p class="stk-note">${esc(T('stk.manage.how', { name: S.name }))}</p>
    <div class="stk-grid">${ks.map((k, i) => `<button type="button" class="stk-cell${k.captioned ? '' : ' unnamed'}" data-i="${i}"><img alt="" src="${esc(k.src)}" loading="lazy" referrerpolicy="no-referrer"><small>${esc(STK.autoName(k.name) ? '?' : k.name)}</small></button>`).join('')}</div>
    <div class="stk-foot"><button type="button" class="btn2" id="stkPackName">${esc(T('stk.pack.rename'))}</button><button type="button" class="btn2" id="stkDone">${esc(T('ok'))}</button></div>`, el => {
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => stickerManage(b.dataset.tab, unnamedFirst));
    el.querySelector('#stkDone').onclick = () => stickerSheet(p.id);
    el.querySelector('#stkPackName').onclick = () => stickerPackName(p);
    el.querySelectorAll('.stk-cell').forEach(b => b.onclick = () => stickerOne(ks[Number(b.dataset.i)], p, unnamedFirst));
  });
}
function stickerOne(k, p, unnamedFirst){
  if (!k) return;
  sheet(`<h3>${esc(T('stk.one'))}</h3><div class="stk-one"><img alt="" src="${esc(k.src)}" referrerpolicy="no-referrer"></div>
    <p class="stk-note">${esc(T('stk.one.how', { name: S.name }))} ${esc(T('stk.one.unique'))}</p>
    <input type="text" id="stkName" maxlength="${STK.LIMIT.name}" value="${esc(STK.autoName(k.name) ? '' : k.name)}" placeholder="${esc(T('stk.one.placeholder'))}">
    <button class="btn" id="stkSave">${esc(T('save'))}</button><button class="btn2" id="stkDel" data-danger>${esc(T('stk.one.delete'))}</button><button class="btn2" id="stkBack">${esc(T('cancel'))}</button>`, el => {
    const back = () => stickerManage(p.id, unnamedFirst);
    el.querySelector('#stkBack').onclick = back;
    el.querySelector('#stkSave').onclick = async () => { const v = el.querySelector('#stkName').value.trim(); if (v) { try { await STK.rename(k.id, v); } catch(e){ console.error(e); toast(T('stk.add.fail')); } } back(); };
    el.querySelector('#stkDel').onclick = async () => { try { await STK.remove(k.id); toast(T('stk.one.deleted')); } catch(e){ console.error(e); } back(); };
  });
}
function stickerPackName(p){
  sheet(`<h3>${esc(T('stk.pack.rename'))}</h3><input type="text" id="stkPk" maxlength="${STK.LIMIT.name}" value="${esc(p.title)}"><button class="btn" id="stkPkOk">${esc(T('save'))}</button><button class="btn2" id="stkBack">${esc(T('cancel'))}</button>`, el => {
    el.querySelector('#stkBack').onclick = () => stickerManage(p.id);
    el.querySelector('#stkPkOk').onclick = async () => { const v = el.querySelector('#stkPk').value.trim(); if (v && v !== p.title) { try { await STK.renamePack(p.id, v); } catch(e){ console.error(e); toast(T('stk.add.fail')); } } stickerManage(p.id); };
  });
}

function stickerHisSheet(){
  const s = STK.hisSet(), ps = stkPacks();
  sheet(`<h3></h3><div class="opts">
    <button type="button" id="stkOn"><span></span><span class="switch ${s.on ? 'on' : ''}"></span></button>
    ${ps.map((p, i) => `<button type="button" data-pk="${i}"${s.on ? '' : ' disabled'}><span>${esc(p.own ? p.title : T('stk.pack.modu'))} <small>${esc(T('stk.count', { n: p.stickers.filter(k => k.captioned).length }))}</small></span><span class="switch ${s.packs.includes(p.id) ? 'on' : ''}"></span></button>`).join('')}
    </div><p class="stk-note"></p><button class="btn2" id="stkBack">${esc(T('ok'))}</button>`, el => {
    el.querySelector('h3').textContent = T('stk.his', { name: S.name });
    el.querySelector('#stkOn span').textContent = T('stk.his.on', { name: S.name });
    el.querySelector('.stk-note').textContent = T('stk.his.how', { name: S.name });
    el.querySelector('#stkBack').onclick = () => stickerSheet();
    el.querySelector('#stkOn').onclick = async () => { try { await STK.setHis({ on: !STK.hisSet().on }); } catch(e){ console.error(e); toast(T('stk.add.fail')); } stickerHisSheet(); };
    el.querySelectorAll('[data-pk]').forEach(b => b.onclick = async () => {
      const id = ps[Number(b.dataset.pk)].id, cur = STK.hisSet().packs;
      try { await STK.setHis({ packs: cur.includes(id) ? cur.filter(x => x !== id) : cur.concat(id) }); } catch(e){ console.error(e); toast(T('stk.add.fail')); }
      stickerHisSheet();
    });
  });
}

