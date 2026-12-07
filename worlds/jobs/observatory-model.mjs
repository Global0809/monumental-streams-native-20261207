import * as T from './rail/vendor/three@0.160.0/build/three.module.js';

const { cos, sin, PI } = Math;
const tau = PI * 2;
const v = (x, y, z) => new T.Vector3(x, y, z);
const amber = '#f0c48a';
const steel = '#527b93';
const colours = [amber, '#8bdbe0', '#f9ab9f', '#9bcdff', '#bfdf9e', '#ffae82', '#ffd8a0'];

function randomSource(seed) {
  return () => {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  };
}

function lineBatch(group, positions, color, opacity, dynamic = false) {
  const geometry = new T.BufferGeometry();
  const position = new T.Float32BufferAttribute(positions, 3);
  if (dynamic) position.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  const material = new T.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending });
  const lines = new T.LineSegments(geometry, material);
  if (dynamic) lines.frustumCulled = false;
  group.add(lines);
  return lines;
}

function pushLine(array, a, b) {
  array.push(a.x, a.y, a.z, b.x, b.y, b.z);
}

function plot(array, steps, point) {
  let last = point(0);
  for (let index = 1; index <= steps; index++) {
    const next = point(index / steps);
    pushLine(array, last, next);
    last = next;
  }
}

function addOrbits(world) {
  const base = [];
  const ticks = [];
  const warm = [];
  for (const [radius, height] of [[3.4, -1.8], [4.4, -1.8], [6.2, -2.5], [7.7, -2.5], [9.8, -2.5], [10.4, -2.5], [11, -2.5]]) {
    plot(base, 150, progress => v(cos(progress * tau) * radius, height, sin(progress * tau) * radius));
  }
  for (let index = 0; index < 160; index++) {
    const angle = index / 160 * tau;
    const major = index % 8 === 0;
    const tip = major ? 10.8 : 10.58;
    pushLine(major ? warm : ticks, v(cos(angle) * 10.25, -2.49, sin(angle) * 10.25), v(cos(angle) * tip, -2.49, sin(angle) * tip));
  }
  for (let index = 0; index < 24; index++) {
    const angle = index / 24 * tau;
    pushLine(ticks, v(cos(angle) * 1.7, -2.48, sin(angle) * 1.7), v(cos(angle) * 11, -2.48, sin(angle) * 11));
  }
  for (const [radius, rise, phase] of [[6.1, 0.37, -0.5], [8.3, -0.22, 0.7], [10.5, .32, 1.22]]) {
    for (let index = 0; index < 48; index++) {
      if (index % 6 < 3) continue;
      plot(warm, 4, progress => {
        const a = (index + 0.82 * progress) / 48 * tau;
        return v(cos(a) * radius, sin(a + phase) * radius * rise, sin(a) * radius);
      });
    }
  }
  lineBatch(world, base, '#50738b', .42);
  lineBatch(world, ticks, steel, .24);
  lineBatch(world, warm, amber, .44);
}

