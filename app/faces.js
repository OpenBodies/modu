











(function(){
'use strict';
const list = [];
function valid(f){ return f && typeof f.id === 'string' && f.id && typeof f.mount === 'function'; }



function add(f, o = {}){
  if (!valid(f)) throw new Error('ModuFaces.add: a renderer needs an id and mount(host, who)');
  remove(f.id); if (o && o.last) list.push(f); else list.unshift(f);
  return () => remove(f.id);
}
function remove(id){ const i = list.findIndex(x => x.id === id); if (i >= 0) list.splice(i, 1); }
function ids(){ return list.map(f => f.id); }
const isHandle = h => h && typeof h.setEmotion === 'function' && typeof h.setTalking === 'function' && typeof h.dispose === 'function';




async function mountFirst(host, who, stale = () => false){
  for (const f of list.slice()){
    let box = null;
    const drop = () => { if (box) { box.remove(); box = null; } };
    try {
      if (stale()) return null;
      if (f.can && !(await f.can(who))) continue;
      if (stale()) return null;
      box = document.createElement('div');
      box.style.cssText = 'position:absolute;inset:0';
      host.appendChild(box);
      const h = await f.mount(box, who);
      if (!isHandle(h)) { if (h && typeof h.dispose === 'function') try { h.dispose(); } catch {} drop(); continue; }
      if (stale()) { try { h.dispose(); } catch {} drop(); return null; }
      return { id: f.id, handle: h };
    } catch(e){ console.warn('face ' + f.id + ':', e); drop(); }
    if (stale()) return null;
  }
  return null;
}
window.ModuFaces = { version: '0.1', add, remove, ids, mountFirst };
})();
