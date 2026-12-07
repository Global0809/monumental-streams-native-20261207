// Original Phase 5 architecture. Dimensions use the railway's scene units.
const TAU = Math.PI * 2;
const interpolate = (a, b, t) => a + (b - a) * t;

function architecture(THREE, title, colors) {
  const model = new THREE.Group();
  model.name = title;
  const layers = Object.fromEntries(Object.keys(colors).map(key => [key, []]));
  const faces = [];
  const line = (layer, a, b) => layers[layer].push(...a, ...b);

  function path(layer, points, closed = false) {
    for (let i = 1; i < points.length; i++) line(layer, points[i - 1], points[i]);
    if (closed) line(layer, points.at(-1), points[0]);
  }

  function box(layer, x0, y0, z0, x1, y1, z1) {
    const ring = y => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
    const low = ring(y0), high = ring(y1);
    path(layer, low, true);
    path(layer, high, true);
    low.forEach((p, i) => line(layer, p, high[i]));
  }

  function quad(a, b, c, d) {
    faces.push(...a, ...b, ...c, ...a, ...c, ...d);
  }

  function plate(label, small, width, height, x, y, z, yaw, ink = '#ffdfa3') {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = Math.round(canvas.width * height / width);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    ctx.fillStyle = '#0c1219';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(2.5, 2.5, W - 5, H - 5);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = "500 " + Math.round(H * .47) + "px 'IBM Plex Mono', monospace";
    ctx.fillText(label, W / 2, H * .44, W * .93);
    ctx.globalAlpha = .76;
    ctx.font = Math.round(H * .17) + "px 'IBM Plex Mono', monospace";
    ctx.fillText(small, W / 2, H * .78, W * .91);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    sign.position.set(x, y, z);
    sign.rotation.y = yaw;
    model.add(sign);
  }

  function finish(surface) {
    if (faces.length) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(faces, 3));
      geometry.computeBoundingSphere();
      const material = new THREE.MeshBasicMaterial({
        color: surface,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1
      });
      model.add(new THREE.Mesh(geometry, material));
    }
    for (const [key, coordinates] of Object.entries(layers)) {
      if (!coordinates.length) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3));
      geometry.computeBoundingSphere();
      const [color, opacity] = colors[key];
      const material = new THREE.LineBasicMaterial({
        color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      });
      model.add(new THREE.LineSegments(geometry, material));
    }
    return model;
  }

  return { line, path, box, quad, plate, finish };
}

function oval(points, radii, height, count = 32) {
  const [x, z] = points, [radiusX, radiusZ] = radii;
  return Array.from({ length: count }, (_, i) => {
    const theta = i / count * TAU;
    return [x + radiusX * Math.cos(theta), height, z + radiusZ * Math.sin(theta)];
  });
}

function dial(line, path, at, radius) {
  const circle = r => Array.from({ length: 48 }, (_, i) => {
    const theta = i / 48 * TAU;
    return at(Math.cos(theta) * r, Math.sin(theta) * r);
  });
  path('light', circle(radius), true);
  path('rail', circle(radius * .90), true);
  path('frame', circle(radius * 1.13), true);
  for (let i = 0; i < 60; i++) {
    const theta = i / 60 * TAU, length = i % 5 ? .92 : .78;
    const x = Math.sin(theta) * radius, y = Math.cos(theta) * radius;
    line(i % 5 ? 'frame' : 'light', at(x * length, y * length), at(x * .98, y * .98));
  }
  const hand = (angle, length) => {
    const x = Math.sin(angle) * radius * length, y = Math.cos(angle) * radius * length;
    const offset = radius * .042;
    path('light', [at(-y * offset / radius, x * offset / radius), at(x, y), at(y * offset / radius, -x * offset / radius)], true);
  };
  hand(-TAU / 6, .63);
  hand(TAU / 6, .82);
}

