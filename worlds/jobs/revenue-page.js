import { renderRevenue } from './revenue.js';
import { listingRevenueDraft } from './career.js';
import { installToolFinder } from './signal-search.mjs';

installToolFinder();
const params = new URLSearchParams(location.search);
const sourceDraft = params.has('listing') ? listingRevenueDraft(window, params.get('listing')) : undefined;
renderRevenue(document.getElementById('ledger'), { sourceDraft });

const form = document.getElementById('scenario-form');
const meter = form.querySelector('[data-scenario-rows]');
const mix = form.querySelector('[data-scenario-mix]');
const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 1 });
const scenario = [
  { label: 'Job listings', units: 24, price: 149 },
  { label: 'Employer subscriptions', units: 10, price: 279 },
  { label: 'Recruitment placements', units: 3, price: 890 },
  { label: 'Career fair sponsors', units: 2, price: 1200 }
];
const fields = scenario.map(({ label, units, price }, index) => {
  const row = document.createElement('div');
  row.className = 'scenario-row';
  const title = document.createElement('strong');
  title.textContent = label;
  title.dataset.tone = index;
  const volume = createField(label, 'Units per month', units, 50000, '1');
  const rate = createField(label, 'Price per unit in GBP', price, 1000000, '0.01');
  const subtotal = document.createElement('output');
  subtotal.setAttribute('aria-label', label + ' monthly estimate');
  subtotal.setAttribute('aria-live', 'off');
  row.append(title, volume.label, rate.label, subtotal);
  meter.append(row);
  const segment = document.createElement('span');
  segment.dataset.tone = index;
  segment.setAttribute('aria-hidden', 'true');
  mix.append(segment);
  return { label, volume: volume.input, rate: rate.input, subtotal, segment };
});

function createField(stream, unit, value, max, step) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  const caption = document.createElement('span');
  caption.textContent = unit;
  input.type = 'number';
  input.inputMode = step === '1' ? 'numeric' : 'decimal';
  input.min = '0';
  input.max = String(max);
  input.step = step;
  input.defaultValue = String(value);
  input.setAttribute('aria-label', stream + ' ' + unit.toLowerCase());
  label.append(caption, input);
  return { label, input };
}

function boundedValue(input) {
  return Math.max(0, Math.min(Number(input.max), input.valueAsNumber || 0));
}

function calculate() {
  const values = fields.map(({ volume, rate, subtotal }) => {
    const value = Math.floor(boundedValue(volume)) * Math.round(boundedValue(rate) * 100);
    subtotal.value = money.format(value / 100);
    return value;
  });
  const pence = values.reduce((total, value) => total + value, 0);
  const description = fields.map(({ label, segment }, index) => {
    const share = pence ? values[index] / pence : 0;
    segment.style.flexGrow = share;
    return label + ' ' + percent.format(share);
  }).join(', ');
  mix.setAttribute('aria-label', pence ? description : 'No revenue at these assumptions');
  document.getElementById('monthly-scenario').value = money.format(pence / 100);
  document.getElementById('annual-scenario').value = money.format(pence * 12 / 100);
}
form.addEventListener('input', calculate);
form.addEventListener('reset', () => requestAnimationFrame(calculate));
form.addEventListener('submit', event => event.preventDefault());
calculate();
