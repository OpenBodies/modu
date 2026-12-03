// app/core/store.js: the store: the companion currently loaded, his folder (read, written back), the bundled samples.
// One of the core's files, loaded in the order of app/core/index.json; app/core.js is all of them joined
// (one after the other, byte for byte). A name from another core file is `core.name` (or taken at the top).
(function(core){
'use strict';
const { emit, store, hostFetch, markUntimely, now, writeFile, readText, readBlob, VDir, readMemory, slug, memoryBody, MEMORY_FORMAT,
  parseChat, stageImport, storageError, readError, readKept, kvGet } = core;

// The store folder's files.
function buildStoreFiles(st){
  const name = st.name || 'companion';
  const files = {};
  if (st.card) files['card.json'] = JSON.stringify({ store:'modu-xiaoshouji-card/0.1', data: st.card, source: st.cardSource }, null, 2);
  // the opening she picked in 搬家 (st.opening): his first message, in a chat of its own; the card keeps every opening
  const msgs = st.msgs.length ? st.msgs : openingMsgs(st);
  if (msgs.length){
    const meta = Object.assign({ user_name:'You', character_name:name, create_date: Date.now() }, st.meta || {});
    files['chat.jsonl'] = [JSON.stringify(meta), ...msgs.map(x => JSON.stringify(x))].join('\n') + '\n';
  }
  files['memory/README.md'] = `# memory/\n\n${name} 的记忆放这里，一条一个 Markdown 文件，开头一小段 front matter。\n导入时带来的记忆（md / txt、世界书、酒馆的总结）也放在这里；其余的从 chat.jsonl 里整理出来。\n`;
  (st.memory || []).forEach((it, i) => { files[`memory/${it.date}-${it.kind}-${slug(it.text)}-${i}.md`] = memoryBody(it); });
  // a card folder's own files, beside the card as they came; his pronoun as a note, never in the card
  const folder = st.folder && st.folder.files ? st.folder.files : {};
  for (const [n, text] of Object.entries(folder)) if (!files[n]) files[n] = text;
  // her own pronouns.json from the folder stays hers, byte for byte; a pronoun her params give needs no note
  if (st.pronoun && st.pronoun.pronouns && st.pronoun.note !== false && !(st.pronoun.from === 'folder' && folder[PRONOUNS_NOTE])) files[PRONOUNS_NOTE] = JSON.stringify({ v: 1, pronouns: st.pronoun.pronouns, writer: 'import', rev: 1, at: st.importedAt || now().getTime() }, null, 2);
  files['manifest.json'] = JSON.stringify({
    store: STORE_FORMAT, name, imported_from: st.persona ? `made in Modu (人设文件 ${st.persona.from})` : st.made || st.source === 'Modu' ? 'made in Modu (新建一个)' : st.source === '酒馆' ? 'SillyTavern files' : st.caiApp ? 'c.ai export (c.ai app)' : 'c.ai export (cai tools)',
    imported_at: new Date(st.importedAt || now().getTime()).toISOString(), imported_msgs: st.msgs.length, files: Object.keys(files).concat(st.image ? ['card.png'] : []), records: {}, memory_format: MEMORY_FORMAT,
    card_folder: st.folder && st.folder.list && Object.keys(st.folder.list).length ? st.folder.list : undefined,
    seeded: st.seeded ? true : undefined,   // the default companion a fresh install put here (firstRun), not one she brought
    note: 'Modu 小手机'
  }, null, 2);
  return files;
}
// st.opening = { i, text } (stageImport's pick.opening, never 0): the message he starts with, marked extra.modu_opening = i
function openingMsgs(st){
  const o = st && !st.msgs.length && st.card && st.opening;
  if (!o || !Number.isInteger(o.i) || o.i < 1 || typeof o.text !== 'string' || !o.text.trim()) return [];
  return [{ name: st.name || 'TA', is_user: false, is_name: true, send_date: st.importedAt || now().getTime(), mes: o.text, extra: { modu_opening: o.i } }];
}
// Save a staged import into a folder named after him inside `root`, then load it. A second
// companion with the same name gets "name-2" so nobody is overwritten.
// The folder's name is safe on every system (a real folder on Windows / macOS, and the in-browser one,
// where a "/" made a folder inside a folder); store.name stays the card's own name.
function folderName(s){
  let n = String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, '_').replace(/^[\s.]+|[\s.]+$/g, '');
  n = Array.from(n).slice(0, 60).join('').replace(/[\s.]+$/, '') || 'TA';
  return /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(n) ? '_' + n : n;
}
// A save is never half there. A folder being saved holds SAVING ({ v, writer, state, at });
// in the in-browser folder a small companion goes in ONE write (VDir.writeFolder), state 'saved', so a closed tab leaves
// all of him or nothing; a big one goes there in pieces, and in a real folder (and a host's storage that cannot write many
// at once) file by file: it says 'saving' first, then the files, then 'saved'. loadFromDir takes the note away once he is in her contacts. At boot, loadContacts
// gives back a 'saved' folder that never reached her contacts and clears a 'saving' one (recoverSaves, contacts.js);
// in a real folder the next save of that name clears it (freeName), and 打开已有的文件夹 says it was not finished.
const SAVING = '.modu-saving.json';
async function savingNote(dir, read = readText){
  const t = await read(dir, SAVING); if (t === null) return null;
  try { const j = JSON.parse(t); if (j && typeof j === 'object') return j; } catch {}
  return { state:'saving' };   // cut short while it was written: not finished
}
async function writeFolder(root, name, files){
  const note = state => JSON.stringify({ v: 1, writer: 'modu', state, at: now().getTime() });
  let one = null;
  // a save the browser keeps aborting (tried again already) for any reason but a full phone goes again file by file,
  // between the save notes: slower, still put right after a closed tab, and it names the file that would not go in
  try { one = root.writeFolder ? await root.writeFolder(name, Object.assign({ [SAVING]: note('saved') }, files), { saving: { file: SAVING, text: note('saving') } }) : null; }
  catch(e){ if (storageError(e).code === 'storage-full') throw e; console.error('one write refused, file by file:', e); await dropFolder(root, name); }
  if (one) return one;
  const dir = await root.getDirectoryHandle(name, { create:true });
  await writeFile(dir, SAVING, note('saving'));
  for (const [p, c] of Object.entries(files)){
    try { await writeFile(dir, p, c); }
    catch(e){ try { e.file = p; e.size = new Blob([c]).size; } catch {} throw e; }
  }
  await writeFile(dir, SAVING, note('saved'));
  return dir;
}
async function dropFolder(root, name){ try { await root.removeEntry(name, { recursive:true }); } catch {} }
// one save at a time across her tabs (a closed tab lets go by itself); recoverSaves only looks when nobody is saving
function saveLock(fn, o = {}){
  const L = typeof navigator !== 'undefined' && navigator.locks;
  if (!L || !L.request) return fn(true);
  return L.request('modu-save', o.ifAvailable ? { ifAvailable: true } : {}, lock => fn(!!lock));
}
// An existing folder is never taken over (it may be hers); an empty one is used, and one an unfinished save of ours
// left is cleared and used
async function freeName(root, name){
  for (let i = 1; ; i++){
    const n = i === 1 ? name : `${name}-${i}`;
    let d; try { d = await root.getDirectoryHandle(n); } catch { return n; }
    const note = await savingNote(d);
    if (note && note.state !== 'saved'){ await dropFolder(root, n); return n; }
    let empty = true; try { for await (const x of d.entries()){ void x; empty = false; break; } } catch { empty = false; }
    if (empty) return n;
  }
}
// opts.remove = [{ id }]: companions she said yes to losing (替换's old one), gone once he is safely in. Kept in her kv
// ('removeAfter') BEFORE the save, done after it, and finished at the next start (finishRemovals) when a reload cut in
// between; nothing is removed unless the new companion is in, whole. An entry with ifUnused is a guess, not her yes: it
// removes nobody, so no caller can take a companion away quietly through a save.
async function saveImport(st, root, opts = {}){
  const remove = ((opts && opts.remove) || []).filter(x => x && x.id && !x.ifUnused).map(x => ({ id: String(x.id) }));
  if (!remove.length) return saveInto(st, root, false);
  await core.planRemoval(st.name || 'companion', remove);
  let dir;
  try { dir = await saveInto(st, root, false); }
  catch(e){ await core.planRemoval(null); throw e; }
  await core.finishRemovals();
  return dir;
}
// core-only (firstRun, which already holds the save lock); never on ModuCore, so a host cannot skip the lock
function saveImportLocked(st, root){ return saveInto(st, root, true); }
async function saveInto(st, root, locked){
  const files = buildStoreFiles(st);
  if (st.image) files['card.png'] = await st.image.arrayBuffer();
  // she may open someone else while a big save runs; then he is only added to her contacts and she
  // stays where she is (he opens from 聊天). The companion open at the start is the one that may be switched away from.
  // the in-browser folder: before anything of his is written, the storage must answer at all (core storageReady). A save
  // that cannot start says so with nothing written; once it has started it is waited for, however slow (nothing guesses)
  if (root instanceof VDir && core.storageReady) await core.storageReady();
  const was = core.currentId, wasName = store.name;
  let stayed = true;
  const dir = await (locked ? f => f(true) : saveLock)(async () => {
    const name = await freeName(root, folderName(st.name));
    let dir;
    try { dir = await writeFolder(root, name, files); }
    catch(e){ await dropFolder(root, name); throw storageError(e, 'write'); }
    stayed = !was || !wasName || (core.currentId === was && store.name === wasName);   // nobody was open: he opens
    // what we just wrote cannot be read back (another tab's start removed it, on a phone with no Web Locks):
    // the save was cut off, said as that (never "no companion in this folder"), and what is left of it goes
    try { if (stayed) await loadFromDir(dir); else await listOnly(dir, st); }
    catch(e){ await dropFolder(root, name); throw storageError(Object.assign(new DOMException('the folder was taken away while it was saved', 'AbortError'), { cause: e }), 'read-back'); }
    return dir;
  });
  // her own companion in the in-browser folder: ask the browser to keep it (Safari's 7 days, Android's clean-up)
  if (dir instanceof VDir && core.storage().kind === 'memory') emit('storage', { persisted: false, where: 'memory' });
  else if (dir instanceof VDir && !st.seeded && !st.sample) keepStorage().then(persisted => emit('storage', { persisted }), () => {});
  if (stayed) await queueImported(st);   // the memory job works on the open companion: not when she is with someone else
  return dir;
}
// a saved folder put in her contacts without opening him (the open companion stays), then the save note goes
async function listOnly(dir, st){
  const where = dir instanceof VDir ? { where:'phone', vpath: dir.path } : { where:'folder', dir };
  const ok = await core.addContact(where, st.name || dir.name);
  if (ok){ try { await dir.removeEntry(SAVING); } catch {} }
}
// → true when the browser keeps this site's storage until she clears it (asks once if not yet); null when it cannot say
async function keepStorage(){
  const s = typeof navigator !== 'undefined' && navigator.storage;
  if (!s || !s.persist) return null;
  try { return (s.persisted && await s.persisted()) || !!(await s.persist()); } catch { return false; }
}
// A chat she brought (with some of her own words) is queued for the memory job, so she never has to find 整理记忆
async function queueImported(st){
  if (st.sample || !core.queueImportMemory || !(st.msgs || []).some(m => m && m.is_user)) return;
  try { await core.queueImportMemory(st.msgs.length); } catch(e){ console.error(e); }
}
// Load a staged import without a folder (browsers with no folder access, and the demo).
function loadStaged(st){
  core.stash(); resetStore();
  store.card = st.card; store.cardSource = st.cardSource; store.meta = st.meta || {}; store.msgs = st.msgs.length ? st.msgs.slice() : openingMsgs(st);
  store.name = st.name || 'TA'; store.source = st.source; store.writable = false; store.importedAt = st.importedAt || 0; store.seeded = !!st.seeded;
  store.avatarURL = st.image ? URL.createObjectURL(st.image) : '';
  store.memory = (st.memory || []).map((it, i) => Object.assign({ file:`${it.date}-${it.kind}-${i}.md` }, it));
  // what came beside the card, his params and the pronoun note, held for the visit
  store.cardFolder = st.folder && st.folder.list && Object.keys(st.folder.list).length ? st.folder.list : null;
  core.folderData = st.folder ? Object.assign({}, st.folder.data) : null;
  store.params = st.params || null;
  store.pronounNote = st.pronoun && st.pronoun.pronouns && st.pronoun.note !== false ? { v: 1, pronouns: st.pronoun.pronouns, writer: 'import', rev: 1, at: st.importedAt || now().getTime() } : null;
  if (st.pronoun && st.pronoun.from === 'folder'){ try { store.pronounNote = JSON.parse(st.folder.files[PRONOUNS_NOTE]); } catch {} }
  afterLoad();   // a demo kept in memory: its id is still set by register
  const r = core.register({ where:'demo' });
  Promise.resolve(r).then(() => queueImported(st));
  return r;
}
// 人称: 'he/him' | 'she/her' | 'they/them'. Nothing in Modu edits a card, so it is
// kept in a note beside the card, pronouns.json = { v, pronouns, writer, rev, at }, never in card.json. A
// pronoun already inside an older card.json is still read (pronouns(), below).
const PRONOUNS_NOTE = 'pronouns.json';
// A pronouns.json the card folder brought is the author's (manifest card_folder.pronoun =
// { file: 'pronouns.json' }). Before anything writes hers over it (setPronouns; a pronouns.json she adds later, cards.js), the
// author's bytes are kept once as pronouns.card.json and card_folder.pronoun.file says so; hers is then pronouns.json, which
// every reader reads. Old folders with no card_folder.pronoun are left as they are. list: card_folder (changed in place)
// → true when the copy was made now (the caller writes the manifest and lists the file).
const PRONOUNS_CARD = 'pronouns.card.json';
async function keepCardPronoun(dir, list){
  const own = list && list.pronoun;
  if (!own || own.file !== PRONOUNS_NOTE || own.by === 'her') return false;
  const b = await readBlob(dir, PRONOUNS_NOTE); if (!b) return false;
  await writeFile(dir, PRONOUNS_CARD, await b.arrayBuffer());
  list.pronoun = Object.assign({}, own, { file: PRONOUNS_CARD });
  return true;
}
async function setPronouns(p, o = {}){
  const was = store.pronounNote || null;
  const note = store.pronounNote = { v: 1, pronouns: String(p || ''), writer: String(o.writer || 'her'), rev: (was ? Number(was.rev) || 0 : 0) + 1, at: now().getTime() };
  // His folder, taken now: the reads and writes below stay in it whoever is open when they land (deleted: none)
  const H = companionOf(), dir = store.dir;
  if (store.writable){
    let man = null; try { man = JSON.parse(await readText(dir, 'manifest.json') || 'null'); } catch {}
    if (H.gone()) return;
    if (man && man.card_folder && await keepCardPronoun(dir, man.card_folder)){
      man.files = [...new Set([].concat(man.files || [], [PRONOUNS_CARD]))]; if (H.live()) store.cardFolder = man.card_folder;
      await writeFile(dir, 'manifest.json', JSON.stringify(man, null, 2));
    }
    if (H.gone()) return;
    await writeFile(dir, PRONOUNS_NOTE, JSON.stringify(note, null, 2));
  }
  if (!H.live()) return;
  emit('pronouns', p);
}

// --- Store: read a folder ------------------------------------------------------------------
function resetStore(){
  core.folderData = null;
  Object.assign(store, { dir:null, name:'', card:null, cardSource:null, meta:{}, msgs:[], memory:[], writable:false, avatarURL:'', source:'', folderName:'', importedAt:0, seeded:false, pronounNote:null, cardFolder:null, params:null });
}
// Everything is read and checked first; the open companion is left as he was until then. A file that is there and would
// not read stops it (err.code 'storage-read'): he never opens as a name with no card, answering as a bare model.
// o.seq (openContact's own): a later open asked for meanwhile supersedes this one (code 'superseded'), so a quick A, B, A ends on A
async function loadFromDir(dir, o = {}){
  let note, cardJ, chatRaw, man;
  const k0 = awayKey(dir); let seen = awayCount.get(k0) || 0;   // His chat written away while it is read here: read again below
  try { note = await savingNote(dir, readKept); cardJ = await readKept(dir, 'card.json'); chatRaw = await readKept(dir, 'chat.jsonl'); man = await readKept(dir, 'manifest.json'); }
  catch(e){ throw readError(e); }
  if (note && note.state !== 'saved') throw Object.assign(new Error('这个文件夹没有搬完（上次被打断了），请重新搬家'), { code: 'unfinished' });
  // an empty chat.jsonl counts as no file
  const chatT = chatRaw && chatRaw.trim() ? chatRaw : null;
  if (!cardJ && !chatT) throw Object.assign(new Error('这个文件夹里没有角色'), { code: 'no-companion' });
  let cj = null;
  if (cardJ){ try { cj = JSON.parse(cardJ); } catch {} if (!cj || typeof cj !== 'object') throw Object.assign(new Error('这个文件夹里的角色卡坏了，打不开'), { code: 'broken-card' }); }
  let c; try { c = chatT ? parseChat(chatT) : { meta:{}, msgs:[] }; } catch { throw Object.assign(new Error('这个文件夹里的聊天记录坏了，打不开'), { code: 'broken-chat' }); }
  let mj = null; try { mj = JSON.parse(man); } catch {}
  // his manifest says a card was saved and it is not here: a chat with nobody behind it. Refused, his chat left as it is
  if (!cardJ && mj && Array.isArray(mj.files) && mj.files.includes('card.json')) throw Object.assign(new Error('角色卡不见了，打不开。聊天记录还在，可以从备份恢复，或者重新导入角色卡'), { code: 'card-missing' });
  // when he moved in. Imported messages dated after that moment are shown undated (a folder
  // from before imported_msgs: every message dated after now); and his move-in counts as a moment they
  // were together, so he is not 睡着了 in the middle of it.
  const at = mj && Date.parse(mj.imported_at), importedAt = at && !isNaN(at) ? at : 0;
  if (mj && Number.isInteger(mj.imported_msgs) && importedAt) markUntimely(c.msgs, importedAt, mj.imported_msgs);
  else markUntimely(c.msgs, now().getTime());
  const av = (await readBlob(dir, 'avatar.png')) || (await readBlob(dir, 'card.png'));
  const memory = await readMemory(dir);
  let pronounNote = null; try { const n = JSON.parse(await readText(dir, PRONOUNS_NOTE) || 'null'); pronounNote = n && typeof n === 'object' && n.pronouns ? n : null; } catch {}
  const where = dir instanceof VDir ? { where:'phone', vpath: dir.path } : { where:'folder', dir };
  const id = await contactIdFor(where);
  // A prompt of the companion open now that is being built is let finish first (the lease; bounded)
  if (held(core.currentId)) await holdsDone(core.currentId);
  if (o.seq != null && o.seq !== openSeq.n && openSeq.id !== o.id) throw Object.assign(new Error('another companion was opened meanwhile'), { code: 'superseded' });
  // an answer of his written into his chat.jsonl away since it was read above: read again, so the list kept on screen has it
  for (let i = 0; i < 3 && (awayCount.get(k0) || 0) !== seen; i++){
    seen = awayCount.get(k0) || 0;
    let again = null; try { again = await readKept(dir, 'chat.jsonl'); } catch(e){ throw readError(e); }
    if (again && again.trim()){ try { const c2 = parseChat(again); if (mj && Number.isInteger(mj.imported_msgs) && importedAt) markUntimely(c2.msgs, importedAt, mj.imported_msgs); else markUntimely(c2.msgs, now().getTime()); c = c2; } catch {} }
  }
  core.stash(); resetStore();
  store.dir = dir; store.writable = true; store.folderName = dir.name;
  store.card = cj ? cj.data : null; store.cardSource = cj ? cj.source : null;
  store.meta = c.meta; store.msgs = c.msgs;
  store.name = (store.card && store.card.name) || c.meta.character_name || dir.name;
  store.source = mj && /SillyTavern/i.test(mj.imported_from) ? '酒馆' : mj && /made in Modu/.test(mj.imported_from) ? 'Modu' : 'c.ai';   // 'Modu': made in 新建一个
  store.importedAt = importedAt;
  store.seeded = !!(mj && mj.seeded);   // firstRun's default companion: his arrival is not a moment they were together
  store.avatarURL = av ? URL.createObjectURL(av) : '';
  store.memory = memory; store.pronounNote = pronounNote;
  core.currentId = id;   // Whose store this is, before anyone hears 'loaded' (register below finds or adds his contact)
  afterLoad();
  await core.register(Object.assign(where, { id }));
  // the save is over once he is in her contacts (read back for the in-browser folder: a full phone may have refused them)
  if (note){
    let listed = where.where !== 'phone' || core.ephemeral;
    if (!listed){ try { listed = ((await kvGet('contacts')) || []).some(x => x.vpath === where.vpath); } catch {} }
    if (listed){ try { await dir.removeEntry(SAVING); } catch {} }
  }
}
// The bundled samples: 'char_zh' (char, the default companion in Chinese, with a sample chat and memories),
// 'char_en' (char in English, card only).
const DEMOS = { char_zh: ['char_zh.png', 'char_zh_chat.jsonl', 'char_zh_memory.md'], char_en: ['char_en.png'] };
async function loadDemo(base, who = 'char_zh'){
  const [cardName, chatName, memName] = DEMOS[who] || DEMOS.char_zh;
  const get = n => hostFetch(base + n).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); });
  const files = [new File([await get(cardName)], cardName, { type:'image/png' })];
  if (chatName) files.push(new File([await get(chatName)], chatName));
  if (memName) files.push(new File([await get(memName)], memName));
  // a bundled sample, not her import: no move-in moment, and 搬家 can say 示例
  const st = await stageImport(files); st.importedAt = 0; st.sample = true;
  return st;
}
// The id the companion being loaded has, or will have once register adds him: found as register finds him (the same
// folder, or a demo of the same name), else a new one that register then takes (where.id). Set as currentId before
// 'loaded', so currentId and the store never point at two different companions in between
const newContactId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
async function contactIdFor(where){
  for (const x of core.contacts){
    if (where.where === 'phone' && x.vpath === where.vpath) return x.id;
    if (where.where === 'folder' && x.where === 'folder' && x.dir && x.dir.isSameEntry){ try { if (await x.dir.isSameEntry(where.dir)) return x.id; } catch {} }
  }
  return newContactId();
}
function afterLoad(){
  const hello = store.card && (greetingFor(store.card, core.clock()) || store.card.first_mes);
  if (!store.msgs.length && hello)
    store.msgs.push({ name: store.name, is_user:false, is_name:true, send_date: +core.clock(), mes: hello });
  emit('loaded', store);
}
// A card's first line by the time of day: card.extensions.modu.greetings = { morning (05–11),
// noon (11–13), afternoon (13–18), evening (18–23), night (23–05) }; any one may be missing (noon falls back to afternoon).
function greetingFor(card, d){
  const g = card && card.extensions && card.extensions.modu && card.extensions.modu.greetings;
  if (!g || typeof g !== 'object') return '';
  const h = (d || new Date()).getHours(), k = h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 13 ? 'noon' : h >= 13 && h < 18 ? 'afternoon' : h >= 18 && h < 23 ? 'evening' : 'night';
  const line = g[k] || (k === 'noon' ? g.afternoon : '');
  return typeof line === 'string' ? line : '';
}

