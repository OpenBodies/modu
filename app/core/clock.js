


(function(core){
'use strict';
const { emit, now, jobs } = core;
















const BEAT = 10000, PRUNE_EVERY = 864e5, LOCK = 'modu-clock';
let timer = null, ticking = null, nextAt = 0, pruned = 0, lastBeat = 0, leader = true, electing = false;   
function elect(locks){
  if (electing) return;
  if (!locks || typeof locks.request !== 'function'){ leader = true; return; }
  electing = true; leader = false;
  Promise.resolve(locks.request(LOCK, () => { leader = true; nextAt = 0; emit('clock', { op: 'leader', at: now().getTime() }); tick(); return new Promise(() => {}); }))
    .catch(() => { leader = true; });
}
const beats = new Set(), befores = new Set(), afters = new Set();

core.listeners.add((ev, d) => {
  if (ev === 'job' && d && d.job && d.job.state === 'pending') nextAt = Math.min(nextAt || Infinity, d.job.at);
  if (ev === 'loaded') nextAt = 0;
});
async function tick(o = {}){
  if (ticking) return ticking;
  ticking = (async () => {
    const t = now().getTime(); lastBeat = t;
    for (const f of beats){ try { f(t); } catch(e){ console.error(e); } }
    let res = null;
    if (leader) for (const f of befores){ try { await f(t); } catch(e){ console.error(e); } }
    if (leader && core.store && core.store.name && (o.force || !nextAt || t >= nextAt)){
      try {
        res = await jobs.run(t, { cap: o.cap });
        if (res.dropped.length) emit('clock', { op: 'dropped', at: t, dropped: res.dropped.map(d => ({ id: d.job.id, kind: d.job.kind, owner: d.job.owner, at: d.job.at, why: d.why })) });
        const n = await jobs.next(); nextAt = n == null ? Infinity : n;
        if (res.waiting) nextAt = t;   
        if (t - pruned > PRUNE_EVERY){ pruned = t; jobs.prune().catch(() => {}); }
      } catch(e){ console.error(e); }
    }
    if (leader) for (const f of afters){ try { await f(t, res); } catch(e){ console.error(e); } }
    return res;
  })().finally(() => { ticking = null; });
  return ticking;
}
const clock = {
  
  
  start(o = {}){
    if (timer || typeof setInterval !== 'function') return false;
    elect(o.locks !== undefined ? o.locks : (typeof navigator !== 'undefined' && navigator.locks) || null);
    timer = setInterval(() => { tick(); }, Number(o.every) || BEAT);
    if (timer && timer.unref) timer.unref();
    emit('clock', { op: 'start', at: now().getTime() });
    tick();
    return true;
  },
  stop(){ if (timer) clearInterval(timer); timer = null; },
  get running(){ return !!timer; },
  get leader(){ return leader; },
  get last(){ return lastBeat; },
  tick,
  on(fn){ if (typeof fn === 'function') beats.add(fn); return () => beats.delete(fn); },
  before(fn){ if (typeof fn === 'function') befores.add(fn); return () => befores.delete(fn); },
  after(fn){ if (typeof fn === 'function') afters.add(fn); return () => afters.delete(fn); },
  BEAT,
};

Object.assign(core, { ticker: clock });   
})(globalThis[Symbol.for('modu.core')]);
