


(function(core){
'use strict';
const { clone, now, isoDay, records } = core;
















const DAY_TYPE = 'day', DAY_ID = /^\d{4}-\d{2}-\d{2}$/;
function dayShape(r){
  r = r && typeof r === 'object' ? r : {};
  const slot = s => ({ at: Number(s.at) || 0, until: Number(s.until) || 0, where: String(s.where || ''), doing: String(s.doing || ''), why: String(s.why || ''), busy: s.busy === true, kind: String(s.kind || ''), mood: String(s.mood || ''), ...(s.said ? { said: String(s.said) } : {}), ...(s.said && Number(s.said_at) ? { said_at: Number(s.said_at) } : {}), ...(s.said_id ? { said_id: String(s.said_id) } : {}) });
  return Object.assign({}, r, { v: r.v || 1, day: String(r.day || r.id || ''), slots: [].concat(r.slots || []).filter(s => s && typeof s === 'object').map(slot).sort((a, b) => a.at - b.at),
    her: [].concat(r.her || []).filter(h => h && h.line).map(h => ({ at: Number(h.at) || 0, app: String(h.app || ''), line: String(h.line), what: String(h.what || '') })),
    entry: String(r.entry || ''), hints: [].concat(r.hints || []).filter(h => h && h.line) });
}

function visible(rec, t){
  const r = dayShape(rec), ms = t == null ? now().getTime() : +t;
  r.slots = r.slots.filter(s => s.at <= ms);
  return r;
}

function slotAt(rec, t){ const ms = +t; return dayShape(rec).slots.filter(s => s.at <= ms && (!s.until || ms < s.until)).pop() || null; }
const day = {
  
  async get(d){ d = d || isoDay(now()); if (!DAY_ID.test(d)) throw new Error(`日期「${d}」无法使用`); try { const r = await records.get(DAY_TYPE, d); return r ? dayShape(r) : null; } catch { return null; } },
  
  async put(rec, o = {}){
    const r = dayShape(rec); if (!DAY_ID.test(r.day)) throw new Error(`日期「${r.day}」无法使用`);
    return records.commit(DAY_TYPE, Object.assign(r, { id: r.day, at: Number(rec.at) || new Date(r.day + 'T00:00').getTime() }), { writer: o.writer || rec.writer || 'life', app: 'life' });
  },
  visible, slotAt, shape: dayShape, TYPE: DAY_TYPE,
};

Object.assign(core, { DAY_TYPE, day });
})(globalThis[Symbol.for('modu.core')]);
