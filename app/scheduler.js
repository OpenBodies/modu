










(function(){
'use strict';
const M = window.ModuCore;
if (!M || !M.clock || !M.reach || !M.useSettings) return;   


try { if (M.door && !M.door.asks.get('diary')) M.door.asks.add('diary', { by: 'phone', context: ['day', 'her'], life: 'evening' }); } catch(e){ console.error(e); }
let P = null;   

function ring(n){
  try {
    if (document.visibilityState !== 'visible' && 'Notification' in window && Notification.permission === 'granted'){
      new Notification(n.title || 'Modu', { body: n.line, tag: n.tag || undefined, icon: 'brand/modu-icon-192.png' }); return;
    }
  } catch {}
  if (P && P.current() !== 'chat') P.toast(n.line);
}
function offers(){
  const A = window.ModuApps; if (!A) return [];
  return A.list().filter(a => a.status === 'ready' && a.invite && a.invite.kind)
    .map(a => Object.assign({}, a.invite, { kind: String(a.invite.kind), app: a.id, words: P.T(a.invite.words || ('invite.' + a.invite.kind)), title: P.T(a.title) }));
}











const PEEK_TYPE = 'peek-notice', MIN = 60000, DAY = 864e5;
const HEAVY = /难过|哭|伤心|分手|生病|病了|疼|难受|焦虑|崩溃|对不起|生气|烦死|累死|去世|葬礼|sad|crying|sorry|hurt/i;
const knob = (name, fallback) => { const v = M.param(name, fallback); return v == null ? fallback : v; };
const rand = () => (M.reach.random || Math.random)();
const tOf = m => { const d = m && M.msgDate(m); return d ? d.getTime() : 0; };

function peekDecide(p, c){
  p = Object.assign({ last: 0, count: 0, seen: 0 }, p || {});
  const first = !p.seen; p.seen++;
  if (c.mood === 'low' || !c.light) return { say: false, p };
  if (p.count && c.at - p.last < 5 * DAY) return { say: false, p };
  const chance = first ? Number(knob('peek.notice_first', 1 / 3)) : c.mood === 'good' ? Number(knob('peek.notice_good', 1 / 6)) : Number(knob('peek.notice_neutral', 1 / 15));
  if ((c.rand || Math.random)() < chance){ p.last = c.at; p.count++; return { say: true, p }; }
  return { say: false, p };
}
let pk = null, pkFor = '', pkLoading = null;
const pkKey = () => (M.currentId || '') + '|' + ((M.store && M.store.name) || '');
function peekLoad(){
  const key = pkKey();
  if (pk && pkFor === key) return Promise.resolve(pk);
  if (pkLoading && pkLoading.key === key) return pkLoading;
  const loading = pkLoading = (async () => {
    let r = null; try { r = await M.records.get(PEEK_TYPE, 'state'); } catch { r = null; }
    if (!r){ let old = null; try { old = await M.reach.state(); } catch {} r = old && old.peek ? Object.assign({}, old.peek) : {}; }   
    const got = Object.assign({ last: 0, count: 0, seen: 0, decided: {} }, r, { v: 1, id: 'state' });
    if (pkKey() !== key) return got;   
    pk = got; pkFor = key;
    return pk;
  })().finally(() => { if (pkLoading === loading) pkLoading = null; });
  loading.key = key;
  return loading;
}
function peekSave(){
  if (!pk || !M.store || !M.store.name || pkFor !== pkKey()) return;   
  const rec = Object.assign({}, pk, { at: M.now().getTime() }); delete rec.rev;
  M.records.commit(PEEK_TYPE, rec, { writer: 'scheduler', app: 'peek' }).catch(e => console.error(e));
}


let pkTop = null;















const PEEK_ANSWER = new Set(['chat', 'reply-later']);



function peekSettle(msgs){
  const pend = pk.pend || {}; let moved = false;
  for (const k of Object.keys(pend)){
    const ans = msgs.find(m => !m.is_user && tOf(m) >= pend[k]); if (!ans) continue;
    pk.last = Math.max(Number(pk.last) || 0, tOf(ans)); pk.count = (Number(pk.count) || 0) + 1; delete pend[k]; moved = true;
  }
  if (moved){ pk.pend = pend; peekSave(); }
}
function peekRule(e, w){
  const at = e.at || 0, t = w && Number.isFinite(w.t) ? w.t : null, who = pkKey();
  if (t == null || !pkTop || pkTop.t !== t || pkTop.key !== who) pkTop = { t, key: who, at };
  else if (at > pkTop.at) pkTop.at = at;
  if (!w || !PEEK_ANSWER.has(w.kind)) return '';                                 
  if (!pk || pkFor !== pkKey()){ peekLoad().catch(() => {}); return ''; }
  const st = M.reach.current(); if (!st) return '';
  const msgs = (M.store.msgs || []).filter(m => !m.is_system);
  const her = [...msgs].reverse().find(m => m.is_user), hisLast = [...msgs].reverse().find(m => !m.is_user), herAt = tOf(her);
  peekSettle(msgs);
  if (!her || herAt <= pkTop.at) return '';                                       
  if (at !== pkTop.at) return '';                                                 
  if (hisLast && tOf(hisLast) >= herAt) return '';                                
  if ((st.invites || []).some(i => i.state === 'open' || i.at >= at)) return '';  
  const key = String(at);
  if (!(key in pk.decided)){
    if (Object.keys(pk.decided).some(k => Math.abs(Number(k) - at) < 30 * MIN)) return '';   
    const r = peekDecide(pk, { at: t == null ? M.now().getTime() : t, mood: M.reach.moodClass(M.personaState()), light: !HEAVY.test(String(her.mes || '')), rand });
    
    
    pk = Object.assign({}, pk, { seen: r.p.seen, decided: Object.assign(pk.decided || {}, { [key]: r.say }), turns: Object.assign({}, pk.turns, { [key]: herAt }) },
      r.say ? { pend: Object.assign({}, pk.pend, { [key]: herAt }) } : {});
    for (const k of Object.keys(pk.decided).sort().slice(0, -40)){ delete pk.decided[k]; delete pk.turns[k]; if (pk.pend) delete pk.pend[k]; }
    peekSave();
  }
  if (!pk.decided[key] || !pk.turns || !(key in pk.turns) || herAt < pk.turns[key]) return '';
  if (msgs.some(m => !m.is_user && tOf(m) >= pk.turns[key])) return '';          
  return peekLine(e.detail, w.she);
}


const PEEK_RULE = 'You do not ask for her phone in return.';
const PEEK_SUGGEST = "Modu's suggestion, not an order: how you take it and whether you mention it are yours.";
const PEEK_CUT = 240;   

function graphemes(s){
  try { if (typeof Intl !== 'undefined' && Intl.Segmenter) return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s), x => x.segment); } catch {}
  return Array.from(s);
}






