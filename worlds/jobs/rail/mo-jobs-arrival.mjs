// Original MO JOBS architecture. Railway coordinates use X for travel and Y for height.
const TAU = Math.PI * 2;

function wireModel(THREE, name, { opacity = .79, detailOpacity = .46, linePower = 1 } = {}) {
  const group = new THREE.Group();
  group.name = name;
  const frames = [];
  const frameColors = [];
  const structure = [];
  const structureColors = [];
  const lightPositions = [];
  const lightColors = [];
  const colors = new Map();

  function color(value) {
    if (!colors.has(value)) colors.set(value, new THREE.Color(value));
    return colors.get(value);
  }

  function segment(a, b, tint, detailed = false) {
    const coords = detailed ? frames : structure;
    const rgb = detailed ? frameColors : structureColors;
    const c = color(tint);
    coords.push(...a, ...b);
    rgb.push(c.r * linePower, c.g * linePower, c.b * linePower,
             c.r * linePower, c.g * linePower, c.b * linePower);
  }

  function path(points, tint, { close = false, detailed = false } = {}) {
    for (let i = 1; i < points.length; i++) segment(points[i - 1], points[i], tint, detailed);
    if (close) segment(points.at(-1), points[0], tint, detailed);
  }

  function box(lo, hi, tint, detailed = false) {
    const [x, y, z] = lo;
    const [X, Y, Z] = hi;
    const corners = level => [[x, level, z], [X, level, z], [X, level, Z], [x, level, Z]];
    const base = corners(y);
    const top = corners(Y);
    path(base, tint, { close: true, detailed });
    path(top, tint, { close: true, detailed });
    base.forEach((point, index) => segment(point, top[index], tint, detailed));
  }

  function point(position, tint) {
    const c = color(tint);
    lightPositions.push(...position);
    lightColors.push(c.r, c.g, c.b);
  }

  function sign(lines, position, width, height, angle, tint, border = true) {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = Math.max(90, Math.round(1024 * height / width));
    const ctx = canvas.getContext('2d');
    const h = canvas.height;
    if (border) {
      ctx.strokeStyle = tint;
      ctx.lineWidth = 3;
      ctx.strokeRect(5, 5, canvas.width - 10, h - 10);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = tint;
    ctx.font = '600 ' + Math.round(h * (lines.length === 1 ? .57 : .38)) + 'px monospace';
    ctx.fillText(lines[0], canvas.width / 2, h * (lines.length === 1 ? .52 : .36), canvas.width - 52);
    if (lines.length > 1) {
      ctx.globalAlpha = .7;
      ctx.font = '400 ' + Math.round(h * .2) + 'px monospace';
      ctx.fillText(lines[1], canvas.width / 2, h * .72, canvas.width - 52);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        map: texture, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        transparent: true, depthWrite: false, opacity: .9, toneMapped: false
      })
    );
    mesh.position.set(...position);
    mesh.rotation.y = angle;
    group.add(mesh);
  }

  function finish() {
    function geometry(positions, tints) {
      const data = new THREE.BufferGeometry();
      data.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      data.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
      return data;
    }

    const additive = {
      vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false
    };
    group.add(new THREE.LineSegments(
      geometry(structure, structureColors),
      new THREE.LineBasicMaterial({ ...additive, opacity })
    ));
    group.add(new THREE.LineSegments(
      geometry(frames, frameColors),
      new THREE.LineBasicMaterial({ ...additive, opacity: detailOpacity })
    ));
    if (lightPositions.length && typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 64;
      const ctx = canvas.getContext('2d');
      const falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      falloff.addColorStop(0, 'rgba(255,255,255,1)');
      falloff.addColorStop(.18, 'rgba(255,255,255,.9)');
      falloff.addColorStop(.52, 'rgba(255,255,255,.16)');
      falloff.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = falloff;
      ctx.fillRect(0, 0, 64, 64);
      group.add(new THREE.Points(
        geometry(lightPositions, lightColors),
        new THREE.PointsMaterial({ ...additive, opacity: .9, map: new THREE.CanvasTexture(canvas), size: 4.4 })
      ));
    }
    return group;
  }

  return { segment, path, box, point, sign, finish };
}

function flatRing(x, y, z, halfWidth, halfDepth, bevel) {
  return [
    [x - halfWidth + bevel, y, z + halfDepth], [x + halfWidth - bevel, y, z + halfDepth],
    [x + halfWidth, y, z + halfDepth - bevel], [x + halfWidth, y, z - halfDepth + bevel],
    [x + halfWidth - bevel, y, z - halfDepth], [x - halfWidth + bevel, y, z - halfDepth],
    [x - halfWidth, y, z - halfDepth + bevel], [x - halfWidth, y, z + halfDepth - bevel]
  ];
}

