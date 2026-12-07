/* The scene's React tree contains only the renderer and the six Monumental material presets.
   All visitor controls, routing, project data and audible playback belong to the outer website. */
(() => {
  const { React, createRoot, Scene, Provider, useThree, useFrame, phase, routes, destinations, limits, stone, device, project } = window.monumentalEngine;
  let root, getState, timer, stopped = false, frames = 0, painted = false, boundedArrivals = 0;
  let presentation = 'warming', wanted = 0, selected = 0, lossHandler, startFailure;
  let whenReady, whenFailed;
  const lifetime = new AbortController();
  const ready = new Promise((resolve, reject) => { whenReady = resolve; whenFailed = reject; });
  ready.catch(() => {});
  function failure(message) {
    if (stopped) return;
    startFailure = String(message || 'WebGPU scene unavailable');
    if (painted) lossHandler?.(startFailure);
    else whenFailed(new Error(startFailure));
  }
  function applySelection() {
    const state = project.getState();
    if (selected !== state.currentProjectIndex && state.morphStatus === 'idle') state.setProject(selected);
  }
  // Morphing, entering and backing out all belong to the same authored timeline.
  // Listen for actual completion so a fast switch can never open the previous crystal.
  function waitForState(store, matches, milliseconds, signal) {
    if (signal.aborted || stopped) return Promise.resolve(false);
    if (matches(store.getState())) return Promise.resolve(true);
    return new Promise(resolve => {
      const unsubscribe = store.subscribe(state => { if (matches(state)) finish(true); });
      const cancel = () => finish(false);
      const timeout = setTimeout(cancel, milliseconds);
      function finish(value) {
        clearTimeout(timeout);
        unsubscribe();
        signal.removeEventListener('abort', cancel);
        resolve(value);
      }
      signal.addEventListener('abort', cancel, {once:true});
    });
  }
  async function enterProject(index, parentSignal) {
    const signal = AbortSignal.any([lifetime.signal, parentSignal]);
    selected = index;
    applySelection();
    if (!await waitForState(project, p => p.currentProjectIndex === index && p.morphStatus === 'idle', 2700, signal)) return false;
    if (!await waitForState(stone, s => s.isStoneSurfaced, 1600, signal)) return false;
    if (signal.aborted || stopped) return false;
    project.getState().enterInterior();
    if (await waitForState(project, p => p.interiorStatus === 'interior', 4250, signal)) return true;
    const state=project.getState();
    if (signal.aborted || stopped || startFailure || state.currentProjectIndex!==index || state.interiorStatus!=='entering') return false;
    // Compiling the first caustic material can hold several real-time frames.
    // The engine's own deep-link pose completes the correct chamber without
    // making the viewer sit through a second entrance or discarding the scene.
    const route=routes.getState();
    if (route.route.scene==='projectInterior') route.settle(destinations.PROJECTS);
    route.request(destinations.interiorRoute(index),'deeplink');
    boundedArrivals++;
    return project.getState().interiorStatus==='interior';
  }
  function resetProject() {
    const state = project.getState();
    if (state.interiorStatus !== 'exterior') state.snapToExterior();
    if (routes.getState().route.scene==='projectInterior') routes.getState().request(destinations.PROJECTS,'deeplink');
  }
  async function exitProject(parentSignal) {
    const signal = AbortSignal.any([lifetime.signal, parentSignal]);
    const state = project.getState();
    if (signal.aborted || stopped || state.interiorStatus === 'exterior') return;
    if (state.interiorStatus !== 'interior') { resetProject(); return; }
    state.exitInterior();
    const finished = await waitForState(project, p => p.interiorStatus === 'exterior', 3200, signal);
    if (!finished && !signal.aborted && !stopped) resetProject();
  }
  function present(value) {
    presentation = value;
    const state = getState?.();
    if (!state) return;
    const mode = value === 'parked' || (value==='warming' && painted) || document.hidden ? 'never' : 'always';
    if (state.frameloop !== mode) state.setFrameloop(mode);
    if (mode === 'always') state.invalidate();
  }
  function destination(y) {
    if (y < limits.S()) return destinations.LANDING;
    if (y < limits.i()) return destinations.PROJECTS;
    if (y < limits._()) return destinations.ABOUT;
    return destinations.CONTACT;
  }
  function jump(unit) {
    routes.getState().request(destination(unit * innerHeight),'deeplink');
  }
  function scroll(y) {
    wanted = y;
    if (Math.abs(scrollY - y) > 0.6) scrollTo(0, y);
    routes.getState().request(destination(y),'scroll');
  }
  window.phaseNativeObserver = function SceneObserver() {
    const read = useThree(state => state.get);
    React.useLayoutEffect(() => {
      getState = read;
      const gl = read().gl;
      gl.backend?.device?.lost?.then(info => { if (!stopped) failure(info.message || 'Graphics device disconnected'); });
      present(presentation);
      return () => { getState = undefined; };
    }, [read]);
    useFrame(() => {
      frames++;
      if (!painted && frames > 3 && phase.getState().hasArrivalSceneRevealed) {
        painted = true;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (!stopped) { present(presentation); whenReady(); }
        }));
      }
    });
    return null;
  };
  const unsubscribe = project.subscribe((next, previous) => {
    if (next.morphStatus === 'idle' && previous.morphStatus !== 'idle') queueMicrotask(applySelection);
  });
  function sendPointer(type, x, y) {
    const canvas = document.querySelector('canvas');
    if (!canvas) return;
    const init = { bubbles:true, pointerType:'mouse', pointerId:1, isPrimary:true, clientX:x * innerWidth, clientY:y * innerHeight, button:0, buttons:type==='pointerdown'?1:0 };
    canvas.dispatchEvent(new PointerEvent(type, init));
    if (type === 'pointermove') canvas.dispatchEvent(new MouseEvent('mousemove', init));
  }
  const visibility = () => present(presentation);
  document.addEventListener('visibilitychange',visibility);
  async function start(unit, index, content = {}) {
    if (root || stopped) return ready;
    let response = await fetch('./presets.json');
    if (!response.ok) throw new Error('Project materials unavailable');
    const presets = await response.json();
    // The iframe has its own document and font set. Reuse the shell's cached font
    // files so the lettering on the dimensional panel matches the dossier it opens.
    for (const font of content.fonts || []) {
      const face = new FontFace(font.family, 'url(' + JSON.stringify(font.url) + ')', {weight:font.weight});
      document.fonts.add(face);
      face.load().catch(() => {});
    }
    const records = new Map((content.projects || []).map(record => [record.id, record]));
    const docs = presets.map(preset => {
      const record = records.get(preset.slug);
      if (!record) return preset;
      const lighting=record.lighting;
      const caustics=lighting?{
        ...preset.caustics, wallColor:lighting[0], wallColor2:lighting[1],
        lightColor:lighting[2], tint:record.ink, tintAmount:.28, ambient:1.15,
        intensity:.66, webStrength:.76, videoAmount:.28, breath:.3,
      }:preset.caustics;
      return {
        ...preset, caustics,
        editorial: { title:record.title, year:'AICANFEEL', overline:record.overline, tagline:record.format, description:record.lead },
        media: { ...preset.media, heroMedia:{url:record.cover,mimeType:'image/webp'} },
      };
    });
    if (stopped) throw new Error('Scene closed');
    wanted = unit * innerHeight; selected = index;
    routes.getState().settle(destination(wanted));
    root = createRoot(document.querySelector('#surface'), { onUncaughtError: error => failure(error.message) });
    root.render(React.createElement(Provider,{cmsDocs:docs},React.createElement(Scene)));
    const state = phase.getState();
    state.setLoaderExitStarted(true); state.setExperienceInteractive(true); state.setLoaderUnmounted(true);
    scroll(wanted);
    timer = setInterval(() => {
      if (device.getState().variant === 'lite') failure('Native graphics capability check failed');
      if (painted || startFailure || stopped) clearInterval(timer);
    },200);
    return ready;
  }
  function dispose() {
    if (stopped) return;
    stopped = true; lifetime.abort(); clearInterval(timer); unsubscribe();document.removeEventListener('visibilitychange',visibility);
    try { root?.unmount(); } finally { root = undefined; getState = undefined; }
  }
  window.monumentalScene = {
    start, scroll, jump, present, dispose, enterProject, exitProject, resetProject,
    select(value) { selected = value; applySelection(); },
    quality(value) { const s=getState?.();if(s && value==='economy') s.setDpr(Math.min(1,s.viewport.dpr)); },
    point(x,y) { sendPointer('pointermove',x,y); },
    tap(x,y) { sendPointer('pointermove',x,y);sendPointer('pointerdown',x,y);sendPointer('pointerup',x,y); },
    listenForLoss(callback) { lossHandler = callback; if (startFailure && painted) callback(startFailure); },
    metrics() { const state=project.getState(); return { frames, index:state.currentProjectIndex, interior:state.interiorStatus, morph:state.morphStatus, boundedArrivals, position:scrollY, route:routes.getState().route.scene, surfaced:stone.getState().isStoneSurfaced, presentation, failed:startFailure }; }
  };
})();
