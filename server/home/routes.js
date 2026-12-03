// The home server's routes (home 0.1, INTERFACES §41): her own small server, started from this template. Plain JS, no
// library, no build step. The same file runs as a Cloudflare Worker (worker.js) and under Node on her own PC (node.mjs).
// Modu hosts nothing: this is hers, with her token, and the token of his side when she uses the relay.
//
//   handle(request, env, ctx) → Promise<Response>   one request
//   tick(env, ctx)            → Promise<{ poked }>  one round of the wake route (the Worker's cron; node.mjs's timer)
//
// env (the Worker's vars, secrets and KV binding; node.mjs reads them from her config file):
//   MODU_TOKEN    her bearer token, made when she deploys and pasted into Modu. Without it every request is refused
//   MODU_MINDS    JSON: { "<companion id>": { "url": "<his address>", "token": "<his token>" } }, the relay's and the
//                 wake route's only way to his side. His token lives here and nowhere else
//   MODU_ROUTES   optional, which routes this server has, e.g. "relay" or "relay,copy" (default all three)
//   MODU_NAME     optional, a name for this server, said in GET /modu/home
//   MODU_ORIGIN   optional, the page origin allowed to call (default *: the token is the lock, no cookie is used)
//   HOME          a KV store: get(key, { type }) · put(key, value) · delete(key)
// ctx (all optional): now() → ms, fetch(url, opts) (to his side), log(line) (the one log: the call name, the id, the time),
//   waits: { poke, held, lease } in ms (a test's shorter clock; default 60 s, 50 s, 90 s)
//
// The five rules:
//   1. her limits stay hers: a poke goes to his side only inside the limits the phone last wrote (not paused, cap_left
//      above 0, outside her quiet hours)
//   2. a card is never woken: for a companion with no mind here, or one the phone says is not outside, wake only stores
//      and gives back what the phone booked
//   3. the relay adds nothing to a call and logs only the call name, the id and the time
//   4. nothing in the clear: copy takes ciphertext only (Modu's envelope, below); no list route; a name not held is 404
//   5. unknown fields are ignored and kept: the wake copy is stored as it came
//
// Her limits (暂停, quiet hours) are kept once, for every companion: her latest act by order of arrival here holds, and no
// clock decides it; a copy that carries no new act of hers changes neither (her time zone follows the newest copy).
// DELETE /modu/wake/<companion> ends him here (she removed him). The three promises of INTERFACES §41, each kept in one
// place below: one `later`, one call (callTurn and the relay's resultFor); her pause holds from the moment the server
// has it (callTurn reads it right before each call); only her own later act turns a pause off (actOf)
export const HOME = '0.1';
export const ROUTES = ['relay', 'wake', 'copy'];
export const COPY_MAGIC = 'MODUCP01';                 // the phone's envelope: magic, iterations, salt, iv, AES-GCM text
export const COPY_MIN = 8 + 4 + 16 + 12 + 16;          // an envelope with nothing in it still has its header and tag
export const COPY_MAX = 25 * 1024 * 1024;             // at most 25 MB (a KV value's own limit)
const RELAY_MAX = 64 * 1024, WAKE_MAX = 256 * 1024;    // a door call is at most 32 KB, with room for its envelope
const HELD_DAYS = 7, STALE = 24 * 3600e3, TRIES = 3;
const FRESH = 24 * 3600e3;       // a held answer is handed to the door's poke only within a day of its call
// a poke waits 60 s for his side, as the door's does; a relayed poke waits at most 50 s for the round's own call of
// its turn (inside the door's own 60 s); a round holds the lease 90 s past its last step (longer than one poke)
const waitsOf = ctx => { const w = (ctx && ctx.waits) || {}, n = (v, d) => Number(v) > 0 ? Number(v) : d; return { poke: n(w.poke, 60000), held: n(w.held, 50000), lease: n(w.lease, 90000) }; };
const DEV = /^[A-Za-z0-9_-]{1,64}$/, DEVS_MAX = 64;
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const MCP_VERSION = '2026-07-28';
const NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;              // a copy's name
const COMPANION = /^[A-Za-z0-9_-]{1,80}$/;
const CALL = /^[a-z0-9-]{1,40}$/;
const enc = new TextEncoder(), dec = new TextDecoder();

