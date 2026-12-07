


(function(){
'use strict';
const MOODS = ['joy', 'sadness', 'anger', 'surprise', 'relief', 'neutral'];
let map = {};
const base = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, '');



function parse(text){
  const out = {};
  for (const line of String(text || '').split(/\r?\n/)){
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const i = line.indexOf('='); if (i < 0) continue;
    const k = line.slice(0, i).trim().toLowerCase(), v = line.slice(i + 1).trim();
    if (k && v) (out[k] = out[k] || []).push(v);
  }
  return out;
}

function load(url = base + 'kaomoji.txt'){
  return fetch(url, { cache:'no-cache' }).then(r => r.ok ? r.text() : '').catch(() => '').then(t => (map = parse(t)));
}
function list(mood){ return (map[mood] || []).slice(); }

function pick(mood, seed = ''){
  const l = map[mood] || []; if (!l.length) return '';
  let h = 0; for (const c of String(seed)) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return l[h % l.length];
}
window.ModuKaomoji = { version:'0.1', MOODS, parse, load, list, pick, get map(){ return map; } };
})();
