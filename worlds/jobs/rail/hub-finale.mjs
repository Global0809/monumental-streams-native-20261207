// An illuminated armillary rises from the terminal's clock on arrival.
const TAU = 2 * Math.PI;
const duration = 9.4;

function smooth(a, b, value) {
  const t = Math.min(1, Math.max(0, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function linework(T, label) {
  const positions = [];
  const pigments = [];
  const phases = [];
  const palette = {
    brass: new T.Color('#ffba64'),
    ivory: new T.Color('#ffe6b4'),
    cyan: new T.Color('#78d6e4'),
    slate: new T.Color('#7795ab')
  };

  function segment(a, b, tint, phase, strength) {
    const color = palette[tint];
    positions.push(...a, ...b);
    pigments.push(color.r * strength, color.g * strength, color.b * strength,
      color.r * strength, color.g * strength, color.b * strength);
    phases.push(phase, phase);
  }

  function finish() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('pigment', new T.Float32BufferAttribute(pigments, 3));
    geometry.setAttribute('phase', new T.Float32BufferAttribute(phases, 1));
    const material = new T.ShaderMaterial({
      uniforms: { progress: { value: 0 }, light: { value: 0 }, sweep: { value: 0 }, trace: { value: 0 } },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      vertexShader: `
        attribute vec3 pigment;
        attribute float phase;
        varying vec3 ink;
        uniform float progress;
        uniform float light;
        uniform float sweep;
        uniform float trace;
        void main(){
          float distanceToLight = abs(fract(phase - sweep + .5) - .5);
          float follow = exp(-distanceToLight * 29.) * trace;
          ink = pigment * light * smoothstep(phase - .075, phase + .015, progress) * (.75 + follow);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec3 ink;
        void main(){
          gl_FragColor = vec4(ink, 1.);
          #include <colorspace_fragment>
        }`
    });
    const mesh = new T.LineSegments(geometry, material);
    mesh.name = label;
    return mesh;
  }

  return { segment, finish };
}

function armillary(T, parent) {
  const dial = linework(T, 'Career Hub clock · brass minute dial');
  const rings = linework(T, 'Career Hub clock · surveyor rings');
  const guidance = linework(T, 'Career Hub clock · rising signal guides');

  function polar(radius, theta, pitch = 0, roll = 0, offset = 0) {
    const y = Math.cos(theta) * radius;
    const z = Math.sin(theta) * radius;
    const x = Math.sin(pitch) * z;
    const depth = Math.cos(pitch) * z;
    return [x * Math.cos(roll) - y * Math.sin(roll) + offset, x * Math.sin(roll) + y * Math.cos(roll), depth];
  }

  function arc(layer, radius, pitch, roll, offset, tint, strength, count, dashed = false) {
    for (let index = 0; index < count; index++) {
      const theta = index * TAU / count;
      const next = (index + (dashed ? .66 : 1)) * TAU / count;
      layer.segment(polar(radius, theta, pitch, roll, offset), polar(radius, next, pitch, roll, offset),
        tint, index / count, strength);
    }
  }

  arc(dial, 36, 0, 0, 0, 'brass', .93, 96);
  arc(dial, 34.65, 0, 0, .5, 'ivory', .61, 96);
  arc(dial, 28, 0, 0, 0, 'slate', .25, 64, true);
  arc(dial, 5.4, 0, 0, -.5, 'ivory', .65, 32);
  for (let index = 0; index < 60; index++) {
    const major = index % 5 === 0;
    const theta = index * TAU / 60;
    dial.segment(polar(major ? 29 : 32, theta), polar(34, theta), major ? 'ivory' : 'brass',
      index / 60, major ? 1 : .55);
    if (index % 15 === 0) {
      const mark = polar(43, theta);
      dial.segment(polar(37.5, theta), mark, 'ivory', index / 60, .85);
      dial.segment(mark, polar(39.5, theta + .09), 'ivory', index / 60, .85);
      dial.segment(mark, polar(39.5, theta - .09), 'ivory', index / 60, .85);
    }
  }

  arc(rings, 56, -.55, .54, 0, 'cyan', .79, 100);
  arc(rings, 54.7, -.55, .54, 0, 'slate', .48, 100);
  arc(rings, 58.4, -.55, .54, 0, 'cyan', .52, 108, true);
  arc(rings, 59, .81, -.64, 0, 'brass', .85, 100);
  arc(rings, 60.9, .81, -.64, 0, 'brass', .55, 108, true);
  arc(rings, 69, 1.27, .32, 0, 'slate', .48, 92, true);
  arc(rings, 46, .2, .16, 0, 'cyan', .4, 84, true);

  // Seven bright orbit markers carry the seven-stop motif into the sculpture.
  for (let index = 0; index < 7; index++) {
    const theta = TAU * (index / 7 + .047);
    const a = polar(55.1, theta, -.55, .54);
    const b = polar(61, theta - .052, -.55, .54);
    const c = polar(65, theta, -.55, .54);
    const d = polar(61, theta + .052, -.55, .54);
    for (const [from, to] of [[a, b], [b, c], [c, d], [d, a]]) {
      rings.segment(from, to, index === 6 ? 'ivory' : 'cyan', index / 7, .92);
    }
  }

  // Fine wire diagonals read as survey marks above the station, even without bloom.
  for (let index = 0; index < 6; index++) {
    const z = 9 * (index - 2.5);
    for (let dash = 0; dash < 13; dash++) {
      const y = dash * 5 - 48;
      const x = (index - 2.5) * (1.9 + dash * .22);
      const n = [x, y, z * (1 + dash * .043)];
      guidance.segment(n, [x, y + 2.7, n[2]], index % 2 ? 'cyan' : 'brass', dash / 13, .6);
    }
  }
  for (let tier = 0; tier < 3; tier++) {
    const y = -44 + tier * 12;
    const span = 39 + tier * 7;
    for (let dash = 0; dash < 28; dash++) {
      const a = TAU * dash / 28;
      const b = TAU * (dash + .47) / 28;
      const transform = angle => [Math.cos(angle) * span * .34, y, Math.sin(angle) * span];
      guidance.segment(transform(a), transform(b), tier % 2 ? 'cyan' : 'brass', dash / 28, .46);
    }
  }

  const clockFace = dial.finish();
  const gyro = rings.finish();
  const beams = guidance.finish();
  const hands = new T.Group();
  hands.name = 'Career Hub clock · hands';
  const handMaterial = new T.LineBasicMaterial({
    color: '#ffe0a9', opacity: 0, transparent: true, blending: T.AdditiveBlending, depthWrite: false
  });
  const handMeshes = [18, 27].map((length, index) => {
    const shape = new T.BufferGeometry();
    const tail = index ? 5 : 4;
    const halfWidth = index ? 1.2 : 2.1;
    shape.setAttribute('position', new T.Float32BufferAttribute([
      -1, -tail, 0, -1, 0, halfWidth,
      -1, 0, halfWidth, -1, length, 0,
      -1, length, 0, -1, 0, -halfWidth,
      -1, 0, -halfWidth, -1, -tail, 0
    ], 3));
    const mesh = new T.LineSegments(shape, handMaterial);
    hands.add(mesh);
    return mesh;
  });

  parent.add(beams, gyro, clockFace, hands);
  return { clockFace, gyro, beams, handMaterial, handMeshes };
}

function risingPoints(T) {
  const vertices = [];
  const factors = [];
  for (let index = 0; index < 96; index++) {
    const angle = index * 2.3999632;
    const radius = 8 + ((index * 23) % 71) * .68;
    vertices.push(Math.cos(angle) * radius * .47, -53, Math.sin(angle) * radius);
    factors.push(((index * 29) % 97) / 97, index % 4 === 0 ? 1 : 0, 0);
  }
  // Large light nodes pull the eye toward the hands and the orbit crossing.
  vertices.push(-2, 0, 0, -8, 31, 36, -6, 38, -35, 5, -37, 31);
  factors.push(.07, 0, 2, .21, 1, 1, .57, 0, 1, .83, 1, 1);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('seed', new T.Float32BufferAttribute(factors, 3));
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 108);
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, light: { value: 0 } },
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
    vertexShader: `
      attribute vec3 seed;
      uniform float time;
      uniform float light;
      varying vec3 tint;
      varying float alpha;
      void main() {
        float phase = fract(seed.x + time * .17);
        vec3 p = position;
        p.y += phase * (60. + seed.x * 21.);
        p.x += sin(time * .7 + seed.x * 45.) * phase * 10.;
        p.z += cos(time * .35 + seed.x * 32.) * phase * 9.;
        p = mix(p, position, step(.5, seed.z));
        vec4 view = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = (5.5 + seed.y * 6. + seed.z * 16.) * clamp(240. / -view.z, .4, 1.8);
        tint = mix(vec3(.95,.49,.13), vec3(.17,.68,.86), seed.y);
        float flicker = smoothstep(0., .19, phase) * (1. - smoothstep(.59, 1., phase));
        float glow = 1.04 + .42 * sin(time * 1.5 + seed.x * 3.);
        alpha = light * mix(flicker, glow, step(.5, seed.z));
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying float alpha;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float r = dot(p,p);
        float bloom = (exp(-r * 5.6) * .45 + exp(-r * 26.) * .6) * (1. - smoothstep(.32, 1., r));
        gl_FragColor = vec4(tint * alpha * bloom, 1.);
        #include <colorspace_fragment>
      }`
  });
  const particles = new T.Points(geometry, material);
  particles.name = 'Career Hub clock · ascending signals';
  return particles;
}