function addCity(world) {
  const random = randomSource(57017);
  const streets = [];
  const lit = [];
  // A schematic skyline arranged along a broad, curved river in the centre.
  for (let row = -10; row <= 10; row++) {
    for (let column = -11; column <= 11; column++) {
      const x = column * .76 + (random() - .5) * .22;
      const z = row * .76 + (random() - .5) * .22;
      const distance = Math.hypot(x, z);
      if (distance > 9.1 || Math.abs(z - 1.12 * sin(x * .55)) < 1.25 || random() < .23) continue;
      const h = Math.max(.15, (1 - distance / 11) * (random() ** 3 * 2.7 + .25));
      const ground = -2.43;
      const w = .16 + random() * .34;
      const d = .16 + random() * .32;
      const corners = [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
      for (let index = 0; index < 4; index++) {
        const [ax, az] = corners[index], [bx, bz] = corners[(index + 1) % 4];
        pushLine(streets, v(ax, ground, az), v(ax, ground + h, az));
        pushLine(streets, v(ax, ground + h, az), v(bx, ground + h, bz));
      }
      if (random() > .47 && h > .25) {
        pushLine(lit, v(x, ground + h * .70, z - .018), v(x + w * .52, ground + h * .70, z - .018));
        if (h > .65) pushLine(lit, v(x, ground + h * .35, z - .018), v(x + w * .68, ground + h * .35, z - .018));
      }
    }
  }
  for (const side of [-1, -.86, -.59, .59, .86, 1]) {
    plot(lit, 79, progress => {
      const x = progress * 17 - 8.5;
      return v(x, -2.4, side + 1.12 * sin(x * .55));
    });
  }
  lineBatch(world, streets, '#4b7c9a', .46);
  lineBatch(world, lit, '#98cee7', .35);
}

function addArmillary(world) {
  const sculpture = new T.Group();
  sculpture.position.y = 1.14;
  world.add(sculpture);
  const meridians = [];
  const latitude = [];
  const engraving = [];
  const radius = 3.49;
  for (let index = 0; index < 13; index++) {
    const heading = index / 13 * tau;
    plot(meridians, 74, progress => {
      const angle = progress * PI;
      return v(radius * sin(angle) * cos(heading), radius * cos(angle), radius * sin(angle) * sin(heading));
    });
  }
  for (let index = -5; index <= 5; index++) {
    const angle = index * PI / 13;
    plot(latitude, 100, progress => v(radius * cos(angle) * cos(progress * tau), radius * sin(angle), radius * cos(angle) * sin(progress * tau)));
  }
  for (let index = 0; index < 66; index++) {
    const a = index / 66 * tau;
    const height = sin(3 * a) * .38;
    pushLine(engraving, v(cos(a) * 3.72, height, sin(a) * 3.72), v(cos(a) * 4, height + .10, sin(a) * 4));
  }
  lineBatch(sculpture, meridians, '#6d9fb5', .42);
  lineBatch(sculpture, latitude, '#85bdd4', .34);
  lineBatch(sculpture, engraving, amber, .59);

  const gimbals = [];
  for (const [r, x, z, shade] of [[4.46, .65, -.47, amber], [4.8, -.29, .79, '#b2dce0'], [5.36, -.85, -.52, '#da9f67']]) {
    const ring = new T.Group();
    ring.rotation.set(x, 0, z);
    const wire = [];
    for (const width of [-.04, .04]) {
      plot(wire, 120, progress => v(cos(progress * tau) * r, width, sin(progress * tau) * r));
    }
    for (let index = 0; index < 52; index++) {
      const a = index / 52 * tau;
      const w = index % 4 === 0 ? .31 : .16;
      pushLine(wire, v(cos(a) * (r - w), 0, sin(a) * (r - w)), v(cos(a) * r, 0, sin(a) * r));
    }
    lineBatch(ring, wire, shade, .64);
    sculpture.add(ring);
    gimbals.push(ring);
  }

  const core = [];
  for (let index = 0; index < 3; index++) {
    const scale = .49 + index * .32;
    plot(core, 8, progress => v(cos(progress * tau) * scale, 0, sin(progress * tau) * scale));
    for (let corner = 0; corner < 8; corner++) {
      const angle = corner / 8 * tau;
      pushLine(core, v(cos(angle) * scale, 0, sin(angle) * scale), v(0, scale * 1.57, 0));
      pushLine(core, v(cos(angle) * scale, 0, sin(angle) * scale), v(0, -scale * 1.57, 0));
    }
  }
  lineBatch(sculpture, core, '#ffe0b3', .9);
  return { sculpture, gimbals };
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 31);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(.13, 'rgba(255,255,255,.85)');
  gradient.addColorStop(.4, 'rgba(255,255,255,.18)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(canvas);
}

function stationLabel(index, tint) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  context.fillStyle = '#0a1117';
  context.fillRect(4, 5, 120, 54);
  context.strokeStyle = tint;
  context.lineWidth = 2;
  context.strokeRect(4, 5, 120, 54);
  context.fillStyle = tint;
  context.font = '33px Consolas, monospace';
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  context.fillText(String(index + 1).padStart(2, '0'), 64, 34);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return new T.Sprite(new T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, fog: false }));
}

function addSignals(world, texture) {
  const routeNodes = [];
  const signals = [];
  const outgoing = [];
  const route = [];
  const gold = [];
  const spokes = [];
  const headings = [0.31, 1.20, 2.09, 2.91, 3.8, 4.78, 5.67];
  const heights = [.52, 1.28, 2.8, 1.5, .45, 2.2, 2.6];
  headings.forEach((angle, index) => {
    const radius = [8.6, 9.3, 9.6, 8.3, 8.9, 8.1, 9.5][index];
    const point = v(cos(angle) * radius, heights[index], sin(angle) * radius);
    const pylon = [];
    const base = point.clone().setY(-2.4);
    plot(pylon, 6, progress => v(base.x + .8 * cos(tau * progress), base.y, base.z + .8 * sin(tau * progress)));
    plot(pylon, 6, progress => v(point.x + .43 * cos(tau * progress), point.y, point.z + .43 * sin(tau * progress)));
    for (let slot = 0; slot < 6; slot++) {
      const a = slot * tau / 6;
      pushLine(pylon, v(base.x + .8 * cos(a), base.y, base.z + .8 * sin(a)), v(point.x + .43 * cos(a), point.y, point.z + .43 * sin(a)));
    }
    const shell = lineBatch(world, pylon, colours[index], .54);
    const aura = new T.Sprite(new T.SpriteMaterial({ map: texture, color: colours[index], transparent: true, opacity: .85, depthWrite: false, blending: T.AdditiveBlending }));
    aura.position.copy(point);
    aura.scale.set(1.5, 1.5, 1);
    world.add(aura);
    const label = stationLabel(index, colours[index]);
    label.scale.set(1.29, .65, 1);
    label.position.copy(point).add(v(0, .75, 0));
    world.add(label);
    routeNodes.push(point);
    signals.push({ aura, label, shell: shell.material, position: point });
    const connector = new T.CubicBezierCurve3(point, point.clone().multiplyScalar(.9).add(v(0, 1.8, 0)),
      point.clone().multiplyScalar(.32).add(v(0, -.55, 0)), v(0, 1.14, 0));
    outgoing.push(connector);
    plot(spokes, 25, progress => connector.getPoint(progress));
  });
  const curve = new T.CatmullRomCurve3(routeNodes, true, 'centripetal');
  plot(route, 210, progress => curve.getPoint(progress));
  for (let index = 0; index < 175; index++) {
    const position = curve.getPoint(index / 175);
    const radial = v(position.x, 0, position.z).normalize();
    if (index % 3 === 0) pushLine(gold, position, position.clone().addScaledVector(radial, .34));
  }
  lineBatch(world, route, amber, .67);
  lineBatch(world, gold, '#cf9369', .53);
  lineBatch(world, spokes, '#6ba8bb', .24);
  return { signals, curve, outgoing };
}

