
const NIGHT = () => [['auto', T('beauty.night.auto')], ['on', T('beauty.night.on')], ['off', T('beauty.night.off')]];

const STICKER = () => [['line', T('beauty.sticker.line')], ['kaomoji', T('beauty.sticker.kaomoji')], ['both', T('beauty.sticker.both')]];
const WALL = () => [['', T('beauty.wall.default')], ['room', T('beauty.wall.room')], ['photo', T('beauty.wall.photo')]];
const PRON = () => [['he/him', T('settings.pronoun.he')], ['she/her', T('settings.pronoun.she')], ['they/them', T('settings.pronoun.they')]];
const label = (list, v) => (list.find(x => x[0] === v) || list[0])[1];
function applyLook(){
  const r = document.documentElement;
  partNorm();   
  if (!SKINS.includes(look.skin)) look.skin = 'rouguang';
  const href = `skins/${look.skin}.css`; if ($('skin').getAttribute('href') !== href) $('skin').setAttribute('href', href);
  r.dataset.skin = look.skin; r.dataset.night = look.night; r.dataset.bubble = look.bubble; r.dataset.font = look.font;
  r.dataset.wall = look.wall === 'room' ? 'room' : look.wall ? 'photo' : '';
  $('wpImg').style.backgroundImage = look.wall && look.wall !== 'room' ? `url("${look.wall}")` : '';
  
  
  const cb = typeof look.chatBg === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(look.chatBg) ? look.chatBg : '';
  $('s-chat').classList.toggle('chatbg', !!cb); $('s-chat').style.setProperty('--chatbg', cb ? `url("${cb}")` : 'none');
  
  $('tcDay').content = look.night === 'on' ? '#262628' : '#f6f3ee'; $('tcNight').content = look.night === 'off' ? '#f6f3ee' : '#262628';
  
  wearParts();
}
function renderBeauty(){
  setAvatars();
  
  const packOnNow = PK && packCssOn();
  
  
  
  const strip = $('looks'), kept = [...strip.querySelectorAll('[data-pack]')], x = strip.scrollLeft;
  strip.innerHTML = SKINS.map(s => `<button class="look ${s === look.skin && !look.style && !packOnNow ? 'on' : ''}" data-skin="${s}"><div class="shot" style="background-image:url('skins/${s}.webp')"></div><span>${esc(T('beauty.skin.' + s))}</span></button>`).join('')
    + partStyleTiles(packOnNow);   
  for (const n of kept){ n.classList.remove('on'); strip.appendChild(n); }
  strip.scrollLeft = x;
  
  
  
  $('looks').querySelectorAll('[data-skin]').forEach(b => b.onclick = async () => {
    if (PK && packCssOn() && await packOff()){
      if (b.dataset.skin !== look.skin){ look.skin = b.dataset.skin; saveLook(); }
      renderBeauty();
      return toast(T('beauty.packs.back.done', { name: T('beauty.skin.' + look.skin) }));
    }
    const name = T('beauty.skin.' + b.dataset.skin), uc = L.userCSS();
    if (b.dataset.skin === look.skin && !look.style) return toast(T('beauty.skin.already', { name }));
    look.skin = b.dataset.skin; look.style = ''; saveLook(); renderBeauty();
    toast(T(uc.on && uc.css.trim() ? 'beauty.skin.done.css' : 'beauty.skin.done', { name }));
  });
  partStyleWire();
  packTiles();
  renderParts();
  $('vNight').textContent = label(NIGHT(), look.night) + ' ›';
  $('vWall').textContent = (look.wall && look.wall !== 'room' ? T('beauty.wall.custom') : label(WALL(), look.wall)) + ' ›';
  $('vSticker').textContent = label(STICKER(), look.sticker) + ' ›';
  $('actSw').classList.toggle('on', look.actions !== 'off');
  const uc = L.userCSS();
  $('vCss').textContent = T(!uc.css.trim() ? 'beauty.css.none' : uc.on ? 'beauty.css.on' : 'beauty.css.off') + ' ›';
  renderLooks();
}
$('actSwitch').onclick = () => { look.actions = look.actions === 'off' ? 'on' : 'off'; saveLook(); renderBeauty(); };

