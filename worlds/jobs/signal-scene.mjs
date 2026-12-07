import * as T from './rail/vendor/three@0.160.0/build/three.module.js';

const names = ['CANDIDATE', 'EMPLOYER', 'FINANCE'];
const colours = ['#ffca8c', '#8bd6ff', '#bce8ac'];
const tau = Math.PI * 2;
const v = (x, y, z) => new T.Vector3(x, y, z);

function line(parent, vertices, color, opacity) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  const material = new T.LineBasicMaterial({ color, opacity, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const drawable = new T.LineSegments(geometry, material);
  parent.add(drawable);
  return drawable;
}

function seg(data, ax, ay, az, bx, by, bz) {
  data.push(ax, ay, az, bx, by, bz);
}

function box(data, x, y, z, w, h, d) {
  const base = [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
  for (let i = 0; i < 4; i++) {
    const [a, b] = base[i], [c, e] = base[(i + 1) % 4];
    seg(data, a, y, b, c, y, e);
    seg(data, a, y + h, b, c, y + h, e);
    seg(data, a, y, b, a, y + h, b);
  }
}

function railway(scene) {
  const sleepers = [];
  const ground = [];
  const structures = [];
  const windows = [];
  const frame = [];
  for (let x = -47; x <= 47; x += 4) seg(ground, x, -.18, -24, x, -.18, 24);
  for (let z = -24; z <= 24; z += 4) seg(ground, -47, -.18, z, 47, -.18, z);
  box(frame, -47, -.45, -24, 94, .38, 48);

  let seed = 15439;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  for (const edge of [-22, 17]) {
    for (let x = -43; x < 45; x += 2.7 + random() * 1.7) {
      const z = edge + random() * 2.6;
      const height = 1 + random() ** 2.5 * 8.0;
      const width = 1.3 + random() * 1.3;
      const depth = 1.1 + random() * 1.4;
      box(structures, x, 0, z, width, height, depth);
      for (let f = 1; f <= height - .3; f += .76) {
        if (random() > .57) seg(windows, x + .25, f, z + depth + .013, x + width - .24, f, z + depth + .013);
      }
    }
  }

  // Three independent services branch from the switching deck.
  const tracks = [-11, 0, 11].map((z, index) => {
    const rail = [];
    const points = [];
    const end = z * 1.22;
    for (let i = 0; i <= 100; i++) {
      const x = -47 + i * .94;
      const pull = T.MathUtils.smoothstep(x, -14, 23);
      const y = .35 + T.MathUtils.smoothstep(x, 6, 24) * (4.2 + index * 1.25);
      const lineZ = T.MathUtils.lerp(z * .45, end, pull);
      points.push(v(x, y, lineZ));
      if (i > 0) {
        const previous = points[i - 1];
        for (const railShift of [-.52, .52]) seg(rail, previous.x, previous.y, previous.z + railShift, x, y, lineZ + railShift);
      }
      if (i % 2 === 0) seg(sleepers, x, y - .06, lineZ - .96, x, y - .06, lineZ + .96);
      if (i % 15 === 0 && x > 12) {
        box(structures, x, 0, lineZ - .64, .38, y, 1.28);
        seg(structures, x, .15, lineZ - .6, x + 3.5, y, lineZ - .6);
      }
    }
    const marker = v(31, 7.6 + index * 1.4, end);
    const signStructure = [];
    box(signStructure, 29.4, 0, end - .8, 2.6, marker.y, 1.6);
    box(signStructure, 28.9, marker.y, end - 1.06, 4.05, .22, 2.12);
    const baseSignal = line(scene, signStructure, colours[index], .65).material;
    return { marker, curve: new T.CatmullRomCurve3(points, false, 'centripetal'), rail: line(scene, rail, colours[index], .5).material, baseSignal };
  });

  line(scene, ground, '#476478', .32);
  line(scene, frame, '#7da0b1', .57);
  line(scene, sleepers, '#b5c8cf', .25);
  line(scene, structures, '#5a7d94', .59);
  line(scene, windows, '#ebbb89', .46);
  return tracks;
}

function switchTower(scene) {
  const cage = [];
  const light = [];
  const clock = [];
  const upper = [];
  box(cage, -11, 0, -9, 22, 1.2, 18);
  box(cage, -9, 1.2, -7.7, 18, 11.6, 15.4);
  box(upper, -10.5, 13.6, -8.6, 21, .45, 17.2);
  box(upper, -7.3, 15.7, -6.2, 14.6, 1.7, 12.4);
  box(upper, -6, 19.3, -5, 12, .6, 10);
  for (const [width, depth, height] of [[9.5, 8.1, 3.1], [9.5, 8.1, 6.3], [9.5, 8.1, 9.5], [9.5, 8.1, 12.8]]) {
    box(cage, -width, height, -depth, width * 2, .12, depth * 2);
    for (let x = -width; x < width; x += 1.18) {
      seg(light, x + .12, height + .82, depth + .015, x + .73, height + .82, depth + .015);
    }
    for (let z = -depth; z < depth; z += 1.16) {
      seg(light, width + .015, height + .82, z + .15, width + .015, height + .82, z + .80);
    }
  }
  for (const y of [1.3, 5.0, 8.6]) {
    for (const x of [-8.9, -4.3, .3, 4.7]) {
      seg(cage, x, y, 7.72, x + 4.3, y + 3.65, 7.72);
      seg(cage, x + 4.3, y, 7.72, x, y + 3.65, 7.72);
    }
  }
  for (let x = -9; x <= 9; x += 1.5) {
    seg(upper, x, 13.23, -8.6, x, 14.05, 8.6);
    seg(cage, x, 12.85, 7.6, x * .78, 15.7, 6.3);
  }
  for (const radius of [5.85, 6.15, 6.7]) {
    for (let i = 0; i < 90; i++) {
      const a = tau * i / 90;
      const b = tau * (i + 1) / 90;
      seg(clock, Math.cos(a) * radius, 18.6, Math.sin(a) * radius, Math.cos(b) * radius, 18.6, Math.sin(b) * radius);
    }
  }
  for (let i = 0; i < 56; i++) {
    const a = tau * i / 56;
    const start = i % 7 === 0 ? 5.48 : 5.67;
    seg(clock, Math.cos(a) * start, 18.59, Math.sin(a) * start, Math.cos(a) * 5.96, 18.59, Math.sin(a) * 5.96);
  }
  for (const [x, z, height] of [[-6, -5, 24], [6, 5, 22], [5, -4, 22]]) {
    seg(upper, x, 16.4, z, x, height, z);
    seg(clock, x - .38, height, z, x + .38, height, z);
    seg(clock, x, height, z - .38, x, height, z + .38);
  }
  line(scene, cage, '#809eb2', .61);
  line(scene, light, '#ffc995', .68);
  line(scene, upper, '#99bad0', .67);
  const orbit = new T.Group();
  scene.add(orbit);
  line(orbit, clock, '#ffce98', .66);
  const dial = [];
  for (let index = 0; index < 4; index++) {
    const a = tau * index / 4;
    seg(dial, Math.cos(a) * 1.9, 18.6, Math.sin(a) * 1.9, Math.cos(a) * 5.4, 18.6, Math.sin(a) * 5.4);
  }
  line(orbit, dial, '#eac79e', .87);
  return orbit;
}

function pointTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(24, 24, 0, 24, 24, 23);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(.15, '#ffffffdc');
  gradient.addColorStop(.32, '#ffffff49');
  gradient.addColorStop(1, '#ffffff00');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 48, 48);
  return new T.CanvasTexture(canvas);
}

