















(function(){
'use strict';
if (typeof window !== 'undefined' && window.ModuQR) return;


function make(){
  'use strict';
  const MAX_PIXELS = 4e6, MAX_FOUND = 64, MAX_TRIES = 6000;
  
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++){ EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  const div = (a, b) => (a ? EXP[(LOG[a] + 255 - LOG[b]) % 255] : 0);
  const polyAt = (p, x) => { let v = 0; for (let t = p.length - 1; t >= 0; t--) v = mul(v, x) ^ p[t]; return v; };   
  
  function correct(cw, nsym){
    const n = cw.length, S = new Array(nsym);
    let bad = false;
    for (let i = 0; i < nsym; i++){ let s = 0; for (let k = 0; k < n; k++) s = mul(s, EXP[i]) ^ cw[k]; S[i] = s; if (s) bad = true; }
    if (!bad) return true;
    
    let C = [1], B = [1], L = 0, m = 1, b = 1;
    for (let k = 0; k < nsym; k++){
      let d = S[k]; for (let i = 1; i <= L; i++) d ^= mul(C[i] || 0, S[k - i]);
      if (!d){ m++; continue; }
      const T = C.slice(), f = div(d, b);
      while (C.length < B.length + m) C.push(0);
      for (let i = 0; i < B.length; i++) C[i + m] ^= mul(f, B[i]);
      if (2 * L <= k){ L = k + 1 - L; B = T; b = d; m = 1; } else m++;
    }
    if (2 * L > nsym) return false;
    
    const pos = [];
    for (let i = 0; i < n; i++){ const j = n - 1 - i; if (!polyAt(C, EXP[(255 - j % 255) % 255])) pos.push(i); }
    if (pos.length !== L) return false;
    
    const Om = new Array(nsym).fill(0);
    for (let i = 0; i < nsym; i++) for (let t = 0; t < C.length && t <= i; t++) Om[i] ^= mul(S[i - t], C[t]);
    const dC = C.map((c, t) => (t % 2 ? c : 0)).slice(1);   
    for (const i of pos){
      const j = n - 1 - i, xi = EXP[(255 - j % 255) % 255], dl = polyAt(dC, xi);
      if (!dl) return false;
      cw[i] ^= mul(EXP[j % 255], div(polyAt(Om, xi), dl));
    }
    for (let i = 0; i < nsym; i++){ let s = 0; for (let k = 0; k < n; k++) s = mul(s, EXP[i]) ^ cw[k]; if (s) return false; }
    return true;
  }

  
  
  const BLOCKS = {
    1: { L: [7, 1, 19], M: [10, 1, 16], Q: [13, 1, 13], H: [17, 1, 9] },
    2: { L: [10, 1, 34], M: [16, 1, 28], Q: [22, 1, 22], H: [28, 1, 16] },
    3: { L: [15, 1, 55], M: [26, 1, 44], Q: [18, 2, 17], H: [22, 2, 13] },
    4: { L: [20, 1, 80], M: [18, 2, 32], Q: [26, 2, 24], H: [16, 4, 9] },
    5: { L: [26, 1, 108], M: [24, 2, 43], Q: [18, 2, 15, 2, 16], H: [22, 2, 11, 2, 12] },
    6: { L: [18, 2, 68], M: [16, 4, 27], Q: [24, 4, 19], H: [28, 4, 15] },
  };
  const LEVELS = ['M', 'L', 'H', 'Q'];   
  const MASKS = [
    (i, j) => (i + j) % 2 === 0, (i) => i % 2 === 0, (i, j) => j % 3 === 0, (i, j) => (i + j) % 3 === 0,
    (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0, (i, j) => (i * j) % 2 + (i * j) % 3 === 0,
    (i, j) => ((i * j) % 2 + (i * j) % 3) % 2 === 0, (i, j) => ((i + j) % 2 + (i * j) % 3) % 2 === 0,
  ];
  
  const FORMATS = [];
  for (let d = 0; d < 32; d++){ let r = d << 10; for (let i = 14; i >= 10; i--) if (r & (1 << i)) r ^= 0x537 << (i - 10); FORMATS.push(((d << 10) | r) ^ 0x5412); }
  const pop = x => { let c = 0; while (x){ x &= x - 1; c++; } return c; };
  function isFunction(x, y, n, v){
    if ((x < 9 && y < 9) || (x >= n - 8 && y < 9) || (x < 9 && y >= n - 8)) return true;   
    if (x === 6 || y === 6) return true;   
    if (v >= 2){ const c = n - 7; if (Math.abs(x - c) <= 2 && Math.abs(y - c) <= 2) return true; }   
    return false;
  }
  const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

  
  
  
  function parse(bits, len, modeBits, kindOf, countBits){
    let at = 0, out = '';
    const take = k => { if (at + k > len) return -1; let x = 0; for (let i = 0; i < k; i++) x = (x << 1) | bits[at++]; return x; };
    const bytes = [];
    const flush = () => { if (bytes.length){ try { out += new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes)); } catch { out += String.fromCharCode(...bytes); } bytes.length = 0; } };
    for (;;){
      if (len - at < Math.max(1, modeBits)) break;
      const kind = kindOf(modeBits ? take(modeBits) : 0);
      if (kind === 'end') break;
      if (!kind) return null;   
      if (kind === 'eci'){ if (take(8) < 0) return null; continue; }   
      const count = take(countBits[kind]);
      if (count <= 0) break;   
      if (kind === 'num'){
        flush(); let c = count;
        while (c >= 3){ const x = take(10); if (x < 0 || x > 999) return null; out += String(x).padStart(3, '0'); c -= 3; }
        if (c === 2){ const x = take(7); if (x < 0 || x > 99) return null; out += String(x).padStart(2, '0'); }
        else if (c === 1){ const x = take(4); if (x < 0 || x > 9) return null; out += String(x); }
      } else if (kind === 'alnum'){
        flush(); let c = count;
        while (c >= 2){ const x = take(11); if (x < 0 || x >= 45 * 45) return null; out += ALNUM[Math.floor(x / 45)] + ALNUM[x % 45]; c -= 2; }
        if (c === 1){ const x = take(6); if (x < 0 || x >= 45) return null; out += ALNUM[x]; }
      } else {
        for (let i = 0; i < count; i++){ const x = take(8); if (x < 0) return null; bytes.push(x); }
      }
    }
    flush();
    return out || null;
  }
  const toBits = (words, len) => { const b = []; for (const w of words) for (let i = 7; i >= 0; i--) b.push((w >> i) & 1); return b.slice(0, len); };
  
  function zigzag(bit, n, isFn, skip){
    const out = []; let up = true;
    for (let j = n - 1; j > 0; j -= 2){
      if (j === skip) j--;
      for (let c = 0; c < n; c++){
        const i = up ? n - 1 - c : c;
        for (let k = 0; k < 2; k++){ const x = j - k; if (!isFn(x, i)) out.push([x, i]); }
      }
      up = !up;
    }
    return out;
  }
  const QR_KIND = m => ({ 0: 'end', 1: 'num', 2: 'alnum', 4: 'byte', 7: 'eci' })[m] || null;

  
  function decode(bit, n){
    if (n <= 17) return decodeMicro(bit, n);
    const v = (n - 17) / 4;
    if (!BLOCKS[v]) return null;
    let f1 = 0, f2 = 0;
    for (let i = 0; i <= 5; i++) f1 = (f1 << 1) | bit(i, 8);
    f1 = (f1 << 1) | bit(7, 8); f1 = (f1 << 1) | bit(8, 8); f1 = (f1 << 1) | bit(8, 7);
    for (let j = 5; j >= 0; j--) f1 = (f1 << 1) | bit(8, j);
    for (let j = n - 1; j >= n - 7; j--) f2 = (f2 << 1) | bit(8, j);
    for (let i = n - 8; i < n; i++) f2 = (f2 << 1) | bit(i, 8);
    let best = -1, dist = 99;
    for (let d = 0; d < 32; d++){ const e = Math.min(pop(FORMATS[d] ^ f1), pop(FORMATS[d] ^ f2)); if (e < dist){ dist = e; best = d; } }
    if (dist > 3) return null;
    const level = LEVELS[best >> 3], mask = MASKS[best & 7];
    const words = []; let cur = 0, nb = 0;
    for (const [x, i] of zigzag(bit, n, (x, y) => isFunction(x, y, n, v), 6)){
      cur = (cur << 1) | (bit(x, i) ^ (mask(i, x) ? 1 : 0)); nb++;
      if (nb === 8){ words.push(cur); cur = 0; nb = 0; }
    }
    const [ec, b1, d1, b2 = 0, d2 = 0] = BLOCKS[v][level];
    const blocks = [];
    for (let i = 0; i < b1; i++) blocks.push(new Array(d1 + ec));
    for (let i = 0; i < b2; i++) blocks.push(new Array(d2 + ec));
    const dlen = b => b.length - ec;
    let p = 0;
    const most = Math.max(d1, d2);
    for (let i = 0; i < most; i++) for (const b of blocks) if (i < dlen(b)) b[i] = words[p++];
    for (let i = 0; i < ec; i++) for (const b of blocks) b[dlen(b) + i] = words[p++];
    if (words.length < p) return null;
    const data = [];
    for (const b of blocks){ if (!correct(b, ec)) return null; data.push(...b.slice(0, dlen(b))); }
    return parse(toBits(data, data.length * 8), data.length * 8, 4, QR_KIND, v <= 9 ? { num: 10, alnum: 9, byte: 8 } : { num: 12, alnum: 11, byte: 16 });
  }

  
  
  
  const MICRO = [[1, 3, 2, 1], [2, 5, 5, 0], [2, 4, 6, 0], [3, 11, 6, 1], [3, 9, 8, 1], [4, 16, 8, 0], [4, 14, 10, 0], [4, 10, 14, 0]];
  const MICRO_MASKS = [MASKS[1], MASKS[4], MASKS[6], MASKS[7]];
  const MICRO_FORMATS = [];
  for (let d = 0; d < 32; d++){ let r = d << 10; for (let i = 14; i >= 10; i--) if (r & (1 << i)) r ^= 0x537 << (i - 10); MICRO_FORMATS.push(((d << 10) | r) ^ 0x4445); }
  function decodeMicro(bit, n){
    const mv = (n - 9) / 2;
    if (![1, 2, 3, 4].includes(mv)) return null;
    
    let f = 0;
    for (let i = 0; i < 8; i++) f |= bit(1 + i, 8) << (14 - i);
    for (let i = 0; i < 7; i++) f |= bit(8, 1 + i) << i;
    let best = -1, dist = 99;
    for (let d = 0; d < 32; d++){ const e = pop(MICRO_FORMATS[d] ^ f); if (e < dist){ dist = e; best = d; } }
    if (dist > 3) return null;
    const sym = best >> 2, [v, dcw, ec, half] = MICRO[sym], mask = MICRO_MASKS[best & 3];
    if (v !== mv) return null;
    const stream = zigzag(bit, n, (x, y) => (x <= 8 && y <= 8) || x === 0 || y === 0, -1).map(([x, i]) => bit(x, i) ^ (mask(i, x) ? 1 : 0));
    const dbits = dcw * 8 - (half ? 4 : 0);
    if (stream.length < dbits + ec * 8) return null;
    const cw = [];
    for (let k = 0, at = 0; k < dcw + ec; k++){
      const w = half && k === dcw - 1 ? 4 : 8; let x = 0;
      for (let i = 0; i < w; i++) x = (x << 1) | stream[at++];
      cw.push(w === 4 ? x << 4 : x);
    }
    if (!correct(cw, ec)) return null;
    const data = cw.slice(0, dcw);
    const kinds = [['num'], ['num', 'alnum'], ['num', 'alnum', 'byte', null], ['num', 'alnum', 'byte', null]][v - 1];
    const modeBits = v - 1, counts = { num: v + 2, alnum: v + 1, byte: v + 1 };
    return parse(toBits(data, dbits), dbits, modeBits, m => kinds[m] === undefined ? null : kinds[m], counts);
  }
  
  function grey(img){
    const { width: w, height: h, data } = img, g = new Uint8Array(w * h);
    for (let i = 0, k = 0; i < g.length; i++, k += 4){
      const a = data[k + 3] / 255;   
      g[i] = Math.round((data[k] * 0.299 + data[k + 1] * 0.587 + data[k + 2] * 0.114) * a + 255 * (1 - a));
    }
    return g;
  }
  function otsu(g){
    const hist = new Array(256).fill(0); for (const x of g) hist[x]++;
    let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sb = 0, wb = 0, best = 0, t = 128;
    for (let i = 0; i < 256; i++){
      wb += hist[i]; if (!wb) continue; const wf = g.length - wb; if (!wf) break;
      sb += i * hist[i]; const mb = sb / wb, mf = (sum - sb) / wf, between = wb * wf * (mb - mf) * (mb - mf);
      if (between > best){ best = between; t = i; }
    }
    return t;
  }
  
  function binarise(g, w, h, local){
    const out = new Uint8Array(w * h);
    if (!local){ const t = otsu(g); for (let i = 0; i < g.length; i++) out[i] = g[i] <= t ? 1 : 0; return out; }
    const I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++){ let row = 0; for (let x = 0; x < w; x++){ row += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
    const r = Math.max(8, Math.round(Math.min(w, h) / 16));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){
      const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1);
      const s = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
      out[y * w + x] = g[y * w + x] < s / ((x1 - x0) * (y1 - y0)) - 8 ? 1 : 0;
    }
    return out;
  }
  
  function ratio(r){
    const total = r[0] + r[1] + r[2] + r[3] + r[4];
    if (total < 7) return 0;
    const u = total / 7, tol = u * 0.7;
    return Math.abs(r[0] - u) < tol && Math.abs(r[1] - u) < tol && Math.abs(r[2] - 3 * u) < 3 * tol && Math.abs(r[3] - u) < tol && Math.abs(r[4] - u) < tol ? u : 0;
  }
  
  function cross(b, w, h, cx, cy, dx, dy, max){
    const at = (k) => { const x = cx + dx * k, y = cy + dy * k; return x >= 0 && y >= 0 && x < w && y < h ? b[y * w + x] : -1; };
    if (at(0) !== 1) return null;
    const run = (from, step, want) => { let k = from, c = 0; while (at(k) === want && c <= max){ k += step; c++; } return [k, c]; };
    let [k1, a] = run(0, -1, 1); let [k2, a2] = run(1, 1, 1); const mid = a + a2;
    const [k3, l1] = run(k1, -1, 0), [k4, d1] = run(k3, -1, 1);
    const [k5, l2] = run(k2, 1, 0), [k6, d2] = run(k5, 1, 1);
    const u = ratio([d1, l1, mid, l2, d2]);
    if (!u) return null;
    return { off: (k1 + 1 + k2 - 1) / 2, u };
  }
  function finders(b, w, h, end){
    const found = [];
    const step = Math.max(1, Math.floor(h / 500));
    let tries = 0;
    for (let y = 0; y < h; y += step){
      if (Date.now() > end) break;
      const runs = [];   
      let c = b[y * w], len = 0, start = 0;
      for (let x = 0; x <= w; x++){
        const px = x < w ? b[y * w + x] : -1;
        if (px === c){ len++; continue; }
        runs.push([c, len, start]); c = px; len = 1; start = x;
      }
      for (let i = 0; i + 4 < runs.length; i++){
        if (runs[i][0] !== 1) continue;
        const u = ratio([runs[i][1], runs[i + 1][1], runs[i + 2][1], runs[i + 3][1], runs[i + 4][1]]);
        if (!u) continue;
        if (++tries > MAX_TRIES) return pick(found);   
        const cx = Math.round(runs[i + 2][2] + runs[i + 2][1] / 2 - 0.5);
        const v = cross(b, w, h, cx, y, 0, 1, Math.ceil(u * 8));
        if (!v) continue;
        const cy = Math.round(y + v.off), hz = cross(b, w, h, cx, cy, 1, 0, Math.ceil(u * 8));
        if (!hz) continue;
        const fx = cx + hz.off, fy = cy, unit = (u + v.u + hz.u) / 3;
        const same = found.find(f => Math.abs(f.x - fx) < unit * 2 && Math.abs(f.y - fy) < unit * 2);
        if (same){ same.n++; same.x += (fx - same.x) / same.n; same.y += (fy - same.y) / same.n; same.u += (unit - same.u) / same.n; }
        else if (found.length < MAX_FOUND) found.push({ x: fx, y: fy, u: unit, n: 1 });
      }
    }
    return pick(found);
  }
  const pick = found => found.filter(f => f.n >= 2 || found.length <= 3).sort((a, b) => b.n - a.n).slice(0, 12);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  
  function triples(fs){
    const out = [];
    for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) for (let k = j + 1; k < fs.length; k++){
      const p = [fs[i], fs[j], fs[k]], us = p.map(f => f.u);
      if (Math.max(...us) / Math.min(...us) > 1.6) continue;
      const d = [[dist(p[1], p[2]), 0], [dist(p[0], p[2]), 1], [dist(p[0], p[1]), 2]].sort((a, b) => b[0] - a[0]);
      const tl = p[d[0][1]], o = p.filter(x => x !== tl), a = dist(tl, o[0]), c = dist(tl, o[1]);
      if (Math.max(a, c) / Math.min(a, c) > 1.25 || Math.abs(d[0][0] / Math.SQRT2 - (a + c) / 2) > (a + c) * 0.12) continue;
      let [tr, bl] = o;
      if ((tr.x - tl.x) * (bl.y - tl.y) - (tr.y - tl.y) * (bl.x - tl.x) < 0) [tr, bl] = [bl, tr];
      const u = (tl.u + tr.u + bl.u) / 3;
      if ((a + c) / 2 / u < 12) continue;   
      out.push({ tl, tr, bl, u, score: Math.max(a, c) / Math.min(a, c) + Math.max(...us) / Math.min(...us) });
    }
    return out.sort((x, y) => x.score - y.score).slice(0, 6);
  }
  
  function sample(b, w, h, o, A, B, n, u){
    const grid = new Uint8Array(n * n), r = Math.max(0, Math.floor(u / 4)), st = Math.max(1, r);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){
      const mx = x - 3, my = y - 3;   
      const px = o.x + A[0] * mx + B[0] * my, py = o.y + A[1] * mx + B[1] * my;
      let dark = 0, all = 0;
      for (let dy = -r; dy <= r; dy += st) for (let dx = -r; dx <= r; dx += st){
        const sx = Math.round(px + dx), sy = Math.round(py + dy);
        if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue; all++; dark += b[sy * w + sx];
      }
      grid[y * n + x] = all && dark * 2 > all ? 1 : 0;
    }
    return grid;
  }
  
  
  function micro(b, w, h, f, end){
    const turns = [[[1, 0], [0, 1]], [[0, 1], [-1, 0]], [[-1, 0], [0, -1]], [[0, -1], [1, 0]]];
    for (const [a, c] of turns) for (const n of [17, 15, 13, 11]) for (const s of [1, 0.98, 1.02, 0.96, 1.04, 0.94, 1.06]){
      if (Date.now() > end) return null;
      const u = f.u * s, A = [a[0] * u, a[1] * u], B = [c[0] * u, c[1] * u];
      const grid = sample(b, w, h, f, A, B, n + 2, f.u), at = (x, y) => grid[y * (n + 2) + x];
      let ok = 0;
      for (let i = 8; i < n; i++) ok += (at(i, 0) === (i % 2 ? 0 : 1)) + (at(0, i) === (i % 2 ? 0 : 1));
      if (ok < 2 * (n - 8) * 0.9 || at(n, 0) || at(n + 1, 0) || at(0, n) || at(0, n + 1)) continue;
      const text = decode((x, y) => at(x, y), n);
      if (text) return text;
    }
    return null;
  }
  
  function readAll(img, budget){
    const out = [];
    if (!img || !img.width || !img.height || !img.data || img.width * img.height > MAX_PIXELS) return out;
    const end = Date.now() + (budget > 0 ? budget : 3000);
    const { width: w, height: h } = img, g = grey(img);
    const add = t => { if (t && !out.includes(t)) out.push(t); };
    for (const local of [false, true]){
      if (Date.now() > end) break;
      const b = binarise(g, w, h, local), fs = finders(b, w, h, end);
      for (const t of triples(fs)){
        if (Date.now() > end) break;
        const side = (dist(t.tl, t.tr) + dist(t.tl, t.bl)) / 2 / t.u + 7;
        const v0 = Math.round((side - 17) / 4);
        for (const v of [v0, v0 - 1, v0 + 1]){
          if (!BLOCKS[v]) continue;
          const n = 17 + 4 * v, k = n - 7;
          const grid = sample(b, w, h, t.tl, [(t.tr.x - t.tl.x) / k, (t.tr.y - t.tl.y) / k], [(t.bl.x - t.tl.x) / k, (t.bl.y - t.tl.y) / k], n, t.u);
          const text = decode((x, y) => grid[y * n + x], n);
          if (text){ add(text); break; }
        }
      }
      for (const f of fs) add(micro(b, w, h, f, end));
      if (out.length) break;
    }
    return out;
  }
  const read = (img, budget) => readAll(img, budget)[0] || null;

  return { read, readAll, decode, MAX_PIXELS };
}

