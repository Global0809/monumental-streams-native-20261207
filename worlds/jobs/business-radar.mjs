import { readRevenueWorkspace } from './revenue.js';
import { REVENUE_KEY, REVENUE_STREAMS, daysAfter, formatRevenue, formatRevenueDate, localDate, poundsFromPence, revenueCSV, revenueStatusAt } from './revenue-data.js';
import { installToolFinder } from './signal-search.mjs';

installToolFinder();
const amountLimit = 99_999_999_999;
const assumptionsKey = 'aicanfeel.monumental.phase05.radar.v1';
const integer = new Intl.NumberFormat('en-GB');
const shortMoney = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', notation: 'compact', maximumFractionDigits: 1 });
const byId = id => document.getElementById(id);
const runway = byId('runway-form');
const breakEven = byId('break-form');
const cashChart = byId('cash-chart');
const monthControl = byId('cash-month');
const transfer = byId('transfer-model');
const collectionsFilter = byId('collections-filter');
const ledgerModes = [...document.querySelectorAll('[data-ledger-mode]')];
const priorities = {
  overdue: 'Overdue',
  upcoming: 'Due soon',
  later: 'Due later',
  undated: 'No due date'
};
const pageSize = 15;
let chartPoints = [];
let transferValues = null;
let mode = new URLSearchParams(location.search).get('view') === 'sample' ? 'sample' : 'saved';
let filteredRecords = [];
let collectionPage = 0;

function moneyInPence(input) {
  const match = input.value && input.value.match(/^(\d{0,9})(?:\.(\d{1,2}))?$/);
  const pence = match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')) : null;
  if (pence === null) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
  return pence;
}

function assumptions(form, names) {
  return Object.fromEntries(names.map(name => [name, form.elements.namedItem(name).value]));
}

const runwayNames = ['opening', 'receipts', 'expenses', 'months'];
const breakNames = ['fixed', 'price', 'variable', 'units'];

function rememberAssumptions() {
  try {
    localStorage.setItem(assumptionsKey, JSON.stringify({
      runway: assumptions(runway, runwayNames),
      breakEven: assumptions(breakEven, breakNames)
    }));
  } catch {
    // The calculator remains usable where writing browser storage is blocked.
  }
}

function restoreAssumptions() {
  try {
    const data = JSON.parse(localStorage.getItem(assumptionsKey));
    for (const [form, values, fields] of [[runway, data?.runway, runwayNames], [breakEven, data?.breakEven, breakNames]]) {
      for (const name of fields) {
        const input = form.elements.namedItem(name);
        const previous = input.value;
        if (typeof values?.[name] !== 'string') continue;
        input.value = values[name];
        if (!input.value || !input.validity.valid) input.value = previous;
      }
    }
  } catch {
    // Fresh defaults are available when the browser has no usable model.
  }
}

