import { createWorkspaceStore } from './workspace-store.js';
import { mergePhase4Workspace } from './worlds/myweb/workspace-bridge.mjs';

const storageKey = 'aicanfeel.monumental.integrated.workspace.v1';
const hostFormat = 'monumental-workspace';
const myWebFormat = 'monumental-phase4-myweb';
const archiveLimit = 1_500_000;
const recordKinds = new Set(['place', 'film', 'note', 'guide', 'reflection', 'story', 'game', 'profile', 'simulation']);
const layouts = new Set(['tiles', 'feature', 'columns']);
const recordId = /^(?!catalog-)[a-z0-9_-]{1,72}$/;

function blankWorkspace() {
  return {
    format: hostFormat,
    schema: 1,
    items: [],
    collections: [],
    links: [],
    systems: [],
    desk: { mode: 'tiles', views: [] },
  };
}

function requireValid(condition, message) {
  if (!condition) throw new Error(message);
}

function recordText(value, max, required = false) {
  requireValid(typeof value === 'string' || (value == null && !required), 'This workspace field must contain text.');
  const trimmed = (value ?? '').trim();
  requireValid(trimmed.length <= max && (!required || trimmed.length > 0), 'This workspace field is outside its length limit.');
  return trimmed;
}

function checkRecord(row, titleLimit) {
  requireValid(row && typeof row === 'object' && !Array.isArray(row), 'This workspace contains an invalid record.');
  requireValid(typeof row.id === 'string' && recordId.test(row.id), 'This workspace contains an invalid record ID.');
  recordText(row.title, titleLimit, true);
  if (row.updated !== undefined) {
    requireValid(Number.isSafeInteger(row.updated) && row.updated >= 0 && row.updated <= 8_640_000_000_000_000,
      'This workspace contains an invalid update date.');
  }
}

function checkItem(item) {
  checkRecord(item, 90);
  requireValid(recordKinds.has(item.kind), 'This workspace contains an unsupported record type.');
  recordText(item.body, 7000);
  recordText(item.source, 130);
  if (item.kind === 'film') {
    const position = item.position ?? 0;
    requireValid(Number.isFinite(position) && position >= 0 && position <= 43_200, 'This film has an invalid playback position.');
  }
}

function checkReferences(references, ids, max, min = 0) {
  requireValid(Array.isArray(references) && references.length >= min && references.length <= max,
    'This workspace contains an invalid number of record links.');
  requireValid(new Set(references).size === references.length && references.every(id => ids.has(id)),
    'This workspace links to a duplicate or missing record.');
}

function checkedWorkspace(raw, allowMyWebFormat = false) {
  requireValid(typeof raw === 'string' && raw.length <= archiveLimit, 'This workspace exceeds the MyWeb save limit.');
  const snapshot = JSON.parse(raw);
  requireValid(snapshot?.schema === 1 && (snapshot.format === hostFormat || (allowMyWebFormat && snapshot.format === myWebFormat)),
    'A version 1 Monumental workspace is required.');

  const { items, collections } = snapshot;
  const links = snapshot.links ?? [];
  const systems = snapshot.systems ?? [];
  const desk = snapshot.desk ?? { mode: 'tiles', views: [] };
  for (const [rows, max] of [[items, 180], [collections, 24], [links, 180], [systems, 25]]) {
    requireValid(Array.isArray(rows) && rows.length <= max, 'This workspace exceeds the MyWeb record limit.');
  }

  const checkedItems = items.map(item => {
    checkItem(item);
    return { ...item, body: item.body ?? '', source: item.source ?? '' };
  });
  const itemIds = new Set(checkedItems.map(item => item.id));
  const matters = new Map();
  for (const matter of collections) {
    checkRecord(matter, 72);
    checkReferences(matter.members, itemIds, 24);
    matters.set(matter.id, matter.parentId || '');
  }
  for (const [id, parentId] of matters) {
    const ancestors = new Set([id]);
    let parent = parentId;
    while (parent) {
      requireValid(matters.has(parent) && !ancestors.has(parent), 'This workspace contains an invalid Matter hierarchy.');
      ancestors.add(parent);
      parent = matters.get(parent);
    }
  }
  for (const system of systems) {
    checkRecord(system, 72);
    requireValid(!system.matterId || matters.has(system.matterId), 'This Window System refers to a missing Matter.');
    requireValid(layouts.has(system.mode), 'This Window System has an unsupported layout.');
    checkReferences(system.views, itemIds, 8, 1);
  }
  const allIds = new Set([...itemIds, ...matters.keys(), ...systems.map(system => system.id)]);
  requireValid(allIds.size === items.length + collections.length + systems.length, 'This workspace contains a duplicate record ID.');

  const linkKeys = new Set();
  for (const link of links) {
    requireValid(link && typeof link === 'object' && !Array.isArray(link), 'This workspace contains an invalid Spin Web.');
    checkReferences([link.from, link.to], itemIds, 2, 2);
    linkKeys.add([link.from, link.to].sort().join(':'));
  }
  requireValid(linkKeys.size === links.length, 'This workspace contains a duplicate Spin Web.');
  requireValid(layouts.has(desk?.mode), 'This Matter Desk has an unsupported layout.');
  checkReferences(desk.views, itemIds, 8);

  return { ...snapshot, items: checkedItems, collections, links, systems, desk };
}

