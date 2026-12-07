


(function(core){
'use strict';
const { emit, store, clone, clip, gapWords, now, RECORD_TYPE, records, lifeKey, refreshLife } = core;









const KNOWN_TYPE = 'known', KNOWN_HOW = ['shared', 'told', 'together', 'snooped'];
core.knownNow = { key:'', items:[] };
const knownId = (app, id) => (app + '-' + String(id || '').replace(/[^A-Za-z0-9_-]+/g, '_')).slice(0, 64);
async function readKnown(){
  const key = lifeKey(); if (!store.name){ core.knownNow = { key, items:[] }; return; }
  let items = []; try { items = (await records.list(KNOWN_TYPE)).filter(e => e && e.line); } catch {}
  if (key === lifeKey()) core.knownNow = { key, items };
}




async function shareWith(e = {}){
  if (!e || typeof e !== 'object') throw new Error('记录必须是一个对象');
  if (!store.name) throw new Error('还没有打开角色');
  const app = String(e.app || '');
  if (!RECORD_TYPE.test(app)) throw new Error(`应用「${app}」无法分享`);
  const line = clip(String(e.line || '').replace(/\s+/g, ' ').trim(), 240);
  if (!line) throw new Error('这条记录是空的');
  const t = now().getTime(), entry = { id: knownId(app, e.id || t.toString(36)), app, how: KNOWN_HOW.includes(e.how) ? e.how : 'shared', line, at: Math.min(Number(e.at) || t, t) };
  if (e.title) entry.title = clip(String(e.title), 20);
  if (Number(e.until)) entry.until = Number(e.until);
  if (e.item !== undefined){ try { const s = JSON.stringify(e.item); if (s && s.length <= 2000) entry.item = JSON.parse(s); } catch {} }
  const saved = await records.put(KNOWN_TYPE, entry, { app:'known' });
  await refreshLife();   
  emit('shared', clone(saved));
  return clone(saved);
}

async function knownList(opts = {}){
  await refreshLife();
  return clone(core.knownNow.items.filter(e => !opts.app || e.app === opts.app).sort((a, b) => (a.at || 0) - (b.at || 0)));
}
const HOW_WORDS = {
  shared: (e, she) => `${she} shared it with you herself${e.title ? ' (from her ' + e.title + ')' : ''}`,
  told: (e, she) => `${she} told you`,
  together: () => 'you did it together',
  snooped: (e, she) => `you saw it on ${she === 'she' ? 'her' : she + "'s"} phone yourself, without her showing you`,
};

function knownLines(user, budget){
  if (core.knownNow.key !== lifeKey()) return [];
  const t = now().getTime(), she = user && user !== 'You' ? user : 'she', out = []; let n = 0;
  for (const e of core.knownNow.items.slice().sort((a, b) => (b.at || 0) - (a.at || 0))){
    if (e.until && e.until < t) continue;
    const s = `- ${gapWords(Math.max(0, t - (e.at || 0)))}, ${(HOW_WORDS[e.how] || HOW_WORDS.shared)(e, she)}: ${e.line}`;
    if (n + s.length + 1 > budget) break;
    out.push(s); n += s.length + 1;
  }
  return out;
}

Object.assign(core, { readKnown, shareWith, knownList, knownLines });
})(globalThis[Symbol.for('modu.core')]);