function addStars(world, texture) {
  const random = randomSource(7619);
  const arrays = [[], [], []];
  for (let index = 0; index < 1750; index++) {
    const distance = 14 + random() * 49;
    const a = random() * tau;
    const h = (random() - .39) * 44;
    arrays[index % 3].push(cos(a) * distance, h, sin(a) * distance);
  }
  arrays.forEach((positions, index) => {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    const material = new T.PointsMaterial({
      map: texture, color: ['#6685a4', '#ffe1ad', '#b3d7ea'][index], size: [.15, .12, .075][index],
      transparent: true, opacity: [.63, .69, .54][index], depthWrite: false,
      blending: T.AdditiveBlending
    });
    world.add(new T.Points(geometry, material));
  });
}

export function createObservatoryModel(scene) {
  const world = new T.Group();
  scene.add(world);
  const glow = glowTexture();
  addStars(world, glow);
  addOrbits(world);
  addCity(world);
  const { sculpture, gimbals } = addArmillary(world);
  const { signals, curve, outgoing } = addSignals(world, glow);
  const pulse = new T.Sprite(new T.SpriteMaterial({ map: glow, color: '#ffdfab', transparent: true, opacity: .98, depthWrite: false, blending: T.AdditiveBlending }));
  pulse.scale.set(1.7, 1.7, 1);
  world.add(pulse);
  const tailSegments = 44;
  const tail = lineBatch(world, new Array(tailSegments * 6).fill(0), amber, .92, true);
  const beam = lineBatch(world, new Array(26 * 6).fill(0), '#b8e9ff', .65, true);
  const at = v(0, 0, 0);
  const next = v(0, 0, 0);
  let previous = -1;

  function animate(time, selection, motion) {
    sculpture.rotation.y = time * .064;
    gimbals.forEach((ring, index) => { ring.rotation.y = index === 1 ? -time * .079 : time * .053; });
    const head = (time * .081 + .12) % 1;
    curve.getPoint(head, pulse.position);
    const tailPosition = tail.geometry.attributes.position;
    for (let index = 0; index < tailSegments; index++) {
      const a = (head + 1 - index * .00091) % 1;
      const b = (head + 1 - (index + .85) * .00091) % 1;
      curve.getPoint(a, at);
      curve.getPoint(b, next);
      tailPosition.setXYZ(index * 2, at.x, at.y, at.z);
      tailPosition.setXYZ(index * 2 + 1, next.x, next.y, next.z);
    }
    tailPosition.needsUpdate = true;
    if (previous !== selection) {
      const beamPosition = beam.geometry.attributes.position;
      const path = outgoing[selection];
      for (let index = 0; index < 26; index++) {
        const fraction = index / 26;
        path.getPoint(fraction, at);
        path.getPoint(fraction + .024, next);
        beamPosition.setXYZ(index * 2, at.x, at.y, at.z);
        beamPosition.setXYZ(index * 2 + 1, next.x, next.y, next.z);
      }
      beamPosition.needsUpdate = true;
    }
    beam.material.opacity = motion ? .29 + .25 * (.5 + .5 * sin(time * 3.3)) : .46;
    signals.forEach(({ aura, label, shell }, index) => {
      const active = index === selection;
      const size = active ? (motion ? 2.05 + .38 * sin(time * 2.4) : 2.1) : 1.08;
      aura.scale.set(size, size, 1);
      aura.material.opacity = active ? .96 : .67;
      if (selection !== previous) {
        label.material.opacity = active ? 1 : .75;
        shell.opacity = active ? .95 : .49;
      }
    });
    previous = selection;
  }

  return { world, signals, animate };
}
