const workbench = 'https://monumental-mo-jobs-live.globalgupta14.chatgpt.site';
const page = new URL(location.href);
const sharedToken = new URLSearchParams(page.hash.slice(1)).get('passport') ?? page.searchParams.get('passport');
const mode = sharedToken !== null ? 'shared' : page.searchParams.get('mode') === 'live' ? 'live' : 'sample';
const ownApi = location.origin === workbench || (
  (location.hostname === '127.0.0.1' || location.hostname === 'localhost') &&
  location.port !== '47505' && location.pathname === '/immersive/passport.html'
);
const dataOrigin = ownApi ? location.origin : workbench;
const liveExhibit = new URL('/immersive/passport.html?mode=live', dataOrigin);
const manager = new URL('/live/talent.html?view=passport', dataOrigin);
const profile = new URL('/live/?view=profile', dataOrigin);
const motion = matchMedia('(prefers-reduced-motion: reduce)');

const examples = [
  {
    title: 'Sound design reel',
    description: 'A short scene built from field recordings, foley and a dialogue cleanup pass. The review covered clarity, sound perspective and the final delivery mix.',
    source: 'profile',
    verifications: [{ organisationName: 'Example post-production team' }],
  },
  {
    title: 'Colour grade breakdown',
    description: 'A before-and-after sequence showing how exposure, skin tones and colour continuity were balanced across shots filmed in different lighting.',
    source: 'profile',
    verifications: [],
  },
  {
    title: 'Backstage cue sheet',
    description: 'An annotated sequence of lighting, sound and entrance cues created from a mock show brief, including backup calls when a cue is missed.',
    source: 'work_sample',
    verifications: [{ organisationName: 'Example production team' }],
  },
  {
    title: 'Interview edit',
    description: 'A two-camera interview assembled into a short editorial cut with labelled audio tracks, selects and caption-ready timings.',
    source: 'profile',
    verifications: [],
  },
  {
    title: 'Venue floor plan',
    description: 'A production layout mapping performer access, equipment runs and clear audience routes for a small live event.',
    source: 'profile',
    verifications: [],
  },
];

const get = name => document.getElementById('passport-' + name);
const elements = Object.fromEntries([
  'stage', 'world', 'spin', 'reset', 'mode', 'live', 'exhibit', 'help', 'count', 'evidence',
  'label', 'holder', 'expiry', 'proof-id', 'proof-title', 'proof-desc', 'source', 'verified',
  'reviews', 'evidence-link', 'index-list', 'prev', 'next', 'message', 'message-title',
  'message-copy', 'message-action', 'announcer',
].map(name => [name, get(name)]));
const dateOnly = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: 'numeric', timeZoneName: 'short',
});
const printDate = (value, formatter = dateOnly) => {
  const stamp = Date.parse(value);
  return Number.isFinite(stamp) ? formatter.format(stamp) : '';
};
const formatIndex = value => String(value + 1).padStart(2, '0');
const displayGroup = 5;
let proofs = [];
let active = 0;
let first = -1;
let scene;
let spinActive = false;

function safeEvidenceUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function signer() {
  const link = new URL('/signin-with-chatgpt', dataOrigin);
  link.searchParams.set('return_to', liveExhibit.pathname + liveExhibit.search);
  return link;
}

async function api(path, credentials = 'same-origin') {
  const response = await fetch('/api/' + path, {
    cache: 'no-store', credentials, redirect: 'error', referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(12000),
  });
  const body = await response.json().catch(() => null);
  if (response.ok && body) return body;
  const problem = new Error('Passport request failed');
  problem.status = response.status;
  throw problem;
}

function message(title, copy, link, actionLabel) {
  elements.exhibit.hidden = true;
  elements.message.hidden = false;
  elements.message.setAttribute('aria-busy', 'false');
  elements['message-title'].textContent = title;
  elements['message-copy'].textContent = copy;
  const action = elements['message-action'];
  action.hidden = !link;
  if (link) {
    action.href = link;
    action.textContent = actionLabel;
  }
}

function optionalText(element, value) {
  element.hidden = !value;
  element.textContent = value || '';
}

function setHeader(label, link, action) {
  elements.mode.textContent = label;
  elements.live.href = link;
  elements.live.textContent = action + ' ↗';
}

