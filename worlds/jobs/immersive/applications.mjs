const workbenchOrigin = "https://monumental-mo-jobs-live.globalgupta14.chatgpt.site";
const query = new URLSearchParams(location.search);
const workbench = location.origin === workbenchOrigin || (
  ["127.0.0.1", "localhost"].includes(location.hostname) && location.pathname === "/immersive/applications.html"
);
const sample = query.get("mode") === "sample" || (!workbench && query.get("mode") !== "live");
const phase = document.querySelector(".app-main");
const byId = id => document.getElementById(id);
const sceneHost = byId("app-scene");
const stages = byId("app-stages");
const picker = byId("app-picker");

const labels = {
  draft: "Draft", submitted: "Submitted", in_review: "In review", interview: "Interview",
  offer: "Offer", hired: "Hired", declined: "Declined", withdrawn: "Withdrawn"
};
const descriptions = {
  draft: "A draft stays private until you submit it.",
  submitted: "A submitted application is available to the employer for review.",
  in_review: "The employer is reviewing the application. Check back for updates.",
  interview: "When the employer shares times, you can choose a slot from your application.",
  offer: "The employer has moved the application to the offer stage. Open the application to review its latest update.",
  hired: "The employer marked the application as hired.",
  declined: "The employer closed the application.",
  withdrawn: "You withdrew this application."
};
const futureDescriptions = {
  draft: "This is where an application starts before submission.",
  submitted: "This stop records when an application is sent to the employer.",
  in_review: "The employer can move an application here while reviewing it.",
  interview: "The employer may invite you to an interview and share available times.",
  offer: "If the employer decides to make an offer, this stop records that update.",
  hired: "This stop records the outcome if the employer marks the application as hired."
};
const mainLine = ["draft", "submitted", "in_review", "interview", "offer", "hired"];
const stationIndex = key => mainLine.includes(key) ? mainLine.indexOf(key) : mainLine.length;
const stageKnown = key => Object.hasOwn(labels, key);
const interviewChanges = new Set(["submitted", "in_review", "interview"]);
const eventFormatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });
const interviewFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short"
});
const interviewTypes = { onsite: "On-site", video: "Video call", phone: "Phone call" };
const hostedRail = new URL("/immersive/applications.html?mode=live", workbenchOrigin);
const workbenchBase = workbench ? location.origin : workbenchOrigin;
const roleJobs = new URL("/live/", workbenchBase);
const now = Date.now();
const daysFromNow = (day, hour = 10) => {
  const date = new Date(now + day * 86_400_000);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

function example(id, jobTitle, organisationName, history, dates, sceneType, slots = []) {
  const records = history.map((status, index) => ({ status, createdAt: daysFromNow(dates[index]) }));
  return {
    id, jobTitle, organisationName, sceneType, history: records, interviews: slots,
    status: records.at(-1).status, updatedAt: records.at(-1).createdAt
  };
}
const examples = [
  example("edit", "Assistant Editor", "Northlight Post · Fictional employer",
    ["draft", "submitted", "in_review", "interview"], [-12, -10, -6, -2], "suite", [
      { status: "available", kind: "video", startsAt: daysFromNow(2, 11) },
      { status: "available", kind: "video", startsAt: daysFromNow(3, 16) }
    ]),
  example("stage", "Stage Lighting Technician", "Meridian Theatre · Fictional employer",
    ["draft", "submitted", "in_review"], [-10, -8, -4], "venue")
];

let applications = [];
let application;
let inspectedStage;
let scene;
let detailRequest;
let sessionRequest;
let replayTimer;
let replayActive = false;
let doRetry;

function text(id, value) {
  byId(id).textContent = value;
}

function show(id, visible) {
  byId(id).hidden = !visible;
}

function action(id, caption, url) {
  const anchor = byId(id);
  anchor.hidden = !caption;
  if (caption) {
    anchor.textContent = caption;
    anchor.href = url;
  } else {
    anchor.removeAttribute("href");
  }
}

function portal(view, id) {
  const url = new URL(roleJobs);
  url.searchParams.set("view", view);
  if (id) url.searchParams.set("id", id);
  return url;
}

function nativeSignIn() {
  const next = new URL("/signin-with-chatgpt", location.origin);
  next.searchParams.set("return_to", location.pathname + "?mode=live");
  return next;
}

function dateLabel(value, formatter = eventFormatter) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? formatter.format(date) : "";
}