function cors(env){
  return { 'Access-Control-Allow-Origin': (env && env.MODU_ORIGIN) || '*', 'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name',
    'Access-Control-Max-Age': '600', 'Vary': 'Origin' };
}
function json(env, status, o){ return new Response(JSON.stringify(o), { status, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors(env)) }); }
const fail = (env, status, code, message) => json(env, status, { v: 1, error: { code, message: message || code, retry: status >= 500 } });
function routesOf(env){
  const s = env && env.MODU_ROUTES;
  if (s == null || String(s).trim() === '') return ROUTES.slice();
  const want = String(s).split(/[\s,]+/).filter(Boolean);
  return ROUTES.filter(r => want.includes(r));
}
function mindsOf(env){
  const m = env && env.MODU_MINDS;
  if (!m) return {};
  if (typeof m === 'object') return m;
  try { const o = JSON.parse(String(m)); return o && typeof o === 'object' ? o : {}; } catch { return {}; }
}
// the same answer time for any token of the same length: no early way out on the first wrong byte
function same(a, b){
  const x = enc.encode(String(a)), y = enc.encode(String(b));
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
}
// her token, from an Authorization header's value: a host may ask this before it reads a body (node.mjs does)
export function tokenOk(header, env){
  const t = env && env.MODU_TOKEN; if (!t || String(t).length < 16) return false;   // a server not set up opens to nobody
  const m = /^Bearer\s+(.+)$/i.exec(String(header || '').trim());
  return !!m && same(m[1].trim(), String(t));
}
const authorised = (request, env) => tokenOk(request.headers.get('Authorization'), env);
async function bytesOf(request, max){
  const n = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(n) && n > max) return null;
  const b = new Uint8Array(await request.arrayBuffer());
  return b.length > max ? null : b;
}
const iso = ms => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const idPart = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'x';
// the id of a door call, for the log only: a plain body's id, or the arguments' id inside an envelope
function callId(text){
  try { const o = JSON.parse(text), a = o && o.params && o.params.arguments, id = (a && a.id) || (o && typeof o.id === 'string' ? o.id : '');
    return /^[a-z0-9-]{1,80}$/.test(String(id)) ? String(id) : ''; } catch { return ''; }
}
// a relayed poke's `due` (his own later's turn ids) and its envelope: MCP's tools/call, or the door's request plain
function pokeOf(text){
  try { const o = JSON.parse(text); if (!o || typeof o !== 'object') return null;
    const rpc = o.jsonrpc === '2.0' && o.params && typeof o.params === 'object', a = rpc ? o.params.arguments : o;
    const due = a && Array.isArray(a.due) ? a.due.map(String).filter(Boolean) : [];
    return due.length ? { due, rpc, rpcId: rpc ? (o.id == null ? null : o.id) : undefined, id: String((a && a.id) || '').slice(0, 80) } : null; } catch { return null; }
}
const RELAYED = who => 'wake-relayed/' + who;   // { turns: { <turn id>: ms } }: turns the phone's own door poked through here
const INFLIGHT = who => 'wake-inflight/' + who; // { <turn id>: wall ms }: turns the round is calling him for right now
const ROUND = 'wake-round';                     // { id, at: wall ms }: the one round running now (its lease)
async function kvJSON(env, key){ try { const v = await env.HOME.get(key, { type: 'text' }); return v ? JSON.parse(v) : null; } catch { return null; } }
const kvPut = (env, key, o) => env.HOME.put(key, typeof o === 'string' ? o : JSON.stringify(o));

