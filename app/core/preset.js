


(function(core){
'use strict';
const { store, hostFetch, listeners, clone } = core;





const DEFAULT_FILES = { preset: 'preset.json', lore: 'lorebook.json', regex: 'regex.json' };
let dBase = (() => {
  try {
    const s = typeof document !== 'undefined' && document.currentScript && document.currentScript.src;
    if (s) return new URL(/\/core\/[^/]+\.js(\?.*)?$/.test(s) ? '../defaults/' : 'defaults/', s).href;
  } catch {}
  return 'defaults/';
})();
const dflt = { preset: null, lore: null, regex: null }; let dRead = null;
function readDefaults(){
  if (dRead) return dRead;
  dRead = (async () => {
    for (const [k, f] of Object.entries(DEFAULT_FILES)){
      try { const r = await hostFetch(dBase + f); if (r && r.ok) dflt[k] = JSON.parse(await r.text()); } catch { dflt[k] = null; }
    }
  })();
  return dRead;
}
listeners.add(ev => { if (ev === 'loaded') core.defaultsRead = readDefaults(); });
core.defaultsRead = Promise.resolve();
const moduDefaults = {
  base(url){ if (url != null){ dBase = String(url); if (dBase && !dBase.endsWith('/')) dBase += '/'; dRead = null; dflt.preset = dflt.lore = dflt.regex = null; } return dBase; },
  read(){ core.defaultsRead = readDefaults(); return core.defaultsRead; },
  
  get(){ return clone(dflt); },
  raw: dflt,
};









const SAMPLING = ['temperature', 'top_p', 'top_k', 'top_a', 'min_p', 'frequency_penalty', 'presence_penalty', 'repetition_penalty', 'openai_max_tokens', 'openai_max_context', 'max_tokens', 'seed'];
function parsePreset(j){
  if (!j || typeof j !== 'object' || !Array.isArray(j.prompts)) return null;
  const byId = new Map(j.prompts.filter(p => p && p.identifier).map(p => [String(p.identifier), p]));
  const orders = [].concat(j.prompt_order || []).filter(o => o && Array.isArray(o.order));
  const ord = orders.find(o => Number(o.character_id) === 100001) || orders.sort((a, b) => b.order.length - a.order.length)[0];
  const seq = ord ? ord.order.map(o => ({ id: String(o.identifier), on: o.enabled !== false })) : j.prompts.filter(p => p && p.identifier).map(p => ({ id: String(p.identifier), on: p.enabled !== false }));
  const blocks = [], markers = []; let after = false;
  for (const s of seq){
    const p = byId.get(s.id); if (!p) continue;
    if (s.id === 'chatHistory'){ after = true; markers.push(s.id); continue; }
    const text = typeof p.content === 'string' ? p.content.trim() : '';
    if (p.marker || !text){ markers.push(s.id); continue; }
    blocks.push(Object.assign({ id: s.id, name: String(p.name || s.id), role: p.role === 'user' || p.role === 'assistant' ? p.role : 'system', text, on: s.on && p.enabled !== false, after }, p.modu_when ? { when: String(p.modu_when) } : {}));
  }
  const sampling = {}; for (const k of SAMPLING) if (j[k] != null && typeof j[k] !== 'object') sampling[k] = j[k];
  return { name: String(j.name || j.preset_name || ''), blocks, sampling, markers };
}





const switches = { key: '', blocks: {} };
async function readSwitches(){
  const key = core.cardKey ? core.cardKey() : '';
  let r = null; try { r = await core.records.get('preset', 'switches'); } catch {}
  switches.key = key; switches.blocks = r && r.blocks && typeof r.blocks === 'object' ? Object.assign({}, r.blocks) : {};
}
listeners.add(ev => { if (ev === 'loaded') core.switchesRead = readSwitches().catch(() => {}); });
core.switchesRead = Promise.resolve();
function presetLayer(){
  const f = core.folderData || null, cf = store.cardFolder && store.cardFolder.preset;
  if (f && f.preset){
    const mine = !!(cf && cf.by === 'her'), on = mine && core.cardKey && switches.key === core.cardKey() ? switches.blocks : {};
    const preset = mine ? Object.assign({}, f.preset, { blocks: f.preset.blocks.map(b => b.id in on ? Object.assign({}, b, { on: !!on[b.id] }) : b) }) : f.preset;
    return { source: 'card-folder', name: (cf && cf.name) || f.preset.name || 'preset', preset, mine };
  }
  const own = store.card && store.card.extensions && store.card.extensions.modu && parsePreset(store.card.extensions.modu.preset);
  if (own) return { source: 'hers', name: own.name || 'preset', preset: own, mine: false };
  const d = parsePreset(dflt.preset);
  return { source: 'default', name: 'Modu default', preset: d, mine: false };
}

async function presetSwitch(id, on){
  const P = presetLayer(); id = String(id);
  if (!P.mine || !P.preset || !P.preset.blocks.some(b => b.id === id)) return false;
  const key = core.cardKey ? core.cardKey() : '';
  if (switches.key !== key) { switches.key = key; switches.blocks = {}; }
  switches.blocks = Object.assign({}, switches.blocks, { [id]: !!on });
  await core.records.commit('preset', { id: 'switches', blocks: switches.blocks, at: core.now().getTime() }, { writer: 'her', app: 'preset' });
  return true;
}

Object.assign(core, { moduDefaults, parsePreset, presetLayer, presetSwitch, readDefaults });
})(globalThis[Symbol.for('modu.core')]);
