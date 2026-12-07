
























(function(){
'use strict';
const M = window.ModuCore;
if (!M) return;
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const WINDOW_DAYS = 3, BUDGET = 2, GRACE = 10 * MIN, HERE_AFTER_ARRIVAL = 30 * MIN;
const pad = n => String(n).padStart(2, '0');
const iso = d => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dayStart = day => new Date(day + 'T00:00').getTime();
const hhmm = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const plain = t => String(t || '').replace(/\s+/g, ' ').trim();
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];


function seed(str){ let h = 2166136261; for (let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rand(str){ let a = seed(str); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const who = () => M.store.name || '';




const minutes = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s == null ? '' : s).trim()); return m ? (+m[1]) * 60 + (+m[2]) : NaN; };
function dayOff(day){
  const n = Math.max(0, Math.min(7, Math.round(Number(knob('work.days_off_per_week', 2))))), wd = new Date(day + 'T12:00').getDay();
  return (7 - wd) % 7 < n;   
}

function placeName(id){ if (ownWork()) return ''; const p = [].concat(knob('places', []) || []).find(x => x && (x.id === id || x.name === id)); return p ? String(p.name || p.id) : String(id || ''); }




const ownWork = () => { try { return !!(M.params && M.params.source && M.params.source('work.blocks') === 'default'); } catch { return false; } };
const workWord = w => ownWork() ? 'busy with your own things' : w.label && w.label !== '在忙' ? w.label : String(knob('work.kind', '') || 'work');


function plan(day, name){
  const r = rand(`${name == null ? who() : name}|${day}`), base = dayStart(day), off = dayOff(day);
  const ck = knob(off ? 'clock.weekend' : 'clock.weekday', null) || {}, jit = Math.max(0, Math.min(120, Number(knob('clock.jitter_min', 30)) || 0));
  let wm = minutes(ck.wake), sm = minutes(ck.sleep);
  if (!isFinite(wm)) wm = off ? 540 : 460;
  if (!isFinite(sm)) sm = off ? 1480 : 1430;
  if (sm <= wm) sm += 1440;                                                
  const j = () => Math.round((r() - 0.5) * jit) * MIN;
  const wake = base + wm * MIN + j(), sleep = Math.max(wake + 4 * HOUR, base + sm * MIN + j());
  
  const busy = [], work = [];
  if (!off) for (const b of [].concat(knob('work.blocks', []) || [])){
    let f = minutes(b && b.from), z = minutes(b && b.to); if (!isFinite(f) || !isFinite(z)) continue;
    if (z <= f) z += 1440;
    if (f < wm && sm > 1440){ f += 1440; z += 1440; }
    const share = Math.max(0, Math.min(1, b.busy == null ? 0.7 : Number(b.busy) || 0)), a = base + f * MIN, e = base + z * MIN;
    work.push({ from: a, to: e, place: placeName(b.place), label: String(b.label || ''), share });
    
    for (let s = a; s < e; s += 30 * MIN) if (r() < share){ const end = Math.min(e, s + 30 * MIN), last = busy[busy.length - 1]; if (last && last[1] === s) last[1] = end; else busy.push([s, end]); }
  }
  const x = r(), n = x < 0.25 ? 0 : x < 0.7 ? 1 : x < 0.95 ? 2 : 3;     
  const from = wake + 40 * MIN, span = Math.max(0, sleep - 90 * MIN - from), times = [];
  for (let k = 0; k < n; k++){ const t = from + Math.round(r() * span / MIN) * MIN; if (times.every(o => Math.abs(o - t) >= 90 * MIN)) times.push(t); }
  times.sort((a, b) => a - b);
  const diary = sleep - 15 * MIN - Math.round(r() * 40) * MIN;            
  return { day, wake, sleep, busy, work, off, posts: times.map((at, k) => ({ id: `p${day.replace(/-/g, '')}${k}`, at })), diary };
}

function doing(t){
  const today = plan(iso(t)), yesterday = plan(iso(t - DAY));
  if (t < today.wake && t >= yesterday.sleep) return 'asleep';
  if (t >= today.sleep) return 'asleep';
  if (today.busy.some(([a, b]) => t >= a && t < b)) return 'busy';
  return 'here';
}

function free(t){
  for (let i = 0; i < 4; i++){
    const d = doing(t);
    if (d === 'here') return t;
    if (d === 'busy'){ const b = plan(iso(t)).busy.find(([a, z]) => t >= a && t < z); t = b[1] + (5 + Math.floor(Math.random() * 25)) * MIN; continue; }
    const today = plan(iso(t)), w = t < today.wake ? today.wake : plan(iso(t + DAY)).wake;
    t = w + (10 + Math.floor(Math.random() * 50)) * MIN;
  }
  return t;
}


let stateCache = null, stateFor = '';
async function state(){
  const key = who(), k = lifeKey();
  let st = null; try { st = await M.records.get('life', 'state'); } catch {}
  if (lifeKey() !== k) return st && st.since ? st : { id: 'state', since: M.now().getTime(), skipped: [] };   
  if (!st || !st.since){ st = await M.records.put('life', { id: 'state', since: M.now().getTime(), skipped: [] }, { app: 'life' }); }
  stateCache = st; stateFor = key; return st;
}
async function saveState(st){ stateCache = await M.records.put('life', st, { app: 'life' }); }






const OWN = Object.freeze([{ kind: 'post', words: '发一条动态' }, { kind: 'journal', words: '写日记' }]);   
const KIND = /^[a-z][a-z0-9-]{0,31}$/;

function offers(){
  const out = OWN.map(o => Object.assign({ app: '' }, o)), seen = new Set(out.map(o => o.kind));
  for (const o of outlets()) for (const x of [].concat(o.offers || [])){
    if (!x || !KIND.test(String(x.kind || '')) || seen.has(x.kind)) continue;
    seen.add(x.kind); out.push({ kind: x.kind, words: String(x.words || x.kind), app: o.app });
  }
  return out;
}

function kinds(){ const k = offers().map(o => o.kind); for (const o of outlets()) for (const t of [].concat(o.takes || [])) if (KIND.test(String(t)) && !k.includes(t)) k.push(t); return k; }
const appsReady = () => { try { return Promise.resolve(window.ModuApps && window.ModuApps.ready).catch(() => {}); } catch { return Promise.resolve(); } };
function outlets(kind){
  let list = []; try { list = window.ModuApps ? window.ModuApps.list() : []; } catch {}
  return list.filter(a => a && a.life && typeof a.life === 'object').map(a => Object.assign({ app: a.id }, a.life))
    .filter(o => !kind || (Array.isArray(o.takes) && o.takes.includes(kind)));
}

function ordered(){
  const ks = kinds(), rank = o => { const r = ks.findIndex(k => (o.takes || []).includes(k)); return r < 0 ? ks.length : r; };
  return outlets().map((o, i) => [o, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
}
const tryAsk = async (f, dflt) => { try { const v = await f(); return v == null ? dflt : v; } catch { return dflt; } };

async function keptOf(kind){
  const s = new Set();
  for (const o of outlets(kind)) if (typeof o.kept === 'function') for (const id of await tryAsk(() => o.kept(kind), [])) s.add(id);
  return s;
}

async function mineOf(kind){
  const seen = new Map();
  for (const o of outlets(kind)) if (typeof o.mine === 'function') for (const x of await tryAsk(() => o.mine(kind), [])) if (x && !seen.has(x.id)) seen.set(x.id, x);
  return [...seen.values()];
}

async function did(deed){ for (const o of outlets(deed.kind)) if (typeof o.did === 'function') await o.did(Object.assign({}, deed)); }

async function storyOf(day, upTo){
  const out = [];
  for (const o of ordered()) if (typeof o.today === 'function'){ const s = await tryAsk(() => o.today(day, upTo), null); if (s && Array.isArray(s.lines) && s.lines.length) out.push(Object.assign({ app: o.app }, s)); }
  return out;
}


const POST_RULE = `Now step out of the chat. You are posting one short update to your own 朋友圈 (WeChat Moments), the way you really would at this moment of your own day: something you did or saw, a thought, a small thing you noticed, in your own voice and the language you two chat in. You are posting it for anyone who follows you, not writing to her, and not about your chat with her. It must be about something new: not the same topic, place, object or feeling as any of your recent posts listed below. 15 to 80 characters (or words), plain text, no hashtags, no quotation marks, no *actions*.`;



async function persona(){ return M.assemble({ window: 2, emotion: true, bubbles: false }).filter(m => m.role === 'system').map(m => m.content).join('\n\n'); }

const herName = () => { const u = M.userName ? M.userName() : M.store.meta && M.store.meta.user_name; return u && u !== 'You' ? u : '她'; };
function chatBefore(t, n, day){
  return (M.store.msgs || []).filter(m => { const d = M.msgDate(m); return d && d.getTime() <= t && (!day || iso(d) === day); })
    .slice(-n).map(m => `${m.is_user ? herName() : who()}: ${plain(m.mes)}`).join('\n');
}
function clock(t){ const d = new Date(t); return `It is ${WEEK[d.getDay()]} ${iso(d)}, ${hhmm(d)}, by your own clock.`; }


function paused(){
  if (dayLead() === 'off') return true;   
  try { if (can('paused') && M.paused()) return true; } catch {}
  try { const s = M.loadSettings() || {}; if (s.pause === true || (s.reach && s.reach.pause === true)) return true; } catch {}
  return knob('reach.pause', false) === true;
}

const dayLead = () => { try { return can('lead') ? M.lead('day') : 'modu'; } catch { return 'modu'; } };
const otherPlanner = r => !!r && Array.isArray(r.slots) && r.slots.length > 0 && (r.from ? !['sketch', 'skeleton'].includes(r.from) : !!r.writer && r.writer !== 'life');
const isPaused = e => !!e && (e.code === 'paused' || String(e.message) === 'paused');
const isMoved = e => !!e && e.code === 'moved' && !!e.lease;








async function call(text, o = {}){
  if (paused()){ const e = new Error('paused'); e.code = 'paused'; throw e; }
  calls++;
  const H = o.for || wakeH, sink = H ? { for: H } : {};
  const msgs = [{ role: 'system', content: await persona() }, { role: 'user', content: text }], max = o.max || 500;
  const own = () => can('sideCall') ? M.sideCall(o.name || 'life', msgs, Object.assign({ chat: !o.side, max }, sink)) : M.callModel(M.loadSettings(), msgs, Object.assign({ max_tokens: max }, sink));
  if (o.what && can('door') && !outside()) return (await M.door.ask(o.what, o.context || {}, own, H ? sink : undefined)).answer;
  return own();
}


const outside = () => { try { return can('door') && M.door.outside(); } catch { return false; } };


const kindFor = moment => { try { if (!can('door')) return ''; const t = M.door.asks; return t.names().find(n => (t.get(n) || {}).life === moment) || ''; } catch { return ''; } };
async function askHim(what, context){
  if (paused()){ const e = new Error('paused'); e.code = 'paused'; throw e; }
  const r = await M.door.ask(what, context || {}, null, wakeH ? { for: wakeH } : undefined);
  return r && r.answer && typeof r.answer === 'object' ? r.answer : null;
}
const herLines = (rec, upTo) => ((rec && rec.her) || []).filter(h => !upTo || h.at <= upTo).map(h => ({ at: new Date(h.at).toISOString(), app: h.app, line: h.line }));
function said(raw){
  const r = M.splitEmotion(raw), text = M.tidyCJK(String(r.text || '').replace(/\*[^*]+\*/g, '').replace(/^["“「]|["”」]$/g, '').trim());
  if (!text) throw new Error('empty');
  return { text, mood: r.emotion || 'neutral' };
}

async function ask(rule, context, name){
  if (outside()){
    const o = name && typeof name === 'object' ? name : {}, a = await askHim(kindFor('reaction'), { post: o.post || null, thread: o.thread || [] });
    if (!a || !String(a.text || '').trim()) throw new Error(a ? 'empty' : 'refused');
    return { text: M.tidyCJK(plain(a.text)), mood: String(a.mood || 'neutral') };
  }
  return said(await call(`${rule}\n\n${context}`, { name: typeof name === 'string' ? name : 'reaction', what: kindFor(name === 'post' ? 'post' : 'reaction') }));
}

function grams(s){ s = plain(s).replace(/[\s，。！？、,.!?~…]/g, ''); const g = new Set(); for (let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2)); return g; }
function alike(a, b){ const A = grams(a), B = grams(b); if (!A.size || !B.size) return plain(a) === plain(b) ? 1 : 0; let n = 0; A.forEach(x => { if (B.has(x)) n++; }); return n / Math.min(A.size, B.size); }
const TOO_ALIKE = 0.5;

async function doPost(job, st){
  if (outside()){   
    const a = await askHim(kindFor('post'), { day: job.day, slot: null, key: job.id });   
    if (!same()) return;
    if (!a || !String(a.text || '').trim()){ st.skipped = (st.skipped || []).concat(job.id).slice(-60); await saveState(st); return; }
    await did({ kind: 'post', id: job.id, day: job.day, at: job.at, text: M.tidyCJK(plain(a.text)), mood: String(a.mood || 'neutral'), from: 'door' });
    return;
  }
  const mine =(await mineOf('post')).filter(p => p.at < job.at).sort((a, b) => b.at - a.at).slice(0, 5);
  const so = slotsText(await seen(job.day, job.at));
  const ctx = `${clock(job.at)}\n\nWhat you did today so far:\n${so || '(an ordinary day)'}\n\nYour recent posts (do not repeat any of them):\n${mine.length ? mine.map(p => `- ${iso(p.at)} ${hhmm(p.at)}: ${p.text}`).join('\n') : '(none yet)'}\n\nWhat you two said lately (for you, not to quote):\n${chatBefore(job.at, 20) || '(nothing yet)'}`;
  let r = await ask(POST_RULE, ctx, 'post');
  if (mine.some(p => alike(p.text, r.text) >= TOO_ALIKE)){
    r = await ask(POST_RULE, ctx + `\n\nYou were about to post "${r.text}", which is too close to a recent post. Post about something else from your day.`, 'post');
    if (mine.some(p => alike(p.text, r.text) >= TOO_ALIKE)){ st.skipped = (st.skipped || []).concat(job.id).slice(-60); await saveState(st); return; }
  }
  if (!same()) return;
  await did({ kind: 'post', id: job.id, day: job.day, at: job.at, text: r.text, mood: r.mood, from: 'life' });
}


async function doDiary(job){
  if (outside()){   
    const rec0 = await M.day.get(job.day), a = await askHim(kindFor('evening'), { day: job.day, her: herLines(rec0, job.at) });
    if (!same()) return;
    const text = a ? M.tidyCJK(plain(a.text || '')) : '';
    if (!text) return;
    await did({ kind: 'journal', id: job.day, day: job.day, at: job.at, text, mood: String(a.mood || 'neutral'), from: 'door' });
    for (let i = 0; i < 2; i++){
      const old = await M.day.get(job.day), rec = old ? Object.assign({}, old) : { day: job.day, slots: [], her: [], entry: '' };
      rec.entry = text; rec.rev = (old ? Number(old.rev) || 0 : 0) + 1;
      const r = await M.day.put(rec, { writer: 'door' }); if (r.ok){ cacheDay(r.record, owner); break; }
    }
    return;
  }
  const today =(await mineOf('post')).filter(p => iso(p.at) === job.day && p.at <= job.at).sort((a, b) => a.at - b.at);
  const rec = await M.day.get(job.day), talk = chatBefore(job.at, 80, job.day);
  const back = cameBack(job.day);   
  const her = (back ? `${herName()} came back today, after ${back} days without a word from her.\n` : '') + herText(rec, job.at) + (talk ? `\n\nWhat you two said in chat today:\n${talk.slice(-12000)}` : '\n\n(you two did not chat today)');
  const d = new Date(job.at), pr = M.pronouns ? M.pronouns() : { zh: '他', en: 'he/him' };
  const text = await M.prompt('evening', { char: who(), user: herName(), pronoun: pr.zh, pronoun_en: String(pr.en || '').split('/')[0], date: job.day, weekday: WEEK[d.getDay()],
    slots: slotsText(await seen(job.day, job.at)) || '(an ordinary day)', her_part: her.trim(), posts: today.length ? today.map(p => `- ${hhmm(p.at)}: ${p.text}`).join('\n') : '(nothing)',
    voice: String(knob('diary.voice', '') || ''), hints: hintsText(rec), lang: lang() });
  if (!text) throw new Error('no evening prompt');
  const r = said(await call(text, { name: 'evening', what: kindFor('evening'), context: { day: job.day } }));
  if (!same()) return;
  await did({ kind: 'journal', id: job.day, day: job.day, at: job.at, text: r.text, mood: r.mood, from: 'life' });
  await writeDay(job.day, x => { x.entry = r.text; });
}

async function doReact(job){
  const o = outlets().find(x => x.app === job.app);
  if (!o || !o.answers || typeof o.answers.give !== 'function') return;
  await o.answers.give(job.post, { at: job.at, what: job.what }, { ask, clock, still: same });
}



const can = k => { try { return k in M && M[k] != null; } catch { return false; } };
const v05 = () => ['day', 'jobs', 'memorySource', 'prompt'].every(can);
function knob(n, f){ try { return can('param') ? M.param(n, f) : f; } catch { return f; } }







const SKETCH_TRIES = 3, SKETCH_BACKOFF = 10 * MIN, GAP_DAYS = 60;
const lang = () => { const l = M.chatLanguage ? M.chatLanguage(M.store.msgs || []) : ''; return l === 'en' ? 'English' : l === 'other' ? 'the language this chat is written in' : 'Chinese'; };
const slotsText = (slots, point) => (slots || []).filter(s => s.doing || s.where || s.said).map(s => `- ${hhmm(s.at)}${s.until ? '–' + hhmm(s.until) : ''} ${s.where ? s.where + ': ' : ''}${point && inChat(s) ? `what you told her in chat${s.said_at ? ` at ${hhmm(s.said_at)}` : ''} (it is in the chat above)` : `${s.doing}${s.why ? ` (${s.why})` : ''}${s.said ? ' (as you told her in chat)' : ''}`}`).join('\n');






const chatWindow = () => { try { return Math.max(1, Number(M.loadSettings().window) || 40); } catch { return 40; } };
function inChat(s){
  if (!s || !s.said) return false;   
  const msgs = M.store.msgs || [], n = chatWindow();
  for (let i = msgs.length - 1, k = 0; i >= 0 && k < n; i--){ const m = msgs[i]; if (m.is_system) continue; k++; const d = M.msgDate(m); if (!m.is_user && (s.said_at ? d && Math.abs(d.getTime() - s.said_at) < 2000 : plain(m.mes).includes(s.said.slice(0, 16)))) return true; }
  return false;
}
const hintsText = rec => ((rec && rec.hints) || []).map(h => `- ${h.line}`).join('\n');
const herText = (rec, upTo) => ((rec && rec.her) || []).filter(h => !upTo || h.at <= upTo).map(h => `- ${hhmm(h.at)} ${h.line}`).join('\n');

async function seen(day, t){ if (!can('day')) return []; const r = await M.day.get(day); return r ? M.day.visible(r, t).slots : []; }

function skeletonText(p){
  const base = dayStart(p.day), prev = plan(iso(base - 12 * HOUR)).sleep, later = t => t >= base + DAY ? (new Date(t).getHours() < 12 && t >= base + DAY + 4 * HOUR ? ' the next morning' : ' (after midnight)') : '';
  const work = (p.work || []).map(w => `${ownWork() ? workWord(w) : w.label && w.label !== '在忙' ? w.label : 'work'} ${hhmm(w.from)}–${hhmm(w.to)}${later(w.to)}${w.place ? ' at ' + w.place : ''} (busy about ${Math.round(w.share * 10) * 10}% of it)`);
  return [`wake ${hhmm(p.wake)}${prev > base + 4 * HOUR ? ` (asleep by day, since ${hhmm(prev)})` : ''}`]
    .concat(work.length ? work : p.busy.map(([a, b]) => `busy ${hhmm(a)}–${hhmm(b)}`), p.off ? ['a day off'] : [], [`sleep ${hhmm(p.sleep)}${later(p.sleep)}`]).join(', ');
}

function aheadText(t){
  const p = plan(iso(t)), out = [];
  for (const w of p.work || []) if (w.to > t) out.push(`${workWord(w)} ${w.from > t ? hhmm(w.from) : 'until'}${w.from > t ? '–' : ' '}${hhmm(w.to)}${w.place ? ' at ' + w.place : ''}`);
  if (p.wake > t) out.unshift(`get up around ${hhmm(p.wake)}`);
  if (p.sleep > t) out.push(`bed around ${hhmm(p.sleep)}`);
  return out.join('; ');
}

async function writeDay(day, change){
  const k = lifeKey();   
  for (let i = 0; i < 2; i++){
    const old = await M.day.get(day);
    if (lifeKey() !== k) return null;
    const rec = old ? Object.assign({}, old) : { day, slots: [], her: [], entry: '', from: 'skeleton', line: skeletonText(plan(day)) };
    if (old && !old.from && old.writer && old.writer !== 'life') rec.from = String(old.writer);   
    rec.rev = (old ? Number(old.rev) || 0 : 0) + 1;
    if (change(rec) === false) return old;
    const r = await M.day.put(rec, { writer: 'life' });
    if (r.ok){ cacheDay(r.record, k); return r.record; }
  }
  return null;
}

function timeOn(day, s, after){ const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim()); if (!m) return NaN; let t = dayStart(day) + (+m[1]) * HOUR + (+m[2]) * MIN; if (after && t < after - 6 * HOUR) t += DAY; return t; }

function readSlots(day, list){
  const ks = new Set(kinds()), p = plan(day), out = [];
  let last = 0;
  for (const s of [].concat(list || [])){
    if (!s || typeof s !== 'object') continue;
    let at = timeOn(day, s.at, last); if (!isFinite(at) || at < dayStart(day) || at > Math.max(dayStart(day) + DAY + 4 * HOUR, p.sleep)) continue;
    
    if ((at < p.wake - HOUR || at >= p.sleep) && s.busy !== 'asleep') continue;
    const doing = plain(s.doing).slice(0, 40); if (!doing) continue;
    
    if (at < p.wake && s.busy !== 'asleep' && !SLEEPS.test(doing)){ at = p.wake; if (out.some(x => x.at === at)) continue; }
    out.push({ at, until: timeOn(day, s.until, at), where: plain(s.where).slice(0, 20), doing, why: plain(s.why).slice(0, 60), busy: s.busy === true || s.busy === 'busy', kind: ks.has(s.kind) && s.kind !== 'journal' ? s.kind : '', mood: plain(s.mood).slice(0, 12) });
    last = at;
  }
  out.sort((a, b) => a.at - b.at);
  const slots = out.filter((s, i) => !i || s.at !== out[i - 1].at).slice(0, 12);
  slots.forEach((s, i) => { const next = slots[i + 1] ? slots[i + 1].at : Math.max(p.sleep, s.at + 30 * MIN); if (!(s.until > s.at) || s.until > next) s.until = next; });
  return slots.length >= 3 ? slots : null;
}
function readSketch(raw, days){
  const t = String(raw == null ? '' : raw).replace(/<think>[\s\S]*?<\/think>/gi, ''), m = t.match(/\{[\s\S]*\}/);
  if (!m) return null;
  let j; try { j = JSON.parse(m[0]); } catch { return null; }
  if (!j || typeof j !== 'object') return null;
  const list = Array.isArray(j.days) ? j.days : [{ date: days[0], slots: j.slots, entry: j.entry, posts: j.posts }];
  const out = {};
  for (const d of list) if (d && days.includes(String(d.date || ''))) out[d.date] = { slots: readSlots(d.date, d.slots), entry: plain(d.entry), posts: [].concat(d.posts || []).map(plain).filter(Boolean) };
  return Object.keys(out).length ? out : null;
}




const planned = r => !!r && (r.from === 'sketch' || (Array.isArray(r.slots) && r.slots.length > 0 && (r.from ? r.from !== 'skeleton' : !!r.writer && r.writer !== 'life')));
async function catchUpWork(t, st){
  const sinceDay = iso(st.since), today = iso(t), work = [];
  const have = await keptOf('post'), wrote = await keptOf('journal'), skipped = new Set(st.skipped || []);
  for (let k = WINDOW_DAYS - 1; k >= 0; k--){
    const day = iso(t - k * DAY); if (day < sinceDay) continue;
    const rec = await M.day.get(day), p = plan(day), w = { day, plan: p, rec, sketch: !planned(rec) && dayLead() === 'modu', entry: false, posts: [] };
    if (day !== today || w.sketch){
      if (p.diary <= t && p.diary > st.since && !wrote.has(day) && !(rec && rec.caught)) w.entry = true;
      w.posts = p.posts.filter(x => x.at <= t && x.at > st.since + GRACE && !have.has(x.id) && !skipped.has(x.id));
    }
    if (w.sketch || (day !== today && (w.entry || w.posts.length))) work.push(w);
  }
  
  
  const back = Math.max(WINDOW_DAYS, Math.min(14, Number(knob('day.catchup_entry_days', 7)) || 7)), older = [];
  for (let k = back - 1; k >= WINDOW_DAYS; k--){
    const day = iso(t - k * DAY); if (day < sinceDay) continue;
    const rec = await M.day.get(day), p = plan(day);
    if (p.diary <= t && p.diary > st.since && !wrote.has(day) && !(rec && rec.caught)) older.push({ day, plan: p, rec, sketch: false, entry: true, posts: [], old: true });
  }
  return work.concat(older);   
}

function cameBack(day){ const hd = herDays(), i = hd.indexOf(day); if (i < 1) return 0; const n = Math.round((dayStart(day) - dayStart(hd[i - 1])) / DAY); return n >= 2 ? n : 0; }

function herNote(day, today){
  const n = cameBack(day); if (n) return `${herName()} came back that day, after ${n} days without a word from her (the entry notices her return)`;
  const hd = herDays(); if (!(hd.length && day > hd[0] && day !== today && !hd.includes(day))) return '';
  
  return M.awayTold && M.awayTold(day) ? `${herName()} was away on the trip she had told you about, so she did not write that day` : `${herName()} did not write to you that day`;
}


async function settingText(first){
  const out = [], places = [].concat(knob('places', []) || []).filter(x => x && x.name);
  const home = places.filter(x => x.kind === 'home').map(x => x.name); if (home.length) out.push(`- You live at: ${home.join(', ')}`);
  const wk = String(knob('work.kind', '') || ''), blocks = [].concat(knob('work.blocks', []) || []).filter(b => b && b.from && b.to);
  if ((wk || blocks.length) && !ownWork()) out.push(`- Your work: ${[wk, blocks.map(b => `${b.from}–${b.to}${b.place ? ' at ' + placeName(b.place) : ''}`).join(', ')].filter(Boolean).join(', ')} (${Number(knob('work.days_off_per_week', 2)) || 0} days off a week)`);
  let cs = null; try { cs = can('currentState') ? M.currentState() : null; } catch {}
  if (cs){ for (const f of cs.fixed || []) out.push(`- ${f}`); for (const n of cs.now || []) out.push(`- ${n.key}: ${n.value}${n.from === 'said' ? ' (as you said it)' : ''}`); }
  const entries = [];
  for (let k = 3; k >= 1; k--){ const d = iso(dayStart(first) + 12 * HOUR - k * DAY), r = await M.day.get(d); if (r && r.entry) entries.push(`- ${d}: ${plain(r.entry).slice(0, 240)}`); }
  if (entries.length) out.push(`Your diary on the days before (the same people, names and things stay as you wrote them):\n${entries.join('\n')}`);
  return out.join('\n');
}

function chatBetween(from, to, n){
  return (M.store.msgs || []).filter(m => { const d = M.msgDate(m); return d && d.getTime() >= from && d.getTime() <= to && !m.is_system && (!M.chatCardKind || !M.chatCardKind(m)); })
    .slice(-n).map(m => `${hhmm(M.msgDate(m))} ${m.is_user ? herName() : who()}: ${plain(m.mes)}`).join('\n');
}

async function catchUp(t, st){
  if (paused()) return false;
  if (outside()) return doorDay(t);
  const today = iso(t), work = await catchUpWork(t, st);
  if (!work.length) return false;
  const sk = st.sketch && st.sketch.day === today ? st.sketch : { day: today, tries: 0, next: 0 };
  if (sk.tries >= SKETCH_TRIES || t < sk.next) return false;
  const days = work.map(w => w.day), first = days.slice().sort()[0], firstPlan = (work.find(w => w.sketch) || work[0]).day;
  
  const avoid = [];
  for (let k = 1; k <= 3; k++){ const d = iso(dayStart(firstPlan) + 12 * HOUR - k * DAY), r = await M.day.get(d); if (r && r.slots.length) avoid.push(`${d}:\n${slotsText(M.day.visible(r, t).slots)}`); }
  const hints = [];
  for (const w of work) if (w.sketch){ let h = []; try { h = can('state') ? M.state.undertow(w.day) : []; } catch {} w.hints = h.map(x => ({ key: x.key, line: x.line })); w.hints.forEach(x => hints.push(`- ${w.day}: ${x.line}`)); }
  const her = [];
  for (const w of work){ const r = await M.day.get(w.day), l = herText(r); if (l) her.push(`${w.day}:\n${l}`); const talk = chatBefore(Math.min(t, dayStart(w.day) + DAY), 20, w.day); if (w.entry && talk) her.push(`${w.day}, in chat:\n${talk.slice(-3000)}`); }
  const places = [].concat(knob('places', []) || []).filter(x => x && !(ownWork() && x.kind === 'work')).map(x => x && (x.name || x.id)).filter(Boolean).map(x => `- ${x}`)
    .concat(offers().filter(o => o.kind !== 'post' && o.kind !== 'journal').map(o => `- ${o.words} [${o.kind}]`));
  const extra = work.map(w => [w.entry ? 'entry' + (herNote(w.day, today) ? ` (${herNote(w.day, today)})` : '') : '', w.posts.length ? `posts at ${w.posts.map(x => hhmm(x.at)).join(', ')}` : ''].filter(Boolean).join('; ')).map((x, i) => x ? `- ${days[i]}: ${x}` : '').filter(Boolean);
  const pr = M.pronouns ? M.pronouns() : { zh: '他', en: 'he/him' }, d0 = new Date(dayStart(today) + 12 * HOUR);
  const frame = w => w.sketch ? skeletonText(w.plan) : w.old ? `(passed while ${herName()} was away: ${(w.rec && w.rec.line) || skeletonText(w.plan)}; no slots, only the entry, two or three sentences)` : '(already planned)';
  const text = await M.prompt('sketch', { char: who(), user: herName(), pronoun: pr.zh, pronoun_en: String(pr.en || '').split('/')[0],
    date: days.join(', '), weekday: days.length > 1 ? days.map(d => WEEK[new Date(d + 'T12:00').getDay()]).join(', ') : WEEK[d0.getDay()],
    skeleton: work.map(w => `${w.day}: ${frame(w)}`).join('\n'), places: places.join('\n') || '(home, work, the streets nearby)',
    setting: (await settingText(first)) || '(nothing beyond your card)', said: chatBetween(dayStart(first) - 12 * HOUR, t, 30).slice(-3000) || '(nothing)',
    avoid: avoid.join('\n\n') || '(nothing yet)', hints: hints.join('\n') || '(none)', her_part: her.join('\n\n') || '(nothing)', extra: extra.join('\n') || '(nothing)', lang: lang() });
  let got = null;
  const fail = async () => { sk.tries++; sk.next = t + SKETCH_BACKOFF * Math.pow(3, sk.tries - 1); st.sketch = sk; await saveState(st); };   
  
  
  
  const max = Math.min(8000, 600 + work.reduce((n, w) => n + (w.sketch ? 900 : 0) + (w.entry ? (w.old ? 200 : 450) : 0) + 90 * w.posts.length, 0));
  let cut = false;
  try { if (!text) throw new Error('no sketch prompt'); const raw = String(await call(text, { side: true, max, name: 'sketch', what: kindFor('sketch'), context: { day: today } }) || ''); got = readSketch(raw, days);
    if (!got){ cut = raw.includes('{') && !/\}\s*$/.test(raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()); throw new Error(cut ? 'sketch cut off' : 'unreadable sketch'); } }
  catch(e){
    if (isPaused(e) || isMoved(e)) return false;   
    if (cut) sk.tries = SKETCH_TRIES - 1;
    await fail(); return false;
  }
  if (!same()) return false;
  
  
  const partial = work.some(w => w.sketch && !(got[w.day] && got[w.day].slots));
  if (partial) await fail(); else st.sketch = { day: today, tries: 0, next: 0, done: true };
  let wrote = false;
  for (const w of work){
    const g = got[w.day] || { slots: null, entry: '', posts: [] };
    const r = await writeDay(w.day, x => {
      if (w.sketch && g.slots){ x.slots = g.slots; x.from = 'sketch'; x.hints = w.hints || []; delete x.line; }
      if (w.entry){ if (g.entry) x.entry = g.entry; if (w.day !== today) x.caught = true; }
    });
    if (r) wrote = true;
    if (!same()) return wrote;   
    if (w.entry && g.entry) await did({ kind: 'journal', id: w.day, day: w.day, at: w.plan.diary, text: g.entry, mood: 'neutral', from: 'life' });
    for (let i = 0; i < w.posts.length; i++){
      if (!same()) return wrote;
      if (g.posts[i]) await did({ kind: 'post', id: w.posts[i].id, day: w.day, at: w.posts[i].at, text: g.posts[i], mood: 'neutral', from: 'life' });
      else if (w.day !== today) st.skipped = (st.skipped || []).concat(w.posts[i].id).slice(-60);
    }
  }
  if (!same()) return wrote;
  await saveState(st);
  return wrote;
}


