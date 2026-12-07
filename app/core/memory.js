


(function(core){
'use strict';
const { emit, store, today, writeFile } = core;












const MEMORY_FORMAT = 'modu-xiaoshouji-memory/0.4';
const MODU_KEYS = ['kind', 'date', 'to', 'source', 'confidence', 'voice', 'pinned'];
const OMBRE_NUM = ['importance', 'valence', 'arousal', 'reinforced'], OMBRE_DAY = ['closed', 'last_seen', 'faded'];
const front = new WeakMap();   
function fmSplit(s){   
  const out = []; let cur = '', q = '';
  for (const ch of s){
    if (q){ cur += ch; if (ch === q) q = ''; continue; }
    if (ch === '"' || ch === "'"){ q = ch; cur += ch; continue; }
    if (ch === ','){ out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur); return out.map(x => x.trim()).filter(Boolean);
}
function fmScalar(v){
  const t = String(v == null ? '' : v).trim();
  let m = t.match(/^"((?:[^"\\]|\\.)*)"\s*(?:#.*)?$/);
  if (m){ try { return JSON.parse('"' + m[1] + '"'); } catch { return m[1]; } }
  m = t.match(/^'((?:[^']|'')*)'\s*(?:#.*)?$/); if (m) return m[1].replace(/''/g, "'");
  m = t.match(/^\[(.*)\]\s*(?:#.*)?$/); if (m) return fmSplit(m[1]).map(fmScalar);
  if (/: /.test(t)) return t;   
  return t.replace(/\s+#.*$/, '');
}

function fmRead(src){
  const out = [];
  for (const line of String(src).split(/\r?\n/)){
    const last = out[out.length - 1];
    if (/^[\s-]/.test(line) && line.trim() && last && last.key){ last.lines.push(line); continue; }   
    const i = line.indexOf(':');
    if (i > 0 && !/^#/.test(line)){ out.push({ key: line.slice(0, i).trim(), rest: line.slice(i + 1).trim(), lines: [line] }); continue; }
    out.push({ key: '', rest: '', lines: [line] });
  }
  for (const e of out) if (e.key){
    const items = e.lines.slice(1).map(l => l.match(/^\s*-\s+(.*)$/)).filter(Boolean);
    e.value = !e.rest && items.length ? items.map(x => fmScalar(x[1])) : fmScalar(e.rest);
  }
  return out;
}

function fmWrite(v){
  if (v === true || v === false) return String(v);
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return '[' + v.map(x => fmWrite(String(x))).join(', ') + ']';
  const s = String(v);
  const plain = s !== '' && s === s.trim() && !/[\n\r\t]/.test(s) && !/^[-?:,\[\]{}#&*!|>'"%@`]/.test(s) && !/: |\s#|:$/.test(s) &&
    !/^(?:true|false|yes|no|on|off|y|n|null|~)$/i.test(s) && !/^[-+]?(?:\d[\d_]*(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(s) && !/^0[xo]/i.test(s) && !/^[-+]?\.(?:inf|nan)$/i.test(s);
  return plain ? s : JSON.stringify(s);
}
function parseMemoryFile(name, text){
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const entries = m ? fmRead(m[1]) : [], fm = {};
  for (const e of entries) if (e.key && !(e.key in fm)) fm[e.key] = Array.isArray(e.value) ? e.value.join(', ') : String(e.value);
  const it = { file:name, kind: fm.kind || 'fact', date: fm.date || '', to: fm.to || '', source: fm.source || '', confidence: fm.confidence || '', voice: fm.voice || '', text: (m ? m[2] : text).trim() };
  if (fm.pinned === 'true') it.pinned = true;   
  if (fm.format) it.format = fm.format;   
  
  for (const k of OMBRE_NUM) if (fm[k] != null && String(fm[k]).trim() !== '' && isFinite(Number(fm[k]))) it[k] = Number(fm[k]);
  for (const k of OMBRE_DAY) if (fm[k]) it[k] = String(fm[k]);
  { const th = entries.find(e => e.key === 'threads'); if (th) it.threads = [].concat(th.value).map(x => String(x).trim()).filter(Boolean); }
  if (entries.length) front.set(it, entries);
  return it;
}
async function readMemory(dir){
  const out = [];
  try {
    const md = await dir.getDirectoryHandle('memory');
    for await (const [name, h] of md.entries()) if (h.kind === 'file' && name.endsWith('.md') && name !== 'README.md') out.push(parseMemoryFile(name, await (await h.getFile()).text()));
  } catch {}
  return out.sort((a,b) => (a.date + a.file).localeCompare(b.date + b.file));
}
function slug(t){ return t.toLowerCase().replace(/[^a-z0-9一-鿿]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'memory'; }
function memoryBody(it, opts = {}){
  const want = [['kind', it.kind], ['date', it.date], ['to', it.to || ''], ['source', it.source || 'chat.jsonl'], ['confidence', it.confidence || 'medium'],
                ['voice', it.voice || 'his'], ['pinned', it.pinned ? true : '']]
    .concat(OMBRE_NUM.slice(0, 3).map(k => [k, isFinite(it[k]) && it[k] !== null && it[k] !== '' ? Number(it[k]) : '']),
            [['threads', Array.isArray(it.threads) && it.threads.length ? it.threads : ''], ['closed', it.closed || ''],
             ['last_seen', it.last_seen || ''], ['reinforced', Number(it.reinforced) > 0 ? Number(it.reinforced) : ''], ['faded', it.faded || '']]);
  const old = front.get(it), mine = new Map(want), done = new Set(), lines = [];
  if (!old){
    for (const [k, v] of want) if (v !== '' && v != null) lines.push(`${k}: ${fmWrite(v)}`);
    lines.push(`format: ${MEMORY_FORMAT}`);
  } else {
    for (const e of old){
      if (e.key === 'format' && /^modu-xiaoshouji-memory\//.test(String(e.value))){ lines.push(`format: ${MEMORY_FORMAT}`); continue; }   
      if (!e.key || !mine.has(e.key)){ lines.push(...e.lines); continue; }   
      if (done.has(e.key)) continue;                                         
      done.add(e.key); const v = mine.get(e.key);
      if (v === '' || v == null) continue;                                   
      const same = String(e.value) === String(v) && (/^["'\[]/.test(e.rest) || Array.isArray(e.value) || fmWrite(v) === e.rest.replace(/\s+#.*$/, ''));
      if (same) lines.push(...e.lines); else lines.push(`${e.key}: ${fmWrite(v)}`);
    }
    
    
    const defaulted = k => (k === 'kind') || ((k === 'source' || k === 'confidence' || k === 'voice') && !it[k]);
    for (const [k, v] of want) if (!done.has(k) && v !== '' && v != null && !defaulted(k)) lines.push(`${k}: ${fmWrite(v)}`);
    if (opts.format && !old.some(e => e.key === 'format')) lines.push(`format: ${MEMORY_FORMAT}`);   
  }
  return `---\n${lines.join('\n')}\n---\n${it.text}\n`;
}


function memoryNeedsMigration(it){
  const old = front.get(it); if (!old || old.some(e => e.key === 'format')) return false;
  return old.some(e => MODU_KEYS.includes(e.key) && /: |:$/.test(e.rest) && !/^["'\[]/.test(e.rest));   
}




const REL_DAY = { 前天: -2, 昨天: -1, 昨晚: -1, 今天: 0, 今早: 0, 今晚: 0, 明天: 1, 明早: 1, 明晚: 1, 后天: 2 };
const REL_PART = { 晚: '晚上', 早: '早上' };
const MD = /(?:\d{4}年)?\d{1,2}月\d{1,2}[日号]/.source, REL = /(前天|昨天|昨晚|今天|今早|今晚|明天|明早|明晚|后天)/.source;
const DATE_THEN_REL = new RegExp(String.raw`(${MD})\s*[（(]\s*${REL}\s*[）)]`, 'g');
const REL_THEN_DATE = new RegExp(String.raw`${REL}\s*[（(]?\s*(?:也就是|就是|是)?\s*(${MD})\s*[）)]?`, 'g');
function datedWords(text, day){
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(day || '')), t = String(text || '');
  if (!m || !/[一-鿿]/.test(t)) return t;
  return t.replace(DATE_THEN_REL, '$1').replace(REL_THEN_DATE, (a, w, d) => d + (REL_PART[w[1]] || ''))
    .replace(new RegExp(REL, 'g'), w => { const d = new Date(+m[1], m[2] - 1, +m[3] + REL_DAY[w]); return `${d.getMonth() + 1}月${d.getDate()}日` + (REL_PART[w[1]] || ''); });
}



core.storeGen = 0;
core.listeners.add(ev => { if (ev === 'loaded') core.storeGen++; });
const hisOwn = it => !!it && it.voice === 'his' && !it.pinned && !/by hand/.test(it.source || '');
async function saveMemoryItem(it, opts = {}){
  if (hisOwn(it) && it.date){ const t = datedWords(it.text, it.date); if (t !== it.text) it.text = t; }
  if (!store.writable) return;
  const md = await store.dir.getDirectoryHandle('memory', { create:true });
  await writeFile(md, it.file, memoryBody(it, opts));
}


const HAND_VOICES = ['his', 'hers'];
async function addMemory(text, kind='fact', opts={}){
  const voice = HAND_VOICES.includes(opts && opts.voice) ? opts.voice : 'his';
  const it = { kind, date: today(), source:'written by hand', confidence:'high', voice, text: text.trim() };
  it.file = `${it.date}-${kind}-${slug(it.text)}-${Date.now().toString(36).slice(-4)}.md`;
  const who = core.storeGen; await saveMemoryItem(it); if (core.storeGen === who){ store.memory.push(it); emit('memory', store.memory); } return it;   
}
const ownMemory = it => store.memory.find(m => m === it) || (it && it.file && store.memory.find(m => m.file === it.file)) || it;

async function editMemory(it, text, opts={}){
  it = ownMemory(it);
  it.text = text.trim(); { const was = (it.source || '').replace(/,? ?edited by hand$/, ''); it.source = was ? was + ', edited by hand' : 'edited by hand'; } it.confidence = 'high';
  if (opts && HAND_VOICES.includes(opts.voice)) it.voice = opts.voice;
  await saveMemoryItem(it); emit('memory', store.memory);
}

async function pinMemory(it, on = true){
  it = ownMemory(it);
  if (on) it.pinned = true; else delete it.pinned;
  await saveMemoryItem(it); emit('memory', store.memory);
}
async function deleteMemory(it){
  if (store.writable){ try { const md = await store.dir.getDirectoryHandle('memory'); await md.removeEntry(it.file); } catch(e){ if (e.name !== 'NotFoundError') throw e; } }
  store.memory = store.memory.filter(m => m !== it); emit('memory', store.memory);
}



const MOMENT = /今晚|今天|刚才|刚刚|刚[^好才]|正在|现在|此刻|这会儿|tonight|today|right now|just now/i;

Object.assign(core, { MOMENT, MEMORY_FORMAT, memoryNeedsMigration, parseMemoryFile, readMemory, slug, memoryBody, saveMemoryItem, addMemory, editMemory,
  pinMemory, deleteMemory, datedWords });
})(globalThis[Symbol.for('modu.core')]);
