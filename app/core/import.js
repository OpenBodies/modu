


(function(core){
'use strict';
const { timeOf, markUntimely, today, msgDate, isoDay, now, loreEntries, parseMemoryFile } = core;


function readPngTexts(buf){
  const d = new DataView(buf), u8 = new Uint8Array(buf), out = {};
  const sig = [137,80,78,71,13,10,26,10];
  for (let i=0;i<8;i++) if (u8[i]!==sig[i]) throw new Error('不是 png 文件');
  let p = 8;
  
  
  const latin1 = new TextDecoder('latin1');
  while (p + 8 <= u8.length){
    const len = d.getUint32(p), type = latin1.decode(u8.subarray(p+4,p+8));
    const body = u8.subarray(p+8, p+8+len);
    if (type === 'tEXt'){
      const z = body.indexOf(0);
      out[latin1.decode(body.subarray(0,z))] = latin1.decode(body.subarray(z+1)); 
    }
    p += 12 + len;
    if (type === 'IEND') break;
  }
  return out;
}
function b64ToUtf8(b64){
  const bin = atob(b64.replace(/\s/g,''));
  return new TextDecoder('utf-8').decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}



async function inflate(bytes){
  if (typeof DecompressionStream !== 'function') return null;
  try { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); } catch { return null; }
}
async function pngTextChunks(buf){
  const d = new DataView(buf), u8 = new Uint8Array(buf), out = [], latin1 = new TextDecoder('latin1');
  let p = 8;
  while (p + 8 <= u8.length){
    const len = d.getUint32(p), type = latin1.decode(u8.subarray(p+4,p+8)), body = u8.subarray(p+8, Math.min(u8.length, p+8+len));
    const z = body.indexOf(0), key = z > 0 ? latin1.decode(body.subarray(0, z)).toLowerCase() : '';
    if (key && type === 'tEXt') out.push({ key, bytes: body.subarray(z+1) });
    else if (key && type === 'zTXt'){ const b = await inflate(body.subarray(z+2)); if (b) out.push({ key, bytes: b }); }
    else if (key && type === 'iTXt'){
      const flag = body[z+1]; let q = z + 3;
      for (let i = 0; i < 2 && q <= body.length; i++){ const e = body.indexOf(0, q); q = e < 0 ? body.length + 1 : e + 1; }   
      if (q <= body.length){ const b = flag ? await inflate(body.subarray(q)) : body.subarray(q); if (b) out.push({ key, bytes: b }); }
    }
    p += 12 + len;
    if (type === 'IEND') break;
  }
  return out;
}

function chunkJson(bytes){
  const s = new TextDecoder('latin1').decode(bytes).trim();
  if (/^[A-Za-z0-9+/=\s]+$/.test(s)) return JSON.parse(b64ToUtf8(s));
  return JSON.parse(new TextDecoder('utf-8').decode(bytes).replace(/^﻿/, ''));
}

async function readTextFile(f){
  const b = new Uint8Array(await f.arrayBuffer());
  const enc = b[0] === 0xFF && b[1] === 0xFE ? 'utf-16le' : b[0] === 0xFE && b[1] === 0xFF ? 'utf-16be' : 'utf-8';
  return new TextDecoder(enc).decode(b).replace(/^﻿/, '');
}


async function sniff(f){
  if (!f.size) return 'empty';
  const b = new Uint8Array(await f.slice(0, 512).arrayBuffer()), at = (i, s) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b[0] === 0x89 && at(1, 'PNG')) return 'png';
  if (at(0, 'PK') && b[2] === 3 && b[3] === 4) return 'zip';
  if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'jpeg';
  if (at(4, 'ftyp') && /^(heic|heix|hevc|mif1|msf1|heis)$/.test(String.fromCharCode(...b.subarray(8, 12)))) return 'heic';
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'webp';
  if (at(0, 'GIF8')) return 'gif';
  const utf16 = (b[0] === 0xFF && b[1] === 0xFE) || (b[0] === 0xFE && b[1] === 0xFF);
  return !utf16 && b.includes(0) ? 'binary' : 'text';
}


const baseName = n => String(n || '').split(/[\\/]/).pop();
function extOf(n){
  const b = baseName(n).toLowerCase().replace(/\s*\(\d+\)(?=\.|$)/g, '');
  const m = b.match(/\.(jsonl|json)\.txt$/) || b.match(/\.([a-z0-9]{1,8})$/);
  return m ? '.' + m[1] : '';
}


const CARD_FIELDS = ['description', 'first_mes', 'personality', 'scenario', 'mes_example'];
function looksLikeCard(j){
  if (!j || typeof j !== 'object' || Array.isArray(j)) return false;
  const d = j.data && typeof j.data === 'object' && !Array.isArray(j.data) ? j.data : j;
  if (d !== j && /chara_card/i.test(String(j.spec || '')) && typeof d.name === 'string') return true;
  const n = CARD_FIELDS.filter(k => typeof d[k] === 'string' && d[k].trim()).length;
  return n >= 2 || (n >= 1 && typeof d.name === 'string' && !!d.name.trim());
}

const failure = (code, file, msg) => Object.assign(new Error(msg), { code, file });

function normaliseCard(j){
  const data = (j && j.data && typeof j.data === 'object') ? j.data : j;
  const spec = (j && j.spec) ? `${j.spec} ${j.spec_version||''}`.trim() : 'v1 (flat fields)';
  const pick = (k, dflt='') => (data[k] !== undefined && data[k] !== null) ? data[k] : dflt;
  return {
    spec_seen: spec,
    name: pick('name'), description: pick('description'), personality: pick('personality'),
    scenario: pick('scenario'), first_mes: pick('first_mes'), mes_example: pick('mes_example'),
    creator_notes: pick('creator_notes'), system_prompt: pick('system_prompt'),
    post_history_instructions: pick('post_history_instructions'),
    alternate_greetings: pick('alternate_greetings', []), tags: pick('tags', []),
    creator: pick('creator'), character_version: pick('character_version'),
    character_book: pick('character_book', null), extensions: pick('extensions', {}),
  };
}