function cell(tag, value, className = '') {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

function cashProjection(opening, receipts, expenses, months) {
  return Array.from({ length: months + 1 }, (_, month) => ({
    month,
    expected: opening + month * (receipts - expenses),
    delayed: opening + Math.max(0, month - 1) * receipts - month * expenses
  }));
}

function firstShortfall(points, key) {
  return points.find(point => point[key] < 0)?.month;
}

function showRunway() {
  const opening = moneyInPence(runway.elements.opening);
  const receipts = moneyInPence(runway.elements.receipts);
  const expenses = moneyInPence(runway.elements.expenses);
  const months = Number(runway.elements.months.value);
  const valid = [opening, receipts, expenses].every(value => value !== null);
  byId('runway-error').hidden = valid;
  chartPoints = valid ? cashProjection(opening, receipts, expenses, months) : [];
  const last = chartPoints.at(-1);
  for (const [id, key] of [['cash-closing', 'expected'], ['cash-delayed', 'delayed']]) {
    const output = byId(id);
    output.value = last ? formatRevenue(last[key]) : '—';
    output.dataset.negative = String(!!last && last[key] < 0);
  }
  const alert = byId('cash-alert');
  const expected = firstShortfall(chartPoints, 'expected');
  const delayed = firstShortfall(chartPoints, 'delayed');
  const warnings = [];
  if (expected) warnings.push('On-time shortfall in month ' + expected);
  if (delayed) warnings.push('Delayed shortfall in month ' + delayed);
  alert.dataset.negative = String(warnings.length > 0);
  alert.textContent = valid ? warnings.join(' · ') || 'No closing cash shortfall over the selected period.' : '';
  const previousMax = Number(monthControl.max);
  const previousMonth = Number(monthControl.value);
  monthControl.max = String(months);
  if (previousMonth === previousMax) monthControl.value = String(months);
  monthControl.disabled = !valid;
  const rows = chartPoints.map(point => {
    const row = document.createElement('tr');
    const heading = cell('th', point.month ? 'Month ' + point.month : 'Opening');
    heading.scope = 'row';
    row.append(heading, cell('td', formatRevenue(point.expected)), cell('td', formatRevenue(point.delayed)));
    return row;
  });
  byId('cash-balances').replaceChildren(...rows);
  draw();
}

function draw() {
  const selected = chartPoints[Number(monthControl.value)];
  const pointLabel = byId('cash-month-value');
  const position = selected?.month ? 'Month ' + selected.month : 'Opening';
  pointLabel.value = selected ? position + ' · ' + formatRevenue(selected.expected) + ' on time / ' + formatRevenue(selected.delayed) + ' delayed' : '—';
  if (selected) monthControl.setAttribute('aria-valuetext', position);
  const box = cashChart.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const deviceScale = Math.min(window.devicePixelRatio || 1, 2);
  canvasSize(cashChart, box, deviceScale);
  const context = cashChart.getContext('2d');
  if (!context) return;
  context.setTransform(deviceScale, 0, 0, deviceScale, 0, 0);
  const { width, height } = box;
  context.clearRect(0, 0, width, height);
  if (!chartPoints.length) return;
  const values = chartPoints.flatMap(({ expected, delayed }) => [expected, delayed]);
  const min = Math.min(0, ...values);
  const max = Math.max(100, ...values);
  const left = width < 380 ? 57 : 76;
  const top = 18;
  const bottom = height - 25;
  const right = width - 13;
  const months = chartPoints.at(-1).month;
  const xAt = month => left + month / months * (right - left);
  const yAt = pence => top + (max - pence) / (max - min) * (bottom - top);

  context.font = '10px "IBM Plex Mono", monospace';
  context.textBaseline = 'middle';
  if (min < 0) {
    context.fillStyle = '#a84c3e29';
    context.fillRect(left, yAt(0), right - left, bottom - yAt(0));
  }
  const ticks = [...new Set([min, 0, Math.round(max / 2), max])];
  for (const tick of ticks) {
    context.beginPath();
    context.strokeStyle = tick === 0 ? '#9b776c' : '#6f899a4d';
    context.lineWidth = 1;
    context.moveTo(left, yAt(tick)); context.lineTo(right, yAt(tick));
    context.stroke();
    context.fillStyle = '#aeb9c1';
    context.fillText(shortMoney.format(tick / 100), 3, yAt(tick));
  }
  const columns = width < 460 ? [0, Math.ceil(months / 2), months] : chartPoints.map(point => point.month);
  for (const month of columns) {
    if (month % 2 && months > 6 && month !== months && width >= 460) continue;
    context.beginPath();
    context.strokeStyle = '#5c71853d';
    context.moveTo(xAt(month), top); context.lineTo(xAt(month), bottom);
    context.stroke();
    context.fillStyle = '#aeb9c1';
    context.textAlign = month === months ? 'right' : 'center';
    context.fillText(month ? 'M' + month : 'Start', xAt(month), bottom + 15);
  }
  context.textAlign = 'left';
  const highlightX = xAt(selected?.month ?? months);
  context.beginPath();
  context.strokeStyle = '#bda78d86';
  context.moveTo(highlightX, top); context.lineTo(highlightX, bottom);
  context.stroke();

  for (const [key, color, dashes] of [['expected', '#f0c48a', []], ['delayed', '#9edbe6', [6, 4]]]) {
    context.beginPath();
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.setLineDash(dashes);
    chartPoints.forEach(({ month, [key]: value }) => context.lineTo(xAt(month), yAt(value)));
    context.stroke();
    context.setLineDash([]);
    if (selected) {
      context.beginPath();
      context.fillStyle = color;
      context.arc(highlightX, yAt(selected[key]), 4.3, 0, 2 * Math.PI);
      context.fill();
    }
  }
}

function canvasSize(canvas, box, scale) {
  const width = Math.round(box.width * scale);
  const height = Math.round(box.height * scale);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

function showBreakEven() {
  const fixed = moneyInPence(breakEven.elements.fixed);
  const price = moneyInPence(breakEven.elements.price);
  const variable = moneyInPence(breakEven.elements.variable);
  const volume = breakEven.elements.units;
  const units = Number(volume.value);
  const validUnits = volume.value !== '' && Number.isInteger(units) && units >= 0 && units <= 50000;
  if (validUnits) volume.removeAttribute('aria-invalid');
  else volume.setAttribute('aria-invalid', 'true');
  const valid = validUnits && [fixed, price, variable].every(value => value !== null);
  byId('break-error').hidden = valid;
  const contribution = valid ? price - variable : null;
  const target = valid && fixed === 0 ? 0 : valid && contribution > 0 ? Math.ceil(fixed / contribution) : null;
  const sales = valid ? price * units : null;
  const spend = valid ? variable * units + fixed : null;
  const result = valid ? sales - spend : null;
  const transferable = valid && Number.isSafeInteger(sales) && Number.isSafeInteger(spend) && sales <= amountLimit && spend <= amountLimit;
  const targetLabel = byId('break-target');
  targetLabel.value = target === null ? valid ? 'Unreachable' : '—' : integer.format(target);
  targetLabel.dataset.empty = String(target === null);
  byId('break-explanation').textContent = !valid ? '' : contribution < 0
    ? 'Each sale loses money. Increase price or reduce variable cost.' : target === null
      ? 'Each sale contributes £0, so sales cannot cover the fixed costs.' : target === 0
        ? 'No sales are needed to cover fixed costs.' : units >= target
          ? 'The planned volume covers fixed costs.' : integer.format(target - units) + ' more monthly sales cover fixed costs.';
  byId('break-contribution').textContent = valid ? formatRevenue(contribution) : '—';
  const margin = byId('break-result');
  margin.textContent = valid ? formatRevenue(result) : '—';
  margin.dataset.negative = String(result !== null && result < 0);
  const scale = byId('break-scale');
  const maximum = Math.max(1, valid ? units : 0, target ?? 0);
  scale.style.setProperty('--planned', (valid ? units / maximum * 100 : 0) + '%');
  scale.style.setProperty('--target', (target === null ? 0 : target / maximum * 100) + '%');
  scale.dataset.unreachable = String(target === null);
  transfer.setAttribute('aria-disabled', String(!transferable));
  transferValues = transferable ? { sales, spend } : null;
  byId('transfer-note').textContent = valid && !transferable
    ? 'Projected collections or expenses exceed the runway input limit.' : 'Copies monthly sales and costs into the runway. Opening cash stays the same.';
}

function invoicePriority(record, today, cutoff) {
  if (!record.dueOn) return 'undated';
  if (revenueStatusAt(record, today) === 'overdue') return 'overdue';
  return record.dueOn <= cutoff ? 'upcoming' : 'later';
}

function ledgerRoute(invoiceId = '') {
  // Only an internal identifier is passed. Invoice values remain in local storage.
  const params = new URLSearchParams();
  if (mode === 'sample') params.set('view', 'sample');
  if (invoiceId) params.set('invoice', invoiceId);
  const query = params.toString();
  return './revenue.html' + (query ? '?' + query : '') + '#ledger';
}

function collectionRow(record, priority) {
  const row = document.createElement('tr');
  const title = cell('th', record.reference, 'radar-row-title');
  title.scope = 'row';
  title.append(cell('small', record.customer), cell('small', REVENUE_STREAMS[record.stream]));
  const status = cell('td', priorities[priority], 'radar-invoice-status');
  status.dataset.priority = priority;
  const ledger = document.createElement('td');
  const link = cell('a', 'Review ↗', 'radar-row-link');
  link.href = ledgerRoute(record.id);
  link.setAttribute('aria-label', 'Review invoice ' + record.reference + ' in Revenue Control');
  ledger.append(link);
  row.append(title, cell('td', formatRevenueDate(record.dueOn)), status, cell('td', formatRevenue(record.pence), 'radar-fin-amount'), ledger);
  return row;
}

function showCollections() {
  const today = localDate();
  const cutoff = daysAfter(today, 14);
  const { list, valid } = readRevenueWorkspace(window, mode, today);
  const open = list.filter(record => record.status === 'open')
    .map(record => ({ record, priority: invoicePriority(record, today, cutoff) }))
    .sort((a, b) => (a.record.dueOn || '9999-12-31').localeCompare(b.record.dueOn || '9999-12-31')
      || b.record.pence - a.record.pence || a.record.reference.localeCompare(b.record.reference));
  const sums = { all: 0, overdue: 0, upcoming: 0 };
  for (const { record, priority } of open) {
    sums.all += record.pence;
    if (priority === 'overdue' || priority === 'upcoming') sums[priority] += record.pence;
  }
  for (const [key, id] of [['all', 'collections-open'], ['overdue', 'collections-overdue'], ['upcoming', 'collections-upcoming']]) {
    byId(id).value = valid ? formatRevenue(sums[key]) : '—';
  }
  for (const button of ledgerModes) button.setAttribute('aria-pressed', String(button.dataset.ledgerMode === mode));
  byId('collections-note').textContent = mode === 'sample'
    ? 'Fictional invoices from the separate sample ledger.' : 'Open invoices stored by Revenue Control in this browser.';
  byId('collections-ledger').href = ledgerRoute();
  const filter = collectionsFilter.value;
  filteredRecords = open.filter(({ priority }) => filter === 'all' || filter === priority);
  const pages = Math.ceil(filteredRecords.length / pageSize);
  collectionPage = Math.min(collectionPage, Math.max(0, pages - 1));
  const start = collectionPage * pageSize;
  const rows = filteredRecords.slice(start, start + pageSize).map(({ record, priority }) => collectionRow(record, priority));
  byId('collections-rows').replaceChildren(...rows);
  byId('collections-table').hidden = !rows.length;
  const empty = byId('collections-empty');
  empty.hidden = !!rows.length;
  empty.textContent = !valid ? 'The browser ledger could not be read. Use Revenue Control to check the workspace or restore a backup.'
    : open.length ? 'No open invoices match this view.' : 'There are no open invoices in this workspace.';
  const filteredSum = filteredRecords.reduce((sum, { record }) => sum + record.pence, 0);
  byId('collections-summary').textContent = rows.length
    ? 'Showing ' + (start + 1) + '–' + (start + rows.length) + ' of ' + filteredRecords.length + ' · ' + formatRevenue(filteredSum) : '';
  byId('collections-export').disabled = !rows.length;
  byId('collections-pages').hidden = pages < 2;
  byId('collections-prev').disabled = collectionPage === 0;
  byId('collections-next').disabled = collectionPage >= pages - 1;
}

function downloadFiltered() {
  if (!filteredRecords.length) return;
  const date = localDate();
  const csv = revenueCSV(filteredRecords.map(({ record }) => record), mode, date);
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mo-jobs-' + mode + '-collections-' + date + '.csv';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

restoreAssumptions();
showRunway();
showBreakEven();
showCollections();
if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(draw);
  observer.observe(cashChart);
} else {
  window.addEventListener('resize', draw);
}
for (const [form, update] of [[runway, showRunway], [breakEven, showBreakEven]]) {
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', () => { update(); if (form.checkValidity()) rememberAssumptions(); });
  form.addEventListener('reset', () => requestAnimationFrame(() => { update(); rememberAssumptions(); }));
}
monthControl.addEventListener('input', draw);
transfer.addEventListener('click', event => {
  if (!transferValues) { event.preventDefault(); return; }
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  runway.elements.receipts.value = poundsFromPence(transferValues.sales);
  runway.elements.expenses.value = poundsFromPence(transferValues.spend);
  showRunway();
  rememberAssumptions();
  requestAnimationFrame(() => byId('runway-title').focus({ preventScroll: true }));
});
for (const button of ledgerModes) {
  button.addEventListener('click', () => {
    mode = button.dataset.ledgerMode;
    collectionPage = 0;
    showCollections();
  });
}
collectionsFilter.addEventListener('change', () => { collectionPage = 0; showCollections(); });
byId('collections-export').addEventListener('click', downloadFiltered);
byId('collections-prev').addEventListener('click', () => { collectionPage--; showCollections(); });
byId('collections-next').addEventListener('click', () => { collectionPage++; showCollections(); });
window.addEventListener('storage', event => {
  if (event.key === null || event.key === REVENUE_KEY + '.' + mode) showCollections();
});
window.addEventListener('pageshow', event => { if (event.persisted) showCollections(); });

