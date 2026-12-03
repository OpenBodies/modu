// ---------- 聊天 ----------
const STICKERS = { joy:'m-joy', sadness:'m-sadness', anger:'m-anger', surprise:'m-surprise', relief:'m-relief' };
// each of his moods is a standard phone emoji, not a drawn sticker (words.txt mood.<mood>.emoji; empty = none)
const moodEmoji = e => STICKERS[e] ? T('mood.' + e + '.emoji') : null;
function bubble(text, me){
  const d = document.createElement('div'); d.className = 'b ' + (me ? 'me' : 'ta');
  // c.ai and 酒馆 write actions between asterisks; show them quieter, without the asterisks
  for (const part of text.split(/(\*[^*]+\*)/)){
    if (!part) continue;
    if (/^\*[^*]+\*$/.test(part)) { const s = document.createElement('span'); s.className = 'act'; s.textContent = part.slice(1, -1); d.appendChild(s); }
    else d.appendChild(document.createTextNode(part));
  }
  return d;
}
// 美化 → 表情: 'line' (the line-drawn sticker), 'kaomoji' (颜文字 from kaomoji.txt), 'both'
function sticker(e){
  const id = STICKERS[e]; if (!id || look.sticker === 'kaomoji') return null;
  const em = moodEmoji(e); if (em === '') return null;
  // an emoji is shown at text size (.sticker.emo), not as a big tile; only a drawn sticker stays big
  const d = document.createElement('div'); d.className = em ? 'sticker emo' : 'sticker'; d.dataset.emotion = e;
  if (em) { const s = document.createElement('span'); s.className = 'emoji'; s.textContent = em; d.appendChild(s); }
  else d.innerHTML = `<svg class="ic"><use href="#${id}"/></svg>`;
  return d;
}
// every reply carries his mood (for the body and his face), but the chat shows it as a sticker (or
// kaomoji) only now and then: when his mood changed since his reply before, and with at least three replies of his
// between two stickers. Read in chat order (renderChat starts it again), so the same chat always shows the same ones.
let moodPrev = '', moodGap = 9;
function moodTurn(m){
  const e = m.extra && m.extra.modu_emotion; if (!e) return false;
  const show = !!STICKERS[e] && e !== moodPrev && moodGap >= 3;
  moodPrev = e; moodGap = show ? 0 : moodGap + 1;
  return show;
}
// his mood as a kaomoji under his bubbles (kaomoji.js; the same reply always gets the same one)
function kao(m){
  const e = m.extra && m.extra.modu_emotion;
  if (!STICKERS[e] || (look.sticker !== 'kaomoji' && look.sticker !== 'both') || !window.ModuKaomoji) return null;
  const t = window.ModuKaomoji.pick(e, `${m.send_date}|${m.mes}`); if (!t) return null;
  const d = document.createElement('div'); d.className = 'kao'; d.dataset.emotion = e; d.textContent = t; return d;
}
// 心声: what he thinks and does not say (extra.modu_inner), a quiet line under his reply,
// closed until she taps it. 聊天 ⋯ → 心声 switches it off (then it is not asked for either).
function inner(m){
  const t = m.extra && m.extra.modu_inner; if (!t || look.inner === 'off') return null;
  const d = document.createElement('button'); d.type = 'button'; d.className = 'inner';
  d.setAttribute('aria-expanded', 'false'); d.setAttribute('aria-label', T('chat.inner.tap'));
  d.innerHTML = `<span class="inner-k">${esc(T('chat.inner'))}</span><span class="inner-t"></span>`;
  d.onclick = () => { const open = d.getAttribute('aria-expanded') !== 'true'; d.setAttribute('aria-expanded', String(open)); d.querySelector('.inner-t').textContent = open ? t : ''; };
  return d;
}
// Chat cards: a message with extra.modu_card = { app, … } is drawn by that app.
// Its card(msg, ctx) gives { icon, title, sub, foot, done } (or a Promise of it); the page draws the card
// and redraws it when a record of the app's types changes; a tap calls its cardTap(msg, ctx). Without the
// app, or when card() gives nothing, the message is a plain bubble.
function cardApp(m){ const c = m && m.extra && m.extra.modu_card, a = c && typeof c.app === 'string' && A.get(c.app); return a && typeof a.card === 'function' ? a : null; }
function appCard(m){
  const a = cardApp(m); if (!a) return null;
  const d = document.createElement('button'); d.type = 'button'; d.className = 'appcard ' + (m.is_user ? 'me' : 'ta'); d.dataset.card = a.id; d.modu = m;
  d.onclick = () => { if (typeof a.cardTap === 'function') { try { a.cardTap(m, appCtx()); } catch(e){ console.error(e); } } };
  fillCard(d); return d;
}
async function fillCard(d){
  const a = A.get(d.dataset.card); let v = null;
  try { v = a && await a.card(d.modu, appCtx()); } catch(e){ console.error(e); }
  if (!v) { if (!d.childElementCount && d.parentNode) d.replaceWith(bubble(d.modu.mes, d.modu.is_user)); return; }
  d.innerHTML = `<i><svg class="ic"><use href="#${esc(v.icon || a.icon)}"/></svg></i><span class="ac-m"><b class="ac-t"></b><small class="ac-s"></small></span><small class="ac-f"></small>`;
  d.querySelector('.ac-t').textContent = v.title || ''; d.querySelector('.ac-s').textContent = v.sub || ''; d.querySelector('.ac-f').textContent = v.foot || '';
  d.classList.toggle('done', !!v.done);
}
// A neutral card (a 酒馆 system message with extra.modu_card.kind) is a grey line in the middle of the chat,
// not her bubble and not his: 'summary' (an app session's end) and 'invite' (his invitation)
function cardKind(m){ const c = m && m.is_system && m.extra && m.extra.modu_card; return c && (c.kind === 'summary' || c.kind === 'invite') ? c.kind : ''; }
function neutralCard(m){
  const k = cardKind(m); if (!k) return null;
  const d = document.createElement('div'); d.className = 'sysline cardline ' + k; d.dataset.kind = k;
  const c = m.extra.modu_card, a = c.app && A.get(c.app); if (a) d.dataset.app = a.id;
  d.textContent = m.mes;
  if (k === 'invite' && window.ModuScheduler) return ModuScheduler.inviteCard(d, m);   // 好啊 / 下次吧
  // an app with cardTap may open its card (通话's transcript): the line is then a button
  if (a && typeof a.cardTap === 'function'){
    d.classList.add('tap'); d.setAttribute('role', 'button'); d.tabIndex = 0;
    d.onclick = () => { try { const r = a.cardTap(m, appCtx()); if (r && r.catch) r.catch(e => console.error(e)); } catch(e){ console.error(e); } };
    d.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); d.click(); } };
  }
  return d;
}
let lastStampAt = 0;
function stamp(m, to = $('log')){
  const d = M.msgDate(m);
  if (d && (!lastStampAt || lastStampAt === -1 || d - lastStampAt > 5 * 60 * 1000)) { const s = document.createElement('div'); s.className = 'stamp'; s.textContent = stampText(d); to.appendChild(s); }
  // a message with no time (or only one that cannot be true) is marked once as 时间不详, never given a time
  if (!d && lastStampAt !== -1) { const s = document.createElement('div'); s.className = 'stamp'; s.textContent = T('chat.stamp.undated'); to.appendChild(s); }
  lastStampAt = d || -1;
}
// what he does is a quiet line in the chat with no bubble (美化 → 他的动作 off: not shown, not asked for)
function actLine(t){ const d = document.createElement('div'); d.className = 'actline'; d.textContent = t; return d; }
// a photo he sends (a tag in his words, core photoTags; his greeting too) is a bubble of its own, [照片] and what it
// shows, never the raw "[照片: …]" text. The tag is lifted out first, before the display regex (which breaks lines after a 。)
// and before the reply is cut into bubbles, so a 。 inside it cannot split it
const PHOTO_MARK = '\u0001';
function hisParts(m){
  const ph = M.photoTags ? M.photoTags(m.mes, `\n${PHOTO_MARK}\n`) : { text: m.mes, photos: [] };
  ph.text = shown(ph.text, 'him');
  let k = 0;
  return M.splitParts(ph.text, { name: S.name, pronoun: M.pronouns().zh, actions: look.actions !== 'off' })
    .map(p => p.text === PHOTO_MARK ? { kind: 'photo', text: ph.photos[k++] || '' } : p.text.includes(PHOTO_MARK) ? { kind: p.kind, text: p.text.split(PHOTO_MARK).join(T('chat.photo')) } : p);
}
function photoEl(cap){
  const d = bubble(T('chat.photo'), false); d.dataset.photo = '';
  if (cap) { const s = document.createElement('span'); s.className = 'act'; s.textContent = ' ' + cap; d.appendChild(s); }
  return d;
}
// display-side regex (the card's own, else Modu's default) changes only what the screen shows, as text;
// the stored chat stays as it is. Its markers are read here: the mood is already his sticker, an unknown marker is dropped
// Nothing left of his words: what Modu's own cleaning leaves of
// them, perhaps nothing (then no bubble), never the raw text with a card's machinery in it; hers falls back to as she typed it
function shown(t, who){
  if (!M.regex || !t) return t;
  const r = M.regex.markers(M.regex.display(t, { who }));
  if (r.text || who !== 'him' || !M.regex.clean) return r.text || t;
  return M.regex.markers(M.regex.clean(t)).text;
}
// His last words as a preview shows them (home, the lock screen, the 聊天 list, the call's caption and voice): cleaned as his
// bubbles are, '' when nothing of his is left. other: a companion who is not open (no script of his card's runs here,
// Modu's own cleaning only, with his name for {{char}})
function hisLine(mes, o = {}){
  const t = String(mes == null ? '' : mes);
  if (!t || !M.regex) return t;
  return o.other ? (M.regex.clean ? M.regex.markers(M.regex.clean(t, { char: o.name || '' })).text : t) : shown(t, 'him');
}
// a reply of his with nothing left to show once a card's machinery is out: a grey line in the phone's words, drawn from
// his saved message each time (so after a reload too), never saved itself and never his bubble
function emptyLine(){ const d = document.createElement('div'); d.className = 'sysline rawempty'; d.textContent = T('chat.raw.empty', { name: S.name }); return d; }
const partEl = p => p.kind === 'act' ? actLine(p.text) : p.kind === 'photo' ? photoEl(p.text) : bubble(p.text, false);
// ----- 线下: a scene turn drawn as prose -----
// His turn in 线下 (extra.modu_where 'scene', ModuCore.scene) is prose: one paragraph per line he wrote, never cut into
// bubbles. No mark is carried through the cleaning (a mark can be in his text, and a card's display regex can cut it).
// Each line is cleaned on its own, as his bubbles are (shown), and a line the regex breaks at a 。 is put back together;
// the whole turn is cleaned too, and a line is kept only when what is left of it is still in what is left of the whole, so
// a block that spans lines (a card's status panel in a code fence) goes even where no line of it looks like machinery.
// Drawn as text only (bubble's own text nodes and action spans), never as HTML.
// → the paragraphs left ([] when nothing of his is left: then the grey line, as for a bubble)
const isSceneMsg = m => !!(m && M.scene && typeof M.scene.isScene === 'function' && M.scene.isScene(m));
const flatOf = t => String(t == null ? '' : t).replace(/\s+/g, '');
// cleaned as his bubbles are (shown: the display regex, and Modu's cleaning when nothing is left), the lines the regex
// breaks put back together; his *actions* and his 。 stay, as prose has them. → one string
const sceneClean = t => String(shown(t, 'him') || '').split('\n').map(x => x.trim()).filter(Boolean).join('');
function sceneParas(m){
  const lines = M.scene.paragraphs(m.mes); if (!lines.length) return [];
  const whole = sceneClean(m.mes), all = flatOf(whole);   // as he wrote it, blank lines and all: the cleaning reads paragraphs
  if (!all) return [];
  const out = [];
  for (const l of lines){ const p = sceneClean(l); if (p && all.includes(flatOf(p))) out.push(p); }
  // nothing matched line by line (the whole was rewritten in another way): what is left of the whole, as one paragraph
  return out.length ? out : [whole];
}
function proseEl(paras){
  const d = document.createElement('div'); d.className = 'prose';
  for (const p of paras){ const q = document.createElement('p'); q.append(...bubble(p, false).childNodes); d.appendChild(q); }
  return d;
}
// his scene turn: the prose (or the grey line), his 心声; his mood is read for the sticker order but no sticker is drawn
function sceneTurnEls(m){
  moodTurn(m);
  const ps = sceneParas(m), out = [ps.length ? proseEl(ps) : null].filter(Boolean);
  if (!ps.length && m.mes) out.push(emptyLine());
  const n = inner(m); if (n) out.push(n);
  return out;
}
// the quiet mark where texting turns into a scene and back (chat cards and app cards left out); lastWhere is read in chat
// order, as the stamps are (chatStateAt sets it for a window). The line is `.sysline.scenemark.in` into the scene and
// `.sysline.scenemark.out` back to texting (INTERFACES, "The chat (the page)"). Never 'chat' or 'scene': 'chat' is the
// chat log's own class (.chat: padding, overflow, flex:1), and on the line it cut the text in half or grew a tall blank
// block; 'scene' is her scene bubble's class (.b.me.scene), so a rule for her bubble would land on the line too
let lastWhere = 'chat';
function sceneMark(m, log){
  if (!m || cardKind(m) || cardApp(m) || m.is_system) return;
  const w = isSceneMsg(m) ? 'scene' : 'chat';
  if (w !== lastWhere){ const s = document.createElement('div'); s.className = 'sysline scenemark ' + (w === 'scene' ? 'in' : 'out'); s.textContent = T(w === 'scene' ? 'chat.scene.mark.in' : 'chat.scene.mark.out', { name: S.name }); log.appendChild(s); }
  lastWhere = w;
}
// ----- end: 线下 -----
// His reply is shown as several short bubbles and action lines (core.js splitParts); history appears at once.
// drawn: the messages on screen now. Her message joins the chat before it is saved and is announced after, so a redraw
// during a slow save (已读 arriving, on a long chat) has drawn it already, and the announcement must not draw it again.
let drawn = new WeakSet();
function addMsg(m, log = $('log')){
  drawn.add(m);
  stamp(m, log); sceneMark(m, log);
  const nc = neutralCard(m); if (nc) { log.appendChild(nc); return; }
  const card = appCard(m); if (card) { log.appendChild(card); return; }
  if (!m.is_user && isSceneMsg(m)) { for (const e of sceneTurnEls(m)) log.appendChild(e); return; }   // 线下: prose
  if (m.is_user) { const hb = bubble(shown(m.mes, 'her'), true); if (isSceneMsg(m)) hb.classList.add('scene'); log.appendChild(hb); if (unsent(m)) log.appendChild(unsentLine('', doorFailed(m))); const rm = window.ModuScheduler && ModuScheduler.readMark(m); if (rm) log.appendChild(rm); return; }
  const parts = hisParts(m);
  for (const part of parts) log.appendChild(partEl(part));
  if (!parts.length && m.mes) log.appendChild(emptyLine());
  const mood = moodTurn(m);
  const st = mood && sticker(m.extra.modu_emotion); if (st) log.appendChild(st);
  const k = mood && kao(m); if (k) log.appendChild(k);
  const n = inner(m); if (n) log.appendChild(n);
}
// A new reply arrives one bubble after another, with his typing between them.
let playing = Promise.resolve();
function playMsg(m){
  setReplyComing(true);
  playing = playing.then(async () => {
    const log = $('log'); stamp(m); sceneMark(m, log);
    const nc = neutralCard(m); if (nc) { nc.classList.add('pop'); log.appendChild(nc); log.scrollTop = 1e9; return; }
    const card = appCard(m); if (card) { card.classList.add('pop'); log.appendChild(card); log.scrollTop = 1e9; return; }
    // 线下: his scene turn comes as one piece of prose, no typing between parts
    if (isSceneMsg(m)) { for (const [i, e] of sceneTurnEls(m).entries()) { if (i && e.classList.contains('inner')) await wait(400); e.classList.add('pop'); log.appendChild(e); log.scrollTop = 1e9; } return; }
    const parts = hisParts(m), mood = moodTurn(m);
    if (!parts.length && m.mes) { const e = emptyLine(); e.classList.add('pop'); log.appendChild(e); log.scrollTop = 1e9; }
    for (let i = 0; i < parts.length; i++){
      if (i) { showTyping(true); await wait(Math.min(1500, 450 + parts[i].text.length * 35)); showTyping(false); }
      const b = partEl(parts[i]); b.classList.add('pop'); log.appendChild(b); log.scrollTop = 1e9;
    }
    const st = mood && sticker(m.extra.modu_emotion); if (st) { await wait(300); st.classList.add('pop'); log.appendChild(st); log.scrollTop = 1e9; }
    const k = mood && kao(m); if (k) { await wait(st ? 150 : 300); k.classList.add('pop'); log.appendChild(k); log.scrollTop = 1e9; }
    const n = inner(m); if (n) { await wait(400); n.classList.add('pop'); log.appendChild(n); log.scrollTop = 1e9; }
  }).finally(() => setReplyComing(false));
  return playing;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
// a long chat (a 20k-message import) is drawn as a window, the latest CHAT_WIN messages, and earlier
// ones in small batches (CHAT_MORE, one per task, so a slow phone never freezes for long) while she is within CHAT_NEAR of
// the top, her place kept. Stamps and stickers read the chat in order, so a window starts from the state a full draw would
// have had there, and looks the same. go('chat') starts at the latest window; a redraw (心声 switched, 已读 arriving) keeps
// what was drawn and where she was.