export function installHubFinale(T, model) {
  const sculpture = new T.Group();
  sculpture.name = 'Career Hub · orbital clock finale';
  sculpture.visible = false;
  model.add(sculpture);
  const { clockFace, gyro, beams, handMaterial, handMeshes } = armillary(T, sculpture);
  const particles = risingPoints(T);
  sculpture.add(particles);
  const portrait = globalThis.matchMedia?.('(orientation: portrait)');
  const londonTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  let startedAt = 0;
  let arrived = false;
  let lastMinute = -1;

  function setLine(layer, progress, light, sweep, trace) {
    const uniforms = layer.material.uniforms;
    uniforms.progress.value = progress;
    uniforms.light.value = light;
    uniforms.sweep.value = sweep;
    uniforms.trace.value = trace;
  }

  return (time, cameraX, lightGain = 1, atArrival = false) => {
    const near = 1 - smooth(245, 660, Math.abs(cameraX - model.position.x));
    const active = atArrival && near > .04;
    if (active && !arrived) startedAt = time;
    arrived = active;
    sculpture.visible = active && lightGain > .001;
    if (!sculpture.visible) return;

    const age = Math.min(duration, Math.max(0, time - startedAt));
    const reveal = smooth(.36, 5.2, age);
    const opening = smooth(0, .6, age);
    const closing = smooth(6.7, duration, age);
    const gain = near * lightGain * opening;
    const fullLight = gain * (.94 + .64 * smooth(2.1, 5.8, age)) * (1 - .88 * closing);
    const signalLight = gain * (.78 * smooth(.18, 1.8, age) * (1 - closing) + .055);
    const size = .25 + .75 * reveal - .17 * closing;
    const isPortrait = portrait?.matches;
    sculpture.scale.setScalar(size * (isPortrait ? .92 : 1));
    sculpture.position.set(156 - (isPortrait ? 66 : 42) * reveal,
      29 + (isPortrait ? 55 : 62) * reveal,
      -21 + (isPortrait ? 72 : 65) * reveal);
    gyro.rotation.x = reveal * .77;
    gyro.rotation.y = -.12 + reveal * .37;
    clockFace.rotation.x = -.26 + reveal * .26;
    particles.material.uniforms.time.value = age;
    particles.material.uniforms.light.value = signalLight;
    setLine(beams, .2 + smooth(0, 2.3, age), signalLight, age * .48, 1 - closing);
    setLine(gyro, -.06 + 1.11 * smooth(1.05, 5.95, age), fullLight, age * .29, 1 - closing);
    setLine(clockFace, -.03 + 1.09 * smooth(.72, 3.8, age), fullLight, age * .36, 1.08 - closing);
    handMaterial.opacity = Math.min(1, fullLight * smooth(3, 4.8, age));
    const now = Date.now();
    const minute = Math.floor(now / 60000);
    if (minute !== lastMinute) {
      const [hour, mins] = londonTime.format(now).split(':').map(Number);
      handMeshes[0].rotation.x = (hour + mins / 60) * TAU / 12;
      handMeshes[1].rotation.x = mins * TAU / 60;
      lastMinute = minute;
    }
  };
}