async function doorDay(t){
  const today = iso(t), rec = await M.day.get(today);
  const kind = kindFor('sketch'); if (!kind || planned(rec) || await M.door.asked(kind, today)) return false;
  let a = null;
  try { a = await askHim(kind, { day: today }); } catch(e){ if (isPaused(e)) return false; throw e; }
  if (!same()) return false;
  
  if (!a){
    const k = await M.door.asked(kind, today);
    if (k && k.refused){ const r0 = await M.day.get(today); const r = await M.day.put(Object.assign({}, r0 || { day: today, id: today, slots: [], her: [], entry: '' }, { refused: { why: String(k.why || ''), at: k.at }, rev: (r0 ? Number(r0.rev) || 0 : 0) + 1 }), { writer: 'door' }); if (r.ok) cacheDay(r.record, owner); }
    return false;
  }
  if (!Array.isArray(a.slots)) return false;
  const slots = [];
  for (const s of a.slots){
    if (!s || typeof s !== 'object') continue;
    const at = timeOn(today, s.at, slots.length ? slots[slots.length - 1].at : 0); if (!isFinite(at)) continue;
    const until = timeOn(today, s.until, at);
    slots.push({ at, until: isFinite(until) ? until : 0, where: plain(s.where).slice(0, 20), doing: plain(s.doing).slice(0, 40), why: plain(s.why).slice(0, 60), busy: s.busy === true, kind: '' });
  }
  if (!slots.length) return false;
  const r = await M.day.put(Object.assign({}, rec || {}, { day: today, id: today, slots, her: (rec && rec.her) || [], entry: (rec && rec.entry) || '', rev: (rec ? Number(rec.rev) || 0 : 0) + 1 }), { writer: 'door' });
  if (r.ok) cacheDay(r.record, owner);
  return !!r.ok;
}