// Promise 3, its one place: only her own later act turns a pause off, and her act of lifting always works. Her pause
// and her quiet hours each change only with an act of hers, and her latest act by order of arrival here holds; no
// device's clock and no clock of this server's decides it.
//   The phone's shape: limits.dev (that device's id), limits.act (a number that device raises once each time she turns
//   暂停 on or off there) and limits.quiet_act (the same for her quiet hours); both are sent unchanged on every other
//   copy. A field is her act when its number is above the last one this server took from that device: a copy sent
//   again, a replay, or one that arrives after a newer one of the same device is none. 0: she never changed it there.
//   A device this server has no record of: its first copy is an act only when it pauses (below).
//   The old shape (no dev and act): a field is her act when that companion's last copy here said otherwise; his first
//   copy here is an act only when it pauses (an unknown device's first copy never lifts a pause or moves her hours).
// l: the copy's limits, was: the server's limits (null: none yet), prev: this companion's last copy (null: none)
// → { paused, quiet }: which of the two this copy changes
export function actOf(l, was, prev){
  if (!was) return { paused: true, quiet: true };   // the first limits this server has
  if (typeof l.dev === 'string' && DEV.test(l.dev) && 'act' in l){
    const seen = was.acts && typeof was.acts === 'object' ? was.acts[l.dev] : null;
    // a device this server has no record of (she moved to a new server, its store was cleared, or the device is new
    // here): its numbers say nothing this server can compare, so its first copy is her act only when it pauses. It
    // never lifts a pause or moves her hours; where the server cannot tell, it stays paused. Its numbers are kept, so her
    // next act there (one higher) is an act, as on any device
    if (!seen || typeof seen !== 'object') return { paused: l.paused === true, quiet: false, first: true };
    const above = (v, s) => { const n = Number(v); return Number.isSafeInteger(n) && n > 0 && n > (Number(s) || 0); };
    return { paused: above(l.act, seen.p), quiet: above(l.quiet_act, seen.q) };
  }
  const p = prev && prev.limits && typeof prev.limits === 'object' ? prev.limits : null;
  if (!p) return { paused: l.paused === true, quiet: false };
  return { paused: p.paused !== l.paused, quiet: JSON.stringify(quietOf(p)) !== JSON.stringify(quietOf(l)) };
}
const quietOf = l => Array.isArray(l.quiet) ? l.quiet.map(String) : null;
// her limits after this copy (null: unchanged)
function limitsAfter(l, was, prev, who, t){
  const a = actOf(l, was, prev), next = Object.assign({ paused: false, quiet: null, tz: 'UTC' }, was || {});
  let changed = !was;
  if (a.paused && next.paused !== (l.paused === true)){ next.paused = l.paused === true; changed = true; }
  if (a.quiet && JSON.stringify(next.quiet) !== JSON.stringify(quietOf(l))){ next.quiet = quietOf(l); changed = true; }
  if (a.paused || a.quiet){ next.at = t; next.from = who; }
  // her time zone is where her device is now: the newest copy that says one, by arrival (she travels)
  if (typeof l.tz === 'string' && l.tz && l.tz.length <= 64 && l.tz !== next.tz){ next.tz = l.tz; changed = true; }
  if (typeof l.dev === 'string' && DEV.test(l.dev) && 'act' in l && (a.paused || a.quiet || a.first)){
    const acts = Object.assign({}, next.acts && typeof next.acts === 'object' ? next.acts : {}), s = Object.assign({}, acts[l.dev] || {});
    const num = v => { const n = Number(v); return Number.isSafeInteger(n) && n > 0 ? n : 0; };
    if (a.paused || a.first) s.p = num(l.act);
    if (a.quiet || a.first) s.q = num(l.quiet_act);
    s.at = t; acts[l.dev] = s;
    const devs = Object.keys(acts); if (devs.length > DEVS_MAX) for (const d of devs.sort((x, y) => Number(acts[x].at) - Number(acts[y].at)).slice(0, devs.length - DEVS_MAX)) delete acts[d];
    next.acts = acts; changed = true;
  }
  if (!changed) return null;
  next.got = t;
  return next;
}
export async function handle(request, env = {}, ctx = {}){
  const now = typeof ctx.now === 'function' ? ctx.now : () => Date.now();
  const log = typeof ctx.log === 'function' ? ctx.log : (line => console.log(JSON.stringify(line)));
  const out = typeof ctx.fetch === 'function' ? ctx.fetch : (u, o) => fetch(u, o);
  const url = new URL(request.url), parts = url.pathname.split('/').filter(Boolean).map(p => { try { return decodeURIComponent(p); } catch { return '\u0000'; } });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env) });
  if (parts[0] !== 'modu') return fail(env, 404, 'not-here');
  if (!authorised(request, env)) return fail(env, 401, 'auth');
  const routes = routesOf(env), route = parts[1] || '';
  // the one route every server has: what it answers is what the phone may use
  if (route === 'home' && parts.length === 2 && request.method === 'GET'){
    const o = { v: 1, home: HOME, routes };
    if (env.MODU_NAME) o.name = String(env.MODU_NAME).slice(0, 60);
    return json(env, 200, o);
  }
  if (!routes.includes(route)) return fail(env, 404, 'not-here');
  const who = parts[2] || '';

  // relay: one door call to his side, with his token; the answer comes back unchanged
  if (route === 'relay'){
    if (parts.length !== 3 || request.method !== 'POST') return fail(env, 404, 'not-here');
    if (!COMPANION.test(who)) return fail(env, 404, 'unknown-companion');
    const mind = mindsOf(env)[who];
    if (!mind || !mind.url) return fail(env, 404, 'unknown-companion');
    const body = await bytesOf(request, RELAY_MAX);
    if (!body) return fail(env, 413, 'too-long');
    const name = String(request.headers.get('Mcp-Name') || '');
    log({ call: CALL.test(name) ? name : '', id: callId(dec.decode(body)), at: now() });
    // his own later, poked by the phone's door (promise 1, the relay's half): the turn is marked first, so a round that
    // looks after this does not call him; then, if the round has called him for that turn (the phone was shut), what
    // came back is the turn's result and is given here, words or none, in place of a second call
    const pk = name === 'poke' && routes.includes('wake') ? pokeOf(dec.decode(body)) : null;
    if (pk){
      const W = waitsOf(ctx);
      // marked first: a round that looks after this does not call him. Two door pokes for two of his turns may write the
      // marks at once: each reads them back and writes again until its own turns are there
      for (let i = 0; i < 8; i++){
        const r = (await kvJSON(env, RELAYED(who))) || {}, turns = r.turns && typeof r.turns === 'object' ? r.turns : {};
        if (i > 0 && pk.due.every(d => turns[d])) break;
        for (const d of pk.due) if (!turns[d]) turns[d] = now();
        for (const d of Object.keys(turns)) if (Number(turns[d]) < now() - HELD_DAYS * 864e5) delete turns[d];
        await kvPut(env, RELAYED(who), Object.assign({}, r, { turns }));
      }
      const h = await resultFor(env, who, pk.due, now, W);
      if (h === 'busy') return json(env, 503, { v: 1, error: { code: 'busy', message: 'his side is still answering this turn', retry: true, retry_after_s: 30 } });
      if (h) return json(env, 200, envelope(pk, h.answer));
    }
    const headers = { 'Content-Type': request.headers.get('Content-Type') || 'application/json', 'Accept': request.headers.get('Accept') || 'application/json, text/event-stream' };
    for (const h of ['MCP-Protocol-Version', 'Mcp-Method', 'Mcp-Name']){ const v = request.headers.get(h); if (v) headers[h] = v; }
    if (mind.token) headers.Authorization = 'Bearer ' + String(mind.token);
    // the door's own poke for his turns, forwarded (no result held for them): it is a call for those turns like the
    // round's, marked while it is on its way, waited for 60 s at most, and whatever came back is kept as their result
    // (keepRelayed), so the door's retry of it is given that result and is never forwarded again
    const W = waitsOf(ctx), signal = pk && typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(W.poke) : undefined;
    if (pk){ const f = (await kvJSON(env, INFLIGHT(who))) || {}; for (const d of pk.due) f[d] = Date.now(); await kvPut(env, INFLIGHT(who), f); }
    const unreadOf = () => ({ v: 1, id: pk.id, text: '', unread: true });
    let his;
    try { his = await out(String(mind.url), Object.assign({ method: 'POST', headers, body }, signal ? { signal } : {})); }
    catch (e) {
      if (pk){
        // a refusal before anything was sent never reached him: nothing is kept, and the door may try again
        if ((signal && signal.aborted) || !unsent(e)){ await keepRelayed(env, who, pk, unreadOf(), now()); await unmark(env, who, pk.due); return json(env, 200, envelope(pk, unreadOf())); }
        await unmark(env, who, pk.due);
      }
      return fail(env, 502, 'net', 'his side did not answer');
    }
    let text = null;
    if (pk){
      try { text = await his.text(); } catch { text = null; }
      const a = his.ok && text != null ? answerOf(text, pk.rpc) : { unread: true };
      const words = !!(a && typeof a === 'object' && !a.unread && String(a.text || '').trim());
      await keepRelayed(env, who, pk, words ? a : a && typeof a === 'object' && !a.unread ? { v: 1, id: pk.id, text: '' } : unreadOf(), now());
      await unmark(env, who, pk.due);
      if (text == null) return json(env, 200, envelope(pk, unreadOf()));   // the answer cut off on its way
    }
    // his side refusing his token is not her token being wrong: it comes back under its own code, never as a 401
    if (his.status === 401) return json(env, 502, { v: 1, error: { code: 'his-auth', message: 'his side did not take his token', retry: false } });
    const back = Object.assign({ 'Content-Type': his.headers.get('Content-Type') || 'application/json' }, cors(env));
    return new Response(text != null ? text : his.body, { status: his.status, headers: back });
  }

  // wake: the phone's copy of what is booked and of her limits, replaced whole; what came due, and answers held
  if (route === 'wake'){
    if (!COMPANION.test(who)) return fail(env, 404, 'not-here');
    if (parts.length === 3 && request.method === 'PUT'){
      const body = await bytesOf(request, WAKE_MAX);
      if (!body) return fail(env, 413, 'too-long');
      let copy; try { copy = JSON.parse(dec.decode(body)); } catch { copy = null; }
      if (!copy || typeof copy !== 'object' || Array.isArray(copy) || !Array.isArray(copy.jobs)) return fail(env, 400, 'bad-request');
      // 暂停, her quiet hours and her time zone are hers, not one companion's: one set holds for all (cap_left stays his:
      // the phone counts it per companion). The server's own pokes are counted per day of hers in wake-state and never
      // reset by a write: the phone's cap_left does not hold them. A copy whose limits have no boolean `paused` (none,
      // `{}`: a self-builder's client) changes none; else her act decides (actOf, above)
      const l = copy.limits && typeof copy.limits === 'object' && !Array.isArray(copy.limits) && typeof copy.limits.paused === 'boolean' ? copy.limits : null;
      if (l){
        const next = limitsAfter(l, await kvJSON(env, 'wake-limits'), await kvJSON(env, 'wake/' + who), who, now());
        if (next) await kvPut(env, 'wake-limits', next);
      }
      await kvPut(env, 'wake/' + who, dec.decode(body));   // as it came: fields this server does not know are kept
      const index = (await kvJSON(env, 'wake-index')) || [];
      if (!index.includes(who)){ index.push(who); await kvPut(env, 'wake-index', index); }
      return json(env, 200, { v: 1, kept: copy.jobs.length });
    }
    // she removed him on the phone: his copy, his round's state and his place in the index go; he is never poked again
    if (parts.length === 3 && request.method === 'DELETE'){
      for (const k of ['wake/' + who, 'wake-state/' + who, RELAYED(who), INFLIGHT(who)]) await env.HOME.delete(k);
      const index = (await kvJSON(env, 'wake-index')) || [];
      if (index.includes(who)) await kvPut(env, 'wake-index', index.filter(x => x !== who));
      return json(env, 200, { v: 1, gone: who });
    }
    if (parts.length === 4 && parts[3] === 'due' && request.method === 'GET'){
      const since = Number(url.searchParams.get('since')) || 0, t = now();
      const copy = (await kvJSON(env, 'wake/' + who)) || { jobs: [] }, st = (await kvJSON(env, 'wake-state/' + who)) || { held: [] };
      const due = (copy.jobs || []).filter(j => j && Number(j.at) > since && Number(j.at) <= t);
      // an answer the phone's door already took through the relay is not given again
      const r = (await kvJSON(env, RELAYED(who))) || {}, turns = r.turns || {};
      // only answers with words are handed to her here; a call that came back with none is still the turn's result,
      // which the relay gives the door's poke
      const held = (st.held || []).filter(h => !h.silent && Number(h.at) > since && t - Number(h.at) < FRESH && !(Array.isArray(h.due) && h.due.some(d => turns[d]))).map(h => h.answer);
      // every call this server made to his side, and where it stands: 'held' (what came back, words or none, waits for
      // the door's poke), 'given' (the door took it: the door counted it), 'done' (nothing will take it: a call with
      // no turn, one that never reached him, or one a later call for the same turn took over), 'expired' (held a day, never taken)
      // the round's calls, then the door's own forwarded pokes that brought no readable answer (the door counted those
      // calls itself; they are listed so the phone can tell her, never counted twice: their turns are the door's, 'given')
      const all = (st.calls || []).concat((Array.isArray(r.calls) ? r.calls : []).filter(c => c && c.unread));
      const calls = all.map((c, i) => { const due = Array.isArray(c.due) ? c.due.map(String) : [];
        const over = all.slice(i + 1).some(x => !x.relayed && Array.isArray(x.due) && x.due.some(d => due.includes(String(d))));
        // unread: he was called and no readable answer came (so a screen can tell her he was called)
        return Object.assign({ id: String(c.id), at: Number(c.at), state: !due.length || over || c.unreached ? 'done' : due.some(d => turns[d] && Number(turns[d]) - Number(c.at) < FRESH) ? 'given' : t - Number(c.at) >= FRESH ? 'expired' : 'held' }, c.unread ? { unread: true } : {}); });
      // what this server holds of her limits, so the phone can show her (a disagreement between two devices is seen)
      const hers = await kvJSON(env, 'wake-limits'), limits = hers ? { paused: hers.paused === true, quiet: Array.isArray(hers.quiet) ? hers.quiet : null, tz: String(hers.tz || 'UTC') } : null;
      return json(env, 200, Object.assign({ v: 1, at: t, due, held, calls }, limits ? { limits } : {}));
    }
    return fail(env, 404, 'not-here');
  }

  // copy: a blob encrypted on the phone; this server cannot read it, and keeps nothing else
  if (route === 'copy'){
    if (parts.length !== 3 || !NAME.test(who)) return fail(env, 404, 'not-here');
    if (request.method === 'PUT'){
      const body = await bytesOf(request, COPY_MAX);
      if (!body) return fail(env, 413, 'too-long');
      if (body.length < COPY_MIN || dec.decode(body.subarray(0, 8)) !== COPY_MAGIC) return fail(env, 415, 'not-encrypted', 'copy takes only what the phone encrypted');
      await env.HOME.put('copy/' + who, body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength));
      return json(env, 200, { v: 1, at: now(), size: body.length });
    }
    if (request.method === 'GET'){
      const b = await env.HOME.get('copy/' + who, { type: 'arrayBuffer' });
      if (!b) return fail(env, 404, 'not-here');
      return new Response(b, { status: 200, headers: Object.assign({ 'Content-Type': 'application/octet-stream' }, cors(env)) });
    }
    return fail(env, 404, 'not-here');
  }
  return fail(env, 404, 'not-here');
}

