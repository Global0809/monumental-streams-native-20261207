import { matchRequirements, workspaceSnapshot } from './career.js';
import { sampleProfile } from './career-data.js';
import { installToolFinder } from './signal-search.mjs';

installToolFinder();
const key = 'aicanfeel.monumental.phase05.candidate-lab.v1';
const snapshot = workspaceSnapshot(window);
const roles = new Map(snapshot.roles.map(role => [role.id, role]));
const tracked = new Set(snapshot.tracker.map(record => record.id));
const profile = snapshot.profile;
const usingProfile = Boolean(profile.name || profile.evidence.length || profile.qualifications);
let canStore = true;
const emptyState = () => ({ plans: [], events: [], notes: {}, settings: {} });
const safeObject = value => value && typeof value === 'object' && !Array.isArray(value);
const $ = selector => document.querySelector(selector);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const usableRows = value => Array.isArray(value) ? value.filter(row => row && typeof row.id === 'string') : [];
const status = (name, message, error = false) => {
  const node = $('[data-status="' + name + '"]');
  node.textContent = message;
  node.toggleAttribute('data-error', error);
};
const storageWarning = $('[data-storage-warning]');

function read() {
  let raw;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    canStore = false;
    storageWarning.hidden = false;
    return emptyState();
  }
  try {
    const value = JSON.parse(raw);
    if (!safeObject(value)) return emptyState();
    return {
      plans: usableRows(value.plans),
      events: usableRows(value.events),
      notes: safeObject(value.notes) ? value.notes : {},
      settings: safeObject(value.settings) ? value.settings : {}
    };
  } catch { return emptyState(); }
}

let state = read();
function save(part, update) {
  const previous = canStore ? read() : state;
  state = { ...previous, [part]: update(previous[part]) };
  if (canStore) {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      canStore = false;
      storageWarning.hidden = false;
    }
  }
  return canStore;
}

function savedMessage(text, persistent) {
  return persistent ? text : text.replace(/^Saved/, 'Kept on this page');
}

const defaultRoles = [...roles.keys()];
const requestedRole = new URLSearchParams(location.search).get('role');
const deepRole = roles.has(requestedRole) ? requestedRole : '';
let useSample = typeof state.settings.sample === 'boolean' ? state.settings.sample : !usingProfile;
const pair = [
  deepRole || (roles.has(state.settings.first) ? state.settings.first : defaultRoles[0]),
  roles.has(state.settings.second) ? state.settings.second : defaultRoles[1]
];
if (pair[0] === pair[1]) pair[1] = defaultRoles.find(id => id !== pair[0]);

const compare = $('#flight-comparison');
const profileText = $('#flight-profile-context');
const profileToggle = $('#flight-switch-profile');
const planForm = $('#flight-plan-form');
const planList = $('#flight-plans');
const rehearsalForm = $('#flight-rehearsal');
const rehearsalRole = $('#flight-rehearsal-role');
const rehearsalPrompt = $('#flight-rehearsal-prompt');
const eventForm = $('#flight-event-form');
const eventList = $('#flight-events');
const today = new Date();
const localDate = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');

function roleOptions(selected, exclude, existing) {
  const current = [...roles.values()];
  if (existing && !roles.has(existing.role)) current.push({ id: existing.role, title: existing.roleTitle, company: existing.company });
  return current.map(role => '<option value="' + escape(role.id) + '"' + (role.id === selected ? ' selected' : '') +
    (role.id === exclude ? ' disabled' : '') + '>' + escape(role.title + ' · ' + role.company + (tracked.has(role.id) ? ' (Tracked)' : '')) + '</option>').join('');
}

function roleName(role) {
  return role.title + ' · ' + role.company;
}

function evidenceFor(role) {
  return matchRequirements(role, useSample ? sampleProfile : profile);
}

function hasProof(item) {
  return Boolean(item.qualification || item.supporting.length);
}

