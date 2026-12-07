import { buildDeparture, buildOpportunityBridge, buildSkillsArena } from './mo-jobs-departure.mjs';
import { buildResumeStudio, buildApplicationPark } from './mo-jobs-studios.mjs';
import { buildRecruitmentExchange, buildArrivalTerminal } from './mo-jobs-arrival.mjs';
import { installWestMotion } from './mo-jobs-motion-west.mjs';
import { installEastMotion } from './mo-jobs-motion-east.mjs';
import { installHubFinale } from './hub-finale.mjs';

const stations = [
  ['career-terminal', buildDeparture, [-90, -2, 200]],
  ['opportunity-bridge', buildOpportunityBridge, [350, 0, 0]],
  ['skills-exchange', buildSkillsArena, [1050, 0, 140]],
  ['resume-studio', buildResumeStudio, [3165, 0, -235]],
  ['application-park', buildApplicationPark, [5300, 0, 250]],
  ['recruitment-exchange', buildRecruitmentExchange, [7780, -1, -253]],
  ['career-hub', buildArrivalTerminal, [9040, -1, -71]]
];

function addLines(T, root, name, vertices, color, opacity) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  const material = new T.LineBasicMaterial({
    color,
    opacity,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false
  });
  const mesh = new T.LineSegments(geometry, material);
  mesh.name = name;
  root.add(mesh);
  return material;
}

function addDistricts(T, root) {
  const structures = [];
  const windows = [];
  const segment = (array, ax, ay, az, bx, by, bz) => array.push(ax,ay,az,bx,by,bz);
  let state = 5303;
  const random = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  const districts = [
    [1530, 2670, 185, 565],
    [1710, 2500, -600, -320],
    [3510, 4440, 110, 495],
    [3590, 4610, -700, -325],
    [5390, 6320, -540, -220],
    [6170, 7280, 142, 675],
    [6330, 7440, -655, -365],
    [7990, 8770, 120, 560]
  ];
  for (const [start, end, left, right] of districts) {
    for (let row = 0; row < 2; row++) {
      const depth = (right - left) / 2;
      for (let x = start + row * 37; x < end; x += 56 + random() * 53) {
        const z = left + row * depth + random() * depth * .66;
        const w = 21 + random() * 36, d = 24 + random() * 38;
        const h = 10 + random() ** 1.6 * 41;
        const y = -6;
        const top = y + h;
        const edges = [[x,z],[x+w,z],[x+w,z+d],[x,z+d]];
        edges.forEach(([ax,az], index) => {
          const [bx,bz] = edges[(index+1)%edges.length];
          segment(structures, ax,y,az, bx,y,bz);
          segment(structures, ax,top,az, bx,top,bz);
          segment(structures, ax,y,az, ax,top,az);
        });
        const ridge = top + Math.min(w,d) * .16;
        segment(structures, x,top,z, x,ridge,z+d*.5);
        segment(structures, x,ridge,z+d*.5, x+w,ridge,z+d*.5);
        segment(structures, x+w,ridge,z+d*.5, x+w,top,z+d);
        const face = z > 0 ? z-.12 : z+d+.12;
        for(let floor=y+5;floor<top-2;floor+=6) {
          for (let column=x+4;column<x+w-4;column+=7) {
            if (random()>.42) continue;
            segment(windows,column,floor,face,column+2.4,floor,face);
          }
        }
      }
    }
  }
  addLines(T,root,'London terraces and workshops',structures,'#43596e',.27);
  addLines(T,root,'Lit clerestory and windows',windows,'#f2c087',.38);
}

function addRailMarkers(T, root) {
  const signalRanges = [
    [1430, 2930, '#f0c48a'],
    [3400, 5000, '#8fd8ff'],
    [5480, 7080, '#b6e3a1'],
    [7610, 8610, '#ffaf8c']
  ];
  return signalRanges.map(([start, end, color]) => {
    const mask = [];
    for (let x=start; x<end; x+=96) {
      const z=-40;
      mask.push(x,.28,z+2.25,x+13,.28,z+2.25, x,.28,z-2.25,x+13,.28,z-2.25);
    }
    const material = addLines(T,root,'Wayfinding lights',mask,color,.32);
    return { start, end, material };
  });
}

export function installCareerEnvironments(T, scene) {
  const layout = new T.Group();
  layout.name = 'Monumental Streams · MO JOBS';
  const models = [];
  for (const [id, build, place] of stations) {
    const model = build(T);
    model.name = id;
    model.position.set(...place);
    layout.add(model);
    models.push(model);
  }
  addDistricts(T, layout);
  const markers = addRailMarkers(T, layout);
  const motion = [installWestMotion(T, models), installEastMotion(T, models)];
  scene.add(layout);
  const finale = installHubFinale(T, models[6]);
  return { models, markers, motion, finale };
}

export function updateCareerEnvironments(world, time, x, lightGain = 1, atArrival = false) {
  for (const { start, end, material } of world.markers) {
    const near = x > start - 130 && x < end + 130;
    material.opacity = near ? .27 + (.17 + .12 * Math.sin(time * 2)) * lightGain : .22;
  }
  for (const model of world.models) {
    model.userData.update?.(time, x - model.position.x);
  }
  for (const animate of world.motion) animate(time, x, lightGain);
  world.finale(time, x, lightGain, atArrival);
}