// --- the wake round -------------------------------------------------------------------------------------------------
// her quiet hours, read in her own time zone (limits.tz, IANA: the phone's device zone, the one reach reads them in; the
// server's clock is UTC)
function minuteIn(t, tz){
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t));
    const v = k => Number((p.find(x => x.type === k) || {}).value);
    return v('hour') * 60 + v('minute');
  } catch { const d = new Date(t); return d.getUTCHours() * 60 + d.getUTCMinutes(); }
}
const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export function inQuiet(t, quiet, tz){
  if (!Array.isArray(quiet) || quiet.length !== 2) return false;
  const a = hm(quiet[0]), b = hm(quiet[1]); if (a == null || b == null || a === b) return false;
  const m = minuteIn(t, tz); return a < b ? m >= a && m < b : m >= a || m < b;
}
// rule 1, read from the limits the phone last wrote: '' when a poke may go, else why not
export function heldBack(limits, st, t){
  const l = limits && typeof limits === 'object' ? limits : {};
  if (l.paused === true) return 'paused';
  if (inQuiet(t, l.quiet, l.tz)) return 'quiet';
  if (!(Number(l.cap_left) - (Number(st && st.sent) || 0) > 0)) return 'cap';
  return '';
}
// a refusal before anything was sent: the connection refused, a name that does not resolve, an address that cannot be
// used, a connection never made. Only these never reached him. Known by the host's own error code (Node's fetch gives
// it in `cause`); a host whose fetch gives no code (a Worker's) cannot tell, so every failure there counts as late
const UNSENT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EAI_NONAME', 'EAI_FAIL', 'ENETUNREACH', 'EHOSTUNREACH', 'ERR_INVALID_URL', 'UND_ERR_CONNECT_TIMEOUT']);
function unsent(e){
  const codes = [];
  for (let x = e, i = 0; x && typeof x === 'object' && i < 4; x = x.cause, i++){
    if (x.code) codes.push(String(x.code));
    if (Array.isArray(x.errors)) for (const y of x.errors) if (y && y.code) codes.push(String(y.code));
  }
  return codes.length > 0 && codes.every(c => UNSENT.has(c));
}
// one poke, in the door's shape, inside MCP's tools/call; → his answer ({ unread: true }
// when his side took it, a 2xx, and what came back cannot be read), or throws: `unsent` when it never left (a refusal
// before anything was sent), `status` for an error answer, else `late` (it went out: a dropped connection, the 60 s wait)
async function poke(out, mind, req, wait){
  const body = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'poke', arguments: req, _meta: {
    'io.modelcontextprotocol/protocolVersion': MCP_VERSION, 'io.modelcontextprotocol/clientInfo': { name: 'modu-home', version: HOME }, 'io.modelcontextprotocol/clientCapabilities': {} } } };
  const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream', 'MCP-Protocol-Version': MCP_VERSION, 'Mcp-Method': 'tools/call', 'Mcp-Name': 'poke' };
  if (mind.token) headers.Authorization = 'Bearer ' + String(mind.token);
  // a poke waits 60 s, as the door's does; a hung side never holds the round. Past the wait his side may
  // still have taken it: `late`, never sent again
  const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(wait || 60000) : undefined;
  const err = e => e instanceof Error ? e : new Error(String(e));
  let r, text;
  try { r = await out(String(mind.url), { method: 'POST', headers, body: JSON.stringify(body), signal }); }
  catch (e) {
    // never sent: tried again by a later round. Anything else after it may have gone out (his side read it, then the
    // connection dropped; the wait ran out) is late: it may have reached him, so it is never sent again
    if (!(signal && signal.aborted) && unsent(e)) throw Object.assign(err(e), { unsent: true });
    throw Object.assign(err(e), { late: true });
  }
  if (!r.ok) throw Object.assign(new Error('his side answered ' + r.status), { status: r.status });   // it reached him
  // his side took it (a 2xx): from here on the poke is done, read or not; it is never sent again
  try { text = await r.text(); } catch { return { unread: true }; }   // the answer cut off
  return answerOf(text, true);
}
// a poke's answer from what his side sent back (MCP's envelope as JSON or as a stream; `rpc` false: the door's answer
// plain) → the answer, or { unread: true } when it cannot be read
function answerOf(text, rpc){
  let msg = null;
  if (/^\s*\{/.test(text)){ try { msg = JSON.parse(text); } catch { return { unread: true }; } }   // a body that does not parse
  else {
    // a stream: an event's data may come on several `data:` lines (a relay may split one), joined before it is read
    for (const ev of text.split(/\r?\n\r?\n/)){
      const data = ev.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).replace(/^ /, '')).join('\n');
      if (!data) continue;
      try { const o = JSON.parse(data); if (o && (o.result || o.error)) msg = o; } catch {}
    }
  }
  if (!rpc) return msg && typeof msg === 'object' && !Array.isArray(msg) && !msg.error ? msg : { unread: true };
  const res = msg && msg.result;
  if (msg && (msg.error || (res && res.isError))) return { unread: true, failed: true };
  if (!res) return { unread: true };
  if (res.structuredContent && typeof res.structuredContent === 'object') return res.structuredContent;
  const block = (res.content || []).find(c => c && c.type === 'text');
  try { return block ? JSON.parse(block.text) : {}; } catch { return { unread: true }; }
}
// her day, in her time zone (the phone's device zone, as reach counts its day): the server's own pokes are counted per
// day of hers
export function dayIn(t, tz){
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t)); }
  catch { return new Date(t).toISOString().slice(0, 10); }
}
async function unmark(env, who, turns){ const f = (await kvJSON(env, INFLIGHT(who))) || {}; for (const d of turns) delete f[d]; await kvPut(env, INFLIGHT(who), f); }