export function buildRecruitmentExchange(THREE) {
  const work = wireModel(THREE, 'MO JOBS · Employer Exchange', {
    opacity: .95, detailOpacity: .57, linePower: 1.28
  });
  const { segment, path, box, point, sign } = work;
  const pale = '#fbd8b9';
  const ember = '#ffaf91';
  const smoke = '#846862';
  const slate = '#667583';
  const muted = '#543e38';

  function wing({ x, z, width, depth, height, lean, tint, glass, crown }) {
    const levels = Math.floor(height / 5.1);
    const floor = level => {
      const i = level / levels;
      const step = level < levels * .33 ? 0 : level < levels * .67 ? 3 : 7;
      return flatRing(x + lean * i * i, 2 + i * height, z - step, width / 2 - step, depth / 2 - step / 2, 5.8);
    };

    for (let level = 0; level <= levels; level++) {
      const rim = floor(level);
      const atBay = level % 6 === 3 && level < levels;
      path(rim, atBay ? pale : tint, { close: true, detailed: !(atBay || level % 6 === 0) });
      if (level === levels) break;
      const next = floor(level + 1);
      rim.forEach((node, index) => segment(node, next[index], tint, index % 2 !== 0));
      // Only the principal façades receive the full depth of the window grid.
      for (const side of [0, 2, 4, 6]) {
        const a = rim[side], b = rim[side + 1];
        const A = next[side], B = next[side + 1];
        const divisions = side % 4 === 0 ? 8 : 6;
        for (let bay = 1; bay < divisions; bay++) {
          const u = bay / divisions;
          const p = [a[0] + (b[0] - a[0]) * u, a[1], a[2] + (b[2] - a[2]) * u];
          const q = [A[0] + (B[0] - A[0]) * u, A[1], A[2] + (B[2] - A[2]) * u];
          segment(p, q, glass, true);
          if (atBay && side <= 2) {
            const w = (u + 1 / divisions) - .022;
            const ax = a[0] + (b[0] - a[0]) * w;
            const az = a[2] + (b[2] - a[2]) * w;
            segment([p[0], p[1] + 2.1, p[2]], [ax, p[1] + 2.1, az], pale);
            if (bay % 3 === 1) point([p[0], p[1] + 2.1, p[2]], ember);
          } else if (level % 4 === 0 && bay % 3 === 1 && side === 0) {
            segment([p[0] - 1.25, p[1] + 2.3, p[2] + .04], [p[0] + 1.25, p[1] + 2.3, p[2] + .04], glass);
          }
        }
      }
      if (level > 0 && level % 3 === 0) {
        segment(rim[0], next[1], tint, true);
        segment(rim[2], next[3], tint, true);
      }
    }

    const top = floor(levels);
    const roof = top.map(([px, py, pz]) => [px, py + 5.3, pz]);
    path(roof, crown, { close: true });
    top.forEach((p, i) => segment(p, roof[i], crown, i % 2 === 0));
    for (const i of [0, 1, 3, 4]) point(roof[i], crown);
  }

  // A shared public plinth gives the twin offices a visibly connected street level.
  path(flatRing(-10, 1, -2, 119, 49, 11), smoke, { close: true });
  path(flatRing(-10, 7.5, -2, 117, 47, 11), pale, { close: true });
  for (let x = -117; x <= 103; x += 10) {
    segment([x, 1, 44], [x, 7.5, 44], smoke);
    if (x % 20 === 3) point([x, 6.6, 44], pale);
  }
  for (let z = 47; z < 68; z += 5) segment([-139, .15, z], [119, .15, z], slate, true);

  wing({ x: -63, z: -8, width: 66, depth: 64, height: 135, lean: -13, tint: ember, glass: '#e2a28f', crown: pale });
  wing({ x: 34, z: -14, width: 66, depth: 70, height: 105, lean: 17, tint: '#df9ba6', glass: '#a47688', crown: '#f2a6ac' });

  // The glazed interview bridge has two actual decks and a repeated Warren truss.
  box([-35, 52, -18], [9, 64, 8], pale);
  box([-36, 53.2, -19], [10, 62.8, 9], ember, true);
  segment([-35, 53.4, 8.2], [9, 53.4, 8.2], pale);
  segment([-35, 54, 8.2], [9, 54, 8.2], pale);
  for (let x = -35; x < 8; x += 5.5) {
    segment([x, 52, 8], [x, 64, 8], ember);
    segment([x, 52, 8], [Math.min(9, x + 5.5), 64, 8], smoke, true);
    segment([x, 58, -18], [x, 58, 8], slate, true);
    point([x + 2.2, 54.5, 8.2], pale);
  }

  box([70, 2, -35], [111, 36, 11], muted);
  for (let y = 7; y < 36; y += 4.6) segment([70, y, 11], [111, y, 11], slate, true);
  for (let x = 74; x < 111; x += 5) segment([x, 2, 11], [x, 36, 11], slate, true);
  sign(['EMPLOYER EXCHANGE', 'MO JOBS · INTERVIEW SUITES'], [-14, 13.5, 44.25], 101, 11.6, 0, pale);
  sign(['06'], [-86, 27, 24.3], 17, 10, 0, pale, false);

  const exchange = new THREE.Group();
  const silhouette = work.finish();
  silhouette.position.set(-35, 0, -40);
  silhouette.scale.y = .84;
  exchange.add(silhouette);
  if (typeof matchMedia === 'function') {
    const portrait = matchMedia('(orientation: portrait)');
    exchange.userData.update = () => {
      silhouette.position.set(portrait.matches ? -16 : -35, 0, portrait.matches ? -19 : -40);
    };
  }
  return exchange;
}