function timeNode(value, formatter) {
  const node = document.createElement("time");
  node.dateTime = value;
  node.textContent = dateLabel(value, formatter);
  return node;
}

function cleanListItem(item) {
  return {
    id: item.id,
    jobId: item.jobId,
    status: item.status,
    jobTitle: item.jobTitle || "Application",
    organisationName: item.organisationName || "",
    createdAt: item.createdAt,
    updatedAt: item.updatedAt
  };
}

function cleanDetail(data) {
  const item = cleanListItem(data);
  item.history = (data.history ?? []).filter(event => stageKnown(event.status)).map(({ status, createdAt }) => ({ status, createdAt }));
  item.interviews = (data.interviews ?? []).map(({ status, startsAt, kind }) => ({ status, startsAt, kind }));
  return item;
}

async function api(path, signal) {
  if (!workbench || sample) throw new Error("Private workspace required.");
  const response = await fetch("/api/" + path, { credentials: "same-origin", cache: "no-store", signal });
  if (!response.ok) {
    const error = new Error("Application service unavailable.");
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function applyScene(previewIndex) {
  const trainIndex = application ? stationIndex(application.status) : null;
  scene?.select({
    focus: inspectedStage ? stationIndex(inspectedStage) : 2,
    train: previewIndex ?? trainIndex,
    recorded: new Set((application?.history ?? []).map(({ status }) => stationIndex(status))),
    active: trainIndex
  });
}

function blank(title, copy, options = {}) {
  stopReplay(false);
  application = null;
  inspectedStage = null;
  show("app-journey", false);
  show("app-history", false);
  show("app-times", false);
  show("app-explore", false);
  show("app-return", false);
  show("app-replay", false);
  show("app-record", false);
  byId("app-history-list").replaceChildren();
  byId("app-times").replaceChildren();
  stages.replaceChildren();
  text("app-camera-label", "Rail view");
  text("app-camera-title", "Application stages");
  text("app-panel-kicker", options.kicker ?? "Application details");
  text("app-panel-title", title);
  text("app-panel-copy", copy);
  action("app-primary", options.primary?.[0], options.primary?.[1]);
  action("app-secondary", options.secondary?.[0], options.secondary?.[1]);
  doRetry = options.retry;
  show("app-retry", Boolean(doRetry));
  text("app-message", options.announce ? title + ". " + copy : "");
  applyScene();
}

function fillPicker() {
  picker.replaceChildren(...applications.map(item => {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.jobTitle;
    return option;
  }));
  show("app-picker-wrap", applications.length > 0);
}

function eventRecorded(key) {
  return application.history.findLast(item => item.status === key);
}

function stopState(key) {
  if (key === application.status) return "current";
  return eventRecorded(key) ? "recorded" : "possible";
}

function createJourney() {
  const closed = !mainLine.includes(application.status);
  const stops = closed ? [...mainLine.slice(0, -1), application.status] : mainLine;
  const ordered = closed
    ? stops.filter(key => eventRecorded(key) || key === application.status || key === "draft")
    : stops;
  stages.replaceChildren(...ordered.map(key => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const status = stopState(key);
    button.type = "button";
    button.dataset.stage = key;
    button.dataset.state = status;
    button.setAttribute("aria-controls", "app-panel-data");
    const label = document.createElement("span");
    const marker = document.createElement("small");
    label.textContent = labels[key];
    marker.textContent = status === "current" ? "Current stage" : status === "recorded" ? "Recorded" : "Possible stage";
    button.append(label, marker);
    button.addEventListener("click", () => {
      stopReplay(false);
      viewStage(key, { announce: true });
    });
    item.append(button);
    return item;
  }));
  show("app-journey", true);
  text("app-route-caption", closed ? "Browse the stages recorded for this application." : "Choose a stop to see its details.");
  const history = byId("app-history-list");
  history.replaceChildren(...[...application.history].reverse().map(({ status, createdAt }) => {
    const item = document.createElement("li");
    const title = document.createElement("strong");
    title.textContent = labels[status];
    item.append(title, timeNode(createdAt));
    return item;
  }));
  show("app-history", history.childElementCount > 0);
}

function drawTimes() {
  const destination = byId("app-times");
  destination.replaceChildren();
  const canBook = interviewChanges.has(application.status);
  const booked = application.interviews.find(slot => slot.status === "booked");
  const available = canBook ? application.interviews.filter(slot => slot.status === "available" && Date.parse(slot.startsAt) > Date.now()) : [];
  const visible = Boolean(booked || available.length);
  show("app-times", visible);
  if (!visible) return { booked, available };
  const heading = document.createElement("h3");
  heading.textContent = booked
    ? Date.parse(booked.startsAt) > Date.now() ? "Booked interview" : "Past interview"
    : sample ? "Sample interview times" : "Offered times";
  const list = document.createElement("ul");
  const times = booked ? [booked] : available.slice(0, 3);
  for (const slot of times) {
    const item = document.createElement("li");
    const kind = document.createElement("small");
    kind.textContent = interviewTypes[slot.kind] ?? "";
    item.append(timeNode(slot.startsAt, interviewFormatter), kind);
    list.append(item);
  }
  if (!booked && available.length > times.length) {
    const more = document.createElement("li");
    more.textContent = "More times are available in your application.";
    list.append(more);
  }
  destination.append(heading, list);
  return { booked, available };
}

function viewStage(key, { announce = false, previewIndex } = {}) {
  if (!application || !stageKnown(key)) return;
  inspectedStage = key;
  const state = stopState(key);
  const isCurrent = state === "current";
  const event = eventRecorded(key);
  const caption = replayActive ? "Sample replay" : isCurrent ? "Current stage" : state === "recorded" ? "Recorded stage" : "Possible stage";
  text("app-camera-label", caption);
  text("app-camera-title", labels[key]);
  text("app-panel-kicker", (sample ? "Sample journey · " : "Private application · ") + caption);
  text("app-panel-title", labels[key]);
  const copy = state === "possible" ? futureDescriptions[key] : isCurrent ? descriptions[key] : (futureDescriptions[key] ?? descriptions[key]);
  text("app-panel-copy", copy ?? "");
  const recordDate = dateLabel(event?.createdAt ?? (isCurrent ? application.updatedAt : null));
  text("app-record", [application.jobTitle, application.organisationName,
    recordDate ? (event ? "Recorded " : "Updated ") + recordDate : ""].filter(Boolean).join(" · "));
  show("app-record", true);
  show("app-explore", isCurrent);
  show("app-return", !isCurrent);
  show("app-replay", sample);
  show("app-retry", false);

  const times = isCurrent ? drawTimes() : null;
  if (!times) show("app-times", false);
  if (isCurrent && key === "interview" && !times.booked && !times.available.length) {
    text("app-panel-copy", "The application is at the interview stage. Interview times will appear when the employer offers them.");
  }
  if (sample) {
    action("app-primary", "Open my private railway", (workbench ? new URL("?mode=live", location.href) : hostedRail));
    action("app-secondary", "Explore sample workplace", new URL("./workplace.html?set=" + application.sceneType, location.href));
  } else {
    const primary = application.status === "draft" ? "Continue draft"
      : times?.booked && Date.parse(times.booked.startsAt) > Date.now() ? "Manage interview"
      : times?.available.length ? "Choose interview time" : "Open application";
    action("app-primary", primary, portal("application", application.id));
    action("app-secondary", "Browse live roles", roleJobs);
  }
  for (const button of stages.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.stage === key));
  }
  if (announce) text("app-message", labels[key] + ". " + caption + ".");
  applyScene(previewIndex);
}

