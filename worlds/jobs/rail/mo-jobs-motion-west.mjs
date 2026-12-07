const TAU = Math.PI * 2;
const amber = '#ffcf8b';
const cream = '#ffe6b7';
const copper = '#ff957b';
const ice = '#aacdff';

const phase = (time, period, offset = 0) => {
  const progress = time / period + offset;
  return progress - Math.floor(progress);
};
const mix = (a, b, n) => a + (b - a) * n;
const ease = n => {
  const u = Math.max(0, Math.min(1, n));
  return u * u * (3 - 2 * u);
};

// The wrap distance makes a light trail hold its shape at the seam of a loop.
function crest(progress, position, width) {
  const d = Math.abs(progress - position);
  return Math.max(0, 1 - Math.min(d, 1 - d) / width) ** 2;
}

function split(from, to, steps) {
  return Array.from({ length: steps + 1 }, (_, i) =>
    from.map((coordinate, axis) => mix(coordinate, to[axis], i / steps)));
}

function lighting(T, model, label) {
  const lines = [];
  function trace(points, tint, intensity) {
    const color = new T.Color(tint);
    for (let i = 1; i < points.length; i++) {
      lines.push({ from: points[i - 1], to: points[i], color, progress: (i - .5) / (points.length - 1), intensity });
    }
  }

  function scan(tint, animate) {
    lines.push({ from: [0, 0, 0], to: [0, 0, 0], color: new T.Color(tint), progress: 0, animate });
  }

  function mount() {
    const positions = new Float32Array(lines.length * 6);
    const colors = new Float32Array(positions.length);
    const moving = lines.some(line => line.animate);
    lines.forEach((line, i) => {
      positions.set(line.from, i * 6);
      positions.set(line.to, i * 6 + 3);
    });
    const geometry = new T.BufferGeometry();
    const coordinates = new T.BufferAttribute(positions, 3);
    const hues = new T.BufferAttribute(colors, 3);
    if (moving) coordinates.setUsage(T.DynamicDrawUsage);
    hues.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position', coordinates);
    geometry.setAttribute('color', hues);
    const mesh = new T.LineSegments(geometry, new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      opacity: .85,
      toneMapped: false
    }));
    mesh.name = label;
    // A station range is checked before touching the dynamic buffers.
    mesh.visible = false;
    if (moving) mesh.frustumCulled = false;
    model.add(mesh);

    return (time, cameraX, lightGain) => {
      const distance = Math.abs(cameraX - model.position.x);
      const gain = (1 - ease((distance - 350) / 350)) * lightGain;
      mesh.visible = gain > .01;
      if (!mesh.visible) return;
      let offset = 0;
      for (const line of lines) {
        const strength = gain * (line.animate
          ? line.animate(time, positions, offset)
          : line.intensity(time, line.progress));
        const { r, g, b } = line.color;
        // The brighter endpoint gives each pulse a discernible direction.
        colors[offset] = r * strength * .72;
        colors[offset + 1] = g * strength * .72;
        colors[offset + 2] = b * strength * .72;
        colors[offset + 3] = r * strength;
        colors[offset + 4] = g * strength;
        colors[offset + 5] = b * strength;
        offset += 6;
      }
      if (moving) coordinates.needsUpdate = true;
      hues.needsUpdate = true;
    };
  }

  return { trace, scan, mount };
}

function terminal(T, model) {
  const lights = lighting(T, model, 'Clock sweeps and terminal roof lights');
  const rows = [-73, -64, -52, -40, -28, -16, -4, 8, 20, 32, 44, 56, 68, 77];
  const arch = sectors => Array.from({ length: sectors + 1 }, (_, i) => i * Math.PI / sectors);
  rows.forEach((x, index) => {
    const roof = arch(22).map(a => [x - .11, 23 + 33.16 * Math.sin(a) ** .89, 38.12 * Math.cos(a)]);
    lights.trace(roof, index % 3 ? amber : cream,
      (time, across) => 1.03 * crest(phase(time, 10), (index + across * .56) / rows.length, .19));
  });

  // The light follows the actual two visible faces of the station clock.
  const clock = (place, radius) => Array.from({ length: 53 }, (_, i) => {
    const a = i / 52 * TAU;
    return place(radius * Math.sin(a), radius * Math.cos(a));
  });
  [
    (u, v) => [-52 + u, 77 + v, -33.43],
    (u, v) => [-64.74, 77 + v, -22 + u]
  ].forEach(place => {
    lights.trace(clock(place, 8.52), cream, (time, p) => 1.37 * crest(phase(time, 8.7), p, .22));
    lights.trace(clock(place, 8.93), amber, (time, p) => .61 * crest(phase(time, 8.7, .065), p, .16));
  });
  [-47.12, -38.26].forEach((z, i) => {
    lights.trace(split([-73, 10.84, z], [72, 10.84, z], 36), amber,
      (time, p) => .95 * crest(phase(time, 8.5, i * .045), p, .21));
    lights.trace(split([-73, 1.45, z], [72, 1.45, z], 30), cream,
      (time, p) => .6 * crest(phase(time, 8.5, i * .045), p, .19));
  });
  return lights.mount();
}

