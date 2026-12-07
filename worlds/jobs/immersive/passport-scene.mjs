import * as THREE from '../rail/vendor/three@0.160.0/build/three.module.js';

const GOLD = 0xe7bb82;
const CYAN = 0x94e8ff;
const TAU = Math.PI * 2;
const OFFSET = Math.PI * 4 / 9;
const point = (x, y, z = 0) => [x, y, z];
const smoothAngle = (angle, target) => angle + Math.atan2(Math.sin(target - angle), Math.cos(target - angle));

function path(segments, vertices, closed = false) {
  for (let index = 1; index < vertices.length; index++) segments.push(...vertices[index - 1], ...vertices[index]);
  if (closed && vertices.length) segments.push(...vertices.at(-1), ...vertices[0]);
}

function ring(radius, height, steps = 96, start = 0, length = TAU) {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const angle = start + index / steps * length;
    return point(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
  });
}

function strokes(vertices, color, opacity) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
}

function points(vertices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    color: 0xdbeeea, size: .027, opacity: .63, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
}

function chamfer(width, height, cut = .2, y = 0, z = 0) {
  const w = width / 2;
  const h = height / 2;
  return [point(-w + cut, h + y, z), point(w - cut, h + y, z), point(w, h - cut + y, z),
    point(w, -h + cut + y, z), point(w - cut, -h + y, z), point(-w + cut, -h + y, z),
    point(-w, -h + cut + y, z), point(-w, h - cut + y, z)];
}

function projector() {
  const group = new THREE.Group();
  const low = [];
  const amber = [];
  const blue = [];
  const stars = [];
  for (let i = 0; i < 29; i++) {
    const offset = i - 14;
    path(low, [point(offset, -1.88, -13), point(offset, -1.88, 13)]);
    path(low, [point(-14, -1.88, offset), point(14, -1.88, offset)]);
  }
  for (const [radius, level] of [[5.75,-1.82], [5.57,-1.82], [5.35,-1.82], [4.15,-1.82], [4.03,-1.64], [3.2,-1.7], [2.84,-1.69], [1.55,-1.63], [.98,-1.60]]) {
    path(amber, ring(radius, level));
  }
  for (let i = 0; i < 96; i++) {
    const angle = i * TAU / 96;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const out = i % 8 === 0 ? 5.51 : 5.43;
    const inRadius = i % 4 === 0 ? 4.21 : 5.24;
    path(i % 8 === 0 ? blue : amber, [point(c * out, -1.80, s * out), point(c * inRadius, -1.80, s * inRadius)]);
  }
  const structures = new THREE.Group();
  for (let index = 0; index < 12; index++) {
    const angle = index * TAU / 12 + Math.PI / 12;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    path(amber, [point(c * 5.57, -1.77, s * 5.57), point(c * 6.15, -1.38, s * 6.15),
      point(c * 6.44, -1.38, s * 6.44)]);
    path(blue, [point(c * 3.88, -1.62, s * 3.88), point(c * 4.03, -1.80, s * 4.03)]);
    stars.push(...point(c * 5.59, -1.74, s * 5.59));
    const strip = ring(3.35, -1.62, 12, angle, .41);
    path(blue, strip);
    const base = new THREE.Group();
    const rail = ring(5.95, -1.79, 8, -.1, .2);
    path(low, rail.map(([x, y, z]) => [x * c - z * s, y, x * s + z * c]));
    if (index % 2 || index === 2) continue;
    const column = [];
    for (const y of [-1.82, -.72, .62, 2.30, 3.52]) {
      path(column, [point(-.24,y,.17), point(.24,y,.17), point(.24,y,-.17), point(-.24,y,-.17)], true);
    }
    for (const x of [-.24,.24]) for (const z of [-.17,.17]) path(column, [point(x,-1.82,z), point(x,3.52,z)]);
    path(column, [point(-.24,-1.82,.17), point(.24,-.72,.17), point(-.24,.62,.17),
      point(.24,2.3,.17), point(-.24,3.52,.17)]);
    base.position.set(c * 7.2, 0, s * 7.2);
    base.rotation.y = -angle;
    base.add(strokes(column, GOLD, .24));
    structures.add(base);
  }
  for (let i = 0; i < 220; i++) {
    const a = i * 2.399963;
    const radius = 1.5 + 8.7 * ((i * 89) % 223) / 223;
    const y = -1.43 + 6 * ((i * 137) % 227) / 227;
    stars.push(...point(Math.cos(a) * radius, y, Math.sin(a) * radius));
  }
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 10.5), makeGlow());
  wash.rotation.x = -Math.PI / 2;
  wash.position.y = -1.78;
  wash.material.uniforms.intensity.value = .55;
  group.add(wash, strokes(low, 0x778382, .14), strokes(amber, GOLD, .48), strokes(blue, CYAN, .65), points(stars), structures);
  return group;
}

