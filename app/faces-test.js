







(function(){
'use strict';
if (!window.ModuFaces) return;
const want = new URLSearchParams(location.search).get('face');
const BASE = 'local/test-faces/';
const has = p => fetch(BASE + p, { method: 'HEAD', cache: 'no-store' }).then(r => r.ok, () => false);

if (want === 'deno') window.ModuFaces.add({
  id: 'test-deno',
  can: () => has('deno.vrm'),
  async mount(host){ const AV = await import('./avatar.js'); return AV.mount(host, BASE + 'deno.vrm'); },
});

if (want === 'xiaolang') window.ModuFaces.add({
  id: 'test-xiaolang',
  can: () => has('xiaolang/小狼.model3.json'),
  mount: mountL2D,
});

const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('face: ' + src)); document.head.appendChild(s); });
let runtime = null;
function l2dRuntime(){
  return runtime || (runtime = (async () => {
    if (!window.Live2DCubismCore) await load(BASE + 'l2d-lib/live2dcubismcore.min.js');
    if (!window.PIXI) await load(BASE + 'l2d-lib/pixi.min.js');
    if (!(window.PIXI && PIXI.live2d)) await load(BASE + 'l2d-lib/cubism4-core5.min.js');
  })().catch(e => { runtime = null; throw e; }));
}

const SMILE = { ParamMouthForm: 1, ParamEyeLSmile: 0.8, ParamEyeRSmile: 0.8, ParamBrowLY: 0.3, ParamBrowRY: 0.3 };
const SAD = { ParamMouthForm: -1, ParamBrowLY: -0.5, ParamBrowRY: -0.5, ParamBrowLForm: -1, ParamBrowRForm: -1, ParamEyeLOpen: -0.2, ParamEyeROpen: -0.2 };
const ANGRY = { ParamMouthForm: -0.7, ParamBrowLY: -0.8, ParamBrowRY: -0.8, ParamBrowLAngle: -1, ParamBrowRAngle: -1, ParamEyeLSquint: 0.6, ParamEyeRSquint: 0.6 };
const SURPRISED = { ParamBrowLY: 1, ParamBrowRY: 1, ParamEyeLOpen: 0.3, ParamEyeROpen: 0.3, ParamMouthOpenY: 0.35 };
const CALM = { ParamMouthForm: 0.5, ParamEyeLSmile: 0.4, ParamEyeRSmile: 0.4 };
const MOOD = { neutral: {}, joy: SMILE, happy: SMILE, love: SMILE, sadness: SAD, sad: SAD, anger: ANGRY, angry: ANGRY,
  surprise: SURPRISED, surprised: SURPRISED, relief: CALM, relaxed: CALM, calm: CALM, shy: CALM };

async function mountL2D(host){
  await l2dRuntime();
  const app = new PIXI.Application({ width: host.clientWidth || 390, height: host.clientHeight || 844, backgroundAlpha: 0,
    antialias: true, autoStart: false, resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true });
  let model;
  try { model = await PIXI.live2d.Live2DModel.from(BASE + encodeURI('xiaolang/小狼.model3.json'), { autoInteract: false, autoUpdate: false }); }
  catch(e){ try { app.destroy(true); } catch {} throw e; }
  host.appendChild(app.view);
  Object.assign(app.view.style, { width: '100%', height: '100%', display: 'block' });
  app.stage.addChild(model);
  
  const fit = () => {
    const w = host.clientWidth || 390, h = host.clientHeight || 844;
    app.renderer.resize(w, h);
    const s = Math.min(w / model.internalModel.width, h / model.internalModel.height) * 2.8;
    model.scale.set(s);
    model.x = w / 2 - model.internalModel.width * s * 0.5;
    model.y = h * 0.44 - model.internalModel.height * s * 0.17;
  };
  fit();
  const ro = new ResizeObserver(fit); ro.observe(host);
  const core = model.internalModel.coreModel;
  const ids = new Set(core.getModel().parameters.ids);
  const set = (id, v) => { if (ids.has(id)) core.setParameterValueById(id, v); };
  let moodW = {}, moodNow = {}, talking = false, mouth = 0, t = 0, dt = 1 / 60, nextBlink = 2, blinkT = -1;
  let look = { x: 0, y: 0 }, lookTo = { x: 0, y: 0 }, nextLook = 3;
  model.internalModel.on('beforeModelUpdate', () => {
    
    nextLook -= dt; if (nextLook <= 0) { lookTo = { x: (Math.random() - 0.5) * 0.5, y: (Math.random() - 0.5) * 0.3 }; nextLook = 2.5 + Math.random() * 3; }
    look.x += (lookTo.x - look.x) * Math.min(1, dt * 2); look.y += (lookTo.y - look.y) * Math.min(1, dt * 2);
    set('ParamAngleX', look.x * 20 + Math.sin(t * 0.7) * 2); set('ParamAngleY', look.y * 20 + Math.sin(t * 0.5) * 1.5);
    set('ParamAngleZ', Math.sin(t * 0.4) * 2); set('ParamBodyAngleX', look.x * 4);
    set('ParamEyeBallX', look.x * 0.6); set('ParamEyeBallY', look.y * 0.6);
    nextBlink -= dt; if (nextBlink <= 0) { blinkT = 0; nextBlink = 2 + Math.random() * 4; }
    let open = 1; if (blinkT >= 0) { blinkT += dt; open = blinkT < 0.08 ? 1 - blinkT / 0.08 : Math.min(1, (blinkT - 0.08) / 0.1); if (blinkT > 0.2) blinkT = -1; }
    for (const k of new Set([...Object.keys(moodW), ...Object.keys(moodNow)])) moodNow[k] = (moodNow[k] || 0) + ((moodW[k] || 0) - (moodNow[k] || 0)) * Math.min(1, dt * 6);
    set('ParamEyeLOpen', open + (moodNow.ParamEyeLOpen || 0)); set('ParamEyeROpen', open + (moodNow.ParamEyeROpen || 0));
    for (const [k, v] of Object.entries(moodNow)) if (!/^ParamEye[LR]Open$|^ParamMouthOpenY$/.test(k)) set(k, v);
    const wantMouth = talking ? 0.3 + 0.45 * Math.abs(Math.sin(t * 9)) * (0.6 + 0.4 * Math.sin(t * 2.3)) : 0;
    mouth += (wantMouth - mouth) * Math.min(1, dt * 18);
    set('ParamMouthOpenY', Math.max(mouth, moodNow.ParamMouthOpenY || 0));
    set('ParamBreath', (Math.sin(t * 1.5) + 1) / 2);
    set('lm', 0);   
  });
  let last = performance.now(), raf = 0;
  const frame = now => { dt = Math.min((now - last) / 1000, 0.1); last = now; t += dt; model.update(dt * 1000); app.renderer.render(app.stage); raf = requestAnimationFrame(frame); };
  raf = requestAnimationFrame(frame);
  return {
    setEmotion(e){ moodW = Object.assign({}, MOOD[e] || MOOD.neutral); },
    setTalking(on){ talking = !!on; },
    dispose(){ cancelAnimationFrame(raf); ro.disconnect(); try { app.destroy(true, { children: true }); } catch {} },
  };
}
})();