async function skeletons(t, st){
  const from = Math.max(dayStart(iso(st.since)), dayStart(iso(t)) - (GAP_DAYS + WINDOW_DAYS) * DAY), to = dayStart(iso(t)) - WINDOW_DAYS * DAY;
  if (st.skeletonThrough && st.skeletonThrough >= iso(to)) return;
  for (let d = Math.max(from, st.skeletonThrough ? dayStart(st.skeletonThrough) + DAY : from); d <= to; d += DAY){
    const day = iso(d + 2 * HOUR); if (!(await M.day.get(day))){ if (!same()) return; await writeDay(day, () => {}); }   
  }
  if (!same()) return;
  st.skeletonThrough = iso(to); await saveState(st);   
}


async function herPart(day, upTo, log){
  const out = [];
  
  const msgs = (M.store.msgs || []).filter(m => { const d = M.msgDate(m); return d && !m.is_system && iso(d) === day && d.getTime() <= upTo && (!M.chatCardKind || !M.chatCardKind(m)) && !(m.extra && (m.extra.modu_recalled || m.extra.modu_deleted)); });
  if (msgs.length){
    const a = M.msgDate(msgs[0]).getTime(), z = M.msgDate(msgs[msgs.length - 1]).getTime(), first = msgs.find(m => m.is_user);
    out.push({ at: a, app: 'chat', what: 'chat', line: `你们聊了${msgs.length}句（${hhmm(a)}–${hhmm(z)}）` + (first ? `，她说起「${plain(first.mes).replace(/\*[^*]*\*/g, '').slice(0, 24)}」` : '') });
  }
  for (const s of await storyOf(day, upTo)) for (const l of s.lines){ const o = typeof l === 'string' ? { line: l } : l; if (o && o.line) out.push({ at: Number(o.at) || 0, app: s.app, what: '', line: `${s.where}：${plain(o.line)}` }); }
  let ev = log || []; if (!log) try { ev = M.eventList ? await M.eventList({ days: WINDOW_DAYS + 1 }) : []; } catch {}
  for (const e of ev) if (e && e.line && !e.quiet && iso(e.at) === day && e.at <= upTo) out.push({ at: e.at, app: e.app, what: String(e.what || ''), line: e.line });
  
  
  for (const i of (stateCache && stateCache.ignored) || []) if (i && i.at && iso(i.at) === day && i.at <= upTo)
    out.push({ at: i.at, app: 'reach', what: 'invite-ignored', line: '你约了她，她没有回' });
  return out.sort((a, b) => a.at - b.at).slice(-40);
}


