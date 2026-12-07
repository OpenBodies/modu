




(function(){
'use strict';
const PREFIX = 'modu-draft:';
const core = () => window.ModuCore || {};
let tabOnly = false;   
function box(){ try { return tabOnly ? window.sessionStorage : window.localStorage; } catch { return null; } }
function who(){ return core().currentId || 'nobody'; }
function key(field, id){ return PREFIX + (id || who()) + ':' + String(field); }

function get(field){ try { return (box() && box().getItem(key(field))) || ''; } catch { return ''; } }

function set(field, text){
  const b = box(); if (!b) return;
  try { if (String(text || '').trim()) b.setItem(key(field), String(text)); else b.removeItem(key(field)); } catch {}
}
function clear(field){ set(field, ''); }

function bind(el, field){
  if (!el) return () => {};
  const d = get(field); if (d && !el.value) el.value = d;
  const on = () => set(field, el.value);
  el.addEventListener('input', on);
  return () => el.removeEventListener('input', on);
}

function forget(id){
  for (const b of [window.localStorage, window.sessionStorage]) {
    try { for (const k of Object.keys(b)) if (k.startsWith(PREFIX + id + ':')) b.removeItem(k); } catch {}
  }
}
window.ModuDrafts = { version: '0.1', get, set, clear, bind, forget, key,
  get tabOnly(){ return tabOnly; }, set tabOnly(v){ tabOnly = !!v; } };
})();
