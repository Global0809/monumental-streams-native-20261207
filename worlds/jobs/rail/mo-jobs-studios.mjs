// Architectural linework for Stops 04 and 05. Distances are scene units.
// The railway places and lights each local group without changing its camera path.
const TAU = 2 * Math.PI;

const LETTERS = {
  A: ['01110','10001','10001','11111','10001','10001','10001'],
  C: ['01111','10000','10000','10000','10000','10000','01111'],
  D: ['11110','10001','10001','10001','10001','10001','11110'],
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  F: ['11111','10000','10000','11110','10000','10000','10000'],
  G: ['01111','10000','10000','10111','10001','10001','01111'],
  I: ['11111','00100','00100','00100','00100','00100','11111'],
  L: ['10000','10000','10000','10000','10000','10000','11111'],
  M: ['10001','11011','10101','10101','10001','10001','10001'],
  N: ['10001','11001','10101','10011','10001','10001','10001'],
  O: ['01110','10001','10001','10001','10001','10001','01110'],
  P: ['11110','10001','10001','11110','10000','10000','10000'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  S: ['01111','10000','10000','01110','00001','00001','11110'],
  T: ['11111','00100','00100','00100','00100','00100','00100'],
  U: ['10001','10001','10001','10001','10001','10001','01110'],
  V: ['10001','10001','10001','10001','01010','01010','00100'],
  W: ['10001','10001','10001','10101','10101','11011','10001'],
  '0': ['01110','10001','10011','10101','11001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00010','00100','01000','11111'],
  '3': ['11110','00001','00001','01110','00001','00001','11110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','10000','11110','00001','00001','11110'],
};

function model(THREE, name, tones) {
  const group = new THREE.Group();
  group.name = name;
  const segments = Object.fromEntries(Object.keys(tones).map(tone => [tone, []]));
  const surfaces = new Map();
  const lights = new Map();

  function line(tone, from, to) {
    segments[tone].push(...from, ...to);
  }

  function edge(tone, corners, close = false) {
    for (let index = 1; index < corners.length; index++) {
      line(tone, corners[index - 1], corners[index]);
    }
    if (close) line(tone, corners.at(-1), corners[0]);
  }

  function rectangle(tone, surface, left, bottom, right, top) {
    edge(tone, [surface(left, bottom), surface(right, bottom),
      surface(right, top), surface(left, top)], true);
  }

  function box(tone, x0, y0, z0, x1, y1, z1) {
    const bottom = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
    const top = bottom.map(([x, , z]) => [x, y1, z]);
    edge(tone, bottom, true);
    edge(tone, top, true);
    bottom.forEach((point, index) => line(tone, point, top[index]));
  }

  function panel(color, surface, left, bottom, right, top) {
    const corners = [surface(left, bottom), surface(right, bottom),
      surface(right, top), surface(left, top)];
    if (!surfaces.has(color)) surfaces.set(color, []);
    surfaces.get(color).push(...corners[0], ...corners[1], ...corners[2],
      ...corners[0], ...corners[2], ...corners[3]);
  }

  function sign(tone, surface, text, width, y, step) {
    const spacing = step * 6;
    const start = -(text.length * spacing - step) / 2;
    for (const [letter, char] of [...text].entries()) {
      const glyph = LETTERS[char];
      if (!glyph) continue;
      glyph.forEach((row, rowIndex) => {
        [...row].forEach((pixel, column) => {
          if (pixel === '0') return;
          const x = start + letter * spacing + column * step;
          const h = y + (6 - rowIndex) * step;
          line(tone, surface(x * width, h), surface((x + step * .64) * width, h));
        });
      });
    }
  }

  function glow(tone, point) {
    if (!lights.has(tone)) lights.set(tone, []);
    lights.get(tone).push(...point);
  }

  function finish() {
    const geometry = positions => {
      const result = new THREE.BufferGeometry();
      result.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      return result;
    };
    for (const [color, positions] of surfaces) {
      const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
      group.add(new THREE.Mesh(geometry(positions), material));
    }
    for (const [tone, [color, opacity]] of Object.entries(tones)) {
      if (!segments[tone].length) continue;
      const material = new THREE.LineBasicMaterial({
        color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      group.add(new THREE.LineSegments(geometry(segments[tone]), material));
    }
    const size = 32;
    const pixels = new Uint8Array(size * size * 4);
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        const index = (row * size + column) * 4;
        const radius = Math.hypot(column + .5 - size / 2, row + .5 - size / 2) / (size / 2);
        pixels[index] = pixels[index + 1] = pixels[index + 2] = 255;
        pixels[index + 3] = Math.round(255 * Math.pow(Math.max(0, 1 - radius), 2.8));
      }
    }
    const halo = new THREE.DataTexture(pixels, size, size);
    halo.magFilter = THREE.LinearFilter;
    halo.needsUpdate = true;
    for (const [tone, positions] of lights) {
      const material = new THREE.PointsMaterial({
        color: tones[tone][0], size: 3.8, map: halo, opacity: .78,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      group.add(new THREE.Points(geometry(positions), material));
    }
    return group;
  }

  return { line, edge, rectangle, box, panel, sign, glow, finish };
}

export function buildResumeStudio(THREE) {
  const studio = model(THREE, 'Résumé Studio • Editorial works', {
    shadow: ['#49678d', .35], cyan: ['#6eadee', .72], frame: ['#a6cde8', .72],
    white: ['#bdeaff', .91], amber: ['#ffcb8c', .78], reflection: ['#375f80', .24],
  });
  const { line, edge, rectangle, box, panel, sign, glow } = studio;
  const foundation = [[-111, 0, -59], [105, 0, -59], [105, 0, 61], [-111, 0, 61]];
  edge('cyan', foundation, true);
  for (let x = -103; x <= 105; x += 8) line('reflection', [x, -.2, -58], [x, -.2, 68]);
  for (let z = -51; z <= 67; z += 8) line('reflection', [-111, -.2, z], [109, -.2, z]);
  box('shadow', -108, -1.1, -56, 106, 2, 58);
  box('cyan', -108, 1, 55, 106, 2.5, 58);

  // Three print halls rise and fold along the grain of a page.
  const halls = [
    { left: -107, right: -50, back: -44, near: 47, height: 32, lift: 13 },
    { left: -49, right: 23, back: -53, near: 55, height: 44, lift: 17 },
    { left: 24, right: 101, back: -55, near: 40, height: 27, lift: 15 },
  ];
  halls.forEach(({ left, right, back, near, height, lift }, hallNumber) => {
    const breadth = right - left;
    const width = near - back;
    const paper = (t, d) => {
      const crest = Math.sin(t * Math.PI) ** 1.1;
      return [left + breadth * t + d * 1.7,
        height + lift * crest + d * (4 + t * 3),
        back + width * d + 2.2 * Math.sin(t * Math.PI)];
    };
    box('shadow', left, 2.5, back, right, 18, near);
    const roofEdges = Array.from({ length: 18 }, (_, index) => index / 17);
    for (const d of [0, .16, .32, .5, .67, .84, 1]) {
      const rib = roofEdges.map(t => paper(t, d));
      edge(d === 0 || d === 1 ? 'white' : 'frame', rib);
      if (d === 1) edge('cyan', rib.map(([x, y, z]) => [x, y - 2.8, z + .4]));
    }
    const steps = Math.ceil(breadth / 6.5);
    for (let bay = 0; bay <= steps; bay++) {
      const t = bay / steps;
      const column = left + t * breadth;
      const nearPoint = paper(t, 1);
      const backPoint = paper(t, 0);
      line('frame', [column, 2.5, near], nearPoint);
      line('shadow', [column, 2.5, back], backPoint);
      line('cyan', nearPoint, backPoint);
      if (bay % 3 === 0) {
        line('shadow', [column + 1.2, 2.5, near], [nearPoint[0] + 1.2, nearPoint[1], near]);
        glow('amber', [column + 1.6, 8.1, near + .4]);
      }
      if (bay === steps) continue;
      const next = left + (bay + 1) * breadth / steps;
      for (const y of [8, 16.5, 23]) {
        line(y === 8 ? 'cyan' : 'shadow', [column, y, near], [next, y, near]);
      }
      line('shadow', [column, 23, near], paper((bay + 1) / steps, 1));
      line('shadow', paper(t, .17), paper((bay + 1) / steps, .66));
    }
    for (const side of [left, right]) {
      const roofT = side === left ? 0 : 1;
      for (let beam = 0; beam < 10; beam++) {
        const d = beam / 9;
        const point = paper(roofT, d);
        line('shadow', [side, 2.5, point[2]], point);
        if (beam !== 9) line('frame', [side, 13, point[2]], [side, 13, paper(roofT, (beam + 1) / 9)[2]]);
      }
    }
    box('shadow', left + 5, 6, near - 24, right - 4, 9, near - 10);
    for (let i = 1; i < 5; i++) {
      const widthMark = left + (right - left) * (i / 5);
      glow('white', [widthMark, 10, near - 7]);
    }
    const truss = y => [[left + 1, y, near + .1], [right - 1, y, near + .1]];
    edge('cyan', truss(height * .68));
    if (hallNumber === 0) {
      const marquee = (x, y) => [left + 3.5, y, 6 - x];
      rectangle('cyan', marquee, -24, 27, 24, 34);
      sign('white', marquee, 'RESUME STUDIO', 1, 28.4, .52);
    }
  });

  // An oversized set of folios stands in front of the central glazing.
  // The frames and lines depict profile, experience and skills without private data.
  const sheets = [
    { x: -52, y: 11, z: 51, tilt: -.23, width: 30, height: 36, title: 'CV' },
    { x: -29, y: 12, z: 59, tilt: -.08, width: 36, height: 43, title: 'CV' },
    { x: -4, y: 14, z: 52, tilt: .20, width: 28, height: 32, title: 'SKILLS' },
  ];
  sheets.forEach(({ x, y, z, tilt, width, height, title }, index) => {
    const surface = (px, py, off = 0) => [x + px * Math.cos(tilt), py + y, z + Math.sin(tilt) * px + off];
    const face = (px, py) => surface(px, py, .38);
    const l = -width * .5;
    const h = height;
    panel(index === 1 ? '#102235' : '#0d1b2a', surface, l, 0, -l, h);
    rectangle(index === 1 ? 'white' : 'cyan', face, l, 0, -l, h);
    rectangle('shadow', face, l + 1.2, 1.3, -l - 1.2, h - 1.3);
    line('cyan', face(l + 3, h - 14), face(-l - 3, h - 14));
    if (title === 'CV') {
      const glyph = (shape, dx, dy) => shape.map(([gx, gy]) => face(l + 3.6 + gx + dx, h - 11.4 + gy + dy));
      const c = [[6.1, 6.7], [4.6, 8.0], [1.5, 8.0], [0, 6.3], [0, 1.5], [1.5, 0], [4.6, 0], [6.1, 1.3]];
      const v = [[7.9, 8], [11.3, 0], [14.9, 8]];
      for (const letter of [c, v]) {
        edge('white', glyph(letter, 0, 0));
        edge('cyan', glyph(letter, .3, -.24));
      }
    } else {
      sign('cyan', (px, py) => face(px - width * .12, py), title, 1, h - 11, .56);
    }
    const column = l + 3.1;
    for (let k = 0; k < 5; k++) {
      const row = h - 18 - k * 3.6;
      if (row < 4) continue;
      rectangle(k === 0 || k === 3 ? 'amber' : 'cyan', face, column, row - .6, column + 1.1, row + .5);
      line('cyan', face(column + 2.5, row), face(-l - (k % 2 ? 8 : 3), row));
      line('shadow', face(column + 2.5, row - 1.1), face(-l - 5.2 - k, row - 1.1));
    }
    for (const p of [face(l + .3, .3), face(-l - .3, h - .3)]) glow('white', p);
    line('shadow', face(l, 0), [x + l, 2.6, z]);
    line('shadow', face(-l, 0), [x - l, 2.6, z]);
  });

  const signFace = (x, y) => [x + 43, y, 46.2];
  panel('#0a1520', signFace, -32, 10.5, 32, 18);
  const signFront = (x, y) => [x + 43, y, 46.45];
  rectangle('cyan', signFront, -32, 10.5, 32, 18);
  sign('white', signFront, 'RESUME STUDIO', 1, 12.1, .70);
  for (let i = 0; i <= 27; i++) {
    const x = -103 + i * 7.5;
    glow(i % 3 === 0 ? 'white' : 'amber', [x, 2.5, 60]);
  }
  return studio.finish();
}

export function buildApplicationPark(THREE) {
  const park = model(THREE, 'Application Park • Progress concourse', {
    rear: ['#415e54', .42], structure: ['#80b8a0', .63], roof: ['#accf9c', .78],
    mint: ['#c6f8bb', .89], amber: ['#ffd796', .72], water: ['#456b75', .39],
    mirror: ['#466c61', .27],
  });
  const { line, edge, rectangle, box, panel, sign, glow } = park;
  const deckY = 8;
  const stages = [
    { center: 86, title: 'SAVED', number: '01', width: 38, crown: 32 },
    { center: 29, title: 'DRAFTING', number: '02', width: 43, crown: 35 },
    { center: -29, title: 'APPLIED', number: '03', width: 45, crown: 38 },
    { center: -86, title: 'INTERVIEW', number: '04', width: 48, crown: 42 },
  ];
  box('rear', -132, .7, -47, 132, 2.5, 43);
  box('structure', -132, deckY - 2.3, -48, 132, deckY, 37);
  box('mint', -133, deckY - .8, -48.2, 133, deckY -.35, -45.6);
  for (let x = -128; x < 130; x += 8) {
    line('rear', [x, deckY, -48], [x, deckY, 37]);
    line('structure', [x, deckY, -48.3], [x, deckY + 2.9, -48.3]);
    line('structure', [x, deckY, 37.3], [x, deckY + 2.8, 37.3]);
  }
  line('roof', [-130, deckY + 2.9, -48.3], [130, deckY + 2.9, -48.3]);
  line('roof', [-130, deckY + 2.8, 37.3], [130, deckY + 2.8, 37.3]);
  for (const x of [-120, -92, -60, -30, 0, 30, 60, 92, 120]) {
    for (const z of [-42, 28]) {
      box('rear', x - 1.3, .2, z - 2, x + 1.3, deckY - 1.8, z + 2);
      edge('structure', [[x - 8, deckY - 1.7, z], [x, 2.4, z], [x + 8, deckY - 1.7, z]]);
    }
  }

  // Four shaped steel gates read as sequential points along a real shared walkway.
  // Parallel arches, a visible glass lattice and planting beds give each gate depth.
  for (const { center, title, number, width, crown } of stages) {
    const outline = (z, inset = 0) => {
      const half = width / 2 - inset;
      const shoulder = 10.8 + (crown - 31) * .21 - inset * .32;
      const curve = Array.from({ length: 15 }, (_, index) => {
        const a = Math.PI - Math.PI * index / 14;
        return [center + half * Math.cos(a),
          deckY + shoulder + Math.max(0, Math.sin(a)) ** .77 * (crown - deckY - shoulder - inset),
          z];
      });
      return [[center - half, deckY, z], ...curve, [center + half, deckY, z]];
    };
    const roofBays = [-43, -32, -20, -8, 5, 17, 30];
    const archways = roofBays.map(z => outline(z));
    archways.forEach((path, row) => {
      const primary = row === 0 || row === archways.length - 1;
      edge(primary ? 'mint' : 'structure', path);
      if (primary) edge('roof', outline(roofBays[row], 1.8));
      if (row === 0) {
        path.forEach((point, index) => {
          if (index % 2 === 0) glow('mint', point);
        });
      }
      if (row === 0) return;
      path.forEach((point, index) => {
        if (index % 2 === 0) line(index === 8 ? 'roof' : 'rear', archways[row - 1][index], point);
      });
      if (row % 2 === 0) {
        [2, 5, 10, 13].forEach(index => line('rear',
          archways[row - 1][index], path[index + 1]));
      }
    });
    const face = (x, y) => [center - x, y, -44.0];
    const faceFront = (x, y) => [center - x, y, -44.25];
    const board = 13.7 + (crown - 30) * .36;
    panel('#0c1817', face, -width / 2 + 2, board - 2, width / 2 - 2, board + 4.2);
    rectangle('structure', faceFront, -width / 2 + 2, board - 2, width / 2 - 2, board + 4.2);
    sign('mint', faceFront, title, 1, board - .3, title.length > 8 ? .59 : .72);
    panel('#0c1817', face, -4.9, board + 5.8, 4.9, board + 10.5);
    rectangle('structure', faceFront, -4.9, board + 5.8, 4.9, board + 10.5);
    sign('amber', faceFront, number, 1, board + 6.45, .50);

    for (const side of [-1, 1]) {
      const x = center + side * (width / 2 - 2);
      box('structure', x - 2.0, deckY, -31, x + 2.0, deckY + 1.6, 27);
      for (let z = -27; z < 27; z += 4.0) {
        const h = .8 + (.5 + .5 * Math.sin(z * 2.3)) * 1.9;
        edge('rear', [[x - 1.35, deckY + 1.5, z - .7], [x, deckY + 1.5 + h, z],
          [x + 1.25, deckY + 1.5, z + 1.2]]);
      }
    }
    const reflection = outline(-56).map(([x, y, z]) => [x, 1.6 - y * .52, z]);
    edge('mirror', reflection);
    edge('mirror', reflection.map(([x, y, z]) => [x, y, z - 1.25]));
  }

  // A near-side reflecting basin ties the pavilions to the reference's night train.
  const basin = [[-143, -.3, -80], [140, -.3, -80], [140, -.3, -52], [-143, -.3, -52]];
  edge('water', basin, true);
  for (let row = 0; row < 13; row++) {
    const z = -53 - row * 2.15;
    for (let piece = 0; piece < 17; piece++) {
      const x = -142 + piece * 16.6 + (row % 3) * 2.3;
      line('water', [x, -.35, z], [x + 8.5 + 3 * Math.sin(row * 2.1 + piece), -.35, z]);
    }
  }
  for (let x = -125; x <= 130; x += 13) {
    for (const [z, offset] of [[48, 1], [59, .7], [70, 1.2]]) {
      const size = 2.3 + .9 * Math.sin(x * .47 + z);
      const height = deckY + size * (2.1 + offset);
      line('rear', [x, 1.5, z], [x, height, z]);
      for (let band = 0; band < 3; band++) {
        const rad = (1 - band * .21) * size;
        edge('rear', Array.from({ length: 8 }, (_, index) => {
          const angle = TAU * index / 8;
          return [x + Math.cos(angle) * rad, height + band * 1.2, z + Math.sin(angle) * rad];
        }), true);
      }
    }
  }
  for (let step = 0; step < 6; step++) {
    const y = 1.5 + step * 1.08;
    box('structure', -142 + step * 1.6, y - .35, -40, -138 + step * 1.6, y, -12);
  }
  for (let x = -127; x <= 130; x += 7.8) {
    glow(x < 46 ? 'mint' : 'amber', [x, deckY + .06, -47.9]);
  }
  return park.finish();
}
