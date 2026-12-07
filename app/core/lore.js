


(function(core){
'use strict';





function loreEntries(book){
  if (!book) return [];
  const raw = Array.isArray(book.entries) ? book.entries : Object.values(book.entries || {});
  return raw.filter(e => e && typeof e.content === 'string' && e.content.trim()).map((e, i) => {
    
    
    
    const snake = k => k.replace(/[A-Z]/g, c => '_' + c.toLowerCase());
    const x = e.extensions || {}, pick = k => [x[k], x[snake(k)], e[k], e[snake(k)]].find(v => v !== undefined);
    const pos = pick('position');   
    const keys = [].concat(e.keys || e.key || []).map(String).map(s => s.trim()).filter(Boolean);
    const sec = [].concat(e.secondary_keys || e.keysecondary || []).map(String).map(s => s.trim()).filter(Boolean);
    const n = (v, d) => { const k = Number(v); return v !== null && v !== '' && v !== undefined && isFinite(k) ? k : d; };
    return {
      i, comment: e.comment || '', content: e.content.trim(), keys, sec,
      constant: !!e.constant, enabled: e.enabled !== false && !e.disable,
      selective: e.selective !== false, logic: Number(x.selectiveLogic != null ? x.selectiveLogic : e.selectiveLogic) || 0,
      order: Number(e.insertion_order != null ? e.insertion_order : e.order) || 100,
      atDepth: Number(pos) === 4, depth: Math.max(0, Number(x.depth != null ? x.depth : e.depth) || 4),
      scanDepth: Number(x.scan_depth != null ? x.scan_depth : e.scanDepth) || 0,
      caseSensitive: !!(x.case_sensitive != null ? x.case_sensitive : e.caseSensitive),
      
      prob: Math.max(0, Math.min(100, n(pick('probability'), 100))), useProb: pick('useProbability') !== false,
      group: String(pick('group') || '').split(',').map(s => s.trim()).filter(Boolean),
      groupOverride: !!pick('groupOverride'), groupWeight: Math.max(0, n(pick('groupWeight'), 100)),
      sticky: Math.max(0, n(pick('sticky'), 0)), cooldown: Math.max(0, n(pick('cooldown'), 0)), delay: Math.max(0, n(pick('delay'), 0)),
      excludeRecursion: !!pick('excludeRecursion'), preventRecursion: !!pick('preventRecursion'), delayUntilRecursion: !!pick('delayUntilRecursion'),
      raw: e,
    };
  }).filter(e => e.enabled);
}




function cardLore(card){
  const c = card || {}, own = loreEntries(c.character_book).map(e => Object.assign(e, { own:true }));
  const inCard = [].concat((c.extensions && c.extensions.modu && c.extensions.modu.lore) || []);
  const names = new Set(inCard.map(b => String((b && b.name) || '')));
  const beside = card && card === core.store.card && core.folderData && Array.isArray(core.folderData.lore) ? core.folderData.lore.filter(b => b && !names.has(String(b.name || ''))) : [];
  const more = inCard.flatMap((b, k) => loreEntries(b).map(e => Object.assign(e, { i: `x${k}-${e.i}`, own:false })))
    .concat(beside.flatMap((b, k) => loreEntries(b).map(e => Object.assign(e, { i: `y${k}-${e.i}`, own:false }))));
  return { own, all: own.concat(more) };
}


function keyHit(key, text, cs){
  const re = key.match(/^\/(.+)\/([a-z]*)$/);
  
  if (re){ const rx = core.regex && core.regex.loreKey(re[1], re[2]); return rx ? rx.test(text) : false; }
  const k = cs ? key : key.toLowerCase(), t = cs ? text : text.toLowerCase();
  if (/^[\x00-\x7f]+$/.test(k) && /^\w/.test(k)) return new RegExp('(^|[^A-Za-z0-9_])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-z0-9_])').test(t);
  return t.includes(k);
}
function loreActive(e, text){
  if (e.constant) return true;
  if (!e.keys.length || !e.keys.some(k => keyHit(k, text, e.caseSensitive))) return false;
  if (!e.selective || !e.sec.length) return true;
  const hits = e.sec.map(k => keyHit(k, text, e.caseSensitive));
  return [hits.some(Boolean), !hits.every(Boolean), !hits.some(Boolean), hits.every(Boolean)][e.logic] ?? hits.some(Boolean);
}














const hashText = s => { let x = 2166136261; for (const c of String(s)) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x.toString(36); };
const roll = (...parts) => parseInt(hashText(parts.join('|')), 36) / 4294967296;
function loreHash(e){ return hashText((e.own === false ? 'x' : '') + e.i + '|' + e.content.slice(0, 200)); }
function loreTimed(e, t, count){
  const at = t && Number.isFinite(Number(t.at)) ? Number(t.at) : null;
  if (at == null || count <= at) return { sticky: false, cooling: false };
  const sticky = e.sticky > 0 && count < at + e.sticky;
  const from = at + (e.sticky || 0), cooling = !sticky && e.cooldown > 0 && count >= from && count < from + e.cooldown;
  return { sticky, cooling };
}


function loreSelect(entries, o = {}){
  const count = Math.max(0, Number(o.count) || 0), timing = Object.assign({}, o.timing || {}), seed = String(o.seed || '');
  const why = {}, on = [], onSet = new Set(), failed = new Set(), depth = Math.max(0, o.depth == null ? 3 : Number(o.depth) || 0);
  const pool = (entries || []).filter(e => {
    const h = loreHash(e);
    if (o.gate && !o.gate(e)){ why[h] = 'gate'; return false; }
    if (e.delay && count < e.delay){ why[h] = 'delay'; return false; }
    return true;
  });
  const timed = new Map(pool.map(e => [e, loreTimed(e, timing[loreHash(e)], count)]));
  let buffer = '';
  for (let level = 0; level <= depth; level++){
    const now = [];
    for (const e of pool){
      const h = loreHash(e);
      if (onSet.has(e) || failed.has(e)) continue;
      const tm = timed.get(e);
      if (tm.sticky){ if (level === 0){ now.push(e); why[h] = 'sticky'; } continue; }
      if (tm.cooling){ why[h] = 'cooldown'; continue; }
      if (level === 0 && e.delayUntilRecursion) continue;
      if (level > 0 && e.excludeRecursion) continue;
      let hit = false;
      if (e.constant) hit = level === 0;
      else { const text = (o.scan ? o.scan(e) : '') + (level > 0 ? '\n' + buffer : ''); hit = loreActive(e, text); }
      if (!hit) continue;
      now.push(e); why[h] = e.constant ? 'constant' : level ? 'recursion' : 'key';
    }
    
    
    
    const drop = (e, w) => { const i = now.indexOf(e); if (i >= 0) now.splice(i, 1); failed.add(e); why[loreHash(e)] = w; };
    for (const g of new Set(now.flatMap(e => e.group))){
      const members = now.filter(e => e.group.includes(g));
      if (on.some(e => e.group.includes(g))){ for (const e of members) if (!timed.get(e).sticky) drop(e, 'group'); continue; }
      if (members.length < 2) continue;
      const stick = members.filter(e => timed.get(e).sticky), over = members.filter(e => e.groupOverride);
      let keep;
      if (stick.length) keep = stick.sort((a, b) => b.order - a.order)[0];
      else if (over.length) keep = over.sort((a, b) => b.order - a.order)[0];
      else {
        const total = members.reduce((s, e) => s + e.groupWeight, 0); let r = roll(seed, g, count, 'g') * (total || members.length);
        keep = members.find(e => (r -= (total ? e.groupWeight : 1)) < 0) || members[members.length - 1];
      }
      for (const e of members) if (e !== keep) drop(e, 'group');
    }
    for (const e of now.slice()) if (!timed.get(e).sticky && e.useProb && e.prob < 100 && !(roll(seed, loreHash(e), count, 'p') * 100 < e.prob)) drop(e, 'chance');
    for (const e of now) { onSet.add(e); on.push(e); }
    const fresh = now.filter(e => !e.preventRecursion);
    if (!fresh.length) break;
    buffer += '\n' + fresh.map(e => e.content).join('\n');
  }
  
  
  for (const e of on){ const h = loreHash(e); if ((e.sticky || e.cooldown) && !timed.get(e).sticky) timing[h] = { at: count }; }
  const known = new Map((entries || []).map(e => [loreHash(e), e]));
  for (const h of Object.keys(timing)){
    const e = known.get(h), at = Number(timing[h] && timing[h].at);
    if (!e || !Number.isFinite(at) || (count > at && count >= at + (e.sticky || 0) + (e.cooldown || 0))) delete timing[h];
  }
  return { on, timing, why };
}




function lunarDate(t){
  try {
    const f = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'numeric', day: 'numeric' });
    const read = d => { const p = f.formatToParts(d), m = (p.find(x => x.type === 'month') || {}).value || '', dd = (p.find(x => x.type === 'day') || {}).value || '';
      const mm = parseInt(String(m).replace(/\D/g, ''), 10), day = parseInt(String(dd).replace(/\D/g, ''), 10); if (!mm || !day) return null;
      return { md: String(mm).padStart(2, '0') + '-' + String(day).padStart(2, '0'), leap: /闰|bis/i.test(m) }; };
    const d = new Date(t), today = read(d), next = read(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12));
    if (!today) return null;
    return Object.assign(today, { eve: !!(next && next.md === '01-01' && !next.leap) });
  } catch { return null; }
}


