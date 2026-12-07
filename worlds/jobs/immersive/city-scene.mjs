import * as T from '../rail/vendor/three@0.160.0/build/three.module.js';

const ground = 0.035;
const river = x => 6 + Math.sin(x * .047) * 8 + Math.sin(x * .131 + .7) * 3;
const palette = {
  blueprint: [0x315565, .53],
  road: [0x60737a, .42],
  facade: [0xb58a60, .67],
  frame: [0xe3bd8d, .86],
  landmark: [0xffd5a0, .98],
  river: [0x70c9e2, .78],
  reflection: [0x366987, .35],
  accent: [0xfed3a0, .97],
};

function writeLine(batch, a, b) {
  batch.push(a[0], a[1], a[2], b[0], b[1], b[2]);
}

function trace(batch, points, close = false) {
  for (let i = 1; i < points.length; i++) writeLine(batch, points[i - 1], points[i]);
  if (close) writeLine(batch, points[points.length - 1], points[0]);
}

function rect(x, y, z, w, d) {
  const a = w / 2;
  const b = d / 2;
  return [[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b]];
}

function taper(batch, x, y, z, lowW, lowD, highW, highD, h) {
  const lower = rect(x, y, z, lowW, lowD);
  const upper = rect(x, y + h, z, highW, highD);
  trace(batch, lower, true);
  trace(batch, upper, true);
  for (let i = 0; i < 4; i++) writeLine(batch, lower[i], upper[i]);
}

function building(batches, blocks, x, z, w, d, h, special = false) {
  trace(batches.reflection, rect(x + .2, ground, z - .2, w + .6, d + .6), true);
  taper(special ? batches.landmark : batches.frame, x, ground, z, w, d, w, d, h);
  for (let y = 1.05; y < h; y += special ? .85 : 1.5) {
    trace(batches.facade, rect(x, y, z, w, d), true);
  }
  if (h > 3) {
    for (const offset of [-1, 1]) {
      writeLine(batches.facade, [x, .05, z + d * offset / 2], [x, h, z + d * offset / 2]);
      writeLine(batches.facade, [x + w * offset / 2, .05, z], [x + w * offset / 2, h, z]);
    }
  }
  blocks.push([x, z, w, d, h]);
}

function circle(cx, cy, cz, radius, n, plane = 'xz') {
  return Array.from({ length: n }, (_, index) => {
    const angle = index * Math.PI * 2 / n;
    const a = radius * Math.cos(angle);
    const b = radius * Math.sin(angle);
    return plane === 'xy' ? [cx + a, cy + b, cz] : [cx + a, cy, cz + b];
  });
}

function towerBridge(batches, blocks) {
  const x = 22;
  const z = river(x);
  const towers = [z - 4.1, z + 4.1];
  for (const bank of towers) {
    building(batches, blocks, x, bank, 3.0, 2.3, 6.6, true);
    taper(batches.landmark, x, 6.6, bank, 3.4, 2.7, .85, .7, 2.1);
    taper(batches.accent, x, 8.7, bank, .85, .7, .1, .1, 1.5);
  }
  for (const side of [-1.1, 1.1]) {
    const railX = x + side;
    writeLine(batches.landmark, [railX, 1.15, z - 12], [railX, 1.15, z + 12]);
    writeLine(batches.landmark, [railX, 5.7, towers[0]], [railX, 5.7, towers[1]]);
    for (const bank of [-1, 1]) {
      const cable = Array.from({ length: 16 }, (_, i) => {
        const t = i / 15;
        return [railX, 1.22 + 4.2 * t * t, z + bank * (11 - 7 * t)];
      });
      trace(batches.river, cable);
      for (const support of cable.filter((_, i) => i % 3 === 0)) {
        writeLine(batches.facade, support, [support[0], 1.1, support[2]]);
      }
    }
  }
}

