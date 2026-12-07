
















(function(){
'use strict';
var LOOK_KEY = 'modu-look';
var LOOK_FIELDS = ['skin', 'night', 'wall', 'bubble', 'font', 'sticker', 'chatBg', 'style', 'icons', 'frame', 'fontLatin'];   
var on = /(?:^\?|&)safe=1(?:&|$)/.test(location.search);   
if (on) document.documentElement.setAttribute('data-safe', '1');

function read(){ try { return JSON.parse(localStorage.getItem(LOOK_KEY) || 'null') || {}; } catch (e) { return {}; } }
function without(o){ var r = {}, k; for (k in o) if (Object.prototype.hasOwnProperty.call(o, k) && LOOK_FIELDS.indexOf(k) < 0) r[k] = o[k]; return r; }

function saved(){ return on ? without(read()) : read(); }

function reset(){
  try { var rest = without(read()); if (Object.keys(rest).length) localStorage.setItem(LOOK_KEY, JSON.stringify(rest)); else localStorage.removeItem(LOOK_KEY); } catch (e) {}
  if (window.ModuLook) window.ModuLook.setUserCSSOn(false);
}

function url(safe){
  var href = location.href, hash = '', i = href.indexOf('#');
  if (i >= 0) { hash = href.slice(i); href = href.slice(0, i); }
  var q = href.indexOf('?'), path = q >= 0 ? href.slice(0, q) : href, parts = q >= 0 ? href.slice(q + 1).split('&') : [], keep = [], j;
  for (j = 0; j < parts.length; j++) if (parts[j] && !/^(safe|skin|night|wall)=/.test(parts[j])) keep.push(parts[j]);
  if (safe) keep.push('safe=1');
  return path + (keep.length ? '?' + keep.join('&') : '') + hash;
}
function enter(){ location.href = url(true); }
function leave(clear){ if (clear) reset(); location.href = url(false); }


var taps = [];
document.addEventListener('pointerdown', function(e){
  var t = e.target;
  if (!(t && t.closest && t.closest('#sbTime, .status'))) return;
  var now = Date.now(), kept = [], i;
  for (i = 0; i < taps.length; i++) if (now - taps[i] < 3000) kept.push(taps[i]);
  kept.push(now); taps = kept;
  if (taps.length >= 5) { taps = []; if (!on) enter(); }
}, true);













var errors = [], t0 = Date.now();
function where(e){
  var f = String(e.filename || '').split('/').pop();
  return f ? ' (' + f + (e.lineno ? ':' + e.lineno + (e.colno ? ':' + e.colno : '') : '') + ')' : '';
}
window.addEventListener('error', function(e){
  if (errors.length >= 6) return;
  var t = e.target;
  if (t && t !== window && t.tagName){   
    if (t.tagName === 'SCRIPT' || t.tagName === 'LINK') errors.push('not loaded: ' + String(t.src || t.href || '').split('/').pop());
    return;
  }
  errors.push(String(e.message || e.error || 'error') + where(e));
  later(4000, true);
}, true);
window.addEventListener('unhandledrejection', function(e){
  if (errors.length < 6) errors.push('promise: ' + String(e.reason && (e.reason.message || e.reason) || 'error'));
});

function engine(){
  var ua = navigator.userAgent || '', out = [], m;
  if ((m = /HuaweiBrowser\/([\d.]+)/.exec(ua))) out.push('华为浏览器 ' + m[1]);
  if ((m = /ArkWeb\/([\d.]+)/.exec(ua))) out.push('ArkWeb ' + m[1]);
  if ((m = /(?:UCBrowser|UBrowser)\/([\d.]+)/.exec(ua))) out.push('UC ' + m[1]);
  if ((m = /MQQBrowser\/([\d.]+)/.exec(ua))) out.push('QQ浏览器 ' + m[1]);
  if ((m = /MicroMessenger\/([\d.]+)/.exec(ua))) out.push('微信 ' + m[1]);
  if ((m = /(?:Chrome|CriOS)\/(\d+)/.exec(ua))) out.push('Chrome ' + m[1]);
  else if ((m = /Version\/([\d.]+)/.exec(ua))) out.push('Safari ' + m[1]);
  if ((m = /(HarmonyOS[^;)]*|Android[^;)]*|iPhone OS [\d_]+|CPU OS [\d_]+)/.exec(ua))) out.push(m[1].replace(/_/g, '.'));
  return out.join(' · ') || ua.slice(0, 90);
}
function ready(){ var p = document.getElementById('phone'); return p && (p.classList ? p.classList.contains('ready') : /\bready\b/.test(p.className)); }
function stuck(){
  if (!document.body) { setTimeout(stuck, 1000); return; }
  if (ready() || document.getElementById('bootFail') || document.getElementById('bootStuck')) return;   
  var phone = document.getElementById('phone');
  if (!phone && document.readyState === 'loading' && Date.now() - t0 < 25000) { setTimeout(stuck, 1000); return; }   
  var meta = document.querySelector('meta[name="modu-version"]'), ver = meta && meta.content || '?';
  var facts = 'Modu ' + ver + ' · ' + engine() + ' · ' + Math.round((Date.now() - t0) / 1000) + 's' +
    (document.readyState === 'complete' ? '' : ' · 文件还没有全部到齐 (' + document.readyState + ')') + (phone ? '' : ' · 页面没有读完');
  var text = facts + '\n' + (errors.length ? errors.join('\n') : '没有报错，只是一直没有打开');
  var d = document.createElement('div');
  d.id = 'bootStuck'; d.setAttribute('role', 'alert');
  d.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:9999;display:flex;flex-direction:column;justify-content:center;padding:28px 24px;' +
    'background:#262628;color:#f3efe8;font:16px/1.6 system-ui,-apple-system,sans-serif;text-align:center;overflow:auto;-webkit-overflow-scrolling:touch';
  function p(txt, css){ var el = document.createElement('p'); el.textContent = txt; el.style.cssText = 'margin:7px 0;' + (css || ''); d.appendChild(el); return el; }
  function b(txt, fn){ var el = document.createElement('button'); el.type = 'button'; el.textContent = txt; el.onclick = fn;
    el.style.cssText = 'display:block;width:100%;margin:7px 0;font:inherit;padding:12px;border-radius:14px;border:1px solid rgba(243,239,232,.3);background:rgba(243,239,232,.08);color:inherit'; d.appendChild(el); return el; }
  p('小手机没有打开', 'font-size:19px;font-weight:600');
  p('你的聊天和设置都还在这台手机上。可以再打开一次；还不行的话，把下面几行发给我们（点「复制」就行）。', 'opacity:.8');
  var pre = p(text, 'font:13px/1.5 ui-monospace,Menlo,monospace;opacity:.7;white-space:pre-wrap;word-break:break-all;user-select:text;-webkit-user-select:text;text-align:left');
  b('再打开一次', function(){ location.reload(); });
  var copy = b('复制这几行', function(){
    var done = function(){ copy.textContent = '复制好了'; };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, fallback); return; } } catch (e) {}
    fallback();
    function fallback(){
      try { var r = document.createRange(); r.selectNodeContents(pre); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); if (document.execCommand('copy')) done(); } catch (e) {}
    }
  });
  b('用安全模式打开', function(){ enter(); });
  b('看看这台手机能不能跑小手机', function(){ location.href = 'check.html'; });   
  document.body.appendChild(d);
  
  var watch = setInterval(function(){ if (ready()) { clearInterval(watch); if (d.parentNode) d.parentNode.removeChild(d); } }, 500);
}


var timers = {};
function later(ms, onlyIfFailed){
  if (timers[ms]) return;
  timers[ms] = setTimeout(function(){ if (!onlyIfFailed || errors.length) stuck(); }, ms);
}
setTimeout(function(){ if (document.readyState === 'complete' || errors.length) stuck(); else later(13000); }, 12000);
window.addEventListener('load', function(){ later(12000); });



function holdBoxes(){
  var A = window.ModuApps;
  if (!on || !A || typeof A.on !== 'function' || typeof A.hold !== 'function') return;
  function all(){ var l = A.list(), i; for (i = 0; i < l.length; i++) if (l[i] && l[i].box === true && !l[i].held) A.hold(l[i].id, true); }
  A.on(function(ev){ if (ev === 'apps') all(); });
  all();
}
if (on) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', holdBoxes); else holdBoxes(); }

window.ModuSafe = { version:'0.1', on:on, LOOK_KEY:LOOK_KEY, LOOK_FIELDS:LOOK_FIELDS, saved:saved, reset:reset, enter:enter, leave:leave, errors:errors, engine:engine };
})();
