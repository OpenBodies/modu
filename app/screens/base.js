const M = window.ModuCore, S = M.store;

const A = window.ModuApps;

const D = window.ModuDrafts;
const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const DEMO = qs.has('demo');

const VERSION = (document.querySelector('meta[name="modu-version"]') || {}).content || '';



let DEV = qs.has('dev') ? qs.get('dev') === '1' : (() => { try { return localStorage.getItem('modu-dev') === '1'; } catch { return false; } })();
function applyDev(){ for (const el of document.querySelectorAll('[data-dev]')) el.hidden = !DEV; }
function setDev(on){ DEV = !!on; try { if (DEV) localStorage.setItem('modu-dev', '1'); else localStorage.removeItem('modu-dev'); } catch {} applyDev(); holdBeta(); watchApps(); if (typeof showVoice === 'function') showVoice(); }

function holdBeta(){ if (A && A.hold) for (const id of BETA_APPS) A.hold(id, !DEV); }


const PICK = !DEMO && M.canPickFolder() && qs.get('store') !== 'phone';
if (DEMO) M.ephemeral = true;
if (DEMO) D.tabOnly = true;   
if (qs.has('shot')) document.documentElement.dataset.shot = '1';


const SKINS = ['rouguang', 'modu'];

const SOON_APPS = [['moments','i-moments'], ['diary','i-diary'], ['mail','i-mail'], ['album','i-album'], ['music','i-music'], ['shop','i-bag'], ['food','i-food'], ['wallet','i-wallet'],
  ['home','i-house'], ['theme','i-shirt'], ['game','i-game'], ['stickers','i-smile'], ['calendar','i-cal'], ['todo','i-check'], ['weather','i-weather'], ['peek','i-peek']];





const BETA_SOON = { 'body': 'body', 'call': 'call', 'app:call': 'call', 'app:game': 'game', 'app:mail': 'mail' };
const BETA_APPS = ['call', 'game', 'mail'];
const SOON_PAGE = { body: { icon:'i-body' }, call: { icon:'i-video', go:'chat' }, game: { icon:'i-game', go:'app:gomoku' }, mail: { icon:'i-mail' } };
const SOON_ICON = Object.assign({ call:'i-phone', proactive:'i-moon', more:'i-dots', pack:'i-palette', music:'i-music' }, Object.fromEntries(SOON_APPS));

