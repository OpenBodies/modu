

const HOW = { cai: 'import.caiapp.how', st: 'import.st.how' };
function pickSource(c){
  if (!c || !HOW[c.dataset.src]) return;
  for (const x of document.querySelectorAll('#s-import .src [data-src]')) x.setAttribute('aria-pressed', String(x === c));
  $('impHow').dataset.t = HOW[c.dataset.src]; $('impHow').textContent = T(HOW[c.dataset.src]);
}
document.querySelector('#s-import .src').addEventListener('click', e => pickSource(e.target.closest('[data-src]')));
document.querySelector('#s-import .src').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickSource(e.target.closest('[data-src]')); } });
let staged = null;
const drop = $('drop');
['dragenter','dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave','drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => takeFiles([...e.dataTransfer.files]));
$('files').onchange = e => { takeFiles([...e.target.files]); e.target.value = ''; };
let pending = [];



let taking = Promise.resolve();


let chosen = {}, pickOpen = false;
function takeFiles(files){ taking = taking.then(() => takeNow(files)).catch(e => console.error(e)); return taking; }
async function takeNow(files){
  if (!files.length) return;
  if (!pending.length){ delete chosen.opening; delete chosen.as; openSeen = ''; }   
  const before = staged && staged.card && !staged.caiApp ? staged.card : null, names = new Set(files.map(f => f.name));
  for (const f of files){ pending = pending.filter(p => p.f.name !== f.name); pending.push({ kind: 'file:' + f.name, f }); }
  await restage();
  
  const p = staged && staged.report && staged.report.pick;
  const other = before && p && (p.cards || []).some(c => names.has(c.file) && c.name !== before.name);
  if (other){ pending = pending.filter(q => names.has(q.f.name)); chosen = {}; await restage(); if (staged) note(T('import.fresh')); }
}


const PICTURE_ONLY = new Set(['no-card', 'photo']);
async function restage(){
  note(''); offerBackup(null);
  const was = staged && staged.caiApp && staged.caiApp.choice;
  try {
    for (const k of Object.keys(chosen)) if (k !== 'opening' && k !== 'as' && !pending.some(p => p.f.name === chosen[k])) delete chosen[k];
    staged = await M.stageImport(pending.map(p => p.f), { pick: chosen });
    
    { const mine = pending.find(p => p.kind.startsWith('new:')); if (mine && staged.card && staged.report && staged.report.card && !staged.caiApp && staged.card.name === JSON.parse(await mine.f.text()).data.name){ staged.made = true; staged.source = 'Modu'; } }
    
    if (staged.caiApp && was) staged = await M.chooseCaiChat(staged, was);
    
    if (staged.report && staged.report.loose) note(T('import.addon.nobody'), true);
    const bk = ((staged.report && staged.report.failed) || []).find(x => x.why === 'backup');
    if (bk) offerBackup((pending.find(p => p.f.name === bk.file) || {}).f);
    showStaged(); applyWords();
  }
  catch(e){
    const list = e.failed || [{ file: e.file, why: e.code }];
    const bk = list.find(x => x.why === 'backup');
    const f = bk && (pending.find(p => p.f.name === bk.file) || {}).f;
    
    const pics = new Set(e.pictures || []);
    const keep = pending.filter(p => pics.has(p.f.name) || list.some(x => x.file === p.f.name && x.why === 'no-card'));
    staged = null; pending = keep; showStaged();
    if (keep.length && list.every(x => PICTURE_ONLY.has(x.why))) { $('dropSub').textContent = T('import.drop.picture.ok'); note(T('import.picture.only')); }
    else { note(whyText(e), true); if (keep.length) $('dropSub').textContent = T('import.drop.picture.ok'); }
    offerBackup(f);
  }
}

const whyKey = code => 'import.why.' + String(code || '').replace(/-/g, '.');
function whyText(e){
  const list = e.failed && e.failed.length ? e.failed : e.code && WORDS[whyKey(e.code)] ? [{ file: e.file || '', why: e.code }] : null;
  return list ? list.map(x => x.said || T(whyKey(x.why), { file: x.file, max: x.max || 50 }) + doText(x.why)).concat(lateLines(e.kindLate)).join('\n') : T('import.error.read') + plainError(e);
}

const plainError = e => /[\u4e00-\u9fff]/.test(String(e && e.message || '')) ? e.message : T('import.error.plain');


let backupFile = null;
function offerBackup(f){ backupFile = f || null; $('impBackup').hidden = !backupFile; }
$('impBackup').onclick = () => {
  if (!backupFile || starting) return;
  if (DEMO) { toast(T('settings.import.demo')); return; }
  const t = new DataTransfer(); t.items.add(backupFile);
  $('importFile').files = t.files; $('importFile').dispatchEvent(new Event('change'));
  staged = null; pending = []; offerBackup(null); note(''); showStaged();
};
function note(t, err){ $('impNote').textContent = t; $('impNote').classList.toggle('err', !!err); $('impDiag').hidden = true; }

const failLine = e => (M.saveFailure ? M.saveFailure(e) : String(e && e.name || ''));   
function copyLine(t){
  const told = () => toast(T('diag.copied'));
  try { navigator.clipboard.writeText(t).then(told, () => toast(T('diag.hold'))); } catch { toast(T('diag.hold')); }
}
$('impDiag').querySelector('button').onclick = () => copyLine($('impDiag').querySelector('span').textContent);
function showDiag(e){ const t = failLine(e); $('impDiag').querySelector('span').textContent = t; $('impDiag').hidden = !t; }

function problem(title, text, line, o = {}){
  (o.later ? sheetLater : sheet)(`<h3></h3><p></p>${line ? `<div class="diag"><span></span></div><button class="btn2" id="pbCopy">${esc(T('diag.copy'))}</button>` : ''}${o.remove ? `<button class="btn2" id="pbRemove">${esc(T('chats.delete'))}</button>` : ''}<button class="btn" data-close>${esc(T('ok'))}</button>`, el => {
    el.querySelector('h3').textContent = title; el.querySelector('p').textContent = text;
    if (line){ el.querySelector('.diag span').textContent = line; el.querySelector('#pbCopy').onclick = () => copyLine(line); }
    if (o.remove) el.querySelector('#pbRemove').onclick = () => { closeSheet(); setTimeout(o.remove, 300); };
  });
}


function cannotOpen(c, e){
  const why = /[\u4e00-\u9fff]/.test(e && e.message || '') ? e.message.replace('\u8fd9\u4e2a\u6587\u4ef6\u5939', '\u8fd9\u4e2a\u8054\u7cfb\u4eba') : T('import.toast.notopened');
  problem(T('open.fail.title', { name: c.name }), why, e && e.code !== 'files-missing' && e.code !== 'card-missing' ? failLine(e) : '', e && (e.code === 'files-missing' || e.code === 'card-missing') ? { remove: () => deleteSheet(c) } : {});
}
function showStaged(){
  const cai = staged && staged.caiApp;
  const has = !!(staged && (staged.card || staged.msgs.length || cai));
  const gotCard = staged && staged.card, gotChat = staged && staged.msgs.length;
  drop.classList.toggle('got', !!has);
  $('dropMain').textContent = has && !(gotCard && gotChat) ? T('import.drop.more') : T('import.drop');
  const gotMem = staged && staged.memory && staged.memory.length;
  const gotLore = staged && staged.report && staged.report.lore && staged.report.lore.length;
  const gotPic = staged && (staged.image || (cai && cai.pictures.length));
  $('dropSub').textContent = cai ? [T(cai.chats.length ? 'import.drop.caiapp.ok' : 'import.drop.caiapp.chat')].concat(gotPic ? [T('import.drop.picture.ok')] : []).join(' · ')
    : has ? [T(gotCard ? 'import.drop.card.ok' : 'import.drop.card'), T(gotChat ? 'import.drop.chat.ok' : 'import.drop.chat')].concat(gotLore ? [T('import.drop.lore.ok')] : [], gotMem ? [T('import.drop.memory.ok')] : []).join(' · ')
    : [T('import.drop.both')].concat(gotPic ? [T('import.drop.picture.ok')] : []).join(' · ');
  renderCaiPick(); renderPronPick(); renderManyPick(); renderOpenPick(); renderAsPick(); $('impName').hidden = true;
  $('start').textContent = T(starting ? 'import.saving' : 'import.start');   
  $('impName').placeholder = T('import.name.type');
  
  const items = (staged && staged.report && staged.report.items) || [];
  if (!has && items.length && !(staged && staged.addOn)){
    $('dropSub').textContent = items.map(x => x.title || x.file).join(' · ');
    $('card').hidden = false; $('start').hidden = false; $('caiSwap').hidden = true;
    if (!starting) $('start').textContent = items[0].button || T('import.items.go');
    $('cardName').textContent = items.length === 1 ? (items[0].title || items[0].file) : T('import.items.n', { n: items.length });
    $('cardFrom').textContent = '';
    $('cardCount').textContent = itemLines(items).concat(failedLines(staged.report)).join('\n');
    $('cardAv').style.backgroundImage = '';
    return;
  }
  
  const addOn = !has && staged && staged.addOn;
  if (addOn){
    $('dropSub').textContent = T('import.drop.addon', { name: S.name });
    $('card').hidden = false; $('start').hidden = false; $('caiSwap').hidden = true;
    $('start').textContent = T('import.addon.go', { name: S.name });
    $('cardName').textContent = S.name; $('cardFrom').textContent = '';
    $('cardCount').textContent = folderLines(staged.report.addOn, false).join('\n');
    $('cardAv').style.backgroundImage = S.avatarURL ? `url("${S.avatarURL}")` : '';
    return;
  }
  if (!has && staged && staged.report && (staged.report.unknown || []).length) note(T('import.unknown.only', { names: staged.report.unknown.join('、') }), true);
  
  if (!has && staged && (gotMem || gotLore)){
    $('dropSub').textContent = [gotLore ? T('import.drop.lore.ok') : '', gotMem ? T('import.card.memory', { n: staged.memory.length }) : ''].filter(Boolean).join(' · ');
    note([T(S.name && S.card ? 'import.memory.alone.open' : 'import.memory.alone', { name: S.name })].concat(failedLines(staged.report)).join('\n'));
  } else if (!has && staged && staged.report && (staged.report.failed || []).length) note(failedLines(staged.report).join('\n'), true);
  else if (!has && staged && staged.image) note(T('import.picture.only'));   
  
  const noName = has && !cai && !staged.name;
  $('impName').hidden = !noName; if (!noName) $('impName').value = '';
  const ready = has && !(cai && cai.needs.length) && !(noName && !$('impName').value.trim());
  $('card').hidden = !(has && (!cai || gotChat || gotCard)); $('start').hidden = !ready;
  $('caiSwap').hidden = !(cai && gotChat);
  
  if (cai && $('card').hidden && failedLines(staged.report).length) note(failedLines(staged.report).join('\n'), true);
  if ($('card').hidden){ $('cardName').textContent = $('cardCount').textContent = $('cardFrom').textContent = ''; return; }   
  $('cardName').textContent = staged.name || $('impName').value.trim() || T('import.card.noname');
  $('cardCount').textContent = receipt(staged).join('\n');
  $('cardFrom').textContent = staged.sample ? T('import.card.from.sample') : staged.persona ? T('import.card.from.persona', { file: staged.persona.file }) : staged.made ? T('import.card.from.new') : T('import.card.from', { source: staged.source });
  $('cardAv').style.backgroundImage = staged.image ? `url("${URL.createObjectURL(staged.image)}")` : '';
}

function longDay(ms, year){ const d = new Date(ms); return (year === false ? '' : d.getFullYear() + '年') + `${d.getMonth() + 1}月${d.getDate()}日`; }
function receipt(st){
  const r = st.report || {}, out = [];
  if (r.card) out.push(T('import.card.card'));
  
  if (r.card && Array.isArray(r.used)){
    const parts = r.used.filter(k => k !== 'first_mes' || !r.openings).map(k => T('import.part.' + k.replace(/_/g, '.')));
    if (r.cardLore) parts.push(T('import.part.lore', { n: r.cardLore }));
    if (parts.length) out.push(T('import.used', { parts: parts.join('、') }));
    if (!r.used.includes('description') && !r.used.includes('personality') && !r.cardLore) out.push(T('import.used.nopersona'));
  }
  if (r.openings){ const k = r.openings.list.findIndex(o => o.i === r.openings.taken); out.push(T('import.openings.line', { n: r.openings.n, k: k + 1 })); }
  const c = r.chat;
  if (c){
    let line = T('import.card.chat', { n: c.msgs });
    if (c.first && c.last) line += T('import.card.range', { from: longDay(c.first), to: longDay(c.last, new Date(c.first).getFullYear() !== new Date(c.last).getFullYear()) });
    out.push(line);
    const why = [];
    if (c.skipped && c.skipped.broken) why.push(T('import.skip.broken', { n: c.skipped.broken }));
    if (c.skipped && c.skipped.notMessage) why.push(T('import.skip.notmessage', { n: c.skipped.notMessage }));
    if (why.length) out.push(T('import.card.skipped', { n: (c.skipped.broken || 0) + (c.skipped.notMessage || 0), why: why.join('，') }));
    if (c.undated) out.push(T('import.card.undated', { n: c.undated }));
    if (c.future) out.push(T('import.card.future', { n: c.future }));
  } else if (st.msgs.length) out.push(T('import.card.chat', { n: st.msgs.length }));
  if (r.mismatch) out.push(T('import.mismatch.line', { chat: r.mismatch.chat, card: r.mismatch.card }));
  for (const b of r.lore || []) out.push(T('import.card.lore', { name: b.name, n: b.entries }));
  const mem = r.memory || { n: (st.memory || []).length, dated: 0 };
  if (mem.n) out.push(T('import.card.memory', { n: mem.n }) + (mem.dated ? T('import.card.memory.dated', { n: mem.dated }) : ''));
  
  if (r.caiApp && r.caiApp.guessed) out.push(T(r.caiApp.swapped ? 'import.caiapp.swapped' : 'import.caiapp.guess'));
  if (r.caiApp && r.caiApp.user) out.push(T('import.caiapp.user'));
  
  out.push(...folderLines(r.folderParts, true));
  if (r.stateBad) out.push(T('import.state.bad', { n: r.stateBad }));
  
  
  
  const u0 = r.unused, u = u0 && r.openings && u0.greetings ? Object.assign({}, u0, { greetings: 0, none: !(u0.script || u0.mvu || u0.html || u0.link || u0.sampling || u0.notes) }) : u0, unknown = r.unknown || [];
  if ((u && !u.none) || unknown.length){
    out.push(T('import.unused.title') + '：');
    if (u && u.script) out.push(T('import.unused.script', { n: u.script }));
    if (u && u.mvu) out.push(T('import.unused.mvu', { n: u.mvu }));
    if (u && u.html) out.push(T('import.unused.html', { n: u.html }));
    if (u && u.link) out.push(T('import.unused.link', { n: u.link }));
    if (u && u.sampling) out.push(T('import.unused.sampling'));
    if (u && u.notes) out.push(T('import.unused.notes'));
    if (u && u.greetings) out.push(T('import.unused.greetings', { n: u.greetings }));
    if (unknown.length) out.push(T('import.unused.files', { names: unknown.join('、') }));
    if (r.depthPrompt) out.push(T('import.unused.depth'));
  } else if (r.depthPrompt) out.push(T('import.unused.title') + '：', T('import.unused.depth'));   
  else if (u && u.none) out.push(T('import.unused.none'));
  
  if (r.photo) out.push(T('import.photo.nocard'));
  out.push(...itemLines(r.items), ...lateLines(r.kindLate));
  out.push(...failedLines(r));
  return out;
}


const lateLines = late => (late || []).map(x => T('import.kind.late', { file: x.file }));
const itemLines = items => [].concat(...(items || []).map(x => [x.title || x.file].concat(x.lines || [])));


const failedLines = r => ((r && r.failed) || []).map(x => x.said || T(whyKey(x.why), { file: x.file, max: x.max || 50 }) + doText(x.why));
const doText = code => { const k = 'import.do.' + String(code || '').replace(/-/g, '.'); return k in WORDS ? T(k) : ''; };

async function applyKinds(st){
  if (!(st && st.items && st.items.length) || typeof M.stageImport.apply !== 'function') return [];   
  const res = await M.stageImport.apply(st);
  return res.map(x => x.ok ? (x.lines && x.lines.length ? x.lines.join('，') : T('import.items.done', { file: x.file })) : (x.said || T('import.items.failed', { file: x.file })));
}


function renderManyPick(){
  const p = staged && staged.report && staged.report.pick, box = $('manyBtns');
  $('manyPick').hidden = !p; box.innerHTML = ''; if (!p) return;
  const cards = p.cards || [], chats = p.chats || [], kind = cards.length ? 'card' : 'chat';
  const taken = p.taken || (cards[0] || chats[0] || {}).file;
  const done = chosen[kind] === taken && !pickOpen;
  $('manyAsk').textContent = T(done ? 'import.pick.' + kind + '.done' : 'import.pick.' + kind);
  const list = cards.length ? cards.map(c => ({ file: c.file, b: c.name || c.file, s: c.file })) : chats.map(c => ({ file: c.file, b: c.file, s: T('import.pick.chat.n', { n: c.msgs }) }));
  for (const x of done ? list.filter(y => y.file === taken) : list){
    const b = document.createElement('button'); b.className = 'pick' + (x.file === taken ? ' on' : ''); b.dataset.file = x.file;
    b.innerHTML = '<b></b><small></small>'; b.querySelector('b').textContent = x.b; b.querySelector('small').textContent = x.s;
    b.onclick = () => { if (done) return; pickOpen = false; chosen = Object.assign({}, chosen, { [kind]: x.file }); if (kind === 'card') delete chosen.opening; if (x.file === taken) { renderManyPick(); return; } taking = taking.then(restage).catch(() => {}); };
    box.appendChild(b);
  }
  if (done){
    const b = document.createElement('button'); b.className = 'pick'; b.id = 'manyAgain'; b.textContent = T('import.pick.again');
    b.onclick = () => { pickOpen = true; renderManyPick(); };
    box.appendChild(b);
  }
}


function openPickBox(){
  let b = $('openPick'); if (b) return b;
  b = document.createElement('div'); b.className = 'caipick openpick'; b.id = 'openPick'; b.hidden = true;
  b.innerHTML = '<div class="gtitle" id="openAsk"></div><div class="picks" id="openBtns"></div><div class="note" id="openFoot"></div>';
  $('pronPick').before(b); return b;   
}


function scrollOwn(el){
  try {
    let sc = el.parentElement;
    while (sc && sc.id !== 's-import' && !(/(auto|scroll)/.test(getComputedStyle(sc).overflowY) && sc.scrollHeight > sc.clientHeight)) sc = sc.parentElement;
    if (!sc || !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) return;
    sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8;
  } catch {}
}
let openSeen = '';   

const openingText = (t, name) => String(t || '').replace(/\{\{char\}\}/gi, name || 'TA').replace(/\{\{user\}\}/gi, T('import.open.you')).replace(/[*_]+/g, '').replace(/\s+/g, ' ').trim();
function renderOpenPick(){
  const p = staged && !staged.caiApp && staged.report && staged.report.openings;
  const box = p ? openPickBox() : $('openPick'); if (!box) return;
  box.hidden = !p; const btns = $('openBtns'); btns.innerHTML = ''; if (!p) return;
  $('openAsk').textContent = T('import.open.ask', { n: p.n });
  $('openFoot').textContent = T('import.open.foot');
  p.list.forEach((o, k) => {
    const b = document.createElement('button'); b.className = 'pick' + (o.i === p.taken ? ' on' : ''); b.dataset.opening = o.i;
    b.setAttribute('aria-pressed', String(o.i === p.taken));
    
    const t = openingText(o.text, staged.name);
    b.innerHTML = '<b></b>'; b.querySelector('b').textContent = T('import.open.n', { n: k + 1 }) + '  ' + (t.length > 60 ? t.slice(0, 60) + '…' : t);
    b.title = t;
    b.onclick = () => {
      if (o.i === p.taken || starting) return;
      
      const pron = staged && staged.pronoun && staged.pronoun.from === 'her' ? staged.pronoun.pronouns : '';
      chosen = Object.assign({}, chosen, { opening: o.i });
      taking = taking.then(restage).then(() => { if (pron && staged){ staged = M.answerPronoun(staged, pron); showStaged(); applyWords(); } }).catch(e => console.error(e));
    };
    btns.appendChild(b);
  });
  
  const key = (staged.report.pick && staged.report.pick.taken) || staged.name || '?';
  if (openSeen !== key){ openSeen = key; requestAnimationFrame(() => scrollOwn(box)); }
}

function renderAsPick(){
  const list = (staged && staged.report && staged.report.asText) || [];
  let box = $('impAs');
  if (!list.length){ if (box) box.hidden = true; return; }
  if (!box){ box = document.createElement('div'); box.id = 'impAs'; (($('openPick') || $('manyPick'))).after(box); }
  box.hidden = false; box.innerHTML = '';
  for (const a of list){   
    const b = document.createElement('button'); b.className = 'link'; b.dataset.file = a.file;
    const other = a.as === 'persona' ? 'memory' : 'persona';
    b.textContent = T('import.as.' + other, { file: a.file });
    b.onclick = () => { if (starting) return; chosen = Object.assign({}, chosen, { as: Object.assign({}, chosen.as, { [a.file]: other }) }); taking = taking.then(restage).catch(e => console.error(e)); };
    box.appendChild(b);
  }
}
$('impName').addEventListener('input', () => { if (!staged) return; $('start').hidden = !$('impName').value.trim(); $('cardName').textContent = $('impName').value.trim() || T('import.card.noname'); });


function folderLines(parts, withCard){
  
  
  const PW = { 'he/him': 'he', 'she/her': 'she', 'they/them': 'they' };
  return (parts || []).filter(p => !(withCard && p.kind === 'lore')).map(p => T('import.folder.' + p.kind + (!withCard && p.kind === 'preset' ? '.mine' : ''), { file: p.file, n: p.n, p: p.pronouns ? T('import.pronoun.' + PW[p.pronouns]) : '' }) +
    (p.kind === 'params' && p.state ? T('import.folder.params.state', { n: p.state }) : '') + (p.kind === 'params' && p.bad ? T('import.folder.params.bad', { n: p.bad }) : ''));
}

function renderPronPick(){
  const p = staged && staged.report && staged.report.pronoun;
  $('pronPick').hidden = !(p && p.ask); if ($('pronPick').hidden) return;
  $('pronAsk').textContent = T('import.pronoun.ask', { name: staged.name || 'TA' });
  $('pronFoot').textContent = T('import.pronoun.foot', { name: staged.name || 'TA' });   
  const box = $('pronBtns'); box.innerHTML = '';
  for (const [v, w] of [['he/him', 'import.pronoun.he'], ['she/her', 'import.pronoun.she'], ['they/them', 'import.pronoun.they']]){
    const b = document.createElement('button'); b.className = 'pick' + (staged.pronoun && staged.pronoun.from === 'her' && staged.pronoun.pronouns === v ? ' on' : ''); b.dataset.pronoun = v;
    b.textContent = T(w); b.onclick = () => { staged = M.answerPronoun(staged, v); showStaged(); applyWords(); };   
    box.appendChild(b);
  }
}

function chatSpan(c){
  if (!c.first) return T('import.caiapp.chat.undated', { n: c.n });
  const y = new Date(c.first).getFullYear() !== new Date(c.last).getFullYear();
  return longDay(c.first) === longDay(c.last) ? T('import.caiapp.chat.one', { n: c.n, from: longDay(c.first) }) : T('import.caiapp.chat.row', { n: c.n, from: longDay(c.first), to: longDay(c.last, y) });
}
async function chooseCai(choice){
  if (!staged || !staged.caiApp) return;
  try { staged = await M.chooseCaiChat(staged, choice); note(''); showStaged(); }
  catch(e){ note(T('import.error.read') + plainError(e), true); }
}
function renderCaiPick(){
  const cai = staged && staged.caiApp;
  $('caiPick').hidden = !cai; if (!cai) return;
  const ch = cai.choice || {};
  const chats = $('caiChats'); chats.innerHTML = '';
  $('caiChatsT').hidden = !cai.chats.length;
  for (const c of cai.chats){
    const b = document.createElement('button'); b.className = 'pick' + (String(ch.chat) === String(c.id) ? ' on' : ''); b.dataset.chat = c.id;
    b.innerHTML = '<b></b><small></small>'; b.querySelector('b').textContent = c.firstLine || '…'; b.querySelector('small').textContent = chatSpan(c);
    b.onclick = () => chooseCai({ chat: c.id });
    chats.appendChild(b);
  }
  const who = $('caiWho'); who.innerHTML = '';
  cai.characters.forEach((c, i) => {
    const b = document.createElement('button'); b.className = 'pick' + (ch.character === i ? ' on' : ''); b.dataset.character = i;
    b.textContent = c.name; b.onclick = () => { $('caiName').value = ''; chooseCai({ character: i }); };
    who.appendChild(b);
  });
  who.hidden = !cai.characters.length;
  if (document.activeElement !== $('caiName')) $('caiName').value = ch.character == null ? (ch.name || '') : '';
  const pics = $('caiPics'); pics.innerHTML = '';
  $('caiPicsT').hidden = pics.hidden = cai.pictures.length < 2;
  if (cai.pictures.length > 1) cai.pictures.forEach((n, i) => {
    const b = document.createElement('button'); b.className = 'pthumb' + (ch.picture === i ? ' on' : ''); b.dataset.picture = i; b.setAttribute('aria-label', n);
    if (ch.picture === i && staged.image) b.style.backgroundImage = `url("${URL.createObjectURL(staged.image)}")`;
    b.onclick = () => chooseCai({ picture: i });
    pics.appendChild(b);
  });
}
let caiTyping = null;
$('caiName').addEventListener('input', () => { clearTimeout(caiTyping); caiTyping = setTimeout(() => chooseCai({ name: $('caiName').value }), 300); });
$('caiName').addEventListener('change', () => { clearTimeout(caiTyping); chooseCai({ name: $('caiName').value }); });
$('caiSwap').onclick = () => chooseCai({ swap: !(staged && staged.caiApp && staged.caiApp.choice.swap) });
let starting = false, movingName = '';   

function moving(on){ const b = $('start'); b.disabled = on; if (on) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); if (on) b.textContent = T('import.saving'); }
$('start').onclick = () => startImport();