function compareMarkup(id, slot) {
  const role = roles.get(id);
  if (!role) return '';
  const evidence = evidenceFor(role);
  const essential = evidence.filter(item => item.level === 'Essential');
  const proven = essential.filter(hasProof).length;
  const list = evidence.map(item => {
    const proof = [item.qualification, ...item.supporting.map(detail => detail.detail)].filter(Boolean);
    const detail = proof.length
      ? '<p class="flight-proof-state" data-covered>Evidence available</p><details class="flight-proof"><summary>View evidence</summary><ul>' +
        proof.map(value => '<li>' + escape(value) + '</li>').join('') + '</ul></details>'
      : '<p class="flight-proof-state">Evidence gap</p><button class="flight-gap" type="button" data-role="' + escape(id) +
        '" data-gap="' + escape(item.name) + '" aria-label="Plan gap for ' + escape(item.name) + ' in ' + escape(role.title) +
        '">Plan this gap <span aria-hidden="true">↘</span></button>';
    return '<li><div class="flight-required"><strong>' + escape(item.name) + '</strong><span class="flight-requirement-level">' +
      escape(item.level) + '</span></div>' + detail + '</li>';
  }).join('');
  const counter = essential.length ? '<div class="flight-evidence-counter"><span>Essential requirements with evidence</span><strong>' +
    proven + ' / ' + essential.length + '</strong></div><progress class="flight-evidence-meter" value="' + proven + '" max="' +
    essential.length + '" aria-label="' + escape(role.title) + ' essential requirements with evidence"></progress>' : '<p class="flight-role-meta">No essential requirements listed.</p>';
  return '<article class="flight-comparison-col"><div class="flight-compare-picker"><label class="flight-field">Role ' +
    (slot === 0 ? 'A' : 'B') + '<select data-compare-slot="' + slot + '">' + roleOptions(id, pair[1 - slot]) +
    '</select></label></div><div class="flight-compare-ticket"><p class="flight-role-company">' + escape(role.company) +
    '</p><h3>' + escape(role.title) + '</h3><p class="flight-role-meta">' +
    escape([role.location, role.arrangement, role.type].filter(Boolean).join(' · ')) + '</p>' + counter +
    '</div><ul class="flight-requirements">' + list + '</ul></article>';
}

function renderCompare() {
  profileText.textContent = useSample ? 'Using Avery Morgan’s sample profile.' :
    usingProfile ? 'Using your saved MO JOBS profile.' : 'Your profile has no saved details or evidence yet.';
  profileToggle.textContent = useSample ? 'Use my profile' : 'Use sample profile';
  compare.innerHTML = pair.map(compareMarkup).join('');
}

profileToggle.addEventListener('click', () => {
  useSample = !useSample;
  save('settings', settings => ({ ...settings, sample: useSample }));
  renderCompare();
  fillRequirements();
});

compare.addEventListener('change', event => {
  const field = event.target.closest('[data-compare-slot]');
  if (!field || !roles.has(field.value)) return;
  const slot = Number(field.dataset.compareSlot);
  pair[slot] = field.value;
  save('settings', settings => ({ ...settings, first: pair[0], second: pair[1] }));
  renderCompare();
  compare.querySelector('[data-compare-slot="' + slot + '"]').focus({ preventScroll: true });
});

compare.addEventListener('click', event => {
  const gap = event.target.closest('[data-gap]');
  if (!gap) return;
  resetPlan();
  const role = gap.dataset.role;
  planForm.elements.role.value = role;
  fillRequirements(gap.dataset.gap);
  location.hash = 'plan';
  $('#plan-title').focus({ preventScroll: true });
});

let editingPlan = null;
const planSubmit = planForm.querySelector('[type="submit"]');
const planCancel = $('[data-plan-cancel]');
const planFields = planForm.elements;
planFields.role.innerHTML = roleOptions(deepRole || pair[0]);
planFields.due.value = localDate;

function fillRequirements(choose = planFields.requirement.value) {
  const role = roles.get(planFields.role.value);
  const items = role ? evidenceFor(role).filter(item => !hasProof(item)).map(item => item.name) : [];
  if (editingPlan?.role === planFields.role.value && !items.includes(editingPlan.requirement)) items.unshift(editingPlan.requirement);
  planFields.requirement.innerHTML = items.length ? items.map(name =>
    '<option value="' + escape(name) + '"' + (name === choose ? ' selected' : '') + '>' + escape(name) + '</option>').join('') :
    '<option value="">No evidence gaps for this role</option>';
  planFields.requirement.disabled = !items.length;
  planSubmit.disabled = !items.length;
}

