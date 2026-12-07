(() => {
  'use strict';
  const gate = document.getElementById('loader');
  const canvas = document.getElementById('gate-field');
  const fallback = gate?.querySelector('.field-fallback');
  if (!gate || !canvas || !fallback) return;

  const ink = ['#393738', '#524f4c', '#706c62', '#928c80', '#b8afa1', '#d3cabb', '#f3ebdc', '#643b34', '#a45e4e', '#dc8a70'];
  const segments = [
    [[-155,355], [60,445], [275,373], [410,285]],
    [[410,285], [551,195], [667,69], [786,89]],
    [[786,89], [901,109], [802,259], [668,295]],
    [[668,295], [543,330], [549,267], [633,229]],
    [[633,229], [794,155], [1000,334], [1365,102]]
  ];
  const spineSamples = 430;
  const spine = [];
  const movingX = new Float32Array(spineSamples);
  const movingY = new Float32Array(spineSamples);
  const buckets = ink.map(() => []);
  let seed = 9043;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new AbortController();
  const listen = (target, key, fn, passive = true) => target.addEventListener(key, fn, {signal: listeners.signal, passive});
  const pointer = {targetX: 0, targetY: 0, x: 0, y: 0, power: 0, pressure: 0, impulse: 0};
  let ctx = null, width = 0, height = 0, scale = 1, flatScale = 1;
  let clock = 0, previous = 0, raf = 0, keyboardTimer = 0, removed = false;
  const params = new URLSearchParams(location.search);
  const direct = params.get('shot');
  const stageFromEntrance = !params.has('rec') && !params.has('s') && !/^[1-6]$/.test(params.get('chapter') || '') &&
    (!direct || direct==='pass');
  let toolkit, projector, cinematic=false, exposure, preliminary, skipButton, skipTimer, warmup;

  function bezier(p, t) {
    const u = 1 - t;
    const point = [0, 0];
    for (let i = 0; i < 2; i++) {
      point[i] = u*u*u*p[0][i] + 3*u*u*t*p[1][i] + 3*u*t*t*p[2][i] + t*t*t*p[3][i];
    }
    return point;
  }
  // Arc length sampling keeps the grain fine and even round the tight, returning fold.
  const path = [];
  let length = 0;
  for (const segment of segments) {
    for (let i = 0; i <= 200; i++) {
      const [x, y] = bezier(segment, i / 200);
      if (path.length) length += Math.hypot(x - path.at(-1).x, y - path.at(-1).y);
      path.push({x, y, length});
    }
  }
  let sample = 0;
  for (let i = 0; i < spineSamples; i++) {
    const u = i / (spineSamples - 1);
    const distance = u * length;
    while (sample < path.length - 2 && path[sample + 1].length <= distance) sample++;
    const a = path[sample], b = path[sample + 1];
    const span = Math.max(.001, b.length - a.length);
    const f = (distance - a.length) / span, tx = (b.x - a.x) / span, ty = (b.y - a.y) / span;
    const twist = Math.sin(u * 13.7 - 1.5);
    spine.push({u, x: a.x+(b.x-a.x)*f, y: a.y+(b.y-a.y)*f, nx: -ty, ny: tx,
      width: 7 + 40*Math.pow(Math.abs(twist), 1.4) + 9*Math.sin(u*23)**2, twist});
  }

  function grain(u, lane, dust, seam, selvedge = false) {
    const index = clamp(Math.floor(u*(spineSamples-1)), 0, spineSamples-2);
    const f = u*(spineSamples-1)-index;
    const s = spine[index], next = spine[index+1];
    const fluting = .11*Math.sin(u*39 + lane*3.7) + .056*Math.cos(u*77 + lane*6);
    const distance = s.width*(lane+fluting) + dust;
    const along = 8*Math.sin(u*17 + lane*4.7)*lane + (random()-.5)*2.5;
    const edge = Math.abs(lane);
    const keylight = .5+.5*Math.cos(lane*5.6 + u*12.4-.4);
    const texture = random();
    let shade = clamp(Math.floor(.45 + 3.55*keylight + 1.4*edge + 1.9*texture - Math.abs(dust)*.025), 0, 6);
    if (selvedge) shade = Math.min(6,shade+1);
    if (seam) shade = texture>.65 ? 9 : texture>.29 ? 8 : 7;
    const size = .65 + texture**3*1.04 + (seam ? .24 : 0);
    buckets[shade].push({
      x: s.x+(next.x-s.x)*f + s.nx*distance + s.ny*along,
      y: s.y+(next.y-s.y)*f + s.ny*distance - s.nx*along,
      index, size, lane
    });
  }
  for (let row = 0; row < 47; row++) {
    const lane = row / 46*2-1;
    const steps = 153+Math.floor(random()*70);
    for (let i=0; i<steps; i++) {
      if (random() < .12 + .27*(.5+.5*Math.sin(i*.083+row*2))) continue;
      grain((i+random()*.95)/steps, lane+(random()-.5)*.016, (random()-.5)*1.5, false);
    }
  }
  for (let i = 0; i < 900; i++) {
    const u = random(), lane = (random()>.5 ? 1 : -1) * (.75+random()*.35);
    grain(u, lane, (random()-.5)*Math.pow(random(),.65)*64, false);
  }
  // Closely spaced grain along the edges picks out the twist like raking light.
  for (const lane of [-.97,-.91,.85,.97]) {
    for (let i=0; i<650; i++) {
      const u=(i+random()*.65)/650;
      if (random()>.14+.60*(.5+.5*Math.sin(u*17+lane*1.4))**2) {
        grain(u,lane+(random()-.5)*.009,(random()-.5)*.65,false,true);
      }
    }
  }
  // Two fine, intermittent vermilion fibres live inside the same woven surface.
  for (let i=0; i<595; i++) {
    const u = random(), d = random();
    if (d < .21+.2*Math.sin(u*29)) continue;
    grain(u, (d>.58 ? -.56 : -.52) + .095*Math.sin(u*24), (random()-.5)*1.4, true);
  }

  let a=1, b=0, c=0, d=1, offsetX=0, offsetY=0;
  function fit() {
    const bounds=gate.getBoundingClientRect();
    width=bounds.width; height=bounds.height;
    const phone=width < height && width < 760;
    if (phone) {
      scale=Math.min(width/600, height/820);
      const angle=-.57, cos=Math.cos(angle)*scale, sin=Math.sin(angle)*scale;
      a=cos; b=sin; c=-sin; d=cos;
      offsetX=width*.50-610*a-234*c; offsetY=height*.455-610*b-234*d;
    } else {
      scale=Math.min(width/1190, height/505);
      a=scale; b=0; c=0; d=scale;
      offsetX=width*.51-600*scale; offsetY=height*.46-236*scale;
    }
    flatScale=clamp(scale,.77,1.45);
    if (ctx) {
      const density=Math.min(devicePixelRatio || 1,1.75);
      canvas.width=Math.round(width*density); canvas.height=Math.round(height*density);
      ctx.setTransform(density,0,0,density,0,0);
    }
    if (!pointer.pressure && !pointer.power) {
      pointer.x=pointer.targetX=width*.52; pointer.y=pointer.targetY=height*.45;
    }
    if (cinematic) exposure?.resize();
    else if (ctx) paint(0); else renderFallback();
  }

  function renderFallback() {
    // The same silhouette stays visible on browsers which disable Canvas 2D.
    const fragment=document.createDocumentFragment();
    buckets.forEach((grains,k) => {
      for (let i=0; i<grains.length; i+=11) {
        const g=grains[i], dot=document.createElement('i');
        dot.style.cssText='color:'+ink[k]+';left:'+(g.x*a+g.y*c+offsetX)+'px;top:'+(g.x*b+g.y*d+offsetY)+'px';
        fragment.append(dot);
      }
    });
    fallback.replaceChildren(fragment);
  }
  function paint(dt) {
    if (!ctx || !width || !height) return;
    const blend=1-Math.exp(-dt*10), mouse=pointer;
    mouse.x+=(mouse.targetX-mouse.x)*blend;
    mouse.y+=(mouse.targetY-mouse.y)*blend;
    mouse.impulse*=Math.exp(-dt*3.2);
    mouse.power+=(Math.max(mouse.pressure,mouse.impulse)-mouse.power)*blend;
    const t=clock, area=clamp(Math.min(width,height)*.22,85,230);
    for (let i=0; i<spineSamples; i++) {
      const s=spine[i], u=s.u;
      const windX=5*Math.sin(u*10+t*.58)+2.4*Math.sin(u*21-t*.46);
      const windY=8*Math.sin(u*12-t*.68)+2.5*Math.cos(u*27+t*.45);
      let dx=windX*a+windY*c, dy=windX*b+windY*d;
      if (mouse.power>.003) {
        const rx=s.x*a+s.y*c+offsetX+dx-mouse.x, ry=s.x*b+s.y*d+offsetY+dy-mouse.y;
        const fall=Math.exp(-(rx*rx+ry*ry)/(area*area));
        const near=fall*mouse.power;
        dx += (.46*rx-.21*ry+7)*near + (mouse.x/width-.5)*15*mouse.power*(.45+.55*Math.sin(u*Math.PI));
        dy += (.46*ry+.21*rx-11)*near + (mouse.y/height-.5)*13*mouse.power;
      }
      movingX[i]=dx; movingY[i]=dy;
    }
    ctx.clearRect(0,0,width,height);
    for (let j=0; j<buckets.length; j++) {
      ctx.fillStyle=ink[j];
      for (const g of buckets[j]) {
        const x=g.x*a+g.y*c+offsetX+movingX[g.index], y=g.x*b+g.y*d+offsetY+movingY[g.index];
        if (x<0 || x>width || y<0 || y>height) continue;
        const size=g.size*flatScale;
        ctx.fillRect(x,y,size,size*.86);
      }
    }
  }
  function animate(now) {
    raf=0;
    if (removed || cinematic || !ctx || document.hidden || motion.matches) return;
    // Capping this prelude at 30 fps leaves capacity for the chapter scene to load.
    if (!previous || now-previous>=31) {
      const dt=previous ? Math.min((now-previous)*.001,.08) : 1/30;
      previous=now; clock+=dt; paint(dt);
    }
    raf=requestAnimationFrame(animate);
  }
  function sync() {
    if (raf) cancelAnimationFrame(raf);
    raf=0; previous=0;
    if (cinematic) {
      if (document.hidden || motion.matches) finishExposure('interrupted');
      return;
    }
    if (removed || document.hidden || !ctx) return;
    if (motion.matches) {
      pointer.pressure=pointer.power=pointer.impulse=0; paint(0); return;
    }
    raf=requestAnimationFrame(animate);
  }
  function point(x,y) { pointer.targetX=x; pointer.targetY=y; pointer.pressure=1; }
  function touch(e) {
    point(e.clientX,e.clientY);
    if (e.pointerType==='mouse') return;
    // A quick tap still leaves a visible wake after the finger lifts.
    pointer.x=e.clientX; pointer.y=e.clientY; pointer.impulse=1; pointer.power=Math.max(.6,pointer.power);
  }
  function release() { pointer.pressure=0; }
  function prepare() {
    if (!stageFromEntrance || motion.matches || !ctx || removed) return;
    if (!toolkit) toolkit=import('./runtime/particle-aperture.mjs?v=83ba2cc44a').then(module=>{
      if (!removed) projector=module.prepareAperture();
      return module;
    }).catch(error=>{
      console.warn('The particle entrance is using its short dissolve.',error);
      return null;
    });
    return toolkit;
  }
  function finishExposure(reason='complete') {
    if (!cinematic) return;
    cinematic=false;clearTimeout(skipTimer);skipButton?.remove();skipButton=null;
    if(preliminary){preliminary();preliminary=null;}
    if (exposure) {
      const active=exposure;exposure=null;active.finish(reason);
    }
    gate.hidden=true;gate.removeAttribute('data-aperture');
    document.documentElement.classList.remove('particle-revealing');
    gate.style.removeProperty('--aperture-plate');
    dispose(true);
    window.dispatchEvent(new CustomEvent('monumental:aperture-end',{detail:{reason}}));
  }
  function clearSkip() {clearTimeout(skipTimer);skipButton?.remove();skipButton=null;}
  function spinDuringImport(grains) {
    let frame=0,elapsed=0,last=performance.now();
    const px=new Float32Array(grains.length),py=new Float32Array(grains.length);
    function draw(now) {
      elapsed+=Math.min(.1,(now-last)*.001);last=now;
      const pull=1-Math.exp(-elapsed*1.8);
      const angle=.58*pull+.22*(elapsed-pull/1.8);
      ctx.clearRect(0,0,width,height);
      const ellipse=clamp(height/width,.57,1);
      for(let i=0;i<grains.length;i++){
        const g=grains[i],turn=angle*(.70+.26*g.lane+.28*Math.cos(g.u*7.7));
        const dx=(g.x-.5)*width,dy=(g.y-.48)*height/ellipse;
        const radius=1-.12*pull;
        const x=width*.5+(dx*Math.cos(turn)-dy*Math.sin(turn))*radius;
        const y=height*.48+(dy*Math.cos(turn)+dx*Math.sin(turn))*ellipse*radius;
        px[i]=x/width;py[i]=y/height;
        if(x<0||y<0||x>width||y>height)continue;
        ctx.fillStyle=ink[g.shade];ctx.fillRect(x,y,g.size,g.size*.86);
      }
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return ()=>{
      cancelAnimationFrame(frame);
      if(elapsed>0)for(let i=0;i<grains.length;i++){grains[i].x=px[i];grains[i].y=py[i];}
    };
  }
  function beginExposure(event) {
    const button=event.target.closest?.('[data-enter]');
    if (!button || !gate.contains(button) || !gate.classList.contains('ready') || gate.classList.contains('done') ||
        !stageFromEntrance || cinematic || removed || !ctx || motion.matches) return;
    const ready=prepare();
    if (!ready) return;
    const grains=[];
    // Read the exact position currently visible, including the last pointer wake.
    for (let shade=0;shade<buckets.length;shade++) {
      for (const g of buckets[shade]) {
        grains.push({
          x:(g.x*a+g.y*c+offsetX+movingX[g.index])/width,
          y:(g.x*b+g.y*d+offsetY+movingY[g.index])/height,
          lane:g.lane,u:g.index/(spineSamples-1),seed:random(),shade,size:g.size*flatScale
        });
      }
    }
    cinematic=true; cancelAnimationFrame(raf);raf=0;
    gate.dataset.aperture='swirl';
    document.documentElement.classList.add('particle-revealing');
    window.dispatchEvent(new CustomEvent('monumental:aperture-start'));
    if(!cinematic)return;
    preliminary=spinDuringImport(grains);
    // Slow connections can take longer than the performance itself. Offer a
    // deliberate exit while continuing to draw until the true asset is ready.
    skipTimer=setTimeout(()=>{
      if(!cinematic||gate.dataset.aperture!=='swirl')return;
      skipButton=document.createElement('button');
      skipButton.type='button';skipButton.className='aperture-skip';
      skipButton.textContent='Skip transition';
      skipButton.addEventListener('click',()=>finishExposure('skipped'),{once:true});
      document.body.append(skipButton);
    },7000);
    ready.then(module=>{
      if (!cinematic) return;
      if (!module || !projector) return finishExposure('unavailable');
      preliminary();preliminary=null;
      try {
        exposure=module.runAperture({
          gate,ctx,origins:grains,ink,projector,measure:()=>({width,height}),
          onAcquired:clearSkip,
          onExpose:()=>window.dispatchEvent(new CustomEvent('monumental:aperture-expose')),
          onFinish:finishExposure
        });
      } catch (error) {
        console.warn('The flight will continue with a direct reveal.',error);
        finishExposure('unavailable');
      }
    });
  }
  function dispose(immediate=false) {
    if (removed) return;
    removed=true; cancelAnimationFrame(raf); clearTimeout(keyboardTimer);
    clearTimeout(warmup);
    state.disconnect(); resize.disconnect(); listeners.abort();
    projector?.dispose(); projector=null;
    if (gate.classList.contains('done')) {
      const keyboardEntry=gate.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
      gate.inert=true;
      if (keyboardEntry) queueMicrotask(() => document.querySelector('.mark')?.focus({preventScroll:true}));
    }
    // Retain the last frame during the CSS dissolve, then free the backing store.
    const free=() => {
      if (gate.classList.contains('done')) gate.hidden=true;
      canvas.width=canvas.height=1; fallback.replaceChildren();
    };
    if (motion.matches || immediate) free(); else setTimeout(free,780);
  }
  const state=new MutationObserver(() => {
    if (gate.classList.contains('done')) {
      if (cinematic) gate.inert=true;
      else dispose();
    } else if(gate.classList.contains('ready')) prepare();
  });
  const resize=new ResizeObserver(fit);
  state.observe(gate,{attributes:true,attributeFilter:['class']}); resize.observe(gate);
  try { ctx=canvas.getContext('2d',{alpha:true}); } catch {}
  listen(canvas,'contextlost',event => {
    event.preventDefault(); ctx=null;
    if(cinematic){finishExposure('context');return;}
    sync(); renderFallback();
  },false);
  listen(canvas,'contextrestored',() => {
    try { ctx=canvas.getContext('2d'); } catch {}
    if (ctx) { fallback.replaceChildren(); fit(); sync(); }
  });
  listen(gate,'pointerdown',touch);
  gate.addEventListener('click',beginExposure,{capture:true,signal:listeners.signal});
  listen(window,'monumental:flight-unavailable',()=>finishExposure('model-unavailable'));
  listen(window,'monumental:astronaut-state',event=>{if(event.detail?.failed)finishExposure('model-unavailable');});
  listen(window,'phase2:error',()=>finishExposure('scene-unavailable'));
  const gl=document.getElementById('gl');
  if(gl)listen(gl,'webglcontextlost',()=>finishExposure('context'));
  listen(window,'wheel',()=>{if(cinematic)finishExposure('skipped');});
  listen(window,'touchmove',()=>{if(cinematic)finishExposure('skipped');});
  listen(gate,'pointermove',e => point(e.clientX,e.clientY));
  listen(gate,'pointerleave',release); listen(gate,'pointercancel',release);
  listen(gate,'pointerup',e => { if (e.pointerType!=='mouse') release(); });
  listen(document,'keydown',event => {
    if(cinematic&&event.key==='Escape'){finishExposure('skipped');return;}
    const arrows={ArrowLeft:[.30,.49],ArrowUp:[.59,.30],ArrowRight:[.71,.43],ArrowDown:[.49,.55]};
    const p=arrows[event.key];
    if (!p || event.metaKey || event.ctrlKey || event.altKey) return;
    point(width*p[0],height*p[1]); clearTimeout(keyboardTimer);
    keyboardTimer=setTimeout(release,850);
  });
  listen(document,'visibilitychange',sync); listen(motion,'change',sync);
  listen(window,'pagehide',event => {
    if (cinematic) finishExposure('pagehide');
    else if (event.persisted) { cancelAnimationFrame(raf); raf=0; } else dispose();
  });
  listen(window,'pageshow',event => { if (event.persisted) { fit(); sync(); } });
  fit(); sync();
  if (stageFromEntrance && ctx && !motion.matches) warmup=setTimeout(prepare,240);
})();
