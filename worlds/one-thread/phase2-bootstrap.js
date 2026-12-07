// The WebGL experience loads after a lightweight capability check.
import './chapter-menu.js';
const fieldGuide = new URL('./guide.html', document.baseURI);
const route = new URL(location.href);
if (['flight','pass'].includes(route.searchParams.get('shot'))) fieldGuide.hash = 'splicer-reel';
const recovery = document.getElementById('phase2-recovery');
const underGate = [document.getElementById('ui'),document.getElementById('footer')].filter(Boolean);
underGate.forEach(element => {element.inert = true;});
let keyboardEntry = false;
function rememberEntry(event) {
  if (event.target.closest?.('#loader [data-enter]')) keyboardEntry = event.detail === 0;
}
document.addEventListener('click',rememberEntry,true);
const gateState = new MutationObserver(() => {
  if (document.documentElement.matches('.gate,.particle-revealing')) return;
  gateState.disconnect();
  document.removeEventListener('click',rememberEntry,true);
  underGate.forEach(element => {element.inert = false;});
  if (keyboardEntry) document.querySelector('.mark')?.focus({preventScroll:true});
});
gateState.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
const requestedChapter = route.searchParams.get('chapter');
if (/^[1-6]$/.test(requestedChapter ?? '')) {
  const observer = new MutationObserver(() => {
    if (document.documentElement.classList.contains('gate')) return;
    observer.disconnect();
    requestAnimationFrame(() => {
      // The reference's first index mark is the opening crossfade. A guide deep link
      // lands just beyond it, where the first chapter heading is fully readable.
      if (requestedChapter === '1') {
        scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*0.059,behavior:'smooth'});
      } else {
        window.dispatchEvent(new CustomEvent('phase2:jump',{detail:{index:Number(requestedChapter)}}));
      }
    });
  });
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
}

function offerGuide(reason) {
  recovery.hidden = false;
  recovery.textContent = 'Open the chapter guide';
  recovery.title = reason;
}
window.addEventListener('phase2:error', () => offerGuide('The 3D scene could not start on this device.'));

async function boot() {
  if (route.searchParams.get('view') === 'guide') {
    location.replace(fieldGuide);
    return;
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && route.searchParams.get('motion') !== 'full') {
    fieldGuide.searchParams.set('view','reduced');
    location.replace(fieldGuide);
    return;
  }
  const canvas = document.createElement('canvas');
  let gl;
  try {gl = canvas.getContext('webgl2',{alpha:false,antialias:false});} catch {}
  if (!gl) {
    fieldGuide.searchParams.set('view','basic');
    location.replace(fieldGuide);
    return;
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  document.getElementById('gl')?.addEventListener('webglcontextlost', () => offerGuide('Graphics paused. The chapter guide is available.'));
  try {
    await import('./assets/phase2.js?v=434c203029');
  } catch (error) {
    console.error('Phase 2 could not start its scene.', error);
    offerGuide('The cinematic view could not start.');
    return;
  }
  const recoveryCheck = setTimeout(() => {
    const loader = document.getElementById('loader');
    const enter = loader?.querySelector('[data-enter]');
    if (loader && loader.getBoundingClientRect().height > 0 && (!enter || getComputedStyle(enter.parentElement).pointerEvents === 'none')) {
      offerGuide('You can open the chapter guide while the cinematic view prepares.');
    }
  },20000);
  document.addEventListener('click', event => {
    if (event.target.closest('[data-enter]')) {clearTimeout(recoveryCheck);recovery.hidden = true;}
  });
}
boot();

