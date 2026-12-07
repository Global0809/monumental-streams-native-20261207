import { worlds, worldForId, nextWorld, phaseHash, readRoute } from './worlds.js';
import { destinationForSource, mountWorld, phaseEntry } from './phase-mount.js';

const byId = (id) => document.getElementById(id);
const experience = byId('experience');
const passage = byId('passage');
const scene = byId('hero-scene');
const dock = byId('phase-dock');
const directory = byId('chapter-index');
const directoryList = byId('index-list');
const stage = byId('phase-stage');
const mount = byId('phase-mount');
const status = byId('phase-status');
const statusLabel = byId('phase-status-label');
const statusDetail = byId('phase-status-detail');
const enter = byId('enter-selected');
const retry = byId('retry-phase');
const directOpen = byId('open-phase-window');
const backLink = byId('back-link');
const nextLink = byId('next-phase');
const sourceReturn = byId('source-return');
const indexButton = byId('open-index');
const motionControl = byId('motion-setting');
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const title = 'Monumental Streams · AICANFEEL';
const preferenceKey = 'aicanfeel.monumental.integrated.navigation.v1';
const safeRecord = /^[a-z0-9_-]{1,110}$/;

function readPreferences() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(preferenceKey));
  } catch {
    // A private browsing context can decline storage. Navigation still works.
  }
  return {
    reducedMotion: saved?.reducedMotion === true,
    visited: new Set(Array.isArray(saved?.visited) ? saved.visited.filter(worldForId) : []),
    completed: new Set(Array.isArray(saved?.completed) ? saved.completed.filter(worldForId) : []),
  };
}

const preferences = readPreferences();
let hero;
let heroLoading;
let selected = worlds[0];
let desired;
let active;
let processing = false;
let requestedKey;
let sequence = 0;
let noticeTimer;
let transitionFrame;

function savePreferences() {
  try {
    localStorage.setItem(preferenceKey, JSON.stringify({
      reducedMotion: preferences.reducedMotion,
      visited: [...preferences.visited],
      completed: [...preferences.completed],
    }));
  } catch {
    // Keep session progress available even if browser preferences cannot persist.
  }
}

function reducedMotion() {
  return preferences.reducedMotion || motionPreference.matches;
}

function setMotion() {
  motionControl.checked = reducedMotion();
  motionControl.disabled = motionPreference.matches;
  motionControl.title = motionPreference.matches ? 'Enabled by your system motion preference' : '';
  experience.dataset.reducedMotion = String(reducedMotion());
  hero?.setReducedMotion(reducedMotion());
}

function makePhaseLink(world, location) {
  const link = document.createElement('a');
  const number = String(world.number).padStart(2, '0');
  link.className = `${location}-link`;
  link.href = phaseHash(world.id);
  link.dataset.world = world.id;
  link.style.setProperty('--phase-color', world.color);
  const label = link.appendChild(document.createElement('span'));
  label.className = 'phase-number';
  label.textContent = number;
  label.setAttribute('aria-hidden', 'true');

  if (location === 'dock') {
    const text = link.appendChild(document.createElement('span'));
    text.className = 'dock-title';
    text.textContent = world.title;
  } else {
    const copy = link.appendChild(document.createElement('span'));
    copy.appendChild(document.createElement('strong')).textContent = world.title;
    copy.appendChild(document.createElement('small')).textContent = world.description;
  }
  const arrow = link.appendChild(document.createElement('span'));
  arrow.className = 'dock-arrow';
  arrow.textContent = '↗';
  arrow.setAttribute('aria-hidden', 'true');
  return link;
}

for (const world of worlds) {
  dock.append(makePhaseLink(world, 'dock'));
  directoryList.append(makePhaseLink(world, 'index'));
}

