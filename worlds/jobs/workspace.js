import { renderCareer } from './career.js';
import { installToolFinder } from './signal-search.mjs';

installToolFinder();
const mount = document.getElementById('career-panel');
const tabs = new Set(['opportunities', 'profile', 'applications', 'employer']);
const returnStop = new URLSearchParams(location.search).get('returnStop');
if (/^[1-7]$/.test(returnStop ?? '')) {
  const returnLink = document.querySelector('[data-return-to-rail]');
  returnLink.href = './?stop=' + returnStop;
  returnLink.lastChild.nodeValue = ' Back to stop ' + returnStop;
}
function currentTab() {
  const tab = new URLSearchParams(location.search).get('tab');
  return tabs.has(tab) ? tab : 'opportunities';
}

function syncTab(tab) {
  const url = new URL(location.href);
  url.searchParams.set('tab', tab);
  history.replaceState(null, '', url);
  for (const link of document.querySelectorAll('[data-career-tab]')) {
    if (link.dataset.careerTab === tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

const career = renderCareer(mount, { initialTab: currentTab(), onTabChange: syncTab });
syncTab(currentTab());

for (const link of document.querySelectorAll('[data-career-tab]')) {
  link.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const url = new URL(location.href);
    url.hash = 'career-panel';
    history.replaceState(null, '', url);
    career.open(link.dataset.careerTab);
    mount.scrollIntoView({ block: 'start' });
    const target = mount.querySelector('[aria-current="page"], [aria-selected="true"], h2');
    if (target) {
      if (!target.matches('a[href], button, input, [tabindex]')) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  });
}

if (location.hash === '#career-panel') mount.scrollIntoView({ block: 'start' });