const TERMS = [['xiaohan', 0, 5.4055], ['dahan', 0, 20.12], ['lichun', 1, 3.87], ['yushui', 1, 18.73], ['jingzhe', 2, 5.63], ['chunfen', 2, 20.646],
  ['qingming', 3, 4.81], ['guyu', 3, 20.1], ['lixia', 4, 5.52], ['xiaoman', 4, 21.04], ['mangzhong', 5, 5.678], ['xiazhi', 5, 21.37],
  ['xiaoshu', 6, 7.108], ['dashu', 6, 22.83], ['liqiu', 7, 7.5], ['chushu', 7, 23.13], ['bailu', 8, 7.646], ['qiufen', 8, 23.042],
  ['hanlu', 9, 8.318], ['shuangjiang', 9, 23.438], ['lidong', 10, 7.438], ['xiaoxue', 10, 22.36], ['daxue', 11, 7.18], ['dongzhi', 11, 21.94]];
function solarTerm(t){
  const d = new Date(t), y = d.getFullYear() % 100;
  for (const [name, m, c] of TERMS){
    if (m !== d.getMonth()) continue;
    const leaps = m < 2 ? Math.floor((y - 1) / 4) : Math.floor(y / 4);
    if (Math.floor(y * 0.2422 + c) - leaps === d.getDate()) return name;
  }
  return '';
}


function loreBooks(){
  const c = core.store.card || {}, inCard = [].concat((c.extensions && c.extensions.modu && c.extensions.modu.lore) || []).filter(b => b && typeof b === 'object');
  const names = new Set(inCard.map(b => String(b.name || ''))), beside = core.folderData && Array.isArray(core.folderData.lore) ? core.folderData.lore.filter(b => b && !names.has(String(b.name || ''))) : [];
  const read = (from, b) => ({ from, name: String(b.name || ''), entries: loreEntries(b).map(e => ({ title: e.comment, keys: e.keys.slice(), content: e.content })) });
  return [].concat(c.character_book ? [read('card', c.character_book)] : [], inCard.map(b => read('hers', b)), beside.map(b => read('folder', b))).filter(b => b.entries.length);
}

Object.assign(core, { loreEntries, cardLore, loreActive, loreSelect, loreHash, lunarDate, solarTerm, loreBooks });
})(globalThis[Symbol.for('modu.core')]);
