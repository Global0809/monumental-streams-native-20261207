const stationNotes = [
  ['Career Terminal', 'The departure clock comes to life.'],
  ['Opportunity Bridge', 'Light travels along the Thames crossing.'],
  ['Skills Exchange', 'Credential panels light in sequence.'],
  ['Résumé Studio', 'A scanner sweeps across the CVs.'],
  ['Application Park', 'Signals step through the four application gates.'],
  ['Employer Exchange', 'Interview traffic lights the bridge between towers.'],
  ['Career Hub', 'A London clock unfolds above the arrival platform.']
];

export function bindGuidedRide(world) {
  const start = world.querySelector('[data-rail-tour]');
  const dock = world.querySelector('[data-rail-tour-dock]');
  const pause = dock.querySelector('button');
  const announcement = dock.querySelector('[role="status"]');
  const lighting = world.querySelector('[data-rail-lights]');
  const stops = [...world.querySelectorAll('[data-go]')];
  const events = new AbortController();
  const signal = events.signal;
  let timer = null;
  let playing = false;

  function stopRide(restoreFocus = false) {
    if (!playing) return;
    clearTimeout(timer);
    playing = false;
    dock.hidden = true;
    if (restoreFocus || document.activeElement === pause) {
      world.querySelector('[data-go][aria-current="step"]')?.focus({ preventScroll: true });
    }
  }

  function move(next) {
    if (!playing || document.hidden) return stopRide();
    const stop = stops[next];
    const [station, note] = stationNotes[next];
    announcement.querySelector('span').textContent = 'Guided ride · ' + (next + 1) + ' of ' + stops.length;
    announcement.querySelector('strong').textContent = station;
    announcement.querySelector('small').textContent = note;
    stop.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    timer = setTimeout(() => next + 1 < stops.length ? move(next + 1) : stopRide(), 6600);
  }

  start.addEventListener('click', () => {
    if (playing) return;
    const menu = start.closest('details');
    if (menu) menu.open = false;
    playing = true;
    dock.hidden = false;
    move(0);
    pause.focus({ preventScroll: true });
  }, { signal });
  lighting.addEventListener('click', () => {
    const soft = world.dataset.lighting !== 'soft';
    world.dataset.lighting = soft ? 'soft' : 'full';
    lighting.setAttribute('aria-pressed', String(soft));
  }, { signal });
  pause.addEventListener('click', () => stopRide(true), { signal });
  const interrupt = event => {
    if (!dock.contains(event.target) && !start.contains(event.target)) stopRide();
  };
  addEventListener('pointerdown', interrupt, { signal, passive: true });
  addEventListener('wheel', interrupt, { signal, passive: true });
  addEventListener('keydown', event => {
    if (playing && event.key === 'Escape') {
      event.stopPropagation();
      stopRide(true);
    }
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) stopRide();
  }, { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopRide();
  }, { signal });
  return () => {
    stopRide();
    events.abort();
  };
}