async function readCardFile(file){
  let j, source;
  const name = baseName(file.name);
  if ((await sniff(file)) !== 'png'){
    if (!/\.png$/i.test(file.name)){
      try { j = JSON.parse(await readTextFile(file)); } catch { throw failure('broken-card', name, `「${name}」里的角色数据坏了`); }
      return { data: normaliseCard(j), source: { chunk:'json', json:j }, image: null };
    }
    throw failure('not-png', name, `「${name}」不是 png 文件`);
  }
  
  const last = {}; for (const c of await pngTextChunks(await file.arrayBuffer())) if (c.key === 'ccv3' || c.key === 'chara') last[c.key] = c;
  const chunks = [last.ccv3, last.chara].filter(Boolean);
  if (!chunks.length) throw failure('no-card', name, `「${name}」这张图片里没有角色数据`);
  for (const c of chunks){ try { j = chunkJson(c.bytes); source = { chunk: c.key, json: j }; break; } catch {} }
  if (!source) throw failure('broken-card', name, `「${name}」里的角色数据坏了`);
  return { data: normaliseCard(j), source, image: file };
}





function parseChat(text){
  const lines = text.split(/\r\n|\r|\n/).filter(l => l.trim());   
  const skipped = { broken:0, notMessage:0 };
  if (!lines.length) return { meta:{}, msgs:[], skipped };
  const rows = lines.map(l => { try { return JSON.parse(l); } catch { return undefined; } });
  const first = rows[0];
  const isMeta = !!(first && typeof first === 'object' && first.mes === undefined);
  const msgs = [];
  for (const r of isMeta ? rows.slice(1) : rows){
    if (r === undefined) skipped.broken++;
    else if (r && typeof r === 'object' && typeof r.mes === 'string') msgs.push(r);
    else skipped.notMessage++;
  }
  if (!msgs.length && skipped.broken && skipped.broken === rows.length) throw new Error('这个文件里没有能读的聊天记录');
  return { meta: isMeta ? first : {}, msgs, skipped };
}
async function readChatFile(file){ return parseChat(await readTextFile(file)); }





function guessSource(meta, cardSource, msgs){
  if (meta && (meta.chat_metadata || meta.integrity)) return '酒馆';
  if (cardSource && cardSource.json && cardSource.json.data && cardSource.json.data.extensions && cardSource.json.data.extensions.chub) return '酒馆';
  const stOnly = m => Array.isArray(m.swipes) || m.gen_started || m.gen_finished || (m.extra && (m.extra.api || m.extra.model)) ||
    (typeof m.send_date === 'string' && m.send_date.trim() && isNaN(Number(m.send_date)));
  if ((msgs || []).some(stOnly)) return '酒馆';
  if (!(msgs && msgs.length) && cardSource) return '酒馆';
  return 'c.ai';
}