async function writeHer(t, st, ok = same){
  const sinceDay = iso(st.since);
  let log = []; try { log = M.eventList ? await M.eventList({ days: WINDOW_DAYS + 1 }) : []; } catch {}   
  for (let k = WINDOW_DAYS - 1; k >= 0; k--){
    const day = iso(t - k * DAY); if (day < sinceDay) continue;
    const her = await herPart(day, t, log), old = await M.day.get(day);
    if (!ok()) return;   
    if (!her.length && !old) continue;
    if (old && JSON.stringify(old.her) === JSON.stringify(her.map(h => M.day.shape({ her: [h] }).her[0]))) continue;
    await writeDay(day, x => { x.her = her; });
  }
}


async function ageOut(t, st){
  const edge = iso(t - WINDOW_DAYS * DAY), batch = [];
  const from = st.agedThrough ? dayStart(st.agedThrough) + DAY : Math.max(dayStart(iso(st.since)), dayStart(edge) - (GAP_DAYS) * DAY);
  for (let d = from; d <= dayStart(edge); d += DAY){ const day = iso(d + 2 * HOUR), r = await M.day.get(day); if (r && !r.aged) batch.push({ day, record: M.day.visible(r, t) }); }
  if (!same()) return;
  if (batch.length){
    const last = batch[batch.length - 1];
    if (!accepts('day')) return;   
    if (!(await M.memorySource.tell({ kind: 'day', day: last.day, record: last.record, days: batch }))) return;
    for (const b of batch){ if (!same()) return; await writeDay(b.day, x => { x.aged = t; }); }
  }
  if (!same()) return;
  if (st.agedThrough !== edge){ st.agedThrough = edge; await saveState(st); }
}