function askMismatch(mm, o){
  sheet(`<h3></h3><p></p><button class="btn" id="mmBoth"></button><button class="btn2" id="mmCard">${esc(T('import.mismatch.card'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('h3').textContent = T('import.mismatch.title', { chat: mm.chat, card: mm.card });
    el.querySelector('p').textContent = T('import.mismatch.text', { chat: mm.chat, card: mm.card });
    el.querySelector('#mmBoth').textContent = T('import.mismatch.both');
    el.querySelector('#mmBoth').onclick = () => { closeSheet(); startImport(Object.assign({}, o, { joined: true })); };
    el.querySelector('#mmCard').onclick = () => {
      closeSheet();
      const chats = new Set([mm.file].concat(((staged && staged.report && staged.report.pick && staged.report.pick.chats) || []).map(c => c.file)));
      pending = pending.filter(q => !chats.has(q.f.name)); delete chosen.chat;
      taking = taking.then(restage).then(() => startImport(Object.assign({}, o, { joined: true }))).catch(e => console.error(e));
    };
  });
}


let twinAsking = false;   
async function askTwin(twin, o = {}){
  if (twinAsking) return;
  
  
  let edits = false;
  twinAsking = true;
  try { edits = 'cardLayer' in M ? await M.cardLayer.has(twin.id) : false; } catch { edits = null; } finally { twinAsking = false; }
  
  sheet(`<h3></h3><p></p><button class="btn" id="twinBoth">${esc(T('import.twin.both'))}</button><button class="btn2" id="twinNew" data-danger>${esc(T('import.twin.replace'))}</button><button class="btn2" id="twinCancel" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('h3').textContent = T('import.twin.title', { name: twin.name });
    
    const onDisk = twin.where === 'folder';
    el.querySelector('p').textContent = T(onDisk ? 'import.twin.text.folder' : 'import.twin.text', { name: twin.name });
    
    const same = M.contacts.filter(c => c.name === twin.name).length, said = twin.last ? preview(twin.last).split('\n').pop() : '';
    const who = document.createElement('p'); who.dataset.twinGoes = '';
    who.textContent = [T(same > 1 ? 'import.twin.goes.many' : 'import.twin.goes', { n: same }), twin.lastAt ? stampText(new Date(twin.lastAt)) : '', said].filter(Boolean).join(' · ');
    el.querySelector('p').after(who);
    if (edits !== false){ const e = document.createElement('p'); e.dataset.twinEdits = ''; e.textContent = T(edits === null ? 'import.twin.edits.maybe' : onDisk ? 'import.twin.edits.folder' : 'import.twin.edits', { name: twin.name }); who.after(e); }
    el.querySelector('#twinNew').textContent = T(onDisk ? 'import.twin.replace.folder' : 'import.twin.replace');
    el.querySelector('#twinNew').onclick = () => { closeSheet(); startImport(Object.assign({}, o, { replace: twin })); };
    el.querySelector('#twinBoth').onclick = () => { closeSheet(); startImport(Object.assign({}, o, { both: true })); };
  });
}
async function startImport(o = {}){
  if (!staged || starting) return;
  if (!staged.name && $('impName').value.trim()) staged = Object.assign({}, staged, { name: $('impName').value.trim() });
  const addOn = !staged.card && !staged.msgs.length && staged.addOn;
  
  if (!addOn && !staged.card && !staged.msgs.length && !staged.caiApp && staged.items && staged.items.length){
    starting = true; moving(true);
    const mine = staged;
    try {
      const said = await applyKinds(mine);
      if (staged === mine){ staged = null; pending = []; }
      moving(false); showStaged(); note(said.join('\n'));
    } finally { starting = false; moving(false); if (staged) showStaged(); }
    return;
  }
  const mm = !addOn && !o.joined && staged.report && staged.report.mismatch;
  if (mm) { askMismatch(mm, o); return; }
  const twin = !addOn && !DEMO && !o.replace && !o.both && M.contacts.find(c => c.name === staged.name);
  if (twin) { askTwin(twin, o); return; }
  starting = true; moving(true);
  
  
  const slow = setTimeout(() => { if (starting) note(T('import.saving.slow')); }, SLOW_SAVE_MS);
  const mine = staged, name = staged.name; movingName = name;
  try {
    
    if (addOn){
      await M.addBesideCard(mine);
      if (staged === mine){ staged = null; pending = []; } moving(false); showStaged(); toast(T('import.addon.done', { name: S.name })); go('chat');
      return;
    }
    const firstBefore = DEMO ? null : await M.firstCompanion();
    
    
    const remove = o.replace ? [{ id: o.replace.id }] : [];
    if (DEMO) await M.loadStaged(mine);
    else if (PICK){
      toast(T('import.toast.pick'));
      const root = await window.showDirectoryPicker({ mode:'readwrite', id:'modu' });
      await M.saveImport(mine, root, { remove });
    } else await M.saveImport(mine, M.phoneRoot(), { remove });
    
    if (mine.items && mine.items.length) applyKinds(mine).then(said => { if (said.length) toast(said.join('\n')); }, e => console.error(e));
    for (const x of remove) if (!M.contacts.some(c => c.id === x.id)) D.forget(x.id);
    
    if (!DEMO) Promise.resolve().then(() => M.calibrate()).catch(() => {});
    
    if (staged === mine){ staged = null; pending = []; }
    moving(false); showStaged();
    
    if (current === 'import' && !staged) go('chat'); else toast(T('import.saved.away', { name }));
    
    if (firstBefore && firstBefore.used && firstBefore.id !== M.currentId && !(o.replace && o.replace.id === firstBefore.id)){
      const c = M.contacts.find(x => x.id === firstBefore.id); if (c) deleteSheet(c, { first: true });
    }
  } catch(e){ if (e.name !== 'AbortError'){ note(T('import.error.save') + plainError(e), true); showDiag(e); } }
  finally { clearTimeout(slow); if ($('impNote').textContent === T('import.saving.slow')) note(''); starting = false; moving(false); if (staged) showStaged(); }
}
const SLOW_SAVE_MS = 15000;
$('openOld').hidden = !PICK;
$('openOld').onclick = async () => {
  if (!PICK) { toast(T('import.toast.noopen')); return; }
  try { await M.loadFromDir(await window.showDirectoryPicker({ mode:'readwrite', id:'modu' })); go('home'); }
  catch(e){ if (e.name !== 'AbortError') note(plainError(e), true); }
};
$('appMove').onclick = () => openImport();