function preserveEnergyNoteSources(next, previous) {
  const origins = new Map(previous.items
    .filter(item => item.kind === 'note' && /^p3-[a-f0-9]{64}$/.test(item.id) && item.source.startsWith('MO Energy / '))
    .map(item => [item.id, item.source]));
  for (const item of next.items) {
    const source = origins.get(item.id);
    // The authored MyWeb note editor sends its default label for edited notes.
    if (source && item.kind === 'note' && item.source === 'MyWeb · personal note') {
      item.source = source;
    }
  }
  return next;
}

export function createWorkspace({
  store = createWorkspaceStore(),
  readLegacy = () => globalThis.localStorage.getItem(storageKey),
} = {}) {
  let cached = blankWorkspace();

  async function transact(change) {
    let committed;
    await store.transact(stored => {
      // A missing row is the only time the old localStorage value is consulted.
      const raw = stored === undefined ? (readLegacy() ?? JSON.stringify(blankWorkspace())) : stored;
      const current = checkedWorkspace(raw);
      if (!change) {
        committed = current;
        return raw;
      }
      const next = JSON.stringify(change(current));
      committed = checkedWorkspace(next);
      return next;
    });
    cached = committed;
  }

  function get() {
    return structuredClone(cached);
  }

  async function prepare() {
    await transact();
  }

  async function save(record) {
    requireValid(record && typeof record === 'object' && !Array.isArray(record), 'This workspace record is invalid.');
    await transact(snapshot => {
      const index = snapshot.items.findIndex(item => item.id === record.id);
      const existing = snapshot.items[index];
      requireValid(!existing || existing.kind === record.kind, 'Another workspace record already uses this ID.');

      const item = {
        ...existing,
        id: record.id,
        kind: record.kind,
        title: recordText(record.title, 90, true),
        body: recordText(record.body, 7000),
        source: recordText(record.source, 130),
        updated: Math.max(existing?.updated ?? 0, Date.now()),
      };
      if (existing) snapshot.items[index] = item;
      else snapshot.items.push(item);
      return snapshot;
    });
    return true;
  }

  function myWebCallbacks() {
    let baseline = get();
    return {
      initialWorkspace: JSON.stringify(baseline),
      async onChange(raw) {
        const incoming = checkedWorkspace(raw, true);
        await transact(current => {
          const merged = mergePhase4Workspace({ base: baseline, next: incoming, current });
          return preserveEnergyNoteSources(merged, current);
        });
        // The frame has seen its own snapshot, including after a merge added other tabs' work.
        baseline = incoming;
      },
    };
  }

  return { workspace: { get, prepare, save }, myWebCallbacks };
}

export const { workspace, myWebCallbacks } = createWorkspace();