const Q = make();
const WORKER_MS = 3000, INLINE_MS = 200;

function readAsync(img){
  let w = null, url = '';
  try {
    url = URL.createObjectURL(new Blob([`const Q = (${make.toString()})();
self.onmessage = e => { const d = e.data; let out = []; try { out = Q.readAll({ width: d.width, height: d.height, data: new Uint8ClampedArray(d.buf) }, d.budget); } catch (err) {} self.postMessage(out); };`], { type: 'text/javascript' }));
    w = new Worker(url);
  } catch { if (url) URL.revokeObjectURL(url); return Promise.resolve(Q.readAll(img, INLINE_MS)); }
  return new Promise(res => {
    let done = false;
    const end = out => { if (done) return; done = true; clearTimeout(t); try { w.terminate(); } catch {} URL.revokeObjectURL(url); res(Array.isArray(out) ? out.filter(x => typeof x === 'string') : []); };
    const t = setTimeout(() => end([]), WORKER_MS + 2000);
    w.onmessage = e => end(e.data);
    w.onerror = () => { if (done) return; done = true; clearTimeout(t); try { w.terminate(); } catch {} URL.revokeObjectURL(url); res(Q.readAll(img, INLINE_MS)); };
    const buf = new Uint8ClampedArray(img.data).buffer;   
    w.postMessage({ width: img.width, height: img.height, buf, budget: WORKER_MS }, [buf]);
  });
}

window.ModuQR = Object.freeze({ version: '0.2', read: Q.read, readAll: Q.readAll, readAsync, decode: Q.decode, MAX_PIXELS: Q.MAX_PIXELS });

if (window.ModuCore && 'honors' in window.ModuCore && window.ModuCore.honors && window.ModuCore.honors.useReader) window.ModuCore.honors.useReader(readAsync);
})();
