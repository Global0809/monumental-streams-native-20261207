import * as T from "../rail/vendor/three@0.160.0/build/three.module.js";

const hullColor = 0x10262a;
const brass = 0xf1bd79;
const cyan = 0x9cfbff;
const steel = 0x45636d;
const stationNames = ["DRAFT", "SUBMITTED", "IN REVIEW", "INTERVIEW", "OFFER", "HIRED", "CLOSED"];
const step = 20;
const stationZ = index => -index * step;

function segment(list, x, y, z, x2, y2, z2) {
  list.push(x, y, z, x2, y2, z2);
}

function chain(list, points, closed = false) {
  for (let i = 1; i < points.length; i++) segment(list, ...points[i - 1], ...points[i]);
  if (closed) segment(list, ...points.at(-1), ...points[0]);
}

function outline(group, vertices, color, opacity = 1) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  const material = new T.LineBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: false });
  const object = new T.LineSegments(geometry, material);
  group.add(object);
  return object;
}

function box(list, x, y, z, w, h, d) {
  const lo = [[x,y,z], [x + w,y,z], [x + w,y,z + d], [x,y,z + d]];
  const hi = lo.map(([a,b,c]) => [a,b + h,c]);
  chain(list, lo, true);
  chain(list, hi, true);
  for (let index = 0; index < lo.length; index++) segment(list, ...lo[index], ...hi[index]);
}

function softTexture() {
  const image = document.createElement("canvas");
  image.width = image.height = 128;
  const ctx = image.getContext("2d");
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(.11, "rgba(255,255,255,.55)");
  gradient.addColorStop(.30, "rgba(255,255,255,.19)");
  gradient.addColorStop(.65, "rgba(255,255,255,.045)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(image);
}

function glow(group, map, color, opacity, position, width, height = width) {
  const sprite = new T.Sprite(new T.SpriteMaterial({
    map, color, opacity, transparent: true, blending: T.AdditiveBlending, depthWrite: false
  }));
  sprite.position.set(...position);
  sprite.scale.set(width, height, 1);
  group.add(sprite);
  return sprite;
}

function stationSign(title, index) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#09131b";
  ctx.fillRect(0, 0, 640, 160);
  ctx.strokeStyle = "#b47742";
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 637, 157);
  ctx.fillStyle = "#f1bd79";
  ctx.fillRect(20, 19, 94, 3);
  ctx.font = "25px monospace";
  ctx.fillText("MO JOBS  /  " + String(index + 1).padStart(2, "0"), 23, 61);
  ctx.font = "47px monospace";
  ctx.fillStyle = "#d5fafb";
  ctx.fillText(title, 22, 129);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(5.45, 1.36), new T.MeshBasicMaterial({ map }));
}

