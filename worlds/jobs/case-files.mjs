import { installToolFinder } from './signal-search.mjs';

installToolFinder();
const opportunities = './workspace.html?tab=opportunities#career-panel';
const profile = './workspace.html?tab=profile#career-panel';
const employerDesk = './workspace.html?tab=employer#career-panel';
const revenue = './revenue.html?view=sample';

const cases = {
  candidate: {
    name: 'Avery Morgan',
    opener: {
      question: 'Which evidence leads the résumé?',
      context: 'Avery is applying to be a Venue Operations Coordinator at Ember Hall. The role asks for shift scheduling, venue logistics and customer communication.',
      choices: [
        { title: 'Lead with the six-person rota', detail: 'Show how Avery plans cover and coordinates shift handovers.', step: 'qualification', log: 'Six-person shift rota' },
        { title: 'Lead with weekend event preparation', detail: 'Show how Avery prepares venue stock and equipment checklists.', step: 'qualification', log: 'Event stock and equipment checks' }
      ]
    },
    qualification: {
      question: 'How do you handle the first-aid gap?',
      context: 'Ember Hall lists first aid as preferred. Avery’s sample profile includes venue experience and leaves qualifications blank.',
      choices: [
        {
          title: 'Flag it for review', detail: 'Keep the résumé factual and review the missing evidence in the match view.', log: 'Gap flagged for review',
          outcome: { title: 'Review the evidence before applying.', text: 'The résumé can lead with your selected evidence. First aid stays visible as a gap, so Avery can review it before sharing the draft.', link: ['Open Opportunities', 'Load the sample profile and inspect Venue Operations Coordinator.', opportunities] }
        },
        {
          title: 'Ask about training', detail: 'Take a question about first-aid training into the next conversation.', log: 'Training question prepared',
          outcome: { title: 'Take a specific question forward.', text: 'Avery can lead with documented experience and ask when a first-aid qualification is expected and whether training is available. The case file leaves the decision with Avery and the employer.', link: ['Open My profile', 'Load Avery’s sample experience and review a tailored résumé.', profile] }
        }
      ]
    }
  },
  employer: {
    name: 'Ember Hall',
    opener: {
      question: 'What needs attention first?',
      context: 'Ember Hall is filling a Venue Operations Coordinator role. You’re at the Employer desk with a sample candidate pipeline and the option to draft a new listing.',
      choices: [
        { title: 'Review a candidate', detail: 'Pick up Rory’s submitted rota and event changeover example.', step: 'review', log: 'Candidate evidence opened' },
        { title: 'Prepare a listing invoice', detail: 'Connect the role draft to its agreed listing fee.', step: 'invoice', log: 'Listing revenue selected' }
      ]
    },
    review: {
      question: 'What evidence would you ask for?',
      context: 'Rory supplied a weekly rota and described a venue changeover. A reviewer can use either to ask a concrete follow-up before choosing the next stage.',
      choices: [
        {
          title: 'Ask how the rota handled an absence', detail: 'Find out how Rory rearranged cover under pressure.', log: 'Rota follow-up selected',
          outcome: { title: 'Review the rota with Rory.', text: 'A reviewer can explore a specific example of short-notice cover and record the next stage after considering Rory’s answer.', link: ['Open Employer desk', 'Find Rory’s example and try the review stage control.', employerDesk] }
        },
        {
          title: 'Ask for a changeover walkthrough', detail: 'Hear how Rory assigned equipment checks and coordinated handover.', log: 'Changeover follow-up selected',
          outcome: { title: 'Keep the next decision with the reviewer.', text: 'Walk through the sequence, handover owners and the approach to delays. The Employer desk lets a reviewer record the stage manually.', link: ['Open Employer desk', 'Find Rory’s example and try the review stage control.', employerDesk] }
        }
      ]
    },
    invoice: {
      question: 'Has the listing fee been paid?',
      context: 'Suppose Ember Hall agrees a £149 listing fee. Record its issue date and amount in either case. Whether cash has arrived determines the payment status.',
      choices: [
        {
          title: 'The fee is still due', detail: 'Keep the invoice open and include it in the outstanding balance.', log: 'Invoice due',
          outcome: { title: 'The balance stays outstanding.', text: 'An open £149 invoice increases invoiced revenue and the outstanding balance. Cash collected changes when you record the payment.', link: ['Open the sample revenue ledger', 'Try it with an editable sample invoice.', revenue] }
        },
        {
          title: 'The fee has been received', detail: 'Enter the actual payment date to record cash collected.', log: 'Payment received',
          outcome: { title: 'The payment moves into cash collected.', text: 'A payment recorded against the £149 invoice counts as cash on its payment date and closes that invoice’s outstanding balance.', link: ['Open the sample revenue ledger', 'Try recording a payment with the sample data.', revenue] }
        }
      ]
    }
  }
};