export function buildDeparture(THREE) {
  const { line, path, box, quad, plate, finish } = architecture(THREE, 'London Career Terminal', {
    frame: ['#d6a875', .70],
    dim: ['#74839a', .43],
    rail: ['#f1c484', .83],
    light: ['#ffe6b5', .93]
  });

  // The shed is a four-story iron train hall with a continuous raised skylight.
  const rows = [-73, -64, -52, -40, -28, -16, -4, 8, 20, 32, 44, 56, 68, 77];
  const archSteps = 20;
  const curve = (x, i, inset = 0) => {
    const t = i / archSteps * Math.PI;
    return [x, 23 + 33 * Math.sin(t) ** .89 - inset, 38 * Math.cos(t)];
  };

  rows.forEach((x, slice) => {
    const rib = Array.from({ length: archSteps + 1 }, (_, i) => curve(x, i));
    const inner = Array.from({ length: archSteps + 1 }, (_, i) => curve(x, i, 2.1));
    path(slice % 2 === 0 ? 'rail' : 'frame', rib);
    path('dim', inner);
    for (let i = 1; i < archSteps; i++) {
      line('frame', rib[i], inner[i]);
      line('dim', rib[i - 1], inner[i]);
    }
    for (const z of [-38, 38]) {
      box('frame', x - .6, 0, z - .7, x + .6, 23, z + .7);
      path('rail', [[x, 1.7, z], [x, 22.5, z], [x, 28.5, z + (z < 0 ? 6.4 : -6.4)]]);
      line('frame', [x, 17, z], [x, 23, z + (z < 0 ? 6.4 : -6.4)]);
    }
    if (!slice) return;
    const previous = rows[slice - 1];
    for (let i = 1; i < archSteps; i++) {
      line(i === 10 ? 'light' : 'dim', curve(previous, i), curve(x, i));
      if (i % 2) continue;
      line('frame', curve(previous, i), curve(x, i + 1));
      if (i < 5 || i > 15) quad(curve(previous, i), curve(x, i), curve(x, i + 1), curve(previous, i + 1));
    }
    [8, 12].forEach(i => line('rail', curve(previous, i, .38), curve(x, i, .38)));
    for (const z of [-38, 38]) {
      const edge = z < 0 ? -.22 : .22;
      for (const y of [1.9, 5, 12.8, 19.3, 22.7]) line(y === 19.3 ? 'rail' : 'frame', [previous, y, z + edge], [x, y, z + edge]);
      for (let xx = previous + 2; xx < x - .5; xx += 2) {
        line('dim', [xx, 5, z + edge], [xx, 19.3, z + edge]);
        line('frame', [xx + .15, 13, z + edge], [xx + .15, 18.3, z + edge]);
      }
      if (slice % 3 !== 0) quad([previous, 5, z], [x, 5, z], [x, 12.7, z], [previous, 12.7, z]);
    }
  });

  for (const x of [-73.13, 77.13]) {
    for (let i = 2; i < archSteps; i += 2) {
      const [, top, z] = curve(x, i);
      line('frame', [x, 1, z], [x, top - .3, z]);
      if (i > 2) line('dim', curve(x, i - 2), [x, 22.5, z]);
    }
    [8, 15.8, 22.5].forEach(y => line('frame', [x, y, -38], [x, y, 38]));
    box('rail', x - 1, 1, -11, x + 1, 15, 11);
    [-6, 0, 6].forEach(z => line('light', [x - .2, 2, z], [x - .2, 14, z]));
  }

  // Street canopy and angled stair rails establish a believable public entrance.
  const street = -47, front = -38.08;
  line('light', [-72, 11.1, street], [66, 11.1, street]);
  line('frame', [-72, 10.3, street], [66, 10.3, street]);
  for (let x = -72; x < 67; x += 8.6) {
    path('frame', [[x, 0, street], [x, 11.1, street], [x, 13, front]]);
    line('dim', [x, 10.3, street], [x + 4.3, 12.1, front]);
    line('rail', [x, 10.7, street], [x + 2.5, 10.7, street]);
  }
  for (let i = 0; i < 7; i++) {
    const z = street - i * 1.04;
    line('dim', [-28, .9 - i * .15, z], [28, .9 - i * .15, z]);
  }

  // The offset clock is a structural beacon rather than a pair of spires.
  const cx = -52, cz = -22, frames = [
    [0, 13, 12], [12, 11.5, 11], [49, 10.25, 9], [69, 12.1, 10.8],
    [85, 12.1, 10.8], [88, 10.8, 9.7], [96, 8, 7.7], [100, 5.7, 5.7]
  ];
  const ring = ([y, x, z]) => [[cx - x, y, cz - z], [cx + x, y, cz - z], [cx + x, y, cz + z], [cx - x, y, cz + z]];
  const levels = frames.map(ring);
  levels.forEach((floor, i) => {
    path(i === 4 || i === 7 ? 'light' : 'rail', floor, true);
    if (!i) return;
    const previous = levels[i - 1];
    floor.forEach((p, j) => {
      line('frame', p, previous[j]);
      const next = (j + 1) % 4;
      if (i === 2 || i === 3) line('rail', p, previous[next]);
      if (i >= 3 && i <= 5) quad(previous[j], previous[next], floor[next], p);
    });
  });

  for (const z of [-34.35, -9.65]) {
    for (const x of [-61.8, -57, -47, -42.2]) {
      line('frame', [x, 15, z], [x, 49, cz + (z - cz) * .74]);
      line('dim', [x, 17, z], [x + 3.4, 48, cz + (z - cz) * .74]);
    }
  }
  [8, 17, 26, 35, 44, 54, 61, 67].forEach(y => {
    const edge = interpolate(11.8, 9.7, Math.min(1, y / 68));
    path('dim', ring([y, edge, edge * .88]), true);
  });
  dial(line, path, (x, y) => [cx + x, 77 + y, cz - 11.08], 7.9);
  dial(line, path, (z, y) => [cx - 12.42, 77 + y, cz + z], 7.9);
  line('rail', [cx, 100, cz], [cx, 107, cz]);
  path('light', oval([cx, cz], [4.8, 4.8], 101, 20), true);

  plate('MO JOBS', 'LONDON CAREER TERMINAL', 39, 7, 11, 26.3, -38.43, Math.PI);
  plate('LONDON', 'CAREER TERMINAL', 23, 5.3, -73.35, 25.8, 5, -Math.PI / 2);
  return finish('#0e151d');
}