function tunnel(world, map) {
  const framework = [], crosswork = [], floor = [], power = [], ties = [], tracks = [], trim = [], strip = [];
  const arch = [[-13.5,0], [-13.5,5], [-10.4,8.2], [-6.5,10.2], [0,11.2], [6.5,10.2], [10.4,8.2], [13.5,5], [13.5,0]];
  const near = 29, far = -149;
  for (let z = near; z > far; z -= 3.5) {
    chain(framework, arch.map(([x,y]) => [x,y,z]));
    if (Math.round((near-z)/3.5) % 2) chain(crosswork, arch.map(([x,y]) => [x * .973,y * .97,z - .25]));
    for (let index = 1; index < arch.length - 1; index++) {
      const [x,y] = arch[index];
      const [x2,y2] = arch[index + 1];
      segment(crosswork, x,y,z,x2,y2,z - 3.5);
    }
    segment(floor, -13.6,0,z,13.6,0,z);
    for (const sign of [-1,1]) {
      const side = sign * 10.9;
      segment(crosswork, side,1.18,z,side,3.8,z - 3.5);
      segment(crosswork, side,3.8,z,side,1.18,z - 3.5);
      segment(power, 5.7 * sign, 8.95, z, 5.7 * sign, 8.95, z - 1.35);
    }
  }
  for (const [x,y] of arch) {
    segment(framework,x,y,near,x,y,far);
  }
  for (let x = -13; x <= 13; x += .85) {
    segment(floor,x,0,near,x,0,far);
  }
  for (const pivot of [-5.9,0,5.9]) {
    for (const width of [-.77,.77]) {
      segment(tracks,pivot + width,.12,near,pivot + width,.12,far);
      segment(trim,pivot + width * 1.045,.035,near,pivot + width * 1.045,.035,far);
    }
    for (let z = near; z >= far; z -= .84) {
      segment(ties,pivot - 1.25,.045,z,pivot + 1.25,.045,z);
      if (Math.trunc(z * 5) % 3 === 0) segment(strip,pivot + 1.35,.081,z,pivot + 1.35,.081,z + .38);
    }
  }
  for (const board of [-10.9,10.9]) {
    for (const y of [1.18,2.28,3.8,4.4]) segment(crosswork,board,y,near,board,y,far);
  }
  for (const platform of [-3.5,3.5]) {
    const side = Math.sign(platform);
    segment(framework,platform,.63,near,platform,.63,far);
    segment(framework,platform + 1.45 * side,.63,near,platform + 1.45 * side,.63,far);
    segment(power,platform,.62,near,platform,.62,far);
    for (let z = near; z >= far; z -= 1.15) segment(crosswork,platform,.63,z,platform + 1.45 * side,.63,z);
  }
  outline(world, floor, 0x3e3e37, .63);
  outline(world, framework, 0xb18350, .59);
  outline(world, crosswork, steel, .50);
  outline(world, ties, 0x986f4b, .62);
  outline(world, tracks, 0x78c7d5, .90);
  outline(world, trim, 0x554e42, .69);
  outline(world, strip, 0x72e0f3, .63);
  outline(world, power, 0xffb956, .88);

  const platforms = stationNames.map((name, index) => {
    const z = stationZ(index);
    const base = new T.Group();
    base.position.z = z;
    world.add(base);
    const rails = [], ribs = [], signals = [];
    for (const x of [3.55,8.65]) {
      box(rails, x, .67, -8, .27, 5.53, .29);
      box(rails, x, .67, 3.2, .27, 5.53, .29);
      box(ribs, x + .32, 3.1, -7.96, .16, 1.17, 11.23);
      segment(ribs,x,5.98,-8,x,5.98,3.2);
      segment(ribs,x,6.2,-8,x,6.2,3.2);
    }
    for (const span of [-8,-6,-4,-2,0,2,3.2]) {
      chain(rails, [[3.55,6.05,span],[4.35,6.87,span],[7.66,6.87,span],[8.8,6.05,span]]);
      segment(ribs,3.68,6.05,span,8.64,6.05,span);
      for (const x of [3.77,4.00,4.23,7.88,8.12,8.35]) segment(ribs,x,5.89,span,x,6.78,span);
    }
    for (const [x,side] of [[3.57,1],[8.67,-1]]) {
      box(rails, x, .64, -4.12, .84 * side, .46, 2.76);
      box(ribs, x + .84 * side, .64, -4.12, .11 * side, 1.09, 2.76);
      for (let i = 0; i < 5; i++) {
        segment(ribs,x,1.09,-4.12 + i * .6,x + .84 * side,1.09,-4.12 + i * .6);
      }
    }
    box(rails, -5.86, .69, -6.2, .48, 4.81, .48);
    box(signals, -5.83, 5.12, -6.16, .39, .36, .43);
    outline(base, rails, 0xcf9a61, .76);
    outline(base, ribs, 0x6b959a, .60);
    const pulse = outline(base, signals, cyan, .55);
    const sign = stationSign(name, index);
    sign.position.set(5.95, 5.15, -7.65);
    base.add(sign);
    const lamp = glow(base,map,cyan,.21,[-5.63,5.25,-5.66],3.4);
    glow(base,map,brass,.19,[5.95,6.51,-7.25],6.6,2.7);
    return { pulse, lamp };
  });
  return platforms;
}