planFields.role.addEventListener('change', () => fillRequirements(''));
planCancel.addEventListener('click', () => {
  resetPlan();
  planFields.role.focus();
});
function resetPlan() {
  const keepRole = roles.has(planFields.role.value) ? planFields.role.value : pair[0];
  editingPlan = null;
  planFields.role.innerHTML = roleOptions(keepRole);
  planFields.action.value = '';
  planFields.due.value = localDate;
  planSubmit.textContent = 'Save skill step';
  planCancel.hidden = true;
  status('plan', '');
  fillRequirements('');
}

function calendarDate(date) {
  const value = new Date(date + 'T00:00:00Z');
  return Number.isFinite(Number(value)) ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(value) : 'No date';
}

function renderPlans(focus) {
  const plans = [...state.plans].sort((a, b) => Number(Boolean(a.complete)) - Number(Boolean(b.complete)) || String(a.due).localeCompare(String(b.due)));
  $('#flight-plan-count').textContent = plans.length ? plans.filter(row => row.complete).length + ' / ' + plans.length + ' done' : '';
  planList.innerHTML = plans.length ? '<ol class="flight-record-list">' + plans.map(row => {
    const label = row.complete ? 'Completed' : row.due < localDate ? 'Past due' : 'Due';
    const id = escape(row.id);
    return '<li class="flight-record"' + (row.complete ? ' data-complete' : '') + '><p class="flight-record-meta">' +
      escape(label) + ' · <time datetime="' + escape(row.due) + '">' + escape(calendarDate(row.due)) + '</time></p><h4>' + escape(row.requirement) +
      '</h4><p>' + escape(row.action) + '</p><p>' + escape(row.roleTitle + ' · ' + row.company) +
      '</p><div class="flight-record-actions"><button class="flight-button" type="button" data-plan="' + id +
      '" data-plan-action="toggle">' + (row.complete ? 'Reopen step' : 'Mark complete') +
      '</button><button class="flight-button" type="button" data-plan="' + id + '" data-plan-action="edit">Edit step</button></div></li>';
  }).join('') + '</ol>' : '<p class="flight-empty">No skill steps saved.</p>';
  if (focus) [...planList.querySelectorAll('[data-plan-action="toggle"]')].find(button => button.dataset.plan === focus)?.focus({ preventScroll: true });
}

planForm.addEventListener('submit', event => {
  event.preventDefault();
  const role = roles.get(planFields.role.value) ?? (editingPlan?.role === planFields.role.value && { id: editingPlan.role, title: editingPlan.roleTitle, company: editingPlan.company });
  const action = planFields.action.value.trim();
  if (!role || !planFields.requirement.value || !action || !planFields.due.value) {
    status('plan', 'Choose a requirement, describe the next action and enter a due date.', true);
    return;
  }
  const persistent = save('plans', plans => {
    const id = editingPlan?.id ?? crypto.randomUUID();
    const latest = plans.find(row => row.id === id);
    const next = {
      id, role: role.id, roleTitle: role.title, company: role.company, requirement: planFields.requirement.value,
      action, due: planFields.due.value, complete: latest?.complete ?? false
    };
    return [...plans.filter(row => row.id !== id), next];
  });
  resetPlan();
  renderPlans();
  status('plan', savedMessage('Saved skill step.', persistent));
});