// --- Store: write back ---------------------------------------------------------------------
// opts.announce: also emit `message`, so an app's message (a 红包 card, his
// answer to it) shows in an open chat like one from send(). Without it, send() emits its own.
// ONE bound context for a companion, taken when a turn, a reach or an app's answer starts (companionOf, also as
// chatOf), and used for everything after the model's await. It holds his folder, his name, his records (records.bound),
// and the load it was taken in. live(): he is still, or again, the one open (then the ordinary paths run on the open
// store). gone(): he has been removed from her contacts (then nothing is written for him: no folder comes back).
// Away (neither): his chat.jsonl is read as it is NOW, the changed or new lines put in, every other line kept byte for
// byte (酒馆 lines as always); a companion kept in memory (a demo) gets it in his kept snapshot. His row in 聊天 takes his
// line as its last; nothing is drawn in the chat she has open (no `message` event).
// msg(m): the copy of her message m in his chat now (the same object while he is open in the same load; else found by
// who, time and words). put(m): her message's extra written onto that copy. append(m, opts): a message into his chat.
// update(pred, fn): fn on each of his messages pred takes. msgs(): his messages now (async).
const awayLocks = new Map();   // one away edit of a companion's chat at a time (two answers landing together: both kept)
// How many times each folder's chat.jsonl was written away (loadFromDir reads his chat again when it moved meanwhile)
const awayCount = new Map(), awayKey = d => d && typeof d.path === 'string' ? d.path : d;
// --- the lease: a prompt is built from the open store, so while one is being built for him the store is not
// swapped. hold() is taken when a turn or job is created and given back once its prompt is built (or it fails, or it is
// cancelled); it covers local reads only, never a model call. Each hold gives itself back after HOLD_MS, and an open waits
// at most OPEN_WAIT_MS for the holds of the companion it leaves: a stuck build can never block opening anyone.
const HOLD_MS = 2000, OPEN_WAIT_MS = 2000, holds = new Map();   // contact id → Set of holds
function takeHold(id){
  if (!id) return () => {};
  let done = false, res; const p = new Promise(r => { res = r; });
  const h = { p }, give = () => { if (done) return; done = true; clearTimeout(h.t); const s = holds.get(id); if (s){ s.delete(h); if (!s.size) holds.delete(id); } res(); };
  h.t = setTimeout(give, HOLD_MS);
  if (!holds.has(id)) holds.set(id, new Set());
  holds.get(id).add(h);
  return give;
}
const held = id => !!id && holds.has(String(id));
function holdsDone(id){
  const s = id && holds.get(String(id)); if (!s || !s.size) return Promise.resolve();
  let t; return Promise.race([Promise.all([...s].map(h => h.p)), new Promise(r => { t = setTimeout(r, OPEN_WAIT_MS); })]).finally(() => clearTimeout(t));
}
const openSeq = { n: 0 };   // openContact's count: the open asked for last wins
// Whose store this is, as a count that grows only when ANOTHER companion is loaded (his id, his folder,
// whether it is written): a reload or a restore of the same companion is not a switch; A, then B, then A again is two
let owners = 0, ownerKey = null;
core.listeners.add(ev => { if (ev !== 'loaded') return; const k = (core.currentId || '') + '|' + String(awayKey(store.dir) || '') + '|' + !!store.writable; if (k !== ownerKey){ ownerKey = k; owners++; } });
// requestMoved(o) → an Error (code 'moved', lease: true) when o.for is a handle (companionOf) that is no longer the very
// companion open since it was taken (same() false: she opened another, or he was removed); null when it still is, or when no
// `for` is passed (the caller is not bound: exactly as before). Every request that leaves for him checks it at the sink
const leaseMoved = () => Object.assign(new Error('她打开了别人，这次没有发出去'), { code: 'moved', lease: true });
function requestMoved(o){ const H = o && o.for; return H && typeof H.same === 'function' && !H.same() ? leaseMoved() : null; }
const sameMsg = a => b => !!b && !!a && b.is_user === a.is_user && b.send_date === a.send_date && b.mes === a.mes;
function companionOf(){
  const gen = core.storeGen, own = owners, id = core.currentId || '', name = store.name, writable = !!store.writable, dir = store.dir, meta = store.meta;
  const R = core.records.bound();
  const live = () => gen === core.storeGen || (!!id && id === core.currentId);
  const gone = () => !!id && !(core.contacts || []).some(c => c && c.id === id);
  // same(): no other companion loaded since (a reload of his own is not a switch; A, B, A is), and still in her contacts:
  // a prompt built now is his
  const same = () => own === owners && !gone() && (!id || id === (core.currentId || ''));
  let J = null;
  const snap = () => { const c = (core.contacts || []).find(x => x && x.id === id); return c && c.snap ? c.snap : null; };
  // away: his chat as raw lines and parsed messages; write(lines) puts it back (a changed line re-serialised, others as read)
  async function readAway(){
    if (!writable){ const s = snap(); return s ? { mem: s.msgs || (s.msgs = []) } : null; }
    let text = null; try { text = await readText(dir, 'chat.jsonl'); } catch { text = null; }
    const raw = String(text || '').split('\n').filter(l => l.trim()), head = raw.length ? raw[0] : JSON.stringify(Object.assign({ user_name:'You', character_name: name, create_date: Date.now() }, meta || {}));
    const rows = raw.slice(1).map(l => { let m = null; try { m = JSON.parse(l); } catch {} return { raw: l, m }; });
    return { head, rows };
  }
  async function writeAway(c){
    if (gone()) return false;   // removed meanwhile: never write his folder back into being
    if (c.mem) return true;     // a demo's snapshot was changed in place
    try { await writeFile(dir, 'chat.jsonl', [c.head, ...c.rows.map(r => r.raw)].join('\n') + '\n'); const k = awayKey(dir); awayCount.set(k, (awayCount.get(k) || 0) + 1); return true; }
    catch(e){ emit('error', chatUnsaved(storageError(e))); return false; }
  }
  const awayList = c => c.mem ? c.mem : c.rows.map(r => r.m).filter(Boolean);
  const one = fn => { const k = id || (dir && dir.path) || name; const p = (awayLocks.get(k) || Promise.resolve()).then(fn, fn); awayLocks.set(k, p.catch(() => {})); return p; };
  const self = {
    gen, id, name, writable, dir, records: R, live, gone, same,
    // his jobs (jobs.bound over his records): a follow-up booked for him lands in his folder whoever is open
    get jobs(){ return J || (J = core.jobs.bound(R)); },
    // the lease: → give(), called once his prompt is built (idempotent; it also gives itself back after HOLD_MS)
    hold(){ return takeHold(id); },
    async msgs(){ if (live()) return store.msgs; if (gone()) return []; const c = await readAway(); return c ? awayList(c) : []; },
    msg(m){ return live() ? (store.msgs.includes(m) ? m : store.msgs.find(sameMsg(m)) || null) : null; },
    async append(m, opts = {}){
      if (live()) return appendToChat(m, Object.assign({}, opts, { to: null }));
      if (gone()) return false;
      const ok = await one(async () => { const c = await readAway(); if (!c) return false;
        if (c.mem) c.mem.push(m); else c.rows.push({ raw: JSON.stringify(m), m });
        return writeAway(c); });
      const row = (core.contacts || []).find(x => x && x.id === id);
      if (ok && row && !m.is_user && !(core.chatCardKind && core.chatCardKind(m))){ row.last = m.mes; const d = core.msgDate(m); row.lastAt = d ? d.getTime() : Date.now(); core.saveContacts(); emit('contacts', core.contacts); }
      return ok;
    },
    async update(pred, fn){
      if (live()){ let n = 0; for (const m of store.msgs) if (pred(m)){ fn(m); n++; } if (n) await writeChat(); return n; }
      if (gone()) return 0;
      return one(async () => { const c = await readAway(); if (!c) return 0;
        let n = 0;
        if (c.mem){ for (const m of c.mem) if (pred(m)){ fn(m); n++; } return n; }
        for (const r of c.rows) if (r.m && pred(r.m)){ fn(r.m); r.raw = JSON.stringify(r.m); n++; }
        if (n) await writeAway(c);
        return n; });
    },
    async put(m){
      const same = sameMsg(m), ex = () => m.extra ? JSON.parse(JSON.stringify(m.extra)) : undefined;
      if (live()){ const c = store.msgs.includes(m) ? m : store.msgs.find(same); if (c && c !== m){ if (m.extra) c.extra = ex(); else delete c.extra; } await writeChat(); return !!c; }
      return (await self.update(same, x => { if (m.extra) x.extra = ex(); else delete x.extra; })) > 0;
    },
  };
  return Object.freeze(self);
}
const chatOf = companionOf;
const chatHere = b => !b || (typeof b.live === 'function' ? b.live() : true);
async function appendToChat(m, opts = {}){
  if (opts && opts.to && !chatHere(opts.to)) return opts.to.append(m, opts);
  store.msgs.push(m); core.updatePresence();
  const c = core.current(); if (c && !m.is_user){ core.touch(c); core.saveContacts(); emit('contacts', core.contacts); }
  await writeChat();
  if (opts && opts.announce) emit('message', m);
}
// a chat line that did not go in: the chat is still on her screen and the whole chat is written again with the next
// message, so she is told that (never the import's 再试一次: there is nothing to tap)
const chatUnsaved = e => e && e.code === 'storage-full' ? '聊天记录没存上：手机的存储空间不够了。清理一些空间后，下一条消息会把整段聊天再存一次'
  : '聊天记录这次没存上（手机的存储没有回应）。聊天还在屏幕上，下一条消息会把整段聊天再存一次；一直这样的话，请在 设置 › 问题报告 里发给我们';