function buildEngine(group, map) {
  const wire = [], trim = [], wheels = [], glass = [], lights = [], floor = [];
  const elevations = [
    [-9.5,1.32,1.20,2.76], [-8.94,1.45,1.33,2.93],
    [-3.38,1.45,1.33,2.93], [-1.96,1.44,1.24,2.71],
    [-.66,1.34,1.24,2.27], [.17,1.14,1.07,1.48], [.58,.82,.74,.93]
  ];
  const rings = elevations.map(([z,w,top,h]) => [
    [-w,.48,z], [w,.48,z], [w,Math.min(1.53,h * .92),z], [top,h - .14,z],
    [top * .76,h,z], [-top * .76,h,z], [-top,h - .14,z], [-w,Math.min(1.53,h * .92),z]
  ]);
  const skin = [];
  for (let index = 0; index < rings.length; index++) {
    const ring = rings[index];
    chain(wire, ring, true);
    if (index === 0) continue;
    const previous = rings[index - 1];
    for (let j = 0; j < ring.length; j++) {
      const n = (j + 1) % ring.length;
      segment(wire, ...previous[j], ...ring[j]);
      skin.push(...previous[j], ...ring[j], ...ring[n], ...previous[j], ...ring[n], ...previous[n]);
    }
  }
  const nose = rings.at(-1);
  for (let j = 1; j < nose.length - 1; j++) skin.push(...nose[0], ...nose[j], ...nose[j + 1]);
  const hull = new T.BufferGeometry();
  hull.setAttribute("position", new T.Float32BufferAttribute(skin,3));
  group.add(new T.Mesh(hull, new T.MeshBasicMaterial({ color: hullColor, side: T.DoubleSide })));

  const screen = [[-1.0,2.67,-1.81],[-.88,1.95,-.36],[.88,1.95,-.36],[1.0,2.67,-1.81]];
  chain(glass, screen, true);
  segment(glass,0,2.67,-1.81,0,1.95,-.36);
  const window = new T.BufferGeometry();
  window.setAttribute("position", new T.Float32BufferAttribute([...screen[0],...screen[1],...screen[2],...screen[0],...screen[2],...screen[3]],3));
  group.add(new T.Mesh(window, new T.MeshBasicMaterial({ color: 0x315354, side: T.DoubleSide })));
  for (const side of [-1,1]) {
    const x = side * 1.455;
    chain(glass, [[x,1.56,-4.04],[x,2.53,-4.04],[x,2.53,-2.32],[x*.985,1.56,-1.44]], true);
    segment(lights,1.04*side,1.35,.19,.67*side,1.33,.31);
    segment(lights,1.0*side,1.31,.23,.66*side,1.29,.34);
    segment(trim,x,.81,-8.88,x,.81,-1.95);
    segment(trim,x,.88,-8.88,x,.88,-1.95);
    for (let z = -8.6; z < -2.25; z += .48) segment(glass,x,1.12,z,x,1.31,z - .23);
    for (const z of [-8.32,-3.35]) {
      const blades = [];
      for (let i = 0; i < 15; i++) {
        const angle = i * Math.PI * 2 / 15;
        blades.push([side * .85, .34 + Math.sin(angle) * .33, z + Math.cos(angle) * .33]);
      }
      chain(wheels, blades, true);
      segment(wheels,side*.86,.34,z - .25,side*.86,.34,z + .25);
    }
  }
  for (let x = -.54; x <= .56; x += .13) segment(trim,x,.60,.593,x,.75,.593);
  for (let y = .588; y <= .76; y += .08) segment(trim,-.65,y,.591,.65,y,.591);
  chain(lights,[[-1.32,.62,-4.56],[-1.26,.63,-.75],[-.72,.65,.585],[.72,.65,.585],[1.26,.63,-.75],[1.32,.62,-4.56]]);
  chain(glass,[[-1.42,1.62,-7.87],[-1.42,1.62,-5.75],[-1.41,2.30,-5.75],[-1.41,2.30,-7.87]],true);
  chain(glass,[[1.42,1.62,-7.87],[1.42,1.62,-5.75],[1.41,2.30,-5.75],[1.41,2.30,-7.87]],true);
  box(wire, -.39, 2.95, -6.48, .78, .32, 2.15);
  for (let z = -6.3; z < -4.41; z += .18) segment(glass,-.41,3.22,z,.41,3.22,z);
  for (let z = -.3; z > -8.9; z -= .5) {
    segment(floor,-1.14,.105,z,1.14,.105,z);
  }
  outline(group, floor, cyan, .33);
  outline(group, wheels, 0xb58d5d, .89);
  outline(group, wire, 0x83f0f7, .89);
  outline(group, glass, 0x8bbcbb, .78);
  outline(group, trim, brass, .90);
  outline(group, lights, 0xf5ffff, 1);
  const headlight = glow(group,map,0x9effff,.78,[.88,1.31,.354],2.65,1.3);
  glow(group,map,0x9effff,.60,[-.87,1.31,.354],2.2,1.15);
  glow(group,map,0x55eaff,.26,[0,.16,-1.2],11.9,1.32);

  const mistMaterial = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(0x8beaff) } },
    vertexShader: "varying vec2 uv2; void main(){ uv2=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform vec3 tint; varying vec2 uv2; void main(){ float spread=.16+.29*uv2.y; float beam=1.-smoothstep(0.,spread,abs(uv2.x-.5)); gl_FragColor=vec4(tint,beam*pow(1.-uv2.y,2.)*.30); }",
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide
  });
  for (const x of [-.9,.9]) {
    const beam = new T.Mesh(new T.PlaneGeometry(3.8,8.4), mistMaterial);
    beam.rotation.x = Math.PI / 2;
    beam.position.set(x, .16, 4.53);
    group.add(beam);
  }
  return headlight;
}

