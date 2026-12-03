// ---------- 声音 (browser voice) ----------
function voices(){
  if (!('speechSynthesis' in window)) return [];
  const all = speechSynthesis.getVoices().filter(v => /^zh|^en/i.test(v.lang));
  return all.filter(v => /^zh/i.test(v.lang)).concat(all.filter(v => !/^zh/i.test(v.lang)));
}
// his voice is a man's unless she picks another (voice.js): a known male voice, else one not known to
// be a woman's; none → nothing is read, and she is told once where to pick one
const VOICE = window.ModuVoice;
// a bad default voice is worse than none: no voice at all unless his card
// or his params carry an approved one: then no 朗读, no 声音, no 说话 or 声音 in the call, and nothing is read
function voiceOffered(){ return !!(VOICE && VOICE.offered && VOICE.offered(S.card || null, M.params ? M.params.get() : null)); }
function voiceApproved(){ return VOICE && VOICE.approved ? VOICE.approved(S.card || null, M.params ? M.params.get() : null) : null; }
function showVoice(){
  const on = voiceOffered();
  for (const el of [$('voiceBtn'), $('voiceSwitch2'), $('callMic'), $('callSpk'), document.querySelector('#s-home .app[data-go="voice"]')]) if (el) el.style.display = on ? '' : 'none';
  if (!on && current === 'voice') go('home');
}
M.on(ev => { if (ev === 'loaded' || ev === 'params') showVoice(); });
showVoice();
// the dev face page (设置 → 开发者) reads his lines aloud only when he has an approved device voice and her voice
// switch is on: then the link names that voice (?voice=on&vname=); otherwise it opens silent (the face page is off by default)
$('faceLink').onclick = () => {
  const a = voiceApproved(), v = a && look.voice && (!a.engine || a.engine === 'browser') ? hisVoice('') : null;
  $('faceLink').href = '../face/index.html' + (v && v.name ? '?voice=on&vname=' + encodeURIComponent(v.name) : '');
};
function hisVoice(t){ const a = voiceApproved(); return VOICE ? VOICE.pick(('speechSynthesis' in window) ? speechSynthesis.getVoices() : [], { lang: (a && a.lang) || VOICE.langOf(t), name: look.voiceName || (a && a.name) || '' }) : null; }
let toldNoMale = false;
// cb.start / cb.end let the video call move his mouth while the voice plays
function speak(t, cb = {}, waited){
  if (!('speechSynthesis' in window) || !voiceOffered()) { if (cb.end) cb.end(false); return; }
  // the list of voices comes a moment after the page opens (Chrome): wait for it once, so the first message
  // is not read by the browser's default voice (often a woman's)
  if (!waited && !speechSynthesis.getVoices().length && speechSynthesis.addEventListener){
    let done = false; const go = () => { if (done) return; done = true; speechSynthesis.removeEventListener('voiceschanged', go); speak(t, cb, true); };
    speechSynthesis.addEventListener('voiceschanged', go); setTimeout(go, 1500); return;
  }
  const u = new SpeechSynthesisUtterance(plain(t));
  const v = hisVoice(t);
  if (!v && speechSynthesis.getVoices().length) { if (!toldNoMale) { toldNoMale = true; toast(T('voice.nomale.toast')); } if (cb.end) cb.end(false); return; }
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = VOICE && VOICE.langOf(t) === 'en' ? 'en-US' : 'zh-CN';
  u.rate = Number(look.rate) || 1;
  let started = false;
  u.onstart = () => { started = true; if (cb.start) cb.start(); };
  u.onend = u.onerror = () => { if (cb.end) cb.end(started); };
  speechSynthesis.cancel(); speechSynthesis.speak(u);
  // no voice within 3 s (none installed, or audio still locked): say so, the caller falls back
  if (cb.end) setTimeout(() => { if (!started) { speechSynthesis.cancel(); cb.end(false); } }, 3000);
}
const RATES = () => [['0.8', T('voice.rate.slow')], ['1', T('voice.rate.normal')], ['1.25', T('voice.rate.fast')]];
function renderVoice(){
  $('voiceSw').classList.toggle('on', !!look.voice);
  const vs = voices(), dflt = hisVoice('你好');
  const chosen = look.voiceName && vs.some(v => v.name === look.voiceName) ? look.voiceName : dflt ? dflt.name : '';
  $('voicePick').innerHTML = vs.length ? (chosen ? '' : `<option value="" selected>${esc(T('voice.nomale'))}</option>`) + vs.map(v => `<option ${v.name === chosen ? 'selected' : ''}>${esc(v.name)}</option>`).join('') : `<option>${esc(T('voice.voice.default'))}</option>`;
  $('vRate').textContent = (RATES().find(r => Number(r[0]) === Number(look.rate)) || RATES()[1])[1] + ' ›';
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { if (current === 'voice') renderVoice(); };
$('voiceSwitch').onclick = () => { look.voice = !look.voice; saveLook(); renderVoice(); };
$('voicePick').onchange = () => { look.voiceName = $('voicePick').value; saveLook(); };
$('voiceTry').onclick = () => { const last = lastHis(); speak(last ? last.mes : T('voice.try.default')); };