const PEEK_CTRL = /(?![\u200C\u200D])[\p{Cc}\p{Cf}\p{Cs}]/gu;
const oneLine = s => { const v = String(s).replace(/\s+/g, ' ').replace(PEEK_CTRL, '').replace(/ {2,}/g, ' ').trim(); return /[^\s\u200C\u200D\p{M}]/u.test(v) ? v : ''; };


function fit(g, most, room){
  if (g.length <= most && g.join('').length <= room) return { s: g.join(''), k: g.length };
  let k = Math.min(g.length, most) - 1;
  while (k > 0 && (g.slice(0, k).join('') + '…').length > room) k--;
  return { s: k > 0 ? g.slice(0, k).join('') + '…' : '', k };
}
const PEEK_HEAD = ' looked through your phone', PEEK_NAME = 30, PEEK_TITLE = 20;





function peekLine(d, she){
  const tail = `. ${PEEK_RULE} ${PEEK_SUGGEST}`;
  const name = fit(graphemes(oneLine(she == null ? '' : she)), PEEK_NAME, PEEK_CUT - (PEEK_HEAD + tail).length).s || 'she';
  const head = name + PEEK_HEAD;
  const pre = d && d.kind === 'chat' ? ' and last opened your chat with ' : d && d.kind === 'app' ? ' and last opened your ' : '';
  const g = pre && typeof d.title === 'string' ? graphemes(oneLine(d.title)) : [];
  const room = PEEK_CUT - (head + pre + tail).length;
  if (!g.length || room < 4) return head + tail;
  const t = fit(g, PEEK_TITLE, room);
  return t.k >= 4 || (t.k === g.length && t.s) ? head + pre + t.s + tail : head + tail;
}
M.reach.lend({ peekRule, peekDecide });   
M.on(ev => { if (ev === 'loaded'){ pk = null; peekLoad().catch(() => {}); } });