async function writeChat(to){
  if (to && !chatHere(to)) return;   // away: his context writes his chat itself (companionOf)
  if (!store.writable) return;
  try {
    const meta = Object.assign({ user_name:'You', character_name: store.name, create_date: Date.now() }, store.meta || {});
    await writeFile(store.dir, 'chat.jsonl', [JSON.stringify(meta), ...store.msgs.map(x => JSON.stringify(x))].join('\n') + '\n');
  } catch(e){ emit('error', chatUnsaved(storageError(e))); }
}
// His folder and his contact row are taken when she sets it; she may open someone else while it is written
async function setAvatar(file){
  const H = companionOf(), dir = store.dir, writable = store.writable, c = core.current();
  if (writable){ const bytes = await file.arrayBuffer(); if (H.gone()) return; await writeFile(dir, 'avatar.png', bytes); }
  if (H.live()){ if (store.avatarURL && store.avatarURL.startsWith('blob:')) URL.revokeObjectURL(store.avatarURL); store.avatarURL = URL.createObjectURL(file); emit('avatar', store.avatarURL); }
  if (c){ c.avatar = await core.thumb(H.live() ? store.avatarURL : URL.createObjectURL(file)); if (!H.gone()){ await core.saveContacts(); emit('contacts', core.contacts); } }
}

