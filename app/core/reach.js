


(function(core){
'use strict';
const { emit, now, store, clone, param, jobs, bell, records, msgDate, gapWords, isoDay, personaState, parseReply,
  tidyCJK, buildContext, appendToChat, writeChat, addChatCard, prompt, sideCall, loadReach, paused, noticeRules, pronouns, ticker,
  setContextBlock, contextBlocks, dayStatus } = core;




















const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const MSG_KINDS = ['reach', 'promise', 'next', 'reply-later'];
const knob = (name, fallback) => { const v = param(name, fallback); return v == null ? fallback : v; };
const rnd = { fn: Math.random };
const R = () => rnd.fn();
const pad = n => String(n).padStart(2, '0');
const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const minuteOf = t => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
const dayOf = t => isoDay(new Date(t));
const endOfDay = t => { const d = new Date(t); d.setHours(23, 59, 59, 0); return d.getTime(); };
const herName = () => { const u = core.userName(); return u !== 'You' ? u : 'her'; };   
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const clockWords = t => { const d = new Date(t); return `${WEEK[d.getDay()]} ${dayOf(t)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

function partOfDay(t){ const h = new Date(t).getHours(); return h < 5 ? 'the middle of the night, dark outside' : h < 9 ? 'early morning' : h < 11 ? 'morning' : h < 13 ? 'around noon' : h < 17 ? 'afternoon' : h < 19 ? 'early evening' : h < 23 ? 'night, dark outside' : 'late at night, dark outside'; }

function statusAt(t){
  let s = null; try { s = dayStatus ? dayStatus(new Date(t)) : null; } catch { s = null; }
  if (!s) return '';
  if (s.presence === 'asleep') return 'asleep';
  return [s.inChat ? '' : s.what || '', s.where ? `at ${s.where}` : '', s.busy ? '(busy, little time to talk)' : ''].filter(Boolean).join(' ');
}


const PLAN = /明天|今晚|晚上|待会|一会|等下|下午|周[一二三四五六日末]|要去|准备|打算|考试|比赛|面试|出差|答辩|体检|见面|旅游|旅行|出去玩|回老家|去[^\s，。！？,.!?]{1,6}(玩|几天|[一两二三四五六七]天|一趟|一周)|deadline|tomorrow|tonight|exam|interview|match|trip|travel/i;
function herThreads(t, o = {}){
  const out = [];
  for (const m of (store.memory || []).filter(m => m && Array.isArray(m.threads) && m.threads.length && !m.closed).slice(-2)) out.push(m.threads.join('; '));
  if (o.memoryOnly) return out;
  const hers = chatMsgs().filter(m => m.is_user && t - tOf(m) < 3 * DAY && t - tOf(m) > 0 && PLAN.test(String(m.mes || ''))).slice(-2);
  for (const m of hers) out.push(`she said (${clockWords(tOf(m))}): "${String(m.mes).replace(/\s+/g, ' ').slice(0, 80)}"`);
  return out;
}
const lastLines = (n = 8) => chatMsgs().slice(-n).map(m => `[${clockWords(tOf(m))}] ${m.is_user ? herName() : store.name}: ${String(m.mes || '').replace(/\s+/g, ' ').slice(0, 120)}`).join('\n');


const TYPE = 'reach';
let st = null, stFor = '';

const blank = () => ({ v: 1, id: 'state', at: 0, days: {}, lastSent: 0, skips: [], invites: [], missed: [], ignored: {}, declinedDay: '', backoff: { until: 0, n: 0 }, marks: {}, status: '' });
const stKey = () => (core.currentId || '') + '|' + (store.name || '');
async function load(fresh){
  const key = stKey();
  if (st && stFor === key && !fresh) return st;
  let r = null; try { r = await records.get(TYPE, 'state'); } catch {}
  st = Object.assign(blank(), r || {}); stFor = key; written.set(st, sig(st)); return st;
}


const written = new WeakMap(), sig = s => { const x = Object.assign({}, s); delete x.rev; delete x.at; return JSON.stringify(x); };
let saving = Promise.resolve();
function save(){
  if (!st || !store.name) return saving;
  if (written.get(st) === sig(st)) return saving;   
  written.set(st, sig(st));
  const rec = Object.assign({}, st, { at: now().getTime() }); delete rec.rev;
  rec.skips = rec.skips.slice(-100); rec.invites = rec.invites.slice(-40);
  for (const k of Object.keys(rec.days)) if (k < dayOf(now().getTime() - 14 * DAY)) delete rec.days[k];
  
  const R0 = records.bound(), S = st;
  saving = saving.then(() => R0.commit(TYPE, rec, { writer: 'core', app: 'reach' })).then(r => { if (r && r.record) S.rev = r.record.rev; }).catch(e => { if (!(e && e.code === 'moved')) console.error(e); });
  return saving;
}


const MOVED = Object.freeze({ moved: true });
const today = (t, s = st) => { const d = dayOf(t), o = s.days[d] || (s.days[d] = { sent: 0, decided: 0, invites: 0, reads: 0 }); if (o.promises == null) o.promises = 0; return o; };
function skip(why, what, t, note, s = st){
  const e = { at: t || now().getTime(), why: String(why), what: String(what || '') }; if (note) e.note = String(note).slice(0, 80);   
  s.skips.push(e); emit('reach', { op: 'skip', skip: e });
  return e;
}


function quietRange(){ const q = knob('initiative.quiet_hours', ['00:30', '08:00']); return Array.isArray(q) && q.length === 2 ? q.map(hm) : [null, null]; }
function inQuiet(t){
  const [a, b] = quietRange(); if (a == null || b == null || a === b) return false;
  const m = minuteOf(t); return a < b ? m >= a && m < b : m >= a || m < b;
}
function quietEnd(t){
  const b = quietRange()[1]; if (b == null) return t;
  const d = new Date(t); d.setHours(Math.floor(b / 60), b % 60, 0, 0); let e = d.getTime(); if (e <= t) e += DAY; return e;
}


function cap(){
  const r = loadReach(); if (r.on === false) return 0;
  if (r.cap !== null && r.cap !== undefined && r.cap !== '' && Number.isFinite(Number(r.cap))) return Math.max(0, Math.floor(Number(r.cap)));
  const c = Number(knob('initiative.default_cap', 2)), pd = knob('initiative.per_day', null);
  const hi = Array.isArray(pd) && Number.isFinite(Number(pd[1])) ? Number(pd[1]) : Infinity;
  return Math.max(0, Math.min(Number.isFinite(c) ? c : 2, hi));
}
const chatMsgs = () => (store.msgs || []).filter(m => !m.is_system);
const lastMsg = () => { const a = chatMsgs(); return a[a.length - 1] || null; };
const tOf = m => { const d = m && msgDate(m); return d ? d.getTime() : 0; };


function limits(t, o = {}){
  if (paused()) return 'paused';
  if (inQuiet(t)) return 'quiet';
  if (o.force) return '';
  if (loadReach().on === false) return 'off';
  if (st.backoff.until > t) return 'backoff';
  if (today(t).sent >= cap()) return 'cap';
  if (st.lastSent && t - st.lastSent < Number(knob('initiative.min_gap_min', 120)) * MIN) return 'gap';
  const last = lastMsg();
  if (knob('initiative.never_chase_twice', true) !== false && last && !last.is_user && last.extra && last.extra.modu_reach) return 'chase';
  if (last && last.is_user && last.extra && last.extra.modu_asleep && !last.extra.modu_read) return 'waiting';   
  const ps = personaState(); if (ps.presence === 'asleep') return 'asleep';
  return '';
}




const TOLD = {
  
  reach: 'Nobody asked you anything: you are writing to {{user}} first, because of something in your own day{{why}}. It is {{now}}, {{part}}{{status}}. Write one short message, the way you would really text her now, from where you are. Never a check-in, never about the silence itself, never a reproach.',
  
  'reach-keep': 'The chat above is what you two really said; its last lines:\n{{last_lines}}\nNever ask her for something she already told you there, never ask again what you already asked, and never greet her as if she just arrived (no 来啦 / 回来啦 / 你来了): she has not written. Say only what fits the hour. Do not describe anything of your day that has not happened yet.',
  'reach-threads': 'Still open from her side (you may ask how one of them is going or went, if it fits; at most one, never as a list): {{threads}}',
  
  'reach-away': 'Nobody asked you anything: you are writing to {{user}} first, at a moment while she was away. It is {{now}}, {{part}}{{status}}. She has not written since {{since}}; if she told you what she would be doing, you know where she is, else you do not know why. Write the one short message you would have sent her then, because of something in your own day or something she told you she would be doing: never about the silence itself, never "where are you", never a reproach, never a greeting, and nothing that happens after that moment.',
  
  'reach-away-plans': 'Before she went quiet she told you: {{plans}}. Your message picks that up, as of this moment: how it is going, whether she got there, something about it you thought of. In your own words, with a little of your own day if it fits; never ask what she already told you.',
  'reach-away-mood': 'Since she went quiet you have been feeling {{mood}}; let it show a little in how you write, never as a reproach and never named outright.',
  'reach-promise': 'Earlier you told her: "{{text}}". Now is the time you meant. Keep that promise in one short message, naturally, as a text to her.',
  
  'reach-wake': 'She wrote to you while you were asleep; you have just woken up and are reading it now. Answer her briefly and naturally, as you would on waking; you may say you were asleep, without apologising for it.',
  'reach-woken': 'Her message woke you just now; you were asleep. Answer her briefly and naturally, still a little sleepy, the way you would from bed. Do not pretend you were up.',
  
  'reach-late': 'She wrote to you on {{sent}} while you were asleep, and you are only answering it now ({{now}}, {{later}} later). Answer her now, briefly and naturally, from where you are in your own day; do not pretend it just arrived, and if it fits say in a few words why it took you so long, without a long apology.',
  'reach-reply': 'Earlier you read her last message and did not answer then, because of your own day. Now answer it, briefly and naturally; you may say in passing what kept you, without over-apologising.',
  'reach-pay': 'You would like to offer to pay for something she was just looking at ({{title}}): {{words}}. Write one short line offering it, in your own voice, as a small surprise, never a bill and never a favour she owes. Offer, never press. Do not mention apps or buttons.',
  'reach-invite': 'You would like to ask her to do one thing with you on the phone ({{title}}): {{words}}. Write one short line asking, in your own voice, tied to something specific from today (what you are doing, or something she said). Offer, never press: "要不要", never "快来". Do not mention apps or buttons.',
  
  
  'reach-triggers': ['slot: your own day moved on', 'gap: a quiet stretch went by', 'idle: the chat went quiet a while ago; your day goes on', 'open: a few hours went by since you last talked', 'next: earlier you said you would write again about now', 'due: something you planned is due',
    'away: she has not been around for a while; this is a moment inside that time, and one short message from your own day would be natural now', 'after: she was just looking at something on her phone'].join('\n'),
};
for (const [k, v] of Object.entries(TOLD)) core.prompts.fallback(k, v);
const atWords = t => ({ now: clockWords(t), part: partOfDay(t), status: statusAt(t) ? `; you are ${statusAt(t)}` : '' });
const keepRule = () => prompt('reach-keep', { last_lines: lastLines() || '(nothing yet)' });
const threadsLine = async (t, o) => { const th = herThreads(t, o); return th.length ? prompt('reach-threads', { threads: th.join(' / ') }) : ''; };
const joined = async parts => (await Promise.all(parts)).filter(Boolean).join('\n');


const herPlans = since => chatMsgs().filter(m => m.is_user && tOf(m) <= since && since - tOf(m) < 2 * DAY && PLAN.test(String(m.mes || '')) && !asksAt(String(m.mes || ''))).slice(-2).map(m => String(m.mes).replace(/\s+/g, ' ').slice(0, 80));
const reachTold = (why, t) => joined([prompt('reach', Object.assign({ user: herName(), why: why ? ` (${why})` : '' }, atWords(t))), keepRule(), threadsLine(t)]);


const awayTold = (at, since, o = {}) => joined([prompt('reach-away', Object.assign({ user: herName(), since: clockWords(since) }, atWords(at))),
  (o.plans || []).length ? prompt('reach-away-plans', { plans: o.plans.map(p => `"${p}"`).join(' / ') }) : '',
  o.mood ? prompt('reach-away-mood', { mood: o.mood }) : '', keepRule(), threadsLine(at, { memoryOnly: (o.plans || []).length > 0 })]);
const promiseTold = text => prompt('reach-promise', { text });
const wakeTold = woken => prompt(woken ? 'reach-woken' : 'reach-wake', {});
const lateTold = (sent, t) => prompt('reach-late', { sent: clockWords(sent), now: clockWords(t), later: (t - sent) < 2 * DAY ? `${Math.round((t - sent) / HOUR)} hours` : `${Math.round((t - sent) / DAY)} days` });
const replyTold = () => prompt('reach-reply', {});
const payTold = (words, title) => prompt('reach-pay', { words, title });
const inviteTold = (words, title) => prompt('reach-invite', { words, title });


function pokeOf(o, t){
  const since = who => { const m = [...chatMsgs()].reverse().find(x => who === 'her' ? x.is_user : !x.is_user); return m ? Math.max(0, Math.round((t - tOf(m)) / 1000)) : null; };
  return { reason: o.reason || 'tick', since_last: { her: since('her'), his: since('his') }, quiet_until: null, cap_left: Math.max(0, cap() - today(t).sent),
    due: [].concat(o.due || []).map(String), phone: { screen: null } };
}


async function say(told, o = {}, H = null){
  
  
  
  
  
  
  
  const chat = H || (core.companionOf ? core.companionOf() : null);
  const settings = core.currentSettings(), t = now().getTime();
  const S = st, last0 = lastMsg();
  
  
  
  const door = core.door, out = !!(door && door.outside());
  
  
  
  
  
  const answer = o.kind === 'reply-later' && !out && !!core.photoTurn;
  let built = null, pics = null, d = null;
  const build = p => buildContext(Object.assign({ userName: core.userName(), settings, at: Math.min(Number(o.at) || t, t), kind: o.kind }, p ? { pictures: true } : {}));
  try {
    if (!out){
      if (answer && core.photoTurn(store.msgs, null).meant){
        d = core.partsDecide ? core.partsDecide({ settings }) : { pictures: false, why: 'untried' };
        const ro = chat ? { for: chat } : {};
        if (d.pictures && core.partsDue && core.partsDue(store.msgs, ro).length) await core.partsReady(store.msgs, ro);   
      }
      built = build(!!(d && d.pictures));
      if (answer) pics = core.photoTurn(store.msgs, built, { on: !!(d && d.pictures), words: d ? d.why : '', wake: true });
    }
  } finally { if (o.give) o.give(); }
  const settle = r => pics && core.answeredPics ? core.answeredPics(chat, null, pics, r).catch(e => console.error(e)) : null;
  let raw;
  
  const ask = c => sideCall(o.call || o.kind || 'reach', c.messages.concat([{ role: 'system', content: told }]), Object.assign({ chat: true, turn: o.kind === 'reply-later', max: 400, settings }, chat ? { for: chat } : {}));
  const own = () => pics && core.askPics ? core.askPics(pics, { chat, mine: null, at: t, ctx: built, ask, rebuild: () => build(false) }) : ask(built);
  const live = () => !chat || chat.live();
  const his = async () => live() ? (st || await load()) : S;   
  const keep = s => live() ? save() : saveFor(chat, s);
  try { raw = door ? await door.poke(() => pokeOf(o, t), own, chat ? { for: chat } : undefined) : await own(); }
  catch(e){ if (e && e.code === 'paused') throw e; if (e && e.code === 'moved' && e.lease) return MOVED; const s = await his(); if (s){ s.backoff = { n: s.backoff.n + 1, until: t + Math.min(6 * HOUR, 30 * MIN * Math.pow(2, s.backoff.n)) }; skip('failed', o.kind, t, '', s); await keep(s); } throw e; }
  const s = await his(); if (!s) return null;
  s.backoff = { until: 0, n: 0 };
  const r = parseReply(raw), text = tidyCJK(r.text || '');
  if (!text || r.noReply){ skip('empty', o.kind, t, '', s); await settle(r); return null; }   
  const last = live() ? lastMsg() : last0;
  let due = Number(o.at) || t; if (due < t && inQuiet(due) && !o.asked) due = Math.min(quietEnd(due), t);   
  if (o.since != null && tOf(last) !== o.since){ skip('answered', o.kind, t, '', s); return null; }   
  const at = Math.max(due, tOf(last) + 1);
  const m = { name: chat ? chat.name : store.name, is_user: false, is_name: true, send_date: at, mes: text,
    extra: { modu_emotion: r.emotion, modu_emotion_from: r.labelled ? 'model' : 'none', modu_reach: Object.assign({ kind: o.kind || 'reach' }, o.why ? { why: String(o.why).slice(0, 80) } : {}, o.job ? { job: o.job } : {}) } };
  const here = live();
  
  
  if (here && t - at < 2 * ticker.BEAT) core.publish({ type: 'glance', from: 'phone', kind: o.kind || 'reach', at: t });
  if (chat && chat.gone()) return null;   
  
  
  if (o.still && !(await o.still())){ skip('unsaid', o.kind, t, '', s); await keep(s); return null; }
  await appendToChat(m, { announce: true, to: chat });   
  await settle(r);   
  if (here) core.updatePresence();   
  if (o.count !== false){ today(t, s).sent++; s.lastSent = t; if (dayOf(at) !== dayOf(t)) today(at, s).sent++; }   
  await bookTags({ promises: [], nextContact: r.nextContact }, at, '', s, here ? jobs : core.jobs.bound(chat.records));   
  if (loadReach().notices) bell.ring({ title: chat ? chat.name : store.name, line: text.replace(/\s+/g, ' ').slice(0, 60), app: 'chat', job: o.job || '', tag: 'modu-reach' }).catch(() => {});
  emit('reach', Object.assign({ op: 'sent', kind: o.kind || 'reach', at }, here ? {} : { away: true, companion: chat.id }));
  if (!here){ await saveFor(chat, s); const out = clone(m); awayOut.add(out); return out; }
  return clone(m);
}

const awayOut = new WeakSet();

function saveFor(chat, s){
  if (!chat || !s || chat.gone()) return Promise.resolve();
  const rec = Object.assign({}, s, { at: now().getTime() }); delete rec.rev;
  rec.skips = rec.skips.slice(-100); rec.invites = rec.invites.slice(-40);
  for (const k of Object.keys(rec.days)) if (k < dayOf(now().getTime() - 14 * DAY)) delete rec.days[k];
  return chat.records.commit(TYPE, rec, { writer: 'core', app: 'reach' }).then(r => { if (r && r.record) s.rev = r.record.rev; }).catch(e => console.error(e));
}





async function bookFor(chat, d, hers, folder = false){
  if (!chat || (!folder && chat.live()) || chat.gone() || !d || (core.door && core.door.outside())) return 0;
  let s = null; try { s = Object.assign(blank(), (await chat.records.get(TYPE, 'state')) || {}); } catch { return 0; }
  const r = { promises: (d.extra && d.extra.modu_promises) || [], nextContact: d.extra ? d.extra.modu_next_contact : null };
  const h = hers && hers.is_user && FOR_HIM.test(String(hers.mes || '')) ? hers : null;
  let fromHer = false;
  if (!r.promises.length && h){ r.promises = implied(d.mes, String(h.mes || ''), now().getTime()); fromHer = r.promises.length > 0; }
  if (!r.promises.length && r.nextContact == null) return 0;
  const idOf = m => (m && m.extra && m.extra.modu_id) || '';
  
  
  
  
  for (const m of [d].concat(fromHer ? [h] : [])){
    if (idOf(m)) continue;
    const was = { is_user: m.is_user, send_date: m.send_date, mes: m.mes }, here = chat.live();
    const like = x => !!x && !(x.extra && x.extra.modu_id) && x.is_user === was.is_user && x.send_date === was.send_date && x.mes === was.mes;
    if (!here){ let all = []; try { all = await chat.msgs(); } catch { all = []; } if (all.filter(like).length !== 1) return 0; }
    const id = core.msgId(m);
    let n = 0; try { n = await chat.update(here ? (x => x === m) : like, x => { x.extra = Object.assign({}, x.extra, { modu_id: id }); }); } catch { n = 0; }
    if (n !== 1) return 0;
  }
  r.from = Object.assign({}, idOf(d) ? { reply: idOf(d) } : {}, fromHer && idOf(h) ? { her: idOf(h) } : {});
  await bookTags(r, now().getTime(), h ? String(h.mes || '') : '', s, core.jobs.bound(chat.records), stillFrom(() => chat.msgs(), d, fromHer ? h : null));
  await saveFor(chat, s);
  return r.promises.length + (r.nextContact != null ? 1 : 0);
}
core.reachBookIn = (H, d, hers) => bookFor(H, d, hers, true);


const CN = { 零: 0, 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const num = s => { if (/^\d+(\.\d+)?$/.test(s)) return Number(s); if (s === '十') return 10; const m = /^([一二两三四五六七八九])?十([一二三四五六七八九])?$/.exec(s); if (m) return (m[1] ? CN[m[1]] : 1) * 10 + (m[2] ? CN[m[2]] : 0); return CN[s] != null ? CN[s] : null; };






function promiseAt(text, t, slots, hers){
  const s = String(text || ''); let m;
  if ((m = /([\d.]+|[一二两三四五六七八九十]+)\s*(分钟|分|小时|个小时|钟头|minutes?|mins?|hours?|h)(?![点:：])/i.exec(s)) && !/[点:：]/.test(s.slice(Math.max(0, m.index - 1), m.index))){ const n = num(m[1]); if (n != null) return t + Math.round(n * (/分|min/i.test(m[2]) ? MIN : HOUR)); }
  const own = clockAt(s, t);
  
  
  if (own != null && hers && !DAYPART.test(s)){
    const named = clockAt(hers, t); let best = own;
    if (named != null) for (let k = -2; k <= 2; k++){ const c = own + k * 12 * HOUR; if (c > t && Math.abs(c - named) < Math.abs(best - named)) best = c; }
    if (named != null && Math.abs(best - named) <= 3 * HOUR) return best;
  }
  if (own != null) return own;
  if (/半小时|half an hour/i.test(s)) return t + 30 * MIN;
  const ahead = (slots || []).filter(x => x && x.at > t).sort((a, b) => a.at - b.at), cur = (slots || []).filter(x => x && x.at <= t && (!x.until || t < x.until)).pop();
  const moves = ahead.filter(x => !cur || x.where !== cur.where);
  if (/出门|出发|走之前|走前|动身|上班前|去.{0,8}之?前|before (i|you)? ?(go|leave|head)/i.test(s) && moves.length) return Math.max(t + 5 * MIN, moves[0].at - 10 * MIN);
  if (/到了|到家|到地方|到那|when i (get|arrive)|once i'?m there/i.test(s) && moves.length) return Math.max(t + 5 * MIN, moves[0].at + 15 * MIN);
  if (/忙完|下班|收工|结束|弄完|干完|after work|when i'?m done|finish/i.test(s) && cur){ const end = cur.until || (ahead[0] && ahead[0].at); if (end && end > t) return end + 5 * MIN; }
  if (/一会|待会|等下|等会|马上|soon|in a bit/i.test(s)) return t + 20 * MIN;
  const at = (h, plus) => { const d = new Date(t + (plus || 0)); d.setHours(h, 0, 0, 0); return d.getTime(); };
  if (/明天|明早|tomorrow/i.test(s)) return at(/晚|evening|night/i.test(s) ? 20 : /下午|afternoon/.test(s) ? 15 : 9, DAY);
  if (/晚上|今晚|tonight|evening/i.test(s)){ const e = at(20); return e > t ? e : t + HOUR; }
  if (/下午|afternoon/i.test(s)){ const e = at(15); return e > t ? e : t + HOUR; }
  const named = hers ? clockAt(hers, t) : null; if (named != null && named - t <= DAY) return named;
  return t + HOUR;
}
const DAYPART = /明天|明早|明晚|今天|今晚|今早|早上|早晨|上午|中午|下午|傍晚|晚上|凌晨|半夜|夜里|tomorrow|tonight|today|morning|afternoon|evening|\b(am|pm)\b/i;



const ASKS = /叫我|喊我|叫醒|提醒我|打给我|给我打|打电话给我|来接我|接我|陪我|找我|call me|wake me|remind me|text me|pick me up/i;

const asksAt = hers => !!hers && ASKS.test(hers) && !/昨天|前天|上次|刚才|刚刚|都没|没来|没叫|干嘛|为什么/.test(hers) && clockAt(hers, 0) != null;
const REFUSE = /不行|不要|不能|没法|做不到|办不到|不了|算了|恐怕|不好意思|对不起|抱歉|可能|来不及|出门了|sorry|can'?t|cannot|won'?t|not able/i;

const AGREE = /^(好+[呀啊的吧嘞哒呢~～！!。]*|好的|行+[吧啊]?|可以[呀啊的]?|嗯+[嗯呢]*|ok(ay)?|sure|will do)$|准时|一定|放心|没问题|包在我身上|记住了|收到/i;
const NEAR = 60 * MIN;   


function implied(mes, hers, t){
  if (!asksAt(hers)) return [];
  const lines = String(mes || '').split(/\n+/).map(x => x.trim()).filter(Boolean), named = clockAt(hers, t);
  if (!lines.length || named == null || lines.some(l => REFUSE.test(l))) return [];
  const timed = lines.find(l => clockAt(l, t) != null && Math.abs(promiseAt(l, t, null, hers) - named) <= NEAR);
  if (!timed && !lines.some(l => AGREE.test(l.replace(/[\s，,]+$/, '')))) return [];
  return [(timed || String(hers)).slice(0, 200)];
}

const FOR_HIM = /你|来接|接我|找我|叫我|陪我|给我|提醒我|等我|call me|text me|pick me|wake me|remind me|\byou\b/i;

const CLOCK = /(\d{1,2})\s*[:：]\s*(\d{2})|(\d{1,2}|十[一二]?|[一二两三四五六七八九十])\s*点\s*(半|一刻|三刻|(\d{1,2})\s*分|(\d{2})(?![\d天个号日周])|([二三四五]?十[一二三四五六七八九]?|零[一二三四五六七八九])(?![个天号日周人位块次])\s*分?)?|\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/gi;
function clockAt(text, t){
  const s = String(text || '');
  for (const m of s.matchAll(CLOCK)){
    let h, mi = 0, ap = '';
    if (m[1] != null){ h = Number(m[1]); mi = Number(m[2]); }
    else if (m[3] != null){
      if (m[3] === '一' && !m[4] && !/(凌晨|早上|上午|中午|下午|晚上|夜里|半夜)$/.test(s.slice(Math.max(0, m.index - 3), m.index)) && !/^一点钟/.test(s.slice(m.index))) continue;
      h = /\d/.test(m[3]) ? Number(m[3]) : num(m[3]); mi = m[4] === '半' ? 30 : m[4] === '一刻' ? 15 : m[4] === '三刻' ? 45 : m[5] != null ? Number(m[5]) : m[6] != null ? Number(m[6]) : m[7] != null ? (m[7][0] === '零' ? CN[m[7][1]] : num(m[7])) : 0;
    } else { h = Number(m[8]) % 12; mi = Number(m[9]) || 0; ap = m[10].toLowerCase(); if (ap === 'pm') h += 12; }
    if (h == null || !(h >= 0 && h <= 24) || !(mi >= 0 && mi < 60)) continue;
    
    
    const near = s.slice(Math.max(0, m.index - 4), m.index), PM = /晚上|今晚|明晚|夜里|半夜|下午|傍晚|tonight|evening|afternoon/i, AM = /凌晨|早上|早晨|上午|明早|一早|morning/i, NOON = /中午/;
    const pick = re => re.test(near) || (!PM.test(near) && !AM.test(near) && !NOON.test(near) && [PM, AM, NOON].filter(x => x.test(s)).length === 1 && re.test(s));
    const pm = pick(PM), noon = pick(NOON), am = pick(AM), w = PM.test(near) || AM.test(near) || NOON.test(near) ? near : s;
    if (!ap && pm && h === 12 && /晚上|夜里|半夜|今晚/.test(w)) h = 24;
    else if (!ap && ((pm && h < 12 && !(h <= 3 && /半夜|夜里/.test(w))) || (noon && h < 6))) h += 12;
    const d = new Date(t); d.setHours(0, 0, 0, 0);
    const dayWord = /明天|明早|明晚|tomorrow/i, today = /今天|今晚|今早|tonight|today/i, before = s.slice(Math.max(0, m.index - 8), m.index);
    let c = d.getTime() + (dayWord.test(before) || (!today.test(before) && dayWord.test(s) && !today.test(s)) ? DAY : 0) + h * HOUR + mi * MIN;
    
    if (c <= t && !ap && !pm && !am && !noon && h < 12) while (c <= t) c += 12 * HOUR;
    while (c <= t) c += DAY;
    return c;
  }
  return null;
}




async function bookTags(r, t, hers, s = st, J = jobs, still = null){
  const from = r.from || {}, ptr = Object.assign({}, from.reply ? { reply: from.reply } : {}, from.her ? { her: from.her } : {});
  const undo = async j => { if (!still || !j || !j.id || await still()) return; try { await J.drop(j.id, 'core', 'unsaid', { blank: true }); } catch(e){ console.error(e); } };
  let slots = null;
  if ((r.promises || []).length && core.day){ try { const d = J === jobs ? await core.day.get(dayOf(t)) : core.day.shape(await J.records.get(core.DAY_TYPE, dayOf(t)) || {}); slots = d ? d.slots : null; } catch { slots = null; } }
  let capped = false;
  for (const p of (r.promises || []).slice(0, 3)){
    
    
    if (s && today(t, s).promises >= Number(knob('initiative.promises_per_day', 6))){ Object.assign(skip('promise-cap', 'promise', t, p, s), ptr); capped = true; continue; }
    if (s) today(t, s).promises++;
    const at = promiseAt(p, t, slots, hers);
    
    
    
    const named = asksAt(hers) ? clockAt(hers, t) : null, asked = named != null && Math.abs(at - named) <= NEAR;
    await undo(await J.add({ owner: 'core', kind: 'promise', at, expire: at + DAY, force: true, payload: Object.assign({ text: String(p).slice(0, 200), made: t, due: at }, asked ? { asked: true } : {}, ptr) }));
  }
  if (r.nextContact != null && Number.isFinite(Number(r.nextContact))){
    const at = t + Math.min(24 * 60, Math.max(5, Number(r.nextContact))) * MIN;
    await undo(await J.add({ owner: 'core', kind: 'next', at, expire: at + 3 * HOUR, payload: Object.assign({ min: Number(r.nextContact), made: t }, from.reply ? { reply: from.reply } : {}) }));
  }
  
  if (capped && still && s && !(await still())) blankIn(s, x => (from.reply && x.reply === from.reply) || (from.her && x.her === from.her));
}


function stillFrom(msgs, d, h){
  const was = [[d, d && d.mes], [h, h && h.mes]].filter(([m]) => m && m.extra && m.extra.modu_id).map(([m, mes]) => [m.extra.modu_id, mes]);
  return async () => {
    let list = []; try { list = await msgs(); } catch { return false; }
    for (const [id, mes] of was){ const m = list.find(x => x && x.extra && x.extra.modu_id === id); if (!m || m.mes !== mes || (m.extra.modu_recalled || m.extra.modu_deleted)) return false; }
    return true;
  };
}


function blankIn(s, match){
  let n = 0;
  for (const x of (s && s.missed) || []) if (x && match(x) && x.text){ x.text = ''; n++; }
  for (const x of (s && s.skips) || []) if (x && match(x) && x.note){ delete x.note; n++; }
  return n;
}


async function reachUnsay(H, id){
  if (!id) return 0;
  const match = x => x.reply === id || x.her === id;
  let n = 0;
  const p = H && pendingFor.get(String(H.id || '')); if (p) n += blankIn(p, match);
  if (H && H.gone && H.gone()) return n;
  if (!H || H.same()){
    await load();
    if (!H || H.same()){ const k = blankIn(st, match); if (k){ n += k; await save(); } return n; }
  }
  let s = null; try { s = await H.records.get(TYPE, 'state'); } catch { s = null; }
  if (s){ const k = blankIn(s, match); if (k){ n += k; await saveFor(H, s); } }
  return n;
}
core.reachUnsay = reachUnsay;



async function readLater(t, why, H = null, s = st){
  const away = !!(H && !H.live());
  if (away && H.gone()) return null;
  const msgs = away ? (await H.msgs()).filter(m => !m.is_system) : chatMsgs(), hers = msgs[msgs.length - 1];
  if (!hers || !hers.is_user) return null;
  if (away && hers.extra && hers.extra.modu_read) return null;
  hers.extra = Object.assign({}, hers.extra, { modu_read: t }); if (away) await H.put(hers); else await writeChat();
  emit('reach', Object.assign({ op: 'read', at: t, msg: tOf(hers) }, away ? { away: true, companion: H.id } : {}));
  if (s) today(t, s).reads++;
  const [lo, hi] = [].concat(knob('replies.busy_delay_min', [10, 60])).map(Number);
  let at = t + Math.round(((lo || 10) + R() * Math.max(0, (hi || 60) - (lo || 10))) * MIN);
  if (!away && personaState().presence === 'asleep' && core.day){   at = Math.max(at, t + 6 * HOUR); }
  return (away ? H.jobs : H && H.live() ? H.jobs : jobs).add({ id: 'reply-' + tOf(hers), owner: 'core', kind: 'reply-later', at, payload: { msg: tOf(hers), why: why || 'no-reply' } });   
}




function sendOptions(){
  if (!store.name || paused()) return { next: false, noReply: false, promise: false };
  
  if (core.door && core.door.outside()) return { next: false, noReply: false, later: false, promise: false };
  const t = now().getTime(), on = loadReach().on !== false, ps = personaState();
  const max = Number(knob('replies.read_no_reply.max_per_day', 1));
  
  
  if (!answeredOnce()) return { next: on, noReply: false, later: false, promise: true };
  const later = ps.presence === 'asleep' && String(knob('replies.asleep', 'defer_to_wake')) !== 'reply';
  return { next: on, noReply: !later && on && !!(ps.busy || ps.presence === 'busy') && (!st || today(t).reads < max), later, promise: true };
}

function answeredOnce(){
  let her = false;
  for (const m of store.msgs){ if (!m) continue; if (m.is_user) her = true; else if (her && !m.is_system) return true; }
  return false;
}



async function bookWake(t){
  const msgs = chatMsgs(); let i = msgs.length;
  while (i > 0 && msgs[i - 1].is_user) i--;
  
  const first = msgs.slice(i).find(m => !(m.extra && (m.extra.modu_recalled || m.extra.modu_deleted))); if (!first) return null;
  const k = knob('replies.asleep', 'defer_to_wake'), woke = core.wakeAt ? core.wakeAt(t) : null;
  let at = (woke || t + 6 * HOUR) + Math.round((5 + R() * 15) * MIN), woken = false;
  if (typeof k === 'number' && isFinite(k) && k >= 0){ const n = t + Math.round(k * (0.7 + R() * 0.6) * MIN); if (n < at){ at = n; woken = true; } }
  
  return jobs.add({ id: 'reply-' + tOf(first), owner: 'core', kind: 'reply-later', at, payload: { msg: tOf(first), why: woken ? 'woken' : 'asleep' } });
}




const held = m => !!(m && m.is_user && m.extra && (m.extra.modu_asleep || m.extra.modu_read) && !m.extra.modu_quiet);



const answers = m => core.answersHer(m);
function waitingHers(){ const msgs = chatMsgs(), out = []; for (let i = msgs.length - 1; i >= 0 && !answers(msgs[i]); i--) if (msgs[i].is_user) out.unshift(msgs[i]); return out; }
const looked = new Set();
async function keepHeld(t, H = null){
  const J = H ? H.jobs : jobs;
  const all = waitingHers(), hers = all.filter(held); if (!hers.length) return null;
  const key = tOf(hers[hers.length - 1]); if (looked.has(key) || t - key < 2 * ticker.BEAT) return null;   
  looked.add(key);
  const times = new Set(all.map(tOf));
  let live = []; try { live = (await J.list({ owner: 'core', kind: 'reply-later', state: 'pending' })).filter(j => j.payload && times.has(j.payload.msg) && j.expire == null); } catch {}
  if (live.length || (H && !H.live())) return null;   
  const first = hers[0], asleep = !!(first.extra && first.extra.modu_asleep && !first.extra.modu_read);
  const woke = personaState().presence === 'asleep' && core.wakeAt ? core.wakeAt(t) : null, at = woke ? woke + Math.round((5 + R() * 15) * MIN) : t;
  skip('rebooked', 'reply-later', t);
  return J.add({ id: 'reply-' + tOf(first) + '-' + t.toString(36), owner: 'core', kind: 'reply-later', at, payload: { msg: tOf(first), why: asleep ? 'asleep' : 'no-reply' } });
}


function gapFeeling(ms){
  if (ms == null) return 'you have not talked yet';
  const h = ms / HOUR;
  return h < 1 ? 'a little while; it still feels like now' : h < 6 ? 'a few hours; your day went on' : h < 24 ? 'since earlier today or yesterday; she crosses your mind now and then'
    : h < 72 ? 'a couple of days; you have thought of her' : 'a long time; whatever kept her, you would not reproach her';
}

async function triggerWords(trigger){
  for (const l of (await prompt('reach-triggers', {})).split('\n')){ const i = l.indexOf(':'); if (i > 0 && l.slice(0, i).trim() === trigger) return l.slice(i + 1).trim(); }
  return String(trigger);
}
let deciderHook = null;




async function decide(trigger, t, kinds, o = {}){
  today(o.count || t, o.s || st).decided++;
  const ps = personaState(), p = pronouns(), last = lastLines(8);
  const lm = lastMsg(), st0 = o.count && o.count !== t ? statusAt(t) : '';
  const vars = { char: store.name, user: herName(), pronoun: p.zh || '他', pronoun_en: p.en || 'he/him', now: `${clockWords(t)} (${partOfDay(t)})`,
    status: o.count && o.count !== t ? (st0 ? `${store.name} is ${st0}` : 'your own day went on') : (ps.words || ''), gap: gapFeeling(lm ? t - tOf(lm) : null), trigger: await triggerWords(trigger), last_lines: last || '(nothing yet)',
    threads: herThreads(t).join('\n') || '(none)',
    today_count: String(today(t).sent), cap: String(cap()), invite_kinds: kinds.length ? kinds.join(', ') : 'none', lang: core.chatLanguage ? core.chatLanguage() : '' };
  let raw = '';
  const built = () => { if (o.give) o.give(); };   
  const sink = o.for ? { for: o.for } : {};
  if (deciderHook){ built(); const m = core.requestMoved ? core.requestMoved(sink) : null; if (m) throw m; raw = await deciderHook(vars); }   
  else { const text = await prompt('decider', vars); built(); if (!text) return { do: 'leave', in_min: 0, kind: '', why: 'no prompt' }; raw = await sideCall('decider', [{ role: 'system', content: text }], Object.assign({ max: 120 }, sink)); }
  let j = null; try { j = JSON.parse((/\{[\s\S]*\}/.exec(String(raw || '')) || ['null'])[0]); } catch { j = null; }
  const what = j && ['leave', 'read', 'message', 'invite'].includes(j.do) ? j.do : 'leave';
  return { do: what, in_min: Math.max(0, Math.min(180, Math.round(Number(j && j.in_min) || 0))), kind: String((j && j.kind) || ''), why: String((j && j.why) || '').slice(0, 80) };
}


let inviteSource = () => [];


function invites(fn){ inviteSource = typeof fn === 'function' ? fn : () => []; }
const offered = () => { try { return (inviteSource() || []).filter(x => x && x.kind && x.app); } catch { return []; } };

function inviteRule(s, c){
  const t = c.t, d = dayOf(t), rand = c.rand || Math.random, out = [];
  if (!c.herLastAt || t - c.herLastAt > 3 * DAY) return out;
  const list = s.invites || [];
  if (list.some(i => i.state === 'open')) return out;
  if (s.declinedDay === d) return out;
  if (list.filter(i => dayOf(i.at) === d).length >= Number(knob('invite.per_day', 1))) return out;
  if (list.filter(i => t - i.at < 7 * DAY).length >= Number(knob('invite.per_week', 3))) return out;
  const h = new Date(t).getHours();
  const seen = new Set();
  for (const o of c.offers || []){
    const k = o.kind; if (!k || seen.has(k)) continue;
    if (!c.free && o.gate !== false) continue;                                  
    if (c.stateOk === false && o.gate !== false) continue;                       
    let p = 1;
    if (Array.isArray(o.hours) && o.hours.length === 2 && !(h >= Number(o.hours[0]) && h < Number(o.hours[1]))) continue;   
    if (Array.isArray(o.after) && o.after.length){                              
      const at = Math.max(0, ...o.after.map(a => Number((c.lastIn || {})[a]) || 0));
      if (!at || t - at > Number(o.within_min || 120) * MIN) continue;
    }
    if (o.rare){                                                                
      if (list.filter(i => i.kind === k && t - i.at < 7 * DAY).length >= Number(knob('invite.rare_per_week', 1))) continue;
      p = Number(knob('invite.rare_chance', 0.2));
    }
    seen.add(k);
    const ig = (s.ignored || {})[k]; if (ig && ig.n >= 2 && ig.until > t) p *= 0.5;   
    if (rand() < p) out.push(k);
  }
  return out;
}
async function inviteContext(t){
  const ps = personaState();
  const her = [...chatMsgs()].reverse().find(m => m.is_user);
  const lastIn = {}; try { for (const e of await core.eventList({ days: 1 })) if (e.who === 'her' && e.app && (e.at || 0) > (lastIn[e.app] || 0)) lastIn[e.app] = e.at; } catch {}
  let stateOk = true; const key = knob('invite.state_key', null);
  if (key && core.state){ try { const v = await core.state.get(String(key)); stateOk = !!v && v.value >= Number(knob('invite.state_min', 0)); } catch { stateOk = false; } }
  return { t, offers: offered(), free: ps.presence !== 'asleep' && !ps.busy && ps.presence !== 'busy', herLastAt: Math.max(tOf(her), Number(st.herSeen) || 0), lastIn, stateOk, rand: R };
}
async function invite(kind, t, why, H = null, give = null){ const S0 = st;
  const x = offered().find(o => o.kind === kind); if (!x){ if (give) give(); return null; }
  const m = await say(await (x.pays ? payTold : inviteTold)(x.words, x.title || x.app), { kind: 'invite', why, at: t, give }, H);
  if (!m || m === MOVED) return m === MOVED ? MOVED : null;
  
  const away = !!H && (awayOut.has(m) || !H.live());
  if (away && H.gone()) return null;
  const id = 'inv' + t.toString(36), S = away ? S0 : st, J = H ? H.jobs : jobs;
  S.invites.push(Object.assign({ id, kind, app: x.app, at: t, state: 'open' }, x.pays ? { pays: true } : {})); today(t, S).invites++;
  await addChatCard({ kind: 'invite', app: x.app, line: x.words, id, type: kind }, away ? { to: H } : {});
  if (away){ await J.add({ id: 'invite-end-' + id, owner: 'core', kind: 'invite-end', at: endOfDay(t), payload: { invite: id } }); emit('reach', { op: 'invite', invite: id, kind, at: t, away: true, companion: H.id }); await saveFor(H, S); return id; }
  await J.add({ id: 'invite-end-' + id, owner: 'core', kind: 'invite-end', at: endOfDay(t), payload: { invite: id } });
  emit('reach', { op: 'invite', invite: id, kind, at: t }); await save();
  return id;
}

async function answerInvite(id, answer){
  await load(); const i = st.invites.find(x => x.id === id); if (!i || i.state !== 'open') return i ? clone(i) : null;
  const t = now().getTime();
  i.state = answer === 'yes' ? 'accepted' : 'declined'; i.ended = t;
  if (i.state === 'declined') st.declinedDay = dayOf(t);
  if (i.state === 'accepted') delete st.ignored[i.kind];
  await save(); emit('reach', { op: 'invite', invite: id, state: i.state });
  return clone(i);
}
const inviteState = id => { const i = st && st.invites.find(x => x.id === id); return i ? i.state : ''; };
const inviteOf = id => { const i = st && st.invites.find(x => x.id === id); return i ? clone(i) : null; };

function missedLine(){
  const m = st && (st.missed || []).find(x => !x.mentioned && x.text && now().getTime() - x.at < 3 * DAY);   
  return m ? `You had told her: "${m.text}", and the time came while she was not around, so it did not happen. If it fits, you may mention it once, lightly; do not make a thing of it.` : '';
}
function reachLine(){ return [missedLine(), inviteLine()].filter(Boolean).join('\n'); }
function inviteLine(){
  if (!st || moodClass(personaState()) !== 'good') return '';
  const i = [...st.invites].reverse().find(x => x.state === 'ignored' && !x.mentioned && now().getTime() - x.ended < 3 * DAY);
  if (!i) return '';
  const x = offered().find(o => o.kind === i.kind);
  return `Yesterday or so you asked her (${x ? x.words : i.kind}) and she did not come. You may mention it once, lightly, at a natural moment, only if the mood is good. Never guilt, never repeat it.`;
}


function moodClass(ps){
  const w = String(ps.moodWord || '').toLowerCase(), m = String(ps.mood || '');
  if (/tired|low|sad|worried|down|累|低落|难过/.test(w) || ['sadness', 'anger'].includes(m)) return 'low';
  if (/playful|content|happy|good|joy|开心|愉快/.test(w) || ['joy', 'relief'].includes(m)) return 'good';
  return 'neutral';
}




const lent = {};
function lend(o){ for (const [k, f] of Object.entries(o || {})) if (typeof f === 'function') lent[k] = f; return Object.keys(lent); }
const peekRule = (e, w) => lent.peekRule ? lent.peekRule(e, w) : '';
const peekDecide = (p, c) => lent.peekDecide ? lent.peekDecide(p, c) : { say: false, p: Object.assign({ last: 0, count: 0, seen: 0 }, p || {}) };

const current = () => st && stFor === (core.currentId || '') + '|' + (store.name || '') ? clone(st) : null;








async function consider(trigger, t, open, H = null){
  H = H || (core.companionOf ? core.companionOf() : null);
  const S = st;
  const why = limits(t); if (why){ skip(why, trigger, t, '', S); return null; }
  if (today(t, S).decided >= Number(knob('initiative.decider_per_day', 4))){ skip('decider-cap', trigger, t, '', S); return null; }
  
  const out = !!(core.door && core.door.outside());
  const give = H && !out ? H.hold() : () => {};
  let d, kinds;
  try {
    kinds = out ? [] : open || inviteRule(S, await inviteContext(t));
    if (out){ today(t, S).decided++; d = { do: 'message', in_min: 0, kind: '', why: trigger }; }
    else try { d = await decide(trigger, t, kinds, { give, for: H, s: S }); } catch(e){
      
      if (e && e.code === 'moved' && e.lease){ const o = today(t, S); if (o.decided > 0) o.decided--; return null; }
      if (!(e && e.code === 'paused')) { S.backoff = { n: S.backoff.n + 1, until: t + 30 * MIN }; skip('failed', 'decider', t, '', S); } return null; }
  } finally { give(); }
  emit('reach', { op: 'decided', trigger, decision: d, at: t });
  if (H && !H.live()) return awayDecided(H, S, d, trigger, t, kinds);
  if (d.do === 'leave'){ skip('leave', trigger, t, d.why, S); return d; }
  if (d.do === 'read'){ const last = lastMsg(); if (last && last.is_user && !(last.extra && last.extra.modu_read)) await readLater(t, 'decider', H); else skip('leave', trigger, t, '', S); return d; }
  if (d.do === 'invite' && !kinds.includes(d.kind)){ skip('invite-closed', d.kind, t, '', S); return d; }
  if (d.in_min > 0){ await (H ? H.jobs : jobs).add({ owner: 'core', kind: 'reach', at: t + d.in_min * MIN, expire: endOfDay(t), payload: { why: d.why, trigger, invite: d.do === 'invite' ? d.kind : '' } }); return d; }
  const g2 = H && !out ? H.hold() : null;   
  let m = null;
  if (d.do === 'invite') m = await invite(d.kind, t, d.why, H, g2);
  else if (out){ try { await say('', { kind: 'reach', why: d.why, at: t, reason: 'tick' }, H); } catch(e){ if (!(e && e.code === 'paused')) console.error(e); } }
  else { try { m = await say(await reachTold(d.why, t), { kind: 'reach', why: d.why, at: t, give: g2 }, H); } finally { if (g2) g2(); } }
  if (m === MOVED) return awayDecided(H, S, d, trigger, t, kinds);   
  return d;
}

async function awayDecided(H, S, d, trigger, t, kinds){
  if (!H || H.gone()) return d;
  if (d.do === 'leave') skip('leave', trigger, t, d.why, S);
  else if (d.do === 'read') await readLater(t, 'decider', H, S);
  else if (d.do === 'invite' && !kinds.includes(d.kind)) skip('invite-closed', d.kind, t, '', S);
  else await H.jobs.add({ owner: 'core', kind: 'reach', at: t + Math.max(0, d.in_min) * MIN, expire: endOfDay(t), payload: { why: d.why, trigger, invite: d.do === 'invite' ? d.kind : '', made: t } });
  await saveFor(H, S);
  return d;
}







const awayMs = () => Number(knob('initiative.catchup_after_hours', 20)) * HOUR;
function awayMoment(from, t, after){
  const step = 30 * MIN, lo = Math.max(from + 2 * HOUR, after || 0), hi = t - 30 * MIN, gapMin = Number(knob('initiative.min_gap_min', 120)) * MIN, all = [];
  for (let c = Math.ceil(lo / step) * step; c <= hi && all.length < 400; c += step){
    if (inQuiet(c)) continue;
    let s = null; try { s = dayStatus ? dayStatus(new Date(c)) : null; } catch { s = null; }
    if (s && s.presence === 'asleep') continue;
    if ((st.days[dayOf(c)] || { sent: 0 }).sent >= cap()) continue;
    if (st.lastSent && Math.abs(c - st.lastSent) < gapMin) continue;
    all.push({ c, busy: !!(s && s.busy) });
  }
  
  const early = all.filter(x => x.c >= Math.max(from + 12 * HOUR, after || 0) && x.c <= Math.max(from, after || 0) + 3 * DAY), pool0 = early.length ? early : all;
  const free = pool0.filter(x => !x.busy), pool = free.length ? free : pool0;
  return pool.length ? pool[Math.floor(R() * pool.length) % pool.length].c : null;
}

async function catchUp(a, t, H = null){
  const J = H ? H.jobs : jobs;
  if (inQuiet(t)) return 'later';
  if (loadReach().on === false){ skip('off', 'away', t); return 'done'; }
  if (st.backoff.until > t){ skip('backoff', 'away', t); return 'done'; }
  
  
  const last = lastMsg(), chased = knob('initiative.never_chase_twice', true) !== false && last && !last.is_user && last.extra && last.extra.modu_reach;
  let kept = []; try { kept = (await J.list({ owner: 'core', state: 'pending' })).filter(j => j.force && j.at > a.from && j.at <= t && !(j.expire != null && j.expire < t)); } catch {}
  if (H && !H.live()) return 'later';   
  if (kept.length){ skip('kept', 'away', t); return 'done'; }
  
  if (waitingHers().some(held)){ skip('waiting', 'away', t); return 'done'; }
  
  
  if (chased){ skip('chase', 'away', t); return 'done'; }
  
  
  
  
  let at = awayMoment(a.from, t, 0);
  
  
  if (at == null){
    const up = c => { let s = null; try { s = dayStatus ? dayStatus(new Date(c)) : null; } catch { s = null; } return !(s && s.presence === 'asleep') && !inQuiet(c); };
    if (up(t) && today(t).sent < cap()) at = t;
    else for (let c = t - 30 * MIN; c > a.from + HOUR && at == null; c -= 30 * MIN) if (up(c) && (st.days[dayOf(c)] || { sent: 0 }).sent < cap()) at = c;
    if (at == null){
      const w = core.wakeAt ? core.wakeAt(t) : null;
      if (!w){ skip('cap', 'away', t); return 'done'; }
      await J.add({ id: 'away-' + a.lmT, owner: 'core', kind: 'reach', at: w + Math.round((5 + R() * 25) * MIN), expire: endOfDay(w), payload: { why: 'away', trigger: 'away', made: t } });
      skip('wake', 'away', t); return 'done';
    }
  }
  emit('reach', { op: 'decided', trigger: 'away', decision: { do: 'message', in_min: 0, kind: '', why: 'away' }, at: t, moment: at });
  const out = !!(core.door && core.door.outside());   
  const give = H && !out ? H.hold() : null;   
  try { if ((await say(out ? '' : await awayTold(at, a.lmT, { mood: awayMood(at), plans: herPlans(a.lmT) }), { kind: 'reach', why: 'away', at, since: a.lmT, reason: 'she-opened', give }, H)) === MOVED) return 'later'; } catch(e){ if (!(e && e.code === 'paused')) console.error(e); } finally { if (give) give(); }
  return 'done';
}

function awayMood(at){
  try { const days = [...new Set(chatMsgs().filter(m => m.is_user).map(m => dayOf(tOf(m))))], e = core.awayEffect && core.awayEffect(knob('away', null), days, dayOf(at)); return e && e.strength >= 0.34 ? e.mood : ''; } catch { return ''; }
}



let checking = null, opened = false, away = null, afterSeen = 0, openSince = 0, lastLook = 0;
async function check(t){
  if (checking || !store.name) return;
  
  const H = core.companionOf ? core.companionOf() : null, gone = () => !!H && !H.live();
  checking = (async () => {
    if (core.door) await core.door.ready();   
    if (gone()) return;
    await load(true);
    if (gone() || paused()) return;
    if (!(core.door && core.door.outside())) await keepHeld(t, H);
    if (gone()) return;   
    const lm = lastMsg(), gap = lm ? t - tOf(lm) : null;
    const ps = personaState(), status = [ps.presence, ps.where, ps.what].join('|');
    
    
    if (!lastLook || t - lastLook > 10 * MIN || t < lastLook) openSince = t; lastLook = t;
    
    
    if (away === null){ const from = Math.max(tOf(lm), Number(st.lookedAt) || 0, Number(store.importedAt) || 0); away = lm && t - from >= awayMs() ? { from, lmT: tOf(lm) } : false; }
    if (away){
      const r = tOf(lm) !== away.lmT ? (skip('answered', 'away', t), 'done') : await catchUp(away, t, H);
      if (gone()) return;
      if (r !== 'later'){ away = false; const l2 = lastMsg(); st.marks = { base: String(tOf(l2)), n: [3, 8, Number(knob('initiative.after_silence_hours', 36))].filter(h => t - tOf(l2) >= h * HOUR).length }; }
      opened = true; st.status = status; st.lookedAt = t; await save(); return;
    }
    let trigger = '', open = null;
    if (gap != null){
      const marks = [3, 8, Number(knob('initiative.after_silence_hours', 36))].map(h => h * HOUR), base = String(tOf(lm));
      const crossed = marks.filter(m => gap >= m).length;
      if (st.marks.base !== base) st.marks = { base, n: opened ? 0 : crossed };   
      if (!opened && gap >= marks[0]) trigger = 'open';
      else if (crossed > st.marks.n) trigger = 'gap';
      st.marks.n = Math.max(st.marks.n, crossed);
    }
    if (!trigger && st.status && st.status !== status && gap != null && gap >= 30 * MIN) trigger = 'slot';
    
    
    
    const idle = Number(knob('initiative.idle_min', 40)) * MIN;
    if (!trigger && gap != null && idle > 0 && gap >= idle && gap < 3 * HOUR && t - openSince >= idle && !lm.is_user && st.idleBase !== String(tOf(lm))){ st.idleBase = String(tOf(lm)); trigger = 'idle'; }
    
    
    if (!trigger && afterSeen > (Number(st.afterSeen) || 0)){
      st.afterSeen = afterSeen;
      const ctx = await inviteContext(t); if (gone()) return; const kinds = inviteRule(st, ctx);
      if (kinds.some(k => (ctx.offers.find(o => o.kind === k) || {}).after)){ trigger = 'after'; open = kinds; }
    }
    st.status = status; opened = true; st.lookedAt = t;
    
    
    const S = st;
    if (trigger){ let due = []; try { due = (await (H ? H.jobs : jobs).due(t)).filter(j => j.owner === 'core' && MSG_KINDS.includes(j.kind)); } catch {} if (gone()){ await saveFor(H, S); return; } if (due.length){ skip('due', trigger, t); trigger = ''; } }
    if (trigger) await consider(trigger, t, open, H);
    if (gone()) return;
    await save();
  })().catch(e => console.error(e)).finally(() => { checking = null; });
  return checking;
}




function flooded(job, ctx){
  if (job.force || job.kind === 'promise' || job.kind === 'reply-later' || !ctx || !ctx.batch || ctx.late < 2 * ticker.BEAT) return false;
  const n = Math.max(1, Number(knob('initiative.flood_cap', 3)));
  const msgs = ctx.batch.filter(j => j.owner === 'core' && MSG_KINDS.includes(j.kind) && !j.force && j.kind !== 'promise' && j.kind !== 'reply-later').sort((a, b) => b.at - a.at);
  return !msgs.slice(0, n).some(j => j.id === job.id);
}




async function run(job, ctx){
  const H = (ctx && ctx.companion) || (core.companionOf ? core.companionOf() : null), give = H && H.hold ? H.hold() : () => {};
  try { return await runFor(job, ctx, H, give); } finally { give(); }
}
const waitingIn = msgs => { const out = []; for (let i = msgs.length - 1; i >= 0 && !answers(msgs[i]); i--) if (msgs[i].is_user) out.unshift(msgs[i]); return out; };
async function runFor(job, ctx, H, give){
  await load(true);
  if (H && !H.live()) return 'wait';
  const t = ctx.t, p = job.payload || {}, S = st;
  const saveHis = () => !H || H.live() ? save() : saveFor(H, S);
  if (job.kind === 'invite-end'){
    const i = st.invites.find(x => x.id === p.invite);
    if (i && i.state === 'open'){
      i.state = 'ignored'; i.ended = t;
      const ig = st.ignored[i.kind] || { n: 0, until: 0 }; ig.n++; if (ig.n >= 2) ig.until = t + 7 * DAY; st.ignored[i.kind] = ig;
      emit('reach', { op: 'invite', invite: i.id, state: 'ignored' }); addBlock(); await save();
    }
    return 'done';
  }
  
  
  if (job.kind === 'door-later'){
    if (paused()) return { at: t + 30 * MIN };
    if (inQuiet(t)) return { at: quietEnd(t) };
    if (!(core.door && core.door.outside())) return 'drop';
    if (chatMsgs().some(m => !m.is_user && m.extra && m.extra.modu_reach && m.extra.modu_reach.job === job.id)) return 'done';
    give();   
    if ((await say('', { kind: 'reach', why: 'later', job: job.id, at: t, count: false, reason: 'tick', due: [p.id] }, H)) === MOVED) return 'wait';
    await saveHis(); return 'done';
  }
  
  if (job.kind === 'state-tag'){
    if (core.state){ try { const s0 = (core.state.fromTag && core.state.fromTag(p.raw)) || p; await core.state.nudge(s0.key, s0.delta, s0.why, { writer: 'model', turn: p.turn }); } catch(e){ console.error(e); } }
    return 'done';
  }
  if (!MSG_KINDS.includes(job.kind)) return 'drop';
  if (paused()) return { at: t + 30 * MIN };
  if (flooded(job, ctx)){ skip('flood', job.kind, t); await save(); return { drop: 'flood' }; }
  
  if (inQuiet(t) && !(job.kind === 'promise' && p.asked)) return { at: quietEnd(t) };
  if (st.backoff.until > t) return { at: st.backoff.until };                       
  
  if (chatMsgs().some(m => !m.is_user && m.extra && m.extra.modu_reach && m.extra.modu_reach.job === job.id)) return 'done';
  const her = [...chatMsgs()].reverse().find(m => m.is_user);
  let r = null;
  if (job.kind === 'promise'){
    const still = async () => { let j = null; try { j = await (H ? H.jobs : jobs).get(job.id); } catch { j = null; } return !!j && j.state === 'pending' && !!(j.payload && j.payload.text); };
    r = await say(await promiseTold(p.text || ''), { kind: 'promise', job: job.id, at: Math.min(Number(p.due) || job.at, job.at), count: false, asked: !!p.asked, give, still }, H);
    if (r === MOVED) return 'wait';
    if (r) await closeThread(p.text, t, H);   
  }
  else if (job.kind === 'reply-later'){
    const last = lastMsg();
    if (!last || chatMsgs().some(m => answers(m) && tOf(m) > p.msg)){ skip('answered', job.kind, t); await save(); return { drop: 'answered' }; }
    
    
    const late = ctx.late > 2 * ticker.BEAT, at = late ? t : Math.min(job.at, t);
    if (p.why === 'asleep' || p.why === 'woken'){
      
      const held = waitingHers();
      for (const m of held){ m.extra = Object.assign({}, m.extra, { modu_read: m.extra && m.extra.modu_read || at }); delete m.extra.modu_unsent; }
      if (held.length){ await writeChat(); emit('reach', { op: 'read', at, msg: p.msg }); }
      r = await say(await (late && at - p.msg >= 3 * HOUR ? lateTold(p.msg, at) : wakeTold(p.why === 'woken')), { kind: 'reply-later', job: job.id, at, count: false, give }, H);
    }
    else r = await say(await replyTold(), { kind: 'reply-later', job: job.id, at, count: false, give }, H);
    if (r === MOVED) return 'wait';
    
    
    if (!r && (!H || H.live())){ for (const m of waitingHers()) m.extra = Object.assign({}, m.extra, { modu_quiet: t }); await writeChat(); }
    else if (!r && !H.gone()){ const q = new Set(waitingIn((await H.msgs()).filter(m => !m.is_system)).map(m => m.send_date + '|' + m.mes)); if (q.size) await H.update(m => m.is_user && q.has(m.send_date + '|' + m.mes), m => { m.extra = Object.assign({}, m.extra, { modu_quiet: t }); }); }
  } else {
    if (her && tOf(her) > (p.made || job.made || 0) && job.kind === 'next'){ skip('answered', job.kind, t); await save(); return { drop: 'answered' }; }
    const why = limits(t); if (why){ skip(why, job.kind, t); await save(); return { drop: why }; }
    if (job.kind === 'next'){ give(); await consider('next', t, undefined, H); await saveHis(); return 'done'; }   
    if (p.invite){ const kinds = inviteRule(S, await inviteContext(t)); if (kinds.includes(p.invite)){ if ((await invite(p.invite, t, p.why, H, give)) === MOVED) return 'wait'; } else skip('invite-closed', p.invite, t, '', S); }
    else { const outside = !!(core.door && core.door.outside()); if (outside) give(); r = await say(outside ? '' : await reachTold(p.why, job.at), { kind: 'reach', why: p.why, job: job.id, at: job.at, reason: 'tick', give }, H); if (r === MOVED) return 'wait'; }
  }
  void r; await saveHis(); return 'done';
}



async function closeThread(text, t, H = null){
  const away = !!H && !H.live(); if (away && (H.gone() || !H.writable || !H.dir)) return;
  const grams = x => { const a = String(x || '').replace(/[\s，。！？、,.!?…~]/g, ''), o = new Set(); for (let i = 0; i < a.length - 1; i++) o.add(a.slice(i, i + 2)); return o; };
  const g = grams(text); if (g.size < 2 || !core.saveMemoryItem) return;
  
  
  const hers = /^(她|you\b|her\b|she\b)|她(要|会|得|去|想|说)/i;
  let list = store.memory || []; if (away){ try { list = await core.readMemory(H.dir); } catch { return; } }
  for (const m of list){
    if (!m || !Array.isArray(m.threads) || !m.threads.length || m.closed) continue;
    const hit = m.threads.some(th => { if (hers.test(String(th).trim())) return false; const h = grams(th); let n = 0; for (const x of g) if (h.has(x)) n++; return n / g.size >= 0.6; });
    if (hit){ m.closed = dayOf(t); try { if (away){ if (H.gone()) return; const md = await H.dir.getDirectoryHandle('memory', { create: true }); await core.writeFile(md, m.file, core.memoryBody(m)); } else await core.saveMemoryItem(m); } catch(e){ console.error(e); } }
  }
}
jobs.handle('core', run);
ticker.before(t => check(t));



const pendingFor = new Map(), dropWho = new Map(), curId = () => String(core.currentId || '');
const fits = (id, writable) => { const c = (core.contacts || []).find(x => x && String(x.id) === id); return !!c && (c.where === 'demo') === !writable; };
const pendingOf = id => { if (!pendingFor.has(id)) pendingFor.set(id, { skips: [], missed: [] }); return pendingFor.get(id); };

const missedOf = j => { const p = j.payload || {}; return Object.assign({ text: String(p.text || '').slice(0, 200), at: now().getTime(), due: j.at }, p.reply ? { reply: String(p.reply) } : {}, p.her ? { her: String(p.her) } : {}); };
core.listeners.add((ev, d) => {
  if (ev === 'job' && d && d.op === 'drop' && d.job && d.job.owner === 'core' && d.companion != null){ dropWho.set(d.job.id, String(d.companion)); if (dropWho.size > 200) dropWho.delete(dropWho.keys().next().value); }
  if (ev === 'clock' && d && d.op === 'dropped'){
    let here = 0;
    for (const x of d.dropped){ const who = dropWho.get(x.id); if (who != null && who !== curId()){ pendingOf(who).skips.push({ at: d.at, why: String(x.why), what: String(x.kind || '') }); continue; } if (st){ skip(x.why, x.kind, d.at); here++; } }
    if (here) save();
  }
  if (ev === 'logged' && d && d.who === 'her' && d.app && offered().some(o => Array.isArray(o.after) && o.after.includes(d.app))) afterSeen = Math.max(afterSeen, Number(d.at) || now().getTime());
  if (ev === 'loaded'){ st = null; opened = false; away = null; const id = curId(), kind = !!store.writable;
    load().then(() => {
      const p = pendingFor.get(id);
      
      
      if (p && id === curId() && fits(id, kind)){ pendingFor.delete(id); for (const e of p.skips){ st.skips.push(e); emit('reach', { op: 'skip', skip: e }); } if (p.missed.length) st.missed = (st.missed || []).concat(p.missed).slice(-5); save(); }
      if (st.invites.some(i => i.state === 'ignored' && !i.mentioned) || (st.missed || []).some(x => !x.mentioned)) addBlock(); }).catch(() => {}); }
  
  
  if (ev === 'job' && d && d.op === 'drop' && d.job && d.job.owner === 'core' && d.job.kind === 'promise' && d.job.why === 'expired' && d.companion != null && String(d.companion) !== curId())
    pendingOf(String(d.companion)).missed.push(missedOf(d.job));
  else if (ev === 'job' && d && d.op === 'drop' && d.job && d.job.owner === 'core' && d.job.kind === 'promise' && d.job.why === 'expired')
    load().then(() => { st.missed = (st.missed || []).concat(missedOf(d.job)).slice(-5); addBlock(); return save(); }).catch(e => console.error(e));
  
  
  if (ev === 'deferred' && d){ const H = core.companionOf ? core.companionOf() : null, live = () => !H || H.live(); load().then(() => live() ? bookWake(tOf(d) || now().getTime()) : null).then(() => live() ? save() : null).catch(e => console.error(e)); }
  if (ev === 'noreply' && d && d.extra && d.extra.modu_no_reply === 'model'){ const H = core.companionOf ? core.companionOf() : null, S0 = st;
    load().then(async () => { if (H && !H.live()){ const s = S0 || null; await readLater(now().getTime(), 'no-reply', H, s); if (s) await saveFor(H, s); return; } await readLater(now().getTime(), 'no-reply', H); await save(); }).catch(e => console.error(e)); }
  
  if (ev === 'message' && d && answers(d) && !d.is_system && d.mes){
    let n = 0; for (const m of chatMsgs()) if (m.is_user && m.extra && m.extra.modu_asleep && !m.extra.modu_read && tOf(m) <= tOf(d)){ m.extra = Object.assign({}, m.extra, { modu_read: tOf(d) }); n++; }
    if (n) writeChat().catch(e => console.error(e));
  }
  
  
  
  
  const hereEdit = ev === 'edited' && d && d.here !== false && (d.companion == null || String(d.companion) === curId());
  const hd = ev === 'message' ? d : hereEdit && d.op === 'regenerate' ? d.msg : null;
  if (hd && !hd.is_user && !hd.is_system && !(hd.extra && hd.extra.modu_reach) && !(core.door && core.door.outside())){
    
    const r = { promises: (hd.extra && hd.extra.modu_promises) || [], nextContact: hd.extra ? hd.extra.modu_next_contact : null };
    
    
    const ms0 = chatMsgs(), di = ms0.indexOf(hd), prev = di > 0 ? ms0[di - 1] : ms0.filter(m => tOf(m) <= tOf(hd) && m !== hd).pop();
    const hers = prev && prev.is_user && FOR_HIM.test(String(prev.mes || '')) ? prev : null;
    
    let fromHer = false;
    if (!r.promises.length && hers){ r.promises = implied(hd.mes, String(hers.mes || ''), now().getTime()); fromHer = r.promises.length > 0; }
    
    
    
    
    const H = core.companionOf ? core.companionOf() : null, J = H ? H.jobs : jobs, msgs0 = ms0;
    
    
    
    if ((r.promises.length || r.nextContact != null) && core.msgId){
      const bare = [hd].concat(fromHer ? [hers] : []).filter(m => m && !(m.extra && m.extra.modu_id));
      if (bare.length){ for (const m of bare) core.msgId(m); core.writeChat(H).catch(e => console.error(e)); }
    }
    const still = stillFrom(async () => msgs0, hd, fromHer ? hers : null);
    load().then(async () => { if (H && !H.same()){ await bookFor(H, hd, hers || prev, true); return; }
      const idOf = m => (m && m.extra && m.extra.modu_id) || '', S = st;
      if (r.promises.length || r.nextContact != null){
        r.from = Object.assign({}, idOf(hd) ? { reply: idOf(hd) } : {}, fromHer && idOf(hers) ? { her: idOf(hers) } : {});
        await bookTags(r, now().getTime(), hers ? String(hers.mes || '') : '', S, J, still);
      }
      if (H && !H.same()){ await saveFor(H, S); return; }   
      const i = inviteLine() && [...st.invites].reverse().find(x => x.state === 'ignored' && !x.mentioned); if (i){ i.mentioned = true; }
      const ms = missedLine() && (st.missed || []).find(x => !x.mentioned && x.text); if (ms) ms.mentioned = true;
      await save(); }).catch(e => console.error(e));
  }
});


function addBlock(){ try { if (!contextBlocks().some(b => b.id === 'reach')) setContextBlock('reach', { after: 'events', priority: 40, budget: 400, build: reachLine }); } catch {} }

void noticeRules;

const reach = {
  bookFor,   
  check: t => check(t == null ? now().getTime() : t), consider: (trigger, t) => { const H = core.companionOf ? core.companionOf() : null, live = () => !H || H.live();   
    return load(true).then(() => live() ? consider(trigger, t == null ? now().getTime() : t, undefined, H) : null).then(async d => { if (live()) await save(); return d; }); },
  limits: t => limits(t == null ? now().getTime() : t), cap, peekRule, moodClass, lend, current,
  async seen(t){ const H = core.companionOf ? core.companionOf() : null; await load(); if (H && !H.live()) return; st.herSeen = t == null ? now().getTime() : t; return save(); }, inQuiet, quietEnd, sendOptions, invites, answerInvite, inviteState, inviteOf, inviteRule, peekDecide, promiseAt, implied,
  async state(){ await load(); return clone(st); }, async log(){ await load(); return clone(st.skips); },
  set decider(fn){ deciderHook = typeof fn === 'function' ? fn : null; }, set random(fn){ rnd.fn = typeof fn === 'function' ? fn : Math.random; }, get random(){ return rnd.fn; },
  get paused(){ return paused(); }, MSG_KINDS: MSG_KINDS.slice(),
};
Object.assign(core, { reach });
})(globalThis[Symbol.for('modu.core')]);
