import { installToolFinder } from './signal-search.mjs';

installToolFinder();
const stations = [
  { name: 'Career Terminal', copy: 'Start at the departure platform, where the night train begins its seven-stop journey through MO JOBS.', label: 'Visit the departure platform', url: './?stop=1' },
  { name: 'Opportunity Bridge', copy: 'Cross to the opportunities board. Search the London demo roles and compare the locations, schedules and requirements that matter to you.', label: 'Explore opportunities', url: './workspace.html?tab=opportunities&returnStop=2#career-panel' },
  { name: 'Skills Exchange', copy: 'Open a role and compare your experience with its requirements. Find the evidence you can use and the qualifications you still need.', label: 'Open match evidence', url: './workspace.html?tab=opportunities&returnStop=3#career-panel' },
  { name: 'Résumé Studio', copy: 'Turn real experience into a résumé and cover letter for a role. Review the result before downloading it to use in an application.', label: 'Build your profile', url: './workspace.html?tab=profile&returnStop=4#career-panel' },
  { name: 'Application Park', copy: 'See your saved opportunities and the stage you recorded for each one. Keep track of a follow-up, interview or next action.', label: 'Open the application tracker', url: './workspace.html?tab=applications&returnStop=5#career-panel' },
  { name: 'Employer Exchange', copy: 'Draft a role, review the example candidate pipeline and follow a listing through to an invoice draft in Revenue Control.', label: 'Visit the employer desk', url: './workspace.html?tab=employer&returnStop=6#career-panel' },
  { name: 'Career Hub', copy: 'The arrival platform brings both sides of MO JOBS together. Try the applicant or employer case file to see what each person would do next.', label: 'Open the case files', url: './case-files.html' }
];

const canvas = document.getElementById('observatory');
const frame = document.getElementById('observatory-frame');
const buttons = [...document.querySelectorAll('[data-station]')];
const orbitButton = document.querySelector('[data-orbit]');
const resetButton = document.querySelector('[data-overview]');
const message = document.getElementById('observatory-message');
const title = document.getElementById('observatory-title');
const copy = document.getElementById('observatory-copy');
const action = document.getElementById('observatory-link');
const signal = document.getElementById('observatory-signal');
const announcement = document.getElementById('observatory-live');
const preferences = matchMedia('(prefers-reduced-motion: reduce)');
const stationParameter = new URLSearchParams(location.search).get('station');
const firstStation = /^[1-7]$/.test(stationParameter ?? '') ? Number(stationParameter) - 1 : 0;
let selection = firstStation;
let rendererInteraction;

function updateStation(index, userAction) {
  const station = stations[index];
  selection = index;
  title.textContent = station.name;
  copy.textContent = station.copy;
  action.textContent = station.label;
  action.href = station.url;
  signal.textContent = 'Station ' + String(index + 1).padStart(2, '0') + ' / 07';
  buttons.forEach((button, i) => { button.setAttribute('aria-pressed', String(i === index)); });
  if (userAction) {
    announcement.textContent = station.name + '. ' + station.copy;
    rendererInteraction?.focus(index);
  }
}

for (const button of buttons) {
  button.addEventListener('click', () => updateStation(Number(button.dataset.station), true));
  button.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const active = Number(button.dataset.station);
    const adjacent = (active + (event.key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length;
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : adjacent;
    buttons[index].focus();
    updateStation(index, true);
  });
}
updateStation(firstStation, false);

function stillView() {
  document.documentElement.dataset.observatory = 'still';
  message.hidden = false;
}

