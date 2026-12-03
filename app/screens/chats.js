// ---------- 聊天 list ----------
function renderChats(){
  const box = $('clist'); box.innerHTML = '';
  // 添加联系人: always the first row; it opens 搬家
  const add = document.createElement('button'); add.className = 'citem add'; add.id = 'addRow';
  add.innerHTML = `<div class="av"><svg class="ic"><use href="#i-plus"/></svg></div><div class="cmid"><b></b></div>`;
  add.querySelector('b').textContent = T('chats.add.row'); add.onclick = openImport; box.appendChild(add);
  if (!M.contacts.length){ const e = document.createElement('div'); e.className = 'empty'; e.textContent = T(M.contactsUnread ? 'chats.unread' : 'chats.empty'); box.appendChild(e); return; }
  for (const c of M.contacts){
    const b = document.createElement('button'); b.className = 'citem' + (c.id === M.currentId ? ' on' : '');
    const d = c.lastAt ? new Date(c.lastAt) : null;
    b.innerHTML = `<div class="av"></div><div class="cmid"><b></b><small></small></div><small class="t"></small>`;
    b.querySelector('.av').style.backgroundImage = c.avatar ? `url("${c.avatar}")` : '';
    b.querySelector('b').textContent = c.name; b.querySelector('.cmid small').textContent = c.filesMissing ? T('chats.missing') : c.last ? preview(hisLine(c.last, { other: true, name: c.name })).split('\n').pop() || T('chat.raw.empty', { name: c.name }) : '';   // cleaned as his bubbles; nothing left: the chat's grey words
    b.querySelector('.t').textContent = d ? stampText(d) : '';
    b.dataset.id = c.id;
    b.onclick = async () => {
      if (b.dataset.held) { delete b.dataset.held; return; }
      try { if (await M.openContact(c.id)) go('chat'); else toast(T('import.toast.notopened')); }
      catch(e){ cannotOpen(c, e); }
    };
    // a long press (or a right click) asks to delete him
    let held = null;
    b.addEventListener('pointerdown', () => { held = setTimeout(() => { b.dataset.held = '1'; deleteSheet(c); }, 600); });
    for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, () => clearTimeout(held));
    b.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(held); deleteSheet(c); });
    box.appendChild(b);
  }
}
// back in 搬家 while he is still moving in: said, so she does not pick his files again
function openImport(){ staged = null; pending = []; chosen = {}; pickOpen = false; offerBackup(null); note(''); showStaged(); if (starting) note(T('import.moving', { name: movingName })); go('import'); }
$('addContact').onclick = openImport;
$('nobodyGo').onclick = openImport;
// the first start could not put the default companion here: one line on 搬家 with the reason, never silent, and a way
// to try again. The phone also tries by itself, a few times, while she is here (firstRunAgain)
function showFirstRun(){
  const why = !M.contacts.length && M.firstRunError;
  $('impFirst').hidden = !why; $('impFirst').textContent = why ? T('import.first.fail', { why }) : '';
  $('impFirstAgain').hidden = !why;
}
const FIRST_AGAIN = [3000, 15000, 60000];
const seedFirst = () => M.firstRun('../samples/', { lang: qs.get('lang') === 'en' ? 'en' : 'zh' });
function afterFirst(){ showFirstRun(); if (current === 'home') renderHome(); if (current === 'chats') renderChats(); }
function firstRunAgain(n = 0){
  if (!M.firstRunError || M.contacts.length) return;
  if (n >= FIRST_AGAIN.length){ problem(T('first.fail.title'), M.firstRunError, M.firstRunDetail, { later: true }); return; }
  setTimeout(async () => {
    if (M.contacts.length) return;
    await seedFirst(); afterFirst();
    if (M.firstRunError) firstRunAgain(n + 1);
  }, FIRST_AGAIN[n]);
}
$('impFirstAgain').onclick = async () => { await seedFirst(); afterFirst(); if (M.firstRunError) toast(M.firstRunError); };
// this browser cannot keep what she brings: said once a visit, once she is past the lock, and on 搬家 for as long as it is
// so. A picture-sized write that only took too long is no reason to alarm her (another tab may be saving)
let storageTold = false;
function storageWarn(r){
  if (!r || r.ok || (r.small === 'ok' && r.big === 'no-answer')) return;
  const text = T('storage.' + (r.why || 'writes'));
  $('impStore').hidden = false; $('impStore').textContent = text;
  if (storageTold) return; storageTold = true;
  const line = ['出错记录', r.kind, r.small !== 'ok' ? r.small : r.big].join(' · ');
  const tell = () => { if (current === 'lock' || !current) return setTimeout(tell, 800); problem(T('storage.title'), text, r.why === 'no-indexeddb' ? '' : line, { later: true }); };
  tell();
}
// 新建一个: his name, one line about him, a greeting (optional) and a few lines of personality. core newCard makes a
// V2 card of it, and it is staged like a card she picked (pending, restage), so 开始聊天 saves him the same way
$('impNew').onclick = () => {
  if (starting) { note(T('import.moving', { name: movingName })); return; }
  sheet(`<h3></h3><input type="text" id="nwName" maxlength="60" autocomplete="off" enterkeyhint="next"><input type="text" id="nwDesc" autocomplete="off" enterkeyhint="next">
    <textarea id="nwGreet" rows="2"></textarea><textarea id="nwPers" rows="4"></textarea><p class="foot" id="nwFoot"></p>
    <button class="btn" id="nwMake"></button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    const q = id => el.querySelector('#' + id);
    el.querySelector('h3').textContent = T('import.new.title');
    q('nwName').placeholder = T('import.new.name'); q('nwDesc').placeholder = T('import.new.desc');
    q('nwGreet').placeholder = T('import.new.greet'); q('nwPers').placeholder = T('import.new.pers');
    q('nwFoot').textContent = T('import.new.foot'); q('nwMake').textContent = T('import.new.make');
    q('nwMake').onclick = async () => {
      const o = { name: q('nwName').value, description: q('nwDesc').value, first_mes: q('nwGreet').value, personality: q('nwPers').value };
      if (!o.name.trim()) { toast(T('import.new.noname')); q('nwName').focus(); return; }
      if (!o.description.trim()) { toast(T('import.new.nodesc')); q('nwDesc').focus(); return; }
      let f; try { f = M.newCard(o); } catch(e){ toast(T('import.new.noname')); return; }
      closeSheet();
      // a new companion starts afresh: nothing picked before moves in with him
      pending = [{ kind: 'new:' + f.name, f }]; chosen = {}; pickOpen = false;
      taking = taking.then(restage).catch(e => console.error(e));
      await taking;
    };
    setTimeout(() => q('nwName').focus(), 50);
  });
};
// 删除联系人: asked first. His in-browser folder goes with him; a folder on her computer stays there.
// o.first: the default companion, asked about once her own has moved in: 留着 is remembered, and she stays where she is
function deleteSheet(c, o = {}){
  const why = o.first ? 'import.first.text' : c.where === 'phone' ? 'chats.delete.text.phone' : c.where === 'folder' ? 'chats.delete.text.folder' : 'chats.delete.text.demo';
  // 删除 cannot be undone (data-danger: a tap of its own, never under the finger); the default char's question comes by
  // itself after a move, so it waits for an open sheet to close
  (o.first ? sheetLater : sheet)(`<h3></h3><p></p><button class="btn" id="delGo" data-danger>${esc(T('chats.delete'))}</button><button class="btn2" ${o.first ? 'id="delKeep"' : 'data-close'}>${esc(T(o.first ? 'import.first.keep' : 'cancel'))}</button>`, el => {
    el.querySelector('h3').textContent = T(o.first ? 'import.first.title' : 'chats.delete.title', { name: c.name });
    el.querySelector('p').textContent = T(why, { name: c.name });
    if (o.first) el.querySelector('#delKeep').onclick = async () => { closeSheet(); try { await M.firstCompanion({ keep: true }); } catch {} };
    el.querySelector('#delGo').onclick = async () => {
      closeSheet();
      try { await M.removeContact(c.id, { files:true }); D.forget(c.id); toast(T('chats.delete.done')); }
      catch(e){ toast(T('chats.delete.fail') + e.message); }
      if (!o.first) go('chats');
    };
  });
}