const LEAD_DATE = /^\s*(?:(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?|(\d{1,2})\s*月\s*(\d{1,2})\s*[日号])(?:\s*[:：,，、—–\-]+\s*|\s+|$)/;
function leadDate(s){
  const m = String(s || '').match(LEAD_DATE); if (!m) return null;
  const pad = n => String(n).padStart(2, '0'), t = today();
  let y = Number(m[1]), mo = Number(m[2] || m[4]), d = Number(m[3] || m[5]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  if (!m[1]){ y = Number(t.slice(0, 4)); if (`${y}-${pad(mo)}-${pad(d)}` > t) y--; }
  const iso = `${y}-${pad(mo)}-${pad(d)}`, dt = new Date(y, mo - 1, d);
  if (dt.getMonth() !== mo - 1 || iso > t) return null;
  return { date: iso, rest: String(s).slice(m[0].length).trim() };
}
function memoryFromText(name, text){
  const day = today();
  if (/^---\r?\n/.test(text)){ const m = parseMemoryFile(name, text); return m.text ? [Object.assign(m, { date: m.date || day, source: m.source || 'imported: ' + name })] : []; }
  const lines = text.split(/\r?\n/), items = [];
  const item = (s, under) => { const ld = leadDate(s); const it = { kind:'fact', text: ld && ld.rest ? ld.rest : s, date: (ld && ld.rest && ld.date) || under || day, source: 'imported: ' + name, confidence:'high', voice:'imported' }; if ((ld && ld.rest) || under) it.dated = true; return it; };
  let under = '', bullets = 0;
  for (const l of lines){
    const h = l.match(/^\s*#+\s+(.*)$/); if (h){ const ld = leadDate(h[1]); under = ld ? ld.date : ''; continue; }
    const b = l.match(/^\s*(?:[-*•]|\d+[.、)])\s+(.+)$/); if (b){ items.push(item(b[1].trim(), under)); bullets++; }
  }
  if (bullets) return items;
  
  under = '';
  for (const para of text.split(/\r?\n\s*\r?\n/)){
    const hs = para.match(/^\s*#+\s+(.*)$/gm); if (hs) for (const h of hs){ const ld = leadDate(h.replace(/^\s*#+\s+/, '')); under = ld ? ld.date : ''; }
    const s = para.replace(/^#+\s.*$/gm, '').trim(); if (s) items.push(item(s, under));
  }
  return items;
}
function memoryFromLorebook(name, j){
  const day = today();
  return Object.values(j.entries || {}).filter(e => e && typeof e.content === 'string' && e.content.trim() && !e.disable)
    .map(e => {
      const fromComment = leadDate(e.comment), fromText = leadDate(e.content.trim());
      const date = (fromText && fromText.rest && fromText.date) || (fromComment && fromComment.date) || '';
      const it = { kind:'fact', text: fromText && fromText.rest ? fromText.rest : e.content.trim(), date: date || day, source: `imported: ${name} (世界书${e.comment ? '：' + e.comment : ''})`, confidence:'high', voice:'imported' };
      if (date) it.dated = true; return it;
    });
}










const MEMORY_BOOK = /memor|summar|recap|journal|diary|chat ?log|记忆|回忆|总结|摘要|日记|前情|剧情回顾/i;
const ABOUT_HER = /\{\{user\}\}|<user>|用户|她|\bshe\b|\bher\b|the user/i;
function bookKind(name, j, card){
  const es = Object.values((j && j.entries) || {}).filter(e => e && typeof e.content === 'string' && e.content.trim());
  const most = f => es.length && es.filter(f).length * 2 >= es.length;
  if (MEMORY_BOOK.test(String(name || '')) || MEMORY_BOOK.test(String(j && j.name || '')) ||
      most(e => MEMORY_BOOK.test(String(e.comment || '')) || MEMORY_BOOK.test([].concat(e.key || e.keys || []).join(' ')))) return 'memory';
  if (card){
    const own = card.character_book, ownTexts = new Set(loreEntries(own).map(e => e.content));
    const bn = String(j && j.name || String(name || '').replace(/\.json$/i, '')).trim();
    if ((bn && (bn === String(own && own.name || '').trim() || bn === String(card.name || '').trim())) || (ownTexts.size && most(e => ownTexts.has(e.content.trim())))) return 'lore';
  }
  if (most(e => ABOUT_HER.test(e.content))) return 'memory';
  return card ? 'lore' : 'memory';
}
function memoryFromChat(meta, msgs){
  const found = [];
  const cm = meta && meta.chat_metadata;
  if (cm) for (const [k, v] of Object.entries(cm)) if (/summary|memory/i.test(k) && typeof v === 'string' && v.trim()) found.push(v.trim());
  const last = [...msgs].reverse().find(m => m.extra && typeof m.extra.memory === 'string' && m.extra.memory.trim());
  if (last) found.push(last.extra.memory.trim());
  if (!found.length) return [];
  const dates = msgs.map(msgDate).filter(Boolean), iso = isoDay;
  const it = { kind:'summary', text: found[found.length - 1], date: dates.length ? iso(new Date(lowest(dates))) : today(),
            to: dates.length ? iso(new Date(highest(dates))) : '', source:'imported: 酒馆 summary', confidence:'high', voice:'imported' };
  if (dates.length) it.dated = true;
  return [it];
}











const caiRaw = new Map();
function keepCai(raw){ const key = 'cai-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); caiRaw.set(key, raw); while (caiRaw.size > 4) caiRaw.delete(caiRaw.keys().next().value); return key; }


function caiMessages(j){
  if (!Array.isArray(j) || !j.length) return null;
  const ok = [];
  j.forEach((r, i) => { if (r && typeof r === 'object' && 'chat_id' in r && 'raw_content' in r) ok.push(Object.assign({ _i: i }, r)); });
  return ok.length * 5 >= j.length * 4 ? ok : null;
}

const lowest = a => a.length ? a.reduce((x, y) => y < x ? y : x) : null, highest = a => a.length ? a.reduce((x, y) => y > x ? y : x) : null;
const isCaiCharacters = j => Array.isArray(j) && j.length > 0 && j.every(r => r && typeof r === 'object' && typeof r.name === 'string' && ('greeting' in r || 'definition' in r || 'title' in r));
const isAccount = (name, j) => /(^|[\\/])user\.json$/i.test(name) || !!(j && !Array.isArray(j) && typeof j === 'object' && ('email' in j || 'date_joined' in j) && !j.data && !j.entries);
const PICTURE = /\.(webp|jpe?g|gif|avif)$/i;

async function zipLocked(f){ try { const b = new Uint8Array(await f.slice(0, 8).arrayBuffer()); return b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4 && !!(b[6] & 1); } catch { return false; } }
const oneLine = t => String(t || '').replace(/\s+/g, ' ').trim();


function caiCue(t){ const s = String(t || ''); return (/\*[^*\n]{1,400}\*/.test(s) ? 1 : 0) + (/「[^」]*」|『[^』]*』|“[^”]*”/.test(s) ? 1 : 0); }



function caiSpeakers(rows, hisFirst){
  const n = rows.length; if (!n) return [];
  const SAME = 2.5, cost = (cue, user) => user ? cue * 1.2 : (cue ? 0 : 0.4);
  const c0 = caiCue(rows[0].raw_content);
  const best = [[cost(c0, false), hisFirst ? Infinity : 0.3 + cost(c0, true)]], from = [[0, 0]];
  for (let i = 1; i < n; i++){
    const cue = caiCue(rows[i].raw_content), b = [], f = [];
    for (const u of [0, 1]){
      const stay = best[i-1][u] + SAME, sw = best[i-1][1-u];
      f[u] = stay < sw ? u : 1 - u; b[u] = Math.min(stay, sw) + cost(cue, !!u);
    }
    best.push(b); from.push(f);
  }
  const out = new Array(n); let u = best[n-1][1] < best[n-1][0] ? 1 : 0;
  for (let i = n - 1; i >= 0; i--){ out[i] = !!u; u = from[i][u]; }
  return out;
}
function caiCard(c){
  const card = normaliseCard({ name: c.name, description: c.description || '', first_mes: c.greeting || '', system_prompt: c.definition || '', creator_notes: c.title || '' });
  card.spec_seen = 'c.ai app export (character.json)';
  return card;
}

function caiOverview(raw){
  const chats = Object.entries(raw.chats).map(([id, rows]) => {
    const ts = rows.map(r => timeOf(r.create_time)).filter(Boolean);
    const first = rows[0] ? oneLine(rows[0].raw_content) : '';
    const ch = raw.chars.findIndex(c => c.greeting && oneLine(c.greeting) === first);
    return { id, n: rows.length, first: ts.length ? lowest(ts) : null, last: ts.length ? highest(ts) : null,
             firstLine: first.slice(0, 60), character: ch >= 0 ? ch : null };
  }).sort((a, b) => (b.last || 0) - (a.last || 0));
  return { chats, characters: raw.chars.map(c => ({ name: c.name, title: c.title || '' })), pictures: raw.pics.map(p => p.name) };
}



async function chooseCaiChat(st, choice = {}){
  const raw = st && st.caiApp && caiRaw.get(st.caiApp.key); if (!raw) return st;
  const c = Object.assign({}, st.caiApp.choice, choice);
  const view = caiOverview(raw);
  if (c.chat == null && view.chats.length === 1) c.chat = view.chats[0].id;
  const chat = view.chats.find(x => String(x.id) === String(c.chat)) || null;
  
  
  const said = (choice.name !== undefined && String(choice.name).trim()) || choice.character != null;
  if (choice.name !== undefined && String(choice.name).trim()){ c.character = null; c.linked = false; }
  else if (choice.character != null){ c.name = ''; c.linked = false; }
  else if (choice.name !== undefined && !String(choice.name).trim() && c.character == null) c.linked = false;
  if (chat && !said && (choice.chat != null || (c.character == null && !String(c.name || '').trim()))){
    if (chat.character != null && (c.linked || (c.character == null && !String(c.name || '').trim()))){ c.character = chat.character; c.name = ''; c.linked = true; }
    else if (chat.character == null && c.linked){ c.character = null; c.linked = false; }
  }
  const ch = c.character != null ? raw.chars[c.character] || null : null;
  const name = ch ? ch.name : String(c.name || '').trim();
  if (c.picture == null && raw.pics.length) c.picture = 0;
  const out = Object.assign({}, st, { caiApp: Object.assign({}, view, { key: st.caiApp.key, user: st.caiApp.user, choice: c, needs: [] }) });
  out.card = ch ? caiCard(ch) : name ? Object.assign(normaliseCard({ name }), { spec_seen: 'c.ai app export (a name she typed)' }) : null;
  out.cardSource = ch ? { chunk:'c.ai app', json: ch } : null;
  out.image = raw.pics[c.picture] || null;
  out.name = name; out.source = 'c.ai';
  const rows = chat ? raw.chats[chat.id] : [];
  const users = caiSpeakers(rows, !!(ch && ch.greeting && rows[0] && oneLine(ch.greeting) === oneLine(rows[0].raw_content)));
  out.msgs = rows.map((r, i) => {
    const isUser = c.swap ? !users[i] : users[i], t = timeOf(r.create_time);
    return { name: isUser ? 'You' : (name || 'TA'), is_user: isUser, is_name: true, send_date: t || '', mes: String(r.raw_content || ''), extra: { modu_speaker: 'guessed' } };
  });
  out.meta = { user_name: 'You', character_name: name, create_date: (chat && chat.first) || '' };
  if (!chat) out.caiApp.needs.push('chat');
  if (!name) out.caiApp.needs.push('name');
  finishCard(out);
  const future = markUntimely(out.msgs, out.importedAt);
  const times = out.msgs.map(msgDate).filter(Boolean).map(d => d.getTime());
  out.report = Object.assign({}, st.report, {
    card: !!out.card, picture: !!out.image,
    chat: chat ? { file: 'message.json', msgs: out.msgs.length, skipped: { broken:0, notMessage:0 }, undated: out.msgs.filter(m => !msgDate(m)).length - future, future,
                   first: times.length ? lowest(times) : null, last: times.length ? highest(times) : null } : null,
    cardLore: out.card ? loreEntries(out.card.character_book).length : 0,
    caiApp: { chats: view.chats.length, guessed: out.msgs.length > 0, swapped: !!c.swap, user: !!st.caiApp.user },
  });
  return out;
}





function finishCard(out){
  
  
  
  out.pronoun = null;
  
  
  const fp = out.folder && out.folder.pronoun, pp = out.params && out.params.character && String(out.params.character.pronouns || '').trim();
  if (out.card && fp) out.pronoun = { pronouns: fp, from: 'folder', ask: false };
  else if (out.card && /^(he\/him|she\/her|they\/them)$/.test(pp || '')) out.pronoun = { pronouns: pp, from: 'params', ask: false, note: false };
  else if (out.card && core.defaults.writePronouns && !(out.card.extensions && out.card.extensions.modu && out.card.extensions.modu.pronouns)){
    const g = core.guessPronoun(out.card);
    out.pronoun = g ? { pronouns: g, from: 'card', ask: false } : core.defaults.pronouns ? { pronouns: core.defaults.pronouns, from: 'default', ask: true } : null;
  }
}

function answerPronoun(st, p){
  if (!st || !/^(he\/him|she\/her|they\/them)$/.test(String(p))) return st;
  return Object.assign({}, st, { pronoun: { pronouns: String(p), from: 'her', ask: false } });
}





const MAX_IMPORT_BYTES = 50 * 1024 * 1024;


const MAX_CAI_BYTES = 150 * 1024 * 1024;
function caiCap(){
  const n = globalThis.navigator;
  return n && (/Android|iPhone|iPad|iPod|Mobile/i.test(String(n.userAgent || '')) || (n.deviceMemory && n.deviceMemory <= 4)) ? MAX_IMPORT_BYTES : MAX_CAI_BYTES;
}

const WHY = { big: '太大了，无法导入', empty: '是空的', zip: '是压缩包，请先解压', 'zip-locked': '是加密的压缩包，请先解压', backup: '是小手机的备份，请在 设置 → 导入备份 里打开',
  photo: '是照片，里面没有角色卡', 'no-card': '这张图片里没有角色数据', 'not-png': '不是 png 文件', 'broken-card': '里的角色数据坏了', 'broken-json': '坏了，读不出来',
  'no-chat': '里没有能读的聊天记录', unknown: '不是能导入的文件', docx: '是 Word 文件，但这里读不出里面的文字，请在 Word 或 WPS 里把文字另存为 .txt，再选那个 .txt', 'docx-big': '里的文字太多了，不像一份人设，请只把人设那部分另存为 .txt 再选', mixed: '是酒馆的角色卡：c.ai 的导出和酒馆的角色卡要分开搬，一次搬一种' };

async function zipKind(f){
  if (await zipLocked(f)) return 'zip-locked';
  try {
    const tail = new Uint8Array(await f.slice(Math.max(0, f.size - 65558)).arrayBuffer()), dv = new DataView(tail.buffer);
    let e = -1; for (let i = tail.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50){ e = i; break; }
    if (e >= 0){
      const size = dv.getUint32(e + 12, true), off = dv.getUint32(e + 16, true), names = [];
      const cd = new Uint8Array(await f.slice(off, off + size).arrayBuffer()), cv = new DataView(cd.buffer), dec = new TextDecoder();
      for (let p = 0; p + 46 <= cd.length && cv.getUint32(p, true) === 0x02014b50; ){
        const n = cv.getUint16(p + 28, true), x = cv.getUint16(p + 30, true), c = cv.getUint16(p + 32, true);
        names.push(dec.decode(cd.subarray(p + 46, p + 46 + n)).replace(/\\/g, '/')); p += 46 + n + x + c;
      }
      if (names.some(n => /(^|\/)manifest\.json$/i.test(n)) && names.some(n => /(^|\/)(card\.json|chat\.jsonl)$/i.test(n))) return 'backup';
    }
  } catch {}
  return 'zip';
}

function jsonLines(text){
  const ls = text.split(/\r\n|\r|\n/).filter(l => l.trim()); if (ls.length < 2) return false;
  let obj = 0, mes = 0;
  for (const l of ls.slice(0, 200)){ try { const r = JSON.parse(l); if (r && typeof r === 'object'){ obj++; if (typeof r.mes === 'string') mes++; } } catch {} }
  return mes > 0 && obj * 2 >= Math.min(ls.length, 200);
}

const bareName = n => String(n || '').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
function otherName(a, b){ const x = bareName(a), y = bareName(b); return !!(x && y && !x.includes(y) && !y.includes(x)); }
const chatShaped = j => !!(j && typeof j === 'object' && !Array.isArray(j) && (typeof j.mes === 'string' || j.chat_metadata || (j.user_name !== undefined && j.character_name !== undefined)));

















const MATCH_WAIT = 1500;
const KINDS = new Map(), KIND_NAME =/^[a-z][a-z0-9.-]{0,39}$/;
const BUILT_IN_KINDS = new Set(['card', 'chat', 'memory', 'lore', 'folder', 'cai', 'picture', 'backup', 'zip']);
function addKind(k){
  const name = String((k && k.kind) || '');
  if (!KIND_NAME.test(name) || BUILT_IN_KINDS.has(name)) throw failure('bad-kind', '', `导入的种类名「${name}」不能用`);
  if (KINDS.has(name)) throw failure('kind-taken', '', `导入的种类「${name}」已经有了`);
  for (const f of ['match', 'stage', 'apply']) if (typeof k[f] !== 'function') throw failure('bad-kind', '', `导入的种类「${name}」缺少 ${f}`);
  const own = Object.freeze({ kind: name, match: k.match, stage: k.stage, apply: k.apply, button: typeof k.button === 'string' ? k.button : '' });
  KINDS.set(name, own);
  return () => { if (KINDS.get(name) === own) KINDS.delete(name); };
}
const kinds = () => [...KINDS.keys()];


function peekOf(f, name, ext, sniffed){
  let text, json, bytes, png;
  const meter = { busy: 0 }, timed = pr => { meter.busy++; const done = () => { meter.busy--; }; pr.then(done, done); return pr; };
  const p = { name, ext, size: f.size, sniff: sniffed,
    bytes: () => bytes = bytes || timed(f.arrayBuffer()),
    text: () => text = text || (sniffed === 'text' ? timed(readTextFile(f)) : Promise.resolve(null)),
    json: () => json = json || p.text().then(t => { try { const j = JSON.parse(t); return j && typeof j === 'object' ? j : null; } catch { return null; } }),
    pngTexts: () => png = png || (sniffed !== 'png' ? Promise.resolve({}) : timed(p.bytes().then(pngTextChunks)).then(cs => { const o = {}; for (const c of cs) o[c.key] = new TextDecoder('latin1').decode(c.bytes); return o; }, () => ({}))) };
  return { peek: Object.freeze(p), meter };
}

function decideClock(meter, ms, kind, hold){
  let used = 0, last = Date.now();
  return new Promise(r => { const tick = () => { const t = Date.now(); if (!meter.busy) used += t - last; last = t; if (used >= ms){ console.warn('import kind ' + kind + ': match took too long, read as no'); r(false); } else hold.timer = setTimeout(tick, 50); }; hold.timer = setTimeout(tick, 50); });
}


async function addedKind(f, name, ext, sniffed){
  if (!KINDS.size) return null;
  const { peek, meter } = peekOf(f, name, ext, sniffed), late = [];
  for (const k of [...KINDS.values()]){
    
    let yes = false; const hold = { timer: null };
    try {
      const said = Promise.resolve(k.match(peek)).then(v => v ? 'yes' : 'no');
      const r = await Promise.race([said, decideClock(meter, MATCH_WAIT, k.kind, hold).then(() => 'late')]);
      yes = r === 'yes'; if (r === 'late') late.push(k.kind);
    } catch {}
    clearTimeout(hold.timer);
    if (!yes) continue;
    try {
      const r = (await k.stage(f, peek)) || {};
      const lines = Array.isArray(r.lines) ? r.lines.map(String) : [];
      return { kind: k.kind, item: { kind: k.kind, file: name, title: String(r.title || ''), lines, button: k.button, data: r.data } };
    } catch(e){ return { kind: k.kind, failed: { file: name, why: (e && typeof e.code === 'string' && e.code) || 'kind', kind: k.kind, said: String((e && e.message) || '') } }; }
  }
  return late.length ? { late } : null;
}




async function applyItems(st){
  const out = [];
  const how = st && st.how && typeof st.how === 'object' && !Array.isArray(st.how) ? st.how : undefined;
  for (const it of (st && st.items) || []){
    const k = KINDS.get(it.kind);
    if (!k){ out.push({ kind: it.kind, file: it.file, ok: false, code: 'no-kind', said: `「${it.file}」现在没有能接收它的地方，请刷新页面后再试一次` }); continue; }
    try { const r = (await k.apply(it.data, how ? { file: it.file, title: it.title, how } : { file: it.file, title: it.title })) || {}; out.push({ kind: it.kind, file: it.file, ok: true, lines: Array.isArray(r.lines) ? r.lines.map(String) : [] }); }
    catch(e){ out.push({ kind: it.kind, file: it.file, ok: false, code: (e && e.code) || 'apply', said: String((e && e.message) || '') }); }
  }
  return out;
}








const PERSONA_LABEL = /^\s*[【\[]?\s*(姓名|名字|名称|角色名|角色|年龄|性别|性格|外貌|长相|身份|职业|背景|设定|人设|爱好|喜好|口癖|说话方式|语气|身高|生日|关系|简介|name|age|gender|personality|appearance|background|occupation)\s*[】\]]?\s*[：:]/gim;
const PERSONA_NAME = /人设|设定|角色|persona|character|\bchar\b|\boc\b/i;

const PERSONA_MAX = 60000;
function personaShaped(name, text){
  if (/^---\r?\n/.test(text) || String(text).length > PERSONA_MAX) return false;   
  const labels = new Set((String(text).slice(0, 20000).match(PERSONA_LABEL) || []).map(s => s.replace(/[\s【】\[\]：:]/g, '').toLowerCase()));
  
  return labels.size >= 2 || labels.has('姓名') || labels.has('名字') || labels.has('角色名') || (labels.size >= 1 && PERSONA_NAME.test(String(name).replace(/\.[a-z0-9]+$/i, '')));
}


const PERSONA_KEYS = ['char_persona', 'persona', 'description', '人设', '设定', 'personality'];
function personaJson(j){
  if (!j || typeof j !== 'object' || Array.isArray(j)) return false;
  if (typeof j.char_persona === 'string' && j.char_persona.trim()) return true;
  const named = ['char_name', 'name', '名字', '姓名'].some(k => typeof j[k] === 'string' && j[k].trim());
  return named && PERSONA_KEYS.some(k => typeof j[k] === 'string' && j[k].trim().length >= 8);
}
const labelled = (text, re) => { const m = String(text).match(re); return m ? m[1].trim() : ''; };
function personaCard(p){
  let name, description, first_mes = '', scenario = '', mes_example = '', personality = '';
  if (p.json){
    const j = p.json, s = (...ks) => { for (const k of ks) if (typeof j[k] === 'string' && j[k].trim()) return j[k].trim(); return ''; };
    name = s('char_name', 'name', '名字', '姓名'); description = s('char_persona', 'persona', 'description', '人设', '设定');
    personality = description === s('personality') ? '' : s('personality', '性格'); first_mes = s('char_greeting', 'greeting', 'first_mes', '开场白');
    scenario = s('world_scenario', 'scenario', '场景'); mes_example = s('example_dialogue', 'mes_example', '对话示例');
  } else {
    const t = String(p.text).replace(/\r\n?/g, '\n').trim();
    name = labelled(t, /^\s*[【\[]?\s*(?:姓名|名字|名称|角色名|name)\s*[】\]]?\s*[：:]\s*([^\n，,。；;（(]{1,30})/im);
    
    if (!name){ const first = (t.split('\n').find(l => l.trim()) || '').trim(); if (first.length <= 16 && !/[：:。，,.!?！？]/.test(first) && !/\d/.test(first) && !leadDate(first)) name = first.replace(/^#+\s*/, ''); }
    if (!name){ const stem = baseName(p.file).replace(/\.[a-z0-9]+(\.txt)?$/i, '').replace(/\s*\(\d+\)$/, '').replace(/人设|设定|角色卡?|persona|character|[的_\-\s]+/gi, ''); if (stem.length <= 16 && !/\d/.test(stem)) name = stem; }
    description = t;
    first_mes = labelled(t, /^\s*[【\[]?\s*(?:开场白|开场|第一句话?|greeting|first message)\s*[】\]]?\s*[：:]\s*(.+)$/im);
  }
  const card = normaliseCard({ name: String(name || '').slice(0, 60), description, personality, scenario, first_mes, mes_example });
  card.spec_seen = `persona file (${p.from})`;
  return card;
}




const DOCX_XML_MAX = 8 * 1024 * 1024;
async function inflateRawCapped(raw, max){
  const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [];
  let n = 0;
  for (;;){
    const { done, value } = await reader.read(); if (done) break;
    n += value.byteLength; if (n > max){ try { await reader.cancel(); } catch {} return null; }
    parts.push(value);
  }
  const out = new Uint8Array(n); let o = 0; for (const v of parts){ out.set(v, o); o += v.byteLength; } return out;
}
async function docxText(f){
  let u8, dv;
  try { u8 = new Uint8Array(await f.arrayBuffer()); dv = new DataView(u8.buffer); } catch { return null; }
  let e = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) if (dv.getUint32(i, true) === 0x06054b50){ e = i; break; }
  if (e < 0) return null;
  const size = dv.getUint32(e + 12, true), off = dv.getUint32(e + 16, true), dec = new TextDecoder();
  for (let p = off; p + 46 <= Math.min(u8.length, off + size) && dv.getUint32(p, true) === 0x02014b50; ){
    const flag = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true), comp = dv.getUint32(p + 20, true), full = dv.getUint32(p + 24, true);
    const n = dv.getUint16(p + 28, true), x = dv.getUint16(p + 30, true), c = dv.getUint16(p + 32, true), at = dv.getUint32(p + 42, true);
    if (dec.decode(u8.subarray(p + 46, p + 46 + n)) === 'word/document.xml'){
      if (flag & 1) return { why: 'docx' };
      if (full > DOCX_XML_MAX) return { why: 'docx-big' };
      let bytes;
      try {
        const start = at + 30 + dv.getUint16(at + 26, true) + dv.getUint16(at + 28, true), raw = u8.subarray(start, start + comp);
        if (method === 0) bytes = raw.byteLength > DOCX_XML_MAX ? null : raw;
        else if (method === 8 && typeof DecompressionStream === 'function') bytes = await inflateRawCapped(raw, DOCX_XML_MAX);
        else return { why: 'docx' };
      } catch { return { why: 'docx' }; }
      if (!bytes) return { why: 'docx-big' };
      const ent = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
      const text = dec.decode(bytes).replace(/<w:tab\/>/g, '\t').replace(/<w:br[^>]*\/>|<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')
        .replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi, (m, k) => { try { return k[0] === '#' ? String.fromCodePoint(k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : Number(k.slice(1))) : ent[k.toLowerCase()]; } catch { return ''; } })
        .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      return text.length > PERSONA_MAX ? { why: 'docx-big' } : { text };
    }
    p += 46 + n + x + c;
  }
  return null;
}


const USED_PARTS = ['description', 'personality', 'scenario', 'mes_example', 'system_prompt', 'post_history_instructions', 'first_mes'];


async function stageImport(files, opts = {}){
  const want = (opts && opts.pick) || {};
  const out = { card:null, cardSource:null, image:null, meta:{}, msgs:[], memory:[], lore:[], name:'', source:'' };
  const books = [];   
  const folder = [];  
  
  
  const cards = [], chats = [], failed = [];
  const cai = { chats: null, chars: [], pics: [], user: false };
  let plainPng = null;   
  const unknown = [];    
  const kindLate = [];   
  const items = [];      
  const texts = [];      
  const asText = [];     
  const asOf = n => { const a = want.as && typeof want.as === 'object' ? want.as[n] : ''; return a === 'persona' || a === 'memory' ? a : ''; };
  for (const f of files){
    const name = baseName(f.name), ext = extOf(f.name), kept = name.replace(/\.(jsonl?)\.txt$/i, '.$1');
    try {
      const cap = /^message(\s*\(\d+\))?\.json$/i.test(name) ? caiCap() : MAX_IMPORT_BYTES;
      if (f.size > cap) { failed.push({ file: name, why: 'big', max: Math.round(cap / 1048576) }); continue; }
      
      if (isAccount(f.name)) { cai.user = true; continue; }
      const kind = await sniff(f);
      if (kind === 'empty') { failed.push({ file: name, why: 'empty' }); continue; }
      if (kind === 'zip'){
        
        
        const dt = await docxText(f);
        if (dt && dt.why){ failed.push({ file: name, why: dt.why }); continue; }
        if (dt){ if (dt.text.trim()) texts.push({ file: name, text: dt.text, from: 'docx' }); else failed.push({ file: name, why: 'empty' }); continue; }
        failed.push({ file: name, why: await zipKind(f) }); continue;
      }
      const added = await addedKind(f, name, ext, kind);
      if (added && added.late) kindLate.push({ file: name, kinds: added.late });
      else if (added){ if (added.item) items.push(added.item); else failed.push(added.failed); continue; }
      if (kind === 'heic') { failed.push({ file: name, why: 'photo' }); continue; }
      if (kind === 'jpeg' || kind === 'webp' || kind === 'gif') { cai.pics.push(f); continue; }
      if (kind === 'png'){
        try { const c = await readCardFile(f); if (c.data && (c.data.name || c.data.description)) { cards.push(Object.assign({ file: name, png: true }, c)); continue; } }
        catch(e){ if (e.code !== 'no-card') throw e; }
        
        cai.pics.push(f); plainPng = plainPng || f; continue;
      }
      if (kind === 'binary' || ext === '.png' || PICTURE.test(name)) { failed.push({ file: name, why: ext === '.png' ? 'not-png' : 'unknown' }); continue; }
      const text = await readTextFile(f);
      if (!text.trim()) { failed.push({ file: name, why: 'empty' }); continue; }
      let j = null;
      if (ext !== '.jsonl'){ try { j = JSON.parse(text); } catch {} if (!j || typeof j !== 'object') j = null; }
      if (!j || (ext !== '.json' && chatShaped(j))){
        if (ext === '.jsonl' || jsonLines(text) || j){
          const c = parseChat(text);
          if (!c.msgs.length) { failed.push({ file: name, why: c.skipped.broken || c.skipped.notMessage ? 'no-chat' : 'empty' }); continue; }
          chats.push(Object.assign({ file: name }, c)); continue;
        }
        if (ext === '.json') { failed.push({ file: name, why: /"(first_mes|spec|char_name|description)"\s*:/.test(text) ? 'broken-card' : 'broken-json' }); continue; }
        
        const as = asOf(name);
        if ((!ext || ext === '.txt') && as !== 'memory' && text.length <= PERSONA_MAX && (as === 'persona' || personaShaped(name, text))){ texts.push({ file: name, text, from: 'txt' }); continue; }
        if (!ext || /^\.(md|markdown|txt)$/.test(ext)){ const m = memoryFromText(name, text); if (m.length){ out.memory.push(...m); if (ext !== '.md' && ext !== '.markdown' && text.length <= PERSONA_MAX) asText.push({ file: name, as: 'memory' });   } else failed.push({ file: name, why: 'empty' }); continue; }
        unknown.push(name); continue;
      }
      
      if (isAccount(f.name, j)) { cai.user = true; continue; }
      const rows = caiMessages(j);
      if (rows) { cai.chats = cai.chats || {}; for (const r of rows){ const k = String(r.chat_id); (cai.chats[k] = cai.chats[k] || []).push(r); } continue; }
      if (isCaiCharacters(j)) { cai.chars.push(...j); continue; }
      if (j.entries && typeof j.entries === 'object' && !j.data) { books.push([kept, j, text]); continue; }
      
      const fk = core.folderKind(kept, j);
      if (fk) { folder.push({ name: kept, kind: fk, json: j, text }); continue; }
      
      
      if (!Array.isArray(j) && typeof j.findRegex === 'string') { folder.push({ name: kept, kind: 'regex', json: [j], text }); continue; }
      if (looksLikeCard(j)) { cards.push({ file: name, png: false, data: normaliseCard(j), source: { chunk:'json', json:j }, image: null }); continue; }
      if (personaJson(j)) { texts.push({ file: name, json: j, from: 'json' }); continue; }
      unknown.push(name);
    } catch(e){ failed.push({ file: name, why: WHY[e.code] ? e.code : ext === '.json' ? 'broken-json' : ext === '.jsonl' ? 'no-chat' : 'unknown' }); }
  }
  
  
  const cardList = [], same = (a, b) => String(a.name) === String(b.name) && String(a.description) === String(b.description);
  for (const c of cards.filter(c => c.png).concat(cards.filter(c => !c.png))) if (!cardList.some(x => same(x.data, c.data))) cardList.push(c);
  const wantCard = cardList.find(c => want.card && c.file === want.card);
  if (cardList.length){ const c = wantCard || cardList[0]; out.card = c.data; out.cardSource = c.source; out.image = c.image; }
  
  const byLength = chats.slice().sort((a, b) => b.msgs.length - a.msgs.length);
  const chat = byLength.find(c => want.chat && c.file === want.chat) || byLength[0] || null;
  if (chat){ out.meta = chat.meta; out.msgs = chat.msgs; }
  
  
  const alone = !cardList.length && !chats.length && !cai.chats && !cai.chars.length;
  const persona = alone ? texts.find(t => asOf(t.file) !== 'memory') || null : null;
  for (const t of texts){
    if (t === persona) continue;
    if (t.json){ unknown.push(t.file); continue; }
    const m = memoryFromText(t.file, t.text);
    if (m.length){ out.memory.push(...m); asText.push({ file: t.file, as: 'memory' }); } else failed.push({ file: t.file, why: 'empty' });
  }
  if (persona){
    out.card = personaCard(persona); out.cardSource = { chunk: 'persona', json: persona.json || null, file: persona.file, from: persona.from };
    out.persona = { file: persona.file, from: persona.from };
    if (!persona.json) asText.push({ file: persona.file, as: 'persona' });
  }
  const skipped = chat ? chat.skipped || { broken:0, notMessage:0 } : { broken:0, notMessage:0 }, chatFile = chat ? chat.file : '';
  
  const got = out.card || chat || cai.chats || cai.chars.length || out.memory.length || books.length || folder.length || unknown.length || items.length;
  
  
  if (!got && failed.length){ const w = failed[0]; throw Object.assign(failure(w.why, w.file, `「${w.file}」${WHY[w.why]}`), { failed, pictures: cai.pics.map(f => baseName(f.name)), kindLate }); }
  
  
  if (!got && plainPng) { const p = baseName(plainPng.name); throw Object.assign(failure('no-card', p, `「${p}」${WHY['no-card']}`), { kindLate }); }
  
  out.importedAt = now().getTime();
  const future = markUntimely(out.msgs, out.importedAt);
  
  
  
  
  
  const open = !out.card && !out.msgs.length && !cai.chats && !cai.chars.length && (folder.length || (books.length && core.store.writable)) && core.store.card ? core.store.card : null;
  const loreBooks = [];
  
  
  const inFolder = !!(out.card && folder.length);
  for (const [n, j, raw] of books){
    if (!inFolder && bookKind(n, j, out.card || open) === 'memory') out.memory.push(...memoryFromLorebook(n, j));
    else if (open) folder.push({ name: n, kind: 'lore', json: j, text: raw });
    else { const b = Object.assign({ name: j.name || n.replace(/\.json$/i, '') }, j); out.lore.push(b); loreBooks.push({ name: b.name, file: n, entries: loreEntries(b).length });
      if (out.card) folder.push({ name: n, kind: 'lore', json: j, text: raw }); }
  }
  
  if (out.card && folder.length){ const fo = core.stageFolder(folder); out.folder = fo; if (fo.params) out.params = fo.params; }
  else if (open && folder.length && core.stageFolder) out.addOn = core.stageFolder(folder);
  out.memory.push(...memoryFromChat(out.meta, out.msgs));
  
  if (!out.image && cai.pics.length && !cai.chats && !cai.chars.length) out.image = cai.pics[0];
  
  const his = out.msgs.find(m => !m.is_user && typeof m.name === 'string' && m.name.trim() && m.name !== out.meta.user_name);
  out.name = (out.card && out.card.name) || out.meta.character_name || (his ? his.name.trim() : '');
  out.source = out.persona ? 'Modu' : guessSource(out.meta, out.cardSource, out.msgs);   
  
  
  const chatName = String(out.meta.character_name || (his ? his.name : '') || '').trim();
  const mismatch = out.card && chat && otherName(out.card.name, chatName) ? { card: String(out.card.name), chat: chatName, file: chatFile } : null;
  
  
  
  
  finishCard(out);
  
  
  
  const opens = out.card && !out.msgs.length && !cai.chats && !cai.chars.length ? [out.card.first_mes].concat(Array.isArray(out.card.alternate_greetings) ? out.card.alternate_greetings : []).map(t => typeof t === 'string' ? t : '') : [];
  const openList = opens.map((text, i) => ({ i, text })).filter(o => o.text.trim());
  const oi = Number(want.opening);
  if (Number.isInteger(oi) && oi > 0 && openList.some(o => o.i === oi)) out.opening = { i: oi, text: opens[oi] };
  
  else if (!(Number.isInteger(oi) && oi === 0 && openList.some(o => o.i === 0)) && openList.length && openList[0].i > 0) out.opening = { i: openList[0].i, text: opens[openList[0].i] };
  const times = out.msgs.map(msgDate).filter(Boolean).map(d => d.getTime());
  const dp = out.card && out.card.extensions && out.card.extensions.depth_prompt;
  out.report = {
    card: !!out.card, picture: !!out.image,
    chat: chatFile ? { file: chatFile, msgs: out.msgs.length, skipped, undated: out.msgs.filter(m => !msgDate(m)).length - future, future,
                       first: lowest(times), last: highest(times) } : null,
    lore: loreBooks,
    cardLore: out.card ? loreEntries(out.card.character_book).length : 0,
    memory: { n: out.memory.length, dated: out.memory.filter(m => m.dated).length },
    
    unused: out.card ? core.unusedParts(out.card, out.folder && out.folder.data) : null,
    folder: out.folder ? Object.keys(out.folder.files) : [],
    
    folderParts: out.folder ? out.folder.summary : [],
    addOn: out.addOn ? out.addOn.summary : null,
    unknown,
    loose: out.card || out.addOn ? 0 : folder.length,   
    pronoun: out.pronoun ? { ask: out.pronoun.ask, pronouns: out.pronoun.pronouns } : null,
    
    stateBad: out.card ? core.stateProblems(out.card, null) : 0,
    
    
    
    
    failed,
    
    pick: cardList.length > 1 || chats.length > 1 ? {
      cards: cardList.length > 1 ? cardList.map(c => ({ file: c.file, name: String(c.data.name || '') })) : [],
      chats: chats.length > 1 ? byLength.map(c => ({ file: c.file, msgs: c.msgs.length })) : [],
      taken: cardList.length > 1 ? (wantCard || cardList[0]).file : chat.file } : null,
    mismatch,
    photo: !out.card && !cai.chars.length && cai.pics.length > 0,
    depthPrompt: !!(dp && typeof dp === 'object' && String(dp.prompt || '').trim()),
  };
  
  
  if (out.persona) out.report.persona = Object.assign({}, out.persona);
  if (alone && asText.length) out.report.asText = asText;
  
  if (openList.length > 1) out.report.openings = { n: openList.length, taken: out.opening ? out.opening.i : openList[0].i, list: openList };
  
  if (out.card) out.report.used = USED_PARTS.filter(k => typeof out.card[k] === 'string' && out.card[k].trim());
  
  if (kindLate.length) out.report.kindLate = kindLate;   
  if (items.length){ out.items = items; out.report.items = items.map(({ kind, file, title, lines, button }) => ({ kind, file, title, lines, button })); }
  
  if (cai.chats || cai.chars.length){
    
    for (const c of cards) if (!failed.some(x => x.file === c.file)) failed.push({ file: c.file, why: 'mixed' });
    const chats = cai.chats || {};
    for (const k of Object.keys(chats)) chats[k].sort((a, b) => ((timeOf(a.create_time) || 0) - (timeOf(b.create_time) || 0)) || (a._i - b._i));
    out.caiApp = { key: keepCai({ chats, chars: cai.chars, pics: cai.pics }), user: cai.user, choice: {} };
    return chooseCaiChat(out, {});
  }
  return out;
}





function newCard(o = {}){
  const t = k => String((o && o[k]) || '').replace(/\r\n?/g, '\n').trim();
  const name = t('name').replace(/\s+/g, ' ').slice(0, 60);
  if (!name) throw failure('no-name', '', '没有名字');
  const card = { spec: 'chara_card_v2', spec_version: '2.0', data: {
    name, description: t('description'), personality: t('personality'), scenario: '', first_mes: t('first_mes'), mes_example: '',
    creator_notes: '', system_prompt: '', post_history_instructions: '', alternate_greetings: [], tags: [], creator: '',
    character_version: '', extensions: {} } };
  return new File([JSON.stringify(card, null, 2)], name.replace(/[\\/:*?"<>|]+/g, '_') + '.json', { type: 'application/json' });
}



Object.assign(stageImport, { addKind, kinds, apply: applyItems });
Object.assign(core, { readPngTexts, normaliseCard, readCardFile, parseChat, chooseCaiChat, stageImport, answerPronoun, newCard });
})(globalThis[Symbol.for('modu.core')]);