function updateButtons() {
  elements.prev.disabled = active === 0;
  elements.next.disabled = active === proofs.length - 1;
  const current = elements['index-list'].querySelector('[aria-pressed="true"]');
  current?.setAttribute('aria-pressed', 'false');
  elements['index-list'].querySelector('[data-proof-index="' + active + '"]')?.setAttribute('aria-pressed', 'true');
}

function updateIndex(visible) {
  const entries = visible.map((proof, index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const number = document.createElement('span');
    const offset = first + index;
    number.textContent = formatIndex(offset);
    number.setAttribute('aria-hidden', 'true');
    button.type = 'button';
    button.dataset.proofIndex = String(offset);
    button.setAttribute('aria-pressed', 'false');
    button.append(number, proof.title);
    item.append(button);
    return item;
  });
  elements['index-list'].replaceChildren(...entries);
}

function select(index, announce = true) {
  if (!Number.isInteger(index) || !proofs[index]) return;
  active = index;
  const listFrom = Math.floor(index / displayGroup) * displayGroup;
  const visible = proofs.slice(listFrom, listFrom + displayGroup);
  if (listFrom !== first) {
    first = listFrom;
    updateIndex(visible);
  }
  updateButtons();

  const proof = proofs[index];
  const review = proof.verifications.length > 0;
  elements.count.textContent = formatIndex(index) + ' / ' + String(proofs.length).padStart(2, '0');
  elements['proof-id'].textContent = 'Evidence ' + formatIndex(index);
  elements['proof-title'].textContent = proof.title;
  optionalText(elements['proof-desc'], proof.description);
  elements.source.textContent = proof.source === 'work_sample' ? 'Work sample' : 'Profile evidence';
  elements.verified.dataset.reviewed = String(review);
  elements.verified.textContent = review
    ? mode === 'sample' ? 'Example verification' : 'Verified'
    : proof.source === 'work_sample' ? 'No current verification' : 'Self-reported';

  const reviews = proof.verifications.map(({ organisationName, verifiedAt }) => {
    const row = document.createElement('li');
    const date = printDate(verifiedAt);
    row.textContent = organisationName + (date ? ' · ' + date : '');
    return row;
  });
  elements.reviews.replaceChildren(...reviews);
  elements.reviews.hidden = !reviews.length;
  const evidence = elements['evidence-link'];
  const url = safeEvidenceUrl(proof.url);
  if (url) evidence.href = url;
  else evidence.removeAttribute('href');
  evidence.hidden = !url;
  scene?.select(visible.map((entry, offset) => ({
    index: offset + first,
    verified: entry.verifications.length > 0,
  })), active - first);
  if (announce) elements.announcer.textContent = proof.title + ', evidence ' + (active + 1) + ' of ' + proofs.length;
}

function showPassport(record) {
  proofs = Array.isArray(record.proofs) ? record.proofs.filter(entry => entry && typeof entry.title === 'string')
    .map(proof => ({
      ...proof,
      verifications: Array.isArray(proof.verifications) ? proof.verifications.filter(
        item => item && typeof item.organisationName === 'string' && item.organisationName,
      ) : [],
    })) : [];
  if (!proofs.length) {
    message(
      mode === 'shared' ? 'No available evidence' : 'Your exhibit is empty',
      mode === 'shared' ? 'This passport has no visible evidence entries.' : 'Add evidence to your candidate profile or complete an accepted work sample.',
      mode === 'shared' ? undefined : profile,
      'Add profile evidence',
    );
    return;
  }

  elements.label.textContent = record.label;
  optionalText(elements.holder, record.displayName);
  const expiry = printDate(record.expiresAt, dateTime);
  optionalText(elements.expiry, expiry ? 'Available until ' + expiry : '');
  elements.message.setAttribute('aria-busy', 'false');
  elements.message.hidden = true;
  elements.exhibit.hidden = false;
  elements.world.hidden = true;
  elements.spin.hidden = true;
  elements.reset.hidden = true;
  elements.help.textContent = 'Select any item in the evidence index';
  select(0, false);
  void initScene();
}