const controls = document.querySelectorAll('[data-case-controls]');
const selector = document.querySelector('.dispatch-selector');
const layout = document.querySelector('.dispatch-layout');
const heading = document.getElementById('case-question');
const brief = document.getElementById('case-brief');
const context = document.getElementById('case-context');
const decisions = document.getElementById('case-choices');
const log = document.getElementById('case-log');
const restart = document.getElementById('case-reset');
const renderMap = bindMap(document.getElementById('dispatch-map'));
let active = new URLSearchParams(location.search).get('case') === 'employer' ? 'employer' : 'candidate';
let current = 'opener';
let record = [];
let outcome = null;

function element(tag, label) {
  const node = document.createElement(tag);
  node.textContent = label;
  return node;
}

function choiceControl(title, detail, href) {
  const node = document.createElement(href ? 'a' : 'button');
  node.className = 'dispatch-choice';
  if (href) node.href = href;
  else node.type = 'button';
  const copy = document.createElement('span');
  copy.append(element('strong', title), element('small', detail));
  const arrow = element('span', href ? '↗' : '→');
  arrow.setAttribute('aria-hidden', 'true');
  node.append(copy, arrow);
  return node;
}

function render(focus = false) {
  const scenario = cases[active];
  const milestone = outcome ? 'Dispatch ready' : record.length ? 'Decision 2 of 2' : 'Decision 1 of 2';
  const step = scenario[current];
  brief.textContent = scenario.name + ' · ' + milestone;
  heading.textContent = outcome?.title ?? step.question;
  context.textContent = outcome?.text ?? step.context;
  layout.dataset.case = active;
  selector.querySelectorAll('[data-case]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.case === active)));
  decisions.replaceChildren();
  if (outcome) {
    decisions.append(choiceControl(...outcome.link));
  } else {
    for (const option of step.choices) {
      const button = choiceControl(option.title, option.detail);
      button.addEventListener('click', () => {
        record.push(option.log);
        if (option.outcome) outcome = option.outcome;
        else current = option.step;
        render(true);
      });
      decisions.append(button);
    }
  }
  const values = [scenario.name, record[0] || 'Awaiting choice', record[1] || 'Awaiting choice'];
  const labels = ['Case opened', 'First decision', 'Next move'];
  log.replaceChildren(...values.map((value, index) => {
    const row = document.createElement('li');
    row.dataset.received = String(index <= record.length);
    const label = element('span', labels[index]);
    label.className = 'dispatch-log-label';
    row.append(label, element('strong', value));
    return row;
  }));
  restart.hidden = record.length === 0;
  renderMap(active, record.length);
  if (focus) heading.focus();
}

function begin(caseId, focus = false) {
  active = caseId;
  current = 'opener';
  record = [];
  outcome = null;
  render(focus);
}

selector.addEventListener('click', event => {
  const next = event.target.closest('[data-case]')?.dataset.case;
  if (!next || next === active) return;
  const url = new URL(location.href);
  if (next === 'employer') url.searchParams.set('case', next);
  else url.searchParams.delete('case');
  history.replaceState(history.state, '', url);
  begin(next);
});
restart.addEventListener('click', () => begin(active, true));
controls.forEach(control => { control.hidden = false; });
document.querySelector('[data-case-fallback]').hidden = true;
begin(active);

function bindMap(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const palette = { candidate: '#f0c48a', employer: '#8fd8ff' };
  const lines = {
    candidate: [[-260, -78], [-145, -78], [-64, 0], [42, 0], [128, 78], [265, 78]],
    employer: [[-260, 78], [-145, 78], [-64, 0], [42, 0], [128, -78], [265, -78]]
  };
  const junctions = {
    candidate: [[-145, -78], [42, 0], [210, 78]],
    employer: [[-145, 78], [42, 0], [210, -78]]
  };
  const blocks = [
    [-252, -132, 30, 30, 43], [-200, -134, 38, 42, 75], [-166, -147, 22, 58, 57],
    [-126, -129, 37, 24, 38], [-124, 110, 56, 25, 56], [-66, 130, 37, 43, 96],
    [4, -125, 38, 32, 63], [51, -144, 47, 55, 117], [104, -140, 38, 29, 88],
    [25, 117, 32, 46, 51], [80, 109, 27, 34, 28], [122, 130, 42, 34, 71],
    [203, 118, 52, 37, 96], [178, -148, 44, 42, 67], [236, -159, 34, 43, 108]
  ];
  let width = 0;
  let height = 0;
  let activeSide = 'candidate';
  let stage = 0;
  let frame = 0;
  let start = 0;

  function point(x, z, y = 0) {
    const scale = Math.min(width * .00158, height * .0048);
    const originX = width * (width < 600 ? .78 : .72);
    return [originX + (x - z * .50) * scale, height * .69 + (z * .55 + x * .19 - y) * scale];
  }

  function line(points, color, alpha = 1, size = 1) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = size;
    ctx.beginPath();
    points.forEach((location, index) => {
      const [x, y] = point(...location);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function tower([x, z, w, d, h]) {
    const vertices = level => [[x, z, level], [x + w, z, level], [x + w, z + d, level], [x, z + d, level], [x, z, level]];
    line(vertices(0), '#91a2b5', .24);
    for (const [px, pz] of vertices(0).slice(0, 4)) line([[px, pz], [px, pz, h]], '#a4b1bf', .43);
    line(vertices(h), '#a6bbcc', .53);
    for (let index = 12; index < h; index += 12) {
      line([[x, z + d, index], [x + w, z + d, index], [x + w, z, index]], '#64798b', .29);
    }
    line([[x + w / 2, z + d / 2, h], [x + w / 2, z + d / 2, h + 7]], '#f0c48a', .49);
  }

  function signalPoint(track, nodes, amount) {
    if (stage === 0) return [track[0][0] + (nodes[0][0] - track[0][0]) * amount, track[0][1]];
    const position = amount * 2;
    const segment = Math.floor(Math.min(position, 1.999));
    const points = [nodes[stage - 1], track[stage === 1 ? 2 : 4], nodes[stage]];
    const first = points[segment];
    const last = points[segment + 1];
    const fraction = position - segment;
    return [first[0] + (last[0] - first[0]) * fraction, first[1] + (last[1] - first[1]) * fraction];
  }

  function signal(track, nodes, progress, color) {
    for (let index = 8; index > 0; index--) {
      const before = Math.max(0, progress - index * .024);
      const after = Math.max(0, progress - (index - 1) * .024);
      line([signalPoint(track, nodes, before), signalPoint(track, nodes, after)], color, (9 - index) / 9, 2);
    }
    const [px, py] = point(...signalPoint(track, nodes, progress));
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#fff5df';
    ctx.fillRect(px - 2, py - 2, 4, 4);
    ctx.shadowBlur = 0;
  }

  function draw(progress) {
    ctx.clearRect(0, 0, width, height);
    for (let grid = -300; grid <= 300; grid += 20) line([[grid, -170], [grid, 185]], '#5f7689', .17);
    for (let grid = -160; grid <= 180; grid += 20) line([[-305, grid], [310, grid]], '#5f7689', .18);
    blocks.forEach(tower);
    for (const side of ['candidate', 'employer']) {
      const focus = side === activeSide;
      const color = palette[side];
      const track = lines[side];
      const nodeIndex = junctions[side];
      for (const rail of [-3, 3]) line(track.map(([x, z]) => [x, z + rail]), color, focus ? .5 : .20);
      for (let step = 0; step < track.length - 1; step++) {
        const [x, z] = track[step];
        const [endX, endZ] = track[step + 1];
        const sleepers = Math.ceil(Math.hypot(x - endX, z - endZ) / 10);
        for (let tie = 0; tie < sleepers; tie++) {
          const ratio = tie / sleepers;
          const tx = x + (endX - x) * ratio;
          const tz = z + (endZ - z) * ratio;
          line([[tx, tz - 5], [tx, tz + 5]], color, focus ? .42 : .23);
        }
      }
      nodeIndex.forEach(([x, z], index) => {
        const [px, py] = point(x, z);
        const live = focus && index <= stage;
        ctx.fillStyle = live ? color : '#19222b';
        ctx.strokeStyle = color;
        ctx.globalAlpha = live ? 1 : .45;
        ctx.beginPath();
        ctx.arc(px, py, live ? 4 : 3.2, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = 1;
      });
      if (focus) {
        const [x, z] = nodeIndex[stage];
        const [px, py] = point(x, z);
        const [bx, by] = point(x, z, 45);
        ctx.strokeStyle = color;
        ctx.globalAlpha = .57;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.strokeRect(bx - 3, by - 3, 6, 6);
        ctx.globalAlpha = progress < 1 ? .65 * (1 - progress) : .32;
        ctx.beginPath();
        ctx.ellipse(px, py, 6 + Math.min(progress, .85) * 29, 3 + Math.min(progress, .85) * 13, .18, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.globalAlpha = 1;
        if (progress < 1) signal(track, nodeIndex, progress, color);
      }
    }
  }

  function animate(now) {
    const progress = Math.min(1, Math.max(0, (now - start) / 1420));
    draw(progress);
    if (progress < 1) frame = requestAnimationFrame(animate);
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const density = Math.min(devicePixelRatio, 2);
    canvas.width = Math.floor(width * density);
    canvas.height = Math.floor(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    draw(1);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  reduced.addEventListener('change', () => {
    if (!reduced.matches) return;
    cancelAnimationFrame(frame);
    draw(1);
  });
  return (side, position) => {
    activeSide = side;
    stage = position;
    cancelAnimationFrame(frame);
    if (reduced.matches) draw(1);
    else {
      start = performance.now();
      frame = requestAnimationFrame(animate);
    }
  };
}