function startRenderer(T, createObservatoryModel) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'default' });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(41, 1, .12, 160);
  scene.background = new T.Color('#080a0d');
  scene.fog = new T.FogExp2('#080a0d', .015);
  const model = createObservatoryModel(scene);
  const events = new AbortController();
  const { signal: abortSignal } = events;
  const centre = new T.Vector3();
  const target = new T.Vector3();
  const projected = new T.Vector3();
  const initialYaw = .84;
  const initialAngle = .68;
  const home = 31.1;
  let yaw = initialYaw;
  let wantedYaw = initialYaw;
  let angle = initialAngle;
  let wantedAngle = initialAngle;
  let distance = home;
  let wantedDistance = home;
  let auto = true;
  let previous = 0;
  let elapsed = 0;
  let activeFrame = 0;
  let drag;

  function resize() {
    const width = frame.clientWidth;
    const height = frame.clientHeight;
    if (!width || !height) return;
    const mobile = width < 730;
    const tall = width < height;
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.35 : 1.65));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.setViewOffset(width, height, mobile ? 0 : -width * .097, tall ? height * .029 : height * .026, width, height);
  }

  function autoOrbit(enabled) {
    auto = enabled;
    orbitButton.setAttribute('aria-pressed', String(enabled));
  }

  function draw(now) {
    const difference = previous ? Math.min(.04, Math.max(0, (now - previous) / 1000)) : .016;
    previous = now;
    elapsed += auto || !!drag ? difference : difference * .64;
    if (auto && !drag) wantedYaw += .09 * difference;
    const factor = 1 - Math.pow(.011, difference);
    yaw += (wantedYaw - yaw) * factor;
    angle += (wantedAngle - angle) * factor;
    distance += (wantedDistance - distance) * factor;
    centre.lerp(target, factor);
    const framing = Math.max(1, .93 / camera.aspect);
    const radius = distance * framing;
    camera.position.set(centre.x + Math.sin(yaw) * Math.cos(angle) * radius,
      centre.y + Math.sin(angle) * radius, centre.z + Math.cos(yaw) * Math.cos(angle) * radius);
    camera.lookAt(centre);
    model.animate(elapsed, selection, true);
    renderer.render(scene, camera);
    activeFrame = requestAnimationFrame(draw);
  }

  function focus(index) {
    autoOrbit(false);
    const point = model.signals[index].position;
    const heading = Math.atan2(point.x, point.z) + .24;
    const gap = heading - wantedYaw;
    wantedYaw += Math.atan2(Math.sin(gap), Math.cos(gap));
    wantedAngle = .52;
    wantedDistance = 25.6;
    target.set(point.x * .19, .27 + point.y * .11, point.z * .19);
  }

  function reset() {
    const gap = initialYaw - wantedYaw;
    wantedYaw += Math.atan2(Math.sin(gap), Math.cos(gap));
    wantedAngle = initialAngle;
    wantedDistance = home;
    target.set(0, 0, 0);
  }

  function locateStation(event) {
    const rect = canvas.getBoundingClientRect();
    let best = 28;
    let found = -1;
    model.signals.forEach(({ label }, index) => {
      projected.copy(label.position).project(camera);
      if (projected.z < -1 || projected.z > 1) return;
      const x = rect.left + (projected.x + 1) * .5 * rect.width;
      const y = rect.top + (1 - projected.y) * .5 * rect.height;
      const proximity = Math.hypot(x - event.clientX, y - event.clientY);
      if (proximity < best) {
        found = index;
        best = proximity;
      }
    });
    return found;
  }

  onPointer('pointerdown', event => {
    if (drag || event.button > 0) return;
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastY: event.clientY, orbiting: false };
    canvas.setPointerCapture(event.pointerId);
  });
  onPointer('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) {
      if (event.pointerType === 'mouse') canvas.dataset.hot = String(locateStation(event) >= 0);
      return;
    }
    if (!drag.orbiting && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 4) {
      drag.orbiting = true;
      autoOrbit(false);
    }
    if (drag.orbiting) {
      wantedYaw -= .0075 * (event.clientX - drag.lastX);
      wantedAngle = T.MathUtils.clamp(wantedAngle + .0042 * (event.clientY - drag.lastY), .12, 1.25);
    }
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
  });
  onPointer('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.orbiting) {
      const index = locateStation(event);
      if (index !== -1) updateStation(index, true);
    }
    drag = undefined;
  });
  onPointer('lostpointercapture', () => { drag = undefined; });
  onPointer('pointerleave', () => { delete canvas.dataset.hot; });

  function onPointer(type, listener) {
    canvas.addEventListener(type, listener, { signal: abortSignal });
  }

  orbitButton.addEventListener('click', () => {
    if (!auto) reset();
    autoOrbit(!auto);
  }, { signal: abortSignal });
  resetButton.addEventListener('click', () => {
    autoOrbit(false);
    reset();
  }, { signal: abortSignal });

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(frame);
  resize();
  if (firstStation !== 0) focus(firstStation);

  function suspend() {
    cancelAnimationFrame(activeFrame);
    activeFrame = 0;
    previous = 0;
  }

  function resume() {
    if (!activeFrame && !document.hidden) activeFrame = requestAnimationFrame(draw);
  }

  function dispose() {
    suspend();
    resizeObserver.disconnect();
    events.abort();
    model.world.traverse(object => {
      object.geometry?.dispose();
      object.material?.map?.dispose();
      object.material?.dispose();
    });
    renderer.dispose();
    rendererInteraction = undefined;
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    dispose();
    stillView();
  }, { signal: abortSignal, once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
    else resume();
  }, { signal: abortSignal });
  preferences.addEventListener('change', event => {
    if (event.matches) {
      dispose();
      stillView();
    }
  }, { signal: abortSignal });
  addEventListener('pagehide', event => { if (!event.persisted) dispose(); }, { signal: abortSignal });

  document.documentElement.dataset.observatory = 'live';
  resume();
  return { focus };
}

if (preferences.matches) {
  stillView();
} else {
  Promise.all([import('./rail/vendor/three@0.160.0/build/three.module.js'), import('./observatory-model.mjs')])
    .then(([T, { createObservatoryModel }]) => {
      if (preferences.matches) stillView();
      else rendererInteraction = startRenderer(T, createObservatoryModel);
    }).catch(stillView);
}