const heldNotes = [];
function hold(text, o, show){
  const t = M.now().getTime(), away = typeof document === 'undefined' || document.visibilityState !== 'visible';
  if (!away || !M.reach.inQuiet(t) || typeof show !== 'function') return false;
  const tag = o && o.tag, i = tag ? heldNotes.findIndex(n => n.o && n.o.tag === tag) : -1;
  if (i >= 0) heldNotes.splice(i, 1);
  heldNotes.push({ text, o: Object.assign({}, o), show });
  return true;
}


if (M.home && M.home.wake){
  M.on((ev, d) => { if (((ev === 'job' && d && ['add', 'move', 'done', 'drop'].includes(d.op)) || (ev === 'reach' && d && d.op === 'settings') || ev === 'loaded') && M.home.has('wake')) M.home.wake.sync().catch(() => {}); });
  
  M.clock.on(t => { if (!M.home.has('wake') || (M.paused && M.paused()) || (M.reach && M.reach.inQuiet && M.reach.inQuiet(t))) return;
    M.home.wake.due().then(r => { for (const n of (r && r.due) || []) M.bell.ring({ title: n.title || (M.store && M.store.name) || 'Modu', line: n.line || (P ? P.T('home.due', { name: (P.name && P.name()) || (M.store && M.store.name) || '' }) : ''), app: 'home', job: String(n.id), tag: 'modu-home-' + n.id }).catch(() => {});
      
      for (const u of (r && r.unread) || []) M.bell.ring({ title: (M.store && M.store.name) || 'Modu', line: P ? P.T('home.wake.unread', { name: (P.name && P.name()) || (M.store && M.store.name) || '' }) : '', app: 'home', job: String(u.id), tag: 'modu-home-unread-' + u.id }).catch(() => {}); }).catch(() => {}); });
}
M.clock.on(t => { if (!heldNotes.length || M.reach.inQuiet(t)) return; for (const n of heldNotes.splice(0)) { try { n.show(n.text, n.o); } catch(e){ console.error(e); } } });


function inviteCard(d, m){
  const c = m.extra.modu_card, id = c.id || '';
  d.classList.add('invite');
  const state = M.reach.inviteState(id) || 'open';
  if (state !== 'open'){
    const w = state === 'accepted' ? 'invite.done' : state === 'declined' ? 'invite.declined' : 'invite.gone';
    d.textContent = `${m.mes} · ${P.T(w)}`; return d;
  }
  d.textContent = m.mes + ' ';
  const yes = document.createElement('button'), no = document.createElement('button');
  yes.className = 'link inv-yes'; yes.textContent = P.T('invite.yes'); no.className = 'link inv-no'; no.textContent = P.T('invite.no');
  yes.onclick = async () => { const inv = await M.reach.answerInvite(id, 'yes'); P.go('app:' + c.app, { contact: M.currentId, action: inv && inv.pays ? 'invite-pay' : 'invite' }); };
  no.onclick = async () => { await M.reach.answerInvite(id, 'no'); d.textContent = `${m.mes} · ${P.T('invite.declined')}`; };
  d.append(yes, ' ', no);
  return d;
}


function readMark(m){
  if (!(m && m.is_user && m.extra && (m.extra.modu_read || m.extra.modu_asleep))) return null;
  const s = document.createElement('div'); s.className = 'sysline readmark'; s.textContent = P.T(m.extra.modu_read ? 'reach.read' : 'reach.delivered');
  if (!m.extra.modu_read) s.dataset.delivered = ''; return s;
}


const QUIET = [['23:00', '08:00'], ['00:30', '08:00'], ['22:00', '07:00'], ['01:00', '09:00'], ['', '']];


