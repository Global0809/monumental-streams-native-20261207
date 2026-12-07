import { gateForSlug, heroBase, heroBridgeVersion as version, heroChannel as channel } from './gates.js';

const origin = window.location.origin;
const base = new URL(heroBase, origin);
const anchor = document.querySelector('script[data-monumental-hero-bridge]');

if (anchor && window.parent !== window && base.origin === origin && window.location.pathname.startsWith(base.pathname)) {
  connect().catch((error) => {
    console.warn('Monumental hero bridge could not connect.', error);
    send('failed');
  });
}

function send(type, id) {
  window.parent.postMessage({ channel, version, type, ...(id ? { id } : {}) }, origin);
}

async function waitForRouter(getNuxtApp) {
  // The frame can finish its HTML load before the original Nuxt app has hydrated.
  for (let attempt = 0; attempt < 200; attempt++) {
    try {
      const app = getNuxtApp();
      if (app.$router) {
        await app.$router.isReady();
        return app;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error('The hero route controller did not initialize.');
}

async function connect() {
  const { i: getNuxtApp, af: events, ag: eventKeys, at: graphics } =
    await import(new URL('_nuxt-streams/B5B1E9Dr.js', base));
  const app = await waitForRouter(getNuxtApp);
  const router = app.$router;
  const canvas = graphics.Canvas;
  const sound = app.$soundManager;
  const listeners = new AbortController();
  const { signal } = listeners;
  const originalPush = router.push;
  const releaseRoot = new URL('../', import.meta.url);
  let selected;
  let enteredPath;
  let entryRevision = 0;
  let suspended = false;
  let drawingPaused = false;
  let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let restoreScene = () => {};

  const styles = document.createElement('style');
  const studio = new URL('studio', base).pathname;
  const contact = new URL('contact', base).pathname;
  styles.textContent = `
    .work-detail { position: fixed !important; inset: 0; overflow: hidden; pointer-events: none; }
    .work-detail, .work-detail * { visibility: hidden !important; }
    .links-reveal .links a:is([href="${studio}"], [href="${studio}/"], [href="${contact}"], [href="${contact}/"]) { display: none; }
  `;
  document.head.append(styles);

  function destination(route) {
    return route.name === 'work-slug' && typeof route.params.slug === 'string'
      ? gateForSlug(route.params.slug)
      : undefined;
  }

  function directory() {
    if (!suspended) send('directory');
  }

  function push(to) {
    const route = router.resolve(to);
    // Leave the native action, sound and route transition intact. Replace the
    // nested route entry so the address bar history belongs to the parent.
    if (destination(route)) return router.replace(to);
    if (route.name === 'index') return originalPush.call(router, to);
    directory();
    return Promise.resolve();
  }

  function selectedProject(data) {
    const project = data?.project;
    selected = project ? gateForSlug(project.slug?.current) : undefined;
    if (!selected) {
      send('focus');
      return;
    }
    // The authored component receives this same project object. Its portal
    // animation, title reveal and arrows still use the original identity.
    project.title = selected.title;
    project.client = `Phase ${String(selected.number).padStart(2, '0')}`;
    send('focus', selected.id);
  }

  function afterEnter() {
    const route = router.currentRoute.value;
    const gate = destination(route);
    if (!gate || suspended || enteredPath === route.fullPath) return;
    enteredPath = route.fullPath;
    const revision = ++entryRevision;
    const handoff = () => {
      if (!signal.aborted && !suspended && entryRevision === revision && router.currentRoute.value.fullPath === route.fullPath) {
        send('enter', gate.id);
      }
    };
    // The route cover has its own authored tween after the page opacity fades.
    // Let that WebGL transition settle before the parent covers the scene.
    const background = canvas.mainScene?._projectBgTween;
    if (background?.then && background.progress() < 1) background.then(handoff);
    else handoff();
  }

  function syncDrawing() {
    if (suspended === drawingPaused || !canvas.raf || !canvas.raf30) return;
    if (suspended) canvas.stop();
    else {
      canvas._lastTickTime = undefined;
      canvas.start();
    }
    drawingPaused = suspended;
  }

  function attachScene() {
    if (signal.aborted) return;
    const scene = canvas.mainScene;
    const portal = scene?.marker?.portal;
    const controller = scene?.cameraController;
    const originalShow = portal?.show;
    const originalFocus = controller?.focusOn;
    if (originalShow) {
      portal.show = function (...args) {
        if (selected?.preview) args[4] = new URL(selected.preview, releaseRoot).href;
        return originalShow.apply(this, args);
      };
    }
    if (originalFocus) {
      controller.focusOn = function (...args) {
        const result = originalFocus.apply(this, args);
        if (reducedMotion) this._focusDuration = 0.12;
        return result;
      };
    }
    restoreScene = () => {
      if (originalShow) portal.show = originalShow;
      if (originalFocus) controller.focusOn = originalFocus;
    };
    syncDrawing();
  }

  function message(event) {
    const data = event.data;
    if (event.origin !== origin || event.source !== window.parent ||
        data?.channel !== channel || data.version !== version) return;
    if (data.type === 'resume' || data.type === 'motion') {
      const nextMotion = Boolean(data.reducedMotion) || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const controller = canvas.mainScene?.cameraController;
      if (nextMotion && !reducedMotion && controller && controller._focusElapsed < controller._focusDuration) {
        controller._focusStart.copy(controller.focusOffset);
        controller._focusElapsed = 0;
        controller._focusDuration = 0.12;
      }
      reducedMotion = nextMotion;
    }
    if (data.type === 'suspend' && !suspended) {
      entryRevision++;
      suspended = true;
      sound?.videoAudioStart?.();
      syncDrawing();
    } else if (data.type === 'resume') {
      entryRevision++;
      if (suspended) {
        suspended = false;
        sound?.videoAudioStop?.();
        syncDrawing();
      }
      enteredPath = undefined;
      if (router.currentRoute.value.name !== 'index') {
        router.replace({ name: 'index' }).catch((error) => console.warn('The hero overview could not reopen.', error));
      }
    }
  }

  function click(event) {
    const control = event.target instanceof Element && event.target.closest('.menu-toggle, .cta-btn, .links-reveal .links a');
    if (!control) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    directory();
  }

  router.push = push;
  events.on(eventKeys.PROJECT_ACTIVE, selectedProject);
  const removeRouteGuard = router.beforeEach((route) => {
    if (route.name === 'index' || destination(route)) return true;
    directory();
    return false;
  });
  const removeTransition = app.hook('TRANSITION:AFTER_ENTER', afterEnter);
  window.addEventListener('message', message, { signal });
  document.addEventListener('click', click, { capture: true, signal });
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    listeners.abort();
    events.off(eventKeys.PROJECT_ACTIVE, selectedProject);
    removeTransition();
    removeRouteGuard();
    if (router.push === push) router.push = originalPush;
    restoreScene();
    styles.remove();
  }, { signal });
  canvas.initPromise.then(attachScene);
  send('ready');
}
