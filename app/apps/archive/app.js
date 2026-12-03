// 档案 (archive): what Modu holds about him, on view, read-only: the author's note first, who he is, his openings,
// the 世界书 (titles and keys; an entry's words only when she taps it), what else came with him, and every card on
// file. Nothing here writes in his folder: card.json and every file beside it stay as they came.
// The one thing she writes here is her own persona note, a record on HER phone (myRecords), written with a header:
//   persona/<id>.json = { v, id, text (≤ 1500), for: 'all' | [contact id], name?, writer: 'her', rev, at }
//   id 'all' is her note for everyone; id 'c-<contact id>' is the note only for him (name: his name when she wrote it).
// Each note is edited as itself: saving one never removes or overwrites the other. A contact id is this browser's own,
// so after a restore on another phone, or after he is removed and brought in again, his note has no one to point at:
// it is shown here as a note with no owner, and she gives it to him, to everyone, or deletes it.
// The note his prompt reads: his own, else hers for all (the core's personaNote() when the core has it; the same rule
// here until then). The 世界书 comes only through the core's loreBooks(). A card's declared state and its unlock rules are never shown.
(function(){
'use strict';
const TYPE = 'persona', MAX = 1500, ALL = 'all';
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const str = v => typeof v === 'string' ? v : '';
const noteId = cid => 'c-' + String(cid || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
const claims = (r, cid) => !!(r && cid && Array.isArray(r.for) && r.for.includes(cid));
const hasText = r => !!(r && str(r.text).trim());
const TIMES = ['morning', 'noon', 'afternoon', 'evening', 'night'];

async function allNotes(core){ try { return ((await core.myRecords.list(TYPE)) || []).filter(hasText); } catch { return []; } }
// the note his prompt reads: the core's own rule when it has one, else his own (the newest that claims him), else hers for all
async function noteFor(core, cid){
  if (typeof core.personaNote === 'function'){
    // the core's cache of her notes refills after each write: wait for it (a core without personaRead goes straight on)
    try { await core.personaRead; } catch {}
    const r = core.personaNote(cid);
    return typeof r === 'string' ? (r.trim() ? { text: r.trim() } : null) : r && hasText(r) ? r : null;
  }
  const list = await allNotes(core), his = list.filter(r => claims(r, cid)).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
  return his || list.find(r => r.id === ALL) || null;
}
const write = (core, rec) => core.myRecords.commit(TYPE, rec, { writer: 'her', app: 'archive' }).then(r => { if (!r || !r.ok) throw new Error('lost a race'); return r.record; });
// the 世界书 Modu reads for him, only through the core (loreBooks: title, keys, words of each entry that is on; never an
// entry's extensions, where the unlock rules and state keys are). A core without it: nothing to list.
function books(core){
  if (typeof core.loreBooks !== 'function') return [];
  try { return (core.loreBooks() || []).filter(b => b && Array.isArray(b.entries) && b.entries.length); } catch { return []; }
}
// his openings: first_mes and alternate_greetings (the one in use marked), then his lines for a time of day
const fillName = (core, s) => s.replace(/\{\{char\}\}/gi, core.store.name || '').replace(/\{\{user\}\}/gi, (core.store.meta && core.store.meta.user_name) || 'You');
function openings(core){
  const c = core.store.card || {}, x = (c.extensions && c.extensions.modu) || {};
  let cur = '';
  try { const now = (core.chapters && core.chapters.list ? core.chapters.list() : []).find(o => o.current); if (now) cur = now.text; } catch {}
  const list = [c.first_mes].concat(Array.isArray(c.alternate_greetings) ? c.alternate_greetings : []).map(str).filter(t => t.trim()).map(text => ({ text, current: !!cur && text === cur }));
  const g = x.greetings && typeof x.greetings === 'object' && !Array.isArray(x.greetings) ? x.greetings : {};
  // with none of those in use (a chat that began with a line for its time of day), his first line says which
  if (!list.some(o => o.current)){ const first = ((core.store.msgs || []).find(m => m && !m.is_user) || {}).mes; if (first) cur = first; }
  const timed = TIMES.filter(k => str(g[k]).trim()).map(k => ({ text: str(g[k]), time: k, current: !!cur && (str(g[k]) === cur || fillName(core, str(g[k])) === cur) }));
  return { list, timed };
}

ModuApps.register({
  id: 'archive', version: '0.1', icon: 'i-archive', title: 'app.archive', status: 'ready', css: true,
  icons: { 'i-archive': '<path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2h8A1.5 1.5 0 0 1 20.5 9v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M8 12.5h8M8 15.5h5"/>' },
  scope: 'contact', his: false,
  records: [], myRecords: [TYPE],
  // what it writes, held to it by a static check: her persona note on her phone, nothing else
  writes: { records: [], mine: ['persona'], events: {}, chat: 'none' },
  api: { noteFor: cid => noteFor(window.ModuCore, cid) },   // → Promise<record | null>, the note his prompt reads
  mount(el, ctx){
    const T = ctx.T, core = ctx.core;
    const who = ctx.contact, cid = who ? who.id : (core.currentId || '');
    const chip = () => (ctx.withChip ? ctx.withChip() : '');
    let alive = true, unbind = null;
    // her notes: his own, hers for all, and the ones whose companion is not on this phone any more
    let mine = { all: null, him: null }, unclaimed = [];
    // the editor: which note she edits, what she typed in each, and a question waiting for her yes
    let editing = false, scope = 'all', typed = {}, asking = null;
    const fill = s => str(s).replace(/\{\{char\}\}/gi, core.store.name || '').replace(/\{\{user\}\}/gi, core.userName ? core.userName() : 'You');
    const name = () => core.store.name || (who && who.name) || '';
    const head = (k, vars) => `<div class="a-arc-h">${esc(T(k, vars))}</div>`;
    const part = (label, text) => `<details class="a-arc-part"><summary>${esc(label)}</summary><p>${esc(fill(text))}</p></details>`;
    const field = s => 'archive-persona-' + s;

    function draw(){
      if (!alive) return;
      if (unbind) { try { unbind(); } catch {} unbind = null; }
      const c = core.store.card, n = name();
      const bar = `<div class="pad-top"></div><div class="bar"><button class="back" data-go="home" aria-label="back"><svg class="ic"><use href="#i-back"/></svg></button><div class="title">${esc(T('app.archive'))}</div>${chip()}</div>`;
      if (!c && !n){ el.innerHTML = bar + `<div class="list a-arc"><div class="empty">${esc(T('app.archive.nothing'))}</div>${cardsOnFile()}</div>`; wire(); return; }
      const cc = c || {}, out = [];
      // 1. the author's note, first and in full (the 二改 note is usually here)
      if (str(cc.creator_notes).trim()) out.push(`<section class="a-arc-sec a-arc-notes">${head('app.archive.notes')}<div class="group"><p class="a-arc-text">${esc(fill(cc.creator_notes))}</p></div></section>`);
      // 2. who he is
      const parts = [['description', 'app.archive.part.description'], ['personality', 'app.archive.part.personality'], ['scenario', 'app.archive.part.scenario'],
        ['system_prompt', 'app.archive.part.system'], ['post_history_instructions', 'app.archive.part.post']].filter(([k]) => str(cc[k]).trim());
      out.push(`<section class="a-arc-sec a-arc-who">${head('app.archive.who', { name: n })}<div class="group">${parts.length ? parts.map(([k, w]) => part(T(w), cc[k])).join('') : `<p class="a-arc-none">${esc(T('app.archive.who.none'))}</p>`}</div></section>`);
      // 3. his openings, then his lines for a time of day
      const ops = openings(core), count = ops.list.length + ops.timed.length;
      if (count) out.push(`<section class="a-arc-sec a-arc-open">${head('app.archive.openings', { n: count })}<div class="group">${ops.list.map((o, k) =>
        `<details class="a-arc-part${o.current ? ' cur' : ''}"><summary>${esc(T('app.archive.opening', { n: k + 1 }))}${o.current ? ` <span class="tag">${esc(T('app.archive.opening.now'))}</span>` : ''}</summary><p>${esc(fill(o.text))}</p></details>`).join('')}${ops.timed.map(o =>
        `<details class="a-arc-part a-arc-timed${o.current ? ' cur' : ''}" data-time="${o.time}"><summary>${esc(T('app.archive.opening.' + o.time))}${o.current ? ` <span class="tag">${esc(T('app.archive.opening.now'))}</span>` : ''}</summary><p>${esc(fill(o.text))}</p></details>`).join('')}</div></section>`);
      // 4. the 世界书: title and keys; the words only on her tap, one entry at a time
      const bs = books(core);
      if (bs.length){
        out.push(`<section class="a-arc-sec a-arc-lore">${head('app.archive.lore', { n: bs.reduce((a, b) => a + b.entries.length, 0) })}<p class="a-arc-warn">${esc(T('app.archive.lore.warn'))}</p>${bs.map((b, bi) =>
          `<div class="group a-arc-book"><div class="a-arc-from">${esc(T('app.archive.lore.from.' + (['card', 'hers', 'folder'].includes(b.from) ? b.from : 'card'), { name: b.name || T('app.archive.lore.noname') }))}</div>${b.entries.map((e, ei) =>
            `<button class="a-arc-entry" data-entry="${bi}-${ei}" aria-expanded="false"><span class="t">${esc(str(e.title) || T('app.archive.lore.untitled'))}</span>` +
            ((e.keys || []).length ? `<span class="k">${esc(e.keys.join(' · '))}</span>` : '') + `</button>`).join('')}</div>`).join('')}</section>`);
      } else out.push(`<section class="a-arc-sec a-arc-lore">${head('app.archive.lore', { n: 0 })}<div class="group"><p class="a-arc-none">${esc(T('app.archive.lore.none'))}</p></div></section>`);
      // 5. what else came with him: counts only (a name can name what is meant to stay hidden)
      const more = moreLines(cc);
      if (more.length) out.push(`<section class="a-arc-sec a-arc-more">${head('app.archive.more')}<div class="group">${more.map(l => `<div class="opt sub">${esc(l)}</div>`).join('')}</div></section>`);
      // 6. her persona note
      out.push(`<section class="a-arc-sec a-arc-me">${meHtml(n)}</section>`);
      // 7. every card on file
      out.push(cardsOnFile());
      el.innerHTML = bar + `<div class="list a-arc">${out.join('')}</div>`;
      wire();
    }
    function moreLines(cc){
      const u = core.unusedParts ? core.unusedParts(cc, core.folderData) : {}, f = core.store.cardFolder || {}, L = [];
      for (const k of ['script', 'mvu', 'html', 'link']) if (u[k]) L.push(T('app.archive.more.' + k, { n: u[k] }));
      if (f.preset) L.push(T('app.archive.more.preset'));
      if (f.regex && f.regex.length) L.push(T('app.archive.more.regex', { n: f.regex.length }));
      if (f.contacts) L.push(T('app.archive.more.contacts'));
      return L;
    }
    // her note: the one that is for him (his own, else hers for all), the editor, the notes with no owner
    function meHtml(n){
      const h = head('app.archive.me'), q = asking ? `<div class="a-arc-ask" role="alertdialog"><p>${esc(asking.text)}</p><div class="a-arc-btns"><button class="a-arc-cancel" id="a-arc-no">${esc(T('cancel'))}</button><button class="a-arc-save" id="a-arc-yes">${esc(asking.yes)}</button></div></div>` : '';
      const later = typeof core.personaNote === 'function' ? '' : `<p class="a-arc-later">${esc(T('app.archive.me.later', { name: n }))}</p>`;
      const lost = unclaimed.map(r => `<div class="a-arc-lost" data-lost="${esc(r.id)}"><div class="a-arc-whom">${esc(r.name ? T('app.archive.me.lost.was', { was: r.name }) : T('app.archive.me.lost'))}</div><p class="a-arc-text">${esc(r.text)}</p>` +
        `<div class="a-arc-for">${cid ? `<button class="a-arc-pick" data-claim="him" data-id="${esc(r.id)}">${esc(T('app.archive.me.him', { name: n }))}</button>` : ''}<button class="a-arc-pick" data-claim="all" data-id="${esc(r.id)}">${esc(T('app.archive.me.all'))}</button><button class="a-arc-pick" data-claim="drop" data-id="${esc(r.id)}">${esc(T('delete'))}</button></div></div>`).join('');
      if (editing){
        const other = scope === 'all' ? mine.him : mine.all;
        return h + `<div class="group a-arc-edit">
          <div class="a-arc-for" role="radiogroup">
            <button class="a-arc-pick${scope === 'all' ? ' on' : ''}" data-for="all" role="radio" aria-checked="${scope === 'all'}">${esc(T('app.archive.me.all'))}</button>
            ${cid ? `<button class="a-arc-pick${scope === 'him' ? ' on' : ''}" data-for="him" role="radio" aria-checked="${scope === 'him'}">${esc(T('app.archive.me.him', { name: n }))}</button>` : ''}
          </div>
          <p class="a-arc-whom a-arc-other">${esc(other ? T(scope === 'all' ? 'app.archive.me.other.him' : 'app.archive.me.other.all', { name: n }) : '')}</p>
          <textarea id="a-arc-text" maxlength="${MAX}" rows="6" placeholder="${esc(T('app.archive.me.ph'))}"></textarea>
          <div class="a-arc-count"><span id="a-arc-n">0</span>/${MAX}</div>
          ${q || `<div class="a-arc-btns"><button class="a-arc-cancel" id="a-arc-cancel">${esc(T('cancel'))}</button><button class="a-arc-save" id="a-arc-save">${esc(T('app.archive.me.save'))}</button></div>`}
        </div>${later}`;
      }
      const shown = mine.him || mine.all, only = !!mine.him;
      return h + `<div class="group"><button class="a-arc-note" id="a-arc-pen">` +
        (shown ? `<span class="a-arc-text">${esc(shown.text)}</span><span class="a-arc-whom">${esc(T(only ? 'app.archive.me.him' : 'app.archive.me.all', { name: n }))}</span>`
               : `<span class="a-arc-none">${esc(T('app.archive.me.empty'))}</span>`) +
        `<svg class="ic a-arc-pencil" aria-hidden="true"><use href="#i-pen"/></svg></button></div>${later}` +
        (lost || q ? `<div class="group a-arc-lostgroup">${lost}${q}</div>` : '');
    }
    function cardsOnFile(){
      const list = (core.contacts || []).filter(c => c && c.id);
      if (!list.length) return '';
      return `<section class="a-arc-sec a-arc-cards">${head('app.archive.cards', { n: list.length })}<div class="group">${list.map(c =>
        `<button class="opt a-arc-card${c.id === cid ? ' cur' : ''}" data-who="${esc(c.id)}"><span>${esc(c.name || '')}</span><span class="val">${esc(T(c.id === cid ? 'app.archive.cards.here' : 'app.archive.cards.open'))}</span></button>`).join('')}</div></section>`;
    }
    // a 世界书 entry opens and closes in place: nothing else on the screen moves
    function toggleEntry(b){
      const [bi, ei] = b.dataset.entry.split('-').map(Number), e = ((books(core)[bi] || {}).entries || [])[ei];
      const c = b.querySelector('.c');
      if (c){ c.remove(); b.setAttribute('aria-expanded', 'false'); b.classList.remove('open'); return; }
      if (!e) return;
      const s = document.createElement('span'); s.className = 'c'; s.textContent = fill(e.content);
      b.appendChild(s); b.setAttribute('aria-expanded', 'true'); b.classList.add('open');
    }
    // her yes before anything is replaced or removed
    function ask(text, yes, run){ asking = { text, yes, run }; drawMe(); }
    function drawMe(){
      const s = el.querySelector('.a-arc-me'); if (!s) return draw();
      if (unbind) { try { unbind(); } catch {} unbind = null; }
      s.innerHTML = meHtml(name()); wireMe();
    }
    function wire(){
      el.querySelectorAll('[data-entry]').forEach(b => b.onclick = () => toggleEntry(b));
      el.querySelectorAll('[data-who]').forEach(b => b.onclick = () => { if (b.dataset.who !== cid) ctx.go('app:archive', { contact: b.dataset.who }); });
      wireMe();
    }
    function wireMe(){
      const yes = el.querySelector('#a-arc-yes'), no = el.querySelector('#a-arc-no');
      if (yes) yes.onclick = async () => { const a = asking; asking = null; try { await a.run(); } catch(e){ console.error(e); ctx.toast(T('app.archive.me.failed')); } await load(); };
      if (no) no.onclick = () => { asking = null; drawMe(); };
      const pen = el.querySelector('#a-arc-pen');
      if (pen) pen.onclick = () => { editing = true; scope = mine.him ? 'him' : 'all'; typed = {}; drawMe(); const t = el.querySelector('#a-arc-text'); if (t) t.focus(); };
      el.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => claim(b.dataset.id, b.dataset.claim));
      const ta = el.querySelector('#a-arc-text');
      if (!ta) return;
      const saved = r => r ? r.text : '';
      ta.value = typed[scope] != null ? typed[scope] : ((ctx.drafts && ctx.drafts.get && ctx.drafts.get(field(scope))) || saved(mine[scope]));
      const n = el.querySelector('#a-arc-n'), count = () => { n.textContent = ta.value.length; };
      if (ctx.drafts && ctx.drafts.bind) unbind = ctx.drafts.bind(ta, field(scope));
      ta.addEventListener('input', () => { typed[scope] = ta.value; count(); }); count();
      // each pick edits its own note: her note for all, or his own
      el.querySelectorAll('[data-for]').forEach(b => b.onclick = () => { if (b.dataset.for === scope) return; typed[scope] = ta.value; scope = b.dataset.for; drawMe(); });
      const cancel = el.querySelector('#a-arc-cancel');
      if (cancel) cancel.onclick = () => { if (ctx.drafts && ctx.drafts.clear){ ctx.drafts.clear(field('all')); ctx.drafts.clear(field('him')); } editing = false; typed = {}; drawMe(); };
      const save = el.querySelector('#a-arc-save');
      if (save) save.onclick = () => saveNow(ta.value);
    }
    async function saveNow(value){
      const text = str(value).trim().slice(0, MAX), was = mine[scope], id = scope === 'him' ? noteId(cid) : ALL, n = name();
      const done = (k) => { if (ctx.drafts && ctx.drafts.clear) ctx.drafts.clear(field(scope)); delete typed[scope]; editing = false; ctx.toast(T(k)); };
      if (!text){
        if (!was){ done('app.archive.me.nothing'); return load(); }
        // an empty note removes it: asked first, saying who loses it
        return ask(T(scope === 'him' ? 'app.archive.me.ask.clear.him' : 'app.archive.me.ask.clear.all', { name: n }), T('app.archive.me.clear'),
          async () => { await core.myRecords.remove(TYPE, id); done('app.archive.me.cleared'); });
      }
      try {
        await write(core, scope === 'him' ? { id, text, for: [cid], name: n, at: core.now ? core.now().getTime() : Date.now() } : { id, text, for: ALL, at: core.now ? core.now().getTime() : Date.now() });
        done('app.archive.me.saved');
      } catch(e){ console.error(e); ctx.toast(T('app.archive.me.failed')); return; }
      await load();
    }
    // a note whose companion is gone: to him, to everyone, or deleted; what it would replace is shown first. Written
    // before the old one is removed, so a failed write loses nothing.
    function claim(oldId, how){
      const r = unclaimed.find(x => x.id === oldId); if (!r) return;
      const n = name(), at = core.now ? core.now().getTime() : Date.now();
      const move = async rec => { await write(core, rec); await core.myRecords.remove(TYPE, oldId); ctx.toast(T('app.archive.me.saved')); };
      if (how === 'drop') return ask(T('app.archive.me.ask.drop'), T('delete'), async () => { await core.myRecords.remove(TYPE, oldId); ctx.toast(T('app.archive.me.cleared')); });
      if (how === 'him'){
        const run = () => move({ id: noteId(cid), text: r.text, for: [cid], name: n, at });
        return mine.him ? ask(T('app.archive.me.ask.replace.him', { name: n, old: mine.him.text }), T('app.archive.me.replace'), run) : ask(T('app.archive.me.ask.give.him', { name: n }), T('app.archive.me.give'), run);
      }
      const run = () => move({ id: ALL, text: r.text, for: ALL, at });
      return mine.all ? ask(T('app.archive.me.ask.replace.all', { old: mine.all.text }), T('app.archive.me.replace'), run) : ask(T('app.archive.me.ask.give.all'), T('app.archive.me.give'), run);
    }
    async function load(){
      const list = await allNotes(core), ids = new Set((core.contacts || []).map(c => c && c.id).filter(Boolean));
      mine = { all: list.find(r => r.id === ALL) || null, him: list.filter(r => claims(r, cid)).sort((a, b) => (b.at || 0) - (a.at || 0))[0] || null };
      unclaimed = list.filter(r => r.id !== ALL && !(Array.isArray(r.for) && r.for.some(x => ids.has(x))));
      if (alive) drawMe();
    }
    draw(); load();
    // her notes changed elsewhere (another screen, a restore): read again; an open editor keeps what she typed
    const off = core.on((ev, d) => { if (ev === 'records' && d && d.owner === 'her' && d.type === TYPE){ clearTimeout(load.t); load.t = setTimeout(() => { if (alive && !asking) load(); }, 80); } });
    // the card folder's 世界书 is read after the companion loads: draw again once it is in
    Promise.resolve(core.cardsRead).then(() => { if (alive && !editing && !asking) { draw(); load(); } }, () => {});
    return () => { alive = false; off(); clearTimeout(load.t); if (unbind) { try { unbind(); } catch {} } };
  },
});
})();