function isCurrentLook(s){ const uc = L.userCSS(); return L.LOOK_FIELDS.every(k => (s.look[k] ?? '') === (look[k] ?? '')) && (s.css || '') === uc.css && (s.cssOn !== false) === uc.on; }
function renderLooks(){
  const list = L.looks();
  $('lookList').innerHTML = list.map(s => `<button class="opt" data-look="${esc(s.id)}"><span>${esc(s.name || T('beauty.saved.unnamed'))}</span><span class="val">${isCurrentLook(s) ? esc(T('beauty.saved.current')) + ' · ' : ''}${esc(md(new Date(s.at)))} ›</span></button>`).join('')
    + `<button class="opt" id="lookSave"><span data-t="beauty.saved.save">${esc(T('beauty.saved.save'))}</span><span class="val">${list.length ? '' : esc(T('beauty.saved.none')) + ' '}›</span></button>`
    + (PK ? `<button class="opt" id="lookImport"><span data-t="beauty.pack">${esc(T('beauty.pack'))}</span><span class="val">›</span></button>` : '');
  if (PK) $('lookImport').onclick = packPick;
  $('lookSave').onclick = () => nameSheet(T('beauty.saved.save'), T('beauty.saved.name.default', { n: list.length + 1 }), name => {
    if (L.saveLookSnapshot(name, look)) toast(T('beauty.saved.done')); else toast(T('beauty.saved.full'));
    renderBeauty();
  });
  $('lookList').querySelectorAll('[data-look]').forEach(b => b.onclick = async () => {
    const s = L.getLookSnapshot(b.dataset.look); if (!s) return;
    
    let pack = null; if (PK) { try { pack = (await PK.installed()).find(r => r.look === s.id) || null; } catch {} }
    sheet(`<h3>${esc(s.name || T('beauty.saved.unnamed'))}</h3><p>${esc(T('beauty.saved.when', { from: md(new Date(s.at)) + ' ' + hm(new Date(s.at)) }))}</p>
      <button class="btn" id="lookUse">${esc(T('beauty.saved.use'))}</button>
      ${PK ? `<button class="btn2" id="lookExport">${esc(T('beauty.pack.export'))}</button>` : ''}${pack ? `<button class="btn2" id="lookUnpack">${esc(T('beauty.pack.remove'))}</button>` : ''}
      <button class="btn2" id="lookRename">${esc(T('beauty.saved.rename'))}</button><button class="btn2" id="lookDel">${esc(T('delete'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
      el.querySelector('#lookUse').onclick = async () => {
        closeSheet();
        
        const w = PK && packWornNow();
        if (w && w.before === s.id){ try { await PK.setOn(w.id, false, packOpts({ current: {} })); } catch {} packWornSet(null); }
        
        
        else if (PK && s.cssPack && s.cssOn !== false){
          
          const r = packOfCss({ css: s.css || '', packId: s.packId || '' }, await packRecs());
          const free = !!(r && (packOurs(r.item) || packTrusted(r.item)));
          if (r || !free) return packUseOnTrial(s, r, !free);
        }
        const f = L.useLookSnapshot(s.id); if (f) { Object.assign(look, f); saveLook(); renderBeauty(); toast(T('beauty.saved.used')); }
      };
      const ex = el.querySelector('#lookExport'); if (ex) ex.onclick = () => packExportSheet(s);
      
      const un = el.querySelector('#lookUnpack'); if (un) un.onclick = async () => {
        closeSheet();
        if (!(await packGoneOk(pack))) return;   
        const was = packWorn(pack) && await packOff(); const r = await PK.remove(pack.item.id, packOpts(was ? { current: {} } : {}));
        packTrust(pack.item, false);   
        renderBeauty(); toast(T(was || r.restored ? 'beauty.pack.removed' : 'beauty.pack.removed.kept'));
      };
      el.querySelector('#lookRename').onclick = () => nameSheet(T('beauty.saved.rename'), s.name, name => { L.renameLookSnapshot(s.id, name); renderBeauty(); });
      el.querySelector('#lookDel').onclick = () => { closeSheet(); L.removeLookSnapshot(s.id); renderBeauty(); toast(T('beauty.saved.deleted')); };
    });
  });
}
function nameSheet(title, value, cb){
  sheet(`<h3>${esc(title)}</h3><input type="text" id="lookName" maxlength="30" value="${esc(value || '')}" placeholder="${esc(T('beauty.saved.name'))}"><button class="btn" id="lookOk">${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    const inp = el.querySelector('#lookName'), ok = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return; } closeSheet(); cb(v); };
    el.querySelector('#lookOk').onclick = ok; inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
  });
}

const L = window.ModuLook;

