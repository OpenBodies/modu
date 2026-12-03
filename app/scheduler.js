// The page's side of the one clock and of 主动 (the rules themselves are in the core: app/core/clock.js,
// app/core/reach.js, app/core/jobs.js). The page calls ModuScheduler.init(page) once, with its own small helpers:
//   - starts the one clock (the only timer while the page is open) and ticks it again when she looks;
//   - the bell's ringer: a system notification when the page is out of sight and she allowed it, else the toast;
//   - the peek notice (an app's rule, so the page's, never the core's) and which invites the
//     apps offer (an app's `invite: { kind, words }`);
//   - an app's notice (e.g. a watch's notify) keeps her quiet hours: held while the page is out of sight, shown at their end;
//   - the invite card in the chat (好啊 / 下次吧), and the read mark under her message;
//   - 设置 → 他找你 (on, cap, quiet hours, notices, 暂停) and 小事用的模型 (the side model);
//   - 设置 → 用量: the cost meter, read from the core's one tally (ModuCore.calls.days / calls.sent).
// Notices on a locked phone are not done yet (a native shell would set the bell's ringer).
(function(){
'use strict';
const M = window.ModuCore;
if (!M || !M.clock || !M.reach || !M.useSettings) return;   // a different core keeps its own clock
// the turn door's kind for his evening's diary (the turn door): the page adds it, since its name is an app's and the
// core names no app; `life: 'evening'` is the moment of his life it stands for (his life looks it up by that)
try { if (M.door && !M.door.asks.get('diary')) M.door.asks.add('diary', { by: 'phone', context: ['day', 'her'], life: 'evening' }); } catch(e){ console.error(e); }
let P = null;   // the page: { T, toast, go, sheet, closeSheet, choose, esc, $, settings(), persist(), current(), name() }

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

// --- the peek notice -------------------------------------------------------------------------------------------------
// When she looked through his phone (a quiet `peeked` entry), his next turn may be told so, rarely: 1 in 6 in a
// good mood, 1 in 15 neutral, never low, the first ever about 1 in 3, never twice within 5 days (knobs peek.notice_first,
// peek.notice_good, peek.notice_neutral); only in his answer to her ('chat' or 'reply-later') to her first message after
// the look (peekRule), only when light, never with an invite. It
// never touches his state. Its counters are a record of his own, peek-notice/state.json { v: 1, last, count, seen, decided, turns, pend };
// when that record is missing, they are taken over from the older `peek` field of the core's reach record.
// What he is told (peekLine, below): the fact, with what she opened by kind and title as the screen titles it (the
// entry's detail.kind and detail.title; never a line of a note, a chat, a search or a song), a plain rule, then Modu's
// suggestion, marked as one: his card or his own mind decides how he takes it, or whether he says anything. No mood is set.
const PEEK_TYPE = 'peek-notice', MIN = 60000, DAY = 864e5;
const HEAVY = /难过|哭|伤心|分手|生病|病了|疼|难受|焦虑|崩溃|对不起|生气|烦死|累死|去世|葬礼|sad|crying|sorry|hurt/i;
const knob = (name, fallback) => { const v = M.param(name, fallback); return v == null ? fallback : v; };
const rand = () => (M.reach.random || Math.random)();
const tOf = m => { const d = m && M.msgDate(m); return d ? d.getTime() : 0; };
// pure: should he mention this peek? p: { last, count, seen }; c: { at, mood ('good'|'neutral'|'low'), light, rand } → { say, p }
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
    if (!r){ let old = null; try { old = await M.reach.state(); } catch {} r = old && old.peek ? Object.assign({}, old.peek) : {}; }   // the migration: the core's old field
    const got = Object.assign({ last: 0, count: 0, seen: 0, decided: {} }, r, { v: 1, id: 'state' });
    if (pkKey() !== key) return got;   // Read for him; she opened someone else meanwhile: never kept as the open one's
    pk = got; pkFor = key;
    return pk;
  })().finally(() => { if (pkLoading === loading) pkLoading = null; });
  loading.key = key;
  return loading;
}
function peekSave(){
  if (!pk || !M.store || !M.store.name || pkFor !== pkKey()) return;   // Only the open companion's own record, into his folder
  const rec = Object.assign({}, pk, { at: M.now().getTime() }); delete rec.rev;
  M.records.commit(PEEK_TYPE, rec, { writer: 'scheduler', app: 'peek' }).catch(e => console.error(e));
}
// the newest `peeked` entry the rule has been handed in this build of his prompt: the events block hands a build's entries
// newest first (§23), so the first one is the newest; { t: the build's now (words.t), key: whose, at }
let pkTop = null;
// the notice rule for `peeked` (events 0.2): '' (not this one) or the line his turn gets.
// WHICH REQUEST: the core hands the rule the kind of request being built
// (words.kind, INTERFACES §23). The rule speaks and decides only in his answer to her: 'chat' (his chat turn) or
// 'reply-later' (the reach turn that answers her waiting message). Any other kind (a game move or any app's turn, a reach
// or a wake, an invite, a promise), a kind it does not know and a missing kind (an older core, a self-builder's own core)
// give nothing, decide nothing and use nothing up.
// WHEN: the rule neither decides nor speaks until her newest message is
// later than the look's newest entry. Then it is decided once, on the first answering build after that message while he
// has not yet answered it, and only for the newest entry before her message: one look, one roll, and the line names what
// she opened last. The look waits for her next message, however late, while its entry is still in the event log (7 days).
// DELIVERY: the decision is saved apart from delivery. The line rides each of
// his answering builds (a retry after a failed request, her next message after a reload or a closed tab, a regenerate
// of the answer that carried it) until one message of his exists after the message it was decided for; then never again
// for that look. Nothing is rolled again. The five days count from his answer landing (its own time), settled by
// peekSettle; a look decided and never answered stays decided and undelivered, and nothing is spent.
const PEEK_ANSWER = new Set(['chat', 'reply-later']);
// his answers that landed for a decided look not yet counted (pend: entry → the time of her message it was decided for):
// count and last are taken from his first message after it. Only decisions made by this code are in pend; an older
// record's decisions were counted when they were made.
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
  if (!w || !PEEK_ANSWER.has(w.kind)) return '';                                 // not his answer to her: silent, nothing decided
  if (!pk || pkFor !== pkKey()){ peekLoad().catch(() => {}); return ''; }
  const st = M.reach.current(); if (!st) return '';
  const msgs = (M.store.msgs || []).filter(m => !m.is_system);
  const her = [...msgs].reverse().find(m => m.is_user), hisLast = [...msgs].reverse().find(m => !m.is_user), herAt = tOf(her);
  peekSettle(msgs);
  if (!her || herAt <= pkTop.at) return '';                                       // she has not written since she stopped looking
  if (at !== pkTop.at) return '';                                                 // an older entry before the same message of hers
  if (hisLast && tOf(hisLast) >= herAt) return '';                                // he has answered her newest message already
  if ((st.invites || []).some(i => i.state === 'open' || i.at >= at)) return '';  // never with an invite
  const key = String(at);
  if (!(key in pk.decided)){
    if (Object.keys(pk.decided).some(k => Math.abs(Number(k) - at) < 30 * MIN)) return '';   // one look through his phone, one chance
    const r = peekDecide(pk, { at: t == null ? M.now().getTime() : t, mood: M.reach.moodClass(M.personaState()), light: !HEAVY.test(String(her.mes || '')), rand });
    // one roll (seen), one decision; last and count wait for his answer (pend, peekSettle). turns: for each decided entry,
    // the time of her message it was decided for
    pk = Object.assign({}, pk, { seen: r.p.seen, decided: Object.assign(pk.decided || {}, { [key]: r.say }), turns: Object.assign({}, pk.turns, { [key]: herAt }) },
      r.say ? { pend: Object.assign({}, pk.pend, { [key]: herAt }) } : {});
    for (const k of Object.keys(pk.decided).sort().slice(0, -40)){ delete pk.decided[k]; delete pk.turns[k]; if (pk.pend) delete pk.pend[k]; }
    peekSave();
  }
  if (!pk.decided[key] || !pk.turns || !(key in pk.turns) || herAt < pk.turns[key]) return '';
  if (msgs.some(m => !m.is_user && tOf(m) >= pk.turns[key])) return '';          // he has answered since: never again for this look
  return peekLine(e.detail, w.she);
}
// The line, in this order: the fact, the rule, the suggestion. The fact names the newest entry of the look (what she
// opened last) by kind and title; an entry without them names nothing. The rule is a limit on what he does, not a mood.
const PEEK_RULE = 'You do not ask for her phone in return.';
const PEEK_SUGGEST = "Modu's suggestion, not an order: how you take it and whether you mention it are yours.";
const PEEK_CUT = 240;   // what the core keeps of a notice line: the line is built never to reach its cut
// whole characters (a joined emoji is one), so a cut never leaves half of one
function graphemes(s){
  try { if (typeof Intl !== 'undefined' && Intl.Segmenter) return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s), x => x.segment); } catch {}
  return Array.from(s);
}
// The controls taken out of her name and a title in the line: every control (Cc) and format (Cf) character, the bidi
// marks, embeddings and isolates among them (U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069), zero-width
// spaces and U+FEFF, a lone surrogate (Cs), and every tag character U+E0020 to U+E007F, a subdivision flag's included
// (hidden ASCII a model can read costs more than a flag lost from one line; the flag's
// black flag stays). Kept: the joiners U+200C and U+200D, which a joined emoji needs. A name or title with nothing visible
// left (only joiners, marks or variation selectors) is empty, so her name falls back to 'she'.
const PEEK_CTRL = /(?![\u200C\u200D])[\p{Cc}\p{Cf}\p{Cs}]/gu;
const oneLine = s => { const v = String(s).replace(/\s+/g, ' ').replace(PEEK_CTRL, '').replace(/ {2,}/g, ' ').trim(); return /[^\s\u200C\u200D\p{M}]/u.test(v) ? v : ''; };
// the first whole characters of g, at most `most` of them, in at most `room` code units; when any is left out, the last
// kept is followed by … → { s, k (how many kept) }
function fit(g, most, room){
  if (g.length <= most && g.join('').length <= room) return { s: g.join(''), k: g.length };
  let k = Math.min(g.length, most) - 1;
  while (k > 0 && (g.slice(0, k).join('') + '…').length > room) k--;
  return { s: k > 0 ? g.slice(0, k).join('') + '…' : '', k };
}
const PEEK_HEAD = ' looked through your phone', PEEK_NAME = 30, PEEK_TITLE = 20;
// pure: the line for an entry's detail and her name, never at the core's cut, and the rule sentence never cut. Her name and
// the title are each one line (any run of white space, a line break included, is one space; the controls above taken
// out). Her name: at most 30 whole characters (her profile's limit) and never more than leaves the line with no clause
// whole, else shortened with …. The title: at most 20 whole characters, else 19 and …; then shortened with … to the room
// left; with room for fewer than four characters of it, the clause goes and the line says only that she looked.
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
M.reach.lend({ peekRule, peekDecide });   // the core's older names for these forward here
M.on(ev => { if (ev === 'loaded'){ pk = null; peekLoad().catch(() => {}); } });