planList.addEventListener('click', event => {
  const button = event.target.closest('[data-plan]');
  if (!button) return;
  const record = state.plans.find(row => row.id === button.dataset.plan);
  if (!record) return;
  if (button.dataset.planAction === 'toggle') {
    const persistent = save('plans', plans => plans.map(row => row.id === record.id ? { ...row, complete: !row.complete } : row));
    const completed = state.plans.find(row => row.id === record.id)?.complete;
    renderPlans(record.id);
    status('plan', (completed ? 'Step marked complete.' : 'Step reopened.') + (persistent ? '' : ' Kept on this page.'));
    return;
  }
  editingPlan = record;
  planFields.role.innerHTML = roleOptions(record.role, null, record);
  fillRequirements(record.requirement);
  planFields.action.value = record.action;
  planFields.due.value = record.due;
  planSubmit.textContent = 'Update skill step';
  planCancel.hidden = false;
  status('plan', 'Editing ' + record.requirement + '.');
  planFields.action.focus();
});

const star = ['situation', 'task', 'action', 'result'];
const drafts = new Map();
let noteKey = '';
const exportNotes = $('[data-export-notes]');
const currentNotes = () => Object.fromEntries(star.map(field => [field, rehearsalForm.elements[field].value.trim()]));
const hasNotes = values => star.some(field => values[field]);
rehearsalRole.innerHTML = roleOptions(deepRole || (roles.has(state.settings.rehearsalRole) ? state.settings.rehearsalRole : pair[0]));

function promptsFor(role) {
  return [
    { id: 'role', label: 'Role interview prompt', question: role.question || 'Describe a relevant example from your work or learning that you would bring to the ' + role.title + ' role.' },
    ...role.requirements.slice(0, 8).map(item => ({
      id: 'evidence-' + item.name,
      label: 'Evidence for ' + item.name,
      question: 'What example can you share to demonstrate ' + item.name + '? Walk through what you did and what changed.'
    }))
  ];
}

function renderPrompt(reset, selected = rehearsalPrompt.value) {
  const role = roles.get(rehearsalRole.value);
  if (!role) return;
  const prompts = promptsFor(role);
  if (reset) rehearsalPrompt.innerHTML = prompts.map(item =>
    '<option value="' + escape(item.id) + '"' + (item.id === selected ? ' selected' : '') + '>' + escape(item.label) + '</option>').join('');
  const prompt = prompts.find(item => item.id === rehearsalPrompt.value) ?? prompts[0];
  $('#flight-question').textContent = prompt.question;
  const exercise = $('#flight-exercise');
  exercise.querySelector('p').textContent = role.exercise ?? '';
  exercise.hidden = !role.exercise;
  exercise.open = false;
  noteKey = role.id + '|' + prompt.id;
  const notes = drafts.get(noteKey) ?? state.notes[noteKey] ?? {};
  for (const field of star) rehearsalForm.elements[field].value = notes[field] ?? '';
  exportNotes.disabled = !hasNotes(notes);
  status('rehearsal', drafts.has(noteKey) ? 'Unsaved notes in this open page.' : hasNotes(notes) ? 'Saved notes loaded.' : '');
}

rehearsalRole.addEventListener('change', () => {
  save('settings', settings => ({ ...settings, rehearsalRole: rehearsalRole.value, prompt: 'role' }));
  renderPrompt(true, 'role');
});
rehearsalPrompt.addEventListener('change', () => {
  save('settings', settings => ({ ...settings, rehearsalRole: rehearsalRole.value, prompt: rehearsalPrompt.value }));
  renderPrompt(false);
});

rehearsalForm.addEventListener('input', () => {
  const values = currentNotes();
  drafts.set(noteKey, values);
  exportNotes.disabled = !hasNotes(values);
  if ($('[data-status="rehearsal"]').textContent !== 'Unsaved notes in this open page.') status('rehearsal', 'Unsaved notes in this open page.');
});

rehearsalForm.addEventListener('submit', event => {
  event.preventDefault();
  const values = currentNotes();
  const persistent = save('notes', notes => {
    const next = { ...notes };
    if (hasNotes(values)) next[noteKey] = values;
    else delete next[noteKey];
    return next;
  });
  drafts.delete(noteKey);
  status('rehearsal', hasNotes(values) ? savedMessage('Saved rehearsal notes.', persistent) : 'No rehearsal notes saved for this prompt.');
});

function download(content, type, name) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

