import { workspaceSnapshot } from './career.js';
import { employerCandidates } from './career-data.js';
import { readRevenueWorkspace } from './revenue.js';
import { formatRevenue, revenueStatusAt, localDate } from './revenue-data.js';
import { readPassport, passportKey } from './journey-passport.mjs';
import { railStops, tracks, destinations, tours } from './signal-catalog.mjs';
import { installToolFinder } from './signal-search.mjs';

installToolFinder();
const stateKey = 'aicanfeel.monumental.phase05.signal-room.v1';
const trackOrder = Object.keys(tracks);
const requested = new URLSearchParams(location.search).get('line');
const main = document.querySelector('.signal-main');
const statPanel = document.getElementById('signal-stats');
const toolPanel = document.getElementById('signal-track-links');
const pinsPanel = document.getElementById('signal-pins');
const notice = document.getElementById('signal-status');
const trackButtons = [...document.querySelectorAll('[data-track]')];
const cueSelect = document.getElementById('signal-tour');
const cueBack = document.getElementById('cue-back');
const cueNext = document.getElementById('cue-next');
let track = Object.hasOwn(tracks, requested) ? requested : 'candidate';
let setSceneTrack;
let feedbackTimer;
let state = readState();

function readState() {
  try {
    const storage = JSON.parse(localStorage.getItem(stateKey)) ?? {};
    return {
      pins: Array.isArray(storage.pins) ? [...new Set(storage.pins.filter(id => Object.hasOwn(destinations, id)))].slice(0, 6) : [],
      tour: Object.hasOwn(tours, storage.tour) ? storage.tour : 'showcase',
      step: Number.isInteger(storage.step) ? Math.max(0, storage.step) : 0
    };
  } catch {
    return { pins: [], tour: 'showcase', step: 0 };
  }
}

function announce(message) {
  clearTimeout(feedbackTimer);
  notice.textContent = message;
  feedbackTimer = setTimeout(() => { notice.textContent = ''; }, 4700);
}

function writeState(next) {
  state = next;
  try {
    localStorage.setItem(stateKey, JSON.stringify(state));
    return true;
  } catch {
    announce('This browser could not save the change. It stays on this page.');
    return false;
  }
}

function statsFor(activeTrack) {
  const workspace = workspaceSnapshot(window);
  if (activeTrack === 'candidate') return [
    ['Pilot and preview roles', workspace.roles.length],
    ['Tracked opportunities', workspace.storageReadable ? workspace.tracker.length : 'Unavailable'],
    ['Saved evidence examples', workspace.storageReadable ? workspace.profile.evidence.length : 'Unavailable']
  ];
  if (activeTrack === 'employer') {
    const stageCounts = employerCandidates.reduce((counts, person) => {
      const stage = workspace.employer[person.id] ?? 'New';
      counts.set(stage, (counts.get(stage) ?? 0) + 1);
      return counts;
    }, new Map());
    return [
      ['Local listing drafts', workspace.storageReadable ? workspace.listings.length : 'Unavailable'],
      ['Sample candidates in review', workspace.storageReadable ? stageCounts.get('In review') ?? 0 : 'Unavailable'],
      ['Sample candidates at interview', workspace.storageReadable ? stageCounts.get('Interview') ?? 0 : 'Unavailable']
    ];
  }
  const today = localDate();
  const { list, valid } = readRevenueWorkspace(window, 'saved', today);
  const overdue = list.filter(invoice => revenueStatusAt(invoice, today) === 'overdue');
  const open = list.filter(invoice => revenueStatusAt(invoice, today) === 'open');
  const total = rows => rows.reduce((sum, invoice) => sum + invoice.pence, 0);
  return [
    ['Saved invoices', valid ? list.length : 'Unavailable'],
    ['Saved outstanding', valid ? formatRevenue(total(open) + total(overdue)) : 'Unavailable'],
    ['Saved overdue', valid ? formatRevenue(total(overdue)) : 'Unavailable']
  ];
}

function showStats() {
  statPanel.replaceChildren(...statsFor(track).map(([label, value]) => {
    const row = document.createElement('div');
    row.className = 'signal-stat';
    const title = document.createElement('span');
    title.textContent = label;
    const amount = document.createElement('strong');
    amount.textContent = value;
    row.append(title, amount);
    return row;
  }));
}

function showPins() {
  if (!state.pins.length) {
    const empty = document.createElement('p');
    empty.textContent = 'Your pinned tools will appear here.';
    pinsPanel.replaceChildren(empty);
    return;
  }
  pinsPanel.replaceChildren(...state.pins.map(id => {
    const [name, url] = destinations[id];
    const link = document.createElement('a');
    link.className = 'signal-button';
    link.href = url;
    link.textContent = name + ' ↗';
    return link;
  }));
}

function togglePin(id, button) {
  const [label] = destinations[id];
  const has = state.pins.includes(id);
  if (!has && state.pins.length >= 6) {
    announce('You can pin six tools. Unpin one to make room.');
    return;
  }
  const pins = has ? state.pins.filter(value => value !== id) : [...state.pins, id];
  const saved = writeState({ ...state, pins });
  updatePin(button, id);
  showPins();
  if (saved) announce(label + (has ? ' unpinned.' : ' pinned to your Signal Room.'));
}

