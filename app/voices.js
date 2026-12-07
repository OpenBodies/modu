








(function(){
'use strict';

const list = [];
function add(entry, opts = {}){
  if (!entry || typeof entry.id !== 'string' || !entry.id || typeof entry.speak !== 'function') throw new Error('a voice service needs an id and speak()');
  remove(entry.id);
  if (opts.last) list.push(entry); else list.unshift(entry);
  return () => remove(entry.id);
}
function remove(id){ const i = list.findIndex(e => e.id === id); if (i >= 0) list.splice(i, 1); }
const ids = () => list.map(e => e.id);
const get = id => list.find(e => e.id === id) || null;

function ready(id){ const e = get(id); if (!e) return false; try { return typeof e.ready === 'function' ? !!e.ready() : true; } catch { return false; } }











function which(o = {}){
  const rd = typeof o.ready === 'function' ? o.ready : ready;
  const of = (v, by) => {
    if (!v || typeof v !== 'object') return null;
    const engine = String(v.engine || 'browser');
    if (engine === 'browser' || engine === 'phone'){
      if (by === 'her' ? !o.dev : (v.dev && !o.dev)) return null;
      return { mode: 'phone', name: String(v.name || ''), dev: by === 'her' || !!v.dev, by };
    }
    if (engine === 'file' || by !== 'her') return null;
    if (!v.voice && !v.model) return null;
    let ok = false; try { ok = !!rd(engine); } catch {}
    return ok ? { mode: 'service', engine, model: String(v.model || ''), voice: String(v.voice || ''), by } : null;
  };
  return of(o.mine, 'her') || (o.card && o.card.approved === true ? of(o.card, 'card') : null);
}


function suggest(card){
  const v = card && typeof card === 'object' ? card : null;
  if (!v) return null;
  const engine = String(v.engine || 'browser');
  if (engine === 'browser' || engine === 'phone' || engine === 'file' || !v.voice) return null;
  return { engine, model: String(v.model || ''), voice: String(v.voice) };
}





function spoken(text){
  let t = String(text == null ? '' : text);
  t = t.replace(/<[^>\n]{1,200}>/g, ' ')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\*[^*\n]*\*/g, ' ')
    .replace(/\[[^\]\n]{0,300}\]|【[^】\n]{0,300}】|［[^］\n]{0,300}］/g, ' ')
    .replace(/[*\[\]【】［］<>]/g, ' ');
  t = noAsides(t)
    .replace(/[ \t　]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  return /[\p{L}\p{N}]/u.test(t) ? t : '';
}







const OPEN = '（(', CLOSE = '）)';
function noAsides(t){
  return t.split('\n').map(line => {
    const n = line.length, gone = new Uint8Array(n), stack = [];
    const cut = (a, b) => { for (let k = Math.max(0, a); k <= Math.min(n - 1, b); k++) gone[k] = 1; };
    for (let i = 0; i < n; i++){
      if (OPEN.includes(line[i])) stack.push(i);
      else if (CLOSE.includes(line[i])){
        if (stack.length) cut(stack.pop(), i);
        else if (line[i] === '）') cut(0, i);
        else gone[i] = 1;
      }
    }
    for (const i of stack){ if (line[i] === '（') cut(i, n - 1); else gone[i] = 1; }
    let out = '', was = false;
    for (let i = 0; i < n; i++){ if (gone[i]) { if (!was) out += ' '; was = true; } else { out += line[i]; was = false; } }
    return out;
  }).join('\n');
}






function testDoor(o = {}){
  const host = String(o.host || '').toLowerCase();
  if (o.dev !== true || (host !== 'localhost' && host !== '127.0.0.1')) return false;
  return o.query === 'skip' || o.stored === 'skip';
}





const MAX_PIECE = 180, MAX_TOTAL = 1200;
function sentences(text){
  let t = String(text == null ? '' : text).replace(/\s+/g, m => /\n/.test(m) ? '\n' : ' ').trim();
  if (!t) return [];
  t = t.slice(0, MAX_TOTAL);
  const raw = t.match(/[^。！？!?…\n]+(?:[。！？!?…]+[」』”"')）]*|\n|$)|[。！？!?…]+/g) || [t];
  const split = [];
  
  for (const r of raw){ for (const p of String(r).replace(/([a-z0-9][.]["')]?)\s+(?=[A-Z"'(])/g, '$1\u0000').split('\u0000')) split.push(p); }
  const cut = [];
  for (let p of split){
    p = p.replace(/\n/g, '').trim(); if (!p) continue;
    while (p.length > MAX_PIECE){
      const head = p.slice(0, MAX_PIECE), at = Math.max(head.lastIndexOf('，'), head.lastIndexOf('、'), head.lastIndexOf(','), head.lastIndexOf('；'), head.lastIndexOf(';'));
      const k = at >= 20 ? at + 1 : MAX_PIECE;
      cut.push(p.slice(0, k).trim()); p = p.slice(k).trim();
    }
    if (p) cut.push(p);
  }
  const out = [];
  for (const p of cut){ if (out.length && (out[out.length - 1].length < 6) && out[out.length - 1].length + p.length <= MAX_PIECE) out[out.length - 1] += p; else out.push(p); }
  if (out.length > 1 && out[out.length - 1].length < 6 && out[out.length - 2].length + out[out.length - 1].length <= MAX_PIECE) out[out.length - 2] += out.pop();
  
  return out.filter(p => /[\p{L}\p{N}]/u.test(p));
}









function lines(o){
  const words = spoken(o.text), cut = sentences(words);
  const parts = o.whole && cut.length ? [cut.join(' ').slice(0, MAX_TOTAL)] : cut;
  const ac = typeof AbortController === 'function' ? new AbortController() : null, signal = ac ? ac.signal : undefined;
  let stopped = false, ended = false, started = false, played = false;
  const end = ok => { if (ended) return; ended = true; try { o.onEnd && o.onEnd(ok); } catch {} };
  const failed = e => { if (stopped || ended) return; try { o.onFail && o.onFail(e); } catch {} end(played); };
  const ask = p => { let pr; try { pr = Promise.resolve(o.fetchLine(p, signal)); } catch (e) { pr = Promise.reject(e); } pr.catch(() => {}); return pr; };
  const done = (async () => {
    if (!parts.length) { end(false); return; }
    let next = ask(parts[0]);
    for (let i = 0; i < parts.length; i++){
      let blob; try { blob = await next; } catch (e) { failed(e); return; }
      if (stopped) return;
      if (!started) { started = true; try { o.onStart && o.onStart(); } catch {} }
      let playing; try { playing = Promise.resolve(o.play(blob, signal)); } catch (e) { playing = Promise.reject(e); }
      next = i + 1 < parts.length ? ask(parts[i + 1]) : null;
      try { await playing; played = true; } catch (e) { failed(e); return; }
      if (stopped) return;
    }
    end(played);
  })();
  return { parts, done, stop(){ if (stopped) return; stopped = true; try { ac && ac.abort(); } catch {} end(started); } };
}




function wav(bytes, rate){
  bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0);
  const n = bytes.length - (bytes.length % 2), out = new Uint8Array(44 + n), v = new DataView(out.buffer);
  const s = (o, t) => { for (let i = 0; i < t.length; i++) out[o + i] = t.charCodeAt(i); };
  s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n, true);
  out.set(bytes.subarray(0, n), 44);
  return out;
}


let silent = '';
function silentWav(){
  if (silent) return silent;
  const b = wav(new Uint8Array(2400 * 2), 48000); let bin = ''; for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
  silent = 'data:audio/wav;base64,' + (typeof btoa === 'function' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64'));
  return silent;
}



const SOUND_MIN = 128;



const MP3_RATE = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
const MP3_KBPS = { '3,3': [32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448], '3,2': [32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  '3,1': [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 'x,3': [32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256], 'x,2': [8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
function mpegLen(b, at){
  if (at + 3 >= b.length || b[at] !== 0xFF || (b[at + 1] & 0xE0) !== 0xE0) return 0;
  const ver = (b[at + 1] >> 3) & 3, layer = (b[at + 1] >> 1) & 3, bi = b[at + 2] >> 4, si = (b[at + 2] >> 2) & 3, pad = (b[at + 2] >> 1) & 1;
  if (ver === 1 || layer === 0 || bi === 0 || bi === 15 || si === 3) return 0;
  const kbps = (MP3_KBPS[(ver === 3 ? '3,' : 'x,') + (ver !== 3 && layer === 1 ? 2 : layer)] || [])[bi - 1], rate = MP3_RATE[ver][si];
  if (!kbps || !rate) return 0;
  return layer === 3 ? (Math.floor(12 * kbps * 1000 / rate) + pad) * 4 : Math.floor((layer === 1 && ver !== 3 ? 72 : 144) * kbps * 1000 / rate) + pad;
}
function adtsLen(b, at){
  if (at + 6 >= b.length || b[at] !== 0xFF || (b[at + 1] & 0xF6) !== 0xF0 || ((b[at + 2] >> 2) & 0xF) > 12) return 0;
  const len = ((b[at + 3] & 3) << 11) | (b[at + 4] << 3) | (b[at + 5] >> 5);
  return len >= 7 ? len : 0;
}

function framed(b, at, lenOf){
  const len = lenOf(b, at); if (!len) return false;
  const nx = at + len;
  return nx + 1 >= b.length || lenOf(b, nx) > 0;
}
function sniff(bytes){
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0), n = b.length, s = (at, k) => String.fromCharCode(...b.subarray(at, at + k));
  const frame = at => at + 1 < n && b[at] === 0xFF && (b[at + 1] & 0xE0) === 0xE0 && (framed(b, at, mpegLen) || framed(b, at, adtsLen));
  if (n < SOUND_MIN) return '';
  if (s(0, 3) === 'ID3'){
    if (n < 10) return '';
    const size = ((b[6] & 0x7f) << 21) | ((b[7] & 0x7f) << 14) | ((b[8] & 0x7f) << 7) | (b[9] & 0x7f);
    let at = 10 + size + ((b[5] & 0x10) ? 10 : 0);
    while (at < n && b[at] === 0) at++;   
    return n - at >= SOUND_MIN / 2 && frame(at) ? 'mp3' : '';
  }
  if (frame(0)) return (b[1] & 0x06) === 0 ? 'aac' : 'mp3';
  if (s(0, 4) === 'RIFF' && s(8, 4) === 'WAVE') return wavData(b) ? 'wav' : '';
  if (s(0, 4) === 'OggS') return 'ogg';
  if (s(0, 4) === 'fLaC') return 'flac';
  return '';
}



function wavData(b){
  const n = b.length, s = (at, k) => String.fromCharCode(...b.subarray(at, at + k)), u32 = at => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;
  for (let at = 12; at + 8 <= n;){
    const id = s(at, 4), len = u32(at + 4), start = at + 8, real = n - start;
    if (id === 'data'){
      const have = len === 0 || len === 0xFFFFFFFF || len > real ? real : len;
      return have >= SOUND_MIN / 2 ? { at: start, len: have - (have % 2) } : null;
    }
    if (len === 0xFFFFFFFF || start + len > n) return null;
    at = start + len + (len & 1);
  }
  return null;
}


function fixWav(bytes){
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0), d = String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' ? wavData(b) : null;
  if (!d) return b;
  const out = b.slice(0, d.at + d.len), v = new DataView(out.buffer);
  v.setUint32(4, out.length - 8, true); v.setUint32(d.at - 4, d.len, true);
  return out;
}
window.ModuVoices = { version: '0.1', add, remove, ids, get, ready, which, suggest, spoken, testDoor, sentences, lines, wav, silentWav, sniff, fixWav, MAX_PIECE, MAX_TOTAL };
})();