exportNotes.addEventListener('click', () => {
  const role = roles.get(rehearsalRole.value);
  const values = currentNotes();
  if (!role || !hasNotes(values)) return;
  const content = ['MO JOBS interview rehearsal', roleName(role), $('#flight-question').textContent, '',
    ...star.map(field => field.toUpperCase() + '\n' + (values[field] || '') + '\n')].join('\n');
  download(content, 'text/plain;charset=utf-8', 'mo-jobs-interview-notes.txt');
  status('rehearsal', 'Downloaded rehearsal notes.');
});

const browserZone = new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const zones = new Map([['Europe/London', 'London (UK time)'], ['UTC', 'UTC']]);
if (!zones.has(browserZone)) zones.set(browserZone, 'Device time (' + browserZone.replaceAll('_', ' ') + ')');
for (const zone of new Set(state.events.map(event => event.zone))) {
  if (typeof zone !== 'string' || zones.has(zone)) continue;
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: zone });
    zones.set(zone, zone.replaceAll('_', ' '));
  } catch { /* Keep unsupported stored timezones out of the chooser. */ }
}
const eventFields = eventForm.elements;
const eventSubmit = eventForm.querySelector('[type="submit"]');
const eventCancel = $('[data-event-cancel]');
const timePreview = $('#flight-time-preview');
const clockFold = $('[data-calendar-fold]');
const zoneFormatters = new Map();
let editingEvent = null;

function timestampInZone(timestamp, zone) {
  if (!zoneFormatters.has(zone)) {
    zoneFormatters.set(zone, new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }));
  }
  const parts = Object.fromEntries(zoneFormatters.get(zone).formatToParts(timestamp).map(part => [part.type, part.value]));
  return Date.parse(parts.year.padStart(4, '0') + '-' + parts.month + '-' + parts.day +
    'T' + parts.hour + ':' + parts.minute + ':' + parts.second + 'Z');
}

function resolveEventTime(date, time, zone) {
  const wallTime = Date.parse(date + 'T' + time + ':00Z');
  if (!Number.isFinite(wallTime) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || !zones.has(zone)) return [];
  const day = 24 * 60 * 60 * 1000;
  const offsets = new Set([wallTime - 2 * day, wallTime, wallTime + 2 * day].map(candidate => timestampInZone(candidate, zone) - candidate));
  return [...offsets].map(offset => wallTime - offset)
    .filter(candidate => timestampInZone(candidate, zone) === wallTime)
    .sort((a, b) => a - b);
}

function formattedTime(instant, zone) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZoneName: 'short'
  }).format(instant);
}

function renderEventTime() {
  const { date, time, timezone, fold } = eventFields;
  const filled = date.value && time.value;
  const results = filled ? resolveEventTime(date.value, time.value, timezone.value) : [];
  const missing = Boolean(filled && !results.length);
  clockFold.hidden = results.length < 2;
  const instant = results[fold.value === 'later' ? results.length - 1 : 0];
  timePreview.toggleAttribute('data-error', missing);
  timePreview.textContent = missing ? 'This time is unavailable in the selected timezone. Try a different time.' :
    filled ? formattedTime(instant, timezone.value) + (timezone.value !== browserZone ? ' · Device time ' + formattedTime(instant, browserZone) : '') : '';
  time.setCustomValidity(missing ? 'This local time is unavailable. Choose another time.' : '');
  return instant;
}

eventFields.timezone.innerHTML = [...zones].map(([value, label]) => '<option value="' + escape(value) + '">' + escape(label) + '</option>').join('');

function resetEvent() {
  const keepRole = roles.has(eventFields.role.value) ? eventFields.role.value : deepRole || pair[0];
  editingEvent = null;
  eventForm.reset();
  eventFields.role.innerHTML = roleOptions(keepRole);
  eventFields.date.value = localDate;
  eventSubmit.textContent = 'Save event';
  eventCancel.hidden = true;
  status('schedule', '');
  renderEventTime();
}

eventForm.addEventListener('input', event => {
  if (['date', 'time', 'timezone', 'fold'].includes(event.target.name)) renderEventTime();
});

eventCancel.addEventListener('click', () => {
  resetEvent();
  eventFields.role.focus();
});

