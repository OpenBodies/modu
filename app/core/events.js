


(function(core){
'use strict';
const { emit, store, clone, clip, isoDay, gapWords, now, RECORD_TYPE, records, lifeKey, refreshLife } = core;










const LOG_TYPE = 'log', LOG_DAYS = 7, LOG_PER_DAY = 300, LOG_WHO = ['her', 'him', 'both'];
core.eventLog = { key:'', items:[] }; let logWrite = Promise.resolve();
const logId = t => 'd' + isoDay(new Date(t)).replace(/-/g, '');
async function readLog(){
  const key = lifeKey(); if (!store.name){ core.eventLog = { key, items:[] }; return; }
  const t = now().getTime(), items = [];
  for (let i = LOG_DAYS - 1; i >= 0; i--){
    let r = null; try { r = await records.get(LOG_TYPE, logId(t - i * 864e5)); } catch {}
    if (r && Array.isArray(r.items)) for (const e of r.items) if (e && e.line) items.push(e);
  }
  items.sort((a, b) => (a.at || 0) - (b.at || 0));
  if (key === lifeKey()) core.eventLog = { key, items };
}


function logEvent(e = {}, o = {}){
  if (!e || typeof e !== 'object') return Promise.reject(new Error('记录必须是一个对象'));
  const app = String(e.app || '');
  if (!RECORD_TYPE.test(app)) return Promise.reject(new Error(`应用「${app}」无法记录`));
  const line = clip(String(e.line || '').replace(/\s+/g, ' ').trim(), 240);
  if (!line) return Promise.reject(new Error('这条记录是空的'));
  const t = now().getTime(), at = Math.min(Number(e.at) || t, t);   
  const entry = { id: at.toString(36) + Math.random().toString(36).slice(2, 6), at, app, who: LOG_WHO.includes(e.who) ? e.who : 'her', what: clip(String(e.what || ''), 40), line };
  if (e.title) entry.title = clip(String(e.title), 20);
  if (e.session) entry.session = clip(String(e.session), 40);
  if (e.quiet === true) entry.quiet = true;
  if (e.detail !== undefined){ try { const s = JSON.stringify(e.detail); if (s && s.length <= 4000) entry.detail = JSON.parse(s); } catch {} }
  
  
  const to = o && o.to && o.to.records ? o.to : null;
  const R = to ? to.records : records.bound(), key = to ? (to.id || '') + '|' + (to.name || '') : lifeKey();
  const job = async () => {
    const id = logId(at), day = (await R.get(LOG_TYPE, id)) || { id, items:[] };
    const items = (Array.isArray(day.items) ? day.items : []).concat(entry).sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-LOG_PER_DAY);
    await R.put(LOG_TYPE, { id, date: isoDay(new Date(at)), at: items[items.length - 1].at, items }, { app:'log' });
    if (core.eventLog.key === key && key === lifeKey() && !core.eventLog.items.some(x => x.id === entry.id)) core.eventLog = { key: core.eventLog.key, items: core.eventLog.items.concat(entry).sort((a, b) => (a.at || 0) - (b.at || 0)) };
    emit('logged', clone(entry));
    return clone(entry);
  };
  const p = logWrite.then(job, job); logWrite = p.catch(() => {}); return p;
}


async function eventList(opts = {}){
  const key = lifeKey();   
  await refreshLife();
  if (lifeKey() !== key) return [];
  const days = Math.max(1, Math.min(60, Number(opts.days) || LOG_DAYS)), t = now().getTime();
  let items = core.eventLog.items;
  if (days > LOG_DAYS){ items = []; for (let i = days - 1; i >= 0; i--){ let r = null; try { r = await records.get(LOG_TYPE, logId(t - i * 864e5)); } catch {} if (r && Array.isArray(r.items)) items.push(...r.items); } }
  const from = t - days * 864e5;
  return clone(items.filter(e => (e.at || 0) > from && (!opts.app || e.app === opts.app) && (!opts.session || e.session === opts.session)).sort((a, b) => (a.at || 0) - (b.at || 0)));
}







const notice = new Map();
const noticeRules = {
  add(what, rule){
    if (typeof what !== 'string' || !what || what.length > 40) throw new Error(`notice rule: 「${what}」 is not an event kind`);
    if (typeof rule !== 'function') throw new Error('notice rule: needs a function (entry, words) → line');
    notice.set(what, rule); return [...notice.keys()];
  },
  remove(what){ notice.delete(what); return [...notice.keys()]; },
  list(){ return [...notice.keys()]; },
};
function noticeLine(e, t, She, kind){
  const rule = notice.get(e.what);
  if (!rule) return e.quiet ? '' : e.line;
  try { const l = rule(clone(e), { t, she: She, kind, ago: ms => gapWords(Math.max(0, ms)) }); return l ? clip(String(l).replace(/\s+/g, ' ').trim(), 240) : ''; }
  catch(err){ console.error(err); return ''; }
}

function eventLines(user, budget, kind){
  if (core.eventLog.key !== lifeKey()) return [];
  const t = now().getTime(), named = user && user !== 'You', She = named ? user : 'she';
  const by = { her: She, him: 'you', both: `you and ${named ? user : 'her'}` };
  const out = []; let n = 0;
  for (const e of core.eventLog.items.slice().reverse()){
    if ((e.at || 0) > t) continue;
    const line = noticeLine(e, t, She, kind); if (!line) continue;
    const s = `- ${gapWords(Math.max(0, t - (e.at || 0)))}, ${e.title || e.app}, ${by[e.who] || She}: ${line}`;
    if (n + s.length + 1 > budget) break;
    out.push(s); n += s.length + 1;
  }
  return out;
}

Object.assign(core, { readLog, logEvent, eventList, eventLines, noticeRules });
})(globalThis[Symbol.for('modu.core')]);