function buildLandmarks(batches, blocks) {
  towerBridge(batches, blocks);
  const bx = -32;
  const bz = river(bx) - 9;
  building(batches, blocks, bx, bz, 2.8, 3, 11.3, true);
  taper(batches.landmark, bx, 11.3, bz, 3.4, 3.4, 1.55, 1.55, 2.5);
  taper(batches.landmark, bx, 13.8, bz, 1.55, 1.55, .03, .03, 2.8);
  trace(batches.accent, circle(bx, 9.65, bz + 1.53, .98, 24, 'xy'), true);
  writeLine(batches.accent, [bx, 9.65, bz + 1.53], [bx + .27, 10.43, bz + 1.53]);
  writeLine(batches.accent, [bx, 9.65, bz + 1.53], [bx - .63, 9.36, bz + 1.53]);
  for (const dx of [-7.3, -3.8, 3.8]) building(batches, blocks, bx + dx, bz - .5, 3.6, 4.5, 2.6, true);

  const ex = -23;
  const ez = river(ex) + 7.5;
  const ey = 7.4;
  const wheel = circle(ex, ey, ez, 6.5, 62, 'xy');
  trace(batches.accent, wheel, true);
  trace(batches.landmark, circle(ex, ey, ez - .65, 6.27, 62, 'xy'), true);
  for (let i = 0; i < 62; i += 4) {
    const point = wheel[i];
    writeLine(batches.facade, [ex, ey, ez + .18], point);
    trace(batches.landmark, rect(point[0], point[1], point[2], .54, .74), true);
  }
  writeLine(batches.landmark, [ex - 4.7, ground, ez + 3.6], [ex, ey, ez]);
  writeLine(batches.landmark, [ex + 4.7, ground, ez + 3.6], [ex, ey, ez]);

  const sx = 11;
  const sz = river(sx) + 12;
  taper(batches.landmark, sx, ground, sz, 6.7, 5.8, .15, .22, 23);
  for (let y = 1.2; y < 22.9; y += .78) {
    const scale = 1 - y / 23;
    trace(batches.facade, rect(sx, y, sz, .15 + 6.55 * scale, .22 + 5.58 * scale), true);
  }

  const px = 6;
  const pz = -6.9;
  building(batches, blocks, px, pz, 9.2, 6.1, 2.9, true);
  building(batches, blocks, px, pz, 4.9, 4.7, 4.7, true);
  for (let i = 0; i < 6; i++) {
    const y = 4.7 + i * .61;
    const r = 2.37 * Math.cos(i * Math.PI / 12);
    trace(batches.landmark, circle(px, y, pz, r, 30), true);
  }
  for (const deg of [0, .55, 1.1, 1.65, 2.2, 2.75, 3.3, 3.85, 4.4, 4.95, 5.5]) {
    trace(batches.facade, Array.from({ length: 8 }, (_, i) => {
      const angle = i * Math.PI / 14;
      return [px + 2.37 * Math.cos(angle) * Math.cos(deg), 4.7 + 3.26 * Math.sin(angle), pz + 2.37 * Math.cos(angle) * Math.sin(deg)];
    }));
  }
  writeLine(batches.accent, [px, 7.9, pz], [px, 9.1, pz]);

  const tx = -39;
  const tz = -18.3;
  building(batches, blocks, tx, tz, 1.4, 1.4, 16.4, true);
  taper(batches.landmark, tx, 10.3, tz, 3.2, 3.2, 3.2, 3.2, 4.2);
  taper(batches.landmark, tx, 16.4, tz, 1.4, 1.4, 0, 0, 5.1);

  for (const [x, z, w, d, h] of [[51, 1, 4.8, 4.2, 16], [61, -3, 4.9, 3.9, 13.5], [55, -9, 4.1, 5.9, 11]]) {
    building(batches, blocks, x, z, w, d, h, true);
    if (h === 16) taper(batches.accent, x, h, z, w, d, .1, .1, 3.8);
  }
}

function cityGeometry() {
  const batches = Object.fromEntries(Object.keys(palette).map(key => [key, []]));
  const blocks = [];
  let seed = 312;
  const next = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let x = -95; x <= 95; x += 5) writeLine(batches.blueprint, [x, 0, -66], [x, 0, 67]);
  for (let z = -65; z <= 65; z += 5) writeLine(batches.blueprint, [-95, 0, z], [95, 0, z]);

  for (const offset of [-6.6, -5.6, 5.6, 6.6]) {
    const path = Array.from({ length: 198 }, (_, i) => [i - 97, ground, river(i - 97) + offset]);
    trace(batches.river, path);
  }
  for (let offset = -4.6; offset <= 4.7; offset += 1.8) {
    for (let x = -95; x < 97; x += 2.2) {
      if (next() > .36) writeLine(batches.reflection, [x, .09, river(x) + offset], [x + 1.15, .09, river(x + 1.15) + offset]);
    }
  }

  for (let x = -78; x < 83; x += 6) {
    for (let z = -51; z < 62; z += 6) {
      const px = x + (next() - .5) * 2.8;
      const pz = z + (next() - .5) * 2.8;
      const depth = Math.abs(pz - river(px));
      if (depth < 8.7 || next() < .13 || Math.hypot(px + 23, pz - river(-23) - 7.5) < 7.5) continue;
      if (Math.hypot(px - 22, depth) < 11 || Math.hypot(px - 11, pz - river(11) - 12) < 5.1) continue;
      if (Math.hypot(px - 54, pz + 1) < 9.5 || Math.hypot(px - 6, pz + 6.9) < 7.6) continue;
      const scale = 1 + .55 * Math.cos(px * .037) + .24 * Math.cos(pz * .053);
      const w = 1.45 + next() * 2.55;
      const d = 1.15 + next() * 2.7;
      const h = 1.12 + Math.pow(next(), 1.75) * 5.3 * scale;
      building(batches, blocks, px, pz, w, d, h);
      if (h > 6.6 && next() > .5) writeLine(batches.landmark, [px, h, pz], [px, h + 1.5, pz]);
    }
  }

  for (const direction of [-1, 1]) {
    for (const gap of [10, 13.6, 21, 29.5, 39]) {
      const road = Array.from({ length: 105 }, (_, i) => {
        const x = i * 1.7 - 86;
        return [x, .14, river(x) + direction * (gap + Math.sin(x * .139 + gap) * 1.5)];
      });
      trace(batches.road, road);
    }
  }

  buildLandmarks(batches, blocks);
  return { batches, blocks };
}

