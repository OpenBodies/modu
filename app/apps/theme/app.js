













(function(){
'use strict';
const P = () => window.ModuPlaza && window.ModuPlaza.lists ? window.ModuPlaza : null;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

const lang = m => (m && typeof m === 'object' && (m.zh || m.en || Object.values(m).find(v => typeof v === 'string'))) || '';
const HOUR = 3600e3;
const safe = () => !!(window.ModuSafe && window.ModuSafe.on);


const TABS = ['look', 'app', 'game'];
const TAB_OF = kind => kind === 'look' ? 'look' : kind === 'game' || kind === 'play' ? 'game' : 'app';
const kindOf = l => typeof l.kind === 'string' && l.kind ? l.kind : (p => p[0] === 'modu' ? p[1] : p[2] || '')(String(l.id || '').split('.'));


let badge = null, lastCheck = 0, checking = false;
async function countNew(){ const p = P(); if (!p) return 0; try { const u = await p.unseen(); return Object.values(u).reduce((n, a) => n + a.length, 0); } catch { return 0; } }



async function check(){
  if (checking) return;
  checking = true; lastCheck = Date.now();
  try { await P().fetchList('modu', { force: false }); if (badge) badge(await countNew()); }
  finally { checking = false; }
}





const B = () => window.ModuBox || null;
let pageCtx = null;   
const Tw = (n, v) => pageCtx ? pageCtx.T(n, v) : n;
let pendingFrom = null;   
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
      x.sheet(`<h3 id="a-pz-bx-h"></h3><p class="a-pz-by" id="a-pz-bx-by"></p><p class="packterms" id="a-pz-bx-terms"></p>
        <p class="a-pz-note">${esc(Tw('plaza.box.box'))}</p>
        ${seat && ['plays', 'helps', 'watches'].includes(seat) ? `<p class="a-pz-note a-pz-seat">${esc(Tw('plaza.box.seat.' + seat))}</p>` : ''}
        <div class="gtitle">${esc(Tw(old && fresh.length ? 'plaza.box.update.more' : names.length ? 'plaza.box.asks' : 'plaza.box.asks.none'))}</div>
        <div class="group a-pz-needs" id="a-pz-bx-needs">${needRows(names, on, fresh)}</div>
        <button class="btn" id="a-pz-bx-go">${esc(Tw('plaza.box.install'))}</button><button class="btn2" data-close id="a-pz-bx-no">${esc(Tw('plaza.box.no'))}</button>`, s => {
        
        s.querySelector('#a-pz-bx-h').textContent = Tw(old ? 'plaza.box.update' : 'plaza.box.title', { name: title });
        s.querySelector('#a-pz-bx-by').textContent = Tw('plaza.box.by', { author: item.author }) + (ours ? '' : ' · ' + Tw('plaza.notours'));
        
        s.querySelector('#a-pz-bx-terms').textContent = Tw('beauty.pack.terms', { terms: item.terms });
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
  
  writes: { records: [], mine: ['plaza-source'], events: {}, chat: 'none' },
  
  
  watch(ctx){
    if (ctx && typeof ctx.T === 'function' && typeof ctx.sheet === 'function') pageCtx = ctx;   
    if (!P() || safe()) return;
    badge = ctx.badge;
    check().catch(() => {});
    const c = ctx.core && ctx.core.clock;
    if (c && typeof c.on === 'function') c.on(() => { if (Date.now() - lastCheck >= HOUR) check().catch(() => {}); });
  },
  mount(el, ctx){
    const T = ctx.T, core = ctx.core, p = P();
    pageCtx = ctx;
    let seq = 0, gone = false, fresh = null, newIds = {}, status = 'reading', busy = '', tab = 'look';
    
    let addrDraft = '', adding = false;
    const typing = {};
    const head = `<div class="pad-top"></div>
      <div class="bar"><button class="back" data-go="home" aria-label="back"><svg class="ic"><use href="#i-back"/></svg></button><div class="title">${esc(T('plaza.title'))}</div><div class="sp"></div></div>`;
    if (!p){ el.innerHTML = head + `<div class="list a-pz"><div class="empty">${esc(T('plaza.none'))}</div></div>`; return; }
    
    
    const tabs = `<div class="tabs a-pz-tabs" role="tablist">${TABS.map(t => `<button type="button" role="tab" data-tab="${t}" aria-selected="${t === tab}" class="${t === tab ? 'on' : ''}">${esc(T('plaza.tab.' + t))}</button>`).join('')}</div>`;
    
    el.innerHTML = head + tabs + `<div class="list a-pz"><p class="a-pz-note" id="a-pz-status">${esc(T('plaza.reading'))}</p></div>`;
    el.querySelectorAll('.a-pz-tabs [data-tab]').forEach(b => b.onclick = () => {
      tab = b.dataset.tab;
      el.querySelectorAll('.a-pz-tabs [data-tab]').forEach(x => { const on = x.dataset.tab === tab; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
      draw().catch(() => {});
    });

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
      
      
      
      const boxes = B() ? installed.filter(r => r && r.item && (r.item.kind === 'app' || r.item.kind === 'game') && TAB_OF(r.item.kind) === tab) : [];
      let shown = boxes.length;
      if (boxes.length){
        const g = add('div', 'a-pz-src a-pz-mine'); g.appendChild(add('div', 'gtitle', T('plaza.box.mine')));
        const grp = add('div', 'group');
        for (const r of boxes){
          const d = add('div', 'opt a-pz-it a-pz-box'); d.dataset.box = r.item.id;
          const tx = add('div', 'a-pz-tx'); tx.appendChild(add('b', '', lang(r.item.title) || r.item.id));
          tx.appendChild(add('span', 'a-pz-by', r.item.author + (/^modu\./.test(r.item.id) ? '' : ' · ' + T('plaza.notours'))));
          const runs = !B().runnable || B().runnable(r);   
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
        
        const why = error === 'format' ? T('plaza.format') : error === 'timeout' ? T('plaza.slow') : error && r ? T('plaza.offline') : error ? T('plaza.offline.none') : '';
        if (why) g.appendChild(add('p', 'a-pz-note a-pz-why', why));
        if (r && r.ok && r.api && r.api.search) g.appendChild(searchBox(s, installed));
        const grp = add('div', 'group');
        
        const entries = (r && r.ok ? r.entries : []).filter(e => TAB_OF(kindOf(e.line)) === tab);
        for (const e of entries) grp.appendChild(row(s, e, installed));
        shown += entries.length;
        if (grp.childNodes.length) g.appendChild(grp);
        
        if (!entries.length && !why && s.builtIn && !(r && r.api && r.api.search)) continue;
        if (r && r.dropped) g.appendChild(add('p', 'a-pz-note', T('plaza.dropped', { n: r.dropped })));
        if (r && r.over) g.appendChild(add('p', 'a-pz-note', T('plaza.over', { n: r.over, max: p.STORE_LINES })));
        if (r && r.more) g.appendChild(add('p', 'a-pz-note', T('plaza.more')));
        if (!s.builtIn){ const b = add('button', 'a-pz-rmsrc', T('plaza.source.remove')); b.type = 'button'; b.onclick = () => dropSource(s); g.appendChild(b); }
        list.appendChild(g);
      }
      
      if (!shown && status !== 'reading'){ const n = add('div', 'empty a-pz-none', T('plaza.tab.none.' + tab)); n.dataset.tab = tab; list.insertBefore(n, st.nextSibling); }
      list.appendChild(sourceBox());
      if (had){ const back = list.querySelector(`[data-keep="${had}"]`); if (back){ try { back.focus({ preventScroll: true }); } catch {} } }
    }
    
    function partsLine(ps){
      const known = ['style', 'font', 'icons', 'bubbles'].filter(x => Array.isArray(ps) && ps.includes(x));
      return known.length ? T('plaza.parts', { parts: known.map(x => T('plaza.part.' + x)).join(' · ') }) : '';
    }
    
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
        
        const pl = partsLine(Array.isArray(l.requires) && l.requires.includes('parts/0.1') && Array.isArray(l.parts) ? l.parts : null);
        if (pl){ const sm = document.createElement('small'); sm.className = 'a-pz-parts'; sm.textContent = pl; tx.appendChild(sm); }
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
      
      
      if (kindOf(l) === 'look' && !e.removed && !e.later){
        const open = () => { if (!busy) lookSheet(s, e, p.state(e, s, installed)); };
        if (btn.dataset.do === 'add' || btn.dataset.do === 'update') btn.onclick = ev => { ev.stopPropagation(); open(); };
        d.classList.add('a-pz-look'); d.setAttribute('role', 'button'); d.tabIndex = 0;
        d.onclick = ev => { if (ev.target.closest('button')) return; open(); };
        d.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); open(); } };
      }
      return d;
    }
    
    
    
    
    
    
    
    const gotItems = new Map();   
    let lookSeq = 0;   
    async function lookSheet(s, e, st){
      const sheetNo = ++lookSeq;
      const l = e.line, key = l.id + '@' + l.version, title = lang(l.title) || l.id;
      const L = window.ModuLook, mine = st.installed && !st.update;
      ctx.sheet(`<h3 id="a-pz-lk-h"></h3><p class="a-pz-by" id="a-pz-lk-by"></p><p class="a-pz-terms" id="a-pz-lk-t"></p>
        <div class="a-pz-pv" id="a-pz-pv"><p class="a-pz-note" id="a-pz-pv-say">${esc(T('plaza.look.getting'))}</p></div>
        <p class="a-pz-lk-w" id="a-pz-lk-w"></p>
        <div class="a-pz-foot">${mine ? `<button class="btn" id="a-pz-go">${esc(T('plaza.look.go'))}</button>`
          : `<button class="btn" id="a-pz-wear" disabled>${esc(T(st.update ? 'plaza.look.update.wear' : 'plaza.look.wear'))}</button><button class="btn2" id="a-pz-keep" disabled>${esc(T(st.update ? 'plaza.look.update.add' : 'plaza.look.add'))}</button>`}
        <button class="btn2" id="a-pz-stop" hidden>${esc(T('plaza.look.stop'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button></div>`, async sh => {
        
        sh.querySelector('#a-pz-lk-h').textContent = st.update ? T('plaza.look.update', { name: title }) : title;
        sh.querySelector('#a-pz-lk-by').textContent = T('beauty.pack.by', { author: l.author }) + (e.ours ? '' : ' · ' + T('plaza.notours'));
        const w = lang(l.words); if (w) sh.querySelector('#a-pz-lk-w').textContent = w;
        sh.querySelector('#a-pz-lk-t').textContent = T('beauty.pack.terms', { terms: l.terms });
        const go = sh.querySelector('#a-pz-go'); if (go) go.onclick = () => { ctx.closeSheet(); ctx.go('beauty'); };
        const say = t => { const n = sh.querySelector('#a-pz-pv-say'); if (n) n.textContent = t; };
        let got = gotItems.get(key);
        if (!got){
          
          
          
          const stop = sh.querySelector('#a-pz-stop');
          for (;;){
            const ctl = typeof AbortController === 'function' ? new AbortController() : null;
            if (stop && ctl){ stop.hidden = false; stop.textContent = T('plaza.look.stop'); stop.onclick = () => ctl.abort(); }
            let code = '';
            try { got = await p.fetchItem(e, { signal: ctl ? ctl.signal : undefined, progress: (g, n) => { if (n) say(T('beauty.fonts.got', { n: Math.min(99, Math.round(g * 100 / n)) })); } }); gotItems.set(key, got); }
            catch(err){ code = (err && err.code) || 'reach'; }
            if (stop) stop.hidden = true;
            if (!code) break;
            if (code !== 'cancel' || !stop || sheetNo !== lookSeq){ say(say0(code)); return; }
            say(T('plaza.look.stopped')); stop.hidden = false; stop.textContent = T('plaza.look.again');
            await new Promise(res => { stop.onclick = res; });
            say(T('plaza.look.getting'));
          }
        }
        
        
        if (gone || !sh.querySelector('#a-pz-pv') || sheetNo !== lookSeq) return;
        const c = p.check(got.item, { modu: (document.querySelector('meta[name="modu-version"]') || {}).content });
        if (!c.ok){ const k = 'beauty.pack.bad.' + c.why[0], t = T(k); say(t === k ? T('beauty.pack.bad.other') : t); return; }
        const box = sh.querySelector('#a-pz-pv'); box.textContent = '';
        
        { const ps = typeof p.partsOf === 'function' ? p.partsOf(got.item) : null, n = document.createElement('p');
          n.className = 'a-pz-parts'; n.id = 'a-pz-lk-parts'; n.textContent = partsLine(ps || ['style', 'font', 'icons', 'bubbles']); box.before(n); }
        if (L && typeof L.preview === 'function'){
          
          
          const pkg = got.item.package || {}, ns = L.previewNights(pkg);
          const night = ns.length === 1 ? ns[0] : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day');
          for (const screen of L.PREVIEW_SCREENS || ['home', 'chat']){
            const fig = document.createElement('figure'); fig.className = 'a-pz-cell';
            fig.appendChild(L.preview(pkg, { screen, T }));
            const cap = document.createElement('figcaption'); cap.textContent = T('look.preview.' + screen) + ' · ' + T('look.preview.' + night);
            fig.appendChild(cap); box.appendChild(fig);
          }
        } else box.appendChild(Object.assign(document.createElement('p'), { className: 'a-pz-note', textContent: T('plaza.look.nopreview') }));
        if (safe()) { const n = document.createElement('p'); n.className = 'a-pz-note a-pz-safe'; n.textContent = T('plaza.safe'); box.after(n); return; }
        const wear = sh.querySelector('#a-pz-wear'), keep = sh.querySelector('#a-pz-keep');
        if (wear){ wear.disabled = false; wear.onclick = () => putLook(s, e, st, got, true); }
        if (keep){ keep.disabled = false; keep.onclick = () => putLook(s, e, st, got, false); }
      });
    }
    const say0 = code => T(({ timeout: 'plaza.bad.slow', line: 'plaza.bad.line', 'too-big': 'plaza.bad.big', removed: 'plaza.removed', notitem: 'plaza.bad.notitem', shape: 'plaza.bad.notitem' })[code] || 'plaza.bad.net');
    
    
    async function putLook(s, e, st, got, wear){
      if (busy || safe()) return;
      ctx.closeSheet();
      if (st.elsewhere && !(await ask(T('plaza.same', { name: lang(st.elsewhere.item.title) || st.elsewhere.item.id }), T('plaza.same.go')))) return;
      busy = s.id + '|' + e.line.id; draw();
      try {
        if (typeof core.stageImport !== 'function' || typeof core.stageImport.apply !== 'function'){ ctx.toast(T('plaza.bad.nolook')); return; }
        let staged;
        try { staged = await core.stageImport([got.file]); }
        catch(err){ const f = ((err && err.failed) || []).find(x => x.kind === 'look'); ctx.toast(f && f.said ? f.said : T('plaza.bad.nolook')); return; }
        const refused = ((staged && staged.failed) || []).find(x => x.kind === 'look');
        if (refused){ ctx.toast(refused.said || T('plaza.bad.nolook')); return; }
        const it = ((staged && staged.items) || []).find(x => x.kind === 'look');
        if (!it){ ctx.toast(T('plaza.bad.nolook')); return; }
        busy = ''; draw();
        const [r] = await core.stageImport.apply({ items: [it], how: { seen: true, wear, from: { source: s.id, way: 'list' } } });
        if (r && r.ok){ await p.markGot(s.id, e.line.id, e.line.version); if (r.lines && r.lines[0]) ctx.toast(r.lines[0]); }
        else if (r && r.code !== 'not-now' && r.said) ctx.toast(r.said);
      } finally { busy = ''; if (!gone) draw(); }
    }
    
    const say = code => T(({ timeout: 'plaza.bad.slow', line: 'plaza.bad.line', 'too-big': 'plaza.bad.big', removed: 'plaza.removed', notitem: 'plaza.bad.notitem', shape: 'plaza.bad.notitem' })[code] || 'plaza.bad.net');
    async function take(s, e, elsewhere){
      if (busy || safe()) return;
      if (elsewhere && !(await ask(T('plaza.same', { name: lang(elsewhere.item.title) || elsewhere.item.id }), T('plaza.same.go')))) return;
      busy = s.id + '|' + e.line.id; draw();
      try {
        let got;
        try { got = await p.fetchItem(e, { progress: () => {} }); }   
        catch(err){ ctx.toast(say(err && err.code)); return; }
        if (typeof core.stageImport !== 'function' || typeof core.stageImport.apply !== 'function'){ ctx.toast(T('plaza.bad.nolook')); return; }
        
        let staged;
        try { staged = await core.stageImport([got.file]); }
        catch(err){ const f = ((err && err.failed) || []).find(x => x.kind === 'look' || x.kind === 'box'); ctx.toast(f && f.said ? f.said : T('plaza.bad.nolook')); return; }
        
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
        found = found.filter(e => TAB_OF(kindOf(e.line)) === tab);   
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
        
        const mine = await p.installed().catch(() => []);
        const box = el.querySelector(`.a-pz-src[data-source="${s.id}"] .a-pz-found`) || out;
        if (box === out) show(found, mine);
        else { found = found.filter(e => TAB_OF(kindOf(e.line)) === tab); box.textContent = ''; if (!found.length){ const n = document.createElement('div'); n.className = 'empty'; n.textContent = T('plaza.search.none'); box.appendChild(n); } for (const e of found) box.appendChild(row(s, e, mine)); }
      };
      return wrap;
    }
    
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