export function buildOpportunityBridge(THREE) {
  const { line, path, box, quad, plate, finish } = architecture(THREE, 'Opportunity Bridge and Thames Interchange', {
    frame: ['#c6a07a', .69],
    rail: ['#f0be83', .85],
    dim: ['#607f97', .48],
    light: ['#ffe1a0', .92]
  });
  const left = -180, right = 180;

  // Cable stays grow from two independent, splayed pylons.
  [17.5, -21.5].forEach(z => {
    for (const y of [-3.2, -.72, .85, 1.75]) {
      line(y === 1.75 ? 'light' : 'rail', [left, y, z], [right, y, z]);
    }
    for (let x = left; x <= right; x += 4.5) {
      line('frame', [x, -.7, z], [x, 1.74, z]);
      if ((x - left) % 9 === 0) line('dim', [x, -3, z], [x + 9, -.7, z]);
    }
  });

  for (let x = left; x <= right - 15; x += 15) {
    box('dim', x, -3.2, -21.5, x + 15, -.7, 17.5);
    line('frame', [x, -2.1, 17.5], [x + 15, -2.1, -21.5]);
    line('frame', [x, -2.1, -21.5], [x + 15, -2.1, 17.5]);
    line('light', [x + 4, 1.76, 17.5], [x + 8.7, 1.76, 17.5]);
  }

  const pylon = (x, lean) => {
    [-1, 1].forEach(sign => {
      const baseZ = sign * 26 - 2, capZ = sign * 8 - 2;
      const tower = [0, 9, 18, 29, 41, 52].map(y => [
        x + lean * (y / 52) ** 1.25, y, interpolate(baseZ, capZ, y / 52)
      ]);
      for (const dx of [-3.1, 3.1]) {
        path('rail', tower.map(([a, b, c]) => [a + dx, b, c]));
        path('dim', tower.map(([a, b, c]) => [a + dx, b, c + 1.6]));
        path('light', tower.slice(3).map(([a, b, c]) => [a + dx * 1.013, b, c - .035]));
      }
      tower.forEach((p, i) => {
        line('frame', [p[0] - 3.1, p[1], p[2]], [p[0] + 3.1, p[1], p[2] + 1.6]);
        if (i > 0) {
          const prev = tower[i - 1];
          line('frame', [p[0] - 3.1, p[1], p[2]], [prev[0] + 3.1, prev[1], prev[2]]);
        }
      });
      const top = tower.at(-1);
      box('light', top[0] - 3.8, 50.7, top[2] - 1, top[0] + 3.8, 52.3, top[2] + 2.6);

      // Paired cables fan toward the stepped deck ribs.
      [-1, 1].forEach(direction => {
        for (let i = 0; i < 9; i++) {
          const rx = x + direction * (14 + i * 9);
          const y = 33 + i * 1.9;
          const u = y / 52;
          const ax = x + lean * u ** 1.25, az = interpolate(baseZ, capZ, u);
          const endZ = sign === 1 ? 17.5 : -21.5;
          for (const dx of [-.55, .55]) line(i === 8 && dx < 0 ? 'light' : i % 3 === 2 ? 'rail' : 'frame', [ax + dx, y, az], [rx + dx, .85, endZ]);
          box('dim', rx - .55, -.75, endZ - .45, rx + .55, .84, endZ + .45);
        }
      });
    });
    const footX = x + lean;
    box('frame', footX - 3.8, 45, -12.7, footX + 3.8, 48.4, 8.7);
    line('light', [footX - 4, 48.3, -12.7], [footX - 4, 48.3, 8.7]);
    box('dim', x - 6, -14, -31, x + 6, -3.2, 27);
  };
  pylon(-111, -6);
  pylon(58, 7);

  // Glass belvederes provide a recognizable place to get off the train.
  for (const [cx, edge] of [[-80, 26], [113, 26]]) {
    const can = Array.from({ length: 8 }, (_, i) => cx - 16 + i * 4.6);
    const section = (x, f) => [x, 6.8 + 5.2 * Math.sin(f * Math.PI), 17.5 + 15 * f];
    can.forEach((x, i) => {
      path('rail', Array.from({ length: 13 }, (_, j) => section(x, j / 12)));
      [19, 31.4].forEach(z => line('frame', [x, .9, z], [x, 7.6, z]));
      if (i > 0) {
        for (let j = 0; j <= 12; j += 2) line('dim', section(can[i - 1], j / 12), section(x, j / 12));
        if (i % 2) quad([can[i - 1], 2, 31.7], [x, 2, 31.7], [x, 6.7, 31.7], [can[i - 1], 6.7, 31.7]);
      }
    });
    box('frame', cx - 17, -.8, 17.5, cx + 17, .7, 33);
    line('light', [cx - 17, 7.3, edge], [cx + 17, 7.3, edge]);
  }

  // A job-market pier occupies the quiet view across the river while the rail stops.
  // Its public gallery is reached by the short walkway from the bridge deck.
  const pierX = 95, pierZ = 49;
  const walkway = oval([pierX, pierZ], [27.3, 19.8], 2.5);
  const podium = oval([pierX, pierZ], [23, 16.8], 5);
  path('rail', walkway, true);
  path('rail', podium, true);
  walkway.forEach((p, i) => {
    const next = (i + 1) % walkway.length;
    line('frame', p, podium[i]);
    quad(p, walkway[next], podium[next], podium[i]);
    if (i % 4 === 0) line('dim', p, [p[0], -13, p[2]]);
  });
  const pathEnds = [pierX - 7.5, pierX + 7.5];
  pathEnds.forEach(x => {
    line('light', [x, 2.5, 17.5], [x, 2.5, pierZ - 18]);
    line('frame', [x, 1.25, 17.5], [x, 1.25, pierZ - 18]);
    for (let z = 20; z < pierZ - 18; z += 4.5) {
      line('frame', [x, 1.25, z], [x, 2.5, z]);
      line('dim', [pathEnds[0], 1.25, z], [pathEnds[1], 1.25, z]);
    }
  });
  const shelves = [
    [5, 22, 16], [10, 22.3, 16.5], [16, 24.4, 18],
    [21.5, 25.6, 19.6], [24, 26.2, 20], [28, 22.4, 16.6],
    [35, 16.5, 11.1], [39, 9.5, 6.5]
  ].map(([height, rx, rz]) => oval([pierX, pierZ], [rx, rz], height));
  shelves.forEach((ring, level) => {
    path([3, 4, 7].includes(level) ? 'light' : 'rail', ring, true);
    if (!level) return;
    const below = shelves[level - 1];
    ring.forEach((p, i) => {
      const j = (i + 1) % ring.length;
      line(i % 4 === 0 ? 'rail' : 'dim', below[i], p);
      if (level >= 4 && i % 2 === 0) line('frame', below[j], p);
      if ([2, 3, 6].includes(level) && i % 3 !== 0) quad(below[i], below[j], ring[j], p);
    });
  });
  for (const [axis, angle] of [[0, 0], [1, Math.PI * 1.5]]) {
    const ray = (size, height) => [pierX + Math.cos(angle) * size * 1.28, height, pierZ + Math.sin(angle) * size];
    for (let i = 0; i < 5; i++) {
      const offset = i * 1.85 + 1.4;
      const at = ray(17.1, 5 + i * 2.9);
      const to = axis === 0 ? [at[0] + offset, at[1], at[2]] : [at[0], at[1], at[2] - offset];
      line('light', at, to);
    }
  }
  plate('MO JOBS', 'OPPORTUNITY PIER', 23, 4.5, pierX - 25, 18.8, pierZ, -Math.PI / 2);
  plate('OPPORTUNITY PIER', 'EXPLORE LONDON ROLES', 24, 4.5, pierX, 18.8, pierZ - 18.8, Math.PI);
  plate('OPPORTUNITY BRIDGE', 'LONDON / CROSSING 02', 24, 3, -82, 7.6, 17.42, Math.PI);
  plate('OPPORTUNITIES', 'CONTINUE TO SKILLS EXCHANGE', 30, 3.2, 111, 7.7, 17.42, Math.PI);
  return finish('#101a24');
}

