// 广场 (theme): the place inside Modu where she gets 美化包. The page-2 tile that was reserved as
// 主题商城 (id `theme`, kept) is this app: it reads the list of each source she has, shows its items, and adds a 美化包
// with one tap. Everything reaches the 广场 through window.ModuPlaza (app/plaza.js around the core's ModuCore.plaza),
// never through another module's internals, and this file makes no fetch of its own.
//
// One tap to add: the item's file is fetched by ModuPlaza and held to its list line, then handed to the importer
// (the core's stageImport) exactly as 美化's 导入美化包 hands a file she picked. The importer's 美化包 kind checks it and,
// on her yes in the same install sheet, puts it on with the same 15 s trial. Formats enter only through the importer.
//
// Safety: a list and its lines are data. Every word from them is drawn as text (textContent / esc), never as HTML; a
// picture is an <img> whose address ModuPlaza has held to the list's own origin, or a data: picture. In safe mode
// (?safe=1) the tile still opens: it adds nothing, and says where an installed pack is removed.
(function(){
'use strict';
const P = () => window.ModuPlaza && window.ModuPlaza.lists ? window.ModuPlaza : null;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
// a language map in her language: zh, then en, then the first there
const lang = m => (m && typeof m === 'object' && (m.zh || m.en || Object.values(m).find(v => typeof v === 'string'))) || '';
const HOUR = 3600e3;
const safe = () => !!(window.ModuSafe && window.ModuSafe.on);

// ---------- the 新 dot: ids she has not seen, on the tile ----------
let badge = null, lastCheck = 0, checking = false;
async function countNew(){ const p = P(); if (!p) return 0; try { const u = await p.unseen(); return Object.values(u).reduce((n, a) => n + a.length, 0); } catch { return 0; } }
// while the tile is closed only OUR list is read (at most once an hour); a source she added is read only when she opens
// the 广场, so no other site learns when her phone is on. One read at a time; a read that never answers ends after
// ModuPlaza.WAIT_MS.
async function check(){
  if (checking) return;
  checking = true; lastCheck = Date.now();
  try { await P().fetchList('modu', { force: false }); if (badge) badge(await countNew()); }
  finally { checking = false; }
}

// ---------- an app or a game in the closed box: the install sheet and the item's page ----------
// Each need is one sentence of ours (plaza.need.<name>) with a switch; the item's own words never describe a need. She may
// install with a need off. The importer's box kind (app/box.js) opens this same sheet for a file she picked (搬家), and the
// tile's one tap opens it for a list line. The item's page (设置 on her installed one) shows the switches again.
const B = () => window.ModuBox || null;
let pageCtx = null;   // the page's ctx (words, sheet, toast), from watch or mount
const Tw = (n, v) => pageCtx ? pageCtx.T(n, v) : n;
let pendingFrom = null;   // where the item in the sheet came from: a list line (take), else a file
function needRows(names, on, fresh){
  return names.map(n => `<label class="opt a-pz-need" data-need="${esc(n)}"><span class="a-pz-need-t">${esc(Tw('plaza.need.' + n))}${fresh && fresh.includes(n) ? `<span class="a-pz-new">${esc(Tw('plaza.new'))}</span>` : ''}</span><input type="checkbox" role="switch" class="a-pz-sw"${on.includes(n) ? ' checked' : ''}></label>`).join('');
}
const switched = el => [...el.querySelectorAll('.a-pz-need')].filter(r => r.querySelector('input').checked).map(r => r.dataset.need);
function askBox(item){
  const p = P(), x = pageCtx;
  if (!p || !x || !p.checkBox) return Promise.resolve({ installed: false, said: Tw('plaza.box.notnow') });
  const from = pendingFrom && pendingFrom.id === item.id ? pendingFrom.from : { source: 'file', way: 'file' };
  pendingFrom = null;
  return (async () => {
    const old = await p.get(item.id).catch(() => null);
    const names = p.grantable(item), hadAsked = old && Array.isArray(old.asked) ? old.asked : [];
    const fresh = old ? names.filter(n => !hadAsked.includes(n)) : [];
    const on = old ? names.filter(n => (old.granted || []).includes(n) || fresh.includes(n)) : names.slice();
    const title = lang(item.title) || item.id, ours = /^modu\./.test(item.id);
    const seat = item.with_him && typeof item.with_him.seat === 'string' ? item.with_him.seat : '';
    return await new Promise(res => {
      let done = false; const end = v => { if (!done){ done = true; res(v); } };
      x.sheet(`<h3 id="a-pz-bx-h"></h3><p class="a-pz-by" id="a-pz-bx-by"></p>
        <p class="a-pz-note">${esc(Tw('plaza.box.box'))}</p>
        ${seat && ['plays', 'helps', 'watches'].includes(seat) ? `<p class="a-pz-note a-pz-seat">${esc(Tw('plaza.box.seat.' + seat))}</p>` : ''}
        <div class="gtitle">${esc(Tw(old && fresh.length ? 'plaza.box.update.more' : names.length ? 'plaza.box.asks' : 'plaza.box.asks.none'))}</div>
        <div class="group a-pz-needs" id="a-pz-bx-needs">${needRows(names, on, fresh)}</div>
        <button class="btn" id="a-pz-bx-go">${esc(Tw('plaza.box.install'))}</button><button class="btn2" data-close id="a-pz-bx-no">${esc(Tw('plaza.box.no'))}</button>`, s => {
        // the item's own words, drawn as text
        s.querySelector('#a-pz-bx-h').textContent = Tw(old ? 'plaza.box.update' : 'plaza.box.title', { name: title });
        s.querySelector('#a-pz-bx-by').textContent = Tw('plaza.box.by', { author: item.author }) + (ours ? '' : ' · ' + Tw('plaza.notours'));
        s.querySelector('#a-pz-bx-no').addEventListener('click', () => end({ installed: false, said: Tw('plaza.box.notnow') }));
        s.querySelector('#a-pz-bx-go').onclick = async () => {
          const granted = switched(s);
          try { await p.installBox(item, { granted, asked: true, from, modu: (document.querySelector('meta[name="modu-version"]') || {}).content }); }
          catch(e){ x.closeSheet(); const w = e && e.why && e.why[0]; const t = Tw('plaza.box.bad.' + w); end({ installed: false, said: t === 'plaza.box.bad.' + w ? Tw('plaza.box.bad.other') : t }); return; }
          x.closeSheet(); x.toast(Tw('plaza.box.installed')); end({ installed: true, granted });
        };
      });
      setTimeout(() => end({ installed: false, said: Tw('plaza.box.notnow') }), 300000);
    });
  })();
}
// the item's page: switch it off or on, each need again, remove it (and, if she says so, what it kept)
async function manageBox(id){
  const p = P(), x = pageCtx; if (!p || !x) return;
  const rec = await p.get(id).catch(() => null); if (!rec) return;
  const names = Array.isArray(rec.asked) ? rec.asked : p.grantable(rec.item), title = lang(rec.item.title) || id;
  x.sheet(`<h3 id="a-pz-bx-h"></h3><p class="a-pz-by" id="a-pz-bx-by"></p>
    <div class="group"><label class="opt a-pz-on"><span>${esc(Tw('plaza.box.on'))}</span><input type="checkbox" role="switch" class="a-pz-sw" id="a-pz-bx-on"${rec.on !== false ? ' checked' : ''}></label></div>
    <div class="gtitle">${esc(Tw(names.length ? 'plaza.box.asks' : 'plaza.box.asks.none'))}</div>
    <div class="group a-pz-needs" id="a-pz-bx-needs">${needRows(names, rec.granted || [], null)}</div>
    <button class="btn2 a-pz-danger" id="a-pz-bx-rm">${esc(Tw('plaza.box.remove'))}</button><button class="btn2" data-close>${esc(Tw('ok'))}</button>`, s => {
    s.querySelector('#a-pz-bx-h').textContent = title;
    s.querySelector('#a-pz-bx-by').textContent = Tw('plaza.box.by', { author: rec.item.author });
    s.querySelector('#a-pz-bx-on').onchange = e => p.setOnBox(id, e.target.checked).catch(() => x.toast(Tw('plaza.box.bad.other')));
    s.querySelectorAll('.a-pz-need input').forEach(i => i.onchange = () => p.setGranted(id, switched(s)).catch(() => x.toast(Tw('plaza.box.bad.other'))));
    s.querySelector('#a-pz-bx-rm').onclick = () => removeBox(id, title);
  });
}
function removeBox(id, title){
  const p = P(), x = pageCtx;
  x.sheet(`<h3 id="a-pz-bx-h"></h3><button class="btn" id="a-pz-bx-rmkeep">${esc(Tw('plaza.box.remove.keep'))}</button><button class="btn2 a-pz-danger" id="a-pz-bx-rmall">${esc(Tw('plaza.box.remove.data'))}</button><button class="btn2" data-close>${esc(Tw('cancel'))}</button>`, s => {
    s.querySelector('#a-pz-bx-h').textContent = Tw('plaza.box.remove.ask', { name: title });
    const go = data => async () => { x.closeSheet(); try { await p.removeBox(id, { data }); x.toast(Tw('plaza.box.removed')); } catch { x.toast(Tw('plaza.box.bad.other')); } };
    s.querySelector('#a-pz-bx-rmkeep').onclick = go(false);
    s.querySelector('#a-pz-bx-rmall').onclick = go(true);
  });
}
if (B()) B().useSheet({ ask: askBox, T: Tw, toast: t => { if (pageCtx) pageCtx.toast(t); } });

ModuApps.register({
  id: 'theme', version: '0.1', icon: 'i-plaza', title: 'plaza.title', status: 'ready', css: true, records: [], myRecords: ['plaza-source'],
  icons: { 'i-plaza': '<path d="M4.5 9.5L6 5h12l1.5 4.5"/><path d="M4.5 9.5h15a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0z"/><path d="M6 12v7.5h12V12"/><path d="M10.2 19.5v-4.2h3.6v4.2"/>' },
  // what it writes: the sources and what she saw of them (app/plaza.js writes them for it); the plaza records are the core's
  writes: { records: [], mine: ['plaza-source'], events: {}, chat: 'none' },
  // while closed: our list is read when the page opens and then at most once an hour; new ids put a count on the tile.
  // In safe mode nothing is fetched until she opens the tile.
  watch(ctx){
    if (ctx && typeof ctx.T === 'function' && typeof ctx.sheet === 'function') pageCtx = ctx;   // the box sheet's words and sheet
    if (!P() || safe()) return;
    badge = ctx.badge;
    check().catch(() => {});
    const c = ctx.core && ctx.core.clock;
    if (c && typeof c.on === 'function') c.on(() => { if (Date.now() - lastCheck >= HOUR) check().catch(() => {}); });
  },
  mount(el, ctx){
    const T = ctx.T, core = ctx.core, p = P();
    pageCtx = ctx;
    let seq = 0, gone = false, fresh = null, newIds = {}, status = 'reading', busy = '';
    // what she is typing survives a redraw (a list read that lands while she types redraws the whole screen)
    let addrDraft = '', adding = false;
    const typing = {};
    const head = `<div class="pad-top"></div>
      <div class="bar"><button class="back" data-go="home" aria-label="back"><svg class="ic"><use href="#i-back"/></svg></button><div class="title">${esc(T('plaza.title'))}</div><div class="sp"></div></div>`;
    if (!p){ el.innerHTML = head + `<div class="list a-pz"><div class="empty">${esc(T('plaza.none'))}</div></div>`; return; }
    // the first look: the lists kept, at once (so it draws within the open-twice limit); then a read of every source
    el.innerHTML = head + `<div class="list a-pz"><p class="a-pz-note" id="a-pz-status">${esc(T('plaza.reading'))}</p></div>`;

    async function draw(){
      const my = ++seq;
      const srcs = await p.sources(), installed = await p.installed().catch(() => []);
      const lists = [];
      for (const s of srcs){
        const f = fresh && fresh.find(x => x.source && x.source.id === s.id);
        const r = f ? f.list : p.view(s);
        lists.push({ s, r, error: f ? f.error : '' });
      }
      if (my !== seq || gone) return;
      const list = el.querySelector('.a-pz');
      const had = document.activeElement && list.contains(document.activeElement) && document.activeElement.dataset.keep;
      list.textContent = '';
      const add = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
      if (safe()) list.appendChild(add('p', 'a-pz-note a-pz-safe', T('plaza.safe')));
      // The apps and games she installed (from a list or a file), each with its page; in safe mode too, so she can
      // remove the one that broke the phone
      const boxes = B() ? installed.filter(r => r && r.item && (r.item.kind === 'app' || r.item.kind === 'game')) : [];
      if (boxes.length){
        const g = add('div', 'a-pz-src a-pz-mine'); g.appendChild(add('div', 'gtitle', T('plaza.box.mine')));
        const grp = add('div', 'group');
        for (const r of boxes){
          const d = add('div', 'opt a-pz-it a-pz-box'); d.dataset.box = r.item.id;
          const tx = add('div', 'a-pz-tx'); tx.appendChild(add('b', '', lang(r.item.title) || r.item.id));
          tx.appendChild(add('span', 'a-pz-by', r.item.author + (/^modu\./.test(r.item.id) ? '' : ' · ' + T('plaza.notours'))));
          const runs = !B().runnable || B().runnable(r);   // 0.1 runs only ours: a record from elsewhere is listed, never opened
          if (!runs) tx.appendChild(add('small', 'a-pz-off a-pz-notours-box', T('plaza.box.not-ours')));
          else if (r.on === false) tx.appendChild(add('small', 'a-pz-off', T('plaza.box.off.short')));
          d.appendChild(tx);
          const op = add('button', 'val a-pz-act', T('plaza.box.open')); op.type = 'button'; op.dataset.do = 'open';
          op.disabled = !runs || r.on === false || safe(); op.onclick = () => ctx.go('app:' + B().tileId(r.item.id));
          const mg = add('button', 'val a-pz-act', T('plaza.box.manage')); mg.type = 'button'; mg.dataset.do = 'manage'; mg.onclick = () => manageBox(r.item.id);
          d.append(op, mg); grp.appendChild(d);
        }
        g.appendChild(grp); list.appendChild(g);
      }
      const st = add('p', 'a-pz-note'); st.id = 'a-pz-status';
      if (status === 'reading') st.textContent = T('plaza.reading');
      list.appendChild(st);
      for (const { s, r, error } of lists){
        const g = add('div', 'a-pz-src'); g.dataset.source = s.id;
        const gt = add('div', 'gtitle', lang(s.name) || (s.builtIn ? 'Modu' : s.address));
        g.appendChild(gt);
        if (!s.builtIn) gt.appendChild(add('span', 'a-pz-notours', T('plaza.notours')));
        // why this list is as it is: offline with the last one, a list this Modu cannot read, lines it dropped
        const why = error === 'format' ? T('plaza.format') : error === 'timeout' ? T('plaza.slow') : error && r ? T('plaza.offline') : error ? T('plaza.offline.none') : '';
        if (why) g.appendChild(add('p', 'a-pz-note a-pz-why', why));
        if (r && r.ok && r.api && r.api.search) g.appendChild(searchBox(s, installed));
        const grp = add('div', 'group');
        const entries = r && r.ok ? r.entries : [];
        for (const e of entries) grp.appendChild(row(s, e, installed));
        if (!entries.length && !error) grp.appendChild(add('div', 'empty', T('plaza.empty')));
        if (grp.childNodes.length) g.appendChild(grp);
        if (r && r.dropped) g.appendChild(add('p', 'a-pz-note', T('plaza.dropped', { n: r.dropped })));
        if (r && r.over) g.appendChild(add('p', 'a-pz-note', T('plaza.over', { n: r.over, max: p.STORE_LINES })));
        if (r && r.more) g.appendChild(add('p', 'a-pz-note', T('plaza.more')));
        if (!s.builtIn){ const b = add('button', 'a-pz-rmsrc', T('plaza.source.remove')); b.type = 'button'; b.onclick = () => dropSource(s); g.appendChild(b); }
        list.appendChild(g);
      }
      list.appendChild(sourceBox());
      if (had){ const back = list.querySelector(`[data-keep="${had}"]`); if (back){ try { back.focus({ preventScroll: true }); } catch {} } }
    }
    // one item: its picture, its name and author line, its words, and what she can do with it
    function row(s, e, installed){
      const l = e.line, st = p.state(e, s, installed);
      const d = document.createElement('div'); d.className = 'opt a-pz-it'; d.dataset.id = l.id;
      const shot = document.createElement('div'); shot.className = 'a-pz-shot';
      if (e.preview){ const img = document.createElement('img'); img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer'; img.crossOrigin = 'anonymous'; img.src = e.preview; img.onerror = () => img.remove(); shot.appendChild(img); }
      d.appendChild(shot);
      const tx = document.createElement('div'); tx.className = 'a-pz-tx';
      const mine = st.installed || st.elsewhere;
      const b = document.createElement('b'); b.textContent = lang(l.title) || (mine && lang(mine.item.title)) || l.id; tx.appendChild(b);
      if ((newIds[s.id] || []).includes(l.id)){ const n = document.createElement('span'); n.className = 'a-pz-new'; n.textContent = T('plaza.new'); b.appendChild(n); }
      if (!e.removed){
        const by = document.createElement('span'); by.className = 'a-pz-by'; by.textContent = l.author + (e.ours ? '' : ' · ' + T('plaza.notours')); tx.appendChild(by);
        const w = lang(l.words); if (w){ const sm = document.createElement('small'); sm.textContent = w; tx.appendChild(sm); }
      } else {
        const g = document.createElement('span'); g.className = 'a-pz-gone'; g.textContent = T('plaza.removed'); b.appendChild(g);
        const w = lang(l.why); if (w){ const sm = document.createElement('small'); sm.textContent = w; tx.appendChild(sm); }
      }
      if (st.elsewhere && !e.removed){ const sm = document.createElement('small'); sm.className = 'a-pz-same'; sm.textContent = T('plaza.same.note'); tx.appendChild(sm); }
      d.appendChild(tx);
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'val a-pz-act';
      if (e.removed){
        btn.textContent = T('plaza.removed'); btn.disabled = true;
        if (st.installed || st.elsewhere){ btn.disabled = false; btn.textContent = T('plaza.removed.go'); btn.dataset.do = 'beauty'; btn.onclick = () => ctx.go('beauty'); }
      } else if (e.later){ btn.textContent = T('plaza.later'); btn.disabled = true; }
      else if (st.update && !safe()){ btn.textContent = T('plaza.update'); btn.dataset.do = 'update'; btn.onclick = () => take(s, e, null); }
      else if (st.installed){ btn.textContent = T('plaza.added'); btn.disabled = true; }
      else if (safe()){ btn.textContent = T('plaza.add'); btn.disabled = true; }
      else { btn.textContent = T('plaza.add'); btn.dataset.do = 'add'; btn.onclick = () => take(s, e, st.elsewhere); }
      if (busy === s.id + '|' + l.id){ btn.disabled = true; btn.textContent = T('plaza.getting'); }
      d.appendChild(btn);
      return d;
    }
    // ---- one tap to add: ModuPlaza fetches and holds the file to its line, the importer takes it, 美化's sheet asks ----
    const say = code => T(({ timeout: 'plaza.bad.slow', line: 'plaza.bad.line', 'too-big': 'plaza.bad.big', removed: 'plaza.removed', notitem: 'plaza.bad.notitem', shape: 'plaza.bad.notitem' })[code] || 'plaza.bad.net');
    async function take(s, e, elsewhere){
      if (busy || safe()) return;
      if (elsewhere && !(await ask(T('plaza.same', { name: lang(elsewhere.item.title) || elsewhere.item.id }), T('plaza.same.go')))) return;
      busy = s.id + '|' + e.line.id; draw();
      try {
        let got;
        try { got = await p.fetchItem(e); }
        catch(err){ ctx.toast(say(err && err.code)); return; }
        if (typeof core.stageImport !== 'function' || typeof core.stageImport.apply !== 'function'){ ctx.toast(T('plaza.bad.nolook')); return; }
        // the importer stages it as 美化's 导入美化包 does; a file its 美化包 kind refused comes back with her words
        let staged;
        try { staged = await core.stageImport([got.file]); }
        catch(err){ const f = ((err && err.failed) || []).find(x => x.kind === 'look' || x.kind === 'box'); ctx.toast(f && f.said ? f.said : T('plaza.bad.nolook')); return; }
        // an app or a game is the importer's box kind; a look is 美化's, as before
        const kind = B() && (e.line.kind === 'app' || e.line.kind === 'game') ? 'box' : 'look';
        const refused = ((staged && staged.failed) || []).find(x => x.kind === kind);
        if (refused){ ctx.toast(refused.said || T('plaza.bad.nolook')); return; }
        const it = ((staged && staged.items) || []).find(x => x.kind === kind);
        if (!it){ ctx.toast(T('plaza.bad.nolook')); return; }
        if (kind === 'box') pendingFrom = { id: e.line.id, from: { source: s.id, way: 'list' } };
        busy = ''; draw();
        const [r] = await core.stageImport.apply({ items: [it] });
        if (r && r.ok) await p.markGot(s.id, e.line.id, e.line.version);
        else if (r && r.code !== 'not-now' && r.said) ctx.toast(r.said);
      } finally { busy = ''; if (!gone) draw(); }
    }
    function ask(text, yes){
      return new Promise(res => {
        let done = false; const end = v => { if (!done){ done = true; res(v); } };
        ctx.sheet(`<h3>${esc(T('plaza.title'))}</h3><p id="a-pz-ask">${esc(text)}</p><button class="btn" id="a-pz-yes">${esc(yes)}</button><button class="btn2" data-close id="a-pz-no">${esc(T('cancel'))}</button>`, s => {
          s.querySelector('#a-pz-yes').onclick = () => { ctx.closeSheet(); end(true); };
          s.querySelector('#a-pz-no').addEventListener('click', () => end(false));
        });
        setTimeout(() => end(false), 120000);
      });
    }
    // ---- a source that offers search: a box; its answer is drawn as the same rows ----
    // what she searched for and what came back, per source: kept across a redraw (a list read that lands later redraws all)
    const searched = {};
    function searchBox(s, installed){
      const f = document.createElement('form'); f.className = 'opt a-pz-search';
      const inp = document.createElement('input'); inp.type = 'search'; inp.maxLength = 60; inp.placeholder = T('plaza.search.place'); inp.setAttribute('aria-label', T('plaza.search'));
      inp.dataset.keep = 'q-' + s.id; inp.value = typing[s.id] || ''; inp.oninput = () => { typing[s.id] = inp.value; };
      const b = document.createElement('button'); b.type = 'submit'; b.className = 'val'; b.textContent = T('plaza.search');
      const out = document.createElement('div'); out.className = 'group a-pz-found';
      f.append(inp, b);
      const note = document.createElement('p'); note.className = 'a-pz-note a-pz-searchnote'; note.textContent = T('plaza.search.note', { name: lang(s.name) || s.address });
      const wrap = document.createElement('div'); wrap.append(f, note, out);
      const show = (found, mine) => {
        out.textContent = '';
        if (!found) return;
        if (!found.length){ const n = document.createElement('div'); n.className = 'empty'; n.textContent = T('plaza.search.none'); out.appendChild(n); }
        for (const e of found) out.appendChild(row(s, e, mine));
      };
      const was = searched[s.id];
      if (was){ if (!(s.id in typing)) inp.value = was.q; show(was.found, installed); }
      f.onsubmit = async ev => {
        ev.preventDefault(); const q = inp.value.trim(); if (!q) return;
        delete searched[s.id]; show(null);
        let found = [];
        try { found = await p.search(s.id, q); } catch { ctx.toast(T('plaza.bad.net')); return; }
        searched[s.id] = { q, found };
        // drawn into whichever box is on screen now (a redraw may have replaced this one meanwhile)
        const mine = await p.installed().catch(() => []);
        const box = el.querySelector(`.a-pz-src[data-source="${s.id}"] .a-pz-found`) || out;
        if (box === out) show(found, mine);
        else { box.textContent = ''; if (!found.length){ const n = document.createElement('div'); n.className = 'empty'; n.textContent = T('plaza.search.none'); box.appendChild(n); } for (const e of found) box.appendChild(row(s, e, mine)); }
      };
      return wrap;
    }
    // ---- another source, by address ----
    function sourceBox(){
      const g = document.createElement('div'); g.className = 'a-pz-src a-pz-add';
      const gt = document.createElement('div'); gt.className = 'gtitle'; gt.textContent = T('plaza.source.add'); g.appendChild(gt);
      const f = document.createElement('form'); f.className = 'group';
      const o = document.createElement('div'); o.className = 'opt';
      const inp = document.createElement('input'); inp.type = 'url'; inp.id = 'a-pz-addr'; inp.placeholder = T('plaza.source.place'); inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('autocapitalize', 'off');
      inp.dataset.keep = 'addr'; inp.value = addrDraft; inp.oninput = () => { addrDraft = inp.value; };
      const b = document.createElement('button'); b.type = 'submit'; b.className = 'val'; b.id = 'a-pz-addsrc'; b.textContent = T('plaza.source.go'); b.disabled = adding;
      o.append(inp, b); f.appendChild(o); g.appendChild(f);
      const hint = document.createElement('p'); hint.className = 'a-pz-note'; hint.textContent = T('plaza.source.hint'); g.appendChild(hint);
      f.onsubmit = async ev => {
        ev.preventDefault(); const v = inp.value.trim(); if (!v) { inp.focus(); return; }
        if (adding) return;
        adding = true; b.disabled = true;
        const free = () => { adding = false; const now = el.querySelector('#a-pz-addsrc'); if (now) now.disabled = false; };
        let added = false;
        try { await p.addSource(v); added = true; addrDraft = ''; }
        catch(err){ const c = err && err.code; free(); ctx.toast(T(['address', 'have', 'ours', 'pretend', 'format'].includes(c) ? 'plaza.source.bad.' + c : ['shape', 'source'].includes(c) ? 'plaza.source.bad.list' : c === 'timeout' ? 'plaza.slow' : 'plaza.source.bad.reach')); }
        if (added){ free(); ctx.toast(T('plaza.source.done')); fresh = null; await open(); }
      };
      return g;
    }
    async function dropSource(s){
      if (!(await ask(T('plaza.source.remove.ask', { name: lang(s.name) || s.address }), T('plaza.source.remove')))) return;
      await p.removeSource(s.id); ctx.toast(T('plaza.source.removed')); fresh = null; draw();
    }
    // opening the 广场: every source is read now (no-cache); what was new is marked 新 this once, and the dot goes
    async function open(){
      newIds = await p.unseen().catch(() => ({}));
      await draw();
      fresh = [];
      const srcs = await p.sources().catch(() => []);
      await Promise.all(srcs.map(async s => {
        const r = await p.fetchList(s.id, { force: true }).catch(() => null);
        if (r && !gone){ fresh = fresh.filter(x => !(x.source && x.source.id === s.id)).concat([r]); await draw().catch(() => {}); }
      }));
      if (gone) return;
      const after = await p.unseen().catch(() => ({}));
      for (const [k, v] of Object.entries(after)) newIds[k] = [...new Set((newIds[k] || []).concat(v))];
      status = 'done';
      await draw();
      await p.markSeen().catch(() => {});
      if (badge) badge(0);
    }
    open().catch(e => { console.error('广场:', e); status = 'done'; draw().catch(() => {}); });
    const off = core.on((ev, d) => { if (ev === 'records' && d && d.owner === 'her' && d.type === 'plaza' && !busy){ clearTimeout(draw.t); draw.t = setTimeout(() => draw().catch(() => {}), 80); } });
    return () => { gone = true; off(); clearTimeout(draw.t); };
  },
});
})();
