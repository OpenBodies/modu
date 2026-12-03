function persist(){ M.saveSettings(settings); }
for (const b of document.querySelectorAll('[data-provider]')) b.onclick = () => {
  if (b.dataset.provider === settings.provider) return;   // tapping the one already chosen changes nothing
  settings.provider = b.dataset.provider;
  if (settings.provider === 'local') Object.assign(settings, { endpoint: M.DEFAULT_SETTINGS.endpoint, model: M.DEFAULT_SETTINGS.model, key:'' });
  else Object.assign(settings, { service: M.modelServices[0].id, endpoint: M.modelServices[0].endpoint, model:'' });   // OpenRouter first, as most bring
  persist(); renderSettings(); $('vConn').textContent = '›'; showWhy($('connWhy'), null); showWhy($('fetchWhy'), null); showWhy($('serviceWhy'), null);
};
// --- the service by name, its model list, and what went wrong in plain words ------------------------------
// 设置 → 模型 and 小事用的模型 (app/scheduler.js, through window.ModuModelSetup) share these.
function svcName(id){ return T('model.svc.' + (id || 'own')); }
// which service a setting is: the one she picked, else the one its address is (an older setting has only an address), else 自己填
function svcOf(s){ return (s && s.service) || (s && M.serviceOf(s.endpoint)) || 'own'; }
// no model yet: nothing saved and no model on this site (askLocal below), 其他模型服务 with no service and no address
function noModelYet(s){ return !!s && s.provider === 'custom' && !s.service && !String(s.endpoint || '').trim(); }
function pickService(cur, cb){ choose(T('model.svc.pick'), [...M.modelServices.map(x => [x.id, svcName(x.id)]), ['own', svcName('own')]], cur, cb); }
// she picked a service: its address is filled in (自己填 keeps one she typed); a model name of another service means nothing
// here, and one service's key never goes to another, so a real change clears the key too. → true when a key
// was cleared (the line under the row says so)
function useService(s, id){
  const was = svcOf(s), known = M.modelServices.find(x => x.id === id);
  s.service = id;
  if (known) s.endpoint = known.endpoint; else if (M.serviceOf(s.endpoint) !== 'own') s.endpoint = '';
  if (id === was) return false;
  s.model = '';
  const had = !!String(s.key || '').trim(); s.key = '';
  return had;
}
// one line she can act on (words.txt model.err.<code>), and the whole of what the service said, for 复制原文 (never her key)
function errWords(e){
  if (!(e && e.code)) return String((e && e.message) || e);   // an error with no code (a host's own) says what it says
  const k = 'model.err.' + e.code, w = T(k); return w !== k ? w : String(e.message || e);
}
const rawOf = (e, s) => e && (e.detail || e.status) ? [`${T('settings.modelname')}: ${(s && s.model) || ''}`, `${T('settings.endpoint')}: ${M.normEndpoint(s && s.endpoint)}`, e.detail || `HTTP ${e.status}`].join('\n') : '';
async function copyText(t){
  try { await navigator.clipboard.writeText(t); toast(T('model.copied')); return; } catch {}
  sheet(`<h3>${esc(T('model.copy'))}</h3><textarea rows="8" readonly style="font-size:12.5px">${esc(t)}</textarea><button class="btn2" data-close>${esc(T('ok'))}</button>`, el => { const ta = el.querySelector('textarea'); ta.focus(); ta.select(); });
}
// what a tap found, kept under its row until the next tap: { text, raw? }. The raw text shows with the developer switch on;
// 复制原文 is there for everyone, to paste where she asks for help.
function showWhy(el, o){
  if (!el) return;
  if (!o){ el.hidden = true; el.textContent = ''; return; }
  el.hidden = false; el.dataset.state = o.raw ? 'bad' : 'ok';
  el.innerHTML = `<span class="say"></span>` + (o.raw ? `<small class="raw" data-dev></small><button class="copy" type="button">${esc(T('model.copy'))}</button>` : '');
  el.querySelector('.say').textContent = o.text;
  if (o.raw){ const r = el.querySelector('.raw'); r.textContent = o.raw; r.hidden = !DEV; el.querySelector('.copy').onclick = () => copyText(o.raw); }
}
const money = n => n >= 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n * 1000) / 1000);
// the list as a sheet: a search box (OpenRouter's has several hundred), the first 60 that match, each with its price when the
// service gives one; a tap is the choice → onPick(model)
function modelSheet(list, cur, onPick){
  const priced = list.some(m => m.price);
  sheet(`<h3>${esc(T('model.fetch.title'))}</h3><input type="search" id="mSearch" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(T('model.fetch.search'))}">
    <div class="mnote" id="mCount"></div><div class="opts mlist" id="mList"></div>${priced ? `<div class="mnote">${esc(T('model.fetch.price'))}</div>` : ''}<button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    const box = el.querySelector('#mList'), q = el.querySelector('#mSearch'), count = el.querySelector('#mCount');
    const draw = () => {
      const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const hits = list.map((m, i) => [m, i]).filter(([m]) => words.every(w => (m.id + ' ' + m.name).toLowerCase().includes(w)));
      const shown = hits.slice(0, 60);
      box.innerHTML = shown.map(([m, i]) => {
        const sub = [m.name !== m.id ? m.name : '', m.free ? T('model.fetch.free') : m.price ? `$${money(m.price.in)} / $${money(m.price.out)}` : ''].filter(Boolean).join(' · ');
        return `<button type="button" data-i="${i}" class="${m.id === cur ? 'on' : ''}"><span><span>${esc(m.id)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
      }).join('') || `<div class="mnote">${esc(T('model.fetch.none'))}</div>`;
      count.textContent = hits.length > shown.length ? T('model.fetch.more', { n: hits.length, shown: shown.length }) : T('model.fetch.count', { n: hits.length });
      for (const b of box.querySelectorAll('[data-i]')) b.onclick = () => { closeSheet(); onPick(list[Number(b.dataset.i)]); };
    };
    q.oninput = draw; draw();
  });
}
// 拉取模型 for a setting s ({ endpoint, key, model }): val = the row's value span, why = the line under it
async function fetchModels(s, val, why, onPick){
  val.textContent = T('model.fetch.working'); showWhy(why, null);
  let list;
  try { list = await M.listModels(s); }
  catch(e){ val.textContent = '›'; showWhy(why, { text: errWords(e), raw: rawOf(e, s) }); return; }
  val.textContent = '›';
  if (!list.length) return showWhy(why, { text: T('model.fetch.empty') });
  modelSheet(list, s.model, m => { onPick(m); showWhy(why, { text: T('model.fetch.picked', { model: m.id }) }); });
}
// the host of an address ('' for none): a key belongs to one host
function hostOf(u){ try { return new URL(String(u || '')).host.toLowerCase(); } catch { return ''; } }
window.ModuModelSetup = { svcName, svcOf, pickService, useService, errWords, rawOf, showWhy, fetchModels, hostOf };
// 用量 (app/scheduler.js) names the model she is on: drawn again when it changes
const usageAgain = () => { if (window.ModuScheduler && ModuScheduler.usingAgain) ModuScheduler.usingAgain(); };
$('sService').onclick = () => pickService(noModelYet(settings) ? '' : svcOf(settings), id => {
  const cleared = useService(settings, id); persist(); renderSettings(); showWhy($('fetchWhy'), null); usageAgain();
  showWhy($('serviceWhy'), cleared ? { text: T('model.key.cleared') } : null);
});
$('fetchModels').onclick = () => fetchModels(settings, $('vFetch'), $('fetchWhy'), m => { settings.model = m.id; persist(); $('sModel').value = m.id; usageAgain(); });
$('sEndpoint').onchange = () => {
  const was = hostOf(settings.endpoint); settings.endpoint = M.normEndpoint($('sEndpoint').value); $('sEndpoint').value = settings.endpoint;
  // under 自己填, another host (relay A → relay B) never gets A's key
  const cleared = !!(was && hostOf(settings.endpoint) !== was && String(settings.key || '').trim()); if (cleared){ settings.key = ''; $('sKey').value = ''; }
  persist(); if (cleared) showWhy($('serviceWhy'), { text: T('model.key.cleared') });
};
$('sModel').onchange = () => { settings.model = $('sModel').value.trim(); persist(); usageAgain(); showWhy($('fetchWhy'), null); };   // the 已选好 X line would no longer be true
$('sKey').onchange = () => { settings.key = $('sKey').value; persist(); showWhy($('serviceWhy'), null); };
$('sToken').onchange = () => { settings.token = $('sToken').value.trim(); persist(); };
$('sWindow').onchange = () => { settings.window = Number($('sWindow').value) || 40; persist(); };
$('sBridge').onchange = () => { settings.bridge = $('sBridge').value.trim(); persist(); M.bridgeConnect(settings.bridge); };
// 记住 off, chosen by her (here or on the first-run sheet), is kept as one plain mark, never her settings: the first-run sheet
// starts with 记住 on, except for someone who turned it off
// The mark is the page's own (like modu-dev): the core's prefs are not on its public face, so a host that passes its own
// prefs keeps her settings there and this mark in the page's localStorage (INTERFACES §10).
const KEEP_OFF = 'modu-remember-off';
function choseOff(){ try { return localStorage.getItem(KEEP_OFF) === '1'; } catch { return false; } }
function markKeep(on){ try { if (on) localStorage.removeItem(KEEP_OFF); else localStorage.setItem(KEEP_OFF, '1'); } catch {} }
$('rememberBtn').onclick = () => { settings.remember = !settings.remember; markKeep(settings.remember); persist(); renderSettings(); };
// what it found stays under the row in plain words (not a toast cut to 40 characters and gone in 1.8 s),
// until she taps again; on success it names the model that answered, so she can see which one she is on
$('testConn').onclick = async () => {
  const why = $('connWhy');
  $('vConn').textContent = T('settings.test.working'); showWhy(why, null);
  try {
    if (settings.provider === 'custom' && !String(settings.model || '').trim()) throw Object.assign(new Error(T('model.err.nomodel')), { code: 'nomodel' });
    await M.testConnection(settings); $('vConn').textContent = T('settings.test.ok');
    showWhy(why, { text: T('model.test.ok', { model: settings.model }) });
    // with a companion open, also check that his whole card reached the model
    if (M.store.name){
      $('vConn').textContent = T('settings.test.card.working');
      const r = await M.checkCardArrived(settings);
      $('vConn').textContent = T(r.ok ? 'settings.test.card.ok' : 'settings.test.card.bad');
      if (!r.ok) showWhy(why, { text: T(r.whole ? 'settings.test.card.name' : 'settings.test.card.cut', { name: M.store.name }) });
    }
  }
  catch(e){ $('vConn').textContent = T('settings.test.fail'); showWhy(why, { text: errWords(e), raw: rawOf(e, settings) }); }
};

