// Connects the isolated iframe to a future Monumental Streams v0.3.0 host.
// Pure, portable ES module. Only the supplied write callback can persist data.
const scopes = ['items', 'collections', 'links', 'systems'];
const fields = {
  items: ['id', 'kind', 'title', 'body', 'source', 'updated', 'position'],
  collections: ['id', 'title', 'members', 'parentId'],
  systems: ['id', 'title', 'views', 'mode', 'matterId'],
  links: ['from','to'],
};
const clone = value => structuredClone(value);
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const collision = field => { throw new Error('MyWeb changed in another window. Resolve the conflict in '+field+' before saving.'); };

function parse(snapshot) {
  const state = typeof snapshot === 'string' ? JSON.parse(snapshot) : clone(snapshot);
  if (state?.schema !== 1 || !Array.isArray(state.items) || !Array.isArray(state.collections)) {
    throw new Error('A version 1 Monumental workspace is required.');
  }
  return state;
}
function identity(scope, row) {
  return scope === 'links' ? [row.from, row.to].sort().join(':') : row.id;
}
function index(scope, rows = []) {
  const map = new Map();
  for (const row of rows) {
    const key = identity(scope,row);
    if (map.has(key)) throw new Error('Duplicate '+scope+' key in workspace.');
    map.set(key,row);
  }
  return map;
}
function project(scope, row) {
  if (!row) return undefined;
  const out = {};
  for (const key of fields[scope]) {
    let value = row[key];
    if (scope === 'items' && key === 'position' && row.kind !== 'film') continue;
    if (['parentId','matterId'].includes(key) && !value) continue;
    if (['body','source'].includes(key)) value ??= '';
    if (['updated','position'].includes(key)) value ??= 0;
    if (value !== undefined) out[key] = value;
  }
  if (scope === 'links') [out.from,out.to] = [row.from,row.to].sort();
  return out;
}
function mergeScope(scope, baseRows, nextRows, currentRows) {
  const base = index(scope,baseRows);
  const next = index(scope,nextRows);
  const current = index(scope,currentRows);
  for (const id of new Set([...base.keys(), ...next.keys()])) {
    const a = project(scope,base.get(id));
    const b = project(scope,next.get(id));
    if (equal(a,b)) continue;
    const c = project(scope,current.get(id));
    if (equal(b,c)) continue;
    if (a === undefined || b === undefined || c === undefined) {
      if (!equal(a,c)) collision(scope+' / '+id);
      if (b) current.set(id,clone(b));
      else current.delete(id);
      continue;
    }
    const merged = {...current.get(id)};
    for (const key of fields[scope]) {
      if (equal(a[key],b[key])) continue;
      // Concurrent playback and an edit may both update this metadata field.
      if (key === 'updated') { merged.updated = Math.max(c.updated || 0,b.updated || 0); continue; }
      if (!equal(c[key],a[key]) && !equal(c[key],b[key])) collision(scope+' / '+id+' / '+key);
      if (b[key] === undefined) delete merged[key];
      else merged[key] = clone(b[key]);
    }
    current.set(id,merged);
  }
  return [...current.values()];
}
function verifyReferences(state) {
  const items = new Set(state.items.map(row => row.id));
  const groups = new Map(state.collections.map(row => [row.id,row.parentId || '']));
  const allIds = [...items,...groups.keys(),...state.systems.map(row => row.id)];
  if (new Set(allIds).size !== allIds.length || items.size > 180 || groups.size > 24
    || state.systems.length > 25 || state.links.length > 180) collision('workspace capacity or identifiers');
  for (const row of state.collections) {
    if (row.members.some(id => !items.has(id))) collision(row.title);
    const ancestors = new Set([row.id]);
    let parent = row.parentId;
    while (parent) {
      if (!groups.has(parent) || ancestors.has(parent)) collision(row.title);
      ancestors.add(parent);
      parent = groups.get(parent);
    }
  }
  if (state.links.some(link => !items.has(link.from) || !items.has(link.to))) collision('Spin Webs');
  if (state.desk.views.some(id => !items.has(id))) collision('Matter Desk');
  for (const row of state.systems) {
    if (row.views.some(id => !items.has(id)) || (row.matterId && !groups.has(row.matterId))) collision(row.title);
  }
}
const activeDesk = state => ({mode:state.desk?.mode || 'tiles',views:state.desk?.views || []});

/** Three-way merge of Phase 4 edits onto a freshly read host state. Returns a host-format object. */
export function mergePhase4Workspace({base, next, current}) {
  const before = parse(base);
  const after = parse(next);
  const host = parse(current);
  const merged = {...host, format:'monumental-workspace'};
  for (const scope of scopes) merged[scope] = mergeScope(scope,before[scope],after[scope],host[scope]);
  const previousDesk = activeDesk(before);
  const nextDesk = activeDesk(after);
  const hostDesk = activeDesk(host);
  if (!equal(previousDesk,nextDesk) && !equal(previousDesk,hostDesk) && !equal(nextDesk,hostDesk)) collision('Matter Desk');
  merged.desk = equal(previousDesk,nextDesk) ? hostDesk : nextDesk;
  verifyReferences(merged);
  return merged;
}

/**
 * read() returns the currently loaded host workspace (plain object or JSON string).
 * write(json, expected) persists only if the host still matches expected (optimistic write).
 * The iframe serializes onChange calls. Advance its merge baseline only after persistence.
 */
export function phase4WorkspaceCallbacks({read,write}) {
  const initial = parse(read());
  initial.format = 'monumental-workspace';
  let baseline = initial;
  return {
    initialWorkspace:JSON.stringify(initial),
    async onChange(raw) {
      const current = parse(read());
      const merged = mergePhase4Workspace({base:baseline,next:raw,current});
      const persisted = await write(JSON.stringify(merged),current);
      if (persisted === false) collision('the host workspace');
      baseline = parse(raw);
    },
  };
}