function atmosphere() {
  const planes = [];
  const amber = [];
  for (let index = 0; index < 7; index++) {
    const start = index * TAU / 7;
    path(index % 3 === 0 ? amber : planes, ring(4.5, .28, 22, start, .62));
    path(planes, ring(4.38, .24, 22, start + .07, .45));
    path(amber, ring(4.8, 2.25, 21, start + .12, .39));
    path(amber, ring(5.06, 2.31, 21, start + .16, .34));
  }
  const group = new THREE.Group();
  group.add(strokes(planes, CYAN, .24), strokes(amber, GOLD, .18));
  group.rotation.x = -.24;
  group.rotation.z = .12;
  return group;
}

function makeGlow() {
  const material = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(CYAN) }, intensity: { value: .22 } },
    vertexShader: 'varying vec2 at; void main(){ at=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 at; uniform vec3 tint; uniform float intensity; void main(){ vec2 p=at*2.0-1.0; vec2 q=p*vec2(1.0,0.48); float soft=pow(max(0.0,1.0-length(p)),2.2); float arc=max(0.0,1.0-length(q)*1.4); gl_FragColor=vec4(tint,soft*arc*intensity); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  return material;
}

function artwork(style) {
  const fine = [];
  const accent = [];
  const y = .23;
  if (style === 0) {
    for (let index = 0; index < 11; index++) {
      const h = y - .61 + .12 * index;
      path(index % 3 === 0 ? accent : fine, [point(-.66,h), point(.66,h)]);
    }
    for (let index = 0; index < 6; index++) {
      const x = -.58 + index * .23;
      path(fine, [point(x,y-.62), point(x,y+.62)]);
    }
    const envelope = [];
    for (let n = 0; n < 65; n++) {
      const p = n / 64 * 2 - 1;
      const height = Math.sin(n * 1.71) * Math.cos(n * .21) * (.39 + .22 * Math.cos(p * 2.2));
      envelope.push(point(p * .65, y + height, .06));
    }
    path(accent, envelope);
  } else if (style === 1) {
    for (let index = 0; index < 11; index++) {
      const size = .12 + index * .055;
      const vertices = Array.from({ length: 6 }, (_, side) => {
        const theta = side * TAU / 6 + index * .071;
        return point(Math.cos(theta) * size, y + Math.sin(theta) * size, .012 * index);
      });
      path(index % 3 === 0 ? accent : fine, vertices, true);
    }
    path(accent, [point(-.73,y,0), point(.73,y,0)]);
  } else if (style === 2) {
    for (let index = 0; index < 10; index++) {
      const cross = -.63 + index * .14;
      path(fine, [point(-.64,y + cross), point(.65,y + cross)]);
      path(fine, [point(cross,y-.63), point(cross,y+.63)]);
    }
    for (let index = 0; index < 5; index++) {
      const x = -.54 + index * .25;
      const b = Math.cos(index * 1.8) * .21;
      path(accent, [point(x,y-.55,.06), point(x,y+b,.06), point(x+.17,y+b,.06),
        point(x+.17,y-.55,.06)], true);
    }
  } else if (style === 3) {
    const vertices = [];
    for (let index = 0; index < 99; index++) {
      const a = index / 98 * TAU * 3;
      const r = .04 + index / 98 * .62;
      vertices.push(point(Math.cos(a) * r, y + Math.sin(a) * r, .052));
    }
    path(accent, vertices);
    path(fine, [point(-.7,y), point(.7,y)]);
    path(fine, [point(0,y-.7), point(0,y+.7)]);
  } else {
    for (let index = 0; index < 9; index++) {
      const distance = -.6 + .15 * index;
      const height = .14 + .43 * Math.abs(Math.sin(index * .79));
      path(index % 2 ? fine : accent, [point(distance,y-height,.05), point(distance,y+height,.05)]);
      path(fine, [point(-.64,y+distance), point(.64,y+distance)]);
    }
    path(accent, [point(-.71,y), point(.71,y)]);
  }
  return { fine, accent };
}

