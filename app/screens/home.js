// ---------- 桌面 ----------
function renderHome(){
  setAvatars(); renderPresence();
  const last = lastHis();
  // nobody open is not always nobody here: she may have contacts that did not open, a list that would not read, or a
  // default companion that did not arrive
  const empty = M.contactsUnread ? 'home.unread' : M.contacts.length ? 'home.closed' : M.firstRunError ? 'home.first.fail' : 'home.nobody';
  $('lastLine').textContent = last ? preview(M.splitBubbles(hisLine(last.mes)).pop() || hisLine(last.mes)) || T('chat.raw.empty', { name: S.name }) : S.name ? '' : T(empty + '.sub');   // cleaned as his bubbles; nothing left: the chat's grey words
  if (!S.name) document.querySelector('.w.him b').textContent = T(empty);
  const d = last && M.msgDate(last); $('lastTime').textContent = d ? stampText(d) : '';
  const since = M.togetherSince();
  $('days').textContent = since ? T('home.days', { n: Math.floor((new Date(iso(new Date())) - new Date(iso(since))) / 864e5) + 1 }) : '';
  $('days').hidden = !since;
  $('musicBy').textContent = T('music.by', { name: S.name });
  renderMusic();
  renderCal(); renderTodo();
}
// page 2 and the dots. An app from apps/<id>/ that says it is ready takes its tile; the rest stay 开发中.
function renderPage2(){
  for (const a of A.list(2)) if (!SOON_ICON[a.id]) { SOON_APPS.push([a.id, a.icon]); SOON_ICON[a.id] = a.icon; }
  // the apps that work come first; the 开发中 ones share one row at the bottom of the page
  const ready = SOON_APPS.filter(([k]) => { const a = A.get(k); return a && a.status === 'ready'; });
  const soon = SOON_APPS.filter(x => !ready.includes(x));
  $('soonGrid').innerHTML = ready.map(([k]) => { const a = A.get(k);
    return `<button class="app" data-app="${k}"><i><svg class="ic"><use href="#${a.icon}"/></svg></i><span data-t="${esc(a.title)}"></span></button>`; }).join('');
  $('soonRow').innerHTML = soon.map(([k, ic]) =>
    `<button class="app soon" data-soon="${k}"><i><svg class="ic"><use href="#${ic}"/></svg></i><span data-t="app.${k}"></span><span class="tag" data-t="tag.soon"></span></button>`).join('');
  for (const el of document.querySelectorAll('#soonGrid [data-t], #soonRow [data-t]')) el.textContent = T(el.dataset.t);
  for (const id of badges.keys()) drawBadge(id);
}
// an app's screen: an empty <section> made the first time it opens
function appScreen(id){
  let el = $('s-app-' + id);
  if (!el){ el = document.createElement('section'); el.className = 'screen appscreen'; el.id = 's-app-' + id; el.hidden = true; $('s-home').parentNode.appendChild(el); }
  return el;
}
renderPage2(); A.on(ev => { if (ev === 'apps') renderPage2(); });
$('pages').addEventListener('scroll', () => { const i = Math.round($('pages').scrollLeft / $('pages').clientWidth); $('dots').querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', i === j)); }, { passive:true });
$('dots').onclick = e => { const b = e.target.closest('[data-page]'); if (b) $('pages').scrollTo({ left: Number(b.dataset.page) * $('pages').clientWidth, behavior:'smooth' }); };
// 一起听 (home widget): a ready app with the id 'music' and a widget(ctx) fills this
// widget ({ title, sub, playing, at, dur }, seconds) and gets her taps (widgetTap('prev'|'play'|'next', ctx));
// without one, the widget is a demo picture.
function musicApp(){ const a = A.get('music'); return a && a.status === 'ready' && typeof a.widget === 'function' ? a : null; }
const mmss = n => { n = Math.max(0, Math.round(Number(n) || 0)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
function renderMusic(){
  const a = musicApp(); let v = null;
  if (a) { try { v = a.widget(appCtx()); } catch(e){ console.error(e); } }
  $('musicTitle').textContent = v ? v.title || '' : T('music.title');
  if (v) $('musicBy').textContent = v.sub || '';
  $('musicPlayIcon').setAttribute('href', v && v.playing ? '#' + (v.pauseIcon || 'i-play') : '#i-play');
  const dur = v ? Number(v.dur) || 0 : 206, at = v ? Number(v.at) || 0 : 72;
  $('musicProg').style.width = dur ? Math.min(100, at / dur * 100) + '%' : '0%';
  $('musicAt').textContent = mmss(at); $('musicDur').textContent = mmss(dur);
  $('music').classList.toggle('on', !!(v && v.playing));
}
for (const b of document.querySelectorAll('[data-music]')) b.onclick = async e => {
  e.stopPropagation(); const a = musicApp();
  if (!a || typeof a.widgetTap !== 'function') { toast(T('music.soon')); return; }
  try { await a.widgetTap(b.dataset.music, appCtx()); } catch(err){ console.error(err); }
  renderMusic();
};
var musicTimer = 0;   // the song moves on while the home screen shows (a timer only then; the core's one clock is for everything else)
function musicTick(on){ clearInterval(musicTimer); musicTimer = on ? setInterval(() => { if (current === 'home' && musicApp()) renderMusic(); }, 1000) : 0; }

// 日历 and 清单: her calendar and her list are on HER phone, records in her own store
// (myRecords) that the apps 日历 (apps/calendar) and 清单 (apps/todo) own. The page keeps no copy of
// them and no code of its own for them: each widget is drawn from its app's widget(ctx); a tap on a task
// ticks it (widgetTap('tick:<id>')), any other tap opens the app's quick sheet (widgetTap('open'), drawn
// by the app), or the app if it has none.
// Without the app (taken out of index.json) the widget just says it is empty.
function homeApp(id){ const a = A.get(id); return a && a.status === 'ready' && typeof a.widget === 'function' ? a : null; }
const widgetSeq = {};
async function fromApp(id){
  const a = homeApp(id), my = widgetSeq[id] = (widgetSeq[id] || 0) + 1;
  let v = null; if (a) { try { v = await a.widget(appCtx()); } catch(e){ console.error(e); } }
  return my === widgetSeq[id] ? v || {} : null;   // null: a newer draw is on its way
}
async function renderCal(){
  const d = M.now(), v = await fromApp('calendar'); if (!v) return;
  const items = (Array.isArray(v.items) ? v.items : []).slice(0, 2);
  $('cal').innerHTML = `<div class="wd">${esc(WEEK[d.getDay()])}</div><div class="dd">${d.getDate()}</div>` +
    (items.length ? items.map(it => `<div class="ev"><span><small>${esc(it.label || '')}</small><b>${esc(it.what || '')}</b></span></div>`).join('') : `<span class="empty">${esc(T('cal.empty'))}</span>`) +
    // this week as a strip along the bottom, today ringed; with two plans there is no room for it
    (items.length > 1 ? '' : `<div class="wk">${[0,1,2,3,4,5,6].map(i => { const x = new Date(d); x.setDate(d.getDate() - d.getDay() + i); return `<i class="${i === d.getDay() ? 'on' : ''}">${x.getDate()}</i>`; }).join('')}</div>`);
}
async function widgetOpen(id){
  const a = homeApp(id); if (!a) return;
  if (typeof a.widgetTap !== 'function') { go('app:' + id); return; }
  try { await a.widgetTap('open', appCtx()); } catch(err){ console.error(err); }
}
$('cal').onclick = () => widgetOpen('calendar');
async function renderTodo(){
  const v = await fromApp('todo'); if (!v) return;
  const items = Array.isArray(v.items) ? v.items : [], total = Number(v.total) || items.length;
  $('todo').innerHTML = `<div class="wt"><span>${esc(T('todo.title'))}</span><small>${total ? esc(T('todo.left', { n: Number(v.left) || 0 })) : ''}</small></div>` +
    (items.length ? items.slice(0, 4).map(it => `<button class="ti ${it.done ? 'done' : ''}" data-ti="${esc(it.id)}"><span class="ck"></span><span>${esc(it.t)}</span></button>`).join('') : `<span class="empty">${esc(T('todo.empty'))}</span>`);
}
$('todo').onclick = async e => {
  const a = homeApp('todo'); if (!a) return;
  const b = e.target.closest('[data-ti]');
  if (b && typeof a.widgetTap === 'function') { try { await a.widgetTap('tick:' + b.dataset.ti, appCtx()); } catch(err){ console.error(err); } renderTodo(); return; }
  widgetOpen('todo');
};
// her phone changed (in an app, or on the backup's restore): draw the two widgets again
M.on((ev, d) => { if (ev === 'records' && d && d.owner === 'her'){ if (d.type === 'calendar') renderCal(); if (d.type === 'todo') renderTodo(); } });