export function buildSkillsArena(THREE) {
  const { line, path, box, quad, plate, finish } = architecture(THREE, 'MO Skills Exchange', {
    frame: ['#b9d8e9', .70],
    dim: ['#527285', .48],
    rail: ['#dadff1', .82],
    light: ['#ffe3c6', .95],
    accent: ['#ef9184', .78],
    badge: ['#ffc5ad', .91]
  });

  const bays = [-91, -78, -65, -52, -39, -26, -13, 0, 13, 26, 39, 52, 65, 78, 91];
  const quay = [[-96, -8, -55], [-82, -8, -68], [82, -8, -68], [96, -8, -55],
    [96, -8, 49], [75, -8, 63], [-75, -8, 63], [-96, -8, 49]];
  const scale = (points, size, y) => points.map(([x, ,z]) => [x * size, y, z * size]);
  [[1, -7], [.977, -2], [.953, 4], [.902, 11], [.883, 19], [.848, 26], [.812, 32], [.804, 33.5]].forEach(([s, y], i) => {
    path(i > 5 ? 'rail' : i % 2 ? 'dim' : 'frame', scale(quay, s, y), true);
  });

  const lawn = scale(quay, 1.04, -7.98);
  quay.forEach((p, i) => {
    const a = lawn[i], b = lawn[(i + 1) % lawn.length];
    line('dim', p, a);
    line('frame', a, b);
  });

  // The sawtooth skylights and braced cranes follow a working fabrication hall.
  const sections = [
    [-52, 27], [-42, 40], [-30, 40], [-18, 28], [-12, 30], [1, 49],
    [13, 49], [25, 33], [31, 33], [42, 46], [48, 43], [54, 24]
  ];
  const profile = (x, [z, y]) => [x, y, z];
  bays.forEach((x, i) => {
    const inset = 1 - .24 * (Math.abs(x / 105) ** 3);
    const a = sections.map(([z, y]) => profile(x, [z * inset, y * inset]));
    path(i % 2 ? 'frame' : 'rail', a);
    a.forEach(([ax, y, az], j) => {
      if (j % 3 === 0) line('dim', [ax, -3, az], [ax, y, az]);
      if (!i) return;
      const previous = bays[i - 1];
      const insetBefore = 1 - .24 * (Math.abs(previous / 105) ** 3);
      const Q = index => profile(previous, [sections[index][0] * insetBefore, sections[index][1] * insetBefore]);
      line(j === 4 || j === 6 ? 'accent' : 'dim', Q(j), a[j]);
      if (j < a.length - 1) {
        if (j % 2 === i % 2) line('frame', Q(j), a[j + 1]);
        if ([1, 5, 9].includes(j) && i % 3 !== 0) quad(Q(j), a[j], a[j + 1], Q(j + 1));
      }
    });
  });

  // Front lane, evidence galleries and lit training booths.
  for (const [z, extent] of [[-62, 83], [56, 73]]) {
    for (let x = -extent; x <= extent - 2; x += 8.3) {
      line('frame', [x, -4.2, z], [x * .92, 25.4, z * .91]);
      if (Math.abs(x) >= 19) {
        for (const y of [6, 15]) {
          box('dim', x, y - 4, z - .5, x + 6.4, y, z + .5);
          line('rail', [x + .3, y, z - .55], [x + 6.1, y, z - .55]);
          if (x % 3 < 1.7) quad([x + .2, y - 3.9, z], [x + 6.2, y - 3.9, z], [x + 6.2, y - .15, z], [x + .2, y - .15, z]);
        }
      }
      line('accent', [x, 17.35, z], [x + 3.5, 17.35, z]);
      if (Math.abs(x) >= 22) line('dim', [x, -4.2, z], [x + 8.3, 6, z]);
    }
  }
  box('rail', -23, -7, -67.5, 23, 16.5, -60);
  box('frame', -21, -4, -68.4, 21, 14, -65);
  box('accent', -19, -4, -69.2, 19, 13, -66);
  [-13, -6.5, 0, 6.5, 13].forEach(x => line('light', [x, -4, -69.22], [x, 9, -69.22]));
  for (let n = 0; n < 5; n++) line('dim', [-26, -5.3 - n * .27, -70 - n * 1.25], [26, -5.3 - n * .27, -70 - n * 1.25]);

  // The overhead motif is a set of physical stackable credential frames.
  const credX = -46, credY = 43, credZ = -30;
  for (let i = 0; i < 3; i++) {
    const x = credX + i * 10, y = credY + i * 6, z = credZ + i * 8;
    const at = (u, v, d) => [x + u + d * .3, y + v, z + d - u * .12];
    const frame = d => [[-11, -8], [8, -8], [11, -5], [11, 8], [-8, 8], [-11, 5]].map(([u, v]) => at(u, v, d));
    path(i === 2 ? 'light' : 'badge', frame(-1), true);
    path('rail', frame(1), true);
    frame(-1).forEach((p, j) => line('frame', p, frame(1)[j]));
    const check = [[-6, -.5], [-2, -3.7], [6.1, 3.9]];
    path('light', check.map(([u, v]) => at(u, v, -1.03)));
    path('badge', check.map(([u, v]) => at(u + .13, v - .3, -1.031)));
    [-6, 6].forEach(u => line('dim', at(u, -8.1, 0), at(u, -24.5 - i * 2.8, 0)));
  }

  plate('MO SKILLS EXCHANGE', 'EVIDENCE / TRAINING / CREDENTIALS', 56, 6.6, 31, 21.5, -62.4, Math.PI, '#c5e9ff');
  plate('MO MATCH', 'PRACTICAL SKILLS', 35, 5.2, -96.2, 16.8, -12, -Math.PI / 2, '#e9c4a6');
  return finish('#122029');
}
