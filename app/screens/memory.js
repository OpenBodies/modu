// ---------- 记忆 ----------
// grouped (按时间: by month; 按类别: summary, his, hers, brought), pinned first, with a search.
// A long list opens with only its first group open; a closed group draws nothing until tapped.
let memSort = 'time'; try { if (localStorage.getItem('modu-memory-sort') === 'kind') memSort = 'kind'; } catch {}
const memOpen = new Map();   // group key → open, for this visit
const MEM_TOOLS_FROM = 6, MEM_OPEN_ALL = 60;
function memWhen(it){ return it.kind === 'summary' && it.to && it.to !== it.date ? T('memory.range', { from: dayText(it.date), to: dayText(it.to) }) : dayText(it.date); }
function memCard(it){
  const c = document.createElement('button'); c.className = 'mcard' + (it.kind === 'summary' ? ' sum' : '');
  const tags = [memWhen(it)];
  if (it.voice === 'hers') tags.push(T('memory.tag.hers'));
  if (it.pinned) tags.push(T('memory.group.pinned'));
  const small = tags.filter(Boolean).join(' · ');
  c.innerHTML = `${esc(it.text)}${small ? `<small>${esc(small)}</small>` : ''}`;
  c.onclick = () => editCard(c, it);
  return c;
}
const newest = (a, b) => (b.date || '').localeCompare(a.date || '') || (b.file || '').localeCompare(a.file || '');
function memGroups(all){
  const pinned = all.filter(m => m.pinned).sort(newest), rest = all.filter(m => !m.pinned);
  const groups = [];
  if (pinned.length) groups.push({ key: 'pinned', label: T('memory.group.pinned'), items: pinned });
  if (memSort === 'kind'){
    const sums = rest.filter(m => m.kind === 'summary').sort(newest);
    const facts = rest.filter(m => m.kind !== 'summary');
    groups.push({ key: 'summary', label: T('memory.group.summary'), items: sums },
                { key: 'his', label: T('memory.group.his', { name: S.name || 'TA' }), items: facts.filter(m => m.voice !== 'hers' && m.voice !== 'imported').sort(newest) },
                { key: 'hers', label: T('memory.group.hers'), items: facts.filter(m => m.voice === 'hers').sort(newest) },
                { key: 'imported', label: T('memory.group.imported'), items: facts.filter(m => m.voice === 'imported').sort(newest) });
  } else {
    // his latest summary stays on top; then the rest by month, newest first
    const sum = rest.filter(m => m.kind === 'summary').slice(-1)[0];
    if (sum) groups.push({ key: 'top', label: T('memory.group.summary'), items: [sum] });
    const months = new Map();
    for (const m of rest.filter(m => m.kind !== 'summary').sort(newest)){
      const d = /^(\d{4})-(\d{2})/.exec(m.date || ''), k = d ? d[1] + '-' + d[2] : 'nodate';
      if (!months.has(k)) months.set(k, { key: 'm' + k, label: d ? T('memory.group.month', { y: d[1], m: Number(d[2]) }) : T('memory.group.nodate'), items: [] });
      months.get(k).items.push(m);
    }
    groups.push(...months.values());
  }
  return groups.filter(g => g.items.length);
}
// with her own memory, 记忆 says so, shows what it recalled lately, and links out
function renderOutsideMemory(box){
  const src = M.memorySource, name = S.name || 'TA';
  const c = document.createElement('div'); c.className = 'mcard msource';
  c.innerHTML = `<b></b><p></p>${src.last ? '<small class="mlast" style="white-space:pre-line"></small>' : ''}<div class="row">${src.link ? '<a class="btn2" target="_blank" rel="noopener noreferrer"></a>' : ''}<button class="back"></button></div>`;
  c.querySelector('b').textContent = T('memory.source.title');
  c.querySelector('p').textContent = T('memory.source.text', { name, source: src.id });
  if (src.last) c.querySelector('.mlast').textContent = src.last;
  if (src.link){ const a = c.querySelector('a'); a.href = src.link; a.textContent = T('memory.source.open'); }
  c.querySelector('.back').textContent = T('memory.source.back');
  c.querySelector('.back').onclick = async () => { src.use(null); await M.refreshLife(); renderMemory(); };
  box.appendChild(c);
  renderWaiting(box, src, name);
}
// while her own memory cannot be reached, what happened waits on the phone for him: 记忆 says so, and how many turns
// wait. Nothing is written as memory meanwhile.
let memWaitSeq = 0;   // only the newest look draws: two memorywait events close together leave one card
async function renderWaiting(box, src, name){
  if (typeof src.waiting !== 'function') return;   // a core without the queue
  const mine = ++memWaitSeq;
  let all = 0, turns = 0;
  try { all = await src.waiting(); turns = await src.waiting('chat'); } catch { all = 0; }
  if (mine !== memWaitSeq) return;
  for (const old of box.querySelectorAll('.mwait')) old.remove();
  if (!all || !box.isConnected) return;
  const w = document.createElement('div'); w.className = 'mcard mwait'; w.setAttribute('role', 'status');
  w.innerHTML = '<b></b><small></small>';
  w.querySelector('b').textContent = T('memory.wait.title', { name });
  w.querySelector('small').textContent = turns ? T('memory.wait.turns', { name, n: turns }) : T('memory.wait.other', { name, n: all });
  box.appendChild(w);
}
let memSourceSaid = '';
M.on((ev, d) => { if (ev === 'memorysource' && d && d.ok === false && memSourceSaid !== d.id){ memSourceSaid = d.id; toast(T('memory.source.off', { source: d.id })); } });
M.on(ev => { if (ev === 'memorywait' && current === 'memory' && M.memorySource && M.memorySource.outside && !document.querySelector('#mem textarea')) renderMemory(); });
if (M.memorySource && M.memorySource.own) M.memorySource.own.useSettings(() => settings);   // a core elsewhere may have none
function renderMemory(){
  const box = $('mem'), all = S.memory, q = $('memSearch').value.trim().toLowerCase();
  box.innerHTML = '';
  if (M.memorySource && M.memorySource.outside){ $('memTools').hidden = true; renderOutsideMemory(box); return; }
  renderFail(box);
  renderJob();   // 正在整理…, first, while the core works
  $('memTools').hidden = all.length < MEM_TOOLS_FROM && !q;
  for (const b of document.querySelectorAll('#memTools [data-sort]')) b.classList.toggle('on', b.dataset.sort === memSort);
  if (!all.length){ if (!memJob) { const e = document.createElement('div'); e.className = 'empty'; e.textContent = T('memory.empty'); box.appendChild(e); } return; }
  const frag = document.createDocumentFragment();
  if (q){
    const found = all.filter(m => String(m.text || '').toLowerCase().includes(q)).sort((a, b) => (!!b.pinned - !!a.pinned) || newest(a, b));
    const h = document.createElement('div'); h.className = 'hint'; h.textContent = found.length ? T('memory.found', { n: found.length }) : T('memory.found.none'); frag.appendChild(h);
    for (const it of found) frag.appendChild(memCard(it));
  } else {
    const groups = memGroups(all), many = all.length > MEM_OPEN_ALL;
    let first = true;
    for (const g of groups){
      // a long list: pinned, his latest summary and the first group open, the rest closed until she taps them
      const open = memOpen.has(g.key) ? memOpen.get(g.key) : (!many || g.key === 'pinned' || g.key === 'top' || first);
      if (g.key !== 'pinned' && g.key !== 'top') first = false;
      const h = document.createElement('button'); h.className = 'mgroup' + (open ? ' on' : ''); h.dataset.key = g.key;
      h.innerHTML = '<span></span><small></small>'; h.querySelector('span').textContent = g.label; h.querySelector('small').textContent = g.items.length;
      h.setAttribute('aria-expanded', open ? 'true' : 'false');
      h.onclick = () => { memOpen.set(g.key, !open); renderMemory(); };
      frag.appendChild(h);
      if (open) for (const it of g.items) frag.appendChild(memCard(it));
    }
    const h = document.createElement('div'); h.className = 'hint'; h.textContent = T('memory.hint'); frag.appendChild(h);
  }
  box.appendChild(frag);
}
let memTyping = null;
$('memSearch').addEventListener('input', () => { clearTimeout(memTyping); memTyping = setTimeout(renderMemory, 120); });
for (const b of document.querySelectorAll('#memTools [data-sort]')) b.onclick = () => {
  memSort = b.dataset.sort; memOpen.clear(); try { localStorage.setItem('modu-memory-sort', memSort); } catch {}
  renderMemory();
};
// whose words a memory is in. Only his and hers can be turned round (an imported one keeps its wording).
function whoChoice(voice){
  return `<div class="who"><button data-v="hers" class="${voice === 'hers' ? 'on' : ''}">${esc(T('memory.who.mine'))}</button><button data-v="his" class="${voice !== 'hers' ? 'on' : ''}">${esc(T('memory.who.his', { name: S.name || 'TA' }))}</button></div>`;
}
function editCard(c, it){
  if (c.querySelector('textarea')) return;
  const div = document.createElement('div'); div.className = c.className;
  const turnable = it.kind !== 'summary' && it.voice !== 'imported';
  div.innerHTML = `<textarea></textarea>${turnable ? whoChoice(it.voice) : ''}<div class="row"><button class="del">${esc(T('delete'))}</button><button class="pin">${esc(T(it.pinned ? 'memory.unpin' : 'memory.pin'))}</button><button class="cancel">${esc(T('cancel'))}</button><button class="ok">${esc(T('save'))}</button></div>`;
  div.querySelector('textarea').value = it.text; c.replaceWith(div);
  const ta = div.querySelector('textarea'); ta.focus(); ta.style.height = ta.scrollHeight + 'px';
  let voice = it.voice === 'hers' ? 'hers' : 'his';
  for (const b of div.querySelectorAll('.who button')) b.onclick = () => { voice = b.dataset.v; for (const x of div.querySelectorAll('.who button')) x.classList.toggle('on', x === b); };
  div.querySelector('.cancel').onclick = renderMemory;
  div.querySelector('.ok').onclick = async () => { const t = ta.value.trim(); if (!t) return; await M.editMemory(it, t, turnable ? { voice } : {}); renderMemory(); toast(T('memory.toast.saved')); };
  div.querySelector('.pin').onclick = async () => { const on = !it.pinned; await M.pinMemory(it, on); renderMemory(); toast(T(on ? 'memory.toast.pinned' : 'memory.toast.unpinned')); };
  div.querySelector('.del').onclick = async () => { await M.deleteMemory(it); renderMemory(); toast(T('memory.toast.deleted')); };
}
$('memPen').onclick = () => sheet(`<h3>${esc(T('memory.title'))}</h3><div class="opts"><button id="mAdd">${esc(T('memory.add'))}</button><button id="mDerive">${esc(T('memory.derive'))}</button>${M.memorySource && M.memorySource.own ? `<button id="mMeaning">${esc(T('memory.meaning'))}</button>` : ''}</div><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
  // she says whose words they are before it is saved: "我" is her, or "我" is him
  el.querySelector('#mAdd').onclick = () => sheet(`<h3>${esc(T('memory.add'))}</h3><textarea id="mText" rows="3"></textarea><p>${esc(T('memory.add.who'))}</p><div class="opts" id="mWho"><button data-v="hers">${esc(T('memory.add.who.mine'))}</button><button data-v="his">${esc(T('memory.add.who.his', { name: S.name || 'TA' }))}</button></div><button class="btn" id="mSave">${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el2 => {
    el2.querySelector('#mText').focus();
    let voice = '';
    for (const b of el2.querySelectorAll('#mWho button')) b.onclick = () => { voice = b.dataset.v; for (const x of el2.querySelectorAll('#mWho button')) x.classList.toggle('on', x === b); };
    el2.querySelector('#mSave').onclick = async () => {
      const t = $('mText').value.trim(); if (!t) return;
      if (!voice){ toast(T('memory.add.who.need')); return; }
      closeSheet(); await M.addMemory(t, 'fact', { voice }); renderMemory();
    };
  });
  el.querySelector('#mDerive').onclick = () => { closeSheet(); derive(); };
  // finding by meaning with her own key (off by default); the key stays with her other settings, in this browser
  const mm = el.querySelector('#mMeaning');
  if (mm) mm.onclick = () => { const m = settings.meaning || {}; sheet(`<h3>${esc(T('memory.meaning'))}</h3><p>${esc(T('memory.meaning.sub', { name: S.name || 'TA' }))}</p><input id="mmEnd" placeholder="${esc(T('memory.meaning.endpoint'))}"><input id="mmModel" placeholder="${esc(T('memory.meaning.model'))}"><input id="mmKey" type="password" autocomplete="off" placeholder="${esc(T('memory.meaning.key'))}"><button class="btn" id="mmOn"></button><button class="btn2" id="mmForget">${esc(T('memory.meaning.forget'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el3 => {
    $('mmEnd').value = m.endpoint || ''; $('mmModel').value = m.model || ''; $('mmKey').value = m.key || '';
    $('mmOn').textContent = T(m.on ? 'memory.meaning.off' : 'memory.meaning.on');
    $('mmOn').onclick = () => { settings.meaning = { on: !m.on, endpoint: $('mmEnd').value.trim(), model: $('mmModel').value.trim(), key: $('mmKey').value.trim() }; persist(); closeSheet(); toast(T('memory.meaning.saved')); };
    $('mmForget').onclick = async () => { await M.memorySource.own.forgetVectors(); closeSheet(); toast(T('memory.meaning.forgot')); };
  }); };
});
// 整理 is a job of the core (derive in the core, the event 'memoryjob'): it goes on while she is elsewhere,
// and 记忆 shows it at the top, 正在整理… with how far along it is, until it is done (not a toast that goes).
// The page knows the job only from the core's events, so a core running elsewhere works the same.
let memJob = null;
function renderJob(){
  const box = $('mem'), j = memJob;
  let card = box.querySelector('.mjob');
  if (!j) { if (card) card.remove(); return; }
  if (!card) { card = document.createElement('div'); card.className = 'mcard mjob'; card.setAttribute('role', 'status'); card.innerHTML = '<b></b><small></small><div class="mjob-bar"><i></i></div>'; box.prepend(card); }
  card.querySelector('b').textContent = T('memory.job.working');
  card.querySelector('small').textContent = j.total > 1 ? T('memory.job.progress', { done: j.done, total: j.total, n: j.found }) : T('memory.job.one');
  card.classList.toggle('parts', j.total > 1);
  card.querySelector('i').style.width = j.total > 1 ? Math.max(4, Math.round(j.done / j.total * 100)) + '%' : '';
}
// why the last 整理 came to nothing: a toast is gone before she can read it, so this stays at the top of 记忆, with 复制原文,
// until she closes it or taps 整理 again. Only here and only for him: nothing is saved.
let memFail = null;
function renderFail(box){
  if (!memFail || memFail.who !== M.currentId) return;
  const card = document.createElement('div'); card.className = 'mcard mfail'; card.setAttribute('role', 'alert');
  card.innerHTML = '<div class="opt why"></div><button class="btn2" type="button"></button>';
  showWhy(card.firstChild, memFail);
  card.lastChild.textContent = T('ok'); card.lastChild.onclick = () => { memFail = null; card.remove(); };
  box.prepend(card);
}
async function derive(){
  if (current !== 'memory') toast(T('memory.job.working'));
  if (memJob) return;   // the same job: never a second one
  const fail = (text, raw) => { memFail = { who: M.currentId, text, raw: raw || text }; };
  memFail = null; const was = document.querySelector('#mem .mfail'); if (was) was.remove();
  try {
    const items = await M.deriveMemory(settings);
    if (!items.length && items.unread) fail(T('memory.toast.unread'));
    toast(items.length ? T('memory.toast.done', { n: items.length }) : T(items.unread ? 'memory.toast.unread' : 'memory.toast.none'));
  }
  catch(e){ fail(T('memory.toast.failed') + errWords(e), rawOf(e, settings)); toast(T('memory.toast.failed') + e.message.slice(0, 30)); }
  finally { if (current === 'memory' && !document.querySelector('#mem textarea')) renderMemory(); }
}

