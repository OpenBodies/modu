


(function(core){
'use strict';
const { listeners, store, clip, aheadWords, gapWords, now, RECORD_TYPE, records } = core;











const LIFE_TYPES = {};
const lifeTypes = {
  add(type, lines){
    if (typeof type !== 'string' || !RECORD_TYPE.test(type)) throw new Error(`记录类型「${type}」无法使用`);
    const f = typeof lines === 'function' ? lines : lines && typeof lines.lines === 'function' ? lines.lines : null;
    if (!f) throw new Error(`lifeTypes.add('${type}', lines): lines must be a function (record, words) → [{ at, text }]`);
    LIFE_TYPES[type] = f; if (store.name) refreshLife();
    return lifeTypes.list();
  },
  remove(type){ delete LIFE_TYPES[type]; if (store.name) refreshLife(); return lifeTypes.list(); },
  list(){ return Object.keys(LIFE_TYPES); },
  
  
  hold(type, on = true){ if (on) HELD.add(String(type)); else HELD.delete(String(type)); if (store.name) refreshLife(); return [...HELD]; },
  held(){ return [...HELD]; },
};
const HELD = new Set();
core.life = { key:'', recs:[] }; let lifeRead = Promise.resolve();
function lifeKey(){ return (core.currentId || '') + '|' + (store.name || ''); }
async function readLife(){
  const key = lifeKey(); if (!store.name){ core.life = { key, recs:[] }; return; }
  let types = []; try { types = await records.types(); } catch { types = []; }
  const recs = [];
  for (const t of Object.keys(LIFE_TYPES)) if (types.includes(t) && !HELD.has(t)) { try { for (const r of await records.list(t)) recs.push({ t, r }); } catch {} }
  if (key === lifeKey()) core.life = { key, recs };
}


function refreshLife(){ const both = () => readLife().then(core.readLog, core.readLog).then(core.readKnown, core.readKnown).then(core.readRecall, core.readRecall); lifeRead = lifeRead.then(both, both); return lifeRead; }


listeners.add((ev, d) => { if ((ev === 'records' && !(d && d.owner === 'her')) || ev === 'loaded' || ev === 'contacts') refreshLife(); });

function lifeLines(user, budget){
  if (core.life.key !== lifeKey()) return [];
  const t = now().getTime(), named = user && user !== 'You', items = [];
  const w = { t, she: named ? user : 'she', She: named ? user : 'She', her: named ? user : 'her', clip, ago: gapWords, ahead: aheadWords };
  for (const { t: type, r } of core.life.recs){ if (HELD.has(type)) continue; try { for (const it of LIFE_TYPES[type](r, w)) if (it && it.text) items.push({ at: Number(it.at) || 0, text: it.text }); } catch {} }
  items.sort((a, b) => b.at - a.at);
  const out = []; let n = 0;
  for (const it of items){
    const s = `- ${it.at ? gapWords(Math.max(0, t - it.at)) : 'some time ago'}: ${it.text}`;
    if (n + s.length + 1 > budget) break;   
    out.push(s); n += s.length + 1;
  }
  return out;
}

Object.assign(core, { lifeTypes, lifeKey, refreshLife, lifeLines });
})(globalThis[Symbol.for('modu.core')]);
