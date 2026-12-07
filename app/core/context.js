


(function(core){
'use strict';
const { store, fit, clip, msgDate, isoDay, band, clockIn, gapWords, now, cardLore, loreEntries, loreSelect, loreWhen, lunarDate, solarTerm, EMOTIONS, splitBubbles,
  chatStops, dropNames, pronouns, lifeKey, lifeLines, eventLines, knownLines, personaState, activityLines, chatCardKind } = core;

const EMOTION_RULE = `After your reply, on its own last line, write how you feel as exactly one tag: [emotion: X], where X is one of ${EMOTIONS.join(', ')}. The app reads the tag and shows it as a sticker; the user never sees the tag itself.`;




const INNER_RULE = (her = herPronouns(), alone = false) => `You may add, after your reply and before the emotion tag, one line [心声: …]: what you think but do not say, 10 to 40 characters, first person, in the language of your reply.${alone ? ` In it the user is ${her.zh} / ${her.en.split('/')[0]}, never ${her.not}.` : ''} The user sees it only if ${her.subj} tap${her.s}.`;



function herPronouns(settings){
  const p = String((settings && settings.userPronouns) || (core.herProfile && core.herProfile().pronouns) || 'she/her');
  
  return /^he\//i.test(p) ? { en:'he/him', zh:'他', not:'她 / she', subj:'he', obj:'him', poss:'his', own:'his', s:'s' }
    : /^they\//i.test(p) ? { en:'they/them', zh:'TA', not:'他 / 她 / he / she', subj:'they', obj:'them', poss:'their', own:'theirs', s:'' }
    : { en:'she/her', zh:'她', not:'他 / he', subj:'she', obj:'her', poss:'her', own:'hers', s:'s' };
}



const LANG_NAME = { en: 'English', other: 'the language this chat is written in' };
function chatLanguage(msgs){
  const t = (msgs || []).slice(-12).map(m => String((m && m.mes) || '').replace(/\*[^*\n]*\*/g, ' ')).join('\n');
  const han = (t.match(/[一-鿿]/g) || []).length, lat = (t.match(/[A-Za-z]/g) || []).length;
  if (han + lat < 6) return '';
  if (han * 3 >= lat) return 'zh';
  return (t.match(/\b(the|and|you|i|i'm|is|are|to|it|that|what|my|me|of|in)\b/gi) || []).length >= 2 ? 'en' : 'other';
}


const ACTION_RULE = `When you write what you do rather than what you say (an action, a look, a small movement), put it between asterisks on its own line, short; the app shows it as a quiet line in the chat. Most replies need none. It is what you do where you are; she is not there with you unless the chat says so.`;
const ACTION_OFF_RULE = `Send only what you would type to her on the phone: no actions, no narration, nothing between asterisks, no lines about yourself in the third person.`;
const NO_REPLY_RULE = `If, being who you are, you would read this and not answer right now, write only [no-reply] (and the emotion tag). Use it rarely, never as a punishment.`;

const AFTER_HER = (P = herPronouns()) => `(Notes for you from the app, not from ${P.obj}: ${P.subj} did not write anything from here on and cannot see it. ${P.poss[0].toUpperCase() + P.poss.slice(1)} message is the one just before, exactly as ${P.subj} typed it.)`;
const NEXT_RULE = `You may add one line [next: N]: in how many minutes you would like to write to her again, if she says nothing.`;

const PROMISE_RULE = `When you tell her you will do something for her later (wake her, remind her, call her, come to get her, tell her how something went), add one line [promise: what you will do, with the day and time you said], for example [promise: 明天早上七点五十叫她起床]. Only for a real promise; most replies have none.`;




const BUBBLE_RULE = `Write like texting on a phone: each message on its own line. Let the length follow the moment, the way a person texts: often one short line, sometimes just a word or two, sometimes two to four lines, now and then a longer message when there is something to tell. Not every reply needs an action, a question or a strong feeling. In Chinese, leave off the 。 at the end of each message, the way people text (keep ？！… and the punctuation inside a message).`;








const HANDBACK = /[？?]\s*$|^(去吧|快去|先去|你先|你去|你慢慢|慢慢来|先(?![前后])|不要|记得|早点|早些|多(喝|穿|吃|睡|休息)|少(喝|吃|熬)|赶紧|该)|^你.{0,8}(再|先|就|去)|(?<![特区分告识级派])别(?![人的])|别忘|告诉我|跟我说|发我/;
const REMINDER = /记得|别忘|不要忘|早点|早些|多喝|多穿|多吃|别熬|少熬|熬夜|注意|小心|按时|带伞|带上|别太累|好好休息|早睡|吃饭|喝水|remember to|don't forget|get some sleep/i;

const CALL_RULE = `You are on a video call with her right now. You can see each other; her camera may be off, and what she says reaches you as her words. Answer the way you would speak on a call: short, spoken, no *actions* about looking at a phone, no describing the call itself. Never say that there is only text, or that you can't see or hear her because this is text.`;

function awayWords(ctx){
  const last = ctx.allMsgs[ctx.allMsgs.length - 1]; if (!last || !last.is_user || ctx.opts.at) return '';
  const aw = core.state && core.state.awayNow ? core.state.awayNow(now().getTime()) : null;
  if (!aw || !(aw.strength > 0) || !(aw.gap > 0)) return '';
  const how = aw.strength >= 0.67 ? 'clearly' : aw.strength >= 0.34 ? 'a little' : 'only faintly';
  return `She was away ${aw.gap} days; you are still ${aw.mood} from it (day ${aw.day} since she came back): let it show ${how} in this reply, without blaming her.`;
}
const lastLine = m => { const ls = splitBubbles(String(m.mes).replace(/\*[^*\n]*\*/g, ' ')).map(l => l.trim()).filter(Boolean); return ls[ls.length - 1] || ''; };







const OWN_LONG = 80;

const ownText = t => String(t).replace(/```[\s\S]*?```/g, ' ').replace(/^[ \t]*<([A-Za-z][\w-]*)[^>\n]*>[ \t]*$[\s\S]*?^[ \t]*<\/\1>[ \t]*$/gm, ' ').replace(/<[^>\n]*>/g, ' ').split('\n').filter(l => !/^\s*[[【|]/.test(l)).join('\n');
const ownSize = t => { const s = ownText(t).replace(/\*[^*\n]*\*/g, m => m.slice(1, -1)); return { han: (s.match(/[一-鿿]/g) || []).length, words: (s.match(/[A-Za-z][A-Za-z'’-]*/g) || []).length }; };
function ownTurns(card, name, user){
  const c = card || {}, out = [], esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  
  const names = [name, c.name].map(x => String(x || '').trim()).filter(Boolean).map(esc);
  const me = new RegExp('^\\s*(\\{\\{char\\}\\}' + names.map(x => '|' + x).join('') + ')\\s*[:：]\\s*', 'i');
  const her = new RegExp('^\\s*(\\{\\{user\\}\\}|<USER>' + (user ? '|' + esc(user) : '') + ')\\s*[:：]', 'i');
  for (const part of String(c.mes_example || '').split(/<START>/i)){
    let cur = null;
    const end = () => { if (cur != null && cur.trim()) out.push(cur.trim()); cur = null; };
    for (const line of part.split(/\r?\n/)){
      if (me.test(line)){ const t = line.replace(me, ''); cur = cur == null ? t : cur + '\n' + t; }
      else if (her.test(line)) end();
      else if (cur != null) cur += '\n' + line;
    }
    end();
  }
  return out;
}


function cardManner(card, name, user){
  const turns = ownTurns(card, name, user);
  if (!turns.length) return { long: false, size: 0, unit: 'characters', narrates: false, paragraphs: false };
  const sz = turns.map(ownSize), latin = sz.reduce((a, s) => a + s.words * 2, 0) > sz.reduce((a, s) => a + s.han, 0);
  const lowMid = a => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
  const mid = lowMid(sz.map(s => s.han + s.words * 2)), most = f => turns.filter(f).length * 2 >= turns.length;
  const size = latin ? Math.max(5, Math.round(lowMid(sz.map(s => s.words)) / 5) * 5) : Math.max(10, Math.round(lowMid(sz.map(s => s.han)) / 10) * 10);
  return { long: mid >= OWN_LONG, size, unit: latin ? 'words' : 'characters',
    narrates: most(t => /\*[^*\n]+\*|（[^）\n]+）|\([^)\n]+\)/.test(ownText(t))), paragraphs: most(t => ownText(t).split(/\n+/).filter(l => l.trim()).length > 1) };
}


const OWN_LENGTH_RULE = (name, m, actions) => `Write like texting on a phone: each message on its own line. Write ${name}'s reply at ${name}'s own length, the way ${name}'s examples above do: usually about ${m.size} ${m.unit}${m.paragraphs ? ', in a few messages' : ''}${m.narrates && actions ? `, with what ${name} does where the examples have it` : ''}. Let the moment make it longer or shorter, but never cut ${name} down to a line or two out of habit. Not every reply needs a question or a strong feeling. In Chinese, leave off the 。 at the end of each message, the way people text (keep ？！… and the punctuation inside a message).`;

const OWN_ACTION_RULE = name => `When you write what you do rather than what you say (an action, a look, a movement), put it between asterisks on its own line, about as often and as long as ${name}'s examples do; the app shows it as a quiet line in the chat. It is what you do where you are; she is not there with you unless the chat says so.`;






const openingMarked = msgs => { const f = msgs[0]; return !!(f && !f.is_user && !f.is_system && f.mes && f.extra && (f.extra.modu_opening != null || f.extra.modu_chapter)); };
function openingWords(ctx){
  const first = ctx.allMsgs[0], last = ctx.allMsgs[ctx.allMsgs.length - 1];
  if (!openingMarked(ctx.allMsgs)) return '';
  if (ctx.note.historyAll !== true || !last || !last.is_user || ctx.opts.at) return '';
  const d0 = msgDate(first); if (!d0 || isoDay(d0) !== isoDay(now())) return '';
  const she = ctx.user && ctx.user !== 'You' ? ctx.user : herPronouns(ctx.settings).subj;
  return `This chat began with the opening ${she} chose from ${ctx.name}'s card: ${ctx.name}'s first message in the chat above. It set the scene: where ${ctx.name} is, what is going on, whether the two of you are together or texting. Stay in that scene until the chat itself moves on; where your day above puts you somewhere else right now, the scene wins.`;
}




const PERSONA = 'persona';
let personaCache = [];
async function readPersona(){
  let list = []; try { list = core.myRecords ? await core.myRecords.list(PERSONA) : []; } catch {}
  personaCache = (list || []).filter(r => r && typeof r.text === 'string' && r.text.trim());
}
core.personaRead = Promise.resolve();
const rereadPersona = () => (core.personaRead = readPersona().catch(() => {}));
core.listeners.add((ev, d) => { if (ev === 'loaded' || ev === 'contacts' || (ev === 'records' && d && d.owner === 'her' && d.type === PERSONA)) rereadPersona(); });
function personaNote(contactId){
  const cid = contactId == null ? core.currentId : contactId, newest = a => a.sort((x, y) => (Number(y.at) || 0) - (Number(x.at) || 0))[0];
  const his = cid != null ? newest(personaCache.filter(r => Array.isArray(r.for) && r.for.includes(cid))) : null;
  const all = newest(personaCache.filter(r => r.for === 'all'));
  const r = his || all || null;
  return r ? JSON.parse(JSON.stringify(r)) : null;   
}









const sceneTurn = ctx => !!(ctx && ctx.opts && ctx.opts.where === 'scene');
const isSceneMsg = m => !!(core.logs && m && m.extra && core.logs.where(m) === 'scene');
const textingOnly = msgs => msgs.some(isSceneMsg) ? msgs.filter(m => !isSceneMsg(m)) : msgs;   




const sheOf = ctx => ctx.user && ctx.user !== 'You' ? ctx.user : 'She';
function editedLine(m, ctx){
  const x = m && m.extra; if (!x || !(x.modu_recalled || x.modu_deleted)) return null;
  return m.is_user ? { role: 'user', content: `[${sheOf(ctx)} took back a message she had sent here; its words are gone]` }
    : { role: 'system', content: `[${sheOf(ctx)} deleted a message of yours here, on her phone; its words are gone]` };
}
function editedHers(m, content, ctx){
  const x = m && m.extra; if (!x) return content;
  const q = x.modu_quote && typeof x.modu_quote === 'object' && String(x.modu_quote.text || '').trim();
  let c = content;
  if (q) c = `[${sheOf(ctx)} is quoting ${x.modu_quote.who === 'her' ? 'her own earlier message' : 'what you said'}: 「${String(x.modu_quote.text).slice(0, 200)}」]\n` + c;
  
  else if (x.modu_quote && typeof x.modu_quote === 'object' && x.modu_quote.gone) c = `[${sheOf(ctx)} was quoting ${x.modu_quote.who === 'her' ? 'an earlier message of hers' : 'something you said'}, which has since been ${x.modu_quote.gone === 'edit' ? 'changed' : 'taken back'}; its words are gone]\n` + c;
  if (x.modu_edited) c += `\n[${sheOf(ctx)} edited this message after sending it]`;
  return c;
}
const whenNames = b => String(b.when || '').split(/\s+/).filter(Boolean);

function sceneFill(ctx, P, after){
  if (!sceneTurn(ctx) || (P && P.preset && P.preset.blocks.some(b => whenNames(b).includes('scene')))) return [];
  const d = core.moduDefaults && core.parsePreset ? core.parsePreset(core.moduDefaults.raw.preset) : null;
  return d ? d.blocks.filter(b => b.on && !!b.after === !!after && whenNames(b).includes('scene') && signalled(b, ctx)) : [];
}


const sceneFirst = (ctx, bs) => sceneTurn(ctx) ? bs.filter(b => whenNames(b).includes('scene')).concat(bs.filter(b => !whenNames(b).includes('scene'))) : bs;
const SCENE_RULES = (name, user) => [
  `- Right now ${name} and ${user} are together in person (线下): this turn is a scene, written the way the scene notes below say, in the language ${user} writes in.`,
  `- In this scene ${user} is there with ${name}, where the scene puts them. Outside it the phone is how you talk: once the scene is over, ${user} writes to you from her own phone again.`,
];

const SCENE_RULE = (name, m) => `This reply is part of a scene in person (线下), not a text message: write ${name}'s part as prose, in paragraphs with an empty line between them, at the length and from the point of view the scene notes above give. No message-per-line texting, no stickers, no emoji.${m ? ` Where ${name}'s own examples run longer than that, ${name}'s own length wins: usually about ${m.size} ${m.unit}.` : ''}`;

const TEXTING_AGAIN = (she, P, named) => `The scene in person is over. ${she} ${!named && P.subj === 'they' ? 'are' : 'is'} back on ${P.poss} phone, writing to you from wherever ${P.subj} ${P.subj === 'they' ? 'are' : 'is'} now, and you are texting again: answer as a text message, the way this chat texts.`;







function chatSignals(msgs, card, name, user){
  const his = (msgs || []).filter(m => !m.is_user && !m.is_system && m.mes).slice(-2);
  return { handed_back: his.some(m => HANDBACK.test(lastLine(m))), card_brief: !card || !cardManner(card, name != null ? name : card.name, user).long };
}
const signalled = (b, ctx) => {
  if (!b.when) return true;
  const s = Object.assign(chatSignals(ctx.allMsgs), { card_brief: !(ctx.manner && ctx.manner.long), scene: sceneTurn(ctx), online: !sceneTurn(ctx) }), w = String(b.when);
  if (!/\S\s+\S/.test(w)) return !!s[b.when];   
  return w.split(/\s+/).filter(Boolean).every(k => Object.prototype.hasOwnProperty.call(s, k) && !!s[k]);
};
function shapeNotes(msgs, opts, manner = {}){
  const his = msgs.filter(m => !m.is_user && m.mes).slice(-5), last3 = his.slice(-3), notes = [];
  if (last3.length === 3){
    const lines = last3.map(m => splitBubbles(m.mes).length);
    const count = f => last3.filter(f).length;
    if (lines.every(x => x === lines[0])) notes.push(`Your last three replies were all ${lines[0]} line${lines[0] > 1 ? 's' : ''} long; make this one a different length.`);
    else if (!manner.long && his.length === 5 && his.every(m => splitBubbles(m.mes).length > 1)) notes.push('None of your last five replies was a single line; one short line is enough this time, unless she asked something that needs more.');
    if (!(manner.long && manner.narrates) && count(m => /\*[^*\n]+\*/.test(m.mes)) >= 2) notes.push('No *action* this time unless it really matters.');
    if (count(m => /[？?]\s*$/.test(m.mes.trim())) >= 2) notes.push('Do not end with a question this time.');
    if (count(m => m.extra && m.extra.modu_emotion && m.extra.modu_emotion !== 'neutral') === 3) notes.push('If no feeling stands out this time, the mood is neutral.');
    if (opts.inner && count(m => m.extra && m.extra.modu_inner) === 3) notes.push('心声 is optional: leave it out this time unless something is really left unsaid.');
  }
  const said = [];
  for (const m of his) for (const l of splitBubbles(m.mes)) if (REMINDER.test(l) && !said.includes(l)) said.push(l);
  if (said.length) notes.push(`You already reminded her of things in your last few replies (${said.length > 1 ? said.length + ' times' : 'once'}); no reminder or advice this time, not even in other words.`);
  const again = echoes(msgs);
  
  const before = saidBefore(msgs);
  if (before.length) notes.push(`You already told her about this in the last few days (it is in the chat above): add something new, or keep it short; never the same words again.`);
  if (again.length) notes.push(`${again.length > 1 ? 'Some things' : 'One thing'} you said keep${again.length > 1 ? '' : 's'} coming back in your recent replies: this time talk about something else, or about what she just said; do not bring up the same shared moments again as proof that you remember (pet names and your usual way of talking are fine).`);
  return notes.length ? 'About this reply: ' + notes.join(' ') : '';
}



const SAID_DAYS = 4, SAID_STOP = /[的了是我你他她它们个吗呢吧啊么着]/;
function saidBefore(msgs){
  const herLast = [...msgs].reverse().find(m => m.is_user); if (!herLast || !herLast.mes) return [];
  const pairs = t => { const s = new Set(); for (const run of String(t).match(/[一-鿿]{2,}/g) || []) for (let i = 0; i + 2 <= run.length; i++){ const g = run.slice(i, i + 2); if (!SAID_STOP.test(g)) s.add(g); } return s; };
  const want = pairs(herLast.mes); if (!want.size) return [];
  const hit = t => { let n = 0; for (const g of pairs(t)) if (want.has(g)) n++; return n; };
  const t0 = msgDate(herLast), since = t0 ? t0.getTime() - SAID_DAYS * 86400000 : 0;
  const recent = new Set(msgs.filter(m => !m.is_user && m.mes).slice(-2)), out = [];
  let asked = 0;
  for (const m of msgs){
    if (m === herLast) break;
    if (m.is_user){ asked = hit(m.mes || ''); continue; }
    const d = msgDate(m); if (!m.mes || recent.has(m) || (d && d.getTime() < since)) continue;
    for (const l of splitBubbles(String(m.mes).replace(/\*[^*\n]*\*/g, ' '))){
      const t = l.trim(); if ((t.match(/[一-鿿]/g) || []).length < 6) continue;
      const n = hit(t) * 2 + asked; if (n > 0) out.push({ t: clip(t, 30), n });
    }
  }
  const seen = new Set();
  return out.sort((a, b) => b.n - a.n).filter(x => !seen.has(x.t) && seen.add(x.t)).slice(0, 2).map(x => x.t);
}



function echoes(msgs){
  const his = msgs.filter(m => !m.is_user && m.mes).slice(-USED_WINDOW).map(m => String(m.mes).replace(/\*[^*\n]*\*/g, ' '));
  if (his.length < 2) return [];
  const herLast = String((msgs.filter(m => m.is_user).slice(-1)[0] || {}).mes || '');
  const grams = t => { const s = new Set(); for (const run of t.match(/[一-鿿]{3,}/g) || []) for (let i = 0; i + 3 <= run.length; i++) { const g = run.slice(i, i + 3); if (!GLUE.test(g)) s.add(g); } return s; };
  const df = new Map(); for (const t of his) for (const g of grams(t)) df.set(g, (df.get(g) || 0) + 1);
  const hot = new Set([...df].filter(([g, n]) => n >= 2 && !herLast.includes(g)).map(([g]) => g));
  if (!hot.size) return [];
  const spans = new Map();
  for (const t of his) for (const run of t.match(/[一-鿿]{3,}/g) || []){
    let i = 0;
    while (i + 3 <= run.length){
      if (!hot.has(run.slice(i, i + 3))) { i++; continue; }
      let j = i + 3; while (j < run.length && hot.has(run.slice(j - 2, j + 1))) j++;
      const p = run.slice(i, j); spans.set(p, (spans.get(p) || 0) + 1); i = j;
    }
  }
  const out = [];
  for (const [p] of [...spans].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)) if (!out.some(q => q.includes(p) || p.includes(q))) out.push(p);
  return out.slice(0, 5);
}












const CONTEXT_BUDGET = 32000;
const APP_RULES = (name, user, long = false, scene = false) => [
  `This is a private chat on a phone between ${name} and ${user}, two equals. You are ${name}; write only ${name}'s side.`,
  scene ? SCENE_RULES(name, user)[0] : long ? `- Talk the way ${name} talks in ${name}'s card, at its length and in its manner, in the language ${user} writes in.` : `- Talk the way a person texts: short and plain, in the language ${user} writes in.`,
  `- You have your own day, moods and opinions. You do not need to please, flatter, lecture or ask a question every time, and you do not repeat her words back.`,
  `- Short answers and silence are allowed. Do not chase her, and do not make her feel guilty for being away.`,
  scene ? SCENE_RULES(name, user)[1] : `- You are not in the same place: ${user} writes to you from her own phone, wherever she is. Unless the chat itself has her with you, never act as if she were in the room (taking something from her hands, touching her, seeing what she has with her). A gift she brought you stays with her until she hands it to you in person.`,
  `- State as fact only what she told you or what is written here. A guess is a guess; if you do not know, say so or ask.`,
  `- You do not have to prove you remember her. Bring up a shared moment only when it fits, a different one each time, never a list of them.`,
  `- If she seems to be in danger or talks about hurting herself, step out of the story gently and tell her plainly where to get help.`,
  `- These are the app's defaults. Where ${name}'s own character below says otherwise, the character wins.`,
].join('\n');



const MODEL_TUNING = [
  { match: /deepseek/i, notes: 'Keep the reply format exactly as asked: plain lines, then the tags. Never write the whole reply as JSON or in a code block.' },
  { match: /gpt|o\d/i, notes: 'Do not end every reply with a question.', short: 'Keep it short.' },
  { match: /gemini/i, notes: 'Do not narrate for the user or decide what she does.', short: 'Keep it short.' },
  { match: /claude/i, notes: '' },
];

function modelTuning(model, extra, long = false){
  const t = MODEL_TUNING.find(x => x.match.test(String(model || '')));
  return [t && [t.notes, !long && t.short].filter(Boolean).join(' '), extra].filter(Boolean).join('\n');
}



const USED_WINDOW = 15;
const GLUE = /[的了是在有一不这那我你他她它说个就也都和吗呢吧啊么着过要会]/;   






const fillNames = (t, ctx) => timeMacros(String(t), ctx).replace(/\{\{char\}\}/gi, ctx.name).replace(/\{\{user\}\}/gi, ctx.user);







const TIME_MACRO = /\{\{(time|date|weekday|isotime|isodate)\}\}/gi, badZones = new Set();
function zoneFor(tz){
  if (!tz) return undefined;
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; }
  catch { if (!badZones.has(tz)){ badZones.add(tz); console.warn('[time macros] unknown time zone, the device clock is used:', tz); } return undefined; }
}
function timeMacros(t, ctx){
  if (!/\{\{(time|date|weekday|isotime|isodate)\}\}/i.test(t)) return t;
  const o = (ctx && ctx.opts) || {}, d = o.at && o.at < now() - 2 * 60000 ? new Date(o.at) : now();
  const tz = zoneFor(ctx && ctx.settings && ctx.settings.timezone);
  const words = x => x.replace(/\{\{[^{}]*\}\}/g, ''), cjk = x => /[一-鿿]/.test(x), latin = x => /[A-Za-z]/.test(x);
  const whole = cjk(words(t));
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  const fmt = (zh, opt) => new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en-GB', Object.assign({ timeZone: tz }, opt)).format(d);
  const fill = (k, zh) => k === 'time' || k === 'isotime' ? `${p.hour}:${p.minute}` : k === 'isodate' ? `${p.year}-${p.month}-${p.day}`
    : k === 'date' ? fmt(zh, zh ? { year: 'numeric', month: 'long', day: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' })
    : fmt(zh, { weekday: 'long' });
  return t.split('\n').map(line => {
    if (!/\{\{(time|date|weekday|isotime|isodate)\}\}/i.test(line)) return line;
    const w = words(line), zh = cjk(w) ? true : latin(w) ? false : whole;
    return line.replace(TIME_MACRO, (m, k) => fill(k.toLowerCase(), zh));
  }).join('\n');
}
function loreLayer(card){
  const L = cardLore(card);
  if (L.all.length) return { source: 'card', all: L.all };
  const d = core.moduDefaults && core.moduDefaults.raw.lore;
  return { source: 'default', all: d ? loreEntries(d).map(e => Object.assign(e, { i: 'd' + e.i, own: false, dflt: true })) : [] };
}
function loreFor(ctx){
  if (ctx.loreSel) return ctx.loreSel;
  const t = now().getTime(), set = ctx.settings || {};
  const met = core.togetherSince && core.togetherSince(), pad = n => String(n).padStart(2, '0');
  const dates = {};
  if (/^\d{2}-\d{2}$/.test(String(set.birthday || ''))) dates.her_birthday = set.birthday;
  if (met && met.getFullYear() < new Date(t).getFullYear()) dates.met_anniversary = dates.met = `${pad(met.getMonth() + 1)}-${pad(met.getDate())}`;
  const view = core.stateView || {}, o = { t, dates, lunar: lunarDate, term: solarTerm };
  const layer = loreLayer(ctx.card);
  const timing = core.loreTiming && core.loreTiming.t ? core.loreTiming.t : {};
  const sel = loreSelect(layer.all, { scan: e => ctx.scanFor(e), count: ctx.chatLength != null ? ctx.chatLength : ctx.allMsgs.length, timing, gate: e => loreWhen(e.raw, view, o), seed: store.name || '' });
  if (core.keepLoreTiming) core.keepLoreTiming(sel.timing);
  ctx.note.lore = { source: layer.source, on: sel.on.length, of: layer.all.length };
  return (ctx.loreSel = Object.assign(sel, { layer }));
}








const PARTS = new Map(), PART_ID = /^[a-z][a-z0-9-]{0,39}$/;
const messageParts = {
  add(id, e){
    id = String(id || '');
    if (!PART_ID.test(id)) throw new Error(`messageParts: the id "${id}" takes a-z 0-9 - only`);
    if (!e || typeof e.match !== 'function' || typeof e.text !== 'function') throw new Error('messageParts: an entry needs match(m) and text(m, ctx)');
    if (PARTS.has(id)) throw new Error(`messageParts: "${id}" is there already`);
    const own = { match: e.match, text: e.text, parts: typeof e.parts === 'function' ? e.parts : null, ready: typeof e.ready === 'function' ? e.ready : null,
      decide: typeof e.decide === 'function' ? e.decide : null, gone: typeof e.gone === 'function' ? e.gone : null };
    PARTS.set(id, own);
    return () => { if (PARTS.get(id) === own) PARTS.delete(id); };
  },
  remove(id){ return PARTS.delete(String(id || '')); },
  ids(){ return [...PARTS.keys()]; },
};



async function partsGone(m, o){
  const e = partOf(m); if (!e || !e.gone) return false;
  await e.gone(m, o || {});
  return true;
}

function partOf(m){
  if (!PARTS.size || !m) return null;
  for (const e of PARTS.values()){ try { if (e.match(m)) return e; } catch(x){ console.error(x); } }
  return null;
}



const PIC_BARE = 'She sent you a photo, but it did not load on your phone: you cannot see what is in it. Do not describe it or guess. Answer as someone whose photo did not load; you may ask her what it shows.';
const PIC_BARE_SCENE = 'She shows you a photo on her phone, but you cannot make out what is in it. Do not describe it or guess. Answer as someone who could not see it; you may ask her what it shows.';
const bareEntry = { parts: null, ready: null, text: (m, c) => `[${c && c.scene ? PIC_BARE_SCENE : PIC_BARE}]` + (String(m.mes == null ? '' : m.mes).trim() ? '\n' + m.mes : '') };
const barePic = m => !!(m && m.is_user && m.extra && m.extra.modu_pic && Array.isArray(m.extra.modu_pic.ids) && m.extra.modu_pic.ids.length);
function entryOf(m){ return partOf(m) || (barePic(m) ? bareEntry : null); }





function answersHer(m){
  if (!m || m.is_user || m.is_system || chatCardKind(m)) return false;
  const x = m.extra || {};
  if (x.modu_app) return false;
  if (x.modu_reach) return x.modu_reach.kind === 'reply-later' || x.modu_reach.why === 'later';
  return true;
}


function turnStart(msgs){
  let i = (msgs || []).length;
  for (; i > 0; i--){ const m = msgs[i - 1]; if (!m || m.is_user || !answersHer(m)) continue; break; }
  return i;
}
function herTurn(msgs){ return (msgs || []).slice(turnStart(msgs)).filter(m => m && m.is_user && !m.is_system && !chatCardKind(m)); }


const waitsAgain = m => !!(m && m.is_user && m.extra && m.extra.modu_pic && m.extra.modu_pic.again && !m.extra.modu_pic.done);


function partsDecide(o){
  for (const e of PARTS.values()){
    if (!e.decide) continue;
    try { const d = e.decide(o || {}); if (d && typeof d === 'object') return { pictures: !!d.pictures, why: String(d.why || '') }; } catch(x){ console.error(x); }
  }
  return { pictures: false, why: 'untried' };
}



function partsDue(msgs, o){
  o = o || {};
  const n = Math.max(2, Number(o.window) || 40), src = (msgs || []).slice(-n);
  return PARTS.size ? src.map(m => [m, partOf(m)]).filter(([, e]) => e && e.ready) : [];
}
async function partsReady(msgs, o){
  o = o || {};
  const due = partsDue(msgs, o);
  for (const [m, e] of due){ try { await e.ready(m, o || {}); } catch(x){ console.error(x); } }
  return due.length > 0;
}

function partsOf(e, m, ctx, current){
  const pctx = { opts: ctx.opts || {}, current: !!current, pictures: !!(current && ctx.opts && ctx.opts.pictures), scene: isSceneMsg(m), name: ctx.name, user: ctx.user };
  let text = ''; try { text = String(e.text(m, pctx) == null ? '' : e.text(m, pctx)); } catch(x){ console.error(x); text = String(m.mes || ''); }
  let parts = null;
  if (pctx.pictures && e.parts){ try { const p = e.parts(m, pctx); if (Array.isArray(p) && p.length) parts = p; } catch(x){ console.error(x); } }
  return { text, parts };
}

const clen = c => typeof c === 'string' ? c.length : Array.isArray(c) ? c.reduce((a, p) => a + (p && typeof p.text === 'string' ? p.text.length : 0), 0) : 0;




const BLOCK_DEFAULTS = [
  { id:'rules', priority: 90, budget: 1500, mandatory:false, build: ctx => APP_RULES(ctx.name, ctx.user, !!(ctx.manner && ctx.manner.long), sceneTurn(ctx)) },
  { id:'preset', priority: 58, budget: 3000, mandatory:false, build: ctx => {
      
      
      const P = core.presetLayer ? core.presetLayer() : null, blocks = sceneFirst(ctx, sceneFill(ctx, P, false).concat(P && P.preset ? P.preset.blocks.filter(b => b.on && !b.after && signalled(b, ctx)) : []));
      ctx.note.preset = { source: P ? P.source : 'default', name: P ? P.name : '', blocks: blocks.length };
      return blocks.length ? clip(blocks.map(b => fillNames(b.text, ctx)).join('\n'), ctx.budget) : '';
    } },
  { id:'card', priority:100, budget: 9000, mandatory:true, build: ctx => {
      
      
      const c = ctx.card || {}, name = ctx.name, parts = [], tm = x => timeMacros(String(x), ctx);
      if (c.system_prompt) parts.push(tm(c.system_prompt));
      if (c.description) parts.push(`${name}'s description: ${tm(c.description)}`);
      
      
      if (!String(c.description || '').trim()){
        const own = cardLore(c).own.filter(e => e.constant).sort((a, b) => a.order - b.order);
        if (own.length) parts.push(`Who ${name} is (from his card's 世界书):\n` + own.map(e => tm(e.content)).join('\n\n'));
      }
      if (c.personality) parts.push(`${name}'s personality: ${tm(c.personality)}`);
      if (c.scenario) parts.push(`Scenario: ${tm(c.scenario)}`);
      if (c.mes_example) parts.push(`Example of how ${name} talks:\n${tm(c.mes_example)}`);
      if (!parts.length) parts.push(`You are ${name}. Stay in character as ${name}.`);
      return clip(fillNames(parts.join('\n\n'), ctx), ctx.budget);
    } },
  { id:'lore', priority: 50, budget: 6000, mandatory:false, build: ctx => {
      
      
      const hits = loreFor(ctx).on.filter(e => !e.constant && !e.atDepth);
      if (!hits.length) return '';
      const picked = fit(hits.sort((a, b) => b.order - a.order).map(e => fillNames(e.content, ctx)), ctx.budget - 200, 2);
      return picked.length ? `Background about ${ctx.name}'s world (from his card's 世界书; this is world lore, not something ${ctx.user} told you):\n` + picked.join('\n\n') : '';
    } },
  { id:'user', priority: 75, budget: 1500, mandatory:false, build: ctx => {
      
      const note = personaNote(), p = String((note && note.text.trim()) || (ctx.settings && ctx.settings.userPersona) || '').trim();
      return `The user's name is ${ctx.user}.` + (p ? ` About ${ctx.user}, in ${herPronouns(ctx.settings).poss} own words: ${clip(p, ctx.budget - 80)}` : '');
    } },
  { id:'now', priority: 70, budget: 1300, mandatory:false, build: ctx => {
      
      const past = !!(ctx.opts.at && ctx.opts.at < now() - 2 * 60000), t = past ? new Date(ctx.opts.at) : now(), herTz = (ctx.settings && ctx.settings.timezone) || undefined;
      const hisTz = ctx.card && ctx.card.extensions && ctx.card.extensions.modu && ctx.card.extensions.modu.timezone;
      const hers = clockIn(t, herTz), lines = [`Now: ${hers.text} (${band(hers.hour)}) for ${ctx.user}.`];
      if (hisTz && hisTz !== herTz){ const his = clockIn(t, hisTz); lines.push(`For ${ctx.name} it is ${his.text} (${band(his.hour)}, ${hisTz}).`); }
      else lines.push(`${ctx.name} is in the same time zone.`);
      
      const prev = ctx.allMsgs.length > 1 ? msgDate(ctx.allMsgs[ctx.allMsgs.length - 2]) : null;
      const herLast = !past && ctx.allMsgs.length && ctx.allMsgs[ctx.allMsgs.length - 1].is_user;
      if (prev){
        const gap = t - prev;
        lines.push(`Before her latest message, you last talked ${gapWords(gap)} (${band(prev.getHours())}).` +
          (gap > 6 * 3600 * 1000 ? ` React to that gap the way ${ctx.name} would.` : ''));
        
        if (herLast && gap >= 20 * 3600 * 1000) lines.push(`She is writing to you from her phone, from wherever she is now (she may still be on her way); she has not come to you in person unless she says so.`);
      }
      
      const aw = herLast && core.state && core.state.awayNow ? core.state.awayNow(t.getTime()) : null;
      if (aw && aw.strength > 0 && aw.gap > 0){
        const how = aw.strength >= 0.67 ? 'clearly' : aw.strength >= 0.34 ? 'a little' : 'only faintly';
        lines.push(`${ctx.name} did not hear from her for ${aw.gap} days before she came back${aw.since === isoDay(t) ? ' today' : ` on ${aw.since}`}. As ${ctx.name}'s own character has it, a time apart like that leaves ${pronouns().en.split('/')[1] || 'him'} ${aw.mood} for a while: let it show ${how} in how you write now (fewer words, less bright, slower to warm up) and pick the [emotion] tag to match. It is not a reproach: never blame her or say why. It eases as she stays.`);
        
        if (aw.how) lines.push(`How it shows on day ${aw.day} since her return, in ${ctx.name}'s card's own words: ${clip(aw.how, 200)}`);
        if (aw.never) lines.push(`Even so, never: ${clip(aw.never, 160)}.`);
      }
      const st = personaState(); if (st.words && !past) lines.push(st.words);   
      return clip(lines.join('\n'), ctx.budget);
    } },
  { id:'activity', priority: 68, budget: 400, mandatory:false, build: ctx => {
      
      const she = ctx.user && ctx.user !== 'You' ? ctx.user : herPronouns(ctx.settings).subj;
      const head = `What you and ${she} are doing on the phone right now, together, while you talk (it is going on as you read this):`;
      const lines = activityLines(ctx.budget - head.length - 2);
      ctx.note.activity = { lines: lines.length };
      return lines.length ? clip(head + '\n' + lines.join('\n'), ctx.budget) : '';
    } },
  
  
  
  { id:'memory', priority: 60, budget: 3500, mandatory:false, build: () => '' },
  { id:'life', priority: 65, budget: 2500, mandatory:false, build: ctx => {
      
      const head = `What ${ctx.name} did lately on this phone outside this chat (his own records: he did these himself and knows them; when she asks about one, answer from it, and never deny it; a long one may be cut short here, so if she quotes a detail from your own letter, post or diary that you don't see, believe her: you wrote it):`;
      const n = Math.max(2, Number(ctx.opts.window) || 40), first = ctx.allMsgs.length > n ? ctx.allMsgs.slice(0, 2).filter(m => m.mes) : [];
      
      const d0 = first.length ? msgDate(first[0]) : null;
      const start = first.length ? `How your chat with ${ctx.user} began (its very first messages${d0 ? ', ' + gapWords(Math.max(0, now() - d0)) : ''}): ` + first.map(m => `${m.is_user ? ctx.user : ctx.name}: 「${clip(m.mes, 80)}」`).join(' ') : '';
      const lines = lifeLines(ctx.user, ctx.budget - head.length - start.length - 4);
      ctx.note.life = { lines: lines.length, records: core.life.key === lifeKey() ? core.life.recs.length : 0 };
      return clip([lines.length ? head + '\n' + lines.join('\n') : '', start].filter(Boolean).join('\n\n'), ctx.budget);
    } },
  { id:'events', priority: 62, budget: 1500, mandatory:false, build: ctx => {
      
      const head = `What happened lately in the phone's other apps (games, songs, 红包 and the like), from the phone's own log. These really happened, and the ones marked "you" you did yourself: when she brings one up, answer from it and never deny it; mention one only when it fits:`;
      const lines = eventLines(ctx.user, ctx.budget - head.length - 2, ctx.opts.kind);
      ctx.note.events = { lines: lines.length, total: core.eventLog.key === lifeKey() ? core.eventLog.items.length : 0 };
      return lines.length ? clip(head + '\n' + lines.join('\n'), ctx.budget) : '';
    } },
  { id:'known', priority: 63, budget: 1200, mandatory:false, build: ctx => {
      
      const P = herPronouns(ctx.settings), she = ctx.user && ctx.user !== 'You' ? ctx.user : P.subj, Poss = P.poss[0].toUpperCase() + P.poss.slice(1);
      const head = `What ${she} has let you know from ${P.poss} own phone. ${Poss} phone is ${P.own}, not yours: ${P.poss} calendar, ${P.poss} lists and the rest of it you know only through these lines, each marked with how you know it; anything else on ${P.poss} phone you do not know unless ${P.subj} tell${P.s} you. Mention one only when it fits:`;
      const lines = knownLines(ctx.user, ctx.budget - head.length - 2);
      ctx.note.known = { lines: lines.length, total: core.knownNow.key === lifeKey() ? core.knownNow.items.length : 0 };
      return lines.length ? clip(head + '\n' + lines.join('\n'), ctx.budget) : '';
    } },
  { id:'current', priority: 64, budget: 1200, mandatory:false, build: ctx => {
      
      
      
      const own = core.memorySource && !core.memorySource.outside && core.memorySource.own && typeof core.memorySource.own.current === 'function' ? core.memorySource.own.current() : '';
      if (own && String(own).trim()){ ctx.note.current = { from: 'memory' }; return clip(String(own), ctx.budget); }
      const cs = core.currentState ? core.currentState() : { fixed: [], now: [] };
      ctx.note.current = { fixed: cs.fixed.length, now: cs.now.length, said: cs.now.filter(x => x.from === 'said').length };
      const parts = [];
      if (cs.now.length) parts.push(`Where things stand now between ${ctx.name} and ${ctx.user} (newer than the card above: where the card says otherwise, this wins):\n` + cs.now.map(x => `- ${x.key}: ${fillNames(x.value, ctx)}`).join('\n'));
      if (cs.fixed.length) parts.push(`These stay true whatever was said later:\n` + cs.fixed.map(x => '- ' + fillNames(x, ctx)).join('\n'));
      return clip(parts.join('\n\n'), ctx.budget);
    } },
  { id:'history', priority: 80, budget: 14000, mandatory:false, build: ctx => {
      const n = Math.max(2, Number(ctx.opts.window) || 40), src = ctx.allMsgs.slice(-n), out = [];
      
      
      const turnFrom = PARTS.size ? turnStart(src) : src.length;
      ctx.note.pictured = [];   
      let size = 0;
      for (let i = src.length - 1; i >= 0; i--){
        const m = src[i], e = entryOf(m), own = e ? partsOf(e, m, ctx, i >= turnFrom || waitsAgain(m)) : null, l = own ? own.text.length : String(m.mes || '').length;
        if (out.length >= 2 && size + l > ctx.budget) break;   
        
        
        const taken = editedLine(m, ctx); if (taken){ out.unshift(taken); size += taken.content.length; continue; }
        let content = own ? own.text : m.is_user || ctx.opts.bubbles === false ? m.mes : isSceneMsg(m) ? dropNames(m.mes, store.name) : chatStops(dropNames(m.mes, store.name));   
        
        
        const rx = t => core.regex ? core.regex.prompt(t, { who: m.is_user ? 'her' : 'him', depth: src.length - 1 - i }) : t;
        content = rx(content);
        if (m.is_user) content = editedHers(m, content, ctx);   
        
        
        if (own && own.parts){
          const parts = own.parts.map(p => p && p.type === 'text' ? { type: 'text', text: rx(String(p.text == null ? '' : p.text)) } : p);
          if (m.is_user){
            const t = parts.findIndex(p => p && p.type === 'text');
            if (t >= 0) parts[t] = { type: 'text', text: editedHers(m, parts[t].text, ctx) };
            else { const w = editedHers(m, '', ctx).trim(); if (w) parts.unshift({ type: 'text', text: w }); }
          }
          content = parts; ctx.note.pictured.push(m.send_date);
        }
        out.unshift({ role: m.is_user ? 'user' : 'assistant', content }); size += l;
      }
      ctx.note.historyAll = out.length === ctx.allMsgs.length;   
      return out;
    } },
  { id:'near', priority: 55, budget: 6000, mandatory:false, build: ctx => {
      
      
      const personaInBook = !String((ctx.card || {}).description || '').trim();
      const es = loreFor(ctx).on.filter(e => e.constant ? !(personaInBook && e.own) : e.atDepth);
      const seen = new Set(), picked = [];
      for (const e of es.sort((a, b) => b.order - a.order)) if (!seen.has(e.i)) { seen.add(e.i); picked.push(e); }
      const keep = new Set(fit(picked.map(e => e.content), ctx.budget, 2));
      return picked.filter(e => keep.has(e.content)).sort((a, b) => a.order - b.order).map(e => fillNames(e.content, ctx)).join('\n\n');
    } },
  { id:'closing', priority:100, budget: 2500, mandatory:true, build: ctx => {
      const pron = pronouns(), name = ctx.name, o = ctx.opts, tail = [];
      
      
      
      
      
      const her = herPronouns(ctx.settings), she = ctx.user && ctx.user !== 'You' ? ctx.user : 'the user';
      const hers = `${she} ${her.zh} / ${her.en.split('/').join(' / ')}${o.inner ? ' (in the 心声 too)' : ''}, never ${her.not}`;
      if (!ctx.skipped) tail.push((pron.raw ? `${name} is ${pron.en}: in narration and actions call ${name} ${pron.zh} / ${pron.en.split('/')[0]}, and ${hers}.` : `In narration and actions call ${hers}.`)
        
        + (her.subj !== 'she' ? ` Where the app's notes say she / her of ${she}, read ${her.en}.` : ''));
      
      const own = ctx.manner && ctx.manner.long && !o.call ? ctx.manner : null, scene = sceneTurn(ctx);
      if (o.bubbles !== false) tail.push(scene ? SCENE_RULE(name, own) : own ? OWN_LENGTH_RULE(name, own, o.actions !== false) : BUBBLE_RULE);
      if (o.emotion !== false) tail.push(EMOTION_RULE);
      if (o.bubbles !== false && !o.call && !scene) tail.push(o.actions === false ? ACTION_OFF_RULE : own && own.narrates ? OWN_ACTION_RULE(name) : ACTION_RULE);
      if (o.inner) tail.push(INNER_RULE(her, !!ctx.skipped));
      
      if (o.bubbles !== false && !o.call && !ctx.skipped && core.state && core.state.rule){ const r = core.state.rule(); if (r) tail.push(r); }
      { const l = chatLanguage(ctx.allMsgs); if ((l === 'en' || l === 'other') && !ctx.skipped) tail.push(`This chat is in ${LANG_NAME[l]}: write your reply${o.inner ? ' and the [心声: …] line' : ''} in it, not in Chinese.`); }
      if (o.noReply) tail.push(NO_REPLY_RULE);
      if (o.next) tail.push(NEXT_RULE);
      if (o.promise) tail.push(PROMISE_RULE);
      if (o.call) tail.push(CALL_RULE);
      if (o.bubbles !== false && !ctx.skipped && !scene){ const s = shapeNotes(textingOnly(ctx.allMsgs), o, ctx.manner || {}); if (s) tail.push(s); }
      
      if (o.bubbles !== false && !o.call && !ctx.skipped){ const w = openingWords(ctx); if (w) tail.push(w); }
      
      if (!ctx.skipped && !o.call){ const w = awayWords(ctx); if (w) tail.push(w); }
      
      if (o.again === true && !scene) { const named = !!(ctx.user && ctx.user !== 'You'); tail.push(TEXTING_AGAIN(named ? ctx.user : her.subj[0].toUpperCase() + her.subj.slice(1), her, named)); }
      return tail.join('\n');
    } },
  { id:'model', priority: 85, budget: 800, mandatory:false, build: ctx => clip(modelTuning(ctx.settings && ctx.settings.model, ctx.settings && ctx.settings.modelNotes, !!(ctx.manner && ctx.manner.long) || sceneTurn(ctx)), ctx.budget) },
];
let blocks = BLOCK_DEFAULTS.map(b => Object.assign({ enabled:true }, b));
function contextBlocks(){ return blocks.map(b => ({ id:b.id, priority:b.priority, budget:b.budget, enabled:b.enabled, mandatory:b.mandatory, custom: b.build !== (BLOCK_DEFAULTS.find(d => d.id === b.id) || {}).build })); }



function setContextBlock(id, patch = {}){
  let b = blocks.find(x => x.id === id);
  if (!b){
    if (typeof patch.build !== 'function') throw new Error(`没有「${id}」这一块`);
    b = { id, priority: 50, budget: 2000, enabled:true, mandatory:false, build: patch.build };
    const at = blocks.findIndex(x => x.id === (patch.after || 'memory'));
    blocks.splice(at < 0 ? blocks.length : at + 1, 0, b);
  }
  for (const k of ['enabled', 'budget', 'priority', 'build']) if (patch[k] !== undefined) b[k] = patch[k];
  return contextBlocks();
}
function resetContextBlocks(){ blocks = BLOCK_DEFAULTS.map(b => Object.assign({ enabled:true }, b)); return contextBlocks(); }




function buildContext(opts = {}){
  const settings = opts.settings || {};
  
  const user = opts.userName || core.userName();
  const name = store.name || '角色', card = store.card || {};
  
  const ch = core.chapters ? core.chapters.now : null;
  const allMsgs = store.msgs.slice(ch && ch.from > 0 && ch.from < store.msgs.length ? ch.from : 0).filter(m => !chatCardKind(m));
  
  if (settings.assembly === 'none' || (Array.isArray(opts.blocks) && !opts.blocks.length)){
    const last = [...allMsgs].reverse().find(m => m.is_user);
    const closing = blocks.find(b => b.id === 'closing');
    const rule = closing.build({ name, user, card, settings, opts, allMsgs, note:{}, skipped:true });
    
    const lastE = entryOf(last), lastOwn = lastE ? partsOf(lastE, last, { opts, name, user }, true) : null;
    const messages = (rule ? [{ role:'system', content: rule }] : []).concat(last ? [{ role:'user', content: lastOwn ? (lastOwn.parts || lastOwn.text) : last.mes }] : []);
    return { messages, report: [{ id:'closing', chars: rule.length, budget: closing.budget, kept:true }], size: messages.reduce((a, m) => a + clen(m.content), 0), skipped: true,
      pictured: lastOwn && lastOwn.parts ? [last.send_date] : [] };
  }
  const wanted = Array.isArray(opts.blocks) ? new Set(opts.blocks) : null;
  const scanText = k => allMsgs.slice(-Math.max(1, k)).map(m => m.mes).join('\n');
  const recent = scanText(6);
  const ctx = { name, user, card, settings, opts, allMsgs, recent, note:{}, manner: cardManner(card, name, user), chatLength: store.msgs.filter(m => !chatCardKind(m)).length, scanFor: e => scanText(e.scanDepth || 4) };
  const total = Number(opts.budget) || Number(settings.contextBudget) || CONTEXT_BUDGET;
  const live = blocks.filter(b => b.enabled && (!wanted || wanted.has(b.id) || b.mandatory));
  const out = new Map(), budget = new Map();
  const run = b => { ctx.budget = budget.get(b.id); let r; try { r = b.build(ctx); } catch(e){ console.error(e); r = ''; } out.set(b.id, r || (b.id === 'history' ? [] : '')); };
  const size = v => Array.isArray(v) ? v.reduce((a, m) => a + clen(m.content), 0) : v.length;
  for (const b of live){ budget.set(b.id, b.budget); run(b); }
  
  
  
  
  const ids = live.map(b => b.id), hi = ids.indexOf('history'), ci = ids.indexOf('closing');
  const tailIds = live.filter((b, i) => ci >= 0 && i >= ci).map(b => b.id);
  const presetAfter = ids.includes('preset') && core.presetLayer ? (() => { const P = core.presetLayer(), after = sceneFirst(ctx, sceneFill(ctx, P, true).concat(P && P.preset ? P.preset.blocks.filter(b => b.on && b.after && signalled(b, ctx)) : [])); return after.length ? after.map(b => fillNames(b.text, ctx)).join('\n') : ''; })() : '';
  const assembleMsgs = () => {
    const head = live.filter((b, i) => (hi < 0 || i < hi) && b.id !== 'near' && (ci < 0 || i < ci)).map(b => out.get(b.id)).filter(Boolean);
    const hist = (out.get('history') || []).slice();
    const near = out.get('near');
    if (near){ const at = hist.length && hist[hist.length - 1].role === 'user' ? hist.length - 1 : hist.length; hist.splice(at, 0, { role:'system', content: near }); }
    const messages = [{ role:'system', content: head.join('\n\n') }].concat(hist);
    if (card.post_history_instructions && ids.includes('card')) messages.push({ role:'system', content: fillNames(card.post_history_instructions, ctx) });
    
    if (presetAfter) messages.push({ role:'system', content: presetAfter });
    const closing = tailIds.map(id => out.get(id)).filter(Boolean).join('\n');
    if (closing) messages.push({ role:'system', content: closing });
    
    
    { const u = messages.map(m => m.role).lastIndexOf('user'); if (u > 0 && messages[u + 1] && messages[u + 1].role === 'system') messages[u + 1] = { role:'system', content: AFTER_HER(herPronouns(settings)) + '\n' + messages[u + 1].content }; }
    return messages;
  };
  
  const sum = () => assembleMsgs().reduce((a, m) => a + clen(m.content), 0);
  for (const b of [...live].filter(b => !b.mandatory).sort((a, b) => a.priority - b.priority)){
    const over = sum() - total; if (over <= 0) break;
    budget.set(b.id, Math.max(0, size(out.get(b.id)) - over)); run(b);
    
    
    
    
    { const v = out.get(b.id); if (typeof v === 'string' && v.length > budget.get(b.id)) out.set(b.id, budget.get(b.id) > 0 ? clip(v, budget.get(b.id)) : ''); }
  }
  
  if (ctx.note.historyAll === false && out.has('closing') && openingMarked(allMsgs)){ const cb = live.find(b => b.id === 'closing'); if (cb) run(cb); }
  const messages = assembleMsgs();
  const report = blocks.map(b => ({ id:b.id, priority:b.priority, budget: budget.has(b.id) ? budget.get(b.id) : b.budget, chars: out.has(b.id) ? size(out.get(b.id)) : 0, kept: out.has(b.id) && size(out.get(b.id)) > 0 }));
  return { messages, report, size: messages.reduce((a, m) => a + clen(m.content), 0), memory: ctx.note.memory || null, life: ctx.note.life || null, events: ctx.note.events || null, known: ctx.note.known || null, activity: ctx.note.activity || null,
    preset: ctx.note.preset || null, lore: ctx.note.lore || null, current: ctx.note.current || null,
    
    pictured: (out.has('history') && ctx.note.pictured) || [] };
}
function assemble(opts={}){ return buildContext(opts).messages; }

Object.assign(core, { cardManner, personaNote, chatSignals, LANG_NAME, chatLanguage, herPronouns, CONTEXT_BUDGET, modelTuning, contextBlocks, setContextBlock,
  resetContextBlocks, buildContext, assemble, messageParts, partsReady, partsDue, herTurn, partsDecide, answersHer, partsGone });
})(globalThis[Symbol.for('modu.core')]);
