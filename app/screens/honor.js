





const honorApi = () => ('honors' in M && M.honors && typeof M.honors.list === 'function' ? M.honors : null);   
const honorBadge = (rec, size) => { const h = honorApi(); return h ? h.draw(rec, { size, blank: T('honor.blank') }) : null; };
let honorPicker = null;
function honorFile(){
  if (honorPicker) return honorPicker;
  honorPicker = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true, id: 'honorFile' });
  document.body.appendChild(honorPicker);
  honorPicker.onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f || !honorApi()) return;
    toast(T('honor.reading'));
    let r = null; try { r = await honorApi().fromPicture(f); } catch { r = { ok: false, why: 'picture' }; }
    honorDone(r, 'picture');
  };
  return honorPicker;
}

function honorDone(r, how){
  if (r && r.ok){
    const L = honorApi().look(r.record || { honor: r.honor });
    toast(r.fresh ? T('honor.got', { name: L.zh || T('honor.blank') }) : T('honor.have', { name: L.zh || T('honor.blank') }));
    honorSheet(); return;
  }
  const why = r && r.why || 'unknown';
  $('toast').classList.remove('show');   
  const key = { empty: 'honor.why.empty', unknown: how === 'picture' ? 'honor.why.unknown.pic' : 'honor.why.unknown', store: 'honor.why.store',
    'no-code': 'honor.why.nocode', picture: 'honor.why.picture', 'too-big': 'honor.why.toobig', 'no-reader': 'honor.why.noreader' }[why] || 'honor.why.unknown';
  if (how === 'typed'){ const el = document.getElementById('honorWhy'); if (el){ el.textContent = T(key); el.hidden = false; return; } }
  honorSheet(T(key));
}

async function honorSheet(said){
  const h = honorApi(); if (!h) return;
  let mine = [], on = null;
  try { mine = (await h.list()).filter(r => h.look(r).drawn); } catch { mine = []; }   
  try { on = await h.shown(); } catch { on = null; }
  sheet(`<h3>${esc(T('honor.title'))}</h3><p class="honor-why" id="honorSaid" role="alert" hidden></p>
    <p class="honor-lead">${esc(T(mine.length ? 'honor.lead' : 'honor.none'))}</p>
    <div class="opts honor-list" id="honorList"></div>
    <button class="btn" id="honorPic">${esc(T('honor.pic'))}</button><button class="btn2" id="honorType">${esc(T('honor.type'))}</button><button class="btn2" id="honorOk">${esc(T('ok'))}</button>`, el => {
    el.querySelector('#honorOk').onclick = () => chatSettings();   
    if (said){ const s = el.querySelector('#honorSaid'); s.textContent = said; s.hidden = false; }
    const list = el.querySelector('#honorList'); list.hidden = !mine.length;
    for (const r of mine){
      const L = h.look(r), b = document.createElement('button'), left = document.createElement('span'), val = document.createElement('span');
      b.className = 'honor-row'; b.dataset.honorId = L.honor; b.setAttribute('aria-pressed', on && on.honor === r.honor ? 'true' : 'false');
      const badge = honorBadge(r, 'md'); if (badge) left.appendChild(badge);
      if (L.en){ const en = document.createElement('small'); en.className = 'honor-en'; en.textContent = L.en; left.appendChild(en); }
      left.className = 'honor-left'; val.className = 'val'; val.textContent = on && on.honor === r.honor ? T('honor.worn') : T('honor.wear');
      b.append(left, val);
      b.onclick = async () => { await h.show(on && on.honor === r.honor ? '' : r.honor); honorSheet(); };
      list.appendChild(b);
    }
    el.querySelector('#honorPic').onclick = () => { if (!h.canRead){ honorSheet(T('honor.why.noreader')); return; } honorFile().click(); };
    el.querySelector('#honorType').onclick = () => honorTypeSheet();
  });
}
function honorTypeSheet(){
  sheet(`<h3>${esc(T('honor.type'))}</h3><p>${esc(T('honor.type.hint'))}</p>
    <input type="text" id="honorCode" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc(T('honor.type.place'))}">
    <p class="honor-why" id="honorWhy" role="alert" hidden></p>
    <button class="btn" id="honorGo">${esc(T('honor.type.go'))}</button><button class="btn2" id="honorBack">${esc(T('cancel'))}</button>`, el => {
    const inp = el.querySelector('#honorCode'), go = el.querySelector('#honorGo');
    const run = async () => {
      if (go.disabled) return; go.disabled = true;
      let r = null; try { r = await honorApi().redeem(inp.value, { got: 'typed' }); } catch { r = { ok: false, why: 'store' }; }
      go.disabled = false; honorDone(r, 'typed');
    };
    go.onclick = run; inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) run(); };
    inp.oninput = () => { el.querySelector('#honorWhy').hidden = true; };
    el.querySelector('#honorBack').onclick = () => honorSheet();
  });
}

async function honorRows(el){
  const h = honorApi(), row = el.querySelector('#csHonor'); if (!row) return;
  if (!h){ row.hidden = true; return; }
  let mine = [], on = null;
  try { mine = (await h.list()).filter(r => h.look(r).drawn); } catch { mine = []; }
  try { on = await h.shown(); } catch { on = null; }
  const n = el.querySelector('#csHonorV'); if (n) n.textContent = mine.length ? T('honor.count', { n: mine.length }) : T('honor.count.none');
  const slot = el.querySelector('#csNameHonor');
  if (slot){ slot.textContent = ''; const b = on && honorBadge(on, 'sm'); if (b) slot.appendChild(b); slot.hidden = !b; }
}
