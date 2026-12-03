// ---------- 美化 ----------
const NIGHT = () => [['auto', T('beauty.night.auto')], ['on', T('beauty.night.on')], ['off', T('beauty.night.off')]];
const BUBBLE = () => [['round', T('beauty.bubble.round')], ['square', T('beauty.bubble.square')]];
const FONT = () => [['system', T('beauty.font.system')], ['serif', T('beauty.font.serif')]];
const STICKER = () => [['line', T('beauty.sticker.line')], ['kaomoji', T('beauty.sticker.kaomoji')], ['both', T('beauty.sticker.both')]];
const WALL = () => [['', T('beauty.wall.default')], ['room', T('beauty.wall.room')], ['photo', T('beauty.wall.photo')]];
const PRON = () => [['he/him', T('settings.pronoun.he')], ['she/her', T('settings.pronoun.she')], ['they/them', T('settings.pronoun.they')]];
const label = (list, v) => (list.find(x => x[0] === v) || list[0])[1];
function applyLook(){
  const r = document.documentElement;
  if (!SKINS.includes(look.skin)) look.skin = 'rouguang';
  const href = `skins/${look.skin}.css`; if ($('skin').getAttribute('href') !== href) $('skin').setAttribute('href', href);
  r.dataset.skin = look.skin; r.dataset.night = look.night; r.dataset.bubble = look.bubble; r.dataset.font = look.font;
  r.dataset.wall = look.wall === 'room' ? 'room' : look.wall ? 'photo' : '';
  $('wpImg').style.backgroundImage = look.wall && look.wall !== 'room' ? `url("${look.wall}")` : '';
  // her own chat background (聊天设置), under a light veil so the bubbles and times stay readable;
  // only a plain base64 picture (as shrinkPicture makes it), never a value that could close the url( )
  const cb = typeof look.chatBg === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(look.chatBg) ? look.chatBg : '';
  $('s-chat').classList.toggle('chatbg', !!cb); $('s-chat').style.setProperty('--chatbg', cb ? `url("${cb}")` : 'none');
  // the phone's own top bar (Android, a home-screen app) follows 夜间: on or off as she set it, or the phone's own
  $('tcDay').content = look.night === 'on' ? '#262628' : '#f6f3ee'; $('tcNight').content = look.night === 'off' ? '#f6f3ee' : '#262628';
}
function renderBeauty(){
  setAvatars();
  $('looks').innerHTML = SKINS.map(s => `<button class="look ${s === look.skin ? 'on' : ''}" data-skin="${s}"><div class="shot" style="background-image:url('skins/${s}.webp')"></div><span>${esc(T('beauty.skin.' + s))}</span></button>`).join('');
  // a tap always answers: the skin it switched to, or that this one is already on (and that her own
  // CSS, when it is on, sits over the skin)
  $('looks').querySelectorAll('[data-skin]').forEach(b => b.onclick = () => {
    const name = T('beauty.skin.' + b.dataset.skin), uc = L.userCSS();
    if (b.dataset.skin === look.skin) return toast(T('beauty.skin.already', { name }));
    look.skin = b.dataset.skin; saveLook(); renderBeauty();
    toast(T(uc.on && uc.css.trim() ? 'beauty.skin.done.css' : 'beauty.skin.done', { name }));
  });
  $('vNight').textContent = label(NIGHT(), look.night) + ' ›';
  $('vWall').textContent = (look.wall && look.wall !== 'room' ? T('beauty.wall.custom') : label(WALL(), look.wall)) + ' ›';
  $('vBubble').textContent = label(BUBBLE(), look.bubble) + ' ›';
  $('vFont').textContent = label(FONT(), look.font) + ' ›';
  $('vSticker').textContent = label(STICKER(), look.sticker) + ' ›';
  $('actSw').classList.toggle('on', look.actions !== 'off');
  const uc = L.userCSS();
  $('vCss').textContent = T(!uc.css.trim() ? 'beauty.css.none' : uc.on ? 'beauty.css.on' : 'beauty.css.off') + ' ›';
  renderLooks();
}
$('actSwitch').onclick = () => { look.actions = look.actions === 'off' ? 'on' : 'off'; saveLook(); renderBeauty(); };
// 我的外观: whole-look snapshots (skin, night, wallpaper, bubbles, font, her CSS), look.js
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
    // a look that came as a 美化包 (its record names this saved look) can be removed as a pack: 安装前 comes back
    let pack = null; if (PK) { try { pack = (await PK.installed()).find(r => r.look === s.id) || null; } catch {} }
    sheet(`<h3>${esc(s.name || T('beauty.saved.unnamed'))}</h3><p>${esc(T('beauty.saved.when', { from: md(new Date(s.at)) + ' ' + hm(new Date(s.at)) }))}</p>
      <button class="btn" id="lookUse">${esc(T('beauty.saved.use'))}</button>
      ${PK ? `<button class="btn2" id="lookExport">${esc(T('beauty.pack.export'))}</button>` : ''}${pack ? `<button class="btn2" id="lookUnpack">${esc(T('beauty.pack.remove'))}</button>` : ''}
      <button class="btn2" id="lookRename">${esc(T('beauty.saved.rename'))}</button><button class="btn2" id="lookDel">${esc(T('delete'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
      el.querySelector('#lookUse').onclick = () => { closeSheet(); const f = L.useLookSnapshot(s.id); if (f) { Object.assign(look, f); saveLook(); renderBeauty(); toast(T('beauty.saved.used')); } };
      const ex = el.querySelector('#lookExport'); if (ex) ex.onclick = () => packExportSheet(s);
      const un = el.querySelector('#lookUnpack'); if (un) un.onclick = async () => { closeSheet(); const r = await PK.remove(pack.item.id, packOpts()); renderBeauty(); toast(T(r.restored ? 'beauty.pack.removed' : 'beauty.pack.removed.kept')); };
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
// 自定义 CSS: look.js cleans it so it only reaches inside the phone
const L = window.ModuLook;
// 美化包: the 广场's item file (window.ModuPlaza, from the core); without it 我的外观 has no 导出 or 导入美化包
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
    el.querySelector('#cssApply').onclick = () => { const t = el.querySelector('#cssBox').value; closeSheet(); if (!t.trim()) { L.setUserCSS(''); toast(T('beauty.css.cleared')); } else cssToast(L.setUserCSS(t, { pack: uc.pack && t.replace(/\r\n?/g, '\n') === uc.css.replace(/\r\n?/g, '\n') })); renderBeauty(); };   // a pack's text, unchanged, stays a pack's; edited, it is hers
    const oo = el.querySelector('#cssOnOff'); if (oo) oo.onclick = () => { closeSheet(); const r = L.setUserCSSOn(!uc.on); if (uc.on) toast(T('beauty.css.off')); else cssToast(r); renderBeauty(); };
    const cl = el.querySelector('#cssClear'); if (cl) cl.onclick = () => { closeSheet(); L.setUserCSS(''); toast(T('beauty.css.cleared')); renderBeauty(); };
  });
};
// 复制主题说明: the skin contract in her words, ready to paste into any AI
$('briefBtn').onclick = async () => {
  const text = L.brief(T);
  try { await navigator.clipboard.writeText(text); toast(T('beauty.css.brief.done')); return; } catch {}
  // no clipboard (an old browser, or not https): show it, selected, to copy by hand
  sheet(`<h3>${esc(T('beauty.css.brief'))}</h3><p>${esc(T('beauty.css.brief.fail'))}</p><textarea rows="10" readonly style="font-size:16px">${esc(text)}</textarea><button class="btn2" data-close>${esc(T('ok'))}</button>`,
    el => { const ta = el.querySelector('textarea'); ta.focus(); ta.select(); });
};
function pick(k){
  if (k === 'night') return choose(T('beauty.night'), NIGHT(), look.night, v => { look.night = v; saveLook(); renderBeauty(); });
  if (k === 'bubble') return choose(T('beauty.bubble'), BUBBLE(), look.bubble, v => { look.bubble = v; saveLook(); renderBeauty(); });
  if (k === 'sticker') return choose(T('beauty.sticker'), STICKER(), look.sticker, v => { look.sticker = v; saveLook(); renderBeauty(); });
  if (k === 'font') return choose(T('beauty.font'), FONT(), look.font, v => { look.font = v; saveLook(); renderBeauty(); });
  if (k === 'wall') return choose(T('beauty.wall'), WALL(), look.wall && look.wall !== 'room' ? 'photo' : look.wall, v => { if (v === 'photo') $('wallFile').click(); else { look.wall = v; saveLook(); renderBeauty(); } });
  if (k === 'rate') return choose(T('voice.rate'), RATES(), String(look.rate), v => { look.rate = Number(v); saveLook(); renderVoice(); });
  if (k === 'pronoun') return choose(T('settings.pronoun'), PRON(), M.pronouns().raw || 'he/him', async v => { await M.setPronouns(v); renderSettings(); });
}
$('pickAvatar').onclick = () => $('avatarFile').click();
$('avatarFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { await M.setAvatar(f); renderBeauty(); toast(T('beauty.avatar.done')); } };
$('wallFile').onchange = e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  // shrink to phone size so it fits in the browser's storage
  const img = new Image(); img.onload = () => {
    const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    look.wall = c.toDataURL('image/jpeg', .82); saveLook(); renderBeauty(); URL.revokeObjectURL(img.src);
  }; img.src = URL.createObjectURL(f);
};

// ---------- 美化包, the 广场's items (ModuPlaza) ----------
// A saved look goes out as one file, a file comes back in, and an install can be undone.
// The file comes in through the importer (搬家's own reader) and is checked by ModuPlaza; nothing here reads a format.
// The pack goes on through ModuLook as a saved look does, so her CSS is cleaned and kept readable, and safe mode leaves it out.
const packLang = m => (m && (m.zh || m.en || Object.values(m)[0])) || '';
const packNow = () => { const o = {}; for (const k of L.LOOK_FIELDS) o[k] = look[k]; return o; };
// the Modu running here, for min_modu (the core reads no page: it is passed in)
const packModu = () => { const m = document.querySelector('meta[name="modu-version"]'); return m ? m.content : ''; };
// the fields ModuLook gives back go on as 美化 puts a saved look on
function packWear(f){ Object.assign(look, f); saveLook(); renderBeauty(); }
// a big wallpaper is shrunk to phone size on the way in, before the pack is saved or worn (ModuPlaza calls it as `fit`)
function packShrink(src){
  return new Promise(res => { const img = new Image(); img.onload = () => {
    const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    res(c.toDataURL('image/jpeg', .82)); }; img.onerror = () => res(''); img.src = src; });
}
const packOpts = extra => Object.assign({ lookApi: L, modu: packModu(), current: packNow(), apply: packWear, fit: packShrink, beforeName: T('beauty.pack.before') }, extra || {});
// the 开发中 row for 导入美化包 gives way to the real one in 我的外观
{ const soon = document.querySelector('#s-beauty [data-soon="pack"]'); if (PK && soon) soon.style.display = 'none'; }
function packPick(){
  // no `accept`: Chinese phone browsers grey out a .json or a .modu.json.txt in the picker (as 导入备份)
  const inp = document.createElement('input'); inp.type = 'file'; inp.hidden = true;
  inp.onchange = () => { const f = inp.files && inp.files[0]; inp.remove(); if (f) packIn(f); };
  document.body.appendChild(inp); inp.click();
}
// why a file cannot go on, in her words (a reason with no line of its own: 读不出来)
const packWhy = k => ('beauty.pack.bad.' + k) in WORDS ? T('beauty.pack.bad.' + k) : T('beauty.pack.bad.other');
// 美化包 files come in through the importer's file-kind hook (stageImport.addKind), so 搬家 and 导入美化包 read them the
// same way: an item file is staged as a look (its label checked by ModuPlaza), never as a card, a chat or "unknown".
// 搬家's yes opens the same install sheet as 导入美化包.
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
    apply: async item => {
      const c = PK.check(item, { modu: packModu() });
      if (!c.ok) throw Object.assign(new Error(packWhy(c.why[0])), { code: c.why[0] });
      const r = await packAsk(item, c);
      if (!r.installed) throw Object.assign(new Error(r.said || T('beauty.pack.notnow')), { code: 'not-now' });
      return { lines: [T('beauty.pack.done', { name: packLang(item.title) })] };
    },
  });
}
// 导入美化包: the importer stages the file; a look it took is in staged.items, a look it refused in the failure's list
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
// the 正在读 toast goes as soon as there is an answer (it would sit over the sheet's heading)
const packQuiet = () => { clearTimeout(toast.t); $('toast').classList.remove('show'); };
function packRefused(why){
  packQuiet();
  const first = [...new Set(why.map(packWhy))];
  sheet(`<h3>${esc(T('beauty.pack.bad'))}</h3><p class="packwhy" id="packWhy">${esc(first[0])}</p>${first.length > 1 ? `<p class="packmore">${esc(T('beauty.pack.bad.more', { n: first.length - 1 }))}</p>` : ''}
    <button class="btn2" data-close>${esc(T('ok'))}</button>`);
}
// a sheet that answers: → the value of the button she tapped, or null when it went any other way (the system back, the
// scrim, another sheet in its place), so a caller waiting on it never waits for ever
function packSheet(html, buttons){
  return new Promise(resolve => {
    let done = false, first = null;
    const end = v => { if (done) return; done = true; obs.disconnect(); resolve(v); };
    const obs = new MutationObserver(() => { if (!$('scrim').classList.contains('open') || !(first && $('sheet').contains(first))) end(null); });
    sheet(html, el => { for (const [sel, v] of Object.entries(buttons)){ const b = el.querySelector(sel); if (b) b.onclick = () => end(v); } first = el.querySelector(Object.keys(buttons)[0]); });
    obs.observe($('scrim'), { attributes: true, attributeFilter: ['class'] }); obs.observe($('sheet'), { childList: true });
  });
}
// the install sheet, the same from 导入美化包 and from 搬家 → Promise<{ installed, said }>
async function packAsk(item, c){
  packQuiet();
  await packSettle();   // a trial still running ends first (its pack comes off): one trial, one bar, never under this sheet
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
// on her yes: install; 我的外观 full → she is asked which saved looks it would push out; storage full or the record not
// written → her look is back as it was and she is told so in plain words
async function packPut(item, name, dropOldest){
  const p = item.package || {};
  try {
    const rec = await PK.install(item, packOpts({ from: { source: 'file', way: 'file' }, packName: name, dropOldest }));
    closeSheet();
    packTrial(item, rec, name, typeof p.css === 'string' && p.css ? (w => w.cut + L.cleanCSS(w.css, { pack: true }).dropped.length)(PK.wornCSS ? PK.wornCSS(p.css) : { css: p.css, cut: 0 }) : 0);   // what the pack rule cut, then what the cleaner dropped
    return { installed: true };
  } catch(err){
    const code = err && err.code;
    if (code === 'room'){
      const v = await packSheet(`<h3>${esc(T('beauty.pack.room.title'))}</h3><p id="packRoom">${esc(T('beauty.pack.room', { max: L.MAX_LOOKS || 20, names: err.drop.map(s => s.name || T('beauty.saved.unnamed')).join('、') }))}</p>
        <button class="btn" id="packRoomGo">${esc(T('beauty.pack.room.go'))}</button><button class="btn2" id="packRoomNo">${esc(T('beauty.pack.no'))}</button>`, { '#packRoomGo': 'go', '#packRoomNo': 'no' });
      if (v === 'go') return packPut(item, name, true);
      if (v === 'no') closeSheet();
      return { installed: false, said: T('beauty.pack.notnow') };
    }
    if (code === 'full' || code === 'store'){ closeSheet(); const said = T('beauty.pack.' + code); toast(said); return { installed: false, said }; }
    const why = (err && err.why) || ['other']; packRefused(why);
    return { installed: false, said: packWhy(why[0]) };
  }
}
// ---- right after it goes on, the pack is on trial ----
// A pack could cover the screen or hide the sheets (its CSS reaches everything inside the phone). So the question
// 保留 / 撤销 is asked in a bar outside the phone, in its own shadow root, which no pack's CSS can select (every rule of a
// pack is put under .phone) and which is the last thing on the page, above anything inside the phone. Without her 保留
// the pack comes off by itself after PACK_TRIAL seconds, and also after a reload (the trial is kept in this browser).
// 30 s, and the bar says so in words with the seconds counting down
const PACK_TRIAL = 30, PACK_PENDING = 'modu-pack-pending';
// The seconds left are drawn by CSS from the same animation that ends the trial: a registered custom property counts
// PACK_TRIAL → 0 in whole steps beside the bar that empties, on one element, so the number shown is the clock that takes
// the pack off. Registered once for the page (a pack's rules sit under .phone and cannot reach the shadow root's own).
// An engine without CSS.registerProperty shows the line without a number.
const PACK_COUNT = (() => { try { if (!(window.CSS && CSS.registerProperty)) return false;
  for (const [name, syntax] of [['--modu-pack-left', '<number>'], ['--modu-pack-s', '<integer>']])
    try { CSS.registerProperty({ name, syntax, inherits: true, initialValue: '0' }); } catch(e){ if (!(e && e.name === 'InvalidModificationError')) throw e; }
  return true; } catch { return false; } })();
// one trial at a time: a new install first settles the one still running (its pack comes off, as if its time ran out),
// so no second timer is left behind and no second bar lies over the next install sheet
let packLive = null;
async function packSettle(){ const t = packLive; if (t) await t.end('auto', true); }
function packTrial(item, rec, name, cut){
  if (packLive) packLive.end('auto', true);
  try { localStorage.setItem(PACK_PENDING, JSON.stringify({ id: item.id, before: rec.before, look: rec.look })); } catch {}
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
      // one element, one start: the bar's width, the number and the line near the end all run on .bar's animations
      ? `.bar{animation:modu-pack-drain ${PACK_TRIAL}s linear forwards,modu-pack-count ${PACK_TRIAL}s steps(${PACK_TRIAL},end) forwards,modu-pack-soon ${PACK_TRIAL - 10}s linear forwards}
    .left i{transform:scaleX(var(--modu-pack-left))} .n{counter-reset:modu-pack-s var(--modu-pack-s)} .n::before{content:counter(modu-pack-s)}
    @keyframes modu-pack-drain{from{--modu-pack-left:1}to{--modu-pack-left:0}}
    @keyframes modu-pack-count{from{--modu-pack-s:${PACK_TRIAL}}to{--modu-pack-s:0}}`
      // without registered properties: the line that empties is the bar's own transform animation, and its end ends the trial
      : `.bar{animation:modu-pack-soon ${PACK_TRIAL - 10}s linear forwards} .left i{animation:modu-pack-bar ${PACK_TRIAL}s linear forwards}
    @keyframes modu-pack-bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}`}
    @keyframes modu-pack-soon{from{outline-color:transparent}to{outline-color:transparent}}</style>
    <div class="bar" role="alertdialog" aria-labelledby="packOn"><p id="packOn">${esc(T('beauty.pack.trial.on', { name }))}</p>${cut ? `<p class="cut">${esc(T('beauty.pack.done.cut', { name, n: cut }))}</p>` : ''}
    <p class="count" id="packCount" aria-hidden="true">${PACK_COUNT ? T('beauty.pack.trial.left', { n: '\u0001' }).split('\u0001').map(esc).join('<b class="n"></b>') : esc(T('beauty.pack.trial.left.plain', { n: PACK_TRIAL }))}</p>
    <p class="sr" id="packSay" role="status" aria-live="polite"></p>
    <div class="left" aria-hidden="true"><i id="packLeft"></i></div><div class="row"><button id="packUndo">${esc(T('beauty.pack.undo'))}</button><button id="packKeep">${esc(T('beauty.pack.keep'))}</button></div></div>`;
  document.body.appendChild(host);
  // the time left is drawn by CSS (no timer of the page's own): the bar empties and the seconds count down on .bar's own
  // animations, and the end of modu-pack-drain ends the trial, so the number she sees is the clock that takes the pack off.
  // A screen reader hears the time at the start and once more 10 s before the end (modu-pack-soon), never every second:
  // the live line is put in empty and filled on the next frame, since a region inserted with its text is seldom read.
  // The one clock's beat (ModuCore.clock, every 10 s) is the backstop when the animation does not run (a hidden tab, an
  // engine that skips it). It reads the time left from the animation itself, so it never ends the trial before the
  // number she sees reaches the end; only an animation whose time does not move at all is ended by the clock, two beats late.
  let over = false;
  const startedAt = M.now ? M.now().getTime() : Date.now();
  const stop = () => {
    over = true; if (offBeat) offBeat(); host.remove();
    if (packLive === me) packLive = null;
    // the pending trial is this one's only when its id says so
    try { const p = JSON.parse(localStorage.getItem(PACK_PENDING) || 'null'); if (p && p.id === item.id) localStorage.removeItem(PACK_PENDING); } catch {}
  };
  // how: 'keep' (her 保留), 'undo' (her 撤销: the pack is forgotten), 'auto' (time ran out, or another install came:
  // the pack stays as a saved look in 我的外观, and unless quiet a sheet says so)
  const end = async (how, quiet) => {
    if (over) return; stop();
    if (how === 'keep') return toast(T('beauty.pack.kept', { name }));
    const r = await PK.remove(item.id, packOpts({ forget: how === 'undo' }));
    renderBeauty();
    if (quiet) return;
    if (how === 'auto' && r.restored) sheet(`<h3>${esc(T('beauty.pack.undone.auto'))}</h3><p id="packAuto">${esc(T('beauty.pack.undone.auto.kept', { name, n: PACK_TRIAL }))}</p><button class="btn" data-close>${esc(T('ok'))}</button>`);
    else toast(T(r.restored ? 'beauty.pack.undone' : 'beauty.pack.undone.kept'));
  };
  const me = { id: item.id, end };
  packLive = me;
  const bar = root.querySelector('.bar');
  bar.addEventListener('animationend', e => {
    if (e.target !== bar) return;
    if (e.animationName === 'modu-pack-drain') end('auto');
    else if (e.animationName === 'modu-pack-soon' && !over) say.textContent = T('beauty.pack.trial.soon', { n: 10 });
  });
  // the fallback's line that empties is the bar's own animation on its inner line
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
// a trial the page did not see end (she reloaded, or the phone closed the tab): the pack comes off now, before anything draws
(function packTrialLeft(){
  let p = null; try { p = JSON.parse(localStorage.getItem(PACK_PENDING) || 'null'); } catch {}
  if (!p || !PK) return;
  try { localStorage.removeItem(PACK_PENDING); } catch {}
  const f = p.before && L.useLookSnapshot(p.before);
  if (f){ Object.assign(look, f); saveLook(); }
  if (p.before) L.removeLookSnapshot(p.before);
  // the pack itself stays a saved look in 我的外观, as when the trial's time runs out (only her own 撤销 forgets it)
  // its record goes too (the pack is no longer the look in use, so only the record is removed)
  setTimeout(() => { PK.remove(p.id, packOpts()).catch(() => {}); }, 0);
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

