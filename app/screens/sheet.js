// ---------- small shared bits ----------
function toast(t){ const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1800); }
// a sheet slides up under her finger, so the second tap of a fast double tap (on 开始) would land on whatever
// button is passing. Every sheet takes no tap for SHEET_GUARD ms after it opens (a tap that began then is dropped whole);
// a button that cannot be undone (data-danger: 替换, 删除) takes only a tap that began on it (or a keyboard / screen-reader
// press, which has no pointer), and is never put where the tap that opened the sheet was. Only her own taps are held (isTrusted): a page's own .click() goes through.
const SHEET_GUARD = 350;
let sheetAt = -1e9, sheetDown = null, downEarly = false, lastTap = null;
const sheetFresh = () => performance.now() - sheetAt < SHEET_GUARD;
document.addEventListener('pointerdown', e => { if (e.isTrusted) lastTap = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
for (const t of ['pointerdown', 'mousedown', 'touchstart']) $('scrim').addEventListener(t, e => {
  if (!e.isTrusted) return;
  if (sheetFresh()){ if (t === 'pointerdown'){ downEarly = true; sheetDown = null; } e.stopPropagation(); return; }
  if (t === 'pointerdown'){ downEarly = false; sheetDown = e.target; }
}, { capture: true, passive: true });
$('scrim').addEventListener('click', e => {
  const early = downEarly; downEarly = false;
  if (!e.isTrusted) return;
  const danger = e.target.closest && e.target.closest('[data-danger]');
  // after the guard, a click with no pointer (e.detail 0: Enter / Space, a screen reader) is her own deliberate press
  if (sheetFresh() || early || (danger && e.detail !== 0 && !(sheetDown && danger.contains(sheetDown)))){ e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
// the danger button is moved off the spot of the opening tap (above the other buttons, else below them): measured where the
// sheet will stop, not where it is in its slide
function dangerAway(el){
  const tap = lastTap && performance.now() - lastTap.t < 1500 ? lastTap : null;
  if (!tap) return;
  const dy = (() => { try { return new DOMMatrix(getComputedStyle(el).transform).m42 || 0; } catch { return 0; } })();
  for (const b of el.querySelectorAll('[data-danger]')){
    const under = () => { const r = b.getBoundingClientRect(); return tap.x >= r.left - 8 && tap.x <= r.right + 8 && tap.y >= r.top - dy - 24 && tap.y <= r.bottom - dy + 24; };
    if (!under()) continue;
    const others = [...el.querySelectorAll('button:not([data-danger])')].filter(x => x.parentNode === b.parentNode);
    if (others.length){ others[0].before(b); if (!under()) continue; others[others.length - 1].after(b); if (!under()) continue; }
    b.style.marginTop = '64px';
  }
}
function sheet(html, onReady){
  if (!$('scrim').classList.contains('open')) pushExtra(sheetUndo);   // the system back closes the sheet only
  $('sheet').innerHTML = html; $('scrim').classList.add('open');
  sheetAt = performance.now(); sheetDown = null; downEarly = false;
  if (onReady) onReady($('sheet'));
  dangerAway($('sheet'));
}
// a sheet nobody asked for just now (the keep-him line, the default char's question) never replaces an open
// one: it waits until that one is closed
const sheetQueue = [];
function sheetLater(html, onReady){ sheetQueue.push([html, onReady]); nextSheet(); }
function nextSheet(){ if (!sheetQueue.length || $('scrim').classList.contains('open')) return; const [h, f] = sheetQueue.shift(); sheet(h, f); }
function sheetUndo(){ $('scrim').classList.remove('open'); if (sheetQueue.length) setTimeout(nextSheet, 260); }
function closeSheet(){ dropExtraAt(lastExtra(x => x.undo === sheetUndo)); sheetUndo(); }   // its history entry goes too, wherever it stands
$('scrim').addEventListener('click', e => { if (e.target === $('scrim') || e.target.closest('[data-close]')) closeSheet(); });
function esc(s){ return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function soonCard(k){
  if (SOON_PAGE[k] && BETA_SOON['app:' + k]) { go('app:' + k); return; }   // a held app's tile opens its 开发中 page
  if (!SOON_ICON[k]) return;
  sheet(`<h3><svg class="ic"><use href="#${SOON_ICON[k]}"/></svg>${esc(T('soon.' + k + '.title'))}<span class="tag">${esc(T('tag.soon'))}</span></h3><p>${esc(T('soon.' + k + '.text'))}</p><button class="btn" data-close>${esc(T('ok'))}</button>`);
}
// the 开发中 page: the thing's name and icon, 这个功能还在开发中, one line on what it will be, and
// (for 游戏 and 视频通话) one button to what she can do now (五子棋, the chat)
function renderSoon(){
  const p = SOON_PAGE[soonKey] || {}, name = S.name || '';
  $('soonTitle').textContent = T('soon.page.' + soonKey + '.title');
  $('soonIcon').setAttribute('href', '#' + (p.icon || 'i-dots'));
  $('soonText').textContent = T('soon.page.' + soonKey, { name });
  $('soonGo').hidden = !p.go;
  if (p.go){ $('soonGo').textContent = T('soon.page.' + soonKey + '.go', { name }); $('soonGo').onclick = () => go(p.go); }
  $('s-soon').dataset.what = soonKey;
  // 信箱: when they have letters, one line that every one is kept (they are in his folder; the app is only held)
  $('soonKept').hidden = true;
  if (soonKey === 'mail') Promise.resolve().then(() => M.records.list('letter')).then(l => {   // (a remote core's records are calls: never read as a value)
    if (current !== 'soon' || soonKey !== 'mail' || !(Array.isArray(l) && l.some(r => r && r.text))) return;
    $('soonKept').textContent = T('soon.page.mail.kept'); $('soonKept').hidden = false;
  }).catch(() => {});   // not data-soon: that is a 开发中 tile's tap
}
$('soonBack').onclick = () => go(soonFrom && soonFrom !== 'soon' ? soonFrom : 'home');
// One sheet with choices; returns via cb(value).
function choose(title, items, value, cb){
  sheet(`<h3>${esc(title)}</h3><div class="opts">${items.map(([v, label, dim]) => `<button data-v="${esc(v)}" class="${v === value ? 'on' : ''}" ${dim ? 'disabled style="opacity:.45"' : ''}>${esc(label)}</button>`).join('')}</div><button class="btn2" data-close>${esc(T('cancel'))}</button>`,
    el => el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { closeSheet(); cb(b.dataset.v); }));
}
const WEEK = ['周日','周一','周二','周三','周四','周五','周六'];
const pad = n => String(n).padStart(2,'0');
function hm(d){ return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function md(d){ return `${d.getMonth()+1}月${d.getDate()}日`; }
function iso(d){ return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function stampText(d){
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return hm(d);
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return '昨天 ' + hm(d);
  return (d.getFullYear() === now.getFullYear() ? '' : d.getFullYear() + '年') + md(d) + ' ' + hm(d);
}
function dayText(isoDay){ const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDay || ''); if (!m) return ''; return `${Number(m[2])}月${Number(m[3])}日`; }
function plain(t){ return t.replace(/\*([^*]+)\*/g, '').replace(/\s+/g, ' ').trim() || t; }
// a preview (lock screen, home, chat list) shows his photo tag as [照片], never the tag's raw text
const preview = t => plain(M.photoTags ? M.photoTags(t, T('chat.photo')).text : t);
function setAvatars(){
  for (const el of document.querySelectorAll('[data-av]')) el.style.backgroundImage = S.avatarURL ? `url("${S.avatarURL}")` : '';
  for (const el of document.querySelectorAll('[data-name]')) el.textContent = S.name;
}
function lastHis(){ return [...S.msgs].reverse().find(m => !m.is_user && !cardKind(m)); }
function greeting(h){ return T(h < 5 ? 'greet.night' : h < 11 ? 'greet.morning' : h < 13 ? 'greet.noon' : h < 18 ? 'greet.afternoon' : h < 23 ? 'greet.evening' : 'greet.night'); }

