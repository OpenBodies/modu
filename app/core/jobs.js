


(function(core){
'use strict';
const { emit, clone, now, records, RECORD_TYPE } = core;










const JOB_TYPE = 'job', STATES = ['pending', 'done', 'dropped'];
const OWNER = /^(?:core|life|[a-z][a-z0-9-]{0,31})$/;
function checkJob(j){
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('任务必须是一个对象');
  if (!RECORD_TYPE.test(String(j.kind || ''))) throw new Error(`任务种类「${j.kind}」无法使用`);
  if (!OWNER.test(String(j.owner || ''))) throw new Error(`任务的主人「${j.owner}」无法使用`);
  if (!isFinite(Number(j.at))) throw new Error('任务需要一个时间');
}




function makeJobs(R0){
const Rof = () => R0 || records.bound();

const whose = R => R && R.companion != null ? String(R.companion) : String(core.currentId || '');
async function add(job, R = Rof()){
  checkJob(job);
  if (job.id){ const had = await get(job.id, R); if (had) return had; }
  const t = now().getTime(), j = { v: 1, kind: String(job.kind), at: Number(job.at), owner: String(job.owner), payload: job.payload == null ? null : clone(job.payload),
    state: 'pending', writer: String(job.writer || job.owner), rev: 1, made: t };
  if (job.id) j.id = String(job.id);
  if (job.expire != null && isFinite(Number(job.expire))) j.expire = Number(job.expire);
  if (job.force === true) j.force = true;
  const w = await R.commit(JOB_TYPE, j, { writer: j.writer, app: 'job' });
  if (!w.ok) return w.record;   
  emit('job', { op: 'add', job: w.record, companion: whose(R) });
  return w.record;
}
async function get(id, R = Rof()){ try { return await R.get(JOB_TYPE, String(id)); } catch { return null; } }


async function mark(id, state, writer, why, R = Rof(), blank = false){
  const j = await get(id, R); if (!j) return null;
  const words = blank && j.payload && typeof j.payload === 'object' && j.payload.text ? { payload: Object.assign({}, j.payload, { text: '' }) } : {};
  if (j.state !== 'pending'){   
    if (!words.payload) return j;
    const b = await R.commit(JOB_TYPE, Object.assign({}, j, words, { rev: (Number(j.rev) || 0) + 1 }), { writer: String(writer || j.writer), app: 'job' });
    return b.record || j;
  }
  const w = await R.commit(JOB_TYPE, Object.assign({}, j, words, { state, rev: (Number(j.rev) || 0) + 1, ended: now().getTime() }, why ? { why: String(why).slice(0, 40) } : {}), { writer: String(writer || j.writer), app: 'job' });
  if (!w.ok) return w.record;            
  emit('job', { op: state === 'done' ? 'done' : 'drop', job: w.record, companion: whose(R) });
  return w.record;
}

async function move(id, at, writer, R = Rof()){
  const j = await get(id, R); if (!j || j.state !== 'pending' || !isFinite(Number(at))) return j;
  const w = await R.commit(JOB_TYPE, Object.assign({}, j, { at: Math.max(Number(at), j.at), rev: (Number(j.rev) || 0) + 1 }), { writer: String(writer || j.owner), app: 'job' });
  if (w.ok) emit('job', { op: 'move', job: w.record, companion: whose(R) });
  return w.record;
}

async function list(o = {}, R = Rof()){
  let all = []; try { all = await R.list(JOB_TYPE); } catch { all = []; }
  return all.filter(j => (!o.owner || j.owner === o.owner) && (!o.kind || j.kind === o.kind) && (!o.state || j.state === o.state));
}

async function due(t, R = Rof()){
  const ms = t == null ? now().getTime() : +t;
  return (await list({ state: 'pending' }, R)).filter(j => j.at <= ms && !(j.expire != null && j.expire < ms));
}






const handlers = new Map(), inflight = new Set(), RETRY = [1, 5, 15, 60];



const ME = Math.random().toString(36).slice(2, 10), CLAIM_MS = 2 * 60000;
function handle(owner, fn){
  if (!OWNER.test(String(owner || ''))) throw new Error(`任务的主人「${owner}」无法使用`);
  if (typeof fn === 'function') handlers.set(String(owner), fn); else handlers.delete(String(owner));
  return [...handlers.keys()];
}




let round = null;
function run(t, o = {}){
  if (round) return round;
  round = (async () => {
    
    
    
    
    const H = core.companionOf ? core.companionOf() : null, R = H ? H.records : records.bound();
    const ms = t == null ? now().getTime() : +t, cap = Math.max(1, Number(o.cap) || 20), ran = [], dropped = [];
    const pending = await list({ state: 'pending' }, R);
    for (const j of pending) if (j.expire != null && j.expire < ms){ const r = await mark(j.id, 'dropped', 'core', 'expired', R); if (r) dropped.push({ job: r, why: 'expired' }); }
    const due = pending.filter(j => j.at <= ms && !(j.expire != null && j.expire < ms)).sort((a, b) => a.at - b.at || (a.made || 0) - (b.made || 0));
    const batch = due.map(j => clone(j));
    for (const j of due.slice(0, cap)){
      const fn = handlers.get(j.owner);
      if (!fn || inflight.has(j.id)) continue;
      inflight.add(j.id);
      try {
        const fresh = await get(j.id, R); if (!fresh || fresh.state !== 'pending' || fresh.at > ms) continue;
        const wall = Date.now();
        if (fresh.claimed && fresh.claimed.by !== ME && wall - (Number(fresh.claimed.wall) || 0) < CLAIM_MS) continue;
        const cl = await R.commit(JOB_TYPE, Object.assign({}, fresh, { claimed: { by: ME, at: ms, wall }, rev: (Number(fresh.rev) || 0) + 1 }), { writer: String(fresh.writer || 'core'), app: 'job' });
        if (!cl.ok) continue;   
        
        
        if (typeof setTimeout === 'function') await new Promise(res => setTimeout(res, 30));
        const back = await get(j.id, R); if (!back || back.state !== 'pending' || !back.claimed || back.claimed.by !== ME) continue;
        let r;
        if (H && H.gone()) break;
        if (H && !H.live()) r = 'wait';   
        else try { r = await fn(clone(cl.record), Object.assign({ t: ms, late: Math.max(0, ms - fresh.at), batch }, H ? { companion: H } : {})); }
        catch(e){
          console.error(e);
          const now2 = await get(j.id, R) || cl.record, tries = (Number(now2.tries) || 0) + 1;
          if (tries > RETRY.length){ const d = await mark(j.id, 'dropped', 'core', 'failed', R); if (d) dropped.push({ job: d, why: 'failed' }); }
          else { await R.commit(JOB_TYPE, Object.assign({}, now2, { tries, claimed: null, rev: (Number(now2.rev) || 0) + 1 }), { writer: 'core', app: 'job' }); await move(j.id, ms + RETRY[tries - 1] * 60000, 'core', R); }
          continue;
        }
        if (H && H.gone()) break;   
        if (r === 'wait'){ const w2 = await get(j.id, R); if (w2 && w2.state === 'pending') await R.commit(JOB_TYPE, Object.assign({}, w2, { claimed: null, rev: (Number(w2.rev) || 0) + 1 }), { writer: 'core', app: 'job' }); continue; }
        if (r === 'drop' || (r && r.drop)){ const d = await mark(j.id, 'dropped', j.owner, r.drop || 'owner', R); if (d) dropped.push({ job: d, why: r.drop || 'owner' }); }
        else if (r && isFinite(Number(r.at)) && Number(r.at) > ms) await move(j.id, Number(r.at), j.owner, R);
        else { const d = await mark(j.id, 'done', j.owner, undefined, R); if (d) ran.push(d); }
      } finally { inflight.delete(j.id); }
    }
    return { ran, dropped, waiting: Math.max(0, due.length - cap) };
  })().finally(() => { round = null; });
  return round;
}

async function next(){
  let t = null;
  for (const j of await list({ state: 'pending' }, Rof())) for (const x of [j.at, j.expire]) if (x != null && isFinite(x) && (t == null || x < t)) t = x;
  return t;
}

async function prune(days = 14){
  const before = now().getTime() - days * 864e5; let n = 0;
  const R = Rof(); for (const j of await list({}, R)) if (j.state !== 'pending' && (j.ended || j.at) < before){ try { await R.remove(JOB_TYPE, j.id); n++; } catch {} }
  return n;
}
return { add: j => add(j), get: id => get(id), list: o => list(o), due: t => due(t), cancel: id => mark(id, 'dropped', 'her'), done: (id, writer) => mark(id, 'done', writer), drop: (id, writer, why, o) => mark(id, 'dropped', writer, why, undefined, !!(o && o.blank)),
  move: (id, at, writer) => move(id, at, writer), run, next, prune, handle, ownersNow: () => [...handlers.keys()], records: R0 || records };
}
const base = makeJobs(null);
const jobs = Object.assign(base, { STATES: STATES.slice(),
  
  bound: R => { const b = makeJobs(R); delete b.run; delete b.handle; delete b.ownersNow; return b; } });
Object.defineProperty(jobs, 'owners', { get(){ return base.ownersNow(); }, enumerable: true });






let ringer = null;
const bell = {
  set(fn){ ringer = typeof fn === 'function' ? fn : null; return !!ringer; },
  async ring(note){
    const n = Object.assign({ at: now().getTime() }, clone(note || {}));
    if (!n.line && !n.title) throw new Error('铃声需要一句话');
    emit('bell', n);
    if (ringer){ try { await ringer(n); } catch(e){ console.error(e); } }
    return n;
  },
  get host(){ return !!ringer; },
};

Object.assign(core, { JOB_TYPE, jobs, bell });
})(globalThis[Symbol.for('modu.core')]);