function accepts(kind){
  try { const s = M.memorySource; return typeof s.accepts === 'function' ? !!s.accepts(kind) : true; } catch { return false; }
}

const herDays = () => [...new Set((M.store.msgs || []).filter(m => m.is_user).map(m => M.msgDate(m)).filter(Boolean).map(d => iso(d)))].sort();

async function absence(st){
  const hd = herDays(); if (hd.length < 2) return;
  const a = hd[hd.length - 2], b = hd[hd.length - 1], days = Math.round((dayStart(b) - dayStart(a)) / DAY), key = a + '|' + b;
  if (days < (Number(knob('away.after_days', 3)) || 3) || st.absence === key || !accepts('absence')) return;
  if (await M.memorySource.tell({ kind: 'absence', from: a, to: b, days }) && same()){ st.absence = key; await saveState(st); }
}

async function deeds(t, st){
  for (let k = WINDOW_DAYS - 1; k >= 0; k--){
    const day = iso(t - k * DAY), r = await M.day.get(day); if (!r) continue;
    for (const [i, s] of M.day.visible(r, t).slots.entries()){
      if (!s.kind || s.kind === 'post' || s.kind === 'journal' || !outlets(s.kind).length) continue;
      const id = `s${day.replace(/-/g, '')}${i}`; if ((await keptOf(s.kind)).has(id)) continue;
      if (!same()) return;
      await did({ kind: s.kind, id, day, at: s.at, text: s.doing, where: s.where, why: s.why, from: 'life' });
    }
  }
}




async function promised(text, said_at, said_id){
  const t = M.now().getTime(), day = iso(t), at = timeIn(text, day);
  if (isFinite(at) && at > t) return setSlot(at, text, { said_at, by: BY.test(text), said_id });
  if (await notOurs(day)) return keepSaid(t, text, said_at, said_id);
  return writeDay(day, x => {
    const i = x.slots.findIndex(s => s.at > t); if (i < 0) return false;
    x.slots = x.slots.slice(); x.slots[i] = Object.assign({}, x.slots[i], { doing: plain(text).slice(0, 40), why: plain(text).slice(0, 60), kind: '', busy: false }, said_id ? { said_id } : {});
  });
}



const WHEN = [[/凌晨/, 300], [/早上|早晨|一早|今早|this morning/i, 480], [/上午/, 600], [/中午|午饭|\bnoon\b|\blunch\b/i, 720], [/下午|this afternoon/i, 900],
  [/傍晚/, 1080], [/晚上|今晚|晚饭|tonight|this evening|\bdinner\b/i, 1170], [/半夜|深夜|夜里/, 1380]];
const NUM = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12 };

function timeIn(text, day){
  const s = String(text || '');
  if (/明天|明早|明晚|后天|昨天|昨晚|tomorrow|yesterday/i.test(s)) return NaN;
  const band = WHEN.find(([re]) => re.test(s));
  let m = /(\d{1,2})[:：](\d{2})/.exec(s), mins = NaN;
  if (m) mins = (+m[1]) * 60 + (+m[2]);
  else if ((m = /(\d{1,2}|十[一二]?|[一二两三四五六七八九十])\s*点\s*(半)?/.exec(s))){ let h = /\d/.test(m[1]) ? +m[1] : NUM[m[1]]; if (band && band[1] >= 720 && h < 12) h += 12; mins = h * 60 + (m[2] ? 30 : 0); }
  else if ((m = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i.exec(s))) mins = ((+m[1]) % 12 + (/pm/i.test(m[3]) ? 12 : 0)) * 60 + (+m[2] || 0);
  else if (band) mins = band[1];
  return isFinite(mins) && mins < 1440 ? dayStart(day) + mins * MIN : NaN;
}