function updatePin(button, id) {
  const pinned = state.pins.includes(id);
  button.setAttribute('aria-pressed', String(pinned));
  button.setAttribute('aria-label', (pinned ? 'Unpin ' : 'Pin ') + destinations[id][0]);
  button.textContent = pinned ? 'Pinned' : 'Pin';
}

function showTrack(next) {
  track = next;
  main.dataset.line = track;
  document.getElementById('signal-scene-label').textContent = tracks[track].label;
  trackButtons.forEach(button => { button.setAttribute('aria-pressed', String(button.dataset.track === track)); });
  setSceneTrack?.(trackOrder.indexOf(track));
  showStats();
  toolPanel.replaceChildren(...tracks[track].tools.map(id => {
    const [name, url, detail] = destinations[id];
    const article = document.createElement('article');
    article.className = 'signal-tool';
    const link = document.createElement('a');
    link.href = url;
    link.textContent = name;
    const copy = document.createElement('p');
    copy.textContent = detail;
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'signal-pin';
    updatePin(pin, id);
    pin.addEventListener('click', () => togglePin(id, pin));
    article.append(link, pin, copy);
    return article;
  }));
}

function renderPassport() {
  const stamps = readPassport(window);
  const count = Object.keys(stamps).length;
  document.getElementById('passport-progress').textContent = count + ' of 7 stops stamped';
  const list = railStops.map((name, i) => {
    const stop = i + 1;
    const entry = stamps[stop];
    const link = document.createElement('a');
    link.href = './?stop=' + stop;
    link.className = 'signal-stamp';
    link.dataset.earned = String(Boolean(entry));
    const number = document.createElement('strong');
    number.textContent = String(stop).padStart(2, '0');
    const title = document.createElement('span');
    title.textContent = name;
    const stamp = document.createElement('small');
    stamp.textContent = entry ? (entry.mode === 'ride' ? 'Ride stamp' : 'Guide stamp') : 'Open stop';
    link.append(number, title, stamp);
    return link;
  });
  document.getElementById('signal-stamps').replaceChildren(...list);
  const firstOpen = railStops.findIndex((_, i) => !stamps[i + 1]);
  const next = document.getElementById('passport-next');
  next.textContent = firstOpen >= 0 ? 'Continue to stop ' + (firstOpen + 1) : 'Ride again';
  next.href = firstOpen >= 0 ? './?stop=' + (firstOpen + 1) : './';
}

function showCue() {
  cueSelect.value = state.tour;
  const cue = tours[state.tour];
  const index = Math.min(state.step, cue.length - 1);
  const [id, text] = cue[index];
  const [title, url] = destinations[id];
  document.getElementById('cue-step').textContent = 'Cue ' + (index + 1) + ' of ' + cue.length;
  document.getElementById('cue-title').textContent = title;
  document.getElementById('cue-copy').textContent = text;
  document.getElementById('cue-link').href = url;
  cueBack.disabled = index === 0;
  cueNext.disabled = index === cue.length - 1;
}

trackButtons.forEach(button => {
  button.addEventListener('click', () => showTrack(button.dataset.track));
  button.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const index = (trackOrder.indexOf(track) + (event.key === 'ArrowLeft' ? 2 : 1)) % trackOrder.length;
    trackButtons[index].focus();
    showTrack(trackOrder[index]);
  });
});
cueSelect.addEventListener('change', () => {
  writeState({ ...state, tour: cueSelect.value, step: 0 });
  showCue();
});
cueBack.addEventListener('click', () => {
  writeState({ ...state, step: Math.max(0, Math.min(state.step, tours[state.tour].length - 1) - 1) });
  showCue();
});
cueNext.addEventListener('click', () => {
  writeState({ ...state, step: Math.min(state.step + 1, tours[state.tour].length - 1) });
  showCue();
});

const download = document.getElementById('passport-download');
download.addEventListener('click', async () => {
  download.disabled = true;
  try {
    const { makeBoardingPass } = await import('./boarding-pass.mjs');
    const data = await makeBoardingPass(readPassport(window));
    if (!data) throw new Error('Boarding pass image unavailable.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(data);
    link.download = 'MO-JOBS-Journey-Passport.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1500);
    announce('Your boarding pass is ready.');
  } catch {
    announce('The browser could not create the boarding pass.');
  } finally {
    download.disabled = false;
  }
});

showTrack(track);
showPins();
renderPassport();
showCue();
addEventListener('focus', () => {
  showStats();
  renderPassport();
});
addEventListener('storage', event => {
  if (event.key === stateKey) {
    state = readState();
    showPins();
    toolPanel.querySelectorAll('.signal-pin').forEach((button, index) => { updatePin(button, tracks[track].tools[index]); });
    showCue();
  } else if (event.key === passportKey) renderPassport();
  else showStats();
});
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  import('./signal-scene.mjs').then(({ mountSignalScene }) => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setSceneTrack = mountSignalScene(document.getElementById('signal-scene'), index => showTrack(trackOrder[index]), trackOrder.indexOf(track));
    }
  }).catch(() => { /* The static junction and the track controls are already present. */ });
}