function eventTitle(row) {
  return row.kind + ' · ' + row.roleTitle + ' at ' + row.company;
}

function renderEvents(focus) {
  const events = [...state.events].sort((first, second) => first.instant - second.instant);
  $('#flight-event-count').textContent = events.length ? String(events.length) : '';
  eventList.innerHTML = events.length ? '<ol class="flight-record-list">' + events.map(row => {
    const id = escape(row.id);
    const date = Number.isFinite(row.instant) ? formattedTime(row.instant, zones.has(row.zone) ? row.zone : 'UTC') : 'No date';
    return '<li class="flight-record"><p class="flight-record-meta">' + escape(row.kind) + ' · ' + escape(row.duration) +
      ' min</p><h4>' + escape(row.roleTitle + ' · ' + row.company) + '</h4><p class="flight-record-when">' + escape(date) +
      '</p>' + (row.note ? '<p>' + escape(row.note) + '</p>' : '') + '<div class="flight-record-actions">' +
      '<button class="flight-button" type="button" data-event="' + id + '" data-event-action="download">Download .ics</button>' +
      '<button class="flight-button" type="button" data-event="' + id + '" data-event-action="edit">Edit event</button></div></li>';
  }).join('') + '</ol>' : '<p class="flight-empty">No calendar events saved.</p>';
  if (focus) [...eventList.querySelectorAll('[data-event-action="download"]')].find(button => button.dataset.event === focus)?.focus({ preventScroll: true });
}

eventForm.addEventListener('submit', event => {
  event.preventDefault();
  const role = roles.get(eventFields.role.value) ?? (editingEvent?.role === eventFields.role.value && { id: editingEvent.role, title: editingEvent.roleTitle, company: editingEvent.company });
  const instant = renderEventTime();
  if (!role || !Number.isFinite(instant)) {
    status('schedule', 'Choose a valid date and time before saving.', true);
    return;
  }
  const id = editingEvent?.id ?? crypto.randomUUID();
  const persistent = save('events', events => {
    const recent = events.find(row => row.id === id);
    const row = {
      id, role: role.id, roleTitle: role.title, company: role.company, kind: eventFields.kind.value,
      date: eventFields.date.value, time: eventFields.time.value, zone: eventFields.timezone.value,
      fold: eventFields.fold.value, instant, duration: Number(eventFields.duration.value),
      note: eventFields.note.value.trim(), alert: eventFields.alert.checked, updated: Date.now(),
      sequence: recent ? (recent.sequence || 0) + 1 : 0
    };
    return [...events.filter(item => item.id !== id), row];
  });
  resetEvent();
  renderEvents(id);
  status('schedule', savedMessage('Saved event. Download the .ics file to add it to your calendar.', persistent));
});

const icsEscape = value => String(value ?? '').replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[;,]/g, match => '\\' + match);
const icsDate = value => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
const encoder = new TextEncoder();

function foldCalendarLine(line) {
  let output = '';
  let bytes = 0;
  for (const point of line) {
    const size = encoder.encode(point).length;
    if (bytes + size > 75) {
      output += '\r\n ';
      bytes = 1;
    }
    output += point;
    bytes += size;
  }
  return output;
}

function eventFile(row) {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AICANFEEL//Monumental Streams MO JOBS//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', 'UID:' + row.id + '@mo-jobs.monumental.invalid', 'DTSTAMP:' + icsDate(row.updated),
    'DTSTART:' + icsDate(row.instant), 'DTEND:' + icsDate(row.instant + row.duration * 60000),
    'SEQUENCE:' + row.sequence, 'SUMMARY:' + icsEscape(eventTitle(row)),
    'DESCRIPTION:' + icsEscape(row.note || 'Personal reminder from the MO JOBS Candidate Flight Deck.')
  ];
  if (row.alert) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:MO JOBS reminder', 'TRIGGER:-PT15M', 'END:VALARM');
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.map(foldCalendarLine).join('\r\n') + '\r\n';
}