// --- an app's notice keeps her quiet hours ---------------------------------------------------------------------------
// A letter that came or an order that arrived is not him writing first, but it would still ping her at night: while the page
// is out of sight inside her quiet hours it is held (one per tag, the newest), and shown when they end (the clock's beat
// looks). In front of her it shows at once. hold(text, o, show) → true when held; show(text, o) is called later.
const heldNotes = [];
function hold(text, o, show){
  const t = M.now().getTime(), away = typeof document === 'undefined' || document.visibilityState !== 'visible';
  if (!away || !M.reach.inQuiet(t) || typeof show !== 'function') return false;
  const tag = o && o.tag, i = tag ? heldNotes.findIndex(n => n.o && n.o.tag === tag) : -1;
  if (i >= 0) heldNotes.splice(i, 1);
  heldNotes.push({ text, o: Object.assign({}, o), show });
  return true;
}
// --- her home server (§41): its copy of what is booked and of her limits; what came due that this phone does not hold --
// With no server bound (or one without `wake`) both calls do nothing and send nothing.
if (M.home && M.home.wake){
  M.on((ev, d) => { if (((ev === 'job' && d && ['add', 'move', 'done', 'drop'].includes(d.op)) || (ev === 'reach' && d && d.op === 'settings') || ev === 'loaded') && M.home.has('wake')) M.home.wake.sync().catch(() => {}); });
  // not while 暂停 is on, and not inside her quiet hours: what came due is read (and rung) once they end
  M.clock.on(t => { if (!M.home.has('wake') || (M.paused && M.paused()) || (M.reach && M.reach.inQuiet && M.reach.inQuiet(t))) return;
    M.home.wake.due().then(r => { for (const n of (r && r.due) || []) M.bell.ring({ title: n.title || (M.store && M.store.name) || 'Modu', line: n.line || (P ? P.T('home.due', { name: (P.name && P.name()) || (M.store && M.store.name) || '' }) : ''), app: 'home', job: String(n.id), tag: 'modu-home-' + n.id }).catch(() => {});
      // he was called for a later and no readable answer came: Modu's one line, once per call (wake.due gives each once)
      for (const u of (r && r.unread) || []) M.bell.ring({ title: (M.store && M.store.name) || 'Modu', line: P ? P.T('home.wake.unread', { name: (P.name && P.name()) || (M.store && M.store.name) || '' }) : '', app: 'home', job: String(u.id), tag: 'modu-home-unread-' + u.id }).catch(() => {}); }).catch(() => {}); });
}
M.clock.on(t => { if (!heldNotes.length || M.reach.inQuiet(t)) return; for (const n of heldNotes.splice(0)) { try { n.show(n.text, n.o); } catch(e){ console.error(e); } } });

