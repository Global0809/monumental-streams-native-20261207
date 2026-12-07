import { employerCandidates, employerStages } from './career-data.js';
import { updateWorkspaceEmployerStage, workspaceSnapshot } from './career.js';
import { installToolFinder } from './signal-search.mjs';

installToolFinder();
const recordsKey = 'aicanfeel.monumental.phase05.hiring-studio.v1';
const controls = document.getElementById('hs-studio-tools');
const picker = document.getElementById('hs-role');
const briefForm = document.getElementById('hs-brief-form');
const checklist = document.getElementById('hs-brief-checks');
const kitForm = document.getElementById('hs-kit-form');
const kitQuestions = document.getElementById('hs-kit-questions');
const pipeline = document.getElementById('hs-pipeline');
const draftByRole = new Map();
let roles = [];
let localRoleIds = new Set();
let role;
let briefChecks = [];
let prompts = [];

function node(tag, text = '', className = '') {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element.textContent !== value) element.textContent = value;
}

function feedback(id, text = '', error = false) {
  const element = document.getElementById(id);
  element.toggleAttribute('data-error', error);
  element.textContent = text;
}

function readRecords() {
  try {
    const value = JSON.parse(window.localStorage.getItem(recordsKey) ?? '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function draftsFor(id) {
  if (!draftByRole.has(id)) {
    const saved = readRecords();
    draftByRole.set(id, Object.hasOwn(saved, id) ? saved[id] : {});
  }
  return draftByRole.get(id) ?? {};
}

function saveDraft(id, section, value, feedbackId, message) {
  draftByRole.set(id, { ...draftsFor(id), [section]: value });
  try {
    const records = readRecords();
    const existing = Object.hasOwn(records, id) ? records[id] : {};
    window.localStorage.setItem(recordsKey, JSON.stringify({ ...records, [id]: { ...existing, [section]: value } }));
    feedback(feedbackId, message);
  } catch {
    feedback(feedbackId, 'Browser storage is unavailable. Download this draft to keep it.', true);
  }
}

function controlsForRole(selected) {
  const requirements = selected.requirements ?? [];
  const requirementNames = requirements.slice(0, 3).map(item => item.name).join(', ');
  return [
    { key: 'role-context', label: 'Read the role and summary', detail: selected.company + ' · ' + selected.title },
    { key: 'work-pattern', label: 'Confirm location, schedule and contract', detail: [selected.location, selected.arrangement, selected.type].filter(Boolean).join(' · ') },
    { key: 'requirements', label: 'Check what is essential and preferred', detail: requirementNames || 'Define the essential criteria for this role.' },
    { key: 'offer', label: 'Confirm pay and benefits', detail: 'Include a currency, period and agreed range when available.' },
    { key: 'candidate-route', label: 'Check the application instructions', detail: 'Give applicants a clear way to apply or ask for adjustments.' }
  ];
}

function sourceLabel(selected) {
  if (!localRoleIds.has(selected.id)) return 'Illustrative London listing';
  return selected.visibility === 'Preview' ? 'Saved role · local preview' : 'Saved role draft';
}

function populateRoles(snapshot, desiredId) {
  localRoleIds = new Set(snapshot.listings.map(item => item.id));
  const sampleRoles = snapshot.roles.filter(item => !localRoleIds.has(item.id));
  roles = [...snapshot.listings, ...sampleRoles];
  const group = (label, items) => {
    const element = node('optgroup');
    element.label = label;
    for (const item of items) {
      const option = node('option', item.title + ' · ' + item.company);
      option.value = item.id;
      element.append(option);
    }
    return element;
  };
  picker.replaceChildren(
    ...(snapshot.listings.length ? [group('Saved roles from the Employer desk', snapshot.listings)] : []),
    group('Illustrative London roles', sampleRoles)
  );
  return roles.find(item => item.id === desiredId) ?? sampleRoles[0] ?? roles[0];
}

function fieldValue(form, key) {
  return form.elements.namedItem(key)?.value.trim() ?? '';
}

function briefFromForm() {
  return {
    verified: briefChecks.filter(check => briefForm.elements.namedItem('check-' + check.key).checked).map(check => check.key),
    offer: fieldValue(briefForm, 'offer'),
    application: fieldValue(briefForm, 'application'),
    notes: fieldValue(briefForm, 'notes')
  };
}

function readBrief(draft) {
  return {
    verified: Array.isArray(draft?.verified) ? draft.verified : [],
    offer: String(draft?.offer ?? ''),
    application: String(draft?.application ?? ''),
    notes: String(draft?.notes ?? '')
  };
}

function showBriefNotes(brief) {
  const count = briefChecks.filter(check => brief.verified.includes(check.key)).length;
  setText('hs-check-count', count + ' of ' + briefChecks.length + ' reviewed');
  const notes = document.getElementById('hs-preview-notes');
  const details = [
    ['Pay and benefits', brief.offer],
    ['How to apply', brief.application],
    ['Candidate-facing details', brief.notes]
  ].filter(([, value]) => value);
  notes.hidden = !details.length;
  const entries = [];
  for (const [label, value] of details) {
    entries.push(node('dt', label), node('dd', value));
  }
  const list = node('dl');
  list.append(...entries);
  notes.replaceChildren(node('h4', 'Details from your review'), list);
}

function detailList(id, heading, items) {
  const target = document.getElementById(id);
  target.className = 'hs-detail-list';
  target.hidden = !items.length;
  const list = node('ul');
  list.append(...items.map(item => node('li', item)));
  target.replaceChildren(node('h4', heading), list);
}

function requirementText(requirement) {
  return [requirement.name, requirement.level].filter(Boolean).join(' · ');
}

function showBrief(selected, draft) {
  briefChecks = controlsForRole(selected);
  const brief = readBrief(draft);
  checklist.querySelectorAll('label').forEach(label => label.remove());
  for (const check of briefChecks) {
    const label = node('label', '', 'hs-review-check');
    const input = node('input');
    input.type = 'checkbox';
    input.name = 'check-' + check.key;
    input.checked = brief.verified.includes(check.key);
    const copy = node('div');
    copy.append(node('strong', check.label), node('span', check.detail));
    label.append(input, copy);
    checklist.append(label);
  }
  for (const key of ['offer', 'application', 'notes']) briefForm.elements.namedItem(key).value = brief[key];
  setText('hs-preview-title', selected.title);
  setText('hs-preview-company', selected.company);
  setText('hs-preview-summary', selected.summary ?? '');
  setText('hs-detail-source', sourceLabel(selected));
  const facts = [
    ['Location', selected.location], ['Work pattern', selected.arrangement],
    ['Contract', selected.type], ['Sector', selected.sector]
  ];
  document.getElementById('hs-preview-facts').replaceChildren(...facts.map(([name, value]) => {
    const term = node('div');
    term.append(node('dt', name), node('dd', value ?? 'To confirm'));
    return term;
  }));
  detailList('hs-preview-duties', 'What the role does', selected.duties ?? []);
  detailList('hs-preview-requirements', 'Role requirements', (selected.requirements ?? []).map(requirementText));
  showBriefNotes(brief);
}

function notesField(label, name, value) {
  const wrapper = node('label', '', 'mj-field');
  const area = node('textarea');
  area.name = name;
  area.rows = 3;
  area.maxLength = 900;
  area.value = value ?? '';
  wrapper.append(node('span', label), area);
  return wrapper;
}

function interviewQuestions(selected) {
  const questions = (selected.requirements ?? []).map(item => ({
    key: 'requirement/' + item.name + '/' + item.level,
    heading: item.name,
    type: item.level,
    prompt: 'Tell me about a time you used ' + item.name + '. What was your part, what did you do, and what changed as a result?'
  }));
  if (selected.question) questions.unshift({
    key: 'scenario',
    heading: 'Role scenario',
    type: 'Discussion',
    prompt: selected.question
  });
  if (selected.exercise) questions.push({
    key: 'exercise',
    heading: 'Work sample',
    type: 'Exercise',
    prompt: selected.exercise
  });
  if (!questions.length) questions.push({
    key: 'background',
    heading: 'Relevant experience',
    type: 'Discussion',
    prompt: 'Which part of this role lines up most closely with your experience? Walk me through one example.'
  });
  return questions;
}

function showKit(selected, draft) {
  prompts = interviewQuestions(selected);
  setText('hs-kit-role', selected.title);
  kitForm.elements.namedItem('reference').value = draft?.reference ?? '';
  const byQuestion = new Map(Array.isArray(draft?.responses) ? draft.responses.map(row => [row.key, row]) : []);
  kitQuestions.replaceChildren(...prompts.map((item, index) => {
    const notes = byQuestion.get(item.key);
    const details = node('details', '', 'hs-question');
    details.open = index === 0;
    const summary = node('summary');
    const label = node('div');
    label.append(node('span', item.type), node('strong', item.heading));
    summary.append(label);
    const content = node('div', '', 'hs-question-contents');
    const fields = node('div', '', 'hs-fields');
    fields.append(
      notesField('Evidence heard', 'evidence-' + index, notes?.evidence),
      notesField('Follow-up question', 'follow-up-' + index, notes?.followUp)
    );
    content.append(node('p', item.prompt), fields);
    details.append(summary, content);
    return details;
  }));
}

function kitFromForm() {
  return {
    reference: fieldValue(kitForm, 'reference'),
    responses: prompts.map((item, index) => ({
      key: item.key,
      evidence: fieldValue(kitForm, 'evidence-' + index),
      followUp: fieldValue(kitForm, 'follow-up-' + index)
    }))
  };
}

function openRole(selected, preserveForms = false) {
  if (role && preserveForms) {
    draftByRole.set(role.id, { brief: briefFromForm(), kit: kitFromForm() });
  }
  role = selected;
  picker.value = role.id;
  const draft = draftsFor(role.id);
  const source = localRoleIds.has(role.id)
    ? 'This is a role saved in the Employer desk. Your review and interview kit are stored alongside it in this browser.'
    : 'You’re reviewing an illustrative job from the MO JOBS London pilot.';
  setText('hs-role-source-note', source);
  showBrief(role, draft.brief);
  showKit(role, draft.kit);
  feedback('hs-brief-feedback');
  feedback('hs-kit-feedback');
}

function updateAddress(id, hash = window.location.hash) {
  const url = new URL(window.location.href);
  url.searchParams.set('role', id);
  url.hash = hash;
  window.history.replaceState(null, '', url);
}

function exportText(lines, type, feedbackId, title) {
  const filename = role.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'role';
  const file = new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = node('a');
  link.href = url;
  link.download = 'mo-jobs-' + filename + '-' + type + '.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  feedback(feedbackId, title + ' downloaded.');
}

function exportRoleBrief() {
  const values = briefFromForm();
  const text = [
    'AICANFEEL / MO JOBS', 'ROLE BRIEF', '',
    role.title, role.company, sourceLabel(role), '',
    ...[role.summary, role.location, role.arrangement, role.type, role.sector].filter(Boolean),
    '', 'RESPONSIBILITIES',
    ...(role.duties?.length ? role.duties.map(item => '- ' + item) : ['To confirm']),
    '', 'REQUIREMENTS', ...(role.requirements ?? []).map(item => '- ' + requirementText(item)),
    '', 'CANDIDATE INFORMATION',
    'Pay and benefits: ' + (values.offer || 'To confirm'),
    'How to apply: ' + (values.application || 'To confirm'),
    values.notes, '', 'REVIEW CHECKLIST',
    ...briefChecks.map(check => '[' + (values.verified.includes(check.key) ? 'x' : ' ') + '] ' + check.label)
  ];
  exportText(text, 'role-brief', 'hs-brief-feedback', 'Role brief');
}

function exportKit() {
  const values = kitFromForm();
  const text = [
    'AICANFEEL / MO JOBS', 'INTERVIEW KIT', '',
    role.title, role.company, sourceLabel(role), values.reference, '',
    'Capture examples in the candidate’s own words. Use the same role criteria for each person.'
  ];
  prompts.forEach((item, index) => {
    const response = values.responses[index];
    text.push('', (index + 1) + '. ' + item.heading, item.type, item.prompt,
      'Evidence heard: ' + (response.evidence || '—'), 'Follow-up question: ' + (response.followUp || '—'));
  });
  exportText(text, 'interview-kit', 'hs-kit-feedback', 'Interview kit');
}

function stageFor(person, snapshot) {
  const current = snapshot.employer?.[person.id];
  return employerStages.includes(current) ? current : employerStages[0];
}

function candidateCard(person, stage) {
  const card = node('article', '', 'hs-candidate');
  card.append(node('h4', person.name), node('p', person.role, 'hs-person-role'), node('p', person.detail));
  const label = node('label', '', 'mj-field');
  const select = node('select');
  select.dataset.person = person.id;
  select.setAttribute('aria-label', 'Review stage for ' + person.name);
  for (const option of employerStages) {
    const entry = node('option', option);
    entry.value = option;
    select.append(entry);
  }
  select.value = stage;
  label.append(node('span', 'Review stage'), select);
  card.append(label);
  const associatedRole = roles.find(item => item.title === person.role && !localRoleIds.has(item.id));
  if (associatedRole) {
    const link = node('a', 'Open role interview kit ↗', 'hs-kit-link');
    link.href = '?role=' + encodeURIComponent(associatedRole.id) + '#interview-kit';
    link.dataset.roleLink = associatedRole.id;
    card.append(link);
  }
  const item = node('li');
  item.append(card);
  return item;
}

function showPipeline(snapshot, focusId = '') {
  const candidates = new Map(employerStages.map(stage => [stage, []]));
  for (const person of employerCandidates) candidates.get(stageFor(person, snapshot)).push(person);
  const overview = document.getElementById('hs-stage-overview');
  const counts = [];
  const lanes = [];
  for (const [stage, people] of candidates) {
    const stat = node('li');
    stat.toggleAttribute('data-active', people.length > 0);
    stat.append(node('strong', String(people.length)), node('span', stage));
    counts.push(stat);
    const lane = node('section', '', 'hs-lane');
    const title = node('h3', stage);
    const count = node('span', String(people.length));
    count.setAttribute('aria-label', people.length + (people.length === 1 ? ' candidate' : ' candidates'));
    title.append(count);
    const list = node('ul');
    if (people.length) list.append(...people.map(person => candidateCard(person, stage)));
    else list.append(node('li', 'No candidates at this stage.', 'hs-empty'));
    lane.append(title, list);
    lanes.push(lane);
  }
  overview.replaceChildren(...counts);
  pipeline.replaceChildren(...lanes);
  if (focusId) {
    const restorable = [...pipeline.querySelectorAll('select')].find(select => select.dataset.person === focusId);
    restorable?.focus();
    return restorable?.closest('.hs-candidate');
  }
}

const initial = workspaceSnapshot(window);
const selected = populateRoles(initial, new URL(window.location.href).searchParams.get('role'));
openRole(selected);
showPipeline(initial);
controls.hidden = false;

picker.addEventListener('change', () => {
  const next = roles.find(item => item.id === picker.value);
  if (!next) return;
  openRole(next, true);
  updateAddress(next.id);
});

briefForm.addEventListener('input', () => showBriefNotes(briefFromForm()));
briefForm.addEventListener('submit', event => {
  event.preventDefault();
  saveDraft(role.id, 'brief', briefFromForm(), 'hs-brief-feedback', 'Role review saved in this browser.');
});
kitForm.addEventListener('submit', event => {
  event.preventDefault();
  saveDraft(role.id, 'kit', kitFromForm(), 'hs-kit-feedback', 'Interview kit saved in this browser.');
});
document.getElementById('hs-download-brief').addEventListener('click', exportRoleBrief);
document.getElementById('hs-download-kit').addEventListener('click', exportKit);

pipeline.addEventListener('change', event => {
  const field = event.target;
  const target = employerCandidates.find(person => person.id === field.dataset.person);
  if (!target || !employerStages.includes(field.value)) return;
  const stage = field.value;
  const stored = updateWorkspaceEmployerStage(window, target.id, stage);
  const movedCard = showPipeline(workspaceSnapshot(window), target.id);
  if (stored && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    movedCard?.animate([{ backgroundColor: '#243938' }, { backgroundColor: '#151e24' }], { duration: 630 });
  }
  feedback(
    'hs-pipeline-feedback',
    stored ? target.name + ' moved to ' + stage + '. The Employer desk is up to date.'
      : 'The stage could not be saved. Check browser storage and try again.',
    !stored
  );
});

pipeline.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('[data-role-link]');
  const next = link && roles.find(item => item.id === link.dataset.roleLink);
  if (!next) return;
  event.preventDefault();
  openRole(next, true);
  updateAddress(next.id, '#interview-kit');
  const heading = document.getElementById('hs-kit-title');
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  document.getElementById('interview-kit').scrollIntoView();
});

window.addEventListener('storage', event => {
  if (event.key === recordsKey) return;
  const focused = pipeline.contains(document.activeElement) ? document.activeElement.dataset.person : '';
  showPipeline(workspaceSnapshot(window), focused);
});
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  const snapshot = workspaceSnapshot(window);
  const next = populateRoles(snapshot, role.id);
  openRole(next, true);
  showPipeline(snapshot);
});