function updatePhaseLinks(world) {
  for (const link of directoryList.children) {
    const entry = worldForId(link.dataset.world);
    if (link.dataset.world === world?.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    const progress = preferences.completed.has(entry.id) ? ', completed'
      : preferences.visited.has(entry.id) ? ', visited' : '';
    link.setAttribute('aria-label', `Phase ${entry.number}, ${entry.title}${progress}. ${entry.description}`);
  }
}

function chooseWorld(id) {
  const world = worldForId(id);
  if (!world) return;
  selected = world;
  for (const link of dock.children) link.dataset.selected = String(link.dataset.world === world.id);
  enter.firstChild.textContent = `Enter ${world.title} `;
}

function animateTransition(color) {
  const panel = experience.querySelector('.phase-transition');
  panel.classList.remove('reveal');
  panel.style.setProperty('--transition-color', color || 'var(--gold)');
  cancelAnimationFrame(transitionFrame);
  if (!reducedMotion()) transitionFrame = requestAnimationFrame(() => panel.classList.add('reveal'));
}

function setNotice(text) {
  const notice = byId('service-notice');
  clearTimeout(noticeTimer);
  notice.textContent = text;
  notice.hidden = !text;
  if (text) noticeTimer = setTimeout(() => { notice.hidden = true; }, 7000);
}

function announce(text) {
  byId('announcer').textContent = text;
}

function hydrateHero() {
  if (heroLoading) return;
  heroLoading = import('./hero/native-hero.js').then(({ mountNativeHero }) => {
    hero = mountNativeHero(scene, {
      onFocus: (id) => {
        experience.dataset.heroSelection = String(Boolean(worldForId(id)));
        chooseWorld(id);
      },
      onSelect: (id) => {
        if (worldForId(id) && !passage.hidden) navigate(phaseHash(id), { nativeHandoff: true });
      },
      onDirectory: openDirectory,
      onState: (state) => { experience.dataset.heroState = state; },
    });
    hero.setReducedMotion(reducedMotion());
    hero?.setActive(!passage.hidden && !document.hidden);
  }).catch((error) => {
    console.warn('The 3D Passage is unavailable.', error);
    experience.dataset.heroState = 'failed';
  });
}

function focusInPassage() {
  if (experience.dataset.heroState !== 'failed') {
    indexButton.focus({ preventScroll: true });
    return;
  }
  const current = [...dock.children].find((link) => link.dataset.world === selected.id);
  current?.focus({ preventScroll: true });
}

function showPassage({ invalid, focus }) {
  stage.hidden = true;
  passage.hidden = false;
  backLink.hidden = true;
  nextLink.hidden = true;
  sourceReturn.hidden = true;
  byId('header-current').hidden = true;
  experience.classList.remove('in-phase');
  experience.dataset.heroSelection = 'false';
  document.title = title;
  updatePhaseLinks();
  hydrateHero();
  hero?.setActive(!document.hidden);
  if (focus) requestAnimationFrame(focusInPassage);
  if (invalid) setNotice('This phase link is unavailable. Choose a phase from the Passage.');
  announce('The Passage');
}

function showStatus(world, detail = '', recovery = false) {
  status.hidden = false;
  mount.inert = true;
  statusLabel.textContent = recovery ? `${world.title} is taking longer to open` : `Entering ${world.title}`;
  statusDetail.textContent = detail;
  retry.hidden = !recovery;
  directOpen.hidden = !recovery;
}

function markComplete(world) {
  if (preferences.completed.has(world.id)) return;
  preferences.completed.add(world.id);
  savePreferences();
  updatePhaseLinks(active?.world);
}

async function leavePhase() {
  const phase = active;
  if (!phase) return;
  active = undefined;
  phase.abort.abort();
  clearTimeout(phase.timer);
  // MyWeb can queue a save immediately before the visitor clicks a host control.
  // Let the shipped save queue finish before removing the document and its port.
  try {
    await phase.handle?.flush?.();
  } finally {
    phase.handle?.dispose();
    mount.replaceChildren();
  }
}

function sourceRecordFromState() {
  const id = history.state?.myWebRecord;
  return typeof id === 'string' && safeRecord.test(id) ? id : undefined;
}

async function openSourceFromMyWeb(phase, route, target, recordId) {
  try {
    const destination = await destinationForSource(route, target, recordId);
    if (active !== phase || phase.abort.signal.aborted) return;
    if (!destination) {
      setNotice('This source is outside the connected phases. You can still explore its MyWeb record.');
      return;
    }
    const from = phaseHash('myweb', new URLSearchParams({ record: recordId }).toString());
    history.replaceState(history.state, '', from);
    navigate(phaseHash(destination.id, destination.query), { myWebRecord: recordId });
  } catch {
    setNotice('MyWeb could not open that source. Try again from the record.');
  }
}

async function showPhase(request) {
  const { world, query, record, focus } = request;
  const phase = { world, abort: new AbortController(), key: request.key, ready: false };
  active = phase;
  chooseWorld(world.id, false);
  hero?.setActive(false);
  passage.hidden = true;
  stage.hidden = false;
  experience.classList.add('in-phase');
  const current = byId('header-current');
  current.textContent = `${String(world.number).padStart(2, '0')} / ${world.title}`;
  current.hidden = false;
  backLink.hidden = false;
  sourceReturn.hidden = !record;
  const next = nextWorld(world.id);
  nextLink.hidden = !next || Boolean(record);
  if (next) {
    nextLink.href = phaseHash(next.id);
    nextLink.textContent = `${next.title} →`;
    nextLink.setAttribute('aria-label', `Next phase, ${next.title}`);
  }
  document.title = `${world.title} · Monumental Streams`;
  preferences.visited.add(world.id);
  savePreferences();
  updatePhaseLinks(world);
  directOpen.href = phaseEntry(world, query).href;
  showStatus(world);
  phase.timer = setTimeout(() => {
    if (phase === active && !phase.ready && !phase.abort.signal.aborted) {
      showStatus(world, 'You can retry the embedded phase or open its standalone view.', true);
    }
  }, 14000);
  if (focus) requestAnimationFrame(() => backLink.focus({ preventScroll: true }));
  announce(`Phase ${world.number}, ${world.title}`);

  const alive = () => active === phase && !phase.abort.signal.aborted;
  const onReady = () => {
    if (!alive() || phase.ready) return;
    phase.ready = true;
    clearTimeout(phase.timer);
    status.hidden = true;
    mount.inert = false;
  };
  const onContinue = () => {
    if (!alive()) return;
    markComplete(world);
    if (next) navigate(phaseHash(next.id));
  };

  try {
    phase.handle = await mountWorld(mount, world, query, {
      signal: phase.abort.signal,
      reducedMotion: reducedMotion(),
      onReady,
      onContinue,
      onExit: () => {
        if (!alive()) return;
        if (sourceRecordFromState()) returnToSource();
        else navigate('#/');
      },
      onComplete: () => markComplete(world),
      onOpenSource: (route, target, id) => openSourceFromMyWeb(phase, route, target, id),
      onIssue: (message) => {
        if (alive()) setNotice(message);
      },
    });
  } catch (error) {
    if (!alive()) return;
    clearTimeout(phase.timer);
    console.warn(`Could not mount ${world.title}.`, error);
    showStatus(world, 'You can retry the embedded phase or open its standalone view.', true);
  }
}

async function processRoutes() {
  processing = true;
  try {
    while (desired) {
      const request = desired;
      desired = undefined;
      await leavePhase();
      if (desired) continue;
      setNotice('');
      if (request.sequence > 1 && request.world && !request.nativeHandoff) animateTransition(request.world.color);
      if (request.world) await showPhase(request);
      else showPassage(request);
    }
  } finally {
    processing = false;
  }
}

function queueRoute({ force = false, focus = true } = {}) {
  const route = readRoute(window.location.hash);
  const record = sourceRecordFromState();
  const key = `${window.location.hash}|${record || ''}`;
  if (!force && key === requestedKey) return;
  requestedKey = key;
  active?.abort.abort();
  desired = { ...route, record, key, sequence: ++sequence, focus, nativeHandoff: history.state?.nativeHandoff === true };
  if (!processing) void processRoutes();
}

function navigate(hash, state = null) {
  if (location.hash !== hash || sourceRecordFromState() !== state?.myWebRecord) {
    history.pushState(state, '', hash);
  }
  queueRoute();
}

function returnToSource() {
  const record = sourceRecordFromState();
  if (record) navigate(phaseHash('myweb', new URLSearchParams({ record }).toString()));
  else navigate('#/');
}

function activateLink(event) {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href^="#/"]');
  if (!link) return;
  event.preventDefault();
  if (directory.open) directory.close();
  navigate(link.hash);
}

