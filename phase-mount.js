import { myWebCallbacks, workspace } from './workspace.js';
import { connectJobsLinks } from './jobs-links.js';

const slug = /^[a-z0-9-]{1,110}$/;
const recordKey = /^[a-z0-9_-]{1,110}$/;
const phase1Projects = new Set([
  'living-atlas', 'mo-energy', 'mo-movies', 'monumental-kids', 'mo-people', 'myweb',
]);
let sourceIndex;

async function loadJson(path) {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error('The shared source index could not load.');
  return response.json();
}

function getSourceIndex() {
  if (!sourceIndex) {
    sourceIndex = Promise.all([
      loadJson('./worlds/energy/myweb-source-map.json'),
      loadJson('./myweb-saved-sources.json'),
    ]).then(([map, savedSources]) => ({
      map,
      savedSources,
      tapes: new Set(Object.values(map.tapeByCatalogueId)),
    })).catch((error) => {
      sourceIndex = undefined;
      throw error;
    });
  }
  return sourceIndex;
}

function mountFrame(container, title, entry) {
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.allow = 'autoplay; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.src = entry.href;
  container.append(frame);
  return frame;
}

export function phaseEntry(world, query = '') {
  const entry = new URL(world.entry, document.baseURI);
  const params = new URLSearchParams(query);
  if (world.id === 'one-thread' && params.get('view') === 'guide') {
    return new URL('./worlds/one-thread/guide.html', document.baseURI);
  }
  if (world.id === 'threshold' && phase1Projects.has(params.get('project'))) {
    return new URL(`projects/${params.get('project')}/index.html`, entry);
  }
  if (world.id === 'energy') {
    const tape = params.get('tape');
    const detail = params.get('detail');
    if (slug.test(tape || '')) {
      entry.hash = `tape/${tape}${slug.test(detail || '') ? `/detail/${detail}` : ''}`;
    }
  }
  if (world.id === 'myweb') {
    const record = params.get('record');
    if (recordKey.test(record || '')) entry.searchParams.set('record', record);
  }
  if (world.id === 'jobs' && params.get('view') === 'workplace') {
    return new URL('immersive/workplace.html', entry);
  }
  return entry;
}

export async function mountWorld(container, world, query, options) {
  const { signal, onReady, onExit, onContinue, onComplete, onOpenSource, onIssue, reducedMotion } = options;
  const entry = phaseEntry(world, query);
  const frameTitle = `Phase ${world.number} · ${world.title}`;
  let frame, dispose, flush;

  if (world.id === 'energy' || world.id === 'myweb') {
    try {
      await workspace.prepare();
    } catch {
      if (!signal.aborted) onIssue('The saved workspace could not load. You can still explore this phase.');
    }
    signal.throwIfAborted();
  }

  if (world.id === 'threshold') {
    const { connectPhaseOne } = await import('./worlds/threshold/integration/phase-one.mjs');
    signal.throwIfAborted();
    const phase = connectPhaseOne(container, {
      url: entry.href,
      title: frameTitle,
      onReady,
      onContinue,
    });
    frame = phase.element;
    dispose = phase.destroy;
  } else if (world.id === 'one-thread') {
    const { attachPhase2 } = await import('./worlds/one-thread/host-example.mjs');
    signal.throwIfAborted();
    frame = mountFrame(container, frameTitle, entry);
    const detach = attachPhase2(frame, {
      onContinue,
      onEvent(event) {
        if (event.type === 'ready') onReady();
      },
    });
    dispose = () => {
      detach();
      frame.remove();
    };
  } else if (world.id === 'energy') {
    const { mountEnergy } = await import('./worlds/energy/mount-energy.js');
    signal.throwIfAborted();
    dispose = mountEnergy(container, {
      workspace,
      save: workspace.save,
      exit: onExit,
      complete: onComplete,
      reducedMotion,
    }, entry.href);
    frame = container.querySelector('iframe');
  } else if (world.id === 'myweb') {
    const { mountPhase4 } = await import('./worlds/myweb/phase4-host.mjs');
    signal.throwIfAborted();
    const initialTarget = entry.searchParams.get('record') || '';
    const phase = mountPhase4({
      container,
      src: entry.href,
      ...myWebCallbacks(),
      initialTarget,
      onExit,
      onOpenSource,
      onError: () => onIssue('The workspace could not save that change. Retry from MyWeb.'),
    });
    frame = phase.element;
    dispose = phase.dispose;
    flush = phase.flush;
  } else {
    signal.throwIfAborted();
    frame = mountFrame(container, frameTitle, entry);
    connectJobsLinks(frame, signal);
    dispose = () => frame.remove();
  }

  frame.setAttribute('title', frameTitle);
  frame.allow = 'autoplay; fullscreen';
  frame.allowFullscreen = true;
  frame.addEventListener('load', () => {
    // Bridge announcements can precede the full page load on cinematic entries.
    // For ordinary documents, let their authored UI handle its own loading state.
    try {
      const document = frame.contentDocument;
      if (document?.URL !== 'about:blank' && document?.body && !/^404\b/.test(document.title)) onReady();
    } catch {
      // A visitor may follow an authored cross-origin link after the initial load.
    }
  }, { signal });

  return { frame, dispose, flush };
}

export async function destinationForSource(route, target, recordId) {
  if (typeof route !== 'string' || typeof recordId !== 'string' || !recordKey.test(recordId)) return undefined;

  const entry = (id, params) => ({ id, query: new URLSearchParams(params).toString() });
  const item = workspace.get().items.find((record) => record.id === recordId);
  const energyRoute = ['energy', 'forest', 'agartha', 'exhibits', 'energy-guide'].includes(route);

  if (/^p3-[a-f0-9]{64}$/.test(recordId) || energyRoute) {
    const { map, tapes, savedSources } = await getSourceIndex();
    const saved = /^MO Energy \/ ([a-z0-9-]+)(?:\/detail\/([a-z0-9-]+))?$/.exec(item?.source || '');
    if (saved && tapes.has(saved[1]) && (!saved[2] || map.artworkDetailsByTape[saved[1]]?.includes(saved[2]))) {
      return entry('energy', saved[2] ? { tape: saved[1], detail: saved[2] } : { tape: saved[1] });
    }
    const catalogueId = Object.hasOwn(savedSources, recordId) ? savedSources[recordId] : recordId;
    const tape = map.tapeByCatalogueId[catalogueId];
    if (typeof tape === 'string' && tapes.has(tape)) return entry('energy', { tape });
    if (catalogueId.startsWith('catalog-region-')) return entry('energy', { tape: 'forest-atlas' });
    if (['catalog-energy', 'catalog-archive', 'catalog-references'].includes(catalogueId)) return entry('energy');
    return undefined;
  }

  if (route === 'atlas') return entry('threshold', { project: 'living-atlas' });
  if (route === 'arrival') return entry('threshold');
  if (route === 'movies' && target === 'concept-film') return entry('threshold', { project: 'mo-movies' });
  if (route === 'movies') return entry('one-thread');
  return undefined;
}
