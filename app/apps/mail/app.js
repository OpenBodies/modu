



(function(){
'use strict';
const TYPE = 'letter';
const writing = new Set();   
const views = new Set();     
let watchCtx = null;         
const core = () => window.ModuCore;
const now = () => { const M = core(); return M && M.now ? +M.now() : Date.now(); };   
const his = () => (core() && core().store.name) || '';


const shelved = () => { const a = window.ModuApps && window.ModuApps.get('mail'); return !!(a && a.status !== 'ready'); };
const arrived = r => r.from !== 'him' || (r.text && now() >= (r.due || 0));




const RETRY_MIN = [1, 5, 15, 30, 60], TRIES = 4;
const retryIn = tries => RETRY_MIN[Math.min(Math.max(tries, 1), RETRY_MIN.length) - 1] * 60000;
const held = r => r.from === 'him' && !r.text && (r.status === 'held' || r.status === 'failed');   
const stopped = r => held(r) && (r.stopped || (r.tries || 0) >= TRIES);





const MIN = 60000, HOUR = 60 * MIN;
const DELAY = { here: [5 * MIN, 2 * HOUR], busy: [1 * HOUR, 8 * HOUR], asleep: [6 * HOUR, 20 * HOUR] };
function replyDelay(state, rand = Math.random()){
  const [lo, hi] = DELAY[state] || DELAY.here, u = Math.min(1, Math.max(0, Number(rand) || 0));
  return Math.round(lo * Math.pow(hi / lo, u));
}


function letterRule(name, user){
  return `${user} has written you a letter, not a text message. It is below, as her last message. ` +
    `Write ${name}'s letter back to her, in your own voice. A letter is slower and fuller than texting: ` +
    `a few paragraphs of plain prose. No chat bubbles, no *actions*, no tags. Answer what she wrote, and you ` +
    `may tell her about your own days. Never invent facts about her. Begin by greeting her, end with your ` +
    `name. Write in the language of her letter.`;
}





const bindHis = M => { const to = M.chatOf ? M.chatOf() : null; return { to, R: to ? to.records : M.records, here: () => !to || to.live() }; };

async function writeReply(reply, b0 = null){
  const M = core();
  if (!M || writing.has(reply.id)) return;
  const b = b0 || bindHis(M);
  if (!b.here()) return;   
  writing.add(reply.id);
  const contact = M.currentId, give = b.to && b.to.hold ? b.to.hold() : () => {};
  try {
    const all = await b.R.list(TYPE);
    const hers = all.find(r => r.id === reply.replyTo);
    if (!hers) throw new Error('no letter');
    const earlier = all.filter(r => r.at < hers.at && r.text && arrived(r)).slice(-4)
      .map(r => `${r.from === 'him' ? his() : 'She'} (${new Date(r.at).toISOString().slice(0, 10)}):\n${r.text}`).join('\n\n');
    
    const user = (u => u && u !== 'You' ? u : 'She')(M.userName ? M.userName() : M.store.meta && M.store.meta.user_name);
    const own = async () => {
      const settings = M.loadSettings();
      if (b.to && b.to.same && !b.to.same()){ give(); throw Object.assign(new Error('moved'), { code: 'moved', lease: true }); }
      const messages = M.buildContext({ settings, bubbles: false, emotion: false }).messages;
      messages.push({ role: 'system', content: letterRule(his(), user) + (earlier ? `\n\nYour letters so far (oldest first):\n\n${earlier}` : '') });
      messages.push({ role: 'user', content: hers.text });
      give();   
      { const m = b.to && M.requestMoved ? M.requestMoved({ for: b.to }) : null; if (m) throw m; }   
      const heard = (M.calls && M.calls.note ? M.calls.note('letter', messages, { settings: settings }) : (x => x));   
      return heard(await M.callModel(settings, messages, Object.assign({ max_tokens: 1200 }, b.to ? { for: b.to } : {})));
    };
    
    const a = M.door ? await M.door.ask('letter', { letter: { id: String(hers.id), at: hers.at, text: hers.text }, earlier: all.filter(r => r.at < hers.at && r.text && arrived(r)).slice(-4).map(r => ({ from: r.from === 'him' ? 'him' : 'her', at: r.at, text: r.text })) }, own, b.to ? { for: b.to } : undefined) : { answer: await own() };
    const raw = a.answer && typeof a.answer === 'object' ? String(a.answer.text || '') : a.answer;
    if (a.refused || a.unsupported) throw new Error(a.refused ? 'refused' : 'unsupported');
    const text = M.tidyCJK(M.splitEmotion(String(raw || '')).text.trim());
    if (!text) throw new Error('empty');
    if (M.currentId !== contact || !b.here()) return;   
    
    const r = Object.assign({}, reply, { text, status: 'ready', due: Math.max(reply.due || 0, now()) });
    delete r.retryAt; delete r.why; delete r.stopped;
    await b.R.put(TYPE, r, { app: 'mail' });
    await book(M, [r], '', b.to && b.to.jobs);   
  } catch(e){
    if (e && e.code === 'moved') return;   
    const tries = (reply.tries || 0) + 1, h0 = Object.assign({}, reply, { status: 'held', tries, why: String(e && e.message || e).slice(0, 160) });
    if (tries >= TRIES){ h0.stopped = true; delete h0.retryAt; } else { delete h0.stopped; h0.retryAt = now() + retryIn(tries); }
    if (M.currentId === contact && b.here()){ const h = await b.R.put(TYPE, h0, { app: 'mail' }).catch(() => null); if (h) await book(M, [h], '', b.to && b.to.jobs); }
  } finally {
    give(); writing.delete(reply.id);
  }
}



let round = null;
async function tick(){
  if (round) return round;
  round = (async () => {
    const M = core();
    if (!M || !M.records || !M.store || !M.store.name || shelved()) return;
    const b = bindHis(M);
    let list; try { list = await b.R.list(TYPE); } catch { return; }
    if (!b.here()) return;   
    if (!Array.isArray(list)) return;   
    const paused = !!(M.paused && M.paused());   
    for (const r of list){
      if (paused || r.from !== 'him' || r.text || writing.has(r.id)) continue;
      if (r.status === 'writing' || (held(r) && !stopped(r) && now() >= (r.retryAt || 0))) writeReply(r, b);
    }
    for (const r of list) if (r.from === 'him' && arrived(r) && !r.read && !r.notified){
      if (!b.here()) break;
      await b.R.put(TYPE, Object.assign({}, r, { notified: now() }), { app: 'mail' }).catch(() => {});
      if (watchCtx && watchCtx.notify) watchCtx.notify(watchCtx.T('app.mail.arrived', { name: his() }), { tag: 'modu-mail-' + r.id });
    }
    if (watchCtx && watchCtx.badge) watchCtx.badge(list.filter(r => r.from === 'him' && arrived(r) && !r.read).length);
  })().finally(() => { round = null; });
  await round;
  for (const v of views) v();
}




async function book(M, list, again = '', J = null){   
  const jobs = J || M.jobs; if (!jobs) return;
  for (const r of list){
    if (r.from !== 'him') continue;
    if (held(r) && !stopped(r) && r.retryAt) await jobs.add({ id: `letter-retry-${r.id}-${r.tries || 0}${again}`, owner: 'mail', kind: 'retry', at: r.retryAt }).catch(() => {});
    else if (r.text && !r.notified && r.due) await jobs.add({ id: 'letter-' + r.id + again, owner: 'mail', kind: 'letter', at: r.due }).catch(() => {});
  }
}


if (core() && core().jobs) core().jobs.handle('mail', job => shelved() ? { at: now() + 24 * HOUR } : (job.kind === 'retry' && core().paused && core().paused()) ? { at: now() + 30 * 60000 } : tick());



let wasShelved = null;
if (window.ModuApps && window.ModuApps.on) window.ModuApps.on(ev => {
  if (ev !== 'apps' || !window.ModuApps.get('mail')) return;
  const now0 = shelved(), M = core(); if (now0 === wasShelved) return;
  const before = wasShelved; wasShelved = now0;
  if (M && M.lifeTypes && M.lifeTypes.hold) M.lifeTypes.hold(TYPE, now0);
  if (before && !now0 && M && M.records) tick().then(() => M.records.list(TYPE)).then(l => Array.isArray(l) && book(M, l, '-u' + now())).catch(() => {});
});

ModuApps.register({
  id: 'mail', version: '0.3', icon: 'i-mail', title: 'app.mail', status: 'ready', css: true, records: [TYPE],
  
  writes: { records: ['letter'], events: {}, chat: 'none' },
  jobs: { kinds: ['letter', 'retry'] },   
  replyDelay,               
  check: tick,              
  
  watch(ctx){
    watchCtx = ctx;
    const M = ctx.core;
    let soon = 0; const later = () => { clearTimeout(soon); soon = setTimeout(tick, 50); };
    M.on(ev => { if (ev === 'records' || ev === 'loaded') later(); });
    tick();
  },
  mount(el, ctx){
    const M = ctx.core, T = ctx.T;
    let alive = true, seq = 0, view = { kind: 'list' };
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
    const pad = n => String(n).padStart(2, '0');
    const when = at => { const d = new Date(at); return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
    
    const drafts = ctx.drafts || { get: () => '', set(){}, clear(){}, bind: () => () => {} };

    el.innerHTML = `<div class="pad-top"></div><div class="bar"><button class="back" aria-label="back"><svg class="ic"><use href="#i-back"/></svg></button><div class="title">${esc(T('app.mail'))}</div><div class="sp"><button class="a-mail-pen" aria-label="${esc(T('app.mail.write'))}"><svg class="ic"><use href="#i-pen"/></svg></button></div></div><div class="a-mail-body"></div>`;
    const body = el.querySelector('.a-mail-body'), pen = el.querySelector('.a-mail-pen');
    el.querySelector('.back').onclick = () => { if (view.kind === 'list') ctx.back(); else { view = { kind: 'list' }; render(); } };
    pen.onclick = () => { view = { kind: 'write' }; render(); };
    
    const redraw = () => { if (alive && view.kind !== 'write') render(); };
    const off = M.on((ev, d) => { if (ev === 'records' && d && d.type === TYPE) redraw(); });
    views.add(redraw);

    async function render(){
      if (!alive) return;
      const mine = ++seq;   
      pen.hidden = view.kind !== 'list';
      if (ctx.inner) ctx.inner(view.kind !== 'list', () => { view = { kind: 'list' }; render(); });   
      if (view.kind === 'write') return drawWrite();
      const list = await M.records.list(TYPE);
      if (!alive || mine !== seq) return;
      if (view.kind === 'read'){ const r = list.find(x => x.id === view.id); if (r && arrived(r)) return drawRead(r); view = { kind: 'list' }; }
      drawList(list.slice().reverse());   
    }
    function drawList(list){
      const draft = drafts.get('mail.letter');
      const draftCard = draft ? `<button class="mcard a-mail-card her a-mail-draft"><span class="a-mail-head"><b>${esc(T('app.mail.draft'))}</b></span><span class="a-mail-ex">${esc(draft.replace(/\s+/g, ' ').slice(0, 80))}</span></button>` : '';
      const bindDraft = () => { const d = body.querySelector('.a-mail-draft'); if (d) d.onclick = () => { view = { kind: 'write' }; render(); }; };
      if (!list.length && draft){ body.innerHTML = `<div class="mem">${draftCard}</div>`; bindDraft(); return; }
      if (!list.length){ body.innerHTML = `<div class="mem"><div class="empty">${esc(T('app.mail.empty', { name: his() }))}</div></div>`; return; }
      body.innerHTML = `<div class="mem">${draftCard}${list.map(r => {
        if (r.from === 'him' && !arrived(r)){
          
          if (held(r) && now() >= (r.due || 0)) return writing.has(r.id)
            ? `<div class="mcard a-mail-wait held"><i class="a-mail-dot"></i><span><b>${esc(T('app.mail.held', { name: his() }))}</b><small>${esc(T('app.mail.trying'))}</small></span></div>`
            : `<div class="mcard a-mail-wait held"><span><b>${esc(T('app.mail.held', { name: his() }))}</b><small>${esc(T(stopped(r) ? 'app.mail.held.stopped' : 'app.mail.held.sub', { name: his() }))}</small></span><button class="a-mail-retry" data-id="${esc(r.id)}">${esc(T('app.mail.retry'))}</button></div>`;
          
          const hers = list.find(x => x.id === r.replyTo);
          return `<div class="mcard a-mail-wait"><span><b>${esc(T('app.mail.waiting', { name: his() }))}</b><small>${esc(T('app.mail.waiting.sub', { when: when(hers ? hers.at : r.at) }))}</small></span></div>`;
        }
        const from = r.from === 'him' ? his() : T('app.mail.me');
        const first = (r.text || '').replace(/\s+/g, ' ').slice(0, 80);
        return `<button class="mcard a-mail-card ${r.from === 'him' ? 'him' : 'her'}" data-id="${esc(r.id)}"><span class="a-mail-head"><b>${esc(from)}</b>${r.from === 'him' && !r.read ? `<em class="a-mail-new">${esc(T('app.mail.new'))}</em>` : ''}<small>${esc(when(r.from === 'him' ? r.due : r.at))}</small></span><span class="a-mail-ex">${esc(first)}</span></button>`;
      }).join('')}</div>`;
      body.querySelectorAll('.a-mail-card[data-id]').forEach(b => b.onclick = () => { view = { kind: 'read', id: b.dataset.id }; render(); });
      bindDraft();
      body.querySelectorAll('.a-mail-retry').forEach(b => b.onclick = async () => {
        const h = bindHis(M), r = await h.R.get(TYPE, b.dataset.id); if (!r || writing.has(r.id) || !h.here()) return;
        const p = writeReply(r, h); render(); await p;
      });
    }
    async function drawRead(r){
      const from = r.from === 'him' ? his() : T('app.mail.me');
      body.innerHTML = `<div class="a-mail-sheet"><div class="a-mail-meta"><b>${esc(r.from === 'him' ? T('app.mail.from', { name: from }) : T('app.mail.to', { name: his() }))}</b><small>${esc(when(r.from === 'him' ? r.due : r.at))}</small></div><div class="a-mail-paper">${esc(r.text)}</div></div>`
        + (r.from === 'him' ? `<div class="a-mail-actions"><button class="btn a-mail-answer">${esc(T('app.mail.answer'))}</button></div>` : '');
      const ans = body.querySelector('.a-mail-answer'); if (ans) ans.onclick = () => { view = { kind: 'write' }; render(); };
      
      if (r.from === 'him' && !r.read){ const R = M.records.bound ? M.records.bound() : M.records, was = await R.get(TYPE, r.id); if (was && was.at === r.at && was.from === r.from){ r.read = true; await R.put(TYPE, r, { app: 'mail' }); } }
    }
    function drawWrite(){
      body.innerHTML = `<div class="a-mail-sheet"><div class="a-mail-meta"><b>${esc(T('app.mail.to', { name: his() }))}</b><small>${esc(when(now()))}</small></div><textarea class="a-mail-paper" placeholder="${esc(T('app.mail.placeholder'))}"></textarea></div><div class="a-mail-actions"><button class="btn a-mail-send">${esc(T('app.mail.send'))}</button></div>`;
      const ta = body.querySelector('textarea');
      drafts.bind(ta, 'mail.letter');
      body.querySelector('.a-mail-send').onclick = async () => {
        const h = bindHis(M);   
        const text = ta.value.trim();
        if (!text){ ctx.toast(T('app.mail.blank')); ta.focus(); return; }
        const at = now(), state = M.presence();
        view = { kind: 'list' };
        const mine = await h.R.put(TYPE, { from: 'her', text, at }, { app: 'mail' });
        drafts.clear('mail.letter');
        
        const reply = await h.R.put(TYPE, { from: 'him', replyTo: mine.id, text: '', status: 'writing', at: at + 1, due: at + replyDelay(state), state }, { app: 'mail' });
        ctx.toast(T('app.mail.sent'));
        render();
        writeReply(reply, h);
      };
    }
    render(); tick();
    return () => { alive = false; off(); views.delete(redraw); };
  },
});
})();