function dustField(world, map) {
  const positions = [];
  let state = 429137;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  for (let i = 0; i < 740; i++) {
    positions.push((random() - .5) * 26, random() * 10.4, random() * 175 - 147);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  const field = new T.Points(geometry, new T.PointsMaterial({
    color: 0xffc879, map, size: .28, transparent: true, opacity: .75,
    depthWrite: false, blending: T.AdditiveBlending
  }));
  world.add(field);
  return field;
}

function lightStreaks(world) {
  const mesh = new T.Group();
  world.add(mesh);
  const trail = [];
  for (const x of [-6.67,-.76,.76,6.67]) {
    segment(trail,x,.138,-1.2,x,.138,1.2);
    segment(trail,x,.16,-1.05,x,.16,1.01);
  }
  outline(mesh, trail, 0xb8fdff, .95);
  return mesh;
}

export function createRailway(host, canvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: "low-power" });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.setClearColor(0x080c11);
  const world = new T.Scene();
  world.fog = new T.FogExp2(0x080c11, .021);
  const camera = new T.PerspectiveCamera(57, 1, .05, 165);
  const map = softTexture();
  const platforms = tunnel(world,map);
  const train = new T.Group();
  const headlight = buildEngine(train,map);
  world.add(train);
  const dust = dustField(world,map);
  const streak = lightStreaks(world);
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const aim = new T.Vector3();
  const pointer = new T.Vector2();
  const parallax = new T.Vector2();
  let inView = true;
  let currentFocus = 2;
  let currentTrain = 2;
  let focus = 2;
  let targetTrain = null;
  let active = null;
  let recorded = new Set();
  let started = false;
  let last = 0;
  let frame;
  let contextLost = false;

  function draw(time = 0) {
    if (contextLost) return;
    const delta = Math.min(.05, last ? (time - last) / 1000 : .016);
    last = time;
    const instant = media.matches || !started;
    const easing = instant ? 1 : 1 - Math.exp(-delta * 3.9);
    currentFocus += (focus - currentFocus) * easing;
    currentTrain += ((targetTrain ?? currentFocus) - currentTrain) * easing;
    parallax.lerp(pointer, instant ? 1 : 1 - Math.exp(-delta * 5.1));
    train.visible = targetTrain !== null;
    train.position.z = stationZ(currentTrain);
    const z = stationZ(currentFocus);
    const narrow = camera.aspect < 1.25;
    const spin = media.matches ? 0 : Math.sin(time * .00028) * .31;
    camera.position.set(
      (narrow ? 4.6 : 7.35) + spin + parallax.x * .86,
      (narrow ? 3.35 : 4.03) + parallax.y * .48,
      z + (narrow ? 10.15 : 9.25)
    );
    aim.set(narrow ? .53 : .62, narrow ? 2.15 : 2.55, z - 7.1);
    camera.lookAt(aim);
    dust.position.z = media.matches ? 0 : Math.sin(time * .00024) * 1.04;
    streak.visible = !media.matches;
    streak.position.z = z + 10 - (time * .011 % 26);
    headlight.material.opacity = media.matches ? .77 : .70 + Math.sin(time * .002) * .12;
    for (let i = 0; i < platforms.length; i++) {
      const { lamp, pulse } = platforms[i];
      const timePulse = media.matches ? 1 : .88 + .12 * Math.cos(time * .004 + i);
      lamp.material.opacity = (i === active ? .70 : recorded.has(i) ? .38 : .17) * timePulse;
      pulse.material.opacity = i === active ? .98 : recorded.has(i) ? .63 : .29;
    }
    renderer.render(world,camera);
    started = true;
  }

  function tick(time) {
    frame = undefined;
    draw(time);
    sync();
  }

  function sync() {
    const moving = inView && !document.hidden && !media.matches && !contextLost;
    if (moving && frame === undefined) frame = requestAnimationFrame(tick);
    if (!moving && frame !== undefined) {
      cancelAnimationFrame(frame);
      frame = undefined;
      last = 0;
    }
  }

  function resize() {
    if (contextLost) return;
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, width < 600 ? 1.4 : 1.7));
    renderer.setSize(width,height,false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    draw(performance.now());
  }

  host.addEventListener("pointermove", event => {
    if (media.matches || event.pointerType === "touch") return;
    const rect = host.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
  });
  host.addEventListener("pointerleave", () => pointer.set(0,0));
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    contextLost = true;
    host.dataset.scene = "fallback";
    sync();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    host.dataset.scene = "webgl";
    resize();
    sync();
  });

  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    sync();
  });
  visibility.observe(host);
  const resizer = new ResizeObserver(resize);
  resizer.observe(host);
  document.addEventListener("visibilitychange", sync);
  media.addEventListener("change", () => {
    pointer.set(0,0);
    draw(performance.now());
    sync();
  });
  resize();
  host.dataset.scene = "webgl";
  sync();
  return {
    select(state) {
      focus = state.focus;
      targetTrain = state.train;
      active = state.active;
      recorded = state.recorded;
      if (media.matches || !inView) draw(performance.now());
    }
  };
}
