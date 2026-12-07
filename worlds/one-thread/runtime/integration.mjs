const notify = (name, detail) => window.dispatchEvent(new CustomEvent('phase2:' + name, { detail }));

export function createPhase2FrameLoop(draw, resetClock, host = window, page = document) {
  let entered = false;
  let suspended = false;
  let disposed = false;
  let pending = null;
  let activeTick = null;

  function canDraw() {
    return entered && !suspended && !disposed && !page.hidden;
  }

  function reconcile() {
    if (!canDraw()) {
      activeTick = null;
      if (pending !== null) host.cancelAnimationFrame(pending);
      pending = null;
      return;
    }
    if (activeTick) return;
    resetClock();
    // A visibility transition invalidates old callbacks, even if the browser already queued one.
    const tick = timestamp => {
      if (activeTick !== tick) return;
      pending = null;
      if (!canDraw()) { reconcile(); return; }
      draw(timestamp);
      if (activeTick === tick && canDraw()) pending = host.requestAnimationFrame(tick);
    };
    activeTick = tick;
    pending = host.requestAnimationFrame(tick);
  }
  function suspend() { suspended = true; reconcile(); }
  function resume() { suspended = false; reconcile(); }
  page.addEventListener('visibilitychange', reconcile);
  host.addEventListener('pagehide', suspend);
  host.addEventListener('pageshow', resume);
  return {
    start() { entered = true; reconcile(); },
    dispose() {
      disposed = true;
      reconcile();
      page.removeEventListener('visibilitychange', reconcile);
      host.removeEventListener('pagehide', suspend);
      host.removeEventListener('pageshow', resume);
    },
  };
}
let activeGallery = null;
let previousFocus = null;
let galleryProject = '';
let focusRevision = 0;

export function phase2Chapter(position, chapters) {
  const chapter = chapters[position];
  const index = chapter ? position + 1 : 0;
  document.documentElement.dataset.phase2Chapter = String(index);
  notify('chapter', { index, id: chapter?.id ?? null });
}

export function phase2Navigation(jump, count) {
  window.addEventListener('phase2:jump', event => {
    const index = event.detail?.index;
    if (Number.isInteger(index) && index >= 1 && index <= 6) jump(index);
  });
  notify('navigation', { chapters: 6, cameraMarks: count() });
}

export function phase2Ready() {
  document.documentElement.dataset.phase2Ready = 'true';
  notify('ready', {});
}

export function phase2Entered(sound) {
  notify('entered', { sound });
}

export function phase2Failure(error) {
  console.error('[Monumental Phase 02] The cinematic renderer could not start.', error);
  document.documentElement.dataset.phase2Ready = 'failed';
  notify('error', { message: 'The cinematic renderer could not start.' });
}

let releaseGalleryAudio = null;

function routeGalleryAudio(element) {
  element.muted = document.getElementById('sound-btn')?.getAttribute('aria-pressed') !== 'true';
  const events = ['playing','pause','ended','volumechange'];
  let audible = false;
  function signal(open) {
    if (audible === open) return;
    audible = open;
    window.dispatchEvent(new CustomEvent('monumental:gallery-audio',{detail:{open}}));
  }
  function sync() {
    signal(element.isConnected && !element.paused && !element.ended && !element.muted && element.volume > 0);
  }
  events.forEach(name => element.addEventListener(name,sync));
  return () => {
    events.forEach(name => element.removeEventListener(name,sync));
    signal(false);
  };
}

export function phase2Media(element, item) {
  releaseGalleryAudio?.();
  releaseGalleryAudio = null;
  if (element.tagName !== 'VIDEO') return;
  if (item.sound) releaseGalleryAudio = routeGalleryAudio(element);
  if (item.label) element.setAttribute('aria-label', item.label);
  for (const kind of ['captions', 'descriptions']) {
    if (!item[kind]) continue;
    const track = document.createElement('track');
    track.kind = kind;
    track.label = kind === 'captions' ? 'English captions' : 'English descriptions';
    track.srclang = 'en';
    track.src = item[kind];
    element.appendChild(track);
  }
}

function trapGalleryTabs(event) {
  if (event.key !== 'Tab' || !activeGallery) return;
  const stops = Array.from(activeGallery.querySelectorAll('button:not([disabled]), video[controls], a[href], [tabindex="0"]'))
    .filter(element => element.getClientRects().length);
  if (!stops.length) return;
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export function phase2GalleryOpen(element, projectId, opener) {
  focusRevision++;
  if (!activeGallery) previousFocus = opener ?? document.activeElement?.closest('.wl');
  activeGallery = element;
  galleryProject = projectId;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-modal', 'true');
  element.setAttribute('aria-labelledby', 'wm-title');
  element.addEventListener('keydown', trapGalleryTabs);
  requestAnimationFrame(() => {
    if (activeGallery === element) element.querySelector('.wm-close')?.focus({ preventScroll: true });
  });
  notify('gallery', { open: true, id: projectId });
}

export function phase2GalleryClose(element) {
  releaseGalleryAudio?.();
  releaseGalleryAudio = null;
  element.removeEventListener('keydown', trapGalleryTabs);
  activeGallery = null;
  const opener = previousFocus;
  const revision = ++focusRevision;
  previousFocus = null;
  const chapterLinks = [document.querySelector('#index a[data-jump="4"]'), document.querySelector('#rail a[data-jump="4"]')];
  const initial = returnFocus([opener, ...chapterLinks]);
  notify('gallery', { open: false, id: galleryProject });
  galleryProject = '';
  // Native 3D hit-testing refreshes the currently visible gallery label on the next world frame.
  requestAnimationFrame(() => {
    if (revision !== focusRevision || activeGallery) return;
    const current = document.activeElement;
    if (current && current !== document.body && current !== initial && current !== opener && !element.contains(current)) return;
    returnFocus([opener, ...chapterLinks]);
  });
}

function returnFocus(candidates) {
  for (const candidate of candidates) {
    if (!canReturnFocus(candidate)) continue;
    candidate.focus({ preventScroll: true });
    if (document.activeElement === candidate) return candidate;
  }
  return null;
}

function canReturnFocus(element) {
  if (!element?.isConnected || element.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
  if (element.matches('.wl') && !element.classList.contains('on')) return false;
  const style = getComputedStyle(element);
  const box = element.getBoundingClientRect();
  return style.display !== 'none' && style.visibility === 'visible' &&
    box.width > 0 && box.height > 0 && box.bottom > 0 && box.right > 0 &&
    box.top < innerHeight && box.left < innerWidth;
}