// --- the invite card: drawn by the page's neutral card, finished here ------------------------------------------------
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
// the read mark under her message ([no-reply], or he let it sit);
// a message of hers that came while he slept says 已送达 under it until he wakes and reads it (then 已读)
function readMark(m){
  if (!(m && m.is_user && m.extra && (m.extra.modu_read || m.extra.modu_asleep))) return null;
  const s = document.createElement('div'); s.className = 'sysline readmark'; s.textContent = P.T(m.extra.modu_read ? 'reach.read' : 'reach.delivered');
  if (!m.extra.modu_read) s.dataset.delivered = ''; return s;
}

// --- 设置 → 他找你 and 小事用的模型 -------------------------------------------------------------------------------
const QUIET = [['23:00', '08:00'], ['00:30', '08:00'], ['22:00', '07:00'], ['01:00', '09:00'], ['', '']];
// 免打扰: the four ranges as before, 不设, and any two times of her own (a time-range, as an app's option is drawn:
// 从 HH:MM 到 HH:MM). The same time twice is none. Kept through saveReach, as before: loadReach().quiet holds them.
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
      keep([f, t]); const c = el.querySelector('.btn2[data-close]'); if (c) c.click();   // the page's own close (P has no closeSheet)
    };
  });
}
// how long away brings his one message, from the same knob reach reads (initiative.catchup_after_hours, 20)
function awayWords(){ const h = Number(M.param('initiative.catchup_after_hours', 20)) || 20; return h % 24 === 0 ? P.T('reach.away.days', { n: h / 24 }) : P.T('reach.away.hours', { n: h }); }
// the explanation under 他找你 as short lines, one sentence each (a ； ends a line as a 。), with no spaces between them
const lines = list => list.flatMap(s => String(s || '').split(/(?<=[。；])/)).map(s => s.trim().replace(/；$/, '。')).filter(Boolean);
let sideWhy = null;   // what 拉取模型 found for the side model, drawn again when 设置 redraws
let sideKeyCleared = false;   // its key was cleared by a change of service (the line under 服务 says so until she types one)
function render(){
  const box = P.$('reachBlock'); if (!box) return;
  const T = P.T, esc = P.esc, name = P.name() || '他', r = M.loadReach(), s = P.settings();
  const cap = M.reach.cap(), q = M.param('initiative.quiet_hours', ['00:30', '08:00']) || [], side = s.side && s.side.endpoint;
  const sw = on => `<span class="switch${on ? ' on' : ''}"></span>`;
  // the side model is set up as the chat model is (index.html's window.ModuModelSetup): the service by
  // name (地址 only for 自己填), her key, 拉取模型. Until she picks one, OpenRouter (box.dataset.svc keeps a pick not saved yet).
  // The side model goes live only once it has both an address and a model; until then what she typed is a draft
  // (settings.sideDraft), shown here and used by nothing (a model name borrowed from the chat's service would mean nothing)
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
  // the side model as she has it, with the service she picked filled in (its address) when she has not saved one yet
  const sideNow = () => { const st = P.settings(), o = Object.assign({}, st.side || st.sideDraft || {}); if (MS && !o.endpoint && ssvc !== 'own') MS.useService(o, ssvc); return o; };
  const keep = o => { const st = P.settings(); if (o.endpoint && o.model){ st.side = o; delete st.sideDraft; } else { st.side = null; st.sideDraft = o; } P.persist(); };
  // while it is a draft, one line says it is used only once the model name is in
  const draftLine = () => { const st = P.settings(), d = box.querySelector('[data-sdraft]'); if (d) d.hidden = !!(st.side && st.side.endpoint) || !st.sideDraft; };
  for (const inp of box.querySelectorAll('[data-sf]')) inp.onchange = () => {
    const o = sideNow(), was = MS ? MS.hostOf(o.endpoint) : '';
    o[inp.dataset.sf] = inp.dataset.sf === 'endpoint' ? M.normEndpoint(inp.value) : inp.value.trim();
    // under 自己填, another host (relay A → relay B) never gets A's key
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
    sideKeyCleared = cleared; render();   // another service's key is never sent here: cleared, and said so
  });
  if (sideKeyCleared) MS.showWhy(box.querySelector('[data-ssvcwhy]'), { text: T('model.key.cleared') });
  const why = box.querySelector('[data-sfetchwhy]');
  if (sideWhy) MS.showWhy(why, sideWhy);
  box.querySelector('[data-sfetch]').onclick = () => MS.fetchModels(sideNow(), box.querySelector('[data-sfetch] .val'), why, m => {
    const o = sideNow(); o.model = m.id; keep(o); draftLine(); box.querySelector('[data-sf="model"]').value = m.id; sideWhy = { text: T('model.fetch.picked', { model: m.id }) }; usingAgain();
  }).then(() => { if (!why.hidden && why.dataset.state === 'bad') sideWhy = { text: why.querySelector('.say').textContent, raw: why.querySelector('.raw').textContent }; });
}