experience.addEventListener('click', activateLink);
directory.addEventListener('click', activateLink);
enter.addEventListener('click', () => navigate(phaseHash(selected.id)));
retry.addEventListener('click', () => queueRoute({ force: true }));
sourceReturn.addEventListener('click', returnToSource);
window.addEventListener('popstate', () => queueRoute());
window.addEventListener('hashchange', () => queueRoute());
window.addEventListener('pageshow', () => hero?.setActive(!passage.hidden && !document.hidden));
document.addEventListener('visibilitychange', () => hero?.setActive(!passage.hidden && !document.hidden));

function openDirectory() {
  if (directory.open) return;
  directory.showModal();
  const current = directoryList.querySelector('[aria-current="page"]');
  (current || directory.querySelector('.close-index')).focus();
}
indexButton.addEventListener('click', openDirectory);
directory.addEventListener('click', (event) => {
  if (event.target !== directory) return;
  const bounds = directory.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) directory.close();
});
motionControl.addEventListener('change', () => {
  preferences.reducedMotion = motionControl.checked;
  savePreferences();
  setMotion();
});
motionPreference.addEventListener('change', setMotion);
byId('experience').querySelector('[data-skip]').addEventListener('click', (event) => {
  event.preventDefault();
  (!passage.hidden && experience.dataset.heroState === 'failed' ? dock : indexButton).focus();
});
dock.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  const links = [...dock.children];
  const index = links.indexOf(document.activeElement);
  if (index < 0) return;
  event.preventDefault();
  const direction = event.key === 'ArrowLeft' ? -1 : 1;
  const next = links[(links.length + index + direction) % links.length];
  next.focus();
  chooseWorld(next.dataset.world);
});

chooseWorld(selected.id);
setMotion();
queueRoute({ focus: false });
