// app/core/scene.js: 线下, the switch in the chat: while it is on, her turns with him are a scene in person (where: 'scene').
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). It comes after api.js and is built on ModuCore's public face only (store, on, currentId,
// records, logs, now, chatCardKind, chatOf, door, send); it adds the one member `scene` to the public face, and only when there is none (a
// core of one's own may bring its own, or none). The core itself never reads it: send() takes where and again as options.
//
// The switch in the chat ships first. Same log, two views: a 线下
// turn lives in the same thread as texting, marked `scene` (extra.modu_where, logs.js). While the switch is on, scene.send()
// (the chat's send) marks her message and his answer `scene`, his prompt takes the preset's scene part (context.js), and the screen draws his
// turn as prose. Leaving it owes him one hidden "you are texting again" line, spent in his next chat prompt, once.
//
// The switch's state is his: one record in his folder, scene/state.json = { on, owed } (header §25, writer 'her'), so
// turning it on for one companion never turns it on for another (no write may land in
// whoever is open). Every write is made through records bound to the companion it is for, taken when the call is made.
(function(M){
'use strict';
if (!M || M.scene) return;
const listeners = new Set(), emit = (ev, d) => { for (const f of listeners) { try { f(ev, d); } catch(e){ console.error(e); } } };

const TYPE = 'scene', ID = 'state', WHERE = 'scene';
const known = new Map();   // contact id → { on, owed }: what his record says (read when he is opened, kept on every write)
const ver = new Map();     // contact id → writes made since the read began (a read that lands after a write never undoes it)
let reading = Promise.resolve();
const idOf = c => String(c && c.id != null ? c.id : (M.currentId || ''));
const state = id => known.get(id) || { on: false, owed: false };

async function readFor(id, R){
  const v0 = ver.get(id) || 0;
  let r = null; try { r = await R.get(TYPE, ID); } catch { r = null; }
  if ((ver.get(id) || 0) !== v0) return;   // she flipped it while the read was on its way: her flip stands
  known.set(id, { on: !!(r && r.on), owed: !!(r && r.owed) });
}
M.on(ev => { if (ev === 'loaded'){ const id = M.currentId || '', R = bound(); reading = readFor(id, R).catch(() => {}); } });

// a core that has no logs or no records.bound (a remote core's adapter, ADOPTION case 2): the mark read as stored, and the
// records as they are (the remote core owns his folder there)
// a member a core may not have is looked for with `in`, never read (a remote adapter counts a read of one it lacks)
const has = k => { try { return k in M; } catch { return false; } };
const isScene = m => has('logs') && M.logs ? M.logs.where(m) === WHERE : !!(m && m.extra && m.extra.modu_where === WHERE);
const bound = () => typeof M.records.bound === 'function' ? M.records.bound() : M.records;
const stamp = () => (has('now') && typeof M.now === 'function' ? M.now() : new Date()).getTime();
// the last message of his chat (chat cards left out) is a scene message: leaving 线下 then owes him the line
function lastIsScene(msgs){
  for (let i = (msgs || []).length - 1; i >= 0; i--){
    const m = msgs[i]; if (!m || m.is_system || (has('chatCardKind') && M.chatCardKind && M.chatCardKind(m))) continue;
    return isScene(m);
  }
  return false;
}
// one write of his record, in his own folder (R: records bound when the call was made)
async function write(id, R, s){
  ver.set(id, (ver.get(id) || 0) + 1);
  await R.commit(TYPE, { id: ID, v: 1, on: !!s.on, owed: !!s.owed, at: stamp() }, { writer: 'her', app: 'scene' });
}

// the line went into a prompt of his that was answered: spent, in his folder (his bound records), whoever is open now
async function spend(chat, id){
  const s = state(id); if (!s.owed) return false;
  const R = chat && chat.records ? chat.records : bound(), now = { on: s.on, owed: false };
  known.set(id, now);
  try { await write(id, R, now); } catch(e){ if (!(e && e.code === 'moved')) known.set(id, s); throw e; }
  return true;
}

// one send, called in the same tick as his context was bound (send binds it on its first line)
const carrying = new Set();   // ids whose owed line is on its way in a send now
function sendNow(chat, id, text, settings, opts){
  const s = state(id), named = opts.where !== undefined || !!opts.call;
  const where = named ? opts.where : s.on ? WHERE : undefined;
  const take = !named && where !== WHERE && !opts.later && s.owed && !carrying.has(id);
  let carried = false;
  if (take) carrying.add(id);
  const o = Object.assign({}, opts, where !== undefined ? { where } : {}, take ? { again: () => { carried = true; } } : {});
  return M.send(text, settings, o).then(async his => {
    if (carried) await spend(chat, id).catch(e => console.error(e));
    return his;
  }).finally(() => { if (take) carrying.delete(id); });
}

const scene = {
  WHERE,
  // the switch for a companion (default: the one open now), as his record says → boolean, at once
  is(id){ return state(id == null ? (M.currentId || '') : String(id)).on; },
  // he is owed the "you are texting again" line (the switch was turned off after a scene turn, and no chat prompt has carried it yet)
  owed(id){ return state(id == null ? (M.currentId || '') : String(id)).owed; },
  // his record has been read since he was opened (or written since)
  known(id){ return known.has(id == null ? (M.currentId || '') : String(id)); },
  // settles when the open companion's record has been read
  ready(){ return reading; },
  // set(on) for the companion open now → Promise<{ on, owed }>. On: owed is cleared (back in a scene). Off, from on, with his
  // chat's last message a scene one: he is owed the line. Kept at once (a message sent the next moment is marked by it) and
  // written into his folder; a write that fails puts it back and throws (code 'moved': he is no longer in her contacts).
  async set(on){
    const id = M.currentId || '', R = bound(), was = state(id), want = !!on;
    if (!id && !M.store.name) throw new Error('scene: nobody is open');
    if (was.on === want) return Object.assign({}, was);
    const now = { on: want, owed: want ? false : (was.owed || lastIsScene(M.store.msgs)) };
    known.set(id, now);
    try { await write(id, R, now); }
    catch(e){ known.set(id, was); throw e; }
    emit('scene', { id, on: now.on, owed: now.owed });   // scene.on(f): the switch changed
    return Object.assign({}, now);
  },
  // her chat turn through the switch: the core's send, with his switch read for HIM. → his message, as send gives it (throws as
  // send throws). His bound context (chatOf) is taken first, before anything is awaited. When his record is read already (the
  // usual case), send is called in that same tick, so send binds the same companion. When it is not (the first send right
  // after an open), his own record is read through his bound records first; if she has opened someone else meanwhile, nothing
  // is sent and it throws code 'moved' (her words stay with the screen), never into whoever is open.
  //   switch on, no where named, not a call: where 'scene' (her message and his answer marked, the preset's scene part)
  //   switch off and the line owed, no where named, not a call, he is awake: again, one hidden line in his prompt. send calls
  //   back only when a prompt built for him carried it and he answered; then it is spent in his folder, whoever is open by then.
  //   One send at a time carries it: a second one while the first is on its way does not (a failed one leaves it owed)
  // A where she names (a game, a call) always wins, and such a turn neither takes nor spends the line.
  send(text, settings, opts = {}){
    const chat = has('chatOf') && M.chatOf ? M.chatOf() : null, id = idOf(chat);
    if (known.has(id)) return sendNow(chat, id, text, settings, opts);
    const R = chat && chat.records ? chat.records : bound();
    return readFor(id, R).catch(() => {}).then(() => {
      if (chat && typeof chat.live === 'function' && !chat.live()){ const e = new Error('scene: she opened someone else before this was sent'); e.code = 'moved'; throw e; }
      return sendNow(chat, id, text, settings, opts);
    });
  },
  // a message of 线下 (where: 'scene')
  isScene,
  // his scene turn as the screen draws it: paragraphs, one per line of prose he wrote (no bubble splitting; his *actions*
  // stay inside the paragraph they are in)
  paragraphs(text){ return String(text == null ? '' : text).split(/\r?\n/).map(l => l.trim()).filter(Boolean); },
  // f('scene', { id, on, owed }) after the switch changed → off()
  on(f){ listeners.add(f); return () => listeners.delete(f); },
};

M.scene = Object.freeze(scene);
})(globalThis.ModuCore);
