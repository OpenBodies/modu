// ---------- 设置 → 应用: each app's own options (apps 0.6, ModuApps.options) ----------
// 设置 has one 应用 list: a row for every ready app that declared options (index.json order), then the screens that are
// not apps and declared theirs (the chat). A row opens #appopts, which draws each option by its kind: a switch, a choice,
// a number, two times (time-range), a line of text. A kind it does not know is not drawn (its default holds). A contact
// option is his, the one open now, under 和<name>; a phone option is this phone's. Each says whether he is told. The
// screen brings its own section, so the page needs no markup for it beyond the list's box in 设置.
const AO = A && A.options ? A.options : null;
const AO_KINDS = ['switch', 'choice', 'number', 'time-range', 'text'];
let aoId = '';
try { aoId = sessionStorage.getItem('modu-appopts') || ''; } catch {}
const aoEl = document.createElement('section');
aoEl.className = 'screen'; aoEl.id = 's-appopts'; aoEl.hidden = true;
aoEl.innerHTML = `<div class="pad-top"></div>
  <div class="bar"><button class="back" data-go="settings" aria-label="back"><svg class="ic"><use href="#i-back"/></svg></button><div class="title" id="aoTitle"></div></div>
  <div class="list" id="aoList"></div>`;
$('scrim').parentNode.insertBefore(aoEl, $('scrim'));
// what each kind's value reads as, in her words (and in the line he is told)
function aoValue(o, v){
  const name = S.name || '';
  if (o.kind === 'switch') return T(v ? 'options.on' : 'options.off');
  if (o.kind === 'choice'){ const c = (o.choices || []).find(x => x.value === v); return c ? T(c.title, { name }) : ''; }
  if (o.kind === 'time-range') return Array.isArray(v) && v[0] && v[0] !== v[1] ? T('options.range', { from: v[0], to: v[1] }) : T('options.range.none');
  return v == null ? '' : String(v);
}
// a told option's line, for him (the registry logs it, what: 'option')
if (AO) AO.teller(({ id, option, value }) => {
  const e = AO.list().find(x => x.id === id);
  return T('options.told.line', { app: e ? T(e.title) : id, title: T(option.title, { name: S.name || '' }), value: aoValue(option, value) });
});
const aoShown = o => AO_KINDS.includes(o.kind) && (!o.dev || DEV) && (o.scope !== 'contact' || !!S.name);
// the 应用 box in 设置: one row per app with an option she can see now; none, no box
function renderAppOptsBox(){
  const box = $('appOptsBox'), list = $('appOptsList'); if (!box || !list) return;
  const rows = AO && S.name ? AO.list().filter(e => e.options.some(aoShown)) : [];
  list.innerHTML = rows.map(e => `<button class="opt" data-appopts="${esc(e.id)}"><span class="ao-app">${e.icon ? `<svg class="ic"><use href="#${esc(e.icon)}"/></svg>` : ''}<span></span></span><span class="val">›</span></button>`).join('');
  [...list.querySelectorAll('[data-appopts]')].forEach((b, i) => { b.querySelector('.ao-app > span').textContent = T(rows[i].title); b.onclick = () => openAppOpts(rows[i].id); });
  box.hidden = !rows.length;
}
function openAppOpts(id){ aoId = id; try { sessionStorage.setItem('modu-appopts', id); } catch {} go('appopts'); }
function aoRow(o, v){
  const name = S.name || '', told = T(o.told ? 'options.told.yes' : 'options.told.no', { name });
  const sub = esc([o.foot ? T(o.foot, { name }) : '', told].filter(Boolean).join(' · '));
  const head = `<span class="ao-two"><span>${esc(T(o.title, { name }))}</span><small>${sub}</small></span>`;
  const k = esc(o.key);
  if (o.kind === 'switch') return `<button class="opt" data-ao="${k}">${head}<span class="switch${v ? ' on' : ''}"></span></button>`;
  if (o.kind === 'number') return `<label class="opt" data-ao="${k}">${head}<input type="number" inputmode="decimal" value="${esc(v)}"${Number.isFinite(o.min) ? ` min="${o.min}"` : ''}${Number.isFinite(o.max) ? ` max="${o.max}"` : ''}${Number.isFinite(o.step) ? ` step="${o.step}"` : ''}></label>`;
  if (o.kind === 'text') return `<label class="opt" data-ao="${k}">${head}<input value="${esc(v)}" maxlength="500" spellcheck="false"></label>`;
  return `<button class="opt" data-ao="${k}">${head}<span class="val">${esc(aoValue(o, v))} ›</span></button>`;
}
function renderAppOpts(){
  const e = AO && S.name ? AO.list().find(x => x.id === aoId) : null;
  if (!e){ go('settings', { nav: 'replace' }); return; }
  const name = S.name || '', shown = e.options.filter(aoShown);
  $('aoTitle').textContent = T(e.title);
  const group = (scope, title) => {
    const os = shown.filter(o => o.scope === scope); if (!os.length) return '';
    return `<div class="gtitle">${esc(title)}</div><div class="group" data-scope="${scope}">${os.map(o => aoRow(o, AO.get(e.id, o.key))).join('')}</div>`;
  };
  $('aoList').innerHTML = group('contact', T('options.group.contact', { name })) + group('phone', T('options.group.phone'));
  for (const el of $('aoList').querySelectorAll('[data-ao]')){
    const o = e.options.find(x => x.key === el.dataset.ao); if (!o) continue;
    const put = async v => { if (!(await AO.set(e.id, o.key, v))) toast(T('options.bad')); if (current === 'appopts') renderAppOpts(); };
    if (o.kind === 'switch') el.onclick = () => put(!AO.get(e.id, o.key));
    else if (o.kind === 'choice'){
      const cs = o.choices || [];
      el.onclick = () => choose(T(o.title, { name }), cs.map((c, i) => [String(i), T(c.title, { name })]), String(cs.findIndex(c => c.value === AO.get(e.id, o.key))), i => put(cs[Number(i)].value));
    }
    else if (o.kind === 'time-range') el.onclick = () => aoRange(T(o.title, { name }), AO.get(e.id, o.key), put);
    else { const inp = el.querySelector('input'); inp.onchange = () => put(o.kind === 'number' ? Number(inp.value) : inp.value); }
  }
}
// two times, any two: 从 HH:MM 到 HH:MM; the same time twice is none
function aoRange(title, v, cb){
  const [a, b] = Array.isArray(v) ? v : ['', ''];
  sheet(`<h3>${esc(title)}</h3><div class="ao-range"><label><span>${esc(T('options.range.from'))}</span><input type="time" data-from value="${esc(a)}"></label><label><span>${esc(T('options.range.to'))}</span><input type="time" data-to value="${esc(b)}"></label></div>
    <button class="btn" data-save>${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('[data-save]').onclick = () => {
      const f = el.querySelector('[data-from]').value.slice(0, 5), t = el.querySelector('[data-to]').value.slice(0, 5);
      if (!/^\d\d:\d\d$/.test(f) || !/^\d\d:\d\d$/.test(t)){ toast(T('options.range.bad')); return; }
      closeSheet(); cb([f, t]);
    };
  });
}
new MutationObserver(() => { if (!aoEl.hidden) renderAppOpts(); }).observe(aoEl, { attributes: true, attributeFilter: ['hidden'] });
// a companion opened or an app registered: 设置 and this page draw again
if (A) A.on(ev => { if (ev !== 'options' && ev !== 'apps') return; if (current === 'settings') renderAppOptsBox(); else if (current === 'appopts') renderAppOpts(); });