eventList.addEventListener('click', event => {
  const button = event.target.closest('[data-event]');
  if (!button) return;
  const record = state.events.find(item => item.id === button.dataset.event);
  if (!record) return;
  if (button.dataset.eventAction === 'download') {
    download(eventFile(record), 'text/calendar;charset=utf-8', 'mo-jobs-' + record.kind.toLowerCase() + '.ics');
    status('schedule', 'Downloaded calendar event.');
    return;
  }
  editingEvent = record;
  eventFields.role.innerHTML = roleOptions(record.role, null, record);
  for (const field of ['kind', 'date', 'time', 'duration', 'note', 'fold']) eventFields[field].value = record[field];
  eventFields.timezone.value = zones.has(record.zone) ? record.zone : 'UTC';
  eventFields.alert.checked = Boolean(record.alert);
  eventSubmit.textContent = 'Update event';
  eventCancel.hidden = false;
  renderEventTime();
  status('schedule', 'Editing ' + eventTitle(record) + '.');
  eventFields.kind.focus();
});

const sections = ['compare', 'plan', 'rehearsal', 'schedule'];
const canvas = $('#flight-diagram');
const ctx = canvas.getContext('2d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let selectedTool = 0;
let frame = 0;
let renderingVisible = true;
let drawingWidth = 0;
let drawingHeight = 0;
let diagramMoment = 0;

function diagram(time) {
  if (!ctx || !drawingWidth || !drawingHeight) return;
  const width = drawingWidth;
  const height = drawingHeight;
  const compact = width < 700;
  const unit = compact ? Math.min(width / 56, height / 12) : Math.min(width / 43, height / 16);
  const originX = width * (compact ? .49 : .54);
  const originY = height * .24;
  const scale = compact ? 1.2 : 1;
  const p = (x, z, y = 0) => [originX + (x - z * .68) * unit * scale, originY + (x * .16 + z * .49 - y) * unit * scale];

  function line(points, ink, weight = 1) {
    ctx.beginPath();
    points.forEach((point, index) => ctx[index ? 'lineTo' : 'moveTo'](...point));
    ctx.lineWidth = weight;
    ctx.strokeStyle = ink;
    ctx.stroke();
  }

  function base(x, z, w, d, y) {
    return [p(x, z, y), p(x + w, z, y), p(x + w, z + d, y), p(x, z + d, y), p(x, z, y)];
  }

  ctx.clearRect(0, 0, width, height);
  const atmosphere = ctx.createRadialGradient(width * .77, height * .48, 0, width * .77, height * .48, width * .47);
  atmosphere.addColorStop(0, '#1d334a');
  atmosphere.addColorStop(.62, '#101b2a');
  atmosphere.addColorStop(1, '#080d15');
  ctx.fillStyle = atmosphere;
  ctx.fillRect(0, 0, width, height);

  for (let x = -11; x < 30; x += 1.25) line([p(x, -9), p(x, 19)], '#56738855');
  for (let z = -9; z < 19; z += 1.25) line([p(-11, z), p(30, z)], '#68809042');
  const stacks = [
    [2, 9, 1.45, 1.6, 1.2], [7, 1.7, 1.9, 1.6, 3.5], [10, 5.1, 1.6, 1.8, 2.1],
    [11.8, 6.2, 1.1, 1, 3.8], [13.5, -1.2, 3.2, 2, 1.8], [17.6, 4.2, 2.2, 1.7, 3.3],
    [20.5, -.6, 1.5, 1.8, 2.4], [23.9, 7, 2, 1.4, 2.5], [24.3, -3.2, 1.4, 1.8, 4.1],
    [8.2, 10.9, 1.8, 1.3, 2.8], [11.5, 11.8, 2.4, 2.1, 1.1], [21.5, 10, 2.3, 1.3, 1.4]
  ];
  stacks.forEach(([x, z, w, d, y], index) => {
    const a = base(x, z, w, d, 0);
    const b = base(x, z, w, d, y);
    const color = index % 3 === 0 ? '#87bfd099' : '#709ba776';
    line(a, '#7396ad4c');
    line(b, color);
    for (const i of [0, 1, 2, 3]) line([a[i], b[i]], color);
    for (let h = .5; h < y; h += .46) line(base(x, z, w, d, h), '#86b6cc33');
    line([p(x + w / 2, z + d / 2, y), p(x + w / 2, z + d / 2, y + .52)], '#e3b18592');
  });

  const waypoints = [[-9, 12], [1, 12], [6, 9], [10, 9], [14, 6], [18, 6], [22, 3], [29, 3]];
  const route = waypoints.map(([x, z]) => p(x, z, .12));
  for (const offset of [-.22, .22]) {
    const branch = waypoints.map(([x, z]) => p(x, z + offset, .12));
    line(branch, offset < 0 ? '#e8b88091' : '#a0d8ff9c', 1.35);
  }
  for (const [x, z] of [[6, 9], [14, 6], [22, 3]]) {
    line([p(x - 3, z + 3), p(x - 1, z + 1.8), p(x + 5, z + 1.8), p(x + 9, z + .6)], '#75b0c867');
  }

  const chosenNodes = [2, 3, 4, 6];
  for (const [index, routeIndex] of chosenNodes.entries()) {
    const [x, y] = route[routeIndex];
    const active = index === selectedTool;
    const size = active ? 7 : 4;
    ctx.save();
    ctx.strokeStyle = active ? '#ffc987ff' : '#9edeffcf';
    ctx.fillStyle = active ? '#ffd29a' : '#8ccde7';
    if (active) {
      ctx.shadowColor = '#f3945b';
      ctx.shadowBlur = 15;
    }
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(x, y, size + 5, 0, Math.PI * 2);
    ctx.stroke();
    line([[x, y - size - 6], [x, y - size - 19], [x + 17, y - size - 32]], ctx.strokeStyle);
    ctx.fillStyle = active ? '#ffe4bd' : '#a9d8ec';
    ctx.font = '11px monospace';
    ctx.fillText(String(index + 1).padStart(2, '0'), x + 20, y - size - 27);
    ctx.restore();
  }

  if (!motion.matches) {
    const phase = Math.min(1, time / 1600) * (route.length - 1 - .001);
    const segment = Math.floor(phase);
    const [ax, ay] = route[segment];
    const [bx, by] = route[segment + 1];
    const x = ax + (bx - ax) * (phase - segment);
    const y = ay + (by - ay) * (phase - segment);
    ctx.save();
    ctx.fillStyle = '#b6efff';
    ctx.shadowColor = '#91ebff';
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function animateDiagram(mark) {
  diagram(mark - diagramMoment);
  frame = mark - diagramMoment < 1700 && renderingVisible && !motion.matches ? requestAnimationFrame(animateDiagram) : 0;
}

function refreshDiagram() {
  cancelAnimationFrame(frame);
  frame = 0;
  diagram(0);
  if (renderingVisible && !motion.matches) {
    diagramMoment = performance.now();
    frame = requestAnimationFrame(animateDiagram);
  }
}

function moveAlongRoute() {
  const anchor = location.hash.slice(1);
  selectedTool = Math.max(0, sections.indexOf(anchor));
  for (const [index, link] of [...document.querySelectorAll('.flight-route a')].entries()) {
    if (index === selectedTool) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  refreshDiagram();
}

if (ctx) {
  new ResizeObserver(() => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 1.5);
    drawingWidth = rect.width;
    drawingHeight = rect.height;
    canvas.width = Math.round(rect.width * scale);
    canvas.height = Math.round(rect.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    refreshDiagram();
  }).observe(canvas);
  new IntersectionObserver(entries => {
    renderingVisible = entries[0].isIntersecting;
    if (!renderingVisible) cancelAnimationFrame(frame);
  }).observe(canvas);
  motion.addEventListener('change', refreshDiagram);
}

renderCompare();
fillRequirements('');
renderPlans();
renderPrompt(true, deepRole ? 'role' : state.settings.prompt || 'role');
resetEvent();
renderEvents();
$('#flight-tools').hidden = false;
$('#flight-fallback').hidden = true;
if (sections.includes(location.hash.slice(1))) document.getElementById(location.hash.slice(1)).scrollIntoView();
window.addEventListener('hashchange', moveAlongRoute);
moveAlongRoute();
