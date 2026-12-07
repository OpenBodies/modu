














(function(){
'use strict';
const TYPE = 'persona', MAX = 1500, ALL = 'all';
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const str = v => typeof v === 'string' ? v : '';
const noteId = cid => 'c-' + String(cid || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
const claims = (r, cid) => !!(r && cid && Array.isArray(r.for) && r.for.includes(cid));
const hasText = r => !!(r && str(r.text).trim());
const TIMES = ['morning', 'noon', 'afternoon', 'evening', 'night'];

let focusNext = '';
const FIELD_WORDS = { description: 'app.archive.part.description', personality: 'app.archive.part.personality', scenario: 'app.archive.part.scenario',
  mes_example: 'app.archive.part.examples', system_prompt: 'app.archive.part.system', post_history_instructions: 'app.archive.part.post' };

const splitKeys = s => (String(s || '').match(/\/(?:\\.|[^\/\\\n])+\/[a-z]*(?=\s*(?:[,，、\n]|$))|[^,，、\n]+/g) || []).map(k => k.trim()).filter(Boolean);

async function allNotes(core){ try { return ((await core.myRecords.list(TYPE)) || []).filter(hasText); } catch { return []; } }

async function noteFor(core, cid){
  if (typeof core.personaNote === 'function'){
    
    try { await core.personaRead; } catch {}
    const r = core.personaNote(cid);
    return typeof r === 'string' ? (r.trim() ? { text: r.trim() } : null) : r && hasText(r) ? r : null;
  }
  const list = await allNotes(core), his = list.filter(r => claims(r, cid)).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
  return his || list.find(r => r.id === ALL) || null;
}
const write = (core, rec) => core.myRecords.commit(TYPE, rec, { writer: 'her', app: 'archive' }).then(r => { if (!r || !r.ok) throw new Error('lost a race'); return r.record; });


function books(core){
  if (typeof core.loreBooks !== 'function') return [];
  try { return (core.loreBooks() || []).filter(b => b && Array.isArray(b.entries) && b.entries.length); } catch { return []; }
}

const fillName = (core, s) => s.replace(/\{\{char\}\}/gi, core.store.name || '').replace(/\{\{user\}\}/gi, (core.store.meta && core.store.meta.user_name) || 'You');
function openings(core){
  const c = core.store.card || {}, x = (c.extensions && c.extensions.modu) || {};
  let cur = '';
  try { const now = (core.chapters && core.chapters.list ? core.chapters.list() : []).find(o => o.current); if (now) cur = now.text; } catch {}
  const list = [c.first_mes].concat(Array.isArray(c.alternate_greetings) ? c.alternate_greetings : []).map(str).filter(t => t.trim()).map(text => ({ text, current: !!cur && text === cur }));
  const g = x.greetings && typeof x.greetings === 'object' && !Array.isArray(x.greetings) ? x.greetings : {};
  
  if (!list.some(o => o.current)){ const first = ((core.store.msgs || []).find(m => m && !m.is_user) || {}).mes; if (first) cur = first; }
  const timed = TIMES.filter(k => str(g[k]).trim()).map(k => ({ text: str(g[k]), time: k, current: !!cur && (str(g[k]) === cur || fillName(core, str(g[k])) === cur) }));
  return { list, timed };
}

ModuApps.register({
  id: 'archive', version: '0.2', icon: 'i-archive', title: 'app.archive', status: 'ready', css: true,
  icons: { 'i-archive': '<path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2h8A1.5 1.5 0 0 1 20.5 9v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M8 12.5h8M8 15.5h5"/>' },
  scope: 'contact', his: false,
  records: [], myRecords: [TYPE],
  
  writes: { records: [], mine: ['persona'], events: {}, chat: 'none' },
  api: {
    noteFor: cid => noteFor(window.ModuCore, cid),   
    focus: part => { focusNext = part === 'me' || part === 'who' || part === 'lore' ? part : ''; },   
  },
  mount(el, ctx){
    const T = ctx.T, core = ctx.core;
    const who = ctx.contact, cid = who ? who.id : (core.currentId || '');
    const chip = () => (ctx.withChip ? ctx.withChip() : '');
    let alive = true, unbind = null;
    
    let mine = { all: null, him: null }, unclaimed = [];
    
    let editing = false, scope = 'all', typed = {}, asking = null;
    
    
    let view = 'main', noted = false, openRef = '', dropAsk = false, eUnbinds = [];
    const focus = focusNext; focusNext = '';
    
    const L = () => ('cardLayer' in core && core.cardLayer && typeof core.cardLayer.fields === 'function' ? core.cardLayer : null);
    const blocked = () => { const l = L(); try { return l && l.blocked ? l.blocked() : ''; } catch { return ''; } };
    const canEdit = () => { const l = L(); try { return !!(l && l.writable() && !blocked()); } catch { return false; } };
    const fill = s => str(s).replace(/\{\{char\}\}/gi, core.store.name || '').replace(/\{\{user\}\}/gi, core.userName ? core.userName() : 'You');
    const name = () => core.store.name || (who && who.name) || '';
    const head = (k, vars) => `<div class="a-arc-h">${esc(T(k, vars))}</div>`;
    const part = (label, text) => `<details class="a-arc-part"><summary>${esc(label)}</summary><p>${esc(fill(text))}</p></details>`;
    const field = s => 'archive-persona-' + s;

    function draw(){
      if (!alive) return;
      if (unbind) { try { unbind(); } catch {} unbind = null; }
      if (view !== 'main') return drawEdit();
      const c = core.store.card, n = name();
      const bar = `<div class="pad-top"></div><div class="bar"><button class="back" data-go="home" aria-label="back"><svg class="ic"><use href="#i-back"/></svg></button><div class="title">${esc(T('app.archive'))}</div>${chip()}</div>`;
      if (!c && !n){ el.innerHTML = bar + `<div class="list a-arc"><div class="empty">${esc(T('app.archive.nothing'))}</div>${cardsOnFile()}</div>`; wire(); return; }
      const cc = c || {}, out = [];
      
      if (str(cc.creator_notes).trim()) out.push(`<section class="a-arc-sec a-arc-notes">${head('app.archive.notes')}<div class="group"><p class="a-arc-text">${esc(fill(cc.creator_notes))}</p></div></section>`);
      
      const parts = [['description', 'app.archive.part.description'], ['personality', 'app.archive.part.personality'], ['scenario', 'app.archive.part.scenario'],
        ['system_prompt', 'app.archive.part.system'], ['post_history_instructions', 'app.archive.part.post']].filter(([k]) => str(cc[k]).trim());
      const pen = k => canEdit() ? `<button class="a-arc-editbtn" data-edit="${k}">${esc(T('app.archive.edit'))}</button>` : '';
      
      const mark = blocked() ? `<p class="a-arc-warn a-arc-blocked">${esc(T('app.archive.edit.blocked.' + (blocked() === 'newer' ? 'newer' : 'broken'), { name: n }))}</p>`
        : canEdit() && L().edited() ? `<p class="a-arc-warn a-arc-has">${esc(T('app.archive.edit.has', { name: n }))}</p>` : '';
      out.push(`<section class="a-arc-sec a-arc-who"><div class="a-arc-hrow">${head('app.archive.who', { name: n })}${pen('who')}</div>${mark}<div class="group">${parts.length ? parts.map(([k, w]) => part(T(w), cc[k])).join('') : `<p class="a-arc-none">${esc(T('app.archive.who.none'))}</p>`}</div></section>`);
      
      const ops = openings(core), count = ops.list.length + ops.timed.length;
      if (count) out.push(`<section class="a-arc-sec a-arc-open">${head('app.archive.openings', { n: count })}<div class="group">${ops.list.map((o, k) =>
        `<details class="a-arc-part${o.current ? ' cur' : ''}"><summary>${esc(T('app.archive.opening', { n: k + 1 }))}${o.current ? ` <span class="tag">${esc(T('app.archive.opening.now'))}</span>` : ''}</summary><p>${esc(fill(o.text))}</p></details>`).join('')}${ops.timed.map(o =>
        `<details class="a-arc-part a-arc-timed${o.current ? ' cur' : ''}" data-time="${o.time}"><summary>${esc(T('app.archive.opening.' + o.time))}${o.current ? ` <span class="tag">${esc(T('app.archive.opening.now'))}</span>` : ''}</summary><p>${esc(fill(o.text))}</p></details>`).join('')}</div></section>`);
      
      const bs = books(core);
      if (bs.length){
        out.push(`<section class="a-arc-sec a-arc-lore"><div class="a-arc-hrow">${head('app.archive.lore', { n: bs.reduce((a, b) => a + b.entries.length, 0) })}${pen('lore')}</div><p class="a-arc-warn">${esc(T('app.archive.lore.warn'))}</p>${bs.map((b, bi) =>
          `<div class="group a-arc-book"><div class="a-arc-from">${esc(T('app.archive.lore.from.' + (['card', 'hers', 'folder'].includes(b.from) ? b.from : 'card'), { name: b.name || T('app.archive.lore.noname') }))}</div>${b.entries.map((e, ei) =>
            `<button class="a-arc-entry" data-entry="${bi}-${ei}" aria-expanded="false"><span class="t">${esc(str(e.title) || T('app.archive.lore.untitled'))}</span>` +
            ((e.keys || []).length ? `<span class="k">${esc(e.keys.join(' · '))}</span>` : '') + `</button>`).join('')}</div>`).join('')}</section>`);
      } else out.push(`<section class="a-arc-sec a-arc-lore"><div class="a-arc-hrow">${head('app.archive.lore', { n: 0 })}${L() && L().books().length ? pen('lore') : ''}</div><div class="group"><p class="a-arc-none">${esc(T('app.archive.lore.none'))}</p></div></section>`);
      
      const more = moreLines(cc);
      if (more.length) out.push(`<section class="a-arc-sec a-arc-more">${head('app.archive.more')}<div class="group">${more.map(l => `<div class="opt sub">${esc(l)}</div>`).join('')}</div></section>`);
      
      out.push(`<section class="a-arc-sec a-arc-me">${meHtml(n)}</section>`);
      
      out.push(cardsOnFile());
      el.innerHTML = bar + `<div class="list a-arc">${out.join('')}</div>`;
      wire();
    }
    
    function drawEdit(){
      eUnbinds.forEach(f => { try { f(); } catch {} }); eUnbinds = [];
      const l = L(), n = name();
      if (!l || !canEdit()){ view = 'main'; return draw(); }
      const bar = `<div class="pad-top"></div><div class="bar"><button class="back" id="a-arc-eback" aria-label="back"><svg class="ic"><use href="#i-back"/></svg></button><div class="title">${esc(T(view === 'who' ? 'app.archive.edit.who' : 'app.archive.edit.lore', { name: n }))}</div>${chip()}</div>`;
      const own = core.store.cardAsCame || core.store.card || {};
      
      if (!noted && !l.edited() && str(own.creator_notes).trim()){
        el.innerHTML = bar + `<div class="list a-arc a-arc-editing"><section class="a-arc-sec a-arc-first">${head('app.archive.edit.first')}<div class="group"><p class="a-arc-text">${esc(fill(own.creator_notes))}</p>` +
          `<div class="a-arc-btns"><button class="a-arc-cancel" id="a-arc-enot">${esc(T('cancel'))}</button><button class="a-arc-save" id="a-arc-eok">${esc(T('app.archive.edit.first.ok'))}</button></div></div></section></div>`;
        el.querySelector('#a-arc-eback').onclick = () => { view = 'main'; draw(); };
        el.querySelector('#a-arc-enot').onclick = () => { view = 'main'; draw(); };
        el.querySelector('#a-arc-eok').onclick = () => { noted = true; drawEdit(); };
        return;
      }
      const tag = t => `<span class="tag">${esc(t)}</span>`, out = [`<p class="a-arc-warn">${esc(T('app.archive.edit.lead'))}</p>`];
      if (view === 'who'){
        for (const f of l.fields()){
          out.push(`<div class="group a-arc-field" data-field="${f.key}"><div class="a-arc-fhead">${esc(T(FIELD_WORDS[f.key] || f.key))}${f.edited ? tag(T('app.archive.edit.mine')) : ''}${f.stale ? tag(T('app.archive.edit.stale')) : ''}</div>` +
            `<textarea data-ftext="${f.key}" rows="5" maxlength="60000"></textarea><div class="a-arc-btns">` +
            (f.edited || f.stale ? `<button class="a-arc-cancel" data-freset="${f.key}">${esc(T('app.archive.edit.reset'))}</button>` : '') +
            `<button class="a-arc-save" data-fsave="${f.key}">${esc(T('app.archive.me.save'))}</button></div></div>`);
        }
      } else {
        out.push(`<p class="a-arc-warn">${esc(T('app.archive.lore.warn.edit'))}</p>`);
        const bs = l.books();
        if (!bs.length) out.push(`<div class="group"><p class="a-arc-none">${esc(T('app.archive.lore.none'))}</p></div>`);
        for (const b of bs){
          out.push(`<div class="group a-arc-book"><div class="a-arc-from">${esc(T('app.archive.lore.from.' + (['card', 'hers', 'folder'].includes(b.from) ? b.from : 'card'), { name: b.name || T('app.archive.lore.noname') }))}</div>` + b.entries.map(e => {
            const open = e.ref === openRef;
            return `<div class="a-arc-eentry${open ? ' open' : ''}" data-ref="${esc(e.ref)}"><button class="a-arc-entry" data-eopen="${esc(e.ref)}" aria-expanded="${open}"><span class="t">${esc(e.title || T('app.archive.lore.untitled'))}${tag(T(e.on ? 'app.archive.edit.on' : 'app.archive.edit.off'))}${e.edited ? tag(T('app.archive.edit.mine')) : ''}${e.stale ? tag(T('app.archive.edit.stale')) : ''}</span>` +
              (e.keys.length ? `<span class="k">${esc(e.keys.join(' · '))}</span>` : '') + `</button>` +
              (open ? `<div class="a-arc-eform"><label>${esc(T('app.archive.edit.keys'))}<input type="text" data-ekeys></label>` +
                `<label>${esc(T('app.archive.edit.content'))}<textarea data-econtent rows="6" maxlength="60000"></textarea></label>` +
                `<div class="a-arc-erow"><label class="a-arc-order">${esc(T('app.archive.edit.order'))}<input type="number" inputmode="numeric" data-eorder></label>` +
                `<button class="a-arc-on" data-eon role="switch" aria-checked="${e.on}"><span>${esc(T('app.archive.edit.use'))}</span><span class="switch${e.on ? ' on' : ''}"></span></button></div>` +
                `<div class="a-arc-btns">${e.edited || e.stale ? `<button class="a-arc-cancel" data-ereset>${esc(T('app.archive.edit.reset'))}</button>` : ''}<button class="a-arc-save" data-esave>${esc(T('app.archive.me.save'))}</button></div></div>` : '') + `</div>`;
          }).join('') + `</div>`);
        }
      }
      if (l.edited()) out.push(dropAsk
        ? `<div class="group a-arc-ask" role="alertdialog"><p>${esc(T('app.archive.edit.drop.ask', { name: n }))}</p><div class="a-arc-btns"><button class="a-arc-cancel" id="a-arc-dno">${esc(T('cancel'))}</button><button class="a-arc-save" id="a-arc-dyes">${esc(T('app.archive.edit.drop'))}</button></div></div>`
        : `<button class="a-arc-dropall" id="a-arc-drop">${esc(T('app.archive.edit.drop'))}</button>`);
      el.innerHTML = bar + `<div class="list a-arc a-arc-editing">${out.join('')}</div>`;
      wireEdit();
    }
    const draftOf = k => (ctx.drafts && ctx.drafts.get ? ctx.drafts.get('archive-edit-' + k) : '') || '';
    const bindDraft = (box, k) => { if (ctx.drafts && ctx.drafts.bind) eUnbinds.push(ctx.drafts.bind(box, 'archive-edit-' + k)); };
    const clearDraft = k => { if (ctx.drafts && ctx.drafts.clear) ctx.drafts.clear('archive-edit-' + k); };
    
    
    async function save(patch, keys){
      let landed = false;
      try {
        const r = await L().put(patch);
        landed = !!(r && r.ok);
        if (landed) keys.forEach(clearDraft);
        ctx.toast(T(landed ? 'app.archive.me.saved' : 'app.archive.edit.race'));
      } catch(e){ console.error(e); ctx.toast(T(e && e.code === 'not-writable' ? 'app.archive.edit.cannot' : e && /^layer-/.test(e.code || '') ? 'app.archive.edit.blocked.' + (e.code === 'layer-newer' ? 'newer' : 'broken') : 'app.archive.me.failed', { name: name() })); }
      if (landed && alive && view !== 'main') drawEdit();
    }
    function wireEdit(){
      el.querySelector('#a-arc-eback').onclick = () => { view = 'main'; openRef = ''; dropAsk = false; draw(); };
      const l = L();
      if (view === 'who'){
        const byKey = new Map(l.fields().map(f => [f.key, f]));
        el.querySelectorAll('[data-ftext]').forEach(ta => { const k = ta.dataset.ftext; ta.value = draftOf(k) || byKey.get(k).text; bindDraft(ta, k); });
        el.querySelectorAll('[data-fsave]').forEach(b => b.onclick = () => { const k = b.dataset.fsave, ta = el.querySelector(`[data-ftext="${k}"]`); save({ fields: { [k]: ta.value } }, [k]); });
        el.querySelectorAll('[data-freset]').forEach(b => b.onclick = () => { const k = b.dataset.freset; save({ fields: { [k]: null } }, [k]); });
      } else {
        el.querySelectorAll('[data-eopen]').forEach(b => b.onclick = () => { openRef = openRef === b.dataset.eopen ? '' : b.dataset.eopen; drawEdit(); });
        const box = el.querySelector('.a-arc-eentry.open');
        const e = box && l.books().flatMap(x => x.entries).find(x => x.ref === box.dataset.ref);
        if (e){
          const ref = e.ref, keys = box.querySelector('[data-ekeys]'), text = box.querySelector('[data-econtent]'), order = box.querySelector('[data-eorder]'), on = box.querySelector('[data-eon]');
          keys.value = e.keys.join('、'); text.value = draftOf(ref) || e.content; order.value = String(e.order); bindDraft(text, ref);
          on.onclick = () => { const v = on.getAttribute('aria-checked') !== 'true'; on.setAttribute('aria-checked', String(v)); on.querySelector('.switch').classList.toggle('on', v); };
          
          const keys0 = keys.value, order0 = order.value, on0 = on.getAttribute('aria-checked');
          box.querySelector('[data-esave]').onclick = () => {
            const x = {};
            if (keys.value !== keys0) x.keys = splitKeys(keys.value);
            if (text.value !== e.content) x.content = text.value;
            if (order.value !== order0 && order.value !== '') x.order = Number(order.value);
            if (on.getAttribute('aria-checked') !== on0) x.on = on.getAttribute('aria-checked') === 'true';
            save({ lore: { [ref]: x } }, [ref]);
          };
          const reset = box.querySelector('[data-ereset]'); if (reset) reset.onclick = () => save({ lore: { [ref]: null } }, [ref]);
        }
      }
      const drop = el.querySelector('#a-arc-drop'); if (drop) drop.onclick = () => { dropAsk = true; drawEdit(); };
      const dno = el.querySelector('#a-arc-dno'); if (dno) dno.onclick = () => { dropAsk = false; drawEdit(); };
      const dyes = el.querySelector('#a-arc-dyes');
      if (dyes) dyes.onclick = async () => { dropAsk = false; try { await L().drop(); ctx.toast(T('app.archive.edit.dropped')); } catch(e){ console.error(e); ctx.toast(T('app.archive.me.failed')); } if (alive) drawEdit(); };
    }
    function moreLines(cc){
      const u = core.unusedParts ? core.unusedParts(cc, core.folderData) : {}, f = core.store.cardFolder || {}, L = [];
      for (const k of ['script', 'mvu', 'html', 'link']) if (u[k]) L.push(T('app.archive.more.' + k, { n: u[k] }));
      if (f.preset) L.push(T('app.archive.more.preset'));
      if (f.regex && f.regex.length) L.push(T('app.archive.more.regex', { n: f.regex.length }));
      if (f.contacts) L.push(T('app.archive.more.contacts'));
      return L;
    }
    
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
    
    function toggleEntry(b){
      const [bi, ei] = b.dataset.entry.split('-').map(Number), e = ((books(core)[bi] || {}).entries || [])[ei];
      const c = b.querySelector('.c');
      if (c){ c.remove(); b.setAttribute('aria-expanded', 'false'); b.classList.remove('open'); return; }
      if (!e) return;
      const s = document.createElement('span'); s.className = 'c'; s.textContent = fill(e.content);
      b.appendChild(s); b.setAttribute('aria-expanded', 'true'); b.classList.add('open');
    }
    
    function ask(text, yes, run){ asking = { text, yes, run }; drawMe(); }
    function drawMe(){
      if (view !== 'main') return;   
      const s = el.querySelector('.a-arc-me'); if (!s) return draw();
      if (unbind) { try { unbind(); } catch {} unbind = null; }
      s.innerHTML = meHtml(name()); wireMe();
    }
    function wire(){
      el.querySelectorAll('[data-entry]').forEach(b => b.onclick = () => toggleEntry(b));
      el.querySelectorAll('[data-who]').forEach(b => b.onclick = () => { if (b.dataset.who !== cid) ctx.go('app:archive', { contact: b.dataset.who }); });
      el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { view = b.dataset.edit === 'lore' ? 'lore' : 'who'; openRef = ''; dropAsk = false; drawEdit(); const l = el.querySelector('.list'); if (l) l.scrollTop = 0; });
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
        
        return ask(T(scope === 'him' ? 'app.archive.me.ask.clear.him' : 'app.archive.me.ask.clear.all', { name: n }), T('app.archive.me.clear'),
          async () => { await core.myRecords.remove(TYPE, id); done('app.archive.me.cleared'); });
      }
      try {
        await write(core, scope === 'him' ? { id, text, for: [cid], name: n, at: core.now ? core.now().getTime() : Date.now() } : { id, text, for: ALL, at: core.now ? core.now().getTime() : Date.now() });
        done('app.archive.me.saved');
      } catch(e){ console.error(e); ctx.toast(T('app.archive.me.failed')); return; }
      await load();
    }
    
    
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
      
      if (alive && focus === 'me') toFocus();
    }
    
    
    function toFocus(){
      const t = focus === 'me' ? el.querySelector('.a-arc-me') : focus === 'lore' ? el.querySelector('.a-arc-lore') : null, list = el.querySelector('.list');
      if (t && list) list.scrollTop += t.getBoundingClientRect().top - list.getBoundingClientRect().top;
    }
    draw(); load();
    if (focus) setTimeout(toFocus, 0);
    
    const off = core.on((ev, d) => { if (ev === 'records' && d && d.owner === 'her' && d.type === TYPE){ clearTimeout(load.t); load.t = setTimeout(() => { if (alive && !asking) load(); }, 80); } });
    
    Promise.resolve(core.cardsRead).then(() => { if (alive && !editing && !asking && view === 'main') { draw(); load(); if (focus) toFocus(); } }, () => {});
    
    const offL = core.on(ev => { if (ev === 'cardlayer' && alive && view === 'main' && !editing && !asking) draw(); });
    return () => { alive = false; off(); offL(); clearTimeout(load.t); if (unbind) { try { unbind(); } catch {} } eUnbinds.forEach(f => { try { f(); } catch {} }); };
  },
});
})();