function tile(style, slot, accepted) {
  const group = new THREE.Group();
  const amber = [];
  const blue = [];
  const fine = [];
  const profile = chamfer(2.01, 2.7);
  const back = profile.map(([x,y]) => [x,y,-.17]);
  path(amber, profile, true);
  path(amber, back, true);
  path(blue, chamfer(1.77, 2.44, .16, 0, .016), true);
  for (let index = 0; index < profile.length; index++) path(amber, [profile[index], back[index]]);
  for (const level of [1.05,.98,-.66,-.79,-1.15]) path(fine, [point(-.70,level,.04), point(.70,level,.04)]);
  for (let bar = 0; bar < 14; bar++) {
    const x = -.68 + bar * .065;
    const width = bar % 3 === 0 ? .015 : .025;
    const offset = .014 * (bar % 4);
    path(blue, [point(x,-1.04,.06), point(x,-.86 + offset,.06)]);
    path(blue, [point(x+width,-1.04,.06), point(x+width,-.86 + offset,.06)]);
  }
  for (const y of [-1.11,-.92,.9,1.12]) {
    path(accepted ? blue : amber, [point(.53,y,.04), point(.72,y,.04)]);
  }
  if (accepted) path(blue, [point(.53,.92,.05), point(.61,.84,.05), point(.74,1.00,.05)]);
  else path(amber, [point(.53,.92,.05), point(.72,.92,.05)]);
  const sketch = artwork(style);
  blue.push(...sketch.accent);
  fine.push(...sketch.fine);
  const panelGeometry = new THREE.ShapeGeometry(new THREE.Shape(profile.map(([x,y]) => new THREE.Vector2(x,y))));
  const panel = new THREE.Mesh(panelGeometry, new THREE.MeshBasicMaterial({
    color: 0x12323b, transparent: true, opacity: .61, side: THREE.DoubleSide, depthWrite: false,
  }));
  panel.position.z = -.08;
  panel.userData.slot = slot;
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.2), makeGlow());
  halo.position.z = -.19;
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.76, .072), new THREE.MeshBasicMaterial({
    color: 0x8cedfa, transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  }));
  beam.position.z = .065;
  const edges = strokes(amber, GOLD, .7);
  const design = strokes(blue, CYAN, .94);
  const grid = strokes(fine, CYAN, .28);
  group.add(halo, panel, edges, design, grid, beam);
  return { group, panel, edges, design, grid, halo, beam };
}

function dispose(root) {
  root.traverse(item => {
    item.geometry?.dispose();
    item.material?.dispose();
  });
}