function orbitMode(moving, unavailable = false) {
  spinActive = moving;
  elements.spin.hidden = unavailable;
  elements.reset.hidden = unavailable;
  elements.spin.disabled = motion.matches;
  elements.spin.setAttribute('aria-pressed', String(moving));
  elements.spin.textContent = moving ? 'Pause orbit' : 'Auto orbit';
  elements.help.textContent = unavailable ? 'Select any item in the evidence index' : 'Drag to orbit · Click a lit exhibit';
}

async function initScene() {
  try {
    const { openExhibit } = await import('./passport-scene.mjs');
    elements.world.hidden = false;
    scene = openExhibit(elements.stage, elements.world, slot => select(first + slot), orbitMode);
    orbitMode(false);
    select(active, false);
  } catch {
    elements.world.hidden = true;
    orbitMode(false, true);
  }
}

elements['index-list'].addEventListener('click', event => {
  const control = event.target.closest('button[data-proof-index]');
  if (control) select(Number(control.dataset.proofIndex));
});
elements['index-list'].addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  if (!event.target.closest('button[data-proof-index]')) return;
  event.preventDefault();
  select(active + (event.key === 'ArrowRight' ? 1 : -1));
  elements['index-list'].querySelector('[aria-pressed="true"]')?.focus();
});
elements.prev.addEventListener('click', () => select(active - 1));
elements.next.addEventListener('click', () => select(active + 1));
elements.reset.addEventListener('click', () => scene?.reset());
elements.spin.addEventListener('click', () => scene?.spin(!spinActive));

async function init() {
  if (mode === 'sample') {
    setHeader('Illustrative example', liveExhibit, 'Open my passport');
    showPassport({ label: 'Sample skills passport', displayName: 'Fictional candidate', proofs: examples });
    return;
  }

  if (mode === 'shared') {
    setHeader('Shared passport', liveExhibit, 'Open my passport');
    if (!/^[a-f0-9]{64}$/.test(sharedToken)) {
      message('Passport unavailable', 'Use the complete link supplied by the candidate.');
      return;
    }
    if (page.searchParams.has('passport')) {
      page.searchParams.delete('passport');
      page.hash = new URLSearchParams({ passport: sharedToken }).toString();
      history.replaceState(null, '', page);
    }
    if (!ownApi) {
      const hosted = new URL('/immersive/passport.html', workbench);
      hosted.hash = new URLSearchParams({ passport: sharedToken }).toString();
      message('Open shared passport', 'The candidate’s evidence is available through the Live Workbench.', hosted, 'Open shared passport');
      return;
    }
    try {
      const { passport } = await api('talent/passports/shared/' + encodeURIComponent(sharedToken), 'omit');
      showPassport(passport);
    } catch (error) {
      message('Passport unavailable', error.status === 404
        ? 'This link has expired, been revoked, or cannot be found. Ask the candidate for a fresh link.'
        : 'The Live Workbench could not load this passport. Try again in a moment.');
    }
    return;
  }

  setHeader('Private candidate view', manager, 'Manage passport');
  if (!ownApi) {
    setHeader('Live Workbench', liveExhibit, 'Open my passport');
    message('Open your private passport', 'Your saved evidence is available in the MO JOBS Live Workbench.', liveExhibit, 'Open my passport');
    return;
  }
  for (const link of document.querySelectorAll('[data-passport-live-neighbour]')) {
    const target = new URL(link.href);
    target.searchParams.set('mode', 'live');
    link.href = target;
  }
  try {
    const { proofs } = await api('talent/proofs');
    showPassport({ label: 'My evidence', proofs });
  } catch (error) {
    if (error.status === 401) {
      const link = signer();
      setHeader('Candidate sign-in', link, 'Sign in');
      message('Sign in to see your evidence', 'Open your candidate account to view your saved work and review history.', link, 'Sign in');
    } else if (error.status === 403) {
      const account = new URL('/live/?view=account', dataOrigin);
      setHeader('Candidate account required', account, 'View account');
      message('Open your candidate account', 'A candidate account has access to a private Skills Passport.', account, 'View account');
    } else {
      message('Evidence could not be loaded', 'The Live Workbench did not respond. Try opening your passport again.', liveExhibit, 'Try again');
    }
  }
}

void init();
