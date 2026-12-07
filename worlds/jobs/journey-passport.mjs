export const passportKey = 'aicanfeel.monumental.phase05.passport.v1';

export function readPassport(view) {
  try {
    const saved = JSON.parse(view.localStorage.getItem(passportKey));
    return Object.fromEntries(Object.entries(saved ?? {}).filter(([stop, entry]) =>
      /^[1-7]$/.test(stop) && ['ride', 'guide'].includes(entry?.mode) && Number.isFinite(entry.at)));
  } catch {
    return {};
  }
}

export function stampStop(view, number, mode) {
  if (!Number.isInteger(number) || number < 1 || number > 7 || !['ride', 'guide'].includes(mode)) return false;
  const saved = readPassport(view);
  if (Object.hasOwn(saved, number)) return true;
  saved[number] = { at: Date.now(), mode };
  try {
    view.localStorage.setItem(passportKey, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}

export function bindRailPassport(world) {
  const panelOrder = [0, 1, 2, 4, 5, 6, 7];
  let pending;
  let latest;
  let stable = 0;
  let started = 0;

  function tryStamp(now) {
    if (now - started > 7600 || world.hidden) return;
    const panel = world.querySelector('[data-panel="' + panelOrder[latest - 1] + '"]');
    if (!document.hidden && panel && Number(panel.style.opacity || (latest === 1 ? 1 : 0)) > .9) {
      if (!stable) stable = now;
      if (now - stable > 720) {
        stampStop(window, latest, 'ride');
        return;
      }
    } else {
      stable = 0;
    }
    pending = requestAnimationFrame(tryStamp);
  }

  function reached(event) {
    cancelAnimationFrame(pending);
    latest = event.detail.number;
    if (Object.hasOwn(readPassport(window), latest)) return;
    started = performance.now();
    stable = 0;
    pending = requestAnimationFrame(tryStamp);
  }

  addEventListener('mojobs:rail-stop', reached);
  addEventListener('pagehide', event => {
    if (event.persisted) return;
    cancelAnimationFrame(pending);
    removeEventListener('mojobs:rail-stop', reached);
  });
}