// --- promise 1: one `later`, one call to his side ---------------------------------------------------------------------
// Every call the round makes for a turn is marked (INFLIGHT) before it is made, and whatever comes back (words, none, an
// error, a timeout, a dropped connection, a body that cannot be read) is kept in wake-state as that turn's result. The door's poke for the turn through the relay marks it
// first (RELAYED) and then takes that result (resultFor); a round that sees the door's mark does not call him. One
// round at a time (the lease in tick). So, for one later, his side is called once.
// The relay's half: the round's result for these turns; while the round is still calling him, wait for it (at most
// W.held); → the held entry, 'busy' (still calling: the door tries again and is then given the result), or null (the
// round never called him for it: the relay forwards the door's poke)
async function resultFor(env, who, due, now, W){
  const find = async () => { const st = (await kvJSON(env, 'wake-state/' + who)) || {}, t = now();
    const mine = (st.held || []).filter(x => x && Array.isArray(x.due) && x.due.some(d => due.includes(String(d))) && t - Number(x.at) < FRESH).pop();
    if (mine) return mine;
    // or the door's own poke for that turn, forwarded earlier (keepRelayed)
    const rh = ((await kvJSON(env, RELAYED(who))) || {}).held || {};
    return due.map(d => rh[d]).filter(x => x && typeof x === 'object' && t - Number(x.at) < FRESH).pop() || null; };
  const busy = async () => { const f = (await kvJSON(env, INFLIGHT(who))) || {}; return due.some(d => f[d] && Date.now() - Number(f[d]) < W.poke + 5000); };
  let h = await find();
  const end = Date.now() + W.held;
  while (!h && Date.now() < end && await busy()){ await sleep(Math.min(150, W.held / 20)); h = await find(); }
  if (h) return h;
  h = await find();
  return h || (await busy() ? 'busy' : null);
}
// a relayed poke's answer in the envelope its request came in
const envelope = (pk, a) => pk.rpc ? { jsonrpc: '2.0', id: pk.rpcId, result: { structuredContent: a, content: [{ type: 'text', text: JSON.stringify(a) }] } } : a;
// The door's own poke the relay forwarded, kept as its turns' result in the door's own mark (RELAYED: { turns, held:
// { <turn>: { at, due, answer } }, calls }), so the door's retry of it is given that result, never a second call. Two
// relayed pokes may write the key at once: each reads it back and writes again until its own entry is there
async function keepRelayed(env, who, pk, answer, at){
  const entry = { at, due: pk.due, answer, relayed: true }, words = !!String(answer.text || '').trim();
  const call = Object.assign({ id: 'r-' + (pk.id || pk.due[0]), at, due: pk.due, answered: words, relayed: true }, answer.unread ? { unread: true } : {});
  for (let i = 0; i < 8; i++){
    const r = (await kvJSON(env, RELAYED(who))) || {}, held = r.held && typeof r.held === 'object' ? r.held : {}, calls = Array.isArray(r.calls) ? r.calls : [];
    if (i > 0 && pk.due.every(d => held[d] && Number(held[d].at) === at)) break;
    for (const d of pk.due) held[d] = entry;
    if (!calls.some(c => c && c.id === call.id && Number(c.at) === at)) calls.push(call);
    for (const d of Object.keys(held)) if (!(Number(held[d].at) > at - HELD_DAYS * 864e5)) delete held[d];
    await kvPut(env, RELAYED(who), Object.assign({}, r, { held, calls: calls.filter(c => Number(c.at) > at - HELD_DAYS * 864e5) }));
  }
}
// The round's half, for one job: mark, read her limits, call, keep the result. → 'called', or why not
async function callTurn(env, who, j, st, ctx){
  const { t, out, log, mind, copy, W, hold, clock } = ctx;
  const was = st.poked[j.id], turns = [].concat(j.due || []).map(String);
  // a cheap first look with the round's own reading (it saves the marks' writes while she is paused); the reading that
  // decides comes again below, right before the call
  if (heldBack(limitsFor(copy, ctx.hers), st, clock())) return 'held';
  if (!(await hold())) return 'stop';   // another round has the lease: this one stops before it calls anyone
  if (turns.length){
    const f = (await kvJSON(env, INFLIGHT(who))) || {};
    // the relay is calling him for these turns right now (the door's own poke, forwarded): its mark is never touched
    if (turns.every(d => f[d] && Date.now() - Number(f[d]) < W.poke + 5000)) return 'relayed';
    for (const d of turns) f[d] = Date.now(); await kvPut(env, INFLIGHT(who), f);
    // the turn is marked, then the door's marks are read: of the round and the door's poke, whichever comes second sees
    // the other
    const relayed = ((await kvJSON(env, RELAYED(who))) || {}).turns || {};
    if (turns.every(d => relayed[d])){ await unmark(env, who, turns); return 'relayed'; }
  }
  // promise 2, its one place: her pause holds from the moment the server has it. Her limits are read here, after the
  // mark and right before the call, never once per round; and read against the time now, not the round's start (her
  // quiet hours may begin while the round runs)
  const hers = await kvJSON(env, 'wake-limits'), limits = limitsFor(copy, hers), now = clock();
  const day = dayIn(now, limits.tz); if (st.day !== day){ st.day = day; st.sent = 0; }
  if (heldBack(limits, st, now)){ if (turns.length) await unmark(env, who, turns); return 'held'; }
  const req = { v: 1, id: `p-${idPart(who)}-${Number(j.at)}`.slice(0, 80), companion: { id: who }, at: iso(now), reason: 'tick',
    since_last: { her: null, his: null }, quiet_until: null, cap_left: Math.max(0, Number(limits.cap_left) - st.sent), due: turns,
    phone: { tz: String(limits.tz || 'UTC') }, try: ((was && was.tries) || 0) + 1 };
  log({ call: 'poke', id: req.id, at: now });
  st.sent++;   // every poke sent counts against her cap, a retry too
  // his words, no words (the common case: an answer read, with nothing to say), or `unread`: he was called and no
  // readable answer came (a 2xx that cannot be read, an error answer, a dropped connection, the 60 s wait running out)
  const unread = { v: 1, id: req.id, text: '', unread: true };
  let answer = null, answered = false, failed = false;
  try {
    const a = await poke(out, mind, req, W.poke);
    st.poked[j.id] = { at: t, done: true };
    answered = !!(a && typeof a === 'object' && !a.unread && String(a.text || '').trim());
    answer = answered ? a : a && typeof a === 'object' && !a.unread ? { v: 1, id: req.id, text: '' } : unread;
  } catch (e) {
    failed = true;
    // only a refusal before anything was sent never reached him: tried again (at most 3 times, the same id). Every other
    // failure went out and may have reached him: it is the turn's result, never sent again
    if (e && e.unsent) st.poked[j.id] = { at: t, tries: ((was && was.tries) || 0) + 1 };
    else { st.poked[j.id] = { at: t, done: true, late: !(e && e.status) }; answer = unread; }
  }
  st.calls.push(Object.assign({ id: req.id, at: t, due: turns, answered }, failed ? { failed: true } : {}, failed && !answer ? { unreached: true } : {}, answer && answer.unread ? { unread: true } : {}));
  if (turns.length && answer) st.held.push(Object.assign({ at: t, job: String(j.id), due: turns, answer }, answered ? {} : { silent: true }));
  return 'called';
}
// his cap_left from his own copy; 暂停, her quiet hours and her time zone from the server's one set of hers
const limitsFor = (copy, hers) => Object.assign({}, copy.limits && typeof copy.limits === 'object' ? copy.limits : {},
  hers && typeof hers === 'object' ? { paused: hers.paused === true, quiet: hers.quiet, tz: hers.tz } : {});