function opportunityBridge(T, model) {
  const lights = lighting(T, model, 'Cable pulses, river ripples and pier wayfinding');
  for (const [center, lean] of [[-111, -6], [58, 7]]) {
    for (const side of [-1, 1]) {
      for (const direction of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const y = 34.9 + i * 3.8;
          const highPoint = [center + lean * (y / 52) ** 1.25, y, mix(side * 26 - 2, side * 8 - 2, y / 52)];
          const deckPoint = [center + direction * (23 + i * 18), .9, side > 0 ? 17.54 : -21.54];
          lights.trace(split(highPoint, deckPoint, 12), i % 3 ? amber : cream,
            (time, p) => 1.24 * crest(phase(time, 7.6, .93 - i * .037), p, .25));
        }
      }
    }
  }

  // The pulse crosses from the deck onto the short elevated pier walkway.
  const approach = [[-160, 1.77, 17.54], [38, 1.77, 17.54], [86, 2.52, 17.54],
    [87.5, 2.53, 29.8], [94, 2.57, 32.2]];
  const connection = [
    ...split(approach[0], approach[1], 25),
    ...split(approach[1], approach[2], 8).slice(1),
    ...split(approach[2], approach[3], 8).slice(1),
    ...split(approach[3], approach[4], 5).slice(1)
  ];
  lights.trace(connection, cream, (time, p) => 1.39 * crest(phase(time, 9.4), p, .22));
  const ring = Array.from({ length: 49 }, (_, i) => {
    const a = i / 48 * TAU;
    return [95 + Math.cos(a) * 26.4, 24.08, 49 + Math.sin(a) * 20.15];
  });
  lights.trace(ring, cream, (time, p) => 1.22 * crest(phase(time, 9.4, .78), p, .24));
  for (let i = 0; i < 6; i++) {
    const ripple = Array.from({ length: 23 }, (_, n) => {
      const a = (n / 22 - .5) * 2.6;
      return [95 + Math.cos(a) * (19 + i * 4.4), -13.67 + i * .025, 49 + Math.sin(a) * (22 + i * 4.4)];
    });
    lights.trace(ripple, ice, (time, p) =>
      .48 * crest(phase(time, 8.6), i / 6, .37) * (1 - Math.abs(p - .5)));
  }
  return lights.mount();
}

function skillsExchange(T, model) {
  const lights = lighting(T, model, 'Credential validation and exchange gallery lighting');
  for (let i = 0; i < 3; i++) {
    const x = -46 + i * 10, y = 43 + i * 6, z = -30 + i * 8;
    const at = ([u, v]) => [x + u - .36, y + v, z - 1.18 - u * .12];
    const frame = [[-11, -8], [8, -8], [11, -5], [11, 8], [-8, 8], [-11, 5], [-11, -8]];
    const check = [[-6, -.5], [-2, -3.7], [6.1, 3.9]];
    const band = (time, p) => {
      const q = phase(time, 7.8, 1 - i / 3);
      return 1.48 * ease((q - p * .09) / .045) * (1 - ease((q - .215) / .108));
    };
    lights.trace(frame.map(at), copper, (time, p) => .78 * band(time, p));
    const short = split(check[0], check[1], 8);
    const long = split(check[1], check[2], 14);
    lights.trace([...short, ...long.slice(1)].map(at), cream, band);
    const timeline = [[x - 6.12, 16.7, -62.5], [x - 6.12, 24, -62.5],
      [x - 5.65, y - 9.3, z - 1.05]];
    lights.trace(timeline, copper, (time, p) => .76 * crest(phase(time, 7.8, .126 - i / 3), p, .45));
  }

  // The validation light continues through the exchange facade.
  for (const y of [6.08, 15.08, 17.53]) {
    for (const [left, right] of [[-83, -24], [25, 83]]) {
      lights.trace(split([left, y, -62.62], [right, y, -62.62], 16), y > 15 ? copper : ice,
        (time, p) => .81 * crest(phase(time, 9.3, (y > 15 ? .14 : 0) + (left > 0 ? .25 : 0)), p, .21));
    }
  }
  return lights.mount();
}