// --- Records: one folder per record type, one JSON file per record ------------------------------
// A new kind of thing (a diary entry, a
// transfer, a moment) never goes into chat.jsonl: it is <type>/<id>.json in his folder, and the type is
// listed in manifest.json `records` (store 0.2). Old folders with no version and no `records` still
// load; the field is added the first time a record is written. With no folder (demo), records live in
// memory for the visit, one set per contact. Unknown types in a folder are never touched.
const STORE_FORMAT = 'modu-xiaoshouji-store/0.2';

// --- Persona assembly --------------------------------------------------------------------
// Order borrowed from 酒馆's chat-completion defaults: system prompt (card or a plain default),
// description, personality, scenario, example dialogue; then the recent history. Works with no card.
// His pronoun, first found: the note beside the card (she chose it, or the import asked), his params
// (character.pronouns, a card set's own), the card's own extensions.modu.pronouns (an older card.json, or a card
// that names it), then the default from setDefaults.
function pronouns(){
  const pf = core.paramsFile ? core.paramsFile() : null;
  const p = (store.pronounNote && store.pronounNote.pronouns) || (pf && pf.character && pf.character.pronouns) ||
    store.card && store.card.extensions && store.card.extensions.modu && store.card.extensions.modu.pronouns || core.defaults.pronouns || '';
  return { raw:p, en: /^she/i.test(p) ? 'she/her' : /^he/i.test(p) ? 'he/him' : 'they/them', zh: /^she/i.test(p) ? '她' : /^he/i.test(p) ? '他' : 'TA' };
}

Object.assign(core, { buildStoreFiles, saveImport, saveImportLocked, folderName, SAVING, savingNote, saveLock, keepStorage, loadStaged, setPronouns, resetStore, loadFromDir, loadDemo,
  greetingFor, appendToChat, writeChat, chatOf, companionOf, chatHere, openSeq, requestMoved, held, holdsDone, HOLD_MS, OPEN_WAIT_MS, sameMsg, setAvatar, STORE_FORMAT, pronouns, PRONOUNS_NOTE, PRONOUNS_CARD, keepCardPronoun });
})(globalThis[Symbol.for('modu.core')]);