const PK = window.ModuPlaza || null;
function cssToast(r){
  if (r.css && r.fixed && r.fixed.length) return toast(T('beauty.css.fixed', { name: r.fixed.map(id => T('beauty.css.part.' + id)).join('、') }));
  toast(!r.css ? T('beauty.css.nothing') : r.dropped.length ? T('beauty.css.done.some', { n: r.dropped.length }) : T('beauty.css.done'));
}
$('cssBtn').onclick = () => {
  const uc = L.userCSS();
  sheet(`<h3>${esc(T('beauty.css'))}</h3><p>${esc(T('beauty.css.hint'))}</p>
    <textarea id="cssBox" rows="9" spellcheck="false" autocapitalize="off" style="font-size:16px;line-height:1.5" placeholder="${esc(T('beauty.css.placeholder'))}">${esc(uc.css)}</textarea>
    <button class="btn" id="cssApply">${esc(T('beauty.css.apply'))}</button>
    ${uc.css.trim() ? `<button class="btn2" id="cssOnOff">${esc(T(uc.on ? 'beauty.css.turnoff' : 'beauty.css.turnon'))}</button><button class="btn2" id="cssClear">${esc(T('beauty.css.clear'))}</button>` : ''}
    <button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('#cssApply').onclick = () => { const t = el.querySelector('#cssBox').value; closeSheet(); if (!t.trim()) { L.setUserCSS(''); toast(T('beauty.css.cleared')); } else cssToast(L.setUserCSS(t, { pack: uc.pack && t.replace(/\r\n?/g, '\n') === uc.css.replace(/\r\n?/g, '\n') })); renderBeauty(); };   
    const oo = el.querySelector('#cssOnOff'); if (oo) oo.onclick = () => { closeSheet(); const r = L.setUserCSSOn(!uc.on); if (uc.on) toast(T('beauty.css.off')); else cssToast(r); renderBeauty(); };
    const cl = el.querySelector('#cssClear'); if (cl) cl.onclick = () => { closeSheet(); L.setUserCSS(''); toast(T('beauty.css.cleared')); renderBeauty(); };
  });
};

$('briefBtn').onclick = async () => {
  const text = L.brief(T);
  try { await navigator.clipboard.writeText(text); toast(T('beauty.css.brief.done')); return; } catch {}
  
  sheet(`<h3>${esc(T('beauty.css.brief'))}</h3><p>${esc(T('beauty.css.brief.fail'))}</p><textarea rows="10" readonly style="font-size:16px">${esc(text)}</textarea><button class="btn2" data-close>${esc(T('ok'))}</button>`,
    el => { const ta = el.querySelector('textarea'); ta.focus(); ta.select(); });
};
function pick(k){
  if (k === 'night') return choose(T('beauty.night'), NIGHT(), look.night, v => { look.night = v; saveLook(); renderBeauty(); });
  if (k === 'sticker') return choose(T('beauty.sticker'), STICKER(), look.sticker, v => { look.sticker = v; saveLook(); renderBeauty(); });
  if (k === 'wall') return choose(T('beauty.wall'), WALL(), look.wall && look.wall !== 'room' ? 'photo' : look.wall, v => { if (v === 'photo') $('wallFile').click(); else { look.wall = v; saveLook(); renderBeauty(); } });
  if (k === 'rate') return choose(T('voice.rate'), RATES(), String(look.rate), v => { look.rate = Number(v); saveLook(); renderVoice(); });
  if (k === 'pronoun') return choose(T('settings.pronoun'), PRON(), M.pronouns().raw || 'he/him', async v => { await M.setPronouns(v); renderSettings(); });
}
$('pickAvatar').onclick = () => $('avatarFile').click();
$('avatarFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { await M.setAvatar(f); renderBeauty(); toast(T('beauty.avatar.done')); } };
$('wallFile').onchange = e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  
  const img = new Image(); img.onload = () => {
    const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    look.wall = c.toDataURL('image/jpeg', .82); saveLook(); renderBeauty(); URL.revokeObjectURL(img.src);
  }; img.src = URL.createObjectURL(f);
};





const packLang = m => (m && (m.zh || m.en || Object.values(m)[0])) || '';
const packNow = () => { const o = {}; for (const k of L.LOOK_FIELDS) o[k] = look[k]; return o; };

const packModu = () => { const m = document.querySelector('meta[name="modu-version"]'); return m ? m.content : ''; };

function packWear(f){ Object.assign(look, f); saveLook(); renderBeauty(); }

function packShrink(src){
  return new Promise(res => { const img = new Image(); img.onload = () => {
    const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    res(c.toDataURL('image/jpeg', .82)); }; img.onerror = () => res(''); img.src = src; });
}
const packOpts = extra => Object.assign({ lookApi: L, modu: packModu(), current: packNow(), apply: packWear, fit: packShrink, beforeName: T('beauty.pack.before') }, extra || {});

{ const soon = document.querySelector('#s-beauty [data-soon="pack"]'); if (PK && soon) soon.style.display = 'none'; }
function packPick(){
  
  const inp = document.createElement('input'); inp.type = 'file'; inp.hidden = true;
  inp.onchange = () => { const f = inp.files && inp.files[0]; inp.remove(); if (f) packIn(f); };
  document.body.appendChild(inp); inp.click();
}

const packWhy = k => ('beauty.pack.bad.' + k) in WORDS ? T('beauty.pack.bad.' + k) : T('beauty.pack.bad.other');



if (PK && typeof M.stageImport === 'function' && typeof M.stageImport.addKind === 'function'){
  M.stageImport.addKind({ kind: 'look',
    match: async p => PK.isItem(await p.json()),
    stage: async (f, p) => {
      if (p.size > PK.CAP.look + PK.LABEL_CAP) throw Object.assign(new Error(packWhy('too-big')), { code: 'too-big' });
      const item = await p.json(), c = PK.check(item, { modu: packModu() });
      if (!c.ok) throw Object.assign(new Error(packWhy(c.why[0])), { code: c.why[0] });
      const name = packLang(item.title);
      return { title: T('beauty.pack.item', { name }), lines: [T('beauty.pack.by', { author: item.author })], data: item };
    },
    
    
    
    apply: async (item, opts) => {
      const c = PK.check(item, { modu: packModu() });
      if (!c.ok) throw Object.assign(new Error(packWhy(c.why[0])), { code: c.why[0] });
      const how = opts && opts.how, name = packLang(item.title);
      const r = how && how.seen === true ? await packDirect(item, how.wear !== false, how.from) : await packAsk(item, c);
      if (!r.installed) throw Object.assign(new Error(r.said || T('beauty.pack.notnow')), { code: 'not-now' });
      return { lines: [r.worn === false ? T('beauty.packs.added', { name }) : r.cut ? T('beauty.pack.done.cut', { name, n: r.cut }) : T('beauty.pack.done', { name })] };
    },
  });
}

async function packStage(f){
  let st;
  try { st = await M.stageImport([f]); }
  catch(e){ const x = ((e && e.failed) || []).find(z => z.kind === 'look'); throw Object.assign(new Error('refused'), { why: [x ? x.why : e && e.code === 'big' ? 'too-big' : 'notpack'] }); }
  const it = ((st && st.items) || []).find(x => x.kind === 'look');
  if (!it) throw Object.assign(new Error('refused'), { why: ['notpack'] });
  return it.data;
}
async function packIn(f){
  toast(T('beauty.pack.reading'));
  let item;
  try { item = await packStage(f); }
  catch(e){ return packRefused((e && e.why) || ['notpack']); }
  const c = PK.check(item, { modu: packModu() });
  if (!c.ok) return packRefused(c.why);
  packAsk(item, c);
}

const packQuiet = () => { clearTimeout(toast.t); $('toast').classList.remove('show'); };
function packRefused(why){
  packQuiet();
  const first = [...new Set(why.map(packWhy))];
  sheet(`<h3>${esc(T('beauty.pack.bad'))}</h3><p class="packwhy" id="packWhy">${esc(first[0])}</p>${first.length > 1 ? `<p class="packmore">${esc(T('beauty.pack.bad.more', { n: first.length - 1 }))}</p>` : ''}
    <button class="btn2" data-close>${esc(T('ok'))}</button>`);
}


function packSheet(html, buttons){
  return new Promise(resolve => {
    let done = false, first = null;
    const end = v => { if (done) return; done = true; obs.disconnect(); resolve(v); };
    const obs = new MutationObserver(() => { if (!$('scrim').classList.contains('open') || !(first && $('sheet').contains(first))) end(null); });
    sheet(html, el => { for (const [sel, v] of Object.entries(buttons)){ const b = el.querySelector(sel); if (b) b.onclick = () => end(v); } first = el.querySelector(Object.keys(buttons)[0]); });
    obs.observe($('scrim'), { attributes: true, attributeFilter: ['class'] }); obs.observe($('sheet'), { childList: true });
  });
}

async function packAsk(item, c){
  packQuiet();
  await packSettle();   
  const name = packLang(item.title), p = item.package || {}, f = PK.lookFields(p);
  const shot = c.preview ? item.preview : p.wall && f.wall === p.wall ? p.wall : `skins/${f.skin}.webp`;
  const v = await packSheet(`<h3>${esc(T('beauty.pack.ask'))}</h3>
    <div class="packcard"><div class="packshot" style="background-image:url('${esc(shot)}')"></div><div class="packlabel"><b>${esc(name)}</b>
      <span>${esc(T('beauty.pack.by', { author: item.author }))}</span>${/^x\./.test(item.id) ? `<span class="packnot">${esc(T('beauty.pack.notours'))}</span>` : ''}</div></div>
    ${packLang(item.words) ? `<p>${esc(packLang(item.words))}</p>` : ''}<p class="packterms">${esc(T('beauty.pack.terms', { terms: item.terms }))}</p>
    ${(window.ModuPlaza && typeof window.ModuPlaza.itemAssets === 'function' && window.ModuPlaza.itemAssets(item) || {}).font && p.font.name ? `<p class="packterms" id="packFont">${esc(T('beauty.pack.font', { name: p.font.name, version: p.font.version || '', licence: p.font.licence || '' }))}</p>` : ''}
    ${c.mature ? `<p class="packmature">${esc(T('beauty.pack.mature'))}</p>` : ''}<p>${esc(T('beauty.pack.change'))}</p>
    <button class="btn" id="packGo">${esc(T('beauty.pack.install'))}</button><button class="btn2" id="packNo">${esc(T('beauty.pack.no'))}</button>`, { '#packGo': 'go', '#packNo': 'no' });
  if (v !== 'go'){ if (v === 'no') closeSheet(); return { installed: false, said: T('beauty.pack.notnow') }; }
  return packPut(item, name, false);
}







function packPut(item, name, dropOldest, o = {}){
  if (partLightItem(item)) return partDirect(item, true, o.from || { source: 'file', way: 'file' });
  return packHeld(() => packPutIn(item, name, dropOldest, o));
}
async function packPutIn(item, name, dropOldest, o){
  const p = item.package || {};
  if (o.before === undefined){
    const w = packWornNow(), kept = packKept();
    const wr = w && w.id !== item.id ? await PK.get(w.id).catch(() => null) : null;
    if (w && w.id !== item.id) await packOff({ keep: !!kept });
    await packOthersOff(item.id);
    o = Object.assign({}, o, { before: kept, prev: w && w.id !== item.id && kept ? { id: w.id, before: kept, look: (wr && wr.look) || '' } : null });
  }
  try {
    const rec = await PK.install(item, packOpts({ from: o.from || { source: 'file', way: 'file' }, packName: name, dropOldest, before: o.before || '' }));
    packWornSet({ id: item.id, before: rec.before });
    closeSheet();
    const cut = typeof p.css === 'string' && p.css ? (w => w.cut + L.cleanCSS(w.css, { pack: true }).dropped.length)(PK.wornCSS ? PK.wornCSS(p.css) : { css: p.css, cut: 0 }) : 0;   
    if (o.trial === false){ renderBeauty(); return { installed: true, worn: true, cut }; }
    renderBeauty();
    packTrial(item, rec, name, cut, !!o.soft, o.prev || null);
    return { installed: true, worn: true, trial: true };
  } catch(err){
    const code = err && err.code;
    if (code === 'room'){
      const v = await packSheet(`<h3>${esc(T('beauty.pack.room.title'))}</h3><p id="packRoom">${esc(T('beauty.pack.room', { max: L.MAX_LOOKS || 20, names: err.drop.map(s => s.name || T('beauty.saved.unnamed')).join('、') }))}</p>
        <button class="btn" id="packRoomGo">${esc(T('beauty.pack.room.go'))}</button><button class="btn2" id="packRoomNo">${esc(T('beauty.pack.no'))}</button>`, { '#packRoomGo': 'go', '#packRoomNo': 'no' });
      if (v === 'go') return packPut(item, name, true, o);
      if (v === 'no') closeSheet();
      if (o.prev) await packReWear(o.prev);   
      return { installed: false, said: T('beauty.pack.notnow') };
    }
    if (o.prev) await packReWear(o.prev);
    if (code === 'full' || code === 'store'){ closeSheet(); const said = T('beauty.pack.' + code); toast(said); return { installed: false, said }; }
    const why = (err && err.why) || ['other']; packRefused(why);
    return { installed: false, said: packWhy(why[0]) };
  }
}






const PACK_TRIAL = 30, PACK_PENDING = 'modu-pack-pending';




const PACK_COUNT = (() => { try { if (!(window.CSS && CSS.registerProperty)) return false;
  for (const [name, syntax] of [['--modu-pack-left', '<number>'], ['--modu-pack-s', '<integer>']])
    try { CSS.registerProperty({ name, syntax, inherits: true, initialValue: '0' }); } catch(e){ if (!(e && e.name === 'InvalidModificationError')) throw e; }
  return true; } catch { return false; } })();


let packLive = null;
async function packSettle(){ const t = packLive; if (t) await t.end('auto', true); }





function packTrial(item, rec, name, cut, soft, prev, parts){
  if (packLive) packLive.end('auto', true);
  try { localStorage.setItem(PACK_PENDING, JSON.stringify(parts ? { id: item.id, parts } : { id: item.id, before: rec.before, look: rec.look, soft: !!soft, prev: prev || null })); } catch {}
  const old = document.getElementById('modu-pack-keep'); if (old) old.remove();
  const host = document.createElement('div'); host.id = 'modu-pack-keep';
  host.style.cssText = 'position:fixed;inset:auto 0 0 0;z-index:2147483647;display:block';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host{all:initial}
    .bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));width:min(calc(100vw - 24px),400px);box-sizing:border-box;
      z-index:2147483647;background:#1d1b19;color:#faf8f5;border-radius:16px;padding:14px 14px 12px;font:15px/1.55 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;
      box-shadow:0 10px 32px rgba(0,0,0,.4);text-align:left;visibility:visible;opacity:1;pointer-events:auto}
    p{margin:0 0 10px} p.cut{font-size:13px;color:#cfc8bf}
    .row{display:flex;gap:10px} button{flex:1;font:inherit;border:0;border-radius:12px;padding:10px 8px;min-height:44px;cursor:pointer}
    #packKeep{background:#faf8f5;color:#1d1b19;font-weight:600} #packUndo{background:#3b3733;color:#faf8f5}
    .left{height:4px;border-radius:2px;background:#3b3733;margin:0 0 10px;overflow:hidden}
    .left i{display:block;height:100%;background:#faf8f5;transform-origin:left}
    p.count{font-size:14px;color:#faf8f5} .n{font-weight:700;font-variant-numeric:tabular-nums}
    .sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
    ${PACK_COUNT
      
      ? `.bar{animation:modu-pack-drain ${PACK_TRIAL}s linear forwards,modu-pack-count ${PACK_TRIAL}s steps(${PACK_TRIAL},end) forwards,modu-pack-soon ${PACK_TRIAL - 10}s linear forwards}
    .left i{transform:scaleX(var(--modu-pack-left))} .n{counter-reset:modu-pack-s var(--modu-pack-s)} .n::before{content:counter(modu-pack-s)}
    @keyframes modu-pack-drain{from{--modu-pack-left:1}to{--modu-pack-left:0}}
    @keyframes modu-pack-count{from{--modu-pack-s:${PACK_TRIAL}}to{--modu-pack-s:0}}`
      
      : `.bar{animation:modu-pack-soon ${PACK_TRIAL - 10}s linear forwards} .left i{animation:modu-pack-bar ${PACK_TRIAL}s linear forwards}
    @keyframes modu-pack-bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}`}
    @keyframes modu-pack-soon{from{outline-color:transparent}to{outline-color:transparent}}</style>
    <div class="bar" role="alertdialog" aria-labelledby="packOn"><p id="packOn">${esc(T('beauty.pack.trial.on', { name }))}</p>${cut ? `<p class="cut">${esc(T('beauty.pack.done.cut', { name, n: cut }))}</p>` : ''}
    <p class="count" id="packCount" aria-hidden="true">${PACK_COUNT ? T('beauty.pack.trial.left', { n: '\u0001' }).split('\u0001').map(esc).join('<b class="n"></b>') : esc(T('beauty.pack.trial.left.plain', { n: PACK_TRIAL }))}</p>
    <p class="sr" id="packSay" role="status" aria-live="polite"></p>
    <div class="left" aria-hidden="true"><i id="packLeft"></i></div><div class="row"><button id="packUndo">${esc(T('beauty.pack.undo'))}</button><button id="packKeep">${esc(T('beauty.pack.keep'))}</button></div></div>`;
  document.body.appendChild(host);
  
  
  
  
  
  
  
  let over = false;
  const startedAt = M.now ? M.now().getTime() : Date.now();
  const stop = () => {
    over = true; if (offBeat) offBeat(); host.remove();
    if (packLive === me) packLive = null;
    
    try { const p = JSON.parse(localStorage.getItem(PACK_PENDING) || 'null'); if (p && p.id === item.id) localStorage.removeItem(PACK_PENDING); } catch {}
  };
  
  
  const end = (how, quiet) => packHeld(() => endIn(how, quiet));   
  const endIn = async (how, quiet) => {
    if (over) return; stop();
    if (how === 'keep'){ packTrust(item, true); return toast(T('beauty.pack.kept', { name })); }
    if (parts){ partUndo(parts); renderBeauty(); if (!quiet) toast(T('beauty.parts.trial.off', { name })); return; }
    
    
    const w = packWornNow(), mineW = !!(w && w.id === item.id), back = !!(prev && mineW);
    if (mineW) await packOff({ keep: back });
    if (soft){
      if (back) await packReWear(prev);
      renderBeauty();
      if (!quiet) toast(T('beauty.packs.trial.off', { name }));
      return;
    }
    const r = await PK.remove(item.id, packOpts(mineW ? { forget: how === 'undo', current: {} } : { forget: how === 'undo' }));
    if (back) await packReWear(prev);
    const restored = mineW || r.restored;
    renderBeauty();
    if (quiet) return;
    if (how === 'auto' && restored) sheet(`<h3>${esc(T('beauty.pack.undone.auto'))}</h3><p id="packAuto">${esc(T('beauty.pack.undone.auto.kept', { name, n: PACK_TRIAL }))}</p><button class="btn" data-close>${esc(T('ok'))}</button>`);
    else toast(T(restored ? 'beauty.pack.undone' : 'beauty.pack.undone.kept'));
  };
  const me = { id: item.id, end };
  packLive = me;
  const bar = root.querySelector('.bar');
  bar.addEventListener('animationend', e => {
    if (e.target !== bar) return;
    if (e.animationName === 'modu-pack-drain') end('auto');
    else if (e.animationName === 'modu-pack-soon' && !over) say.textContent = T('beauty.pack.trial.soon', { n: 10 });
  });
  
  root.getElementById('packLeft').addEventListener('animationend', e => { if (e.animationName === 'modu-pack-bar') end('auto'); });
  const say = root.getElementById('packSay');
  (window.requestAnimationFrame || (f => setTimeout(f, 16)))(() => { if (!over && !say.textContent) say.textContent = T('beauty.pack.trial.on', { name }) + ' ' + T('beauty.pack.trial.left', { n: PACK_TRIAL }); });
  const MS = PACK_TRIAL * 1000;
  const drainLeft = () => { try { const a = (root.getAnimations ? root.getAnimations() : []).find(x => x.animationName === 'modu-pack-drain' || x.animationName === 'modu-pack-bar');
    return a && typeof a.currentTime === 'number' ? MS - a.currentTime : null; } catch { return null; } };
  const offBeat = M.clock && typeof M.clock.on === 'function' ? M.clock.on(t => {
    const left = drainLeft(), since = t - startedAt;
    if (left === null ? since >= MS + 1000 : left <= 0 || since >= MS + 20000) end('auto');
  }) : null;
  root.getElementById('packKeep').onclick = () => end('keep');
  root.getElementById('packUndo').onclick = () => end('undo');
}