function printworks(T, model) {
  const lights = lighting(T, model, 'Print scans and illuminated résumé typesetting');
  const folios = [
    { x: -52, y: 11, z: 51, tilt: -.23, width: 30, height: 36 },
    { x: -29, y: 12, z: 59, tilt: -.08, width: 36, height: 43 },
    { x: -4, y: 14, z: 52, tilt: .20, width: 28, height: 32 }
  ];
  const cvTitle = [
    [[6.1, 6.7], [4.6, 8], [1.5, 8], [0, 6.3], [0, 1.5], [1.5, 0], [4.6, 0], [6.1, 1.3]],
    [[7.9, 8], [11.3, 0], [14.9, 8]]
  ];
  folios.forEach(({ x, y, z, tilt, width, height }, index) => {
    const c = Math.cos(tilt), s = Math.sin(tilt);
    const left = -width / 2;
    const at = (u, v) => [x + u * c, v + y, z + s * u + .58];
    const scanAt = time => phase(time, 6.4, index * .22);
    const write = (time, position, offset, lift, power) => {
      const u = scanAt(time);
      const sy = mix(height - 2, 2, ease(u / .72)) + lift;
      positionsAt(position, offset, sy);
      return power * ease(u / .11) * (1 - ease((u - .57) / .15));
    };
    const positionsAt = (buffer, offset, sy) => {
      const reach = width / 2 - 2.7;
      buffer[offset] = x - reach * c;
      buffer[offset + 1] = y + sy;
      buffer[offset + 2] = z - reach * s + .68;
      buffer[offset + 3] = x + reach * c;
      buffer[offset + 4] = y + sy;
      buffer[offset + 5] = z + reach * s + .68;
    };
    lights.scan(ice, (time, array, offset) => write(time, array, offset, 0, 1.29));
    lights.scan(ice, (time, array, offset) => write(time, array, offset, .54, .55));
    lights.scan(ice, (time, array, offset) => write(time, array, offset, 1.06, .21));
    if (index < 2) cvTitle.forEach((outline, letter) => {
      lights.trace(outline.map(([u, v]) => {
        const [lx, ly, lz] = at(left + 3.6 + u, height - 11.4 + v);
        return [lx, ly + .42, lz + .61];
      }), cream, (time, p) => {
        const q = scanAt(time);
        return .98 * ease((q - p * .04 - letter * .035) / .16) *
          (1 - ease((q - .29) / .19));
      });
    });
    const column = left + 3.1;
    for (let i = 0; i < 5; i++) {
      const row = height - 18 - i * 3.6;
      if (row < 4) continue;
      const rowAt = i % 2 ? 8 : 3;
      lights.trace(split(at(column + 2.5, row), at(-left - rowAt, row), 10), ice, (time, p) => {
        const q = scanAt(time);
        const head = mix(height - 2, 2, ease(q / .72));
        return 1.04 * ease((row - head) / 2) * (1 - ease((q - .71) / .25)) *
          (.38 + .62 * crest(phase(time, 1.9, i * .043), p, .44));
      });
      lights.trace([at(column, row - .63), at(column + 1.16, row - .63), at(column + 1.16, row + .54),
        at(column, row + .54), at(column, row - .63)], amber, time => {
        const head = mix(height - 2, 2, ease(scanAt(time) / .72));
        return 1.32 * Math.max(0, 1 - Math.abs(head - row) / 5);
      });
    }

    // Short registration marks frame each oversized page without added screen overlays.
    for (const [side, row] of [[-1, 0], [1, height]]) {
      const edge = side * (width / 2 + 1.4);
      const v = row ? row + 1.05 : row - 1.05;
      lights.trace([at(edge - side * 3.9, v), at(edge, v), at(edge, v + (row ? -3.35 : 3.35))], ice,
        (time, p) => .58 + .29 * Math.sin(time * 1.45 + index + p));
    }
  });
  lights.trace(split([-106, 2.59, 58.18], [105, 2.59, 58.18], 45), ice,
    (time, p) => 1.08 * crest(phase(time, 8.8, .2), p, .16));
  return lights.mount();
}

export function installWestMotion(T, models) {
  const lights = [
    terminal(T, models[0]),
    opportunityBridge(T, models[1]),
    skillsExchange(T, models[2]),
    printworks(T, models[3])
  ];
  return (time, cameraX, lightGain = 1) => {
    for (const illuminate of lights) illuminate(time, cameraX, lightGain);
  };
}