// --- 设置 → 用量: the cost meter ----------------------------------------------------------------------------------------
// Calls per day by kind, from the core's tally, and what the last calls sent, in brief (never the key, never the whole prompt).
// The address is not shown (an address on 设置 is a developer's word): the model's name only.
const ROWS = { sketch: 'sketch', decider: 'decider', ageout: 'memory', tidy: 'memory', consistency: 'memory', memory: 'memory', evening: 'diary',
  shelf: 'shelf', contacts: 'contacts', calibrate: 'calibrate', reach: 'reach', promise: 'reach', 'reply-later': 'reach', invite: 'reach',
  post: 'post', reaction: 'post', letter: 'letter', app: 'app', call: 'app', peek: 'app', meaning: 'meaning', check: 'check', retry: 'retry' };   // check: 设置's 测试连接; retry: asked again with more room
const ORDER = ['sketch', 'decider', 'reach', 'diary', 'post', 'memory', 'shelf', 'contacts', 'calibrate', 'meaning', 'letter', 'app', 'check', 'retry', 'other'];
const pad2 = n => String(n).padStart(2, '0');
const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
// when a call went, with its day: 今天 10:30 · 昨天 18:49 · 11月1日 10:30
function sentWhen(T, at, now){
  const d = new Date(at), hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`, day = dayOf(at);
  if (day === dayOf(now)) return T('cost.sent.today', { hm });
  if (day === dayOf(now - 864e5)) return T('cost.sent.yesterday', { hm });
  return T('cost.sent.day', { m: d.getMonth() + 1, d: d.getDate(), hm });
}
// → { chat, side, rows: { row: n }, k } for the days given; k = thousands of tokens, about 2 characters a token
function costOf(days){
  const o = { chat: 0, side: 0, rows: {}, chars: 0 };
  for (const d of days){ o.chat += d.chat || 0; o.side += d.side || 0; o.chars += (d.in || 0) + (d.out || 0);
    for (const [n, c] of Object.entries(d.by || {})){ const r = ROWS[n] || 'other'; o.rows[r] = (o.rows[r] || 0) + c; } }
  o.k = Math.round(o.chars / 2 / 100) / 10;
  return o;
}
// which model she is on, at the top of 用量, where she looks at what it costs (the chat's, and the side model's
// when it has its own); usingAgain() redraws only these rows when she changes the model, so a box she is typing in keeps its focus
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
  // 最近发出的 is one row here; a tap opens the list in a sheet (sentList), so 用量 stays short
  const n = M.calls.sent().length;   // every call the tally keeps (calls.sent's own limit), all of them in the list
  return `<div class="gtitle">${esc(T('cost.title'))}</div>
<div class="group" data-cost>${using(T, esc)}${line(T('cost.today'), d)}${rows}${line(T('cost.week'), w)}<button class="opt" data-cost-open><span>${esc(T('cost.sent'))}</span><span class="val">${n ? esc(T('cost.sent.count', { n })) + ' ' : ''}›</span></button></div>
<div class="foot">${esc(T('cost.foot'))}</div>`;
}
// 最近发出的, the list the row opens: each with its day (今天 / 昨天 / 11月1日) and newest first; his reply to her (a
// reply-later: on waking, or one he let sit) is a chat turn, 聊天, not 找你 (the tally marks it `turn`; an older
// entry without the mark is known by its name)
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