export async function tick(env = {}, ctx = {}){
  const t = typeof ctx.now === 'function' ? ctx.now() : Date.now(), wall0 = Date.now();
  const log = typeof ctx.log === 'function' ? ctx.log : (line => console.log(JSON.stringify(line)));
  const out = typeof ctx.fetch === 'function' ? ctx.fetch : (u, o) => fetch(u, o);
  // the time now, for each check of her limits in the round: the host's clock read again, and never behind the round's
  // start plus the time it has run (a Worker's cron gives one fixed time for its whole round)
  const clock = () => Math.max(typeof ctx.now === 'function' ? Number(ctx.now()) || 0 : Date.now(), t + (Date.now() - wall0));
  if (!routesOf(env).includes('wake')) return { poked: 0 };
  const W = waitsOf(ctx);
  // one round at a time: the lease is taken at the start and taken again before each call; a round that finds another's
  // fresh lease does nothing (node.mjs's timer firing while a slow round runs, two crons). Two rounds that start at the
  // same moment may both take it; the next taking, before any call, finds the one written last, so only that round calls
  const me = 'r-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);
  const hold = async () => {
    const L = await kvJSON(env, ROUND);
    if (L && L.id !== me && Date.now() - Number(L.at) < W.lease) return false;
    await kvPut(env, ROUND, { id: me, at: Date.now() });
    return true;
  };
  if (!(await hold())) return { poked: 0, busy: true };
  try {
    const minds = mindsOf(env), index = (await kvJSON(env, 'wake-index')) || [], hers = await kvJSON(env, 'wake-limits');
    let poked = 0, stop = false;
    for (const who of index){
      if (stop) break;
      const copy = await kvJSON(env, 'wake/' + who); if (!copy) continue;
      const st = Object.assign({ poked: {}, held: [], calls: [], sent: 0, day: '' }, (await kvJSON(env, 'wake-state/' + who)) || {});
      if (!Array.isArray(st.calls)) st.calls = [];
      if (!Array.isArray(st.held)) st.held = [];
      let removed = false;
      const before = JSON.stringify(st);
      st.held = st.held.filter(h => Number(h.at) > t - HELD_DAYS * 864e5);
      st.calls = st.calls.filter(c => Number(c.at) > t - HELD_DAYS * 864e5);
      const day = dayIn(t, limitsFor(copy, hers).tz); if (st.day !== day){ st.day = day; st.sent = 0; }
      const mind = minds[who];
      // rule 2: a card is never woken. Only a companion the phone says is outside, with his side set up here, is poked
      if (copy.outside === true && mind && mind.url){
        for (const j of (copy.jobs || [])){
          if (!j || !j.id || !j.poke || Number(j.at) > t || Number(j.at) < t - STALE) continue;
          const was = st.poked[j.id]; if (was && (was.done || (was.tries || 0) >= TRIES)) continue;
          const r = await callTurn(env, who, j, st, { t, out, log, mind, copy, W, hold, hers, clock });
          if (r === 'stop'){ stop = true; break; }
          if (r !== 'called') continue;
          poked++;
          // she removed him while he was being called: nothing of his is written back
          if (!((await kvJSON(env, 'wake-index')) || []).includes(who)){ removed = true; await env.HOME.delete(INFLIGHT(who)); break; }
          await kvPut(env, 'wake-state/' + who, st);   // the turn's result is there for the relay before its mark is taken off
          const turns = [].concat(j.due || []).map(String);
          if (turns.length) await unmark(env, who, turns);
        }
      }
      if (removed || stop) continue;   // stopped: the round that has the lease now writes his state
      for (const id of Object.keys(st.poked)) if (Number(st.poked[id].at) < t - HELD_DAYS * 864e5) delete st.poked[id];
      if (JSON.stringify(st) !== before && ((await kvJSON(env, 'wake-index')) || []).includes(who)) await kvPut(env, 'wake-state/' + who, st);
    }
    return { poked };
  } finally {
    try { const L = await kvJSON(env, ROUND); if (L && L.id === me) await env.HOME.delete(ROUND); } catch {}
  }
}