export function buildArrivalTerminal(THREE) {
  const work = wireModel(THREE, 'MO JOBS · Career Terminal');
  const { segment, path, box, point, sign } = work;
  const metal = '#a39e99';
  const cool = '#7e97ad';
  const glass = '#556f87';
  const dune = '#f0c48a';
  const ivory = '#ffdfb2';
  const ivoryDim = '#b79775';
  const archSteps = 24;

  // Three roof bands wrap around one broad rail barrel. Raised ribs and glazing seams sit in separate passes.
  const span = 59;
  const center = -5;
  const ribPoint = (x, index, offset = 0) => {
    const t = Math.PI * index / archSteps;
    return [x, 10.5 + Math.sin(t) * (28 + offset), center + Math.cos(t) * (span + offset * .39)];
  };

  for (let x = -335; x <= 135; x += 23.5) {
    const edge = x > 102;
    const inside = Array.from({ length: archSteps + 1 }, (_, i) => ribPoint(x, i));
    const outside = Array.from({ length: archSteps + 1 }, (_, i) => ribPoint(x + 1.7, i, 1.8));
    path(inside, edge ? ivory : metal);
    path(outside, edge ? dune : cool, { detailed: !edge });
    for (let i = 0; i < archSteps; i++) {
      segment(inside[i], outside[i], edge ? dune : glass, !edge);
      if (i % 3 === 0) segment(inside[i], outside[i + 1], edge ? dune : metal, true);
    }
    for (const end of [0, archSteps]) {
      const [, y, z] = inside[end];
      segment([x, .6, z], [x, y, z], ivoryDim);
      segment([x + 2, .6, z], [x + 2, y, z], cool, true);
      segment([x, y - 4, z], inside[end === 0 ? 2 : archSteps - 2], metal);
      point([x, 8.5, z * .98], ivory);
    }
    if (x + 23.5 <= 135) {
      for (let i = 1; i < archSteps; i += 2) {
        segment(inside[i], ribPoint(x + 23.5, i), i === 7 || i === 17 ? ivoryDim : glass, true);
        if (i % 5 === 1) segment(inside[i], ribPoint(x + 23.5, i + 1), glass, true);
      }
    }
  }

  // The left and right platforms are real raised volumes. Amber tactile strips follow the rail approach.
  for (const side of [-1, 1]) {
    const outer = center + side * 50;
    const inner = center + side * 28;
    const za = Math.min(inner, outer);
    const zb = Math.max(inner, outer);
    box([-349, 0, za], [141, 1.18, zb], ivoryDim);
    segment([-347, 1.27, inner + side * 1.35], [140, 1.27, inner + side * 1.35], dune);
    if (side === -1) segment([-345, 6.9, outer], [136, 6.9, outer], metal);
    for (let x = -330; x < 134; x += 12) {
      segment([x, 1.2, za], [x, 1.2, zb], glass, true);
      if (side === -1) segment([x, 1.25, outer], [x, 6.9, outer], glass, true);
    }
    for (let x = -302; x < 108; x += 69) {
      box([x, 1.25, outer - 1.2], [x + 8.5, 2.5, outer + 1.2], glass, true);
      point([x + 3, 1.51, inner + side * .7], dune);
    }
  }

  // Illuminated terminal screen at the far end. It reads as a welcome portal through the ribbed canopy.
  const portalX = 158;
  const portalCenter = -22;
  function portalArch(base, width, height, steps = 34) {
    return Array.from({ length: steps + 1 }, (_, i) => {
      const t = Math.PI * i / steps;
      return [portalX, base + height * Math.sin(t), portalCenter + width * Math.cos(t)];
    });
  }
  for (const [width, height, tint] of [[65, 36, glass], [58, 33, dune], [51, 28, ivory], [43, 22, ivoryDim]]) {
    const base = 7;
    const arc = portalArch(base, width, height);
    path([[portalX, 1, portalCenter + width], ...arc, [portalX, 1, portalCenter - width]], tint);
  }
  for (let z = -51; z <= 51; z += 8.5) {
    const height = 11 + 22 * Math.sqrt(Math.max(0, 1 - (z / 56) ** 2));
    segment([portalX - .05, 15, portalCenter + z], [portalX - .05, height, portalCenter + z], glass, true);
  }
  for (const y of [4.5, 8.4, 11, 16]) segment([portalX - .2, y, -81], [portalX - .2, y, 39], ivoryDim, y > 12);
  sign(['CAREER TERMINAL', 'MO JOBS · MONUMENTAL STREAMS'], [portalX - .6, 12.3, portalCenter - 2], 83, 8.4, -Math.PI / 2, ivory);

  // A flush clock face is formed from spokes and trim rather than a replacement tower.
  const clockY = 28;
  const clockZ = portalCenter;
  for (const radius of [6.7, 6.1]) {
    const ring = Array.from({ length: 36 }, (_, i) => {
      const t = i / 36 * TAU;
      return [portalX - .8, clockY + radius * Math.sin(t), clockZ + radius * Math.cos(t)];
    });
    path(ring, dune, { close: true });
  }
  for (let i = 0; i < 12; i++) {
    const angle = i / 12 * TAU;
    const mark = r => [portalX - .85, clockY + r * Math.cos(angle), clockZ + r * Math.sin(angle)];
    segment(mark(i % 3 ? 5.2 : 4.6), mark(5.8), ivory);
  }
  for (const z of [-75, -63, -50, -38, -22, -6, 8, 20, 32]) point([portalX - .52, 8.4, z], ivory);

  // The low glazed wing along the inbound platform adds parallax without dominating the arrival content.
  box([-323, .3, -102], [115, 12.4, -70], glass);
  box([-320, 12.4, -103], [118, 15.2, -68.5], cool, true);
  for (let x = -320; x < 114; x += 9) {
    segment([x, 1.3, -70], [x, 12.4, -70], metal, true);
    segment([x, 3, -69.9], [x + 3.6, 8.6, -69.9], glass, true);
    if ((x + 320) % 27 === 0) point([x + 4, 8.4, -69.6], ivory);
  }
  for (const y of [2.5, 8.8, 11.1]) segment([-320, y, -69.9], [115, y, -69.9], ivoryDim, y === 2.5);

  sign(['PLATFORM 05'], [-64, 6.4, -38], 26, 3.7, -Math.PI / 2, ivory);

  const terminal = work.finish();
  // Update only a six-vertex buffer when this clock is rendered in a new second.
  const hands = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(18), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  hands.setAttribute('position', positions);
  hands.boundingSphere = new THREE.Sphere(new THREE.Vector3(portalX - .85, clockY, clockZ), 5.3);
  const clock = new THREE.LineSegments(hands, new THREE.LineBasicMaterial({
    color: ivory, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false
  }));
  const london = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  let secondShown = -1;
  clock.onBeforeRender = () => {
    const now = Math.floor(Date.now() / 1_000);
    if (now === secondShown) return;
    secondShown = now;
    const [hour, minute, second] = london.format(now * 1_000).split(':').map(Number);
    const turns = [(hour % 12 + minute / 60) / 12, (minute + second / 60) / 60, second / 60];
    for (let i = 0; i < turns.length; i++) {
      const angle = turns[i] * TAU;
      const length = [3.05, 4.35, 5.1][i];
      positions.setXYZ(i * 2, portalX - .85, clockY, clockZ);
      positions.setXYZ(i * 2 + 1, portalX - .85, clockY + Math.cos(angle) * length, clockZ + Math.sin(angle) * length);
    }
    positions.needsUpdate = true;
  };
  clock.onBeforeRender();
  terminal.add(clock);
  return terminal;
}

