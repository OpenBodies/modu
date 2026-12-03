// ---------- 问题报告: the report (core report.js, INTERFACES "The report") ----------
// One screen, #report: her tester code (asked once, kept), the self-check (check.html) and the report itself, shown as
// it will go, then one button. With an inbox set (ModuCore.report.inbox / setSender) the button sends it; until then it
// copies it, to paste in the group. A core of her own without the report: the screen says so and offers the self-check.
// The screen brings its own section, so the page needs no markup for it; it draws itself each time it is shown.
const RP = 'report' in M ? M.report : null;   // asked with `in`: a core of one's own (a remote one) may not have it
let rpLast = null, rpBusy = false;
const rpEl = document.createElement('section');
rpEl.className = 'screen'; rpEl.id = 's-report'; rpEl.hidden = true;
rpEl.innerHTML = `<div class="pad-top"></div>
  <div class="bar"><button class="back" data-go="home" aria-label="back"><svg class="ic"><use href="#i-back"/></svg></button><div class="title" data-t="report.title"></div></div>
  <div class="list">
    <div class="foot" data-t="report.lead"></div>
    <div class="group rp-ask" id="rpAsk" hidden>
      <p class="rp-asktext" data-t="report.code.ask"></p>
      <label class="opt"><span data-t="report.code"></span><input id="rpCode" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" data-tp="report.code.place"></label>
      <button class="opt" id="rpCodeSave"><span data-t="report.code.save"></span><span class="val">›</span></button>
      <button class="opt" id="rpCodeSkip"><span data-t="report.code.skip"></span><span class="val">›</span></button>
    </div>
    <div class="group">
      <button class="opt" id="rpCodeRow"><span data-t="report.code"></span><span class="val" id="rpCodeVal"></span></button>
      <a class="opt" id="rpCheck" href="check.html#report"><span class="rp-two"><span data-t="report.check"></span><small id="rpCheckSub"></small></span><span class="val">›</span></a>
    </div>
    <pre class="rp-text" id="rpText"></pre>
    <button class="btn" id="rpGo"></button>
    <div class="foot" id="rpFoot"></div>
  </div>`;
$('scrim').parentNode.insertBefore(rpEl, $('scrim'));
const rpQ = id => rpEl.querySelector('#' + id);
function reportAsk(show){
  rpQ('rpAsk').hidden = !show;
  if (show) rpQ('rpCode').value = RP ? RP.tester() : '';
}
// the button is busy while the report is being made (it then copies the text she sees, made a moment ago)
function reportBusy(on){ rpBusy = on; rpQ('rpGo').disabled = on; rpQ('rpGo').setAttribute('aria-busy', on ? 'true' : 'false'); }
let rpSendFailed = false, rpRound = 0;
const reportSends = () => !!RP && RP.canSend() && !rpSendFailed;
async function reportRender(){
  if (!RP){
    rpQ('rpText').textContent = T('report.none'); rpQ('rpGo').hidden = true; rpQ('rpCodeRow').hidden = true; rpQ('rpFoot').textContent = '';
    rpQ('rpCheckSub').textContent = T('report.check.sub'); return;
  }
  const code = RP.tester();
  rpQ('rpCodeVal').textContent = (code || T('report.code.none')) + ' ›';
  if (!RP.asked() && rpQ('rpAsk').hidden) reportAsk(true);   // asked once: until she saves a code or says she has none
  const c = RP.checkFound();
  rpQ('rpCheckSub').textContent = c ? T('report.check.at', { at: c.at || '?', no: c.no }) : T('report.check.none');
  const send = reportSends();
  rpQ('rpGo').textContent = T(send ? 'report.send' : 'report.copy');
  rpQ('rpFoot').textContent = send ? '' : T('report.noinbox');
  rpQ('rpText').textContent = rpLast ? rpLast.text : T('report.making');
  const round = ++rpRound; reportBusy(true);
  let r = null; try { r = await RP.make({ version: VERSION }); } catch {}
  if (round !== rpRound) return;   // a newer drawing is on its way
  rpLast = r; reportBusy(false);
  if (!rpEl.hidden) rpQ('rpText').textContent = rpLast ? rpLast.text : T('report.fail');
}
// the old way to copy: the text selected and the browser's copy; false when it would not
function reportExec(){
  try {
    const r = document.createRange(); r.selectNodeContents(rpQ('rpText')); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    return !!(document.execCommand && document.execCommand('copy'));
  } catch { return false; }
}
// copy inside her tap, before anything is awaited: an iPhone allows the clipboard only there. The clipboard, else the
// old way; when neither takes it, the text stays selected and she is told to hold it
function reportCopyNow(t){
  if (navigator.clipboard && navigator.clipboard.writeText){
    let p; try { p = navigator.clipboard.writeText(t); } catch { p = Promise.reject(new Error('clipboard')); }
    p.then(() => toast(T('report.copied')), () => { if (reportExec()) toast(T('report.copied')); else toast(T('report.hold')); });
    return;
  }
  toast(T(reportExec() ? 'report.copied' : 'report.hold'));
}
rpQ('rpGo').onclick = () => {
  if (!RP || rpBusy) return;
  if (!rpLast){ toast(T('report.fail')); reportRender(); return; }   // it could not be made: said, and tried again
  // copy (also the tap after a failed send; the one after that sends again)
  if (!reportSends()){ reportCopyNow(rpLast.text); rpSendFailed = false; reportRender(); return; }
  reportBusy(true);
  (async () => {
    let r = null; try { r = await RP.make({ version: VERSION }); } catch {}
    if (!r){ toast(T('report.fail')); reportBusy(false); return; }
    rpLast = r; rpQ('rpText').textContent = r.text;
    const s = await RP.send({ report: r });
    if (s.sent) toast(T('report.sent'));
    else { rpSendFailed = true; toast(T('report.send.fail')); }   // the next tap copies (a tap of her own: the clipboard allows it)
    reportBusy(false); reportRender();
  })().catch(() => { toast(T('report.fail')); reportBusy(false); });
};
rpQ('rpCodeRow').onclick = () => { reportAsk(rpQ('rpAsk').hidden); if (!rpQ('rpAsk').hidden) rpQ('rpCode').focus(); };
rpQ('rpCodeSave').onclick = () => {
  const v = rpQ('rpCode').value.trim();
  if (!v){ toast(T('report.code.bad')); return; }
  const kept = RP && RP.setTester(v);
  if (!kept){ toast(T('report.code.bad')); return; }
  rpQ('rpCode').blur(); reportAsk(false); toast(T('report.code.saved')); reportRender();
};
rpQ('rpCode').addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); rpQ('rpCodeSave').click(); } });
rpQ('rpCodeSkip').onclick = () => { if (RP) RP.setTester(''); rpQ('rpCode').blur(); reportAsk(false); reportRender(); };
// drawn each time the screen is shown (go('report') shows it by its id, s-report)
new MutationObserver(() => { if (!rpEl.hidden) reportRender(); }).observe(rpEl, { attributes: true, attributeFilter: ['hidden'] });
