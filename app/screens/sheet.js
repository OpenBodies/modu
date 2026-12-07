
function toast(t){ const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1800); }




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
  
  if (sheetFresh() || early || (danger && e.detail !== 0 && !(sheetDown && danger.contains(sheetDown)))){ e.stopImmediatePropagation(); e.preventDefault(); }
}, true);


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
  if (!$('scrim').classList.contains('open')) pushExtra(sheetUndo);   
  clearTimeout(sheetGone); sheetShut = false;   
  $('sheet').innerHTML = html; $('scrim').classList.add('open');
  sheetAt = performance.now(); sheetDown = null; downEarly = false;
  if (onReady) onReady($('sheet'));
  dangerAway($('sheet'));
}


const sheetQueue = [];
function sheetLater(html, onReady){ sheetQueue.push([html, onReady]); nextSheet(); }
function nextSheet(){ if (!sheetQueue.length || $('scrim').classList.contains('open')) return; const [h, f] = sheetQueue.shift(); sheet(h, f); }



let sheetGone = 0, sheetShut = false;
function sheetFramesOut(){ if (sheetShut && !$('scrim').classList.contains('open')) for (const f of $('sheet').querySelectorAll('iframe')) f.remove(); }
new MutationObserver(sheetFramesOut).observe($('sheet'), { childList: true, subtree: true });
function sheetUndo(){
  $('scrim').classList.remove('open');
  clearTimeout(sheetGone); sheetGone = setTimeout(() => { sheetShut = true; sheetFramesOut(); }, 300);
  if (sheetQueue.length) setTimeout(nextSheet, 260);
}
function closeSheet(){ dropExtraAt(lastExtra(x => x.undo === sheetUndo)); sheetUndo(); }   
$('scrim').addEventListener('click', e => { if (e.target === $('scrim') || e.target.closest('[data-close]')) closeSheet(); });
function esc(s){ return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function soonCard(k){
  if (SOON_PAGE[k] && BETA_SOON['app:' + k]) { go('app:' + k); return; }   
  if (!SOON_ICON[k]) return;
  sheet(`<h3><svg class="ic"><use href="#${SOON_ICON[k]}"/></svg>${esc(T('soon.' + k + '.title'))}<span class="tag">${esc(T('tag.soon'))}</span></h3><p>${esc(T('soon.' + k + '.text'))}</p><button class="btn" data-close>${esc(T('ok'))}</button>`);
}


function renderSoon(){
  const p = SOON_PAGE[soonKey] || {}, name = S.name || '';
  $('soonTitle').textContent = T('soon.page.' + soonKey + '.title');
  $('soonIcon').setAttribute('href', '#' + (p.icon || 'i-dots'));
  $('soonText').textContent = T('soon.page.' + soonKey, { name });
  $('soonGo').hidden = !p.go;
  if (p.go){ $('soonGo').textContent = T('soon.page.' + soonKey + '.go', { name }); $('soonGo').onclick = () => go(p.go); }
  $('s-soon').dataset.what = soonKey;
  
  $('soonKept').hidden = true;
  if (soonKey === 'mail') Promise.resolve().then(() => M.records.list('letter')).then(l => {   
    if (current !== 'soon' || soonKey !== 'mail' || !(Array.isArray(l) && l.some(r => r && r.text))) return;
    $('soonKept').textContent = T('soon.page.mail.kept'); $('soonKept').hidden = false;
  }).catch(() => {});   
}
$('soonBack').onclick = () => go(soonFrom && soonFrom !== 'soon' ? soonFrom : 'home');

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

const preview = t => { t = M.photoTags ? M.photoTags(t, T('chat.photo')).text : t; return plain(window.ModuStickers ? ModuStickers.tags(t, T('chat.sticker')).text : t); };
function setAvatars(){
  for (const el of document.querySelectorAll('[data-av]')) el.style.backgroundImage = S.avatarURL ? `url("${S.avatarURL}")` : '';
  for (const el of document.querySelectorAll('[data-name]')) el.textContent = S.name;
}

function lastHis(){ return [...S.msgs].reverse().find(m => !m.is_user && !cardKind(m) && !(m.extra && m.extra.modu_deleted)); }
function greeting(h){ return T(h < 5 ? 'greet.night' : h < 11 ? 'greet.morning' : h < 13 ? 'greet.noon' : h < 18 ? 'greet.afternoon' : h < 23 ? 'greet.evening' : 'greet.night'); }

