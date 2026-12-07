


(function(core){
'use strict';
const { emit, store, msgDate, isoDay, tidyCJK, slug, saveMemoryItem, pronouns, LANG_NAME, chatLanguage,
  callModel } = core;











const MEMORY_PART = 12000, MEMORY_PARTS = 24, MEMORY_MAX = 4000, MEMORY_ROOM = 12000;
let memJob = null;
function memoryJob(){ return memJob && memJob.who === core.currentId ? { running: true, done: memJob.done, total: memJob.total, found: memJob.found } : null; }
function deriveMemory(settings, opts={}){
  if (memJob && memJob.who === core.currentId) return memJob.promise;
  const job = memJob = { who: core.currentId, gen: core.storeGen, H: core.companionOf ? core.companionOf() : null, done: 0, total: 1, found: 0 };   
  job.promise = deriveParts(settings, opts, job).finally(() => {
    if (memJob === job) memJob = null;
    emit('memoryjob', { running: false, done: job.done, total: job.total, found: job.found });
  });
  return job.promise;
}

const herLabel = () => { const u = core.userName(); return u && u !== 'You' ? u : 'User'; };   


const chatLines = (msgs, marks) => { const her = herLabel(); return msgs.map(m => { const w = marks && marks.get(m); return `[${isoDay(msgDate(m))}${w ? ' ' + w : ''}] ${m.is_user ? her : store.name}: ${m.mes}`; }); };

const sift = ms => core.logs ? core.logs.forMemory(ms) : Promise.resolve({ msgs: ms, marks: new Map(), note: '' });
const noted = (opts, L) => L && L.note ? Object.assign({}, opts, { whereNote: L.note }) : opts;
async function deriveParts(settings, opts, job){
  const every = store.msgs.filter(m => !core.chatCardKind(m)), L = await sift(every), msgs = L.msgs, lines = chatLines(msgs, L.marks);
  if (!msgs.length && every.length){ await readThrough(every); return Object.assign([], { none: true }); }   
  opts = noted(opts, L);
  
  const parts = []; let cur = '';
  for (const l of lines){
    const t = l.length > MEMORY_PART ? l.slice(0, MEMORY_PART) : l;
    if (cur && cur.length + t.length + 1 > MEMORY_PART){ parts.push(cur); cur = ''; }
    cur += (cur ? '\n' : '') + t;
  }
  if (cur || !parts.length) parts.push(cur);
  const use = parts.slice(-MEMORY_PARTS);
  job.total = use.length; emit('memoryjob', memoryJob());
  const all = [];
  for (let i = 0; i < use.length; i++){
    if (core.storeGen !== job.gen) break;   
    let items;   
    try { items = await deriveOne(settings, Object.assign({}, opts, { for: job.H }), use[i], msgs, i === use.length - 1, use.length > 1); }
    catch(e){ if (e && e.code === 'moved' && e.lease) break; throw e; }
    if (core.storeGen !== job.gen) break;
    await keepItems(items);
    if (!items.read && !items.none) all.unread = true;   
    all.push(...items); job.done = i + 1; job.found = all.length;
    if (items.length) emit('memory', store.memory);
    emit('memoryjob', memoryJob());
  }
  if (!all.length) emit('memory', store.memory);   
  if (core.storeGen === job.gen && job.done === use.length) await readThrough(every);   
  if (core.memoryOwn && core.storeGen === job.gen){ try { await core.memoryOwn.consistency(); } catch(e){ console.error(e); } }   
  return all;
}
async function keepItems(items){
  const who = core.storeGen;   
  for (const it of items){ if (core.storeGen !== who) break; it.file = `${it.date}-${it.kind}-${slug(it.text)}.md`; await saveMemoryItem(it); if (core.storeGen !== who) break; store.memory.push(it); }
  if (core.memoryOwn) for (const f of items.said || []) await core.memoryOwn.noteSaid(f.key, f.text, 'chat', 'chat.jsonl');
}









const IQ = 'memory-queue', IQID = 'import', IMPORT_CHARS = 24000, IMPORT_TRIES = 3, HOUR = 3600000;
const outside = () => !!(core.memorySource && core.memorySource.outside) || !!(core.door && core.door.outside());   
async function importQueued(R = core.records){ try { const r = await R.get(IQ, IQID); return r && r.msgs ? r : null; } catch { return null; } }

async function queueImportMemory(n){
  if (!store.name || !(Number(n) > 0) || outside()) return false;
  await core.records.commit(IQ, { id: IQID, v: 1, msgs: Number(n), fails: 0, retry_at: 0, at: core.now().getTime() }, { writer: 'core', app: 'memory' });
  importMemory().catch(e => console.error(e));
  return true;
}
let importing = null;
function importMemory(){ if (!importing) importing = importOnce().finally(() => { importing = null; }); return importing; }
async function importOnce(){
  const who = core.currentId, gen = core.storeGen, R = core.records.bound(), H = core.companionOf ? core.companionOf() : null;   
  const q = await importQueued(R); if (!q || (H && !H.same())) return null;   
  if (outside()){ try { await R.remove(IQ, IQID); } catch {} return null; }
  if ((core.paused && core.paused()) || (q.retry_at && core.now().getTime() < q.retry_at)) return null;
  if (memJob && memJob.who === who){ await memJob.promise.catch(() => {}); if (core.storeGen === gen) await R.remove(IQ, IQID).catch(() => {}); return null; }   
  const job = memJob = { who, gen, done: 0, total: 1, found: 0 };
  let items = null, paused = false;
  job.promise = (async () => {
    emit('memoryjob', memoryJob());
    const every = store.msgs.filter(m => !core.chatCardKind(m)), L = await sift(every), msgs = L.msgs, lines = chatLines(msgs, L.marks);
    let hist = '', cut = false;
    for (let i = lines.length - 1; i >= 0; i--){ const l = lines[i].slice(0, IMPORT_CHARS); if (hist && hist.length + l.length + 1 > IMPORT_CHARS){ cut = true; break; } hist = l + (hist ? '\n' + hist : ''); }
    if (!msgs.length && every.length){ await R.remove(IQ, IQID).catch(() => {}); await readThrough(every, R); return []; }   
    try { items = await deriveOne(null, noted({ side: true, for: H, partNote: cut ? ' This is the newest part of a long chat that was just brought in; its older part is not shown.' : '' }, L), hist, msgs, true, false); }
    catch(e){ if (e && (e.code === 'paused' || (e.code === 'moved' && e.lease))) paused = true; else console.error(e); items = null; }
    if (core.storeGen !== gen) return [];
    if (items && items.read){
      await keepItems(items); job.done = 1; job.found = items.length;
      if (core.storeGen !== gen) return [];   
      await R.remove(IQ, IQID).catch(() => {});
      await readThrough(every, R);
      emit('memory', store.memory);
      if (core.memoryOwn){ try { await core.memoryOwn.consistency(); } catch(e){ console.error(e); } }
      return items;
    }
    if (!paused){ const fails = (Number(q.fails) || 0) + 1;   
      if (fails >= IMPORT_TRIES){ await R.remove(IQ, IQID).catch(() => {}); await readThrough(every, R); }
      else await R.commit(IQ, Object.assign({}, q, { rev: undefined, fails, retry_at: core.now().getTime() + Math.min(24, Math.pow(2, fails - 1)) * HOUR }), { writer: 'core', app: 'memory' }).catch(() => {}); }
    return null;
  })().finally(() => {
    if (memJob === job) memJob = null;
    emit('memoryjob', { running: false, done: job.done, total: job.total, found: job.found });
  });
  return job.promise;
}













const CQID = 'chat', DAY_TRIES = 3;
async function readThrough(msgs, R = core.records.bound()){   
  const last = Math.max(0, ...msgs.map(m => { const d = msgDate(m); return d ? d.getTime() : 0; }));
  if (!last) return;
  let q = null; try { q = await R.get(IQ, CQID); } catch {}
  if (q && Number(q.through) >= last) return;
  await R.commit(IQ, { id: CQID, v: 1, through: last, fails: 0, retry_at: 0, at: core.now().getTime() }, { writer: 'core', app: 'memory' }).catch(() => {});
}
let daily = null;
function dayMemory(){ if (!daily) daily = dayOnce().finally(() => { daily = null; }); return daily; }
async function dayOnce(){
  const who = core.currentId, gen = core.storeGen, R = core.records.bound(), H = core.companionOf ? core.companionOf() : null;   
  if (!store.name || outside() || (memJob && memJob.who === core.currentId) || importing || await importQueued(R)) return null;
  if (H && !H.same()) return null;   
  const on = core.param ? core.param('memory.daily', true) : true; if (on === false || on === 'off' || on === 0) return null;
  const d = core.now(), today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();   
  let q = null; try { q = await R.get(IQ, CQID); } catch {}
  if (H && !H.same()) return null;   
  const put = x => R.commit(IQ, Object.assign({ id: CQID, v: 1, through: today, fails: 0, retry_at: 0 }, q ? { through: q.through } : {}, x, { at: d.getTime() }), { writer: 'core', app: 'memory' });
  if (!q || !isFinite(Number(q.through))){ await put({ through: today }); return null; }   
  if ((core.paused && core.paused()) || (q.retry_at && d.getTime() < q.retry_at)) return null;
  const at = m => { const x = msgDate(m); return x ? x.getTime() : 0; };
  if (!store.msgs.some(m => m.is_user && at(m) >= today)) return null;   
  const L = await sift(store.msgs.filter(m => !core.chatCardKind(m) && at(m) > Number(q.through) && at(m) < today)), msgs = L.msgs;   
  if (!msgs.some(m => m.is_user)){ if (Number(q.through) < today) await put({ through: today }); return null; }   
  const job = memJob = { who, gen, done: 0, total: 1, found: 0 };
  let items = null, paused = false;
  job.promise = (async () => {
    emit('memoryjob', memoryJob());
    const lines = chatLines(msgs, L.marks);
    let hist = '', cut = false;
    for (let i = lines.length - 1; i >= 0; i--){ const l = lines[i].slice(0, MEMORY_PART); if (hist && hist.length + l.length + 1 > MEMORY_PART){ cut = true; break; } hist = l + (hist ? '\n' + hist : ''); }
    const note = ` This is the chat of the last day${cut ? ' (its newest part)' : ''}, since memories were last written; the earlier chat was read before. Facts only: no summary this time. If nothing here is worth keeping, answer with the one line {"kind":"none"}.`;
    try { items = await deriveOne(null, noted({ side: true, chat: false, factsOnly: true, for: H, partNote: note }, L), hist, msgs, true, false); }
    catch(e){ if (e && (e.code === 'paused' || (e.code === 'moved' && e.lease))) paused = true; else console.error(e); items = null; }
    if (core.storeGen !== gen) return [];
    if (items && (items.read || items.none)){   
      await keepItems(items); job.done = 1; job.found = items.length;
      if (core.storeGen !== gen) return [];   
      await put({ through: today, fails: 0, retry_at: 0 }).catch(() => {});
      emit('memory', store.memory);
      return items;
    }
    if (!paused){ const fails = (Number(q.fails) || 0) + 1;
      await put(fails >= DAY_TRIES ? { through: today, fails: 0, retry_at: 0 } : { fails, retry_at: d.getTime() + Math.min(24, Math.pow(2, fails - 1)) * HOUR }).catch(() => {}); }
    return null;
  })().finally(() => {
    if (memJob === job) memJob = null;
    emit('memoryjob', { running: false, done: job.done, total: job.total, found: job.found });
  });
  return job.promise;
}


core.prompts.fallback('memory', 'You write the memory of {{char}}, a companion in a chat app. {{char}} is {{pronoun_en}}. Output ONLY JSON lines, one object per line, no prose, no code fences. Each object: {"kind":"fact"|"summary","text":"...","date":"YYYY-MM-DD","confidence":"high"|"medium"|"low"}. Write every text in {{lang}}, in {{char}}\'s own voice: {{voice}}, the way {{pron}} would jot it down for {{self}}, plain and short, no commentary, no praise.{{banned}} In the chat, a line marked "{{her}}:" is the user\'s (her words and her *actions*); a line marked "{{char}}:" is {{char}}\'s own. Keep who said or did what: what {{char}} said or did is written as {{i_form}}, what the user said or did as {{you_form}}; never put one\'s words or deeds on the other. Facts: durable things worth remembering about the user or the two of them (preferences, plans, things that happened, what she told him), taken from what she said or did and what happened between them, never a line of {{char}}\'s own copied as a fact, one per line, each with the date it came up (from the [date] in front of the line). One summary: two sentences on what the time together has been like, with "date" the first day. Skip anything already known. At most 12 lines. A fact may carry "importance": 1 to 5 (5 = would hurt to forget). Besides those, up to 4 lines {"kind":"said","key":"...","text":"..."}: a fact {{char}} stated in the chat about {{char}}\'s own life (work, home, a count, a stage) that will still be true next week, never a moment (where {{pron}} is tonight, what {{pron}} is doing now or just did), "key" a short name for it{{moving}}.{{part}}');
async function deriveOne(settings, opts, hist, msgs, lastPart, parted){
  const her = herLabel();
  
  
  const said = chatLanguage(store.msgs), foreign = said === 'en' || said === 'other';
  const lang = opts.language || (foreign && core.defaults.memoryLanguage ? LANG_NAME[said] : core.defaults.memoryLanguage) || 'the language the chat is mostly written in';
  const voiceWords = foreign && !opts.language ? 'first person ("I"), speaking to the user as "you"' : 'first person ("我"), speaking to the user as "你"';
  const banned = core.defaults.bannedWords.length ? ` Never use these words: ${core.defaults.bannedWords.join(' / ')}.` : '';
  const known = store.memory.map(m => '- ' + m.text).join('\n').slice(-6000);
  const pron = pronouns();
  const moving = core.memoryOwn ? core.memoryOwn.cardFacts().moving.filter(f => f.owner.kind === 'memory').map(f => f.key) : [];   
  
  const part = opts.partNote != null && !parted ? opts.partNote : parted ? (lastPart ? ' This is the newest part of a long chat; earlier parts were read before.' : ' This is one part of a long chat. Facts only from this part: no summary this time.') : '';
  const prompt = [
    { role:'system', content: await core.prompt('memory', { char: store.name, pronoun_en: pron.en, lang, voice: voiceWords, pron: pron.en.split('/')[0], self: pron.en === 'she/her' ? 'herself' : pron.en === 'he/him' ? 'himself' : 'themself', banned, her,
      i_form: foreign && !opts.language ? '"I …"' : '"我…"', you_form: foreign && !opts.language ? '"you …"' : '"你…"', moving: moving.length ? ` (use one of these when it fits: ${moving.join(', ')})` : '', part }) },
    { role:'user', content:(known ? `Already known:\n${known}\n\n` : '') + (opts.whereNote ? opts.whereNote + '\n\n' : '') + `Chat so far:\n${hist}` }
  ];
  
  let text;
  const sink = opts.for ? { for: opts.for } : {};   
  if (opts.side) text = String(await core.sideCall('memory', prompt, Object.assign({ chat: opts.chat !== false, max: MEMORY_MAX, room: MEMORY_ROOM, whole: true }, sink)) || '');
  else { const moved = core.requestMoved ? core.requestMoved(sink) : null; if (moved) throw moved;
    const heard = core.calls ? core.calls.note('memory', prompt, { settings }) : (x => x);   
    text = heard(await callModel(settings, prompt, { max_tokens: MEMORY_MAX, room: MEMORY_ROOM, whole: true, own: true })); }   
  const dates = msgs.map(msgDate).filter(Boolean);
  const first = isoDay(dates.length ? new Date(Math.min(...dates)) : new Date()), last = isoDay(dates.length ? new Date(Math.max(...dates)) : new Date());
  const items = [], saidFacts = items.said = [];   
  items.read = false;   
  
  const bare = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  items.none = !bare || /^\[\s*\]$/.test(bare) || /"kind"\s*:\s*"none"/.test(bare) || (!bare.includes('{') && bare.length <= 40 && /没有|无可|nothing|none/i.test(bare));
  for (const line of text.split(/\r?\n/)){
    const t = line.trim().replace(/^```(json)?|```$/g,''); if (!t.startsWith('{')) continue;
    try {
      const o = JSON.parse(t); if (!o || !o.text) continue;
      items.read = true;
      
      
      if (o.kind === 'said'){ if (o.key && !core.MOMENT.test(String(o.text))) saidFacts.push({ key: String(o.key), text: tidyCJK(String(o.text).trim()) }); continue; }
      const kind = o.kind === 'summary' ? 'summary' : 'fact';
      const date = /^\d{4}-\d{2}-\d{2}$/.test(o.date || '') ? o.date : (kind === 'summary' ? first : last);
      if (kind === 'summary' && ((parted && !lastPart) || opts.factsOnly)) continue;
      const it = { kind, text: tidyCJK(String(o.text).trim()), confidence: o.confidence || 'medium', date, to: kind === 'summary' ? last : '',
                   source: `chat.jsonl (${msgs.length} messages, derived by the model)`, voice:'his' };
      if (kind === 'fact' && isFinite(Number(o.importance)) && Number(o.importance) >= 1) it.importance = Math.min(5, Number(o.importance));   
      items.push(it);
    } catch {}
  }
  return items;
}

Object.assign(core, { memoryJob, deriveMemory, queueImportMemory, importMemory, dayMemory });
})(globalThis[Symbol.for('modu.core')]);
