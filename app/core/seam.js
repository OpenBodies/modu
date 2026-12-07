


(function(core){
'use strict';
const { emit, store, env, msgDate, gapWords, now, kvSet, kvGet, pronouns } = core;




const MOOD_LINGER = 2 * 3600 * 1000;






function dayStatus(t){
  if (!dayPlan) return null;
  let d = null; try { d = dayPlan(t); } catch { return null; }
  if (d && typeof d === 'object') return { presence: PRESENCE.includes(d.presence) ? d.presence : null, where: String(d.where || ''), busy: d.busy === true,
    what: String(d.what || d.doing || ''), inChat: d.inChat === true, since: Number(d.since) || null, mood: String(d.mood || '') };
  return PRESENCE.includes(d) ? { presence: d, where: '', busy: d === 'busy', what: '', since: null, mood: '' } : null;
}
function personaState(){
  const last = [...store.msgs].reverse().find(m => !m.is_user && m.extra && m.extra.modu_emotion);
  const lastAny = store.msgs.length ? msgDate(store.msgs[store.msgs.length - 1]) : null;
  const t = now(), ld = last ? msgDate(last) : null;
  const age = ld ? t - ld : Infinity;
  const mood = last && age < MOOD_LINGER ? last.extra.modu_emotion : 'neutral';
  const turn = phase === 'thinking' || phase === 'speaking';
  const st = dayStatus(t), own = st ? st.presence : null;
  
  const p = presence(), pw = p === 'busy' && turn ? (PRESENCE.includes(own) ? own : 'here') : p;
  const name = store.name || '', pr = pronouns().en.split('/')[0];
  const doing = p === 'asleep' ? 'asleep' : p === 'busy' ? (turn ? 'replying' : 'busy') : 'free';
  const gap = lastAny ? Math.max(0, t - lastAny) : null;
  const words = !name ? '' :
    `${name} is ${pw === 'asleep' ? 'asleep, or was until she wrote' : pw === 'busy' ? 'busy with his own things, and sees her message in a spare moment' : 'awake and free'}` +
    (mood !== 'neutral' ? `; the ${mood} from earlier has not quite gone (${gapWords(age)})` : '') + '.';
  const where = st ? st.where : '', what = st ? st.what : '', moodWord = st ? st.mood : '';
  const parts = [what && !(st && st.inChat) ? `Right now: ${what}` : '', where ? `at ${where}` : '', moodWord ? `feeling ${moodWord}` : ''].filter(Boolean);
  const more = !name || !parts.length ? '' : ' ' + parts.join(', ') + '.';
  return { v: 1, name, presence: p, doing, mood, moodAt: ld && mood !== 'neutral' ? ld.getTime() : null, lastAt: lastAny ? lastAny.getTime() : null, gapMin: gap == null ? null : Math.round(gap / 60000), pronoun: pr, words: words + more,
    where, busy: st ? (turn ? own === 'busy' : p === 'busy') : p === 'busy' && !turn, what, since: st ? st.since : null, moodWord };   
}
let personaSent = '';
function publishPersona(){
  const s = personaState(), key = JSON.stringify([s.name, s.presence, s.doing, s.mood, s.where, s.busy, s.what, s.moodWord]);
  if (key === personaSent) return; personaSent = key;
  publish({ type:'persona', v:1, state: { name: s.name, presence: s.presence, doing: s.doing, mood: s.mood, moodAt: s.moodAt, lastAt: s.lastAt, where: s.where, busy: s.busy, what: s.what, since: s.since, moodWord: s.moodWord } });
  emit('persona', s);
}





let channel = { postMessage(){} };
const bridge = { ws:null, url:'', timer:null, status:'', drivers:[] };
function bridgeStatus(s, drivers){ bridge.status = s; if (drivers) bridge.drivers = drivers; emit('bridge', { status:s, drivers: bridge.drivers }); }
function bridgeConnect(url){
  bridge.url = url; if (bridge.ws) { try { bridge.ws.close(); } catch {} bridge.ws = null; }
  clearTimeout(bridge.timer); if (!url) { bridgeStatus('off'); return; }
  bridgeStatus('connecting');
  try {
    const ws = env.socket ? env.socket(url) : new WebSocket(url); bridge.ws = ws;
    ws.onopen = () => bridgeStatus('on');
    ws.onmessage = e => { try { const a = JSON.parse(e.data); if (a.type === 'ack') bridgeStatus('on', a.drivers || []); else onBodyEvent(a); } catch {} };
    ws.onclose = () => { if (bridge.url === url) { bridgeStatus('retry'); bridge.timer = setTimeout(() => bridgeConnect(url), 5000); } };
    ws.onerror = () => {};
  } catch(e){ bridgeStatus('bad'); }
}
function publish(ev){ channel.postMessage(ev); if (bridge.ws && bridge.ws.readyState === 1) { try { bridge.ws.send(JSON.stringify(ev)); } catch {} } }
let phase = 'idle';



const phases = new Map();
function setPhase(p, who){
  if (who && who.id) phases.set(String(who.id), p);
  if (who && typeof who.live === 'function' && !who.live()) return;
  phase = p; publish({ type:'state', phase:p }); emit('phase', p); updatePresence();
}
const phaseOf = id => phases.get(String(id == null ? (core.currentId || '') : id)) || 'idle';






const PRESENCE = ['here', 'asleep', 'busy'];
let presenceSet = '', presenceNow = '', quiet = [0, 7], dayPlan = null;


function setDayPlan(fn){ dayPlan = typeof fn === 'function' ? fn : null; updatePresence(); }


function presence(o){
  if (PRESENCE.includes(presenceSet)) return presenceSet;
  if (!(o && o.own) && (phase === 'thinking' || phase === 'speaking')) return 'busy';
  
  
  
  
  const st = dayStatus(now()), held = st && st.presence ? (st.presence === 'asleep' || st.presence === 'busy') : inQuietHours(now());
  
  
  const born = store.seeded ? (store.importedAt || 0) + 60 * 1000 : 0;
  let lastMsg = null;
  for (let i = store.msgs.length - 1; i >= 0; i--){ if (held && store.msgs[i].is_user) continue; lastMsg = msgDate(store.msgs[i]); break; }
  if (lastMsg && lastMsg.getTime() <= born) lastMsg = null;
  
  
  const last = Math.max(lastMsg ? lastMsg.getTime() : 0, store.seeded ? 0 : store.importedAt || 0) || null;
  if (last && now() - last < 30 * 60 * 1000 && now() - last >= 0) return 'here';
  
  if (st && st.presence) return st.presence;
  return inQuietHours(now()) ? 'asleep' : 'here';
}
function inQuietHours(d){ const h = new Date(d).getHours(); return quiet[0] <= quiet[1] ? h >= quiet[0] && h < quiet[1] : h >= quiet[0] || h < quiet[1]; }


function wakeAt(t){
  const ms = t == null ? now().getTime() : +t, step = 10 * 60 * 1000;
  for (let c = ms + step; c <= ms + 24 * 3600 * 1000; c += step){
    const st = dayStatus(new Date(c));
    if (st && st.presence) { if (st.presence !== 'asleep') return c; continue; }
    if (!inQuietHours(c)) return c;
  }
  return null;
}
function updatePresence(){ const p = presence(); if (p !== presenceNow){ presenceNow = p; publish({ type:'presence', state:p, from:'phone' }); emit('presence', p); } if (store.name) publishPersona(); }
function setPresence(state){ presenceSet = PRESENCE.includes(state) ? state : ''; updatePresence(); }
function onBodyEvent(ev){ if (ev && ev.type === 'presence' && ev.from !== 'phone') setPresence(ev.state); }
function onChannel(e){ onBodyEvent(e && e.data); }

function openChannel(c){
  if (channel.removeEventListener) channel.removeEventListener('message', onChannel);
  channel = c || (typeof BroadcastChannel === 'function' ? new BroadcastChannel('modu-body') : { postMessage(){} });
  if (channel.addEventListener) channel.addEventListener('message', onChannel);
  if (typeof channel.unref === 'function') channel.unref();
}
openChannel(env.channel);

core.ticker.on(updatePresence);



async function setBodyModel(file){ await kvSet('vrm', file ? { name:file.name, blob:file } : null); emit('bodymodel', file ? file.name : ''); }
async function bodyModel(){ try { const v = await kvGet('vrm'); return v && v.blob ? v : null; } catch { return null; } }

Object.assign(core, { openChannel, personaState, publishPersona, bridge, bridgeConnect, publish, setPhase, phaseOf, PRESENCE, dayStatus,
  setDayPlan, presence, updatePresence, wakeAt, setPresence, setBodyModel, bodyModel });
})(globalThis[Symbol.for('modu.core')]);
