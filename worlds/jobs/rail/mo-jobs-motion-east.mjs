// Light follows the physical architecture. Each environment adds one line and
// one point batch so the handoff remains visible in the rail's non-bloom mode.
const MIN_GAIN = .002;

function attenuate(distance, inner, outer) {
  const t = Math.min(1, Math.max(0, (distance - inner) / (outer - inner)));
  return 1 - t * t * (3 - 2 * t);
}

function envelope(time, center, width, duration) {
  const delta = Math.abs(time - center);
  const distance = Math.min(delta, duration - delta);
  return Math.exp(-((distance / width) ** 2));
}

function motionLayer(THREE, parent, label, cycle, near, far) {
  const lines = [];
  const nodes = [];
  const colors = new Map();

  function point(position, tint, phase, width, strength, idle = 0, size = 11) {
    if (!colors.has(tint)) colors.set(tint, new THREE.Color(tint));
    return { position, color: colors.get(tint), phase, width, strength, idle, size };
  }

  function line(a, b, tint, phase, width, strength, idle) {
    lines.push(point(a, tint, phase, width, strength, idle), point(b, tint, phase, width, strength, idle));
  }

  function path(vertices, tint, phase, width, strength, idle = 0) {
    vertices.forEach((vertex, index) => {
      const time = typeof phase === 'function' ? phase(index / (vertices.length - 1)) : phase;
      lines.push(point(vertex, tint, time, width, strength, idle));
      if (index > 0 && index < vertices.length - 1) lines.push(lines[lines.length - 1]);
    });
  }

  function glow(position, tint, phase, width, strength, idle, size) {
    nodes.push(point(position, tint, phase, width, strength, idle, size));
  }

  function finish() {
    const light = new THREE.Group();
    light.name = label;
    const batches = [];
    const lineMaterial = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, opacity: .88
    });
    const glowMaterial = new THREE.ShaderMaterial({
      uniforms: { uPixels: { value: 1 } },
      vertexShader: `
        attribute vec3 pulseColor;
        attribute float radius;
        varying vec3 vPulse;
        uniform float uPixels;
        void main() {
          vec4 view = modelViewMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * view;
          gl_PointSize = radius * uPixels * clamp(265. / max(1., -view.z), .22, 1.6);
          vPulse = pulseColor * (1. - smoothstep(490., 1420., -view.z));
        }
      `,
      fragmentShader: `
        varying vec3 vPulse;
        void main() {
          vec2 p = 2. * gl_PointCoord - 1.;
          float r = dot(p, p);
          float shape = (exp(-r * 3.8) * .52 + exp(-r * 23.) * .66) * (1. - smoothstep(.42, 1., r));
          gl_FragColor = vec4(vPulse * shape, shape);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    });

    function addBatch(entries, material, colorName, renderGlow) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(
        entries.flatMap(entry => entry.position), 3
      ));
      const color = new THREE.Float32BufferAttribute(new Float32Array(entries.length * 3), 3);
      color.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(colorName, color);
      if (renderGlow) geometry.setAttribute('radius', new THREE.Float32BufferAttribute(
        entries.map(entry => entry.size), 1
      ));
      geometry.computeBoundingSphere();
      const Batch = renderGlow ? THREE.Points : THREE.LineSegments;
      light.add(new Batch(geometry, material));
      batches.push({ entries, color });
    }
    addBatch(lines, lineMaterial, 'color', false);
    addBatch(nodes, glowMaterial, 'pulseColor', true);
    light.visible = false;
    parent.add(light);

    return (time, distance, gain) => {
      const strength = gain * attenuate(Math.abs(distance), near, far);
      light.visible = strength > MIN_GAIN;
      if (!light.visible) return;
      const phase = ((time % cycle) + cycle) % cycle;
      glowMaterial.uniforms.uPixels.value = Math.min(1.75, globalThis.devicePixelRatio || 1);
      for (const { entries, color } of batches) {
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          const pulse = envelope(phase, entry.phase, entry.width, cycle);
          const level = strength * (entry.idle + pulse * entry.strength);
          color.setXYZ(i, entry.color.r * level, entry.color.g * level, entry.color.b * level);
        }
        color.needsUpdate = true;
      }
    };
  }

  return { line, path, glow, finish };
}

function applicationPark(THREE, parent) {
  const effect = motionLayer(THREE, parent, 'Application Park · moving gate lights', 9.8, 435, 850);
  const stages = [
    [86, 38, 32, '#a3f8d1'],
    [29, 43, 35, '#bbfba9'],
    [-29, 45, 38, '#c6ffc7'],
    [-86, 48, 42, '#ffe1a6']
  ];

  function gate(x, width, crown, z) {
    const shoulder = 10.8 + (crown - 31) * .21;
    const half = width / 2;
    const curve = Array.from({ length: 15 }, (_, index) => {
      const angle = Math.PI - Math.PI * index / 14;
      return [x + half * Math.cos(angle),
        8 + shoulder + Math.max(0, Math.sin(angle)) ** .77 * (crown - 8 - shoulder), z];
    });
    return [[x - half, 8, z], ...curve, [x + half, 8, z]];
  }

  stages.forEach(([x, width, crown, tint], index) => {
    const time = .85 + index * 1.83;
    const outline = gate(x, width, crown, -43.18);
    const trace = u => time + (1 - u) * .46;
    effect.path(outline, tint, trace, .42, .87, .025);
    effect.path(gate(x, width, crown, -32.15), tint, u => trace(u) + .14, .5, .29);
    effect.path(outline.map(([px, y]) => [px, 1.6 - y * .52, -56.25]), '#74dcb7',
      u => trace(u) + .38, .56, .39);
    effect.glow([x, crown, -43.2], tint, time + .23, .43, .65, .023, 16);
    effect.glow([x, 1.6 - crown * .52, -56.25], '#79e2cd', time + .59, .56, .39, 0, 14);
  });

  for (let x = 129; x >= -129; x -= 5) {
    const time = .44 + (129 - x) / 258 * 7.05;
    effect.line([x - 3, 7.7, -48.48], [x, 7.7, -48.48], '#affbcb', time, .28, .58);
    if ((129 - x) % 20 === 0) {
      effect.glow([x, 7.72, -48.65], '#adffd4', time, .29, .38, .015, 11);
    }
  }
  for (let row = 0; row < 7; row++) {
    const z = -54 - row * 3.8;
    for (let x = 126; x >= -134; x -= 13) {
      const length = 4.4 + (Math.sin(x * .31 + row) + 1) * 1.55;
      const time = .84 + (126 - x) / 260 * 7.02 + row * .13;
      effect.line([x - length, -.24, z], [x, -.24, z], row % 3 ? '#6abbb0' : '#b6eeb8',
        time, .36, .24 - row * .013);
    }
  }
  return effect.finish();
}

function employerExchange(THREE, parent) {
  const effect = motionLayer(THREE, parent, 'Employer Exchange · interview and office lights', 8.8, 570, 980);

  for (let index = 0; index < 16; index++) {
    const x = -34 + index * 2.75;
    const crossing = 1.6 + index * .11;
    const response = 5.15 + (15 - index) * .105;
    effect.line([x, 54.08, 8.34], [x + 2.55, 54.08, 8.34], '#ffe6bd', crossing, .26, .99);
    effect.line([x, 58.16, 8.36], [x + 2.55, 58.16, 8.36], '#ffadbe', response, .28, .71);
    if (index % 2 === 0) {
      effect.glow([x + 1.275, 54.53, 8.4], '#ffcf9d', crossing, .28, .7, 0, 17);
      effect.glow([x + 1.275, 58.16, 8.4], '#ffb4ca', response, .3, .54, 0, 14);
    }
  }
  for (let x = -35; x < 8; x += 5.5) {
    const time = 1.61 + (x + 35) / 44 * 1.68;
    effect.path([[x, 52, 8.23], [x + 1.8, 56, 8.23], [x + 3.6, 60, 8.23],
      [Math.min(9, x + 5.5), 64, 8.23]], '#ffceb2', u => time + u * .22, .28, .59);
  }
  for (const [x, phase, tint] of [[-34, 1.44, '#ffdbaf'], [8.7, 3.28, '#ffdbaf'], [8.7, 4.94, '#ffb8c1'], [-34, 6.75, '#ffb8c1']]) {
    effect.line([x, 52, 8.21], [x, 64, 8.21], tint, phase, .36, .54);
    effect.glow([x, 63.85, 8.24], tint, phase, .38, .65, .02, 18);
  }

  const wings = [
    { x: -63, z: -8, depth: 64, height: 135, lean: -13, tint: '#ffc8a8', offset: 6.87 },
    { x: 34, z: -14, depth: 70, height: 105, lean: 17, tint: '#ffabce', offset: 3.38 }
  ];
  wings.forEach(({ x, z, depth, height, lean, tint, offset }) => {
    const levels = Math.floor(height / 5.1);
    const facade = i => {
      const step = i < .33 ? 0 : i < .67 ? 3 : 7;
      const center = x + lean * i * i;
      const half = 33 - step - 5.8;
      const face = z - step + depth / 2 - step / 2 + .12;
      return { center, half, face };
    };
    for (let level = 1; level < levels; level++) {
      const i = level / levels;
      const upper = (level + 1) / levels;
      const a = facade(i);
      const b = facade(upper);
      const time = offset + .19 + i * 1.39;
      effect.line([a.center, 2 + i * height, a.face], [b.center, 2 + upper * height, b.face],
        tint, time, .25, .52);
    }
    for (let level = 3; level < levels; level += 6) {
      const i = level / levels;
      const y = 4.1 + i * height;
      const { center, half, face } = facade(i);
      const section = half * .25;
      const time = offset + i * 1.28;
      for (let bay = 1; bay < 8; bay++) {
        const a = center - half + bay * section;
        const phase = time + bay * .07;
        effect.line([a, y, face], [a + section * .79, y, face], tint, phase, .4, .66, .038);
        if (bay % 3 === 1) effect.glow([a, y, face + .04], tint, phase, .46, .42, .018, 11);
      }
    }
  });
  return effect.finish();
}

function arrivalTerminal(THREE, parent) {
  const effect = motionLayer(THREE, parent, 'Arrival Terminal · runway and canopy lights', 7.3, 485, 860);
  const wave = x => .27 + (x + 335) / 493 * 4.28;
  for (let x = -335; x <= 135; x += 23.5) {
    const phase = wave(x);
    const arch = Array.from({ length: 25 }, (_, index) => {
      const angle = Math.PI * index / 24;
      return [x - .13, 10.5 + Math.sin(angle) * 28, -5 + Math.cos(angle) * 59];
    });
    const tint = x < 23 ? '#88c8f0' : '#ffd69e';
    effect.path(arch, tint, u => phase + .24 * Math.abs(u - .5), .25, .72, .018);
    effect.glow([x, 38.5, -5], tint, phase, .28, .47, 0, 18);
    for (const side of [-1, 1]) {
      const z = -5 + side * 58.73;
      effect.line([x - .16, .6, z], [x - .16, 10.5, z], '#fdd7a6', phase + .21, .26, .48);
    }
  }
  for (let x = -335; x < 138; x += 9.6) {
    for (const side of [-1, 1]) {
      const z = -5 + side * 29.35;
      const time = wave(x) + .09 * side;
      effect.line([x, 1.34, z], [x + 6, 1.34, z], '#ffbf73', time, .34, 1.05, .044);
      if (Math.round((x + 335) / 9.6) % 3 === 0) {
        effect.glow([x + 3, 1.42, z], '#ffd6a0', time, .32, .63, .02, 14);
      }
    }
  }

  [[58, 33, '#fed08f'], [51, 28, '#fff3cf'], [43, 22, '#a2d5ea']].forEach(([width, height, tint], index) => {
    const phase = 4.55 + .28 * index;
    const arc = Array.from({ length: 35 }, (_, step) => {
      const angle = Math.PI * step / 34;
      return [157.86, 7 + height * Math.sin(angle), -22 + width * Math.cos(angle)];
    });
    effect.path([[157.86, 1, -22 + width], ...arc, [157.86, 1, -22 - width]], tint,
      u => phase + .6 * (1 - Math.abs(u - .5) * 2), .41, .79 - index * .16, .027);
    effect.glow([157.66, 7 + height, -22], tint, phase + .59, .42, .53, .01, 22);
  });
  return effect.finish();
}

export function installEastMotion(THREE, models) {
  const animatePark = applicationPark(THREE, models[4]);
  const animateExchange = employerExchange(THREE, models[5].children[0]);
  const animateTerminal = arrivalTerminal(THREE, models[6]);
  return (time, cameraX, lightGain = 1) => {
    animatePark(time, cameraX - models[4].position.x, lightGain);
    animateExchange(time, cameraX - models[5].position.x, lightGain);
    animateTerminal(time, cameraX - models[6].position.x, lightGain);
  };
}
