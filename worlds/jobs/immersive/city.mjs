import { districts, unplaced, samples, districtOf } from './city-data.mjs';

const liveOrigin = 'https://monumental-mo-jobs-live.globalgupta14.chatgpt.site';
const publicCity = 'https://global0809.github.io/monumental-phase05-inside-the-job-v8/immersive/city.html';
const mode = new URLSearchParams(location.search).get('mode');
const hosted = location.origin === liveOrigin;
const localWorkbench = ['127.0.0.1', 'localhost'].includes(location.hostname) && location.port === '47515';
const live = (hosted && mode !== 'sample') || (localWorkbench && mode === 'live');
const liveBase = (hosted || (localWorkbench && live)) ? location.origin : liveOrigin;
const workModes = { onsite: 'On-site', hybrid: 'Hybrid', remote: 'Remote' };
const employment = { permanent: 'Permanent', part_time: 'Part-time', contract: 'Contract', internship: 'Internship', freelance: 'Freelance', temporary: 'Temporary' };
const pageSize = 60;
const allDistricts = [{ id: 'all', label: 'All locations' }, ...districts, ...unplaced];

function element(tag, settings = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(settings)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

const map = document.querySelector('#city-map');
const markers = document.querySelector('#city-markers');
const filters = document.querySelector('#city-filters');
const districtNav = document.querySelector('#city-districts');
const resultList = document.querySelector('#city-role-list');
const countText = document.querySelector('#city-results-info');
const empty = document.querySelector('#city-empty');
const more = document.querySelector('#city-more');
const mapTitle = document.querySelector('#city-map-title');
const mapNote = document.querySelector('#city-map-note');
const mapTip = document.querySelector('#city-map-tip');
const liveLink = document.querySelector('#city-live');

let selected = 'all';
let visibleJobs = [];
let totalJobs = 0;
let nextOffset = 0;
let activeCriteria;
let searchInProgress = false;
let apiError = false;
let loadingController;
let stage;
const beacons = new Map();
const tabs = new Map();

if (live) {
  map.dataset.live = 'true';
  const modeLabel = document.querySelector('#city-map-mode');
  modeLabel.lastChild.textContent = ' Published roles';
  liveLink.href = hosted ? publicCity : '?mode=sample';
  liveLink.firstChild.textContent = 'Explore sample city ';
} else {
  liveLink.href = new URL('/immersive/city.html?mode=live', liveOrigin).href;
}

function sceneCounts() {
  const counts = { all: visibleJobs.length };
  for (const job of visibleJobs) {
    const district = districtOf(job);
    counts[district] = (counts[district] || 0) + 1;
  }
  return counts;
}

function selectDistrict(id, { refocus = false } = {}) {
  selected = id;
  const district = districts.find(item => item.id === id);
  stage?.focus(district?.position);
  render();
  if (refocus) tabs.get(id).focus({ preventScroll: true });
}

for (const district of allDistricts) {
  const count = element('span', { 'aria-hidden': 'true' }, '0');
  const tab = element('button', { type: 'button', 'data-district': district.id }, district.label, count);
  tab.addEventListener('click', () => selectDistrict(district.id));
  tabs.set(district.id, tab);
  districtNav.append(tab);
  if (!district.position) continue;
  const beaconCount = element('strong', { 'aria-hidden': 'true' }, '0');
  const marker = element('button', { class: 'city-marker', type: 'button', 'data-district': district.id }, district.label, beaconCount);
  marker.style.left = district.placement[0] + '%';
  marker.style.top = district.placement[1] + '%';
  marker.addEventListener('click', () => selectDistrict(district.id, { refocus: true }));
  beacons.set(district.id, marker);
  markers.append(marker);
}

document.querySelector('#city-reset').addEventListener('click', () => selectDistrict('all'));

function salaryText(job) {
  const { salaryMin: min, salaryMax: max, currency = 'GBP' } = job;
  if (min == null && max == null) return 'Pay not listed';
  const money = amount => new Intl.NumberFormat('en-GB', {
    style: 'currency', currency: /^[A-Z]{3}$/.test(currency) ? currency : 'GBP', maximumFractionDigits: 0
  }).format(amount);
  if (min == null) return 'Up to ' + money(max);
  if (max == null) return 'From ' + money(min);
  return min === max ? money(min) : [money(min), money(max)].join('–');
}

function roleCard(job) {
  const placement = [job.location, workModes[job.workMode], employment[job.employmentType]].filter(Boolean).join(' · ');
  const inside = new URL('./workplace.html', location.href);
  inside.searchParams.set(live ? 'job' : 'set', live ? job.id : job.set);
  const details = element('div', {},
    element('h3', {}, job.title),
    element('p', {}, (live ? job.organisationName : 'Sample listing') + ' · ' + placement));
  const pay = element('div', {}, element('p', { class: 'city-role-pay' }, salaryText(job)));
  const actions = element('div', {});
  if (job.workMode !== 'remote') {
    const label = live ? 'Plan commute' : 'London commute tool';
    actions.append(element('a', { class: 'city-role-commute', href: liveBase + '/live/opportunities.html?view=commute' }, label));
  }
  actions.append(element('a', {
    class: 'city-action', href: inside.href, 'aria-label': 'Step inside ' + job.title
  }, 'Step inside ', element('b', { 'aria-hidden': 'true' }, '↗')));
  return element('li', { class: 'city-role' }, details, pay, actions);
}

function render() {
  const counts = sceneCounts();
  const results = selected === 'all' ? visibleJobs : visibleJobs.filter(job => districtOf(job) === selected);
  const label = allDistricts.find(district => district.id === selected).label;
  mapTitle.textContent = selected === 'all' ? 'Greater London' : label;
  mapNote.textContent = selected === 'remote' ? 'Roles worked remotely'
    : selected === 'other' ? 'Locations outside the mapped districts'
      : 'Schematic · Select a beacon to focus';
  for (const district of allDistricts) {
    const count = counts[district.id] || 0;
    const tab = tabs.get(district.id);
    const aria = district.label + ', ' + count + (count === 1 ? ' listed role' : ' listed roles');
    tab.setAttribute('aria-pressed', String(selected === district.id));
    tab.setAttribute('aria-label', aria);
    tab.lastChild.textContent = count;
    const beacon = beacons.get(district.id);
    if (beacon) {
      beacon.dataset.activity = String(count > 0);
      beacon.lastChild.textContent = count;
      beacon.setAttribute('aria-pressed', String(selected === district.id));
      beacon.setAttribute('aria-label', aria);
    }
  }
  stage?.setActivity(counts, selected);
  resultList.replaceChildren(...results.map(roleCard));
  const plural = results.length === 1 ? ' role' : ' roles';
  countText.textContent = searchInProgress ? 'Searching ' + (live ? 'published jobs' : 'sample jobs') + '…'
    : apiError ? 'Could not load all published jobs.'
      : (selected === 'all' && totalJobs > visibleJobs.length ? results.length + ' of ' + totalJobs : results.length)
        + (live ? ' published' : ' sample') + plural + (selected === 'all' ? '' : ' · ' + label);
  empty.hidden = searchInProgress || results.length > 0;
  empty.textContent = apiError ? 'The live job board did not respond. Try searching again or open Live Hiring.'
    : selected !== 'all' ? 'No matching roles in this district. Choose All locations or adjust your search.'
      : live ? 'No published jobs match your search. Adjust the filters or check again later.'
        : 'No sample jobs match your search. Try editor, technician or an empty search.';
  more.hidden = !live || totalJobs <= nextOffset || nextOffset > 10000;
  more.disabled = searchInProgress;
}

function queryFilters() {
  const query = new URLSearchParams();
  for (const [name, value] of new FormData(filters)) {
    if (String(value).trim()) query.set(name, String(value).trim());
  }
  return query;
}

async function search({ append = false } = {}) {
  const criteria = append ? new URLSearchParams(activeCriteria) : queryFilters();
  if (!live) {
    const query = criteria.get('q')?.toLowerCase();
    const work = criteria.get('workMode');
    const floor = Number(criteria.get('minSalary') || 0);
    visibleJobs = samples.filter(job => (!work || job.workMode === work) && job.salaryMax >= floor
      && (!query || [job.title, job.description, job.organisationName].join(' ').toLowerCase().includes(query)));
    totalJobs = visibleJobs.length;
    render();
    return;
  }
  loadingController?.abort();
  const controller = new AbortController();
  loadingController = controller;
  if (!append) {
    activeCriteria = new URLSearchParams(criteria);
    visibleJobs = [];
    totalJobs = 0;
    nextOffset = 0;
  }
  criteria.set('limit', pageSize);
  criteria.set('offset', nextOffset);
  searchInProgress = true;
  apiError = false;
  render();
  try {
    const response = await fetch('/api/jobs?' + criteria, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Live search unavailable');
    const data = await response.json();
    if (!Array.isArray(data.jobs) || !Number.isFinite(data.total)) throw new Error('Invalid live response');
    if (loadingController !== controller) return;
    const ids = new Set(visibleJobs.map(job => job.id));
    visibleJobs = visibleJobs.concat(data.jobs.filter(job => !ids.has(job.id)));
    totalJobs = data.total;
    nextOffset = data.jobs.length ? nextOffset + data.jobs.length : totalJobs;
  } catch {
    if (controller.signal.aborted) return;
    apiError = true;
  } finally {
    if (loadingController === controller) {
      searchInProgress = false;
      render();
    }
  }
}

filters.addEventListener('submit', event => {
  event.preventDefault();
  search();
});
more.addEventListener('click', () => search({ append: true }));
search();

function showFallback() {
  map.dataset.webgl = 'fallback';
  mapTip.textContent = 'Use district beacons to explore';
  for (const district of districts) {
    const marker = beacons.get(district.id);
    marker.style.left = district.placement[0] + '%';
    marker.style.top = district.placement[1] + '%';
    marker.hidden = false;
  }
}

import('./city-scene.mjs').then(({ createCityScene }) => {
  const canvas = document.querySelector('#city-canvas');
  stage = createCityScene(canvas, districts, beacons, showFallback);
  map.dataset.webgl = 'ready';
  stage.setActivity(sceneCounts(), selected);
  stage.focus(districts.find(district => district.id === selected)?.position);
}).catch(showFallback);

