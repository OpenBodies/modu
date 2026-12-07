












(function(core){
'use strict';







const NEUTRAL_DEFAULTS = Object.freeze({ pronouns:'', memoryLanguage:'', bannedWords:[], writePronouns:false });
const MODU_DEFAULTS = Object.freeze({ pronouns:'he/him', memoryLanguage:'Simplified Chinese', bannedWords:Object.freeze(['陪伴', '接住', '温柔']), writePronouns:true });
core.defaults = Object.assign({}, NEUTRAL_DEFAULTS);
function setDefaults(d){
  const o = Object.assign({}, NEUTRAL_DEFAULTS, d || {});
  core.defaults = { pronouns: /^(he|she|they)\//i.test(o.pronouns || '') ? o.pronouns : '', memoryLanguage: String(o.memoryLanguage || ''),
               bannedWords: [].concat(o.bannedWords || []).map(String).map(s => s.trim()).filter(Boolean), writePronouns: o.writePronouns === true };
  emit('defaults', getDefaults());
  return getDefaults();
}
function getDefaults(){ return { pronouns: core.defaults.pronouns, memoryLanguage: core.defaults.memoryLanguage, bannedWords: core.defaults.bannedWords.slice(), writePronouns: core.defaults.writePronouns }; }
const listeners = new Set();
function emit(ev, data){ for (const f of listeners) { try { f(ev, data); } catch(e){ console.error(e); } } }














const env = {};
const ENV_KEYS = ['fetch', 'clock', 'storage', 'prefs', 'channel', 'socket', 'thumb'];
function setEnv(patch){
  const p = patch || {};
  const unknown = Object.keys(p).filter(k => !ENV_KEYS.includes(k));
  if (unknown.length) throw new Error(`setEnv: unknown ${unknown.join(', ')} (it takes ${ENV_KEYS.join(', ')})`);
  for (const k of Object.keys(p)) { if (p[k] == null) delete env[k]; else env[k] = p[k]; }
  if ('clock' in p) core.setClock(env.clock);
  if ('channel' in p) core.openChannel(env.channel);
  return envInfo();
}
function envInfo(){
  const o = {}; for (const k of ENV_KEYS) o[k] = env[k] ? 'host' : 'default';
  if (!env.storage) o.storage = core.storage().kind;
  return o;
}

function hostFetch(url, opts){ const f = env.fetch || globalThis.fetch; return f(url, opts); }



const store = { dir:null, name:'', card:null, cardSource:null, meta:{}, msgs:[], memory:[], writable:false,
                avatarURL:'', source:'', folderName:'', importedAt:0, seeded:false };
const clone = o => JSON.parse(JSON.stringify(o));

function fit(items, budget, sep = 1){ const out = []; let n = 0; for (const s of items){ if (n + s.length + sep > budget) continue; out.push(s); n += s.length + sep; } return out; }
function clip(s, budget){ s = String(s || ''); return s.length <= budget ? s : s.slice(0, Math.max(0, budget - 1)) + '…'; }

Object.assign(core, { NEUTRAL_DEFAULTS, MODU_DEFAULTS, setDefaults, getDefaults, listeners, emit, store,
  clone, fit, clip, env, setEnv, hostFetch });
})(globalThis[Symbol.for('modu.core')] = globalThis[Symbol.for('modu.core')] || {});