const notOurs = async day => dayLead() !== 'modu' || otherPlanner(await M.day.get(day));
async function keepSaid(at, words, said_at, said_id){
  const k = lifeKey(), day = iso(at), id = `said-${day}`; let r = null; try { r = await M.records.get('life', id); } catch {}
  if (lifeKey() !== k) return [];   
  const lines = ((r && r.lines) || []).concat(Object.assign({ at, line: plain(words).slice(0, 80), said_at: said_at || M.now().getTime() }, said_id ? { id: String(said_id) } : {}));
  await M.records.put('life', Object.assign({}, r, { id, lines }), { app: 'life' });
  if (daysFor === k) saidOn[day] = lines;   
  return lines;
}


async function setSlot(at, words, o = {}){
  if (await notOurs(iso(at))) return keepSaid(at, words, o.said_at, o.said_id);
  const said = plain(words).slice(0, 80), doing = said.slice(0, 40), end = at;
  if (o.by && o.said_at && o.said_at < at) at = o.said_at;
  return writeDay(iso(at), x => {
    x.slots = x.slots.slice();
    const mine = Object.assign({ at, where: '', doing, why: '', busy: false, kind: '', said }, o.said_at ? { said_at: o.said_at } : {}, o.said_id ? { said_id: String(o.said_id) } : {});
    const i = x.slots.findIndex(s => s.at <= at && (!s.until || at < s.until));
    if (i >= 0){
      const s = x.slots[i];
      if (at - s.at >= 30 * MIN){ x.slots[i] = Object.assign({}, s, { until: at }); x.slots.splice(i + 1, 0, Object.assign({}, s, mine)); }
      else x.slots[i] = Object.assign({}, s, mine, { at: s.at });
      
      
      if (o.by && (s.until || 0) > end + 15 * MIN){ const k = x.slots.findIndex(y => y.said === said); if (k >= 0){ x.slots[k] = Object.assign({}, x.slots[k], { until: end }); x.slots.splice(k + 1, 0, Object.assign({}, s, { at: end })); } }
    } else {
      const j = x.slots.findIndex(s => s.at > at);
      x.slots.splice(j < 0 ? x.slots.length : j, 0, Object.assign({ until: j < 0 ? at + HOUR : x.slots[j].at, mood: '' }, mine));
    }
  });
}



const BY = /之前|以前|\bbefore\b|\bby\s+(\d|noon|midnight|tonight|then|the time)/i;
const GREET = /(早上|早晨|上午|中午|下午|晚上|午)好|早安|晚安|good (morning|afternoon|evening|night)/i;
const PAST = /(吃|做|去|买|看|睡|洗|喝|到|回|完|忙)了|过了|刚才|刚刚|已经|\b(had|did|was|went|ate|finished)\b/i;
const AHEAD = /要|会|打算|准备|待会|一会|等下|等会|约了|\b(will|going to|gonna|plan)\b|i'll/i;
const TIMEWORDS = /凌晨|早上|早晨|一早|今早|上午|中午|下午|傍晚|晚上|今晚|半夜|深夜|夜里|\d{1,2}[:：]\d{2}|(\d{1,2}|十[一二]?|[一二两三四五六七八九十])\s*点\s*半?|\b\d{1,2}(:\d{2})?\s*(am|pm)\b|tonight|this (morning|afternoon|evening)|noon|\bat\b/gi;
function isPlan(l){
  if (GREET.test(l)) return false;
  if (PAST.test(l) && !AHEAD.test(l)) return false;
  return l.replace(TIMEWORDS, '').replace(/[\s，。！？、,.!?…~吧呀啊呢哦嗯]/g, '').length >= 1;
}


async function heard(msg){
  const t = M.now().getTime(), today = iso(t), d = M.msgDate(msg);
  if (msg.extra && msg.extra.modu_reach) return 0;                                           
  if (!d || Math.abs(t - d.getTime()) > 10 * MIN || iso(d.getTime()) !== today) return 0;   
  let n = 0;
  for (const line of String((M.regex && M.regex.clean ? M.regex.clean(msg.mes || '') : msg.mes) || '').replace(/\*[^*\n]*\*/g, '').split(/\n+/)){   
    const l = plain(line.replace(/\[[^\]]*\]/g, '')); if (!l || n >= 2 || !isPlan(l)) continue;
    const at = timeIn(l, today); if (!isFinite(at) || at < t - 15 * MIN) continue;
    await setSlot(at, l, { said_at: d.getTime(), by: BY.test(l), said_id: msg.extra && msg.extra.modu_id }); n++;
  }
  return n;
}







let days = {}, daysFor = '', daysAt = '', saidOn = {}, readEpoch = {};
const daysNow = () => daysFor && daysFor === lifeKey() ? days : {};
const saidNow = () => daysFor && daysFor === lifeKey() ? saidOn : {};


function cacheDay(r, k){ if (r && r.day && k && daysFor === k) days[r.day] = r; }
async function readDays(){
  if (!who() || !can('day')) { days = {}; daysFor = ''; return; }
  const t = M.now().getTime(), key = lifeKey(), next = {}; const e = readEpoch;
  const said = {};
  for (let k = 0; k < WINDOW_DAYS; k++){ const d = iso(t - k * DAY), r = await M.day.get(d); if (r) next[d] = r; let s = null; try { s = await M.records.get('life', `said-${d}`); } catch {} if (s && s.lines) said[d] = s.lines; }
  if (key === lifeKey() && e === readEpoch){ days = next; daysFor = key; daysAt = iso(t); saidOn = said; }
}

function daysFresh(){ if (who() && can('day') && (daysFor !== lifeKey() || daysAt !== iso(M.now().getTime()))) return readDays().then(() => M.updatePresence && M.updatePresence()).catch(() => {}); return null; }


function moodNow(t, slot){
  const today = iso(t), rec = daysNow()[today];
  
  let aw = null; try { aw = can('state') && (M.state.awayNow ? M.state.awayNow(t) : M.state.away(knob('away', null), herDays(), today)); } catch {}
  if (aw && aw.strength >= 0.34) return aw.mood;
  let m = slot && slot.mood || '';
  
  
  const msgs = M.store.msgs || [];
  let n = 0;
  for (let i = msgs.length - 1; i >= 0; i--){ const d = M.msgDate(msgs[i]); if (!d) continue; const day = iso(d); if (day < today) break; if (day === today && d.getTime() <= t) n++; }
  if (n >= (Number(knob('day.long_chat', 20)) || 20)) m = String(knob('mood.lift_word', 'content'));
  if (rec && rec.her.some(h => h.at <= t && /ignor|expire/.test(h.what))) m = String(knob('mood.dim_word', 'tired'));
  return m;
}





const SLEEPS = /^(在)?(睡觉|睡着|午睡|小睡|补觉|睡懒觉|睡回笼觉|打盹)|^(sleep|nap|asleep)/i;
function status(t){
  if (!who()) return null;
  t = +t;
  
  const presence = doing(t), slotIn = r => r ? M.day.slotAt(M.day.visible(r, t), t) : null, D = daysNow(), s0 = slotIn(D[iso(t)]) || slotIn(D[iso(t - DAY)]);
  const sleeps = !!s0 && SLEEPS.test(s0.doing), slot = s0 && (presence === 'asleep' ? sleeps : !sleeps && !(s0.busy && presence === 'here')) ? s0 : null;
  return { presence, where: slot ? slot.where : '', busy: presence === 'busy', what: slot ? slot.doing : '', inChat: inChat(slot), since: slot ? slot.at : null, mood: moodNow(t, slot) };
}

function lastWake(t){ const p = plan(iso(t)); return p.wake <= t ? p.wake : plan(iso(t - DAY)).wake; }


const atOf = ctx => { const n = M.now().getTime(), a = Number(ctx && ctx.opts && ctx.opts.at); return a && a < n ? a : n; };



function todayText(t){
  if (daysFor !== lifeKey() || !who()) return '';
  const days = daysNow(), saidOn = saidNow(), today = iso(t), up = lastWake(t), slots = [];
  for (const d of [iso(t - DAY), today]){ const r = days[d]; if (r) slots.push(...M.day.visible(r, t).slots.filter(s => s.at >= up - HOUR && s.at <= t)); }
  const rec = days[today], v = rec ? M.day.visible(rec, t) : null, asleep = (status(t) || {}).presence === 'asleep', ahead = aheadText(t), parts = [];
  parts.push(slotsText(slots, true) || (up <= t && !asleep ? `- ${hhmm(up)} got up; nothing much yet` : ''));
  if (v && herText(v, t)) parts.push(`With her today:\n${herText(v, t)}`);
  
  const told = (saidOn[today] || []).filter(l => !inChat({ said: l.line, said_at: l.said_at }));
  if (told.length) parts.push(`You told her in chat:\n${told.map(l => `- ${hhmm(l.at)} ${l.line}`).join('\n')}`);
  if (v && v.entry && plan(today).diary <= t) parts.push(`Your diary tonight: ${v.entry}`);
  if (ahead) parts.push(`Still ahead today, as you planned it (it has not happened yet: never tell it as done): ${ahead}.`);
  const h = rec ? hintsText(rec) : '', body = parts.filter(Boolean);
  if (!body.length && !h) return '';
  const head = `Your day today (${today}, now ${hhmm(t)}${asleep ? ', you are asleep' : `; you got up at ${hhmm(up)}`}). You lived it; she knows only what you told her. When she asks what you are doing or have done today, answer from this:`;
  return (body.length ? `${head}\n${body.join('\n')}` : '') +
    (h ? `${body.length ? '\n\n' : ''}Known to you, never said (it may colour your mood and choices today; never say it, quote it or hint at it in words):\n${h}` : '');
}