function showApplication(item) {
  application = item;
  createJourney();
  viewStage(item.status);
}

function stopReplay(restore = true) {
  window.clearTimeout(replayTimer);
  const wasPlaying = replayActive;
  replayActive = false;
  text("app-replay", "Replay sample journey");
  if (restore && wasPlaying && application) viewStage(application.status);
}

function replay() {
  if (!sample || !application) return;
  if (replayActive) {
    stopReplay();
    return;
  }
  const route = application.history.map(item => item.status);
  let next = 0;
  replayActive = true;
  text("app-replay", "Stop sample replay");
  const advance = () => {
    const station = route[next++];
    if (!station) {
      stopReplay();
      return;
    }
    viewStage(station, { previewIndex: stationIndex(station) });
    replayTimer = window.setTimeout(advance, 1350);
  };
  advance();
}

async function chooseApplication(id) {
  stopReplay(false);
  detailRequest?.abort();
  if (sample) {
    const example = applications.find(item => item.id === id);
    if (example) showApplication(example);
    return;
  }
  const controller = detailRequest = new AbortController();
  blank("Loading application", "Retrieving the latest stage and interview times.");
  try {
    const { application: result } = await api("applications/" + encodeURIComponent(id), controller.signal);
    if (detailRequest !== controller || controller.signal.aborted) return;
    showApplication(cleanDetail(result));
    text("app-message", "Application updated. Current stage: " + labels[application.status] + ".");
  } catch (error) {
    if (error.name === "AbortError" || detailRequest !== controller) return;
    if (error.status === 401 || error.status === 403) {
      applications = [];
      fillPicker();
      blank("Sign in as a candidate", "Your application stages are available in your candidate workspace.", {
        primary: ["Sign in with ChatGPT", nativeSignIn()], secondary: ["Browse open roles", roleJobs], announce: true
      });
      return;
    }
    blank("Application unavailable", "This application could not be opened.", {
      primary: ["Open My applications", portal("applications")],
      retry: () => chooseApplication(id), announce: true
    });
  }
}