function labelSprite(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 60;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b151e';
  ctx.fillRect(5, 4, 270, 52);
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  ctx.strokeRect(5, 4, 270, 52);
  ctx.fillStyle = color;
  ctx.font = '24px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 140, 30);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
}

export function mountSignalScene(frame, onSelect, initial = 0) {
  const canvas = frame.querySelector('canvas');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  const scene = new T.Scene();
  scene.fog = new T.FogExp2('#080b10', .0064);
  const camera = new T.PerspectiveCamera(35, 1, .15, 380);
  const orbit = switchTower(scene);
  const sceneTracks = railway(scene);
  const glow = pointTexture();
  const pointer = new T.Vector3();
  sceneTracks.forEach((track, index) => {
    track.sign = labelSprite(names[index], colours[index]);
    track.sign.position.copy(track.marker).add(v(0, 1.55, 0));
    track.sign.scale.set(10, 2.16, 1);
    scene.add(track.sign);
    track.pulse = new T.Sprite(new T.SpriteMaterial({ map: glow, color: colours[index], transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    track.pulse.scale.set(6.8, 6.8, 1);
    scene.add(track.pulse);
    track.tail = line(scene, new Float32Array(30 * 6), colours[index], .9);
    track.tail.frustumCulled = false;
  });

  const events = new AbortController();
  const { signal } = events;
  const target = v(0, 5, 0);
  const a = v(), b = v();
  let active = initial;
  let frameId;
  let visible = true;
  let last = 0;
  let elapsed = 0;
  let cameraShift = 0;

  function resize() {
    const { clientWidth: width, clientHeight: height } = frame;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, width < 600 ? 1.25 : 1.6));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function draw(time) {
    if (!visible || document.hidden) {
      frameId = 0;
      last = 0;
      return;
    }
    const dt = last ? Math.min(.05, (time - last) / 1000) : .016;
    last = time;
    elapsed += dt;
    const drift = .15 * Math.sin(elapsed * .24);
    cameraShift = T.MathUtils.lerp(cameraShift, (active - 1) * 3.65, 1 - Math.exp(-2.3 * dt));
    const range = Math.max(1, 1.46 / camera.aspect);
    camera.position.set((53 + drift * 13) * range, 51 * range, (65 + drift * 6 + cameraShift) * range);
    target.z = cameraShift * .64;
    camera.lookAt(target);
    orbit.rotation.y = elapsed * .14;
    sceneTracks.forEach((track, index) => {
      const highlighted = active === index;
      const head = (elapsed * (.086 + .011 * index) + .37 + .25 * index) % 1;
      track.curve.getPointAt(head, track.pulse.position);
      track.pulse.position.y += .5;
      track.pulse.material.opacity = highlighted ? .9 : .50;
      track.rail.opacity = T.MathUtils.lerp(track.rail.opacity, highlighted ? .94 : .40, .085);
      track.baseSignal.opacity = track.rail.opacity;
      track.sign.material.opacity = highlighted ? 1 : .66;
      track.tail.material.opacity = highlighted ? .89 : .35;
      const tailPosition = track.tail.geometry.attributes.position;
      for (let i = 0; i < 30; i++) {
        const u = head - i * .0035;
        if (u <= .004) {
          tailPosition.setXYZ(2 * i, -47, .05, 0);
          tailPosition.setXYZ(2 * i + 1, -47, .05, 0);
        } else {
          track.curve.getPointAt(u, a);
          track.curve.getPointAt(u - .0035, b);
          tailPosition.setXYZ(2 * i, a.x, a.y + .34, a.z);
          tailPosition.setXYZ(2 * i + 1, b.x, b.y + .34, b.z);
        }
      }
      tailPosition.needsUpdate = true;
    });
    renderer.render(scene, camera);
    frameId = requestAnimationFrame(draw);
  }

  function resume() {
    if (!frameId && visible && !document.hidden) frameId = requestAnimationFrame(draw);
  }

  function nearest(event) {
    let distance = 39;
    let best = -1;
    const rect = canvas.getBoundingClientRect();
    sceneTracks.forEach(({ sign }, index) => {
      pointer.copy(sign.position).project(camera);
      if (pointer.z <= -1 || pointer.z >= 1) return;
      const x = rect.x + (pointer.x + 1) * rect.width * .5;
      const y = rect.y + (1 - pointer.y) * rect.height * .5;
      const d = Math.hypot(x - event.clientX, y - event.clientY);
      if (d < distance) { best = index; distance = d; }
    });
    return best;
  }

  canvas.addEventListener('pointermove', event => { canvas.style.cursor = nearest(event) >= 0 ? 'pointer' : ''; }, { signal });
  canvas.addEventListener('click', event => {
    const index = nearest(event);
    if (index >= 0) onSelect(index);
  }, { signal });
  const view = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; resume(); });
  view.observe(frame);
  const size = new ResizeObserver(resize);
  size.observe(frame);
  document.addEventListener('visibilitychange', resume, { signal });

  function dispose() {
    visible = false;
    cancelAnimationFrame(frameId);
    events.abort();
    view.disconnect();
    size.disconnect();
    const textures = new Set();
    scene.traverse(object => {
      object.geometry?.dispose();
      if (object.material?.map) textures.add(object.material.map);
      object.material?.dispose();
    });
    for (const texture of textures) texture.dispose();
    renderer.dispose();
    delete frame.dataset.rendering;
  }

  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); dispose(); }, { signal });
  addEventListener('pagehide', event => { if (!event.persisted) dispose(); }, { signal });
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  preference.addEventListener('change', event => { if (event.matches) dispose(); }, { signal });

  frame.dataset.rendering = 'live';
  resize();
  resume();
  return index => { active = index; };
}
