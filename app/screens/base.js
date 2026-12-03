const M = window.ModuCore, S = M.store;
// Page-2 apps live in apps/<id>/ and register with window.ModuApps (apps/registry.js).
const A = window.ModuApps;
// 草稿: what she typed and has not sent yet, kept per companion and per box (drafts.js)
const D = window.ModuDrafts;
const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const DEMO = qs.has('demo');
// The build version, from its one place: <meta name="modu-version"> above (设置 → 关于 → 版本).
const VERSION = (document.querySelector('meta[name="modu-version"]') || {}).content || '';
// 开发者选项. Off by default. Seven taps on 设置 → 关于 → 版本 turn it on (or off),
// kept on this device (localStorage modu-dev); ?dev=1 / ?dev=0 for one visit. With it on, every element
// marked data-dev shows: 本机 (the local model server), 设置 → 高级 with the face page, the VRM file in 身体, the call's note.
let DEV = qs.has('dev') ? qs.get('dev') === '1' : (() => { try { return localStorage.getItem('modu-dev') === '1'; } catch { return false; } })();
function applyDev(){ for (const el of document.querySelectorAll('[data-dev]')) el.hidden = !DEV; }
function setDev(on){ DEV = !!on; try { if (DEV) localStorage.setItem('modu-dev', '1'); else localStorage.removeItem('modu-dev'); } catch {} applyDev(); holdBeta(); watchApps(); }
// the unfinished apps are held (开发中) unless the switch is on; turning it on gives them back
function holdBeta(){ if (A && A.hold) for (const id of BETA_APPS) A.hold(id, !DEV); }
// Where a new companion's folder goes: a folder she picks (computer Chrome / Edge), or this browser's
// own storage (phones; also ?store=phone for testing on a computer). The demo keeps nothing.
const PICK = !DEMO && M.canPickFolder() && qs.get('store') !== 'phone';
if (DEMO) M.ephemeral = true;
if (DEMO) D.tabOnly = true;   // the demo saves nothing: her drafts last for this tab only
if (qs.has('shot')) document.documentElement.dataset.shot = '1';
// Skins: one CSS file each (skins/<id>.css) over layout.css, each with a preview picture
// (skins/<id>.webp). Modu 柔光 is the default.
const SKINS = ['rouguang', 'modu'];
// Page 2 of the home screen: the apps still being built, in this order.
const SOON_APPS = [['moments','i-moments'], ['diary','i-diary'], ['mail','i-mail'], ['album','i-album'], ['music','i-music'], ['shop','i-bag'], ['food','i-food'], ['wallet','i-wallet'],
  ['home','i-house'], ['theme','i-shirt'], ['game','i-game'], ['stickers','i-smile'], ['calendar','i-cal'], ['todo','i-check'], ['weather','i-weather'], ['peek','i-peek']];
// What is not finished yet, behind the developer switch. Outside developer mode each of these
// opens the one 开发中 page (#s-soon) instead: 形象 (身体, the 形象 tile), 视频通话 (the call screen, and the app `call`:
// the dock), 游戏 (the app `game`; 五子棋 is its own app and stays) and 信箱 (the app `mail`; real paper-and-ink letters
// later). The three apps are also held in the registry (ModuApps.hold): no ＋ action, no ··· entry, no invite from him,
// not on his phone, and 信箱 writes and announces no letter. go: where its one button takes her, if anywhere.
const BETA_SOON = { 'body': 'body', 'call': 'call', 'app:call': 'call', 'app:game': 'game', 'app:mail': 'mail' };
const BETA_APPS = ['call', 'game', 'mail'];
const SOON_PAGE = { body: { icon:'i-body' }, call: { icon:'i-video', go:'chat' }, game: { icon:'i-game', go:'app:gomoku' }, mail: { icon:'i-mail' } };
const SOON_ICON = Object.assign({ call:'i-phone', proactive:'i-moon', more:'i-dots', pack:'i-palette', music:'i-music' }, Object.fromEntries(SOON_APPS));

