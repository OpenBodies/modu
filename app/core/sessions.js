


(function(core){
'use strict';
const { emit, store, clone, clip, now, appendToChat } = core;










const CARD_KINDS = ['summary', 'invite'];

function chatCardKind(m){
  const c = m && m.is_system && m.extra && m.extra.modu_card;
  return c && CARD_KINDS.includes(c.kind) ? c.kind : '';
}



async function addChatCard(card = {}, o = {}){
  const to = o && o.to && typeof o.to.live === 'function' && !o.to.live() ? o.to : null;
  if (!store.name && !to) throw new Error('还没有打开联系人');
  const kind = card.kind || 'summary';
  if (!CARD_KINDS.includes(kind)) throw new Error(`没有「${kind}」这种卡片`);
  const line = clip(String(card.line || card.mes || '').replace(/\s+/g, ' ').trim(), 200);
  if (!line) throw new Error('这张卡片是空的');
  const c = { kind, app: clip(String(card.app || ''), 40) };
  for (const k of ['title', 'session', 'id', 'type']) if (card[k]) c[k] = clip(String(card[k]), 64);
  const m = { name:'System', is_user:false, is_system:true, is_name:false, send_date: now().getTime(), mes: line, extra:{ type:'narrator', modu_card: c } };
  
  const w = card.where != null && core.logs ? core.logs.mark(card.where) : ''; if (w) m.extra[core.logs.WHERE_KEY] = w;
  if (to){ await to.append(m); return clone(m); }
  await appendToChat(m, { announce:true });
  return clone(m);
}






core.openSessions = [];
const SESSION_ID = /^[A-Za-z0-9_-]{1,40}$/;
const sessionOf = id => core.openSessions.find(s => s.id === id) || null;
const said = (op, s) => emit('session', { op, session: clone(s), open: sessionList() });

function sessionList(){ return clone(core.openSessions); }

async function beginSession(o = {}){
  const app = String(o.app || '');
  if (!core.RECORD_TYPE.test(app)) throw new Error(`应用「${app}」无法开始`);
  if (!store.name) throw new Error('还没有打开联系人');
  const id = o.id ? String(o.id) : now().getTime().toString(36) + Math.random().toString(36).slice(2, 6);
  if (!SESSION_ID.test(id)) throw new Error(`编号「${id}」无法使用`);
  const was = sessionOf(id); if (was) return clone(was);
  const s = { id, app, title: clip(String(o.title || ''), 20), contact: core.currentId || '', at: now().getTime(), hold: '' };
  core.openSessions.push(s);
  said('begin', s);
  return clone(s);
}

async function holdSession(id, line){
  const s = sessionOf(String(id)); if (!s) return null;
  s.hold = clip(String(line || '').replace(/\s+/g, ' ').trim(), 160);
  said('hold', s);
  return clone(s);
}


async function endSession(id, o = {}){
  const s = sessionOf(String(id)); if (!s) return { session:null, card:null };
  core.openSessions = core.openSessions.filter(x => x !== s);
  said('end', s);
  let card = null;
  const c = o && o.card;
  if (c && (c.line || c.mes) && s.contact === (core.currentId || '')){
    card = await addChatCard(Object.assign({}, c, { kind:'summary', app: s.app, session: s.id, title: c.title || s.title }));
  }
  return { session: clone(s), card };
}

function activityLines(budget){
  const out = []; let n = 0;
  for (const s of core.openSessions){
    if (!s.hold || s.contact !== (core.currentId || '')) continue;
    const l = '- ' + s.hold; if (n + l.length + 1 > budget) break;
    out.push(l); n += l.length + 1;
  }
  return out;
}

Object.assign(core, { CARD_KINDS, chatCardKind, addChatCard, sessionList, beginSession, holdSession, endSession, activityLines });
})(globalThis[Symbol.for('modu.core')]);