function olderText(t){
  if (daysFor !== lifeKey()) return '';
  const days = daysNow(), out = [];
  for (let k = WINDOW_DAYS - 1; k >= 1; k--){
    const day = iso(t - k * DAY), r = days[day]; if (!r) continue;
    const v = M.day.visible(r, t), head = k === 1 ? `Yesterday (${day})` : day;
    const parts = [slotsText(v.slots, true) || (r.line ? `- ${r.line}` : ''), herText(v, t) ? `With her:\n${herText(v, t)}` : '', v.entry && !inLately(v.entry) ? `Your diary that night: ${v.entry}` : ''].filter(Boolean);
    if (parts.length) out.push(`${head}:\n${parts.join('\n')}`);
  }
  return out.length ? `Your own last days (you lived them; she knows only what you told her or did with her):\n${out.join('\n\n')}` : '';
}


function inLately(entry){ const k = plain(entry).slice(0, 24); return !!k && plain(latelyNow()).includes(k); }
function daysText(t){ return [todayText(t), olderText(t)].filter(Boolean).join('\n\n'); }


async function book(kind, at, key, payload){
  const id = `life-${kind}-${key}`.slice(0, 64);
  const k = lifeKey();
  try { if (await M.jobs.get(id) || lifeKey() !== k) return; await M.jobs.add({ id, kind, at, owner: 'life', payload: payload || null }); } catch(e){ console.error(e); }
}
async function bookDay(t){
  const today = iso(t), p = plan(today), tomorrow = iso(t + DAY);
  await book('wake', plan(tomorrow).wake, tomorrow);
  for (const x of p.posts) if (x.at > t) await book('post', x.at, x.id);
  if (p.diary > t) await book('evening', p.diary, today);
}

async function run(job){ await wake({ job: true }); return true; }


function later(ms){
  const t = M.now().getTime();
  if (hasScheduler()) return book('more', t + ms, String(t));
  clearTimeout(again); again = setTimeout(() => wake(), ms);
}



async function due(t){
  
  
  const st = await state(), from = Math.max(st.since + GRACE, dayStart(iso(t)));
  const skipped = new Set(st.skipped || []);
  const have = await keptOf('post'), wrote = await keptOf('journal');
  const jobs = [];
  for (let d = dayStart(iso(from)) - DAY; d <= t; d += DAY){
    const p = plan(iso(d + 2 * HOUR));
    for (const x of p.posts) if (x.at > from && x.at <= t && !have.has(x.id) && !skipped.has(x.id)) jobs.push({ kind: 'post', id: x.id, at: x.at, day: p.day });
    if (p.diary > from && p.diary <= t && !wrote.has(p.day) && v05()) jobs.push({ kind: 'journal', id: p.day, at: p.diary, day: p.day });
  }
  for (const o of outlets()) if (o.answers && typeof o.answers.list === 'function')
    for (const r of await tryAsk(() => o.answers.list(), [])){ const l = (r.later || [])[0]; if (l && l.at <= t) jobs.push({ kind: 'react', app: o.app, post: r.id, at: l.at, what: l.what }); }
  jobs.sort((a, b) => a.at - b.at);
  return { jobs, st };
}


let running = null, calls = 0, budget = BUDGET, failUntil = 0, again = null, owner = '', wakeH = null;
const same = () => owner === lifeKey();

function lifeKey(){ return (M.currentId || '') + '|' + who(); }

function wake(opts = {}){
  if (running) return running;
  running = (async () => {
    let wrote = 0, left = 0;
    try {
      if (!who() || (!opts.force && Date.now() < failUntil)) return { wrote, left };
      owner = (M.currentId || '') + '|' + who(); wakeH = typeof M.chatOf === 'function' ? M.chatOf() : null; calls = 0; budget = opts.budget || BUDGET;
      await appsReady();
      if (can('door') && typeof M.door.ready === 'function') await M.door.ready();   
      const t = M.now().getTime();
      
      
      
      
      const lead = !!(opts.force || opts.job) || !(can('clock') && M.clock.leader === false);
      if (v05() && lead) try {
        
        const st0 = await state();
        if (same()) await skeletons(t, st0); if (same()) await writeHer(t, st0);
        if (same() && await catchUp(t, st0)) wrote++;
        if (same()) await ageOut(t, st0); if (same()) await absence(st0); if (same()) await deeds(t, st0);
      } catch(e){ console.error(e); }
      if (v05()) await readDays();
      const { jobs, st } = await due(t);
      let i = 0;
      for (; i < jobs.length; i++){
        if (!same()) break;
        const j = jobs[i];
        if (j.kind !== 'react' || j.what !== 'like'){ if (calls >= budget || paused() || !lead) break; }
        try {
          if (j.kind === 'post') await doPost(j, st);
          else if (j.kind === 'journal') await doDiary(j);
          else await doReact(j);
          wrote++;
        } catch(e){ if (isMoved(e)) break; if (!isPaused(e)) failUntil = Date.now() + 5 * MIN; left = jobs.length - i; return { wrote, left }; }
      }
      left = jobs.length - i;
      if (paused() || !lead) left = 0;   
      if (!left && same() && v05()){ for (const j of await M.jobs.due(t)) if (j.owner === 'life') await M.jobs.done(j.id, 'life'); await bookDay(t); }
    } finally {
      running = null;
      refreshLately();
    }
    return { wrote, left };
  })().then(r => { if (r.left && Date.now() >= failUntil) later(8000); return r; });
  return running;
}




const odds = { post: { comment: 0.75, like: 0.2 }, comment: { reply: 0.8 } };


const SEEN_SOON = [2, 8];   



const answering = () => outlets().filter(o => o.answers && typeof o.answers.get === 'function' && typeof o.answers.plan === 'function');
async function seenInChat(){
  if (!who()) return 0;
  await appsReady();
  const t = M.now().getTime(); let n = 0;
  for (const o of answering()){
    let posts = [];
    try { posts = (await o.answers.list()) || []; } catch { continue; }
    for (const p of posts){
      const later = p.later || [];
      if (!later.length || !(p.at <= t) || t - p.at > DAY) continue;
      const soon = t + (SEEN_SOON[0] + Math.floor(Math.random() * (SEEN_SOON[1] - SEEN_SOON[0] + 1))) * MIN;
      const last = later[later.length - 1].at; if (last <= soon) continue;
      const shift = last - soon;   
      const fresh = await o.answers.get(p.id);
      if (JSON.stringify((fresh ? fresh.later : later) || []) !== JSON.stringify(later)) continue;
      const moved = later.map(l => ({ at: Math.max(t + MIN, l.at - shift), what: l.what }));
      await o.answers.plan(p.id, moved);
      await book('react', moved[0].at, `${String(p.id).replace(/[^A-Za-z0-9_-]/g, '')}-${moved[0].at}`);
      n++;
    }
  }
  return n;
}


async function react(id, what, app){
  await appsReady();
  for (const o of answering()){
    if (app && o.app !== app) continue;
    const cur = await o.answers.get(id); if (!cur) continue;
    const rec = cur.record;
    if ((cur.later || []).length) return rec;            
    if ((cur.answered || 0) >= 3) return rec;             
    const p = odds[what] || {}, x = Math.random();
    let act = null;
    if (what === 'post') act = x < p.comment ? 'comment' : x < (p.comment + (p.like || 0)) ? 'like' : null;
    else act = x < p.reply ? 'reply' : null;
    if (!act) return rec;
    const t = M.now().getTime(), lo = Math.log(5 * MIN), hi = Math.log(3 * HOUR);
    const at = free(t + Math.round(Math.exp(lo + Math.random() * (hi - lo))));
    const later = [{ at, what: act }];
    if (act === 'comment' && Math.random() < 0.5) later.unshift({ at: at - MIN, what: 'like' });
    const rec2 = await o.answers.plan(id, later);
    await book('react', later[0].at, `${String(id).replace(/[^A-Za-z0-9_-]/g, '')}-${later[0].at}`);
    return rec2;
  }
  return null;
}