(function packTrialLeft(){
  let p = null; try { p = JSON.parse(localStorage.getItem(PACK_PENDING) || 'null'); } catch {}
  if (!p || !PK) return;
  try { localStorage.removeItem(PACK_PENDING); } catch {}
  
  if (p.parts){ partUndo(p.parts); return; }
  
  
  
  const pv = p.prev && typeof p.prev.id === 'string' && p.prev.look && L.getLookSnapshot(p.prev.look) ? p.prev : null;
  const w = packWornNow(), mine = !!(w && w.id === p.id);
  let f = null;
  if (pv){ f = L.useLookSnapshot(pv.look); packWornSet({ id: pv.id, before: pv.before }); }
  else {
    const b = (mine && w.before) || p.before;
    f = b && L.useLookSnapshot(b);
    if (b) L.removeLookSnapshot(b);
    if (mine) packWornSet(null);
  }
  if (f){ Object.assign(look, f); saveLook(); }
  setTimeout(() => {
    (p.soft ? PK.setOn(p.id, false, packOpts({ current: {} })) : PK.remove(p.id, packOpts({ current: {} }))).catch(() => {})
      .then(() => pv ? PK.setOn(pv.id, true, packOpts({ before: pv.before })).catch(() => {}) : null);
  }, 0);
})();
function packExportSheet(s){
  const me = (M.herProfile && M.herProfile().name) || '';
  sheet(`<h3>${esc(T('beauty.pack.export'))}</h3><p>${esc(T('beauty.pack.export.hint'))}</p>
    <label class="packf"><span>${esc(T('beauty.pack.export.title'))}</span><input type="text" id="packTitle" maxlength="12" value="${esc([...(s.name || '')].slice(0, 12).join(''))}"></label>
    <label class="packf"><span>${esc(T('beauty.pack.export.author'))}</span><input type="text" id="packAuthor" maxlength="40" value="${esc(me)}"></label>
    <label class="packf"><span>${esc(T('beauty.pack.export.terms'))}</span><textarea id="packTerms" rows="2" maxlength="120" style="font-size:16px">${esc(T('beauty.pack.export.terms.default'))}</textarea></label>
    <button class="btn" id="packOut">${esc(T('beauty.pack.export.go'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    const v = id => el.querySelector(id).value.trim();
    el.querySelector('#packOut').onclick = async () => {
      const title = v('#packTitle'), author = v('#packAuthor'), terms = v('#packTerms');
      if (!title) return el.querySelector('#packTitle').focus();
      if (!author) return el.querySelector('#packAuthor').focus();
      if (!terms) return el.querySelector('#packTerms').focus();
      closeSheet();
      try {
        const item = await PK.fromLook(s, { title, author, terms, modu: packModu() }), out = PK.file(item);
        window.ModuBackup.save(new Blob([out.text], { type: 'application/json' }), out.name);
        toast(T(IOS ? 'beauty.pack.export.ready' : 'beauty.pack.export.done', { file: out.name }));
      } catch(e){ toast(T('beauty.pack.export.fail') + ((e && e.message) || '')); }
    };
  });
}










function packWornNow(){ try { const v = JSON.parse(localStorage.getItem('modu-pack-worn') || 'null'); return v && typeof v.id === 'string' && v.id ? { id: v.id, before: typeof v.before === 'string' ? v.before : '' } : null; } catch { return null; } }
function packWornSet(v){ try { if (v) localStorage.setItem('modu-pack-worn', JSON.stringify({ id: v.id, before: v.before || '' })); else localStorage.removeItem('modu-pack-worn'); } catch {} }
const packRecs = async () => { if (!PK) return []; try { return (await PK.installed()).filter(r => r && r.item && r.item.kind === 'look'); } catch { return []; } };
const packWorn = r => { const w = packWornNow(); return !!(w && r && r.item && r.item.id === w.id); };
const packCssOn = () => !!packWornNow();
const packName = r => packLang(r.item.title) || r.item.id;


const packOurs = item => { if (!/^modu\./.test(String(item && item.id))) return false; try { return !!PK.check(item, { modu: packModu() }).ok; } catch { return false; } };




const PACK_KEPT = 'modu-pack-kept';
const packKeptKey = item => String(item && item.id) + '@' + String(item && item.fingerprint);
function packKeptList(){ try { const v = JSON.parse(localStorage.getItem(PACK_KEPT) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch { return []; } }
const packTrusted = item => packKeptList().includes(packKeptKey(item));
function packTrust(item, on){
  const k = packKeptKey(item), id = String(item && item.id) + '@';
  const list = packKeptList().filter(x => !x.startsWith(id));   
  if (on) list.push(k);
  try { if (list.length) localStorage.setItem(PACK_KEPT, JSON.stringify(list.slice(-200))); else localStorage.removeItem(PACK_KEPT); } catch {}
}








const PACK_UNKNOWN = '?pack';
let packGateHold = 0, packGateT = 0;

async function packHeld(fn){ packGateHold++; try { return await fn(); } finally { packGateHold--; if (!packGateHold) packGateSoon(); } }
const packCssOf = r => { try { return PK.wornCSS ? PK.wornCSS((r.item.package || {}).css || '').css : (r.item.package || {}).css || ''; } catch { return ''; } };
function packOfCss(uc, recs){
  if (uc.packId){ const r = recs.find(x => x.item.id === uc.packId || String(x.item.id).replace(/\./g, '_') === uc.packId); if (r) return r; }   
  const own = r => packCssOf(r) === uc.css || (s => !!s && s.css === uc.css)(r.look && L.getLookSnapshot(r.look));
  const w = packWornNow(), wr = w && recs.find(x => x.item.id === w.id);
  return wr && own(wr) ? wr : recs.find(own) || null;
}

let packGating = false, packGateAgain = false;
function packGateSoon(){
  if (packGateT || !PK) return;
  packGateT = setTimeout(() => {
    packGateT = 0;
    if (packGating){ packGateAgain = true; return; }
    packGating = true;
    packGate().catch(e => console.error('美化包: gate', e)).finally(() => { packGating = false; if (packGateAgain){ packGateAgain = false; packGateSoon(); } });
  }, 0);
}
async function packGate(){
  if (!PK || SAFE || packGateHold || packLive) return;
  try { if (localStorage.getItem(PACK_PENDING)) return; } catch {}   
  
  const uc = L.userCSS(); if (!uc.on || !uc.pack || !uc.css.trim()) return partGate();
  const recs = await packRecs();
  const now = L.userCSS();
  if (packGateHold || packLive || now.css !== uc.css || !now.pack || !now.on) return;
  const r = packOfCss(now, recs);
  if (!r && !recs.length) return;   
  if (r && (packOurs(r.item) || packTrusted(r.item))) return partGate();
  const item = r ? r.item : { id: PACK_UNKNOWN }, name = r ? packName(r) : T('beauty.saved.unnamed');
  const w = packWornNow(), before = w && w.before && L.getLookSnapshot(w.before) ? w.before : '';
  packWornSet({ id: item.id, before });
  renderBeauty();
  packTrial(item, { before, look: (r && r.look) || '' }, name, 0, true, null);
}
if (PK && L && typeof L.onApply === 'function') L.onApply(packGateSoon);
packGateSoon();   
if (PK) M.on((ev, d) => { if (ev === 'records' && d && d.owner === 'her') packGateSoon(); });   

const packKept = () => { const w = packWornNow(); return w && w.before && L.getLookSnapshot(w.before) ? w.before : ''; };


function packAdopt(recs){
  if (packWornNow()) return;
  const uc = L.userCSS(); if (!uc.on || !uc.pack || !uc.css.trim()) return;
  const r = recs.find(x => x.on !== false && x.look && (s => !!s && (s.css || '') === uc.css)(L.getLookSnapshot(x.look)));
  if (r) packWornSet({ id: r.item.id, before: r.before && L.getLookSnapshot(r.before) ? r.before : '' });
}


function packRestore(id, keep){
  const f = id && L.useLookSnapshot(id);
  if (f){ Object.assign(look, f); if (SAFE){ writeLocal('modu-look', Object.assign(readLocal('modu-look'), f)); } saveLook(); }
  if (id && !keep) L.removeLookSnapshot(id);
  return !!f;
}


function packOff(o){ return packHeld(() => packOffIn(o)); }   
async function packOffIn(o){
  const w = packWornNow(); if (!w) return false;
  const rec = PK ? await PK.get(w.id).catch(() => null) : null;
  
  if (rec && rec.on !== false){ try { await PK.setOn(w.id, false, packOpts({ current: {} })); } catch(e){ console.error('美化包: not switched off', e); } }
  
  
  if (o && o.keep){ packWornSet(null); return true; }
  const back = packRestore(w.before, false);
  
  if (!back && L.userCSS().pack) L.setUserCSS('');
  packWornSet(null);
  return true;
}

async function packReWear(prev){
  const rec = PK ? await PK.get(prev.id).catch(() => null) : null;
  
  if (!rec || !L.getLookSnapshot(prev.before)){ if (!packRestore(prev.before) && L.userCSS().pack) L.setUserCSS(''); return false; }
  try {
    if (rec.on !== false) await PK.setOn(prev.id, false, packOpts({ current: {} }));
    await PK.setOn(prev.id, true, packOpts({ before: prev.before }));
    packWornSet({ id: prev.id, before: prev.before });
    return true;
  } catch(e){
    
    console.error('美化包: not put back on', e);
    const f = rec.look && L.useLookSnapshot(rec.look);
    if (f){ Object.assign(look, f); saveLook(); packWornSet({ id: prev.id, before: prev.before }); return true; }
    packRestore(prev.before); return false;
  }
}

async function packOthersOff(id){
  for (const r of await packRecs()) if (r.on !== false && r.item.id !== id){ try { await PK.setOn(r.item.id, false, packOpts({ current: {} })); } catch {} }
}

const packShots = new Map();
const PK_PIC = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
function packShot(r){
  const k = r.item.id + '@' + r.item.fingerprint;
  if (!packShots.has(k)){
    let n = null;
    if (typeof r.item.preview === 'string' && PK_PIC.test(r.item.preview) && r.item.preview.length < 400000){ n = document.createElement('div'); n.className = 'pkpic'; n.style.backgroundImage = `url("${r.item.preview}")`; }
    
    else { n = document.createElement('div'); n.className = 'pkpic pkname'; n.textContent = [...packName(r)][0] || '·'; }
    packShots.set(k, n);
  }
  return packShots.get(k);
}
let packTilesSeq = 0;
async function packTiles(){
  const my = ++packTilesSeq, recs = await packRecs();
  if (my !== packTilesSeq) return;
  const box = $('looks'); if (!box) return;
  packAdopt(recs);
  const x = box.scrollLeft;   
  box.querySelectorAll('[data-pack]').forEach(n => n.remove());
  const w = packWornNow();
  if (w) box.querySelectorAll('[data-skin].on').forEach(n => n.classList.remove('on'));
  for (const r of recs){
    if (partLight(r)) continue;   
    const on = !!(w && w.id === r.item.id);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'look' + (on ? ' on' : ''); b.dataset.pack = r.item.id;
    const shot = document.createElement('div'); shot.className = 'shot pk'; const pv = packShot(r); if (pv) shot.appendChild(pv);
    const name = document.createElement('span'); name.textContent = packName(r);
    b.append(shot, name);
    
    b.onclick = () => on || SAFE ? packSheetOf(r) : packWearRec(r);
    box.appendChild(b);
  }
  box.scrollLeft = x;
  
  let m = $('packsManage');
  if (!m){ m = document.createElement('div'); m.className = 'group packs-manage'; m.id = 'packsManage'; box.insertAdjacentElement('afterend', m); }
  m.hidden = !recs.length;
  m.innerHTML = recs.length ? `<button class="opt" id="packsOpen" type="button"><span>${esc(T('beauty.packs'))}</span><span class="val">${esc(T('beauty.packs.n', { n: recs.length }))} ›</span></button>` : '';
  const op = $('packsOpen'); if (op) op.onclick = packList;
}
function packList(){
  packRecs().then(recs => sheet(`<h3>${esc(T('beauty.packs'))}</h3><div class="group" id="packsList">${recs.map(r => `<button class="opt" type="button" data-pk="${esc(r.item.id)}"><span>${esc(packName(r))}</span><span class="val">${packWorn(r) ? esc(T('beauty.saved.current')) + ' ' : ''}›</span></button>`).join('')}</div>
    <button class="btn2" data-close>${esc(T('ok'))}</button>`, el => {
    el.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { const r = recs.find(x => x.item.id === b.dataset.pk); if (r) packSheetOf(r); });
  }));
}

function packSheetOf(r){
  const worn = packWorn(r), name = packName(r);
  sheet(`<h3 id="packOneName"></h3><p id="packOneBy"></p><p id="packOneWords"></p><p class="packterms" id="packOneTerms"></p><p class="packterms" id="packOneFont"></p>
    ${worn ? `<button class="btn" id="packOneBack">${esc(T('beauty.packs.back'))}</button>` : SAFE ? '' : `<button class="btn" id="packOneWear">${esc(T('beauty.packs.wear'))}</button>`}
    <button class="btn2" id="packOneRm">${esc(T('beauty.packs.remove'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    
    el.querySelector('#packOneName').textContent = name;
    
    el.querySelector('#packOneBy').textContent = T('beauty.pack.by', { author: r.item.author }) + (packOurs(r.item) ? '' : ' · ' + T('beauty.pack.notours'));
    el.querySelector('#packOneTerms').textContent = T('beauty.pack.terms', { terms: r.item.terms });
    
    
    el.querySelector('#packOneWords').textContent = packLang(r.item.words);
    const fo = r.item.package && r.item.package.font;
    if (fo && typeof fo === 'object') el.querySelector('#packOneFont').textContent = T('beauty.fonts.credit', { original: String(fo.original || fo.name || ''), makers: String(fo.makers || r.item.author || ''),
      licence: fo.licence === 'OFL-1.1' ? 'SIL OFL 1.1' : String(fo.licence || ''), size: partMB(Number(r.item.size) || 0) });
    const bk = el.querySelector('#packOneBack'); if (bk) bk.onclick = async () => { closeSheet(); await packSettle(); await packOff(); renderBeauty(); toast(T('beauty.packs.back.done', { name: T('beauty.skin.' + look.skin) })); };
    const wr = el.querySelector('#packOneWear'); if (wr) wr.onclick = () => { closeSheet(); if (partLight(r)) partWear(r, partsOfRec(r)); else packWearRec(r); };
    el.querySelector('#packOneRm').onclick = async () => {
      closeSheet();
      if (!(await packGoneOk(r))) return;   
      try {
        await packSettle();
        partForget(r);   
        const was = packWorn(r) && await packOff();   
        await PK.remove(r.item.id, packOpts({ forget: true, current: {} }));
        packTrust(r.item, false);
        renderBeauty(); toast(T(was ? 'beauty.packs.removed.back' : 'beauty.packs.removed', { name }));
      } catch { toast(T('beauty.packs.bad')); }
    };
  });
}


async function packGoneOk(r){
  let gone = false;
  try {
    const src = packOurs(r.item) && (await PK.sources()).find(x => x && x.builtIn), v = src && PK.view(src);
    gone = !!(v && !v.entries.some(e => !e.removed && e.line && e.line.id === r.item.id));
  } catch {}
  if (!gone) return true;
  const ans = await packSheet(`<h3 id="packGoneAsk">${esc(T('beauty.packs.gone.ask', { name: packName(r) }))}</h3><p id="packGoneWhy">${esc(T('beauty.packs.gone.why'))}</p>
    <button class="btn" id="packGoneGo">${esc(T('beauty.packs.remove'))}</button><button class="btn2" id="packGoneNo">${esc(T('cancel'))}</button>`, { '#packGoneGo': 'go', '#packGoneNo': 'no' });
  closeSheet();
  return ans === 'go';
}


function packUseOnTrial(s, r, trial){ return packHeld(async () => {
  await packSettle();
  if (trial && r && r.look === s.id) return packWearRecIn(r);   
  let before = packKept(), made = '';
  const prevW = packWornNow(), prevR = prevW && PK.get ? await PK.get(prevW.id).catch(() => null) : null;
  const prev = prevW && before ? { id: prevW.id, before, look: (prevR && prevR.look) || '' } : null;
  if (prevW) await packOffIn({ keep: !!before });
  if (!before){
    const sn = L.saveLookSnapshot(T('beauty.pack.before'), packNow());
    if (sn) before = made = sn.id;
    else if (trial){ renderBeauty(); return toast(T('beauty.pack.full')); }   
    else { const f0 = L.useLookSnapshot(s.id); if (f0){ Object.assign(look, f0); saveLook(); } renderBeauty(); return toast(T('beauty.saved.used')); }   
  }
  const f = L.useLookSnapshot(s.id);
  if (!f){ if (made) L.removeLookSnapshot(made); renderBeauty(); return; }
  Object.assign(look, f); saveLook();
  const item = r ? r.item : { id: PACK_UNKNOWN };
  packWornSet({ id: item.id, before });
  if (!trial){ renderBeauty(); return toast(T('beauty.saved.used')); }
  renderBeauty();
  packTrial(item, { before, look: (r && r.look) || '' }, r ? packName(r) : (s.name || T('beauty.saved.unnamed')), 0, true, prev);
}); }



function packWearRec(r){ return packHeld(() => packWearRecIn(r)); }   
async function packWearRecIn(r){
  const name = packName(r), id = r.item.id;
  if (packWorn(r)) return packSheetOf(r);
  await packSettle();
  
  const rm = await PK.room(r.item, { lookApi: L, before: packKept() }).catch(() => ({ drop: [] }));
  if (rm.drop && rm.drop.length){
    const v = await packSheet(`<h3>${esc(T('beauty.pack.room.title'))}</h3><p id="packRoom">${esc(T('beauty.pack.room', { max: L.MAX_LOOKS || 20, names: rm.drop.map(s => s.name || T('beauty.saved.unnamed')).join('、') }))}</p>
      <button class="btn" id="packRoomGo">${esc(T('beauty.pack.room.go'))}</button><button class="btn2" id="packRoomNo">${esc(T('beauty.pack.no'))}</button>`, { '#packRoomGo': 'go', '#packRoomNo': 'no' });
    if (v === 'no') closeSheet();
    if (v !== 'go') return;
    closeSheet();
  }
  const trial = !packOurs(r.item) && !packTrusted(r.item);
  let before = packKept(), made = '';
  const prevW = packWornNow(), prevR = prevW ? await PK.get(prevW.id).catch(() => null) : null;
  const prev = prevW && before ? { id: prevW.id, before, look: (prevR && prevR.look) || '' } : null;
  if (prevW) await packOff({ keep: !!before });   
  await packOthersOff(id);
  if (!before){ const s = L.saveLookSnapshot(T('beauty.pack.before'), packNow()); if (!s){ renderBeauty(); return toast(T('beauty.pack.full')); } before = made = s.id; }
  let rec = null;
  try {
    if (r.on !== false) await PK.setOn(id, false, packOpts({ current: {} }));   
    rec = await PK.setOn(id, true, packOpts({ packName: name, before }));
  } catch(e){
    
    if (made) L.removeLookSnapshot(made); else if (prev) await packReWear(prev); else if (before) packRestore(before);
    renderBeauty(); return toast(T(e && e.code === 'full' ? 'beauty.pack.full' : 'beauty.packs.bad'));
  }
  packWornSet({ id, before });
  renderBeauty();
  if (trial && rec) packTrial(r.item, rec, name, 0, true, prev);
  else toast(T('beauty.packs.worn', { name }));
}

async function packDirect(item, wear, from){
  if (partLightItem(item)) return partDirect(item, wear, from);   
  const name = packLang(item.title);
  await packSettle();
  if (!wear && typeof PK.add === 'function'){   
    try { await PK.add(item, packOpts({ from })); renderBeauty(); return { installed: true, worn: false }; }
    catch(e){
      
      if (!(e && e.code === 'on')) return { installed: false, said: e && e.code === 'store' ? T('beauty.pack.store') : packWhy(((e && e.why) || ['other'])[0]) };
    }
  }
  
  return packPut(item, name, false, { trial: !packOurs(item), soft: true, from });
}

