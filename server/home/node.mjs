










import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle, tick, tokenOk, COPY_MAX } from './routes.js';


export function fileKV(dir){
  fs.mkdirSync(dir, { recursive: true });
  const file = key => path.join(dir, encodeURIComponent(key));
  return {
    async get(key, o){
      const type = typeof o === 'string' ? o : (o && o.type) || 'text';
      let b; try { b = fs.readFileSync(file(key)); } catch { return null; }
      if (type === 'arrayBuffer') return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
      const s = b.toString('utf8'); return type === 'json' ? JSON.parse(s) : s;
    },
    async put(key, value){
      const v = typeof value === 'string' ? Buffer.from(value, 'utf8') : Buffer.from(value instanceof ArrayBuffer ? new Uint8Array(value) : value);
      const tmp = file(key) + '.part'; fs.writeFileSync(tmp, v); fs.renameSync(tmp, file(key));
    },
    async delete(key){ try { fs.unlinkSync(file(key)); } catch {} },
  };
}
function readConfig(p){ try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return {}; } }

export async function serve(o = {}){
  const kv = fileKV(o.dir || 'home-data');
  const env = () => Object.assign({}, readConfig(o.config || 'home-config.json'), { HOME: kv });
  const ctx = { now: o.now, fetch: o.fetch, log: o.log };
  const server = http.createServer(async (req, res) => {
    try {
      
      
      const no = (status, code) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify({ v: 1, error: { code, message: code, retry: false } })); };
      if (String(req.url || '').startsWith('/modu/') && req.method !== 'OPTIONS' && !tokenOk(req.headers.authorization, env())){ req.resume(); return no(401, 'auth'); }
      const chunks = []; let size = 0;
      for await (const c of req){ size += c.length; if (size > COPY_MAX + 65536){ req.destroy(); return no(413, 'too-long'); } chunks.push(c); }
      const body = Buffer.concat(chunks), headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (v != null) headers.set(k, Array.isArray(v) ? v.join(', ') : String(v));
      const request = new Request(`http://${req.headers.host || 'localhost'}${req.url}`, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body });
      const r = (o.before && await o.before(request.clone())) || await handle(request, env(), ctx);
      const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
      res.writeHead(r.status, h);
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ v: 1, error: { code: 'internal', message: 'internal', retry: true } }));
    }
  });
  await new Promise(ok => server.listen(o.port == null ? 8790 : Number(o.port), o.host || '127.0.0.1', ok));
  const url = `http://${o.host || '127.0.0.1'}:${server.address().port}`;
  const round = () => tick(env(), ctx);
  const every = o.every == null ? 60000 : Number(o.every);
  const timer = every > 0 ? setInterval(() => { round().catch(() => {}); }, every) : null;
  return { url, tick: round, close: () => { if (timer) clearInterval(timer); return new Promise(ok => server.close(ok)); } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)){
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
  const s = await serve({ port: arg('port', 8790), host: arg('host', '127.0.0.1'), dir: arg('dir', 'home-data'), config: arg('config', 'home-config.json') });
  console.log(`home 0.1 on ${s.url}`);
}