export function openExhibit(stage, canvas, onSelect, onOrbitMode) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.55));
  renderer.setClearColor(0x080c0e, 0);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x101924, .034);
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 58);
  const controls = new AbortController();
  const events = { signal: controls.signal };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const building = projector();
  const hoops = atmosphere();
  const cases = new THREE.Group();
  scene.add(building, hoops, cases);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let cards = [];
  let selected = 0;
  let windowKey = '';
  let orbit = 0;
  let target = 0;
  let looking = .1;
  let frame = 0;
  let moving = false;
  let visible = true;
  let pointerStart;
  let lost = false;
  stage.dataset.webgl = 'ready';

  function canDraw() {
    return visible && !document.hidden && !lost;
  }

  function draw(time = 0) {
    if (!canDraw()) return;
    const fraction = motion.matches ? 1 : .087;
    if (moving && !motion.matches && !pointerStart) target += .0025;
    orbit += (target - orbit) * fraction;
    const mobile = camera.aspect < 1.08;
    const yaw = mobile ? .14 : .23;
    const radius = mobile ? 14.8 : 13.5;
    cases.rotation.y = orbit;
    hoops.rotation.y = motion.matches ? .17 : time * .00016 + orbit * .18;
    hoops.rotation.z = motion.matches ? .12 : .12 + .08 * Math.sin(time * .00044);
    camera.position.set(Math.sin(yaw + looking * .08) * radius, mobile ? 4.85 : 4.1, Math.cos(yaw) * radius);
    camera.lookAt(0, .13, 0);
    cards.forEach((card, slot) => {
      const active = slot === selected;
      const phase = time * .0018 + slot * .81;
      const size = active ? 1.29 : .89;
      card.group.scale.setScalar(THREE.MathUtils.lerp(card.group.scale.x, size, fraction));
      card.group.position.y = (active ? .96 : .69) + (motion.matches ? 0 : .1 * Math.sin(phase));
      card.group.rotation.z = active ? -.053 : -.105;
      card.edges.material.opacity = active ? .94 : .47;
      card.design.material.opacity = active ? .93 : .43;
      card.grid.material.opacity = active ? .43 : .14;
      card.halo.material.uniforms.intensity.value = active ? .52 : .13;
      card.beam.position.y = motion.matches ? .19 : 1.05 - ((time * .00055 + slot * .32) % 1) * 2.1;
      card.beam.material.opacity = active ? .61 : .12;
    });
    renderer.render(scene, camera);
  }

  function animate(time) {
    frame = 0;
    draw(time);
    if (canDraw() && !motion.matches) frame = requestAnimationFrame(animate);
  }

  function schedule() {
    if (!canDraw()) return;
    if (motion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      draw();
    } else if (!frame) frame = requestAnimationFrame(animate);
  }

  function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    schedule();
  }

  function spin(active) {
    moving = Boolean(active) && !motion.matches;
    onOrbitMode(moving);
    schedule();
  }

  function select(entries, slot) {
    const key = entries.map(record => record.index).join(',');
    if (windowKey !== key) {
      windowKey = key;
      cards.forEach(record => dispose(record.group));
      cases.clear();
      cards = entries.map(({ index, verified }, local) => {
        const card = tile(index % 5, local, verified);
        const angle = local * OFFSET;
        card.group.position.set(Math.sin(angle) * 3.42, .72, Math.cos(angle) * 3.42);
        card.group.rotation.y = angle;
        card.group.scale.setScalar(local === slot ? 1.29 : .89);
        cases.add(card.group);
        return card;
      });
    }
    selected = slot;
    target = smoothAngle(target, -slot * OFFSET + .08);
    schedule();
  }

  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(cards.map(card => card.panel), false)[0]?.object.userData.slot;
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    pointerStart = { id: event.pointerId, x: event.clientX, y: event.clientY, last: event.clientX, rotated: false };
    canvas.setPointerCapture(event.pointerId);
  }, events);
  canvas.addEventListener('pointermove', event => {
    if (pointerStart?.id === event.pointerId) {
      if (!pointerStart.rotated && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) >= 5) {
        pointerStart.rotated = true;
        canvas.dataset.dragging = 'true';
        canvas.style.cursor = '';
        spin(false);
      }
      if (pointerStart.rotated) {
        target += (event.clientX - pointerStart.last) * .0086;
        schedule();
      }
      pointerStart.last = event.clientX;
    } else if (event.pointerType === 'mouse') {
      looking = (event.offsetX / Math.max(1, canvas.clientWidth) - .5) * 1.75;
      canvas.style.cursor = pick(event) === undefined ? '' : 'pointer';
    }
  }, events);
  canvas.addEventListener('pointerup', event => {
    if (pointerStart?.id !== event.pointerId) return;
    if (!pointerStart.rotated) {
      const slot = pick(event);
      if (slot !== undefined) {
        spin(false);
        onSelect(slot);
      }
    }
    pointerStart = undefined;
    delete canvas.dataset.dragging;
  }, events);
  canvas.addEventListener('lostpointercapture', () => {
    pointerStart = undefined;
    delete canvas.dataset.dragging;
  }, events);
  canvas.addEventListener('pointerleave', () => {
    looking = .1;
    canvas.style.cursor = '';
  }, events);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    delete stage.dataset.webgl;
    onOrbitMode(false, true);
  }, events);
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    stage.dataset.webgl = 'ready';
    moving = false;
    onOrbitMode(false, false);
    schedule();
  }, events);
  motion.addEventListener('change', () => { spin(false); schedule(); }, events);
  document.addEventListener('visibilitychange', schedule, events);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  intersection.observe(stage);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    controls.abort();
    resizeObserver.disconnect();
    intersection.disconnect();
    cancelAnimationFrame(frame);
    dispose(scene);
    renderer.dispose();
  }, events);
  resize();

  return {
    select,
    spin,
    reset() {
      spin(false);
      looking = .1;
      target = smoothAngle(target, -selected * OFFSET + .08);
      schedule();
    },
  };
}