let lately = '', latelyFor = '';
const latelyNow = () => latelyFor && latelyFor === lifeKey() ? lately : '';
async function refreshLately(){
  if (!who()) { lately = ''; latelyFor = ''; return; }
  const k = lifeKey(); const e = readEpoch;
  try {
    const t = M.now().getTime(), since = t - WINDOW_DAYS * DAY;
    const when = at => { const d = iso(at), today = iso(t), y = iso(t - DAY); return `${d === today ? 'today' : d === y ? 'yesterday' : d} ${hhmm(at)}`; };
    
    const lines = [];
    for (const o of ordered()) if (typeof o.remember === 'function') for (const l of await tryAsk(() => o.remember({ now: t, since, when }), [])) if (l) lines.push(String(l));
    if (lifeKey() === k && e === readEpoch){ lately = lines.length ? `What you did lately on your own phone, in your own words (you remember it; she may have seen your posts):\n${lines.join('\n')}` : ''; latelyFor = k; }
  } catch { lately = ''; latelyFor = ''; }
  addBlock();
}
function addBlock(){
  try { if (!M.contextBlocks().some(b => b.id === 'life')) M.setContextBlock('life', { after: 'memory', priority: 45, budget: 1200, build: () => latelyNow() }); } catch {}
  
  try { if (!M.contextBlocks().some(b => b.id === 'days')) M.setContextBlock('days', { after: 'memory', priority: 46, budget: 1800, build: ctx => olderText(atOf(ctx)) }); } catch {}
  
  try { if (!M.contextBlocks().some(b => b.id === 'today')) M.setContextBlock('today', { after: 'now', priority: 71, budget: 1500, build: ctx => todayText(atOf(ctx)).slice(0, ctx && ctx.budget != null ? ctx.budget : 1500) }); } catch {}
}



function dayPlan(d){
  if (!who()) return null;
  const t = d.getTime(), s = status(t);
  
  if (stateCache && stateFor === who() && !M.store.seeded && t - stateCache.since < HERE_AFTER_ARRIVAL && t >= stateCache.since) return Object.assign(s, { presence: 'here', busy: false });
  return s;
}
if (M.setDayPlan) M.setDayPlan(dayPlan);

M.on(ev => {
  if (ev === 'loaded'){ readEpoch = {}; stateCache = null; lately = ''; latelyFor = ''; days = {}; daysFor = ''; addBlock(); hookScheduler(); state().then(readDays).then(() => M.setDayPlan && M.setDayPlan(dayPlan)).then(() => M.paramsRead).then(() => later(1500)).catch(() => {}); }
  if (ev === 'records') { clearTimeout(refreshLately.t); refreshLately.t = setTimeout(() => { refreshLately(); readDays().then(() => M.updatePresence && M.updatePresence()).catch(() => {}); }, 300); }
});





const unsaidDays = new Map();   
const evDay = d => { const x = M.msgDate ? M.msgDate({ send_date: d && d.at }) : null; return x ? iso(x.getTime()) : ''; };
const hereFor = d => d && d.here !== false && (d.companion == null || String(d.companion) === String(M.currentId || ''));
async function rewriteHer(days){
  const k = lifeKey(), ok = () => lifeKey() === k, t = M.now().getTime();
  const st = await state(); if (!ok()) return;
  await writeHer(t, st, ok); if (!ok()) return;
  const edge = iso(t - (WINDOW_DAYS - 1) * DAY);
  for (const day of days){
    if (!day || day >= edge) continue;   
    const old = await M.day.get(day); if (!ok()) return; if (!old) continue;
    const line = (await herPart(day, dayStart(day) + DAY - 1, [])).filter(h => h.app === 'chat'); if (!ok()) return;
    const her = old.her.filter(h => h.app !== 'chat').concat(line).sort((a, b) => a.at - b.at);
    if (JSON.stringify(her) === JSON.stringify(old.her)) continue;
    await writeDay(day, x => { x.her = her; });
  }
  if (ok()) await readDays();
}



async function unsayPlan(id, days){
  if (!id) return;
  const k = lifeKey(), ok = () => lifeKey() === k;
  for (const day of days){
    if (!day) continue;
    const r = await M.day.get(day); if (!ok()) return;
    if (r && r.slots.some(s => s.said_id === id)) await writeDay(day, x => { x.slots = x.slots.map(s => { if (s.said_id !== id) return s; const c = Object.assign({}, s, { doing: '', why: '' }); delete c.said; delete c.said_at; delete c.said_id; return c; }); });
    if (!ok()) return;
    let s = null; try { s = await M.records.get('life', `said-${day}`); } catch {}
    if (!ok()) return;
    if (s && Array.isArray(s.lines) && s.lines.some(l => l && l.id === id)){ const lines = s.lines.filter(l => !(l && l.id === id)); await M.records.put('life', Object.assign({}, s, { lines }), { app: 'life' }); saidOn[day] = lines; }
  }
}
const windowDays = (t, more) => { const out = []; for (let k = 0; k < WINDOW_DAYS; k++) out.push(iso(t - k * DAY)); if (more && !out.includes(more)) out.push(more); return out; };
M.on((ev, d) => { if (ev !== 'edited' || !d || !who() || !v05()) return;
  const day = evDay(d), plan = !d.is_user && d.id && (d.op === 'delete' || d.op === 'regenerate') ? String(d.id) : '';
  if (!hereFor(d)){ if (d.companion != null){ const s = unsaidDays.get(String(d.companion)) || { days: new Set(), plans: new Set() }; s.days.add(day); if (plan) s.plans.add(plan); unsaidDays.set(String(d.companion), s); } return; }
  const job = async () => {
    if (plan) await unsayPlan(plan, windowDays(M.now().getTime(), day));
    if (d.op === 'regenerate'){ const m = d.msg; if (!m || !m.mes) return;   
      if (m.extra && Array.isArray(m.extra.modu_promises) && m.extra.modu_promises.length) await promised(m.extra.modu_promises[0], M.msgDate(m) && M.msgDate(m).getTime(), m.extra.modu_id);
      else if (!(m.extra && m.extra.modu_reach)) await heard(m);
      return; }
    await rewriteHer([day]);
  };
  job().catch(e => console.error(e)); });

M.on(ev => { if (ev !== 'loaded') return; const id = String(M.currentId || ''), left = unsaidDays.get(id); if (!left || !who() || !v05()) return;
  unsaidDays.delete(id);
  (async () => { for (const p of left.plans) await unsayPlan(p, windowDays(M.now().getTime(), '').concat([...left.days])); await rewriteHer([...left.days]); })().catch(e => console.error(e)); });

async function noteIgnored(d){
  const st = await state(), t = M.now().getTime();
  if ((st.ignored || []).some(x => x.id === d.invite)) return;
  st.ignored = (st.ignored || []).concat({ id: String(d.invite || ''), at: t }).slice(-20); await saveState(st);
  if (v05()){ await writeHer(t, st); await readDays(); if (M.updatePresence) M.updatePresence(); }
}
M.on((ev, d) => { if (ev === 'reach' && d && d.op === 'invite' && d.state === 'ignored' && who()) noteIgnored(d).catch(e => console.error(e)); });

M.on((ev, d) => { if (ev === 'message' && d && d.is_user) daysFresh(); });
try { if (can('clock') && typeof M.clock.on === 'function') M.clock.on(() => { daysFresh(); }); } catch {}


M.on((ev, d) => { if (ev === 'message' && d && d.is_user === false && d.extra && Array.isArray(d.extra.modu_promises) && d.extra.modu_promises.length) promised(d.extra.modu_promises[0], M.msgDate(d) && M.msgDate(d).getTime(), d.extra.modu_id).catch(() => {}); });

M.on((ev, d) => { if (ev === 'message' && d && d.is_user === false && d.mes && v05() && !(d.extra && (d.extra.modu_reach || (Array.isArray(d.extra.modu_promises) && d.extra.modu_promises.length)))) heard(d).catch(() => {}); });

M.on((ev, d) => { if (ev === 'message' && d && d.is_user === false && d.mes) seenInChat().catch(() => {}); });




const hasScheduler = () => can('jobs') && !!M.jobs && typeof M.jobs.handle === 'function';
function hookScheduler(){ if (hasScheduler() && !hookScheduler.done){ hookScheduler.done = true; try { M.jobs.handle('life', run); } catch(e){ console.error(e); } } }
hookScheduler();
if (!hasScheduler()) setInterval(() => wake(), 30000);

if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

window.ModuLife = { version: '0.4', get KINDS(){ return kinds(); }, kinds, offers, plan, doing, wake, react, odds, seenInChat, SEEN_SOON, lately: () => latelyNow(), WINDOW_DAYS, BUDGET,
  
  status: t => status(t == null ? M.now().getTime() : +t), days: t => daysText(t == null ? M.now().getTime() : +t), run, herPart, paused, readSketch,
  
  timeIn, isPlan, ahead: t => aheadText(t == null ? M.now().getTime() : +t),
  
  refused: async day => { const kind = kindFor('sketch'); if (!kind || !can('door')) return null; const k = await M.door.asked(kind, day || iso(M.now().getTime())); return k && k.refused ? { refused: true, why: k.why || '', at: k.at } : null; } };
})();