async function loadLive() {
  sessionRequest?.abort();
  detailRequest?.abort();
  const controller = sessionRequest = new AbortController();
  applications = [];
  fillPicker();
  blank("Loading applications", "Retrieving your private application list.");
  try {
    const { user } = await api("session", controller.signal);
    if (controller.signal.aborted) return;
    if (!user) {
      blank("Sign in to your railway", "Use your candidate account to see your applications and interview times.", {
        primary: ["Sign in with ChatGPT", nativeSignIn()], secondary: ["Browse open roles", roleJobs]
      });
      return;
    }
    if (user.role !== "candidate") {
      blank("Candidate workspace", "Your account uses a different MO JOBS workspace. Open your account to continue there.", {
        primary: ["Open my account", portal("account")], secondary: ["Browse open roles", roleJobs]
      });
      return;
    }
    const list = await api("applications", controller.signal);
    if (controller.signal.aborted) return;
    applications = list.applications.map(cleanListItem);
    fillPicker();
    if (applications.length) {
      await chooseApplication(applications[0].id);
    } else {
      blank("No applications yet", "Start with a published role. Your private railway will show its progress from draft onward.", {
        primary: ["Browse open roles", roleJobs], secondary: ["Explore the city search", new URL("./city.html?mode=live", location.href)]
      });
    }
  } catch (error) {
    if (error.name === "AbortError" || controller.signal.aborted) return;
    blank("Applications unavailable", "Your private application list could not be loaded.", {
      primary: ["Open live hiring", roleJobs], retry: loadLive, announce: true
    });
  }
}

picker.addEventListener("change", () => chooseApplication(picker.value));
byId("app-retry").addEventListener("click", () => doRetry?.());
byId("app-return").addEventListener("click", () => {
  stopReplay(false);
  viewStage(application.status, { announce: true });
  byId("app-panel-title").focus();
});
byId("app-replay").addEventListener("click", replay);

phase.dataset.mode = sample ? "sample" : "live";
text("app-mode", sample ? "Fictional sample journey" : "Private application view");
if (sample) {
  applications = examples;
  fillPicker();
  showApplication(examples[0]);
} else if (workbench) {
  loadLive();
  window.addEventListener("pagehide", () => {
    sessionRequest?.abort();
    detailRequest?.abort();
    applications = [];
    fillPicker();
    blank("Private application view", "Open your workspace to see your applications.");
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) loadLive();
  });
} else {
  blank("Open your private railway", "Sign in at the live workspace to see your own application stages.", {
    primary: ["Open my private railway", hostedRail],
    secondary: ["View the sample journey", new URL("?mode=sample", location.href)]
  });
}

import("./applications-scene.mjs").then(({ createRailway }) => {
  scene = createRailway(sceneHost, byId("app-canvas"));
  applyScene();
}).catch(() => {
  sceneHost.dataset.scene = "fallback";
});