// --- a model before the first message -------------------------------------------------------------------------------
// 本机 here. The core's own default is unchanged (DEFAULT_SETTINGS: 本机 at localModelAddress(location)),
// so any other page on the core keeps it. Modu's page decides what an absent setting means for her: on the PC itself
// (file:, or plain http on 127.0.0.1 / localhost / [::1]: her own PC) 本机 as always. Anywhere else it asks
// once, quietly, whether a model server answers at that address (page and model behind one front door, his VM): a non-empty
// model list from GET …/models (3 s at most), or a 401 / 403 in JSON (a model server that wants its token: her first send
// says so and 去设置模型 opens 设置) is 'yes', and 本机 stays. Anything else (404, a web page, an empty list, no answer) is 'no':
// with nothing saved, the page's setting for this visit becomes no model yet (其他模型服务, no address), so nothing is sent
// and her first message opens the sheet. A server that answers only /chat/completions and not /models cannot be told
// from a static site without sending her words: it gets the sheet too, and 本机 is one tap away in 设置 (developer switch).
// Asked at the start when nothing is saved (remember is off: loadSettings marks a saved one), or when a saved 本机 has no
// token of its own; a saved 'no' keeps what she saved and her first message opens the sheet with a plain line.
const ON_PC = location.protocol === 'file:' || (location.protocol === 'http:' && /^(127\.0\.0\.1|localhost|\[::1\])$/i.test(location.hostname));
let localHere = ON_PC ? 'yes' : 'unknown', localAsk = null;
const localMine = s => !!String((s && s.token) || '').trim();   // a saved 本机 with its own token is her own setup: never second-guessed
function askLocal(){
  if (localAsk) return localAsk;
  const s = { provider:'local', endpoint: M.DEFAULT_SETTINGS.endpoint, token: String(settings.token || '').trim() };
  const late = new Promise(r => setTimeout(() => r('no'), 3000));
  localAsk = Promise.race([Promise.resolve().then(() => M.listModels(s)).then(l => Array.isArray(l) && l.length ? 'yes' : 'no', e => /^HTTP 40[13] \s*[{[]/.test(String((e && e.detail) || '')) ? 'yes' : 'no'), late]).then(v => {
    localHere = v;
    // nothing saved and no model here: no model yet, for this visit (saved only if she turns 记住 on later)
    if (v === 'no' && !settings.remember && settings.provider === 'local'){ Object.assign(settings, { provider:'custom', endpoint:'', model:'' }); if (current === 'settings') renderSettings(); }
    return v;
  });
  return localAsk;
}
if (!ON_PC && settings.provider === 'local' && !localMine(settings)) askLocal();
// What is still missing before her chat turn can go: '' when nothing is, 'wait' while the quiet ask above is out, else
// 'local' (a saved 本机 that does not answer here), 'service', 'key' or 'model'. 自己填 may need no key and no model name (a
// relay of her own that picks one: a saved address with no model was always sent as it is).
function modelMissing(s){
  if (!s) return '';
  if (s.provider === 'local'){
    if (ON_PC || localMine(s) || localHere === 'yes') return '';
    return localHere === 'no' ? 'local' : 'wait';
  }
  if (!String(s.endpoint || '').trim()) return 'service';
  const own = svcOf(s) === 'own';
  if (!own && !String(s.key || '').trim()) return 'key';
  if (!own && !String(s.model || '').trim()) return 'model';
  return '';
}
// her message, with no model set up: nothing is sent (no failure, no 消息发送失败). One sheet asks for a model in plain
// words; what she typed stays in the box and goes as soon as a model answers. Every other send goes on as before.
let herTurn = 0;   // when her last chat message went to the model: its failure is told in a sheet (modelerror below)
const sendGo = $('sendForm').onsubmit;
$('sendForm').onsubmit = e => {
  const text = $('text').value.trim(), miss = text && current === 'chat' ? modelMissing(settings) : '';
  if (miss && e && e.preventDefault) e.preventDefault();
  if (miss === 'wait'){ toast(T('first.model.asking')); askLocal().then(() => { if (current === 'chat' && $('text').value.trim() === text) $('sendForm').onsubmit({ preventDefault(){} }); }); return; }
  if (miss){ modelFirst(true); return; }
  if (text) herTurn = Date.now();
  return sendGo(e);
};
// the sheet: 1 a service by name (its address filled in, never shown), 2 its key with where to get one, 3 a model from
// its list or typed. 连接 asks the model once (测试连接); only an answer saves it. 自己填 and 本机 stay in 设置.
// What she filled in is kept for this visit (fmDraft, never saved) until a model answers, so the model list, 以后再说 or a
// closed sheet loses nothing. waiting: she has a message in the box, sent once a model answers.
let fmDraft = null;
function modelFirst(waiting){
  const name = S.name || '';
  const had = settings.provider === 'custom' && M.modelServices.some(x => x.id === svcOf(settings)) && String(settings.endpoint || '').trim();
  const d = fmDraft || (fmDraft = Object.assign(had ? { service: svcOf(settings), endpoint: settings.endpoint, key: settings.key || '', model: settings.model || '' } : { service: '', endpoint: '', key: '', model: '' }, { remember: !!settings.remember || !choseOff() }));
  sheet(`<div class="fmodel"><h3></h3><p class="fm-note" hidden></p><p class="fm-text"></p>
    <div class="fm-step" data-fstep="svc"></div><div class="opts fm-svc">${M.modelServices.map(x => `<button type="button" data-fsvc="${esc(x.id)}"><span>${esc(svcName(x.id))}</span></button>`).join('')}</div>
    <div class="fm-step" data-fstep="key"></div><small class="fm-how" id="fmHow"></small>
    <small class="fm-here" id="fmHere"></small>
    <input type="password" id="fmKey" autocomplete="off" spellcheck="false" autocapitalize="off">
    <div class="fm-step" data-fstep="model"></div>
    <div class="opts fm-pick"><button type="button" id="fmFetch"><span></span><span class="val" id="fmFetchVal">›</span></button></div>
    <div class="opt why" id="fmFetchWhy" hidden></div>
    <input type="text" id="fmModel" autocomplete="off" spellcheck="false" autocapitalize="off">
    <div class="opts fm-keep"><button type="button" id="fmRemember"><span><span></span><small class="fm-keepsay"></small></span><span class="switch"></span></button></div>
    <div class="opt why" id="fmWhy" hidden></div>
    <button class="btn" id="fmGo"></button><button class="btn2" id="fmMore"></button><button class="btn2" data-close></button></div>`, el => {
    const q = id => el.querySelector('#' + id), mine = el.querySelector('.fmodel');
    el.querySelector('h3').textContent = T('first.model.title', { name });
    // a saved 本机 that does not answer on this site: said first, in plain words
    if (settings.provider === 'local'){ const n = el.querySelector('.fm-note'); n.hidden = false; n.textContent = T('first.model.nolocal', { name }); }
    el.querySelector('.fm-text').textContent = T('first.model.text', { name });
    for (const s of el.querySelectorAll('[data-fstep]')) s.textContent = T('first.model.' + s.dataset.fstep);
    q('fmKey').placeholder = T('first.model.key.ph'); q('fmModel').placeholder = T('first.model.model.ph');
    q('fmFetch').firstChild.textContent = T('first.model.pick');
    q('fmRemember').firstChild.firstChild.textContent = T('first.model.remember');
    q('fmHere').textContent = T('first.model.remember.here');
    q('fmGo').textContent = T(waiting ? 'first.model.go' : 'first.model.go.nomsg');
    q('fmMore').textContent = T('first.model.more'); el.querySelector('[data-close]').textContent = T('first.model.later');
    const draw = () => {
      for (const b of el.querySelectorAll('[data-fsvc]')) b.classList.toggle('on', b.dataset.fsvc === d.service);
      q('fmHow').textContent = d.service ? T('model.how.' + d.service) : T('first.model.need.svc');
      q('fmKey').value = d.key; q('fmModel').value = d.model;
      q('fmRemember').lastChild.classList.toggle('on', d.remember);
      el.querySelector('.fm-keepsay').textContent = T(d.remember ? 'first.model.remember.on' : 'first.model.remember.off');
    };
    for (const b of el.querySelectorAll('[data-fsvc]')) b.onclick = () => {
      const x = M.modelServices.find(s => s.id === b.dataset.fsvc); if (!x || x.id === d.service) return;
      // one service's key and model names never go to another
      Object.assign(d, { service: x.id, endpoint: x.endpoint, key: '', model: '' }); showWhy(q('fmFetchWhy'), null); showWhy(q('fmWhy'), null); draw();
    };
    q('fmKey').oninput = () => { d.key = q('fmKey').value.trim(); };
    q('fmModel').oninput = () => { d.model = q('fmModel').value.trim(); };
    q('fmRemember').onclick = () => { d.remember = !d.remember; markKeep(d.remember); draw(); };
    const need = () => !d.service ? 'svc' : !d.key ? 'key' : !d.model ? 'model' : '';
    q('fmFetch').onclick = () => {
      const n = need(); if (n === 'svc' || n === 'key'){ showWhy(q('fmFetchWhy'), { text: T('first.model.need.' + n) }); return; }
      // the list is a sheet of its own: it comes back here with the model she tapped
      fetchModels(Object.assign({}, settings, { provider:'custom' }, d), q('fmFetchVal'), q('fmFetchWhy'), m => { d.model = m.id; modelFirst(waiting); });
    };
    q('fmMore').onclick = () => { closeSheet(); go('settings'); };
    q('fmGo').onclick = async () => {
      const n = need(); if (n){ showWhy(q('fmWhy'), { text: T('first.model.need.' + n) }); return; }
      const use = Object.assign({}, settings, { provider:'custom', service: d.service, endpoint: d.endpoint, key: d.key, model: d.model });
      q('fmGo').disabled = true; q('fmGo').textContent = T('first.model.working'); showWhy(q('fmWhy'), null);
      try { await M.testConnection(use); }
      catch(e){ q('fmGo').disabled = false; q('fmGo').textContent = T(waiting ? 'first.model.go' : 'first.model.go.nomsg'); showWhy(q('fmWhy'), { text: errWords(e), raw: rawOf(e, use) }); return; }
      Object.assign(settings, { provider:'custom', service: d.service, endpoint: d.endpoint, key: d.key, model: d.model, remember: d.remember });
      fmDraft = null; persist(); usageAgain(); toast(T('first.model.ok'));
      // only this sheet closes (an answer that comes late never closes another one)
      if (mine.isConnected && $('scrim').classList.contains('open')) closeSheet();
      if (current === 'settings') renderSettings();
      if (waiting && current === 'chat' && $('text').value.trim()) $('sendForm').onsubmit({ preventDefault(){} });
    };
    draw();
  });
}
// her message did not reach him: what happened and what to do next, in one sheet, while she is in his chat. The chat
// keeps its own 消息发送失败 under her message; this says why. Only for her own turn (herTurn), never a side call's.
const FAIL_NEXT = { net:'net', busy:'later', server:'later', key:'setup', credit:'setup', denied:'setup', policy:'setup', model:'setup', nomodel:'setup', address:'setup', notmodel:'setup', noaddress:'setup', long:'again', thought:'again', filtered:'again', empty:'again' };
M.on((ev, data) => {
  // her turn is over once he answered, did not answer, is asleep, or the turn ended (idle comes after its modelerror)
  if ((ev === 'message' && data && !data.is_user) || ev === 'noreply' || ev === 'deferred' || (ev === 'phase' && data === 'idle')) { herTurn = 0; return; }
  // own: the call was hers (her chat turn passes extra.own); a side call failing meanwhile is not her message
  if (ev !== 'modelerror' || !data || !data.own || !herTurn || current !== 'chat' || Date.now() - herTurn > 6e5) return;
  herTurn = 0;
  const name = S.name || '', next = FAIL_NEXT[data.code] || 'again';
  sheetLater(`<h3></h3><p class="fm-what"></p><p class="fm-next"></p>${next === 'setup' ? '<button class="btn" id="cfSetup"></button>' : ''}<button class="btn2" data-close></button>`, el => {
    el.querySelector('h3').textContent = T('chat.fail.title', { name });
    el.querySelector('.fm-what').textContent = errWords({ code: data.code, message: '' });
    el.querySelector('.fm-next').textContent = T('chat.fail.next.' + next, { name });
    el.querySelector('[data-close]').textContent = T('chat.fail.ok');
    // 本机 or her own address: her own brain is fixed in 设置, never swapped for a cloud service from here
    const b = el.querySelector('#cfSetup'), hers = settings.provider === 'local' || svcOf(settings) === 'own';
    if (b){ b.textContent = T('chat.fail.setup'); b.onclick = () => { closeSheet(); if (hers) go('settings'); else setTimeout(() => modelFirst(false), 260); }; }
  });
});