function quietSheet(q){
  const T = P.T, esc = P.esc, now = q[0] && q[0] !== q[1] ? `${q[0]}-${q[1]}` : '-';
  const own = now !== '-' && !QUIET.some(([a, b]) => `${a}-${b}` === now);
  const keep = v => { M.saveReach({ quiet: v[0] === v[1] ? ['00:00', '00:00'] : v }); render(); };
  P.sheet(`<h3>${esc(T('reach.quiet.pick'))}</h3><div class="opts">${QUIET.map(([a, b]) => { const v = a ? `${a}-${b}` : '-';
    return `<button data-v="${esc(v)}" data-close class="${v === now ? 'on' : ''}">${esc(a ? T('reach.quiet.range', { from: a, to: b }) : T('reach.quiet.none'))}</button>`; }).join('')}</div>
<div class="gtitle ao-own">${esc(T('reach.quiet.own'))}</div>
<div class="ao-range" data-quiet-own><label><span>${esc(T('options.range.from'))}</span><input type="time" data-qf value="${esc(own ? q[0] : '')}"></label><label><span>${esc(T('options.range.to'))}</span><input type="time" data-qt value="${esc(own ? q[1] : '')}"></label></div>
<button class="btn" data-qsave>${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => keep(b.dataset.v === '-' ? ['00:00', '00:00'] : b.dataset.v.split('-')));
    el.querySelector('[data-qsave]').onclick = () => {
      const f = el.querySelector('[data-qf]').value.slice(0, 5), t = el.querySelector('[data-qt]').value.slice(0, 5);
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(f) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)){ P.toast(T('options.range.bad')); return; }
      keep([f, t]); const c = el.querySelector('.btn2[data-close]'); if (c) c.click();   
    };
  });
}

function awayWords(){ const h = Number(M.param('initiative.catchup_after_hours', 20)) || 20; return h % 24 === 0 ? P.T('reach.away.days', { n: h / 24 }) : P.T('reach.away.hours', { n: h }); }

const lines = list => list.flatMap(s => String(s || '').split(/(?<=[。；])/)).map(s => s.trim().replace(/；$/, '。')).filter(Boolean);
let sideWhy = null;   
let sideKeyCleared = false;   
function render(){
  const box = P.$('reachBlock'); if (!box) return;
  const T = P.T, esc = P.esc, name = P.name() || '他', r = M.loadReach(), s = P.settings();
  const cap = M.reach.cap(), q = M.param('initiative.quiet_hours', ['00:30', '08:00']) || [], side = s.side && s.side.endpoint;
  const sw = on => `<span class="switch${on ? ' on' : ''}"></span>`;
  
  
  
  
  const sd = (s.side && s.side.endpoint ? s.side : s.sideDraft) || null, drafting = !side && !!(sd && (sd.endpoint || sd.key || sd.model));
  const MS = window.ModuModelSetup, ssvc = MS ? (sd && sd.endpoint ? MS.svcOf(sd) : box.dataset.svc || M.modelServices[0].id) : 'own';
  box.innerHTML = `<div class="gtitle">${esc(T('reach.title', { name }))}</div>
<div class="group">
  <button class="opt" data-r="on"><span style="flex:1"><span>${esc(T('reach.on', { name }))}</span><small>${esc(T('reach.on.sub', { name }))}</small></span>${sw(r.on !== false)}</button>
  <button class="opt" data-r="cap"><span>${esc(T('reach.cap'))}</span><span class="val">${esc(r.on === false ? T('reach.cap.off') : T('reach.cap.n', { n: cap }))}</span></button>
  <button class="opt" data-r="quiet"><span>${esc(T('reach.quiet'))}</span><span class="val">${esc(q[0] && q[0] !== q[1] ? T('reach.quiet.range', { from: q[0], to: q[1] }) : T('reach.quiet.none'))}</span></button>
  <button class="opt" data-r="notices"><span style="flex:1"><span>${esc(T('reach.notice'))}</span><small>${esc(T('reach.notice.sub'))}</small></span>${sw(!!r.notices)}</button>
  <button class="opt" data-r="pause"><span style="flex:1"><span>${esc(T('reach.pause'))}</span><small>${esc(T('reach.pause.sub', { name }))}</small></span>${sw(!!r.paused)}</button>
</div>
<div class="foot" data-reach-foot>${lines([T('reach.cap.foot', { name }), T('reach.quiet.foot', { name }), T('reach.away.foot', { name, n: M.param('initiative.flood_cap', 3), away: awayWords() }), T('reach.pause.foot', { name }), T('reach.wake.shut', { name }), T('reach.notice.locked')]).map(esc).join('<br>')}</div>
<div class="gtitle">${esc(T('side.title'))}</div>
<div class="group">
  <button class="opt choice${side || drafting || box.dataset.other ? '' : ' on'}" data-side="same"><span class="dot"></span><span style="flex:1"><span>${esc(T('side.same'))}</span><small>${esc(T('side.sub', { name }))}</small></span></button>
  <button class="opt choice${side || drafting || box.dataset.other ? ' on' : ''}" data-side="other"><span class="dot"></span><span>${esc(T('side.other'))}</span></button>
  <div data-siderows ${side || drafting || box.dataset.other ? '' : 'hidden'}>
    ${MS ? `<button class="opt" data-sside><span style="flex:1"><span>${esc(T('model.service'))}</span><small>${esc(T('model.how.' + ssvc))}</small></span><span class="val">${esc(MS.svcName(ssvc))} ›</span></button><div class="opt why" data-ssvcwhy hidden></div>` : ''}
    <label class="opt"${ssvc === 'own' ? '' : ' hidden'}><span>${esc(T('side.endpoint'))}</span><input data-sf="endpoint" placeholder="https://…/v1" spellcheck="false" autocapitalize="off" inputmode="url" value="${esc((sd && sd.endpoint) || '')}"></label>
    <label class="opt"><span>${esc(T('side.key'))}</span><input data-sf="key" type="password" autocomplete="off" placeholder="${esc(T('settings.key.empty'))}" value="${esc((sd && sd.key) || '')}"></label>
    <label class="opt"><span>${esc(T('side.model'))}</span><input data-sf="model" spellcheck="false" autocapitalize="off" placeholder="${esc(T('model.name.empty'))}" value="${esc((sd && sd.model) || '')}"></label>
    ${MS ? `<button class="opt" data-sfetch><span>${esc(T('model.fetch'))}</span><span class="val">›</span></button><div class="opt why" data-sfetchwhy hidden></div>` : ''}
    <div class="opt sub" data-sdraft${drafting ? '' : ' hidden'}>${esc(T('side.draft'))}</div>
  </div>
</div>
<div class="foot">${esc(T('side.foot'))}</div>
${meter(T, esc, name)}`;
  box.querySelector('[data-r="on"]').onclick = () => { M.saveReach({ on: M.loadReach().on === false }); render(); };
  box.querySelector('[data-r="cap"]').onclick = () => P.choose(T('reach.cap'), [0, 1, 2, 3, 4, 5].map(n => [String(n), n ? T('reach.cap.n', { n }) : T('reach.cap.off')]), String(cap),
    v => { M.saveReach({ cap: Number(v), on: Number(v) > 0 }); render(); });
  box.querySelector('[data-r="quiet"]').onclick = () => quietSheet(q);
  box.querySelector('[data-r="notices"]').onclick = async () => {
    const want = !M.loadReach().notices;
    if (want && 'Notification' in window && Notification.permission === 'default'){ P.toast(T('reach.notice.ask')); try { await Notification.requestPermission(); } catch {} }
    if (want && 'Notification' in window && Notification.permission === 'denied') P.toast(T('reach.notice.denied'));
    M.saveReach({ notices: want }); render();
  };
  box.querySelector('[data-r="pause"]').onclick = () => { M.saveReach({ paused: !M.loadReach().paused }); render(); };
  const sentRow = box.querySelector('[data-cost-open]');
  if (sentRow && P.sheet) sentRow.onclick = () => P.sheet(`<h3>${esc(T('cost.sent'))}</h3>${sentList(T, esc, name)}<button class="btn" data-close>${esc(T('ok'))}</button>`);
  box.querySelector('[data-side="same"]').onclick = () => { const st = P.settings(); st.side = null; delete st.sideDraft; delete box.dataset.other; P.persist(); render(); };
  box.querySelector('[data-side="other"]').onclick = () => { box.dataset.other = '1'; box.querySelector('[data-siderows]').hidden = false; box.querySelector('[data-side="other"]').classList.add('on'); box.querySelector('[data-side="same"]').classList.remove('on'); };
  
  const sideNow = () => { const st = P.settings(), o = Object.assign({}, st.side || st.sideDraft || {}); if (MS && !o.endpoint && ssvc !== 'own') MS.useService(o, ssvc); return o; };
  const keep = o => { const st = P.settings(); if (o.endpoint && o.model){ st.side = o; delete st.sideDraft; } else { st.side = null; st.sideDraft = o; } P.persist(); };
  
  const draftLine = () => { const st = P.settings(), d = box.querySelector('[data-sdraft]'); if (d) d.hidden = !!(st.side && st.side.endpoint) || !st.sideDraft; };
  for (const inp of box.querySelectorAll('[data-sf]')) inp.onchange = () => {
    const o = sideNow(), was = MS ? MS.hostOf(o.endpoint) : '';
    o[inp.dataset.sf] = inp.dataset.sf === 'endpoint' ? M.normEndpoint(inp.value) : inp.value.trim();
    
    const moved = inp.dataset.sf === 'endpoint' && MS && was && MS.hostOf(o.endpoint) !== was && String(o.key || '').trim();
    if (moved){ o.key = ''; box.querySelector('[data-sf="key"]').value = ''; sideKeyCleared = true; MS.showWhy(box.querySelector('[data-ssvcwhy]'), { text: T('model.key.cleared') }); }
    keep(o); draftLine();
    if (inp.dataset.sf === 'endpoint') inp.value = o.endpoint;
    usingAgain(); if (inp.dataset.sf === 'key' && sideKeyCleared){ sideKeyCleared = false; if (MS) MS.showWhy(box.querySelector('[data-ssvcwhy]'), null); }
    if (inp.dataset.sf === 'model'){ sideWhy = null; if (MS) MS.showWhy(box.querySelector('[data-sfetchwhy]'), null); }
  };
  if (!MS) return;
  box.querySelector('[data-sside]').onclick = () => MS.pickService(ssvc, id => {
    const o = sideNow(), cleared = MS.useService(o, id); box.dataset.svc = id; box.dataset.other = '1'; sideWhy = null; keep(o);
    sideKeyCleared = cleared; render();   
  });
  if (sideKeyCleared) MS.showWhy(box.querySelector('[data-ssvcwhy]'), { text: T('model.key.cleared') });
  const why = box.querySelector('[data-sfetchwhy]');
  if (sideWhy) MS.showWhy(why, sideWhy);
  box.querySelector('[data-sfetch]').onclick = () => MS.fetchModels(sideNow(), box.querySelector('[data-sfetch] .val'), why, m => {
    const o = sideNow(); o.model = m.id; keep(o); draftLine(); box.querySelector('[data-sf="model"]').value = m.id; sideWhy = { text: T('model.fetch.picked', { model: m.id }) }; usingAgain();
  }).then(() => { if (!why.hidden && why.dataset.state === 'bad') sideWhy = { text: why.querySelector('.say').textContent, raw: why.querySelector('.raw').textContent }; });
}




const ROWS = { sketch: 'sketch', decider: 'decider', ageout: 'memory', tidy: 'memory', consistency: 'memory', memory: 'memory', evening: 'diary',
  shelf: 'shelf', contacts: 'contacts', calibrate: 'calibrate', reach: 'reach', promise: 'reach', 'reply-later': 'reach', invite: 'reach',
  post: 'post', reaction: 'post', letter: 'letter', app: 'app', call: 'app', peek: 'app', meaning: 'meaning', check: 'check', retry: 'retry' };   
const ORDER = ['sketch', 'decider', 'reach', 'diary', 'post', 'memory', 'shelf', 'contacts', 'calibrate', 'meaning', 'letter', 'app', 'check', 'retry', 'other'];
const pad2 = n => String(n).padStart(2, '0');
const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };

function sentWhen(T, at, now){
  const d = new Date(at), hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`, day = dayOf(at);
  if (day === dayOf(now)) return T('cost.sent.today', { hm });
  if (day === dayOf(now - 864e5)) return T('cost.sent.yesterday', { hm });
  return T('cost.sent.day', { m: d.getMonth() + 1, d: d.getDate(), hm });
}

function costOf(days){
  const o = { chat: 0, side: 0, rows: {}, chars: 0 };
  for (const d of days){ o.chat += d.chat || 0; o.side += d.side || 0; o.chars += (d.in || 0) + (d.out || 0);
    for (const [n, c] of Object.entries(d.by || {})){ const r = ROWS[n] || 'other'; o.rows[r] = (o.rows[r] || 0) + c; } }
  o.k = Math.round(o.chars / 2 / 100) / 10;
  return o;
}


function using(T, esc){
  const st = (P && P.settings && P.settings()) || M.loadSettings(), sm = st.side && st.side.endpoint ? String(st.side.model || st.model || '') : '';
  return `<div class="opt" data-cost-model><span>${esc(T('cost.model.chat'))}</span><span class="val">${esc(String(st.model || '') || T('cost.model.none'))}</span></div>` +
    (sm ? `<div class="opt" data-cost-model><span>${esc(T('side.title'))}</span><span class="val">${esc(sm)}</span></div>` : '');
}
function usingAgain(){
  const g = P && P.$('reachBlock') && P.$('reachBlock').querySelector('[data-cost]'); if (!g) return;
  for (const r of g.querySelectorAll('[data-cost-model]')) r.remove();
  g.insertAdjacentHTML('afterbegin', using(P.T, P.esc));
}
function meter(T, esc, name){
  if (!M.calls || typeof M.calls.days !== 'function') return '';
  const now = M.now().getTime(), today = dayOf(now), from = dayOf(now - 6 * 864e5), days = M.calls.days(14);
  const d = costOf(days.filter(x => x.day === today)), w = costOf(days.filter(x => x.day >= from && x.day <= today));
  const line = (label, c) => `<div class="opt"><span style="flex:1"><span>${esc(label)}</span><small>${esc([T('cost.chat', { n: c.chat }), T('cost.side', { n: c.side }), T('cost.tokens', { k: c.k })].join(' · '))}</small></span></div>`;
  const rows = ORDER.filter(r => d.rows[r]).map(r => `<div class="opt"><span>${esc(T('cost.row.' + r, { name }))}</span><span class="val">${d.rows[r]}</span></div>`).join('');
  
  const n = M.calls.sent().length;   
  return `<div class="gtitle">${esc(T('cost.title'))}</div>
<div class="group" data-cost>${using(T, esc)}${line(T('cost.today'), d)}${rows}${line(T('cost.week'), w)}<button class="opt" data-cost-open><span>${esc(T('cost.sent'))}</span><span class="val">${n ? esc(T('cost.sent.count', { n })) + ' ' : ''}›</span></button></div>
<div class="foot">${esc(T('cost.foot'))}</div>`;
}



function sentList(T, esc, name){
  if (!M.calls || typeof M.calls.sent !== 'function') return '';
  const now = M.now().getTime();
  const sent = M.calls.sent().sort((a, b) => b.at - a.at).map(c => {
    const what = c.turn || c.name === 'reply-later' ? T('cost.chat', { n: 1 }) : T('cost.row.' + (ROWS[c.name] || 'other'), { name });
    return `<div class="opt"><small>${esc(T('cost.sent.line', { time: sentWhen(T, c.at, now), what, n: c.msgs, k: c.chars, model: c.model }))}</small></div>`; }).join('');
  return `<div class="group" data-cost-sent>${sent || `<div class="opt"><small>${esc(T('cost.sent.none'))}</small></div>`}</div>
<div class="foot" style="margin:10px 0 16px">${esc(T('cost.sent.foot'))}</div>`;
}

function init(page){
  if (P) return;
  P = page;
  M.useSettings(page.settings);
  M.bell.set(ring);
  M.noticeRules.add('peeked', peekRule);
  M.reach.invites(offers);
  M.clock.start();
  M.reach.seen().catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden){ M.reach.seen().catch(() => {}); M.clock.tick(); } });
  M.on((ev, d) => { if (ev === 'reach' && d && (d.op === 'read' || d.op === 'invite') && P.redrawChat) P.redrawChat();
    if (ev === 'loaded' || ev === 'reach' || ev === 'params') { if (ev === 'loaded') M.reach.seen().catch(() => {}); if (P.current() === 'settings') render(); } });
  render();
}
window.ModuScheduler = { version: '0.2', init, render, inviteCard, readMark, sendOptions: () => M.reach.sendOptions(), costOf, meter, usingAgain, sentList, ROWS, hold, peek: { rule: peekRule, decide: peekDecide, load: peekLoad, line: peekLine } };
})();
