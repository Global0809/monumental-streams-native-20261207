export const worlds = Object.freeze([
  {
    id: 'threshold',
    number: 1,
    title: 'Exhibition',
    color: '#ecd2a0',
    description: 'Cross the Living Atlas to explore the Monumental exhibition.',
    entry: './worlds/threshold/index.html',
  },
  {
    id: 'one-thread',
    number: 2,
    title: 'One Thread',
    color: '#b8a4e5',
    description: 'Travel through the cinematic One Thread experience.',
    entry: './worlds/one-thread/index.html',
  },
  {
    id: 'energy',
    number: 3,
    title: 'MO Energy',
    color: '#dc8b75',
    description: 'Explore the collection and bring one insight into the Perspective Studio.',
    entry: './worlds/energy/index.html',
  },
  {
    id: 'myweb',
    number: 4,
    title: 'MyWeb',
    color: '#abd6b5',
    description: 'Follow a network of places, people and ideas in the Field Edition.',
    entry: './worlds/myweb/index.html',
  },
  {
    id: 'jobs',
    number: 5,
    title: 'MO Jobs',
    color: '#91d2e4',
    description: 'Step inside workplaces and explore roles through immersive scenarios.',
    entry: './worlds/jobs/index.html',
  },
]);

export function worldForId(id) {
  return worlds.find((world) => world.id === id);
}

export function nextWorld(id) {
  const index = worlds.findIndex((world) => world.id === id);
  return index >= 0 ? worlds[index + 1] : undefined;
}

export function phaseHash(id, query = '') {
  return `#/phase/${id}${query ? `?${query}` : ''}`;
}

export function readRoute(hash) {
  const [path, query = ''] = hash.slice(1).split('?', 2);
  if (!path || path === '/') return { world: undefined, query: '' };
  const match = /^\/phase\/([a-z0-9-]+)\/?$/.exec(path);
  return { world: match ? worldForId(match[1]) : undefined, query, invalid: !match || !worldForId(match[1]) };
}