function lineObject(vertices, [color, opacity]) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  return new T.LineSegments(geometry, new T.LineBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: false }));
}

function curveThrough(coords, y) {
  return new T.CatmullRomCurve3(coords.map(([x, z]) => new T.Vector3(x, y, z)));
}

export function createCityScene(canvas, districts, markers, onFallback) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setClearColor(0x080b0f, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  const scene = new T.Scene();
  scene.fog = new T.Fog(0x080b0f, 91, 228);
  const camera = new T.PerspectiveCamera(43, 1, .1, 266);
  const { batches, blocks } = cityGeometry();
  const solids = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0x151519 }), blocks.length);
  const transform = new T.Object3D();
  for (const [index, [x, z, w, d, h]] of blocks.entries()) {
    transform.position.set(x, h / 2, z);
    transform.scale.set(w - .028, h, d - .028);
    transform.updateMatrix();
    solids.setMatrixAt(index, transform.matrix);
  }
  scene.add(solids);
  for (const [name, positions] of Object.entries(batches)) {
    if (positions.length) scene.add(lineObject(positions, palette[name]));
  }

  const route = curveThrough([[-72, -34], [-52, -23], [-35, -5], [-17, -29], [10, -32], [25, -18], [29, -10], [37, -2], [55, 5], [71, 12]], .28);
  const routeMarks = [];
  const routePoints = route.getPoints(195);
  for (let i = 1; i < routePoints.length; i++) {
    if (i % 4 !== 0) writeLine(routeMarks, routePoints[i - 1].toArray(), routePoints[i].toArray());
  }
  scene.add(lineObject(routeMarks, [0x75d4df, .78]));
  const pulses = [];
  const pulseGeo = new T.IcosahedronGeometry(.34, 0);
  const pulseColor = new T.MeshBasicMaterial({ color: 0xc6f4f6, fog: false });
  for (let i = 0; i < 5; i++) {
    const pulse = new T.Mesh(pulseGeo, pulseColor);
    scene.add(pulse);
    pulses.push(pulse);
  }

  const stationFrames = new Map();
  for (const { id, position } of districts) {
    const [x, z] = position;
    const vertices = [];
    trace(vertices, circle(x, .18, z, 4.1, 36), true);
    trace(vertices, circle(x, .18, z, 5.4, 36), true);
    trace(vertices, circle(x, 2.2, z, 2.05, 20), true);
    trace(vertices, circle(x, 8.1, z, .88, 14), true);
    writeLine(vertices, [x, .19, z], [x, 8.1, z]);
    for (const [j, coord] of circle(x, .19, z, 4.1, 12).entries()) {
      if (j % 3 === 0) writeLine(vertices, coord, [x, 8.1, z]);
    }
    const frame = lineObject(vertices, [0xdcb17c, .64]);
    frame.material.depthTest = false;
    scene.add(frame);
    stationFrames.set(id, frame);
  }

  const corner = new T.Vector3();
  const target = new T.Vector3(0, 2.2, 0);
  const desired = target.clone();
  const position = new T.Vector3();
  const focus = new T.Vector3();
  let angle = .19;
  let aim = angle;
  let zoom = 1.0;
  let targetZoom = zoom;
  let width = 0;
  let height = 0;
  let last = 0;
  let frame = 0;
  let active = true;
  let lost = false;
  let pointer = null;
  let counts = {};
  let selected = 'all';

  function projection() {
    const ratio = width / height;
    const margin = width < 570 ? .19 : .13;
    for (const district of districts) {
      corner.set(district.position[0], 8.7, district.position[1]).project(camera);
      const x = (corner.x + 1) * .5;
      const y = (1 - corner.y) * .5;
      const marker = markers.get(district.id);
      let bounds = corner.z < 1 && x > margin - .13 && x < 1.13 - margin && y > .13 && y < .89;
      if (district.id === selected) bounds = true;
      marker.hidden = !bounds;
      if (bounds) {
        marker.style.left = Math.round(T.MathUtils.clamp(x, margin, 1 - margin) * width) + 'px';
        marker.style.top = Math.round(T.MathUtils.clamp(y, .18, .8) * height) + 'px';
      }
      if (ratio < .95 && selected !== 'all' && district.id !== selected) marker.hidden = true;
    }
  }

  function render(time) {
    if (width < 1 || height < 1) return;
    const reduce = reducedMotion.matches;
    const delta = Math.min(Math.max((time - last) / 1000, .011), .06);
    last = time;
    const damping = reduce ? 1 : 1 - Math.exp(-delta * 4.5);
    angle = T.MathUtils.lerp(angle, aim, damping);
    zoom = T.MathUtils.lerp(zoom, targetZoom, damping);
    target.lerp(desired, damping);
    const portrait = width / height < 1.1;
    const distance = zoom * (portrait ? 136 : 106);
    position.set(Math.sin(angle) * distance, distance * (portrait ? .87 : .65), Math.cos(angle) * distance);
    focus.copy(target).add(position);
    camera.position.copy(focus);
    camera.lookAt(target);
    camera.updateMatrixWorld();

    for (const [i, pulse] of pulses.entries()) {
      pulse.visible = !reduce;
      if (!reduce) pulse.position.copy(route.getPointAt((time * .000059 + i / pulses.length) % 1));
    }
    for (const [id, station] of stationFrames) {
      const match = counts[id] > 0;
      const current = selected === id;
      station.material.opacity = current ? .99 : match ? .67 + (reduce ? 0 : Math.sin(time * .0025) * .11) : .24;
      station.material.color.set(current ? 0xa8f2f5 : match ? 0xf7c98e : 0x688489);
    }
    projection();
    renderer.render(scene, camera);
  }

  function loop(time) {
    frame = 0;
    if (!active || lost || document.hidden || reducedMotion.matches) return;
    render(time);
    frame = requestAnimationFrame(loop);
  }

  function schedule() {
    if (lost || document.hidden || !active) return;
    if (reducedMotion.matches) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      render(performance.now());
    } else if (!frame) frame = requestAnimationFrame(loop);
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (width < 1 || height < 1) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render(performance.now());
  }

  const sizeObserver = new ResizeObserver(resize);
  const viewObserver = new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    if (active) schedule();
  }, { rootMargin: '60px' });
  sizeObserver.observe(canvas);
  viewObserver.observe(canvas);

  canvas.addEventListener('pointerdown', event => {
    if (reducedMotion.matches || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, angle: aim };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (pointer?.id !== event.pointerId) return;
    aim = T.MathUtils.clamp(pointer.angle + (event.clientX - pointer.x) * .009, -.96, 1.13);
    schedule();
  });
  canvas.addEventListener('lostpointercapture', () => { pointer = null; });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    onFallback();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    canvas.parentNode.dataset.webgl = 'ready';
    resize();
    schedule();
  });

  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', schedule);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    sizeObserver.disconnect();
    viewObserver.disconnect();
    document.removeEventListener('visibilitychange', schedule);
    reducedMotion.removeEventListener('change', schedule);
    if (frame) cancelAnimationFrame(frame);
    const disposed = new Set();
    scene.traverse(object => {
      for (const resource of [object.geometry, object.material]) {
        if (!resource || disposed.has(resource)) continue;
        disposed.add(resource);
        resource.dispose();
      }
    });
    solids.dispose();
    renderer.dispose();
  }, { once: true });

  resize();
  schedule();
  return {
    focus(point) {
      if (point) {
        desired.set(point[0] * .87, 3, point[1] * .86);
        targetZoom = .63;
        aim = .19 + point[0] * .003;
      } else {
        desired.set(0, 2.2, 0);
        targetZoom = 1;
        aim = .19;
      }
      schedule();
    },
    setActivity(nextCounts, nextSelected) {
      counts = nextCounts;
      selected = nextSelected;
      schedule();
    }
  };
}

