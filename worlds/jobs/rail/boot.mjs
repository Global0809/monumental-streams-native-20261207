import { RailScene } from './scene.mjs';
import { bindGuidedRide } from './guided-ride.mjs';
import { bindRailPassport } from '../journey-passport.mjs';
import { installToolFinder } from '../signal-search.mjs';

const world = document.getElementById('rail-world');
const fallback = document.getElementById('rail-fallback');
const forceMotion = new URL(location.href).searchParams.get('motion') === 'full';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches && !forceMotion;
let unbindGuidedRide;

installToolFinder();
if (!reduced) bindRailPassport(world);

function showFallback(offeredRide = false) {
  unbindGuidedRide?.();
  world.hidden = true;
  fallback.hidden = false;
  fallback.querySelector('[data-rail-full]').hidden = !offeredRide;
  document.documentElement.dataset.rail = 'fallback';
  window.dispatchEvent(new CustomEvent('mojobs:rail-ready', {detail:{view:'reading'}}));
}

if (reduced) {
  showFallback(true);
} else {
  const canvas = world.querySelector('canvas');
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    scene.componentWillUnmount();
    showFallback();
  });

  const updateStop = (index, title) => {
    const markers = [...world.querySelectorAll('[data-go]')];
    const labels = [...world.querySelectorAll('[data-stl]')];
    markers.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    labels.forEach((label, i) => { label.dataset.on = i === index ? '1' : ''; });
    window.dispatchEvent(new CustomEvent('mojobs:rail-stop', {detail:{number:index+1,title}}));
  };

  const scene = new RailScene(world, { onFailure: () => showFallback(), onStop: updateStop });
  const trackLoading = world.querySelector('[data-loading]');
  const ready = new MutationObserver(() => {
    if (trackLoading.style.visibility !== 'hidden') return;
    ready.disconnect();
    world.classList.add('rail-started');
    document.documentElement.dataset.rail = 'cinematic';
    unbindGuidedRide=bindGuidedRide(world);
    window.dispatchEvent(new CustomEvent('mojobs:rail-ready', {detail:{view:'cinematic'}}));
  });
  ready.observe(trackLoading,{attributes:true,attributeFilter:['style']});
  world.hidden = false;
  fallback.hidden = true;
  scene.componentDidMount();
  world.querySelector('[data-direct]').addEventListener('keydown',event => {
    const menu = event.target.closest('details[open]');
    if (event.key === 'Escape' && menu) {
      event.stopPropagation();
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  addEventListener('pagehide',event => {
    if (!event.persisted) {
      unbindGuidedRide?.();
      scene.componentWillUnmount();
    }
  });
}
