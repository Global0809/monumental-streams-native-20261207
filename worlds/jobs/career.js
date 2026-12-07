import { arrangements, sectors, stages, employerStages, sampleProfile, roles, employerCandidates } from "./career-data.js";
import { makeDocx } from "./resume-export.js";

const DATA_KEY = "aicanfeel.monumental.phase05.mojobs.v1";
const titles = {
  opportunities: "Opportunities",
  profile: "My profile",
  applications: "Application tracker",
  employer: "Employer desk"
};
const blankProfile = () => ({ name: "", email: "", location: "", summary: "", experience: [], evidence: [], qualifications: "" });
const escapeMap = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => escapeMap[character]);
const clean = (value) => String(value ?? "").trim();
const compact = (value) => clean(value).replace(/\s+/g, " ");
const keyFor = (value) => compact(value).toLocaleLowerCase("en-GB");

export function matchRequirements(role, profile) {
  return role.requirements.map((requirement) => {
    const accepted = requirement.accepted.map(keyFor);
    const supporting = profile.evidence.filter((entry) => clean(entry.detail) && accepted.includes(keyFor(entry.skill)));
    const qualification = profile.qualifications.split(/\r?\n/).map(compact).find((line) => accepted.includes(keyFor(line)));
    return { ...requirement, supporting, qualification };
  });
}

export function makeResume(profile, role) {
  const matchedTags = new Set(matchRequirements(role, profile).flatMap((row) => row.supporting.map((entry) => keyFor(entry.skill))));
  const relevant = profile.evidence.filter((entry) => matchedTags.has(keyFor(entry.skill)));
  const other = profile.evidence.filter((entry) => !matchedTags.has(keyFor(entry.skill)));
  const experience = profile.experience.map((entry) => [
    [entry.role, entry.organisation, entry.dates].filter(Boolean).join(" | "),
    clean(entry.detail)
  ].filter(Boolean).join("\n"));
  return [
    compact(profile.name),
    [profile.email, profile.location].map(compact).filter(Boolean).join(" | "),
    profile.summary && "PROFESSIONAL SUMMARY\n" + clean(profile.summary),
    relevant.length && "RELEVANT SKILLS AND EXPERIENCE\n" + relevant.map((entry) => `- ${compact(entry.skill)}: ${compact(entry.detail)}`).join("\n"),
    experience.length && "EMPLOYMENT EXPERIENCE\n" + experience.join("\n\n"),
    other.length && "ADDITIONAL SKILLS\n" + other.map((entry) => `- ${compact(entry.skill)}: ${compact(entry.detail)}`).join("\n"),
    profile.qualifications && "EDUCATION AND QUALIFICATIONS\n" + clean(profile.qualifications)
  ].filter(Boolean).join("\n\n") + "\n";
}

export function makeCoverLetter(profile, role) {
  const evidence = new Map(matchRequirements(role, profile)
    .flatMap(({ supporting }) => supporting.map(({ id, detail }) => [id, compact(detail)])));
  const firstRole = profile.experience[0];
  const firstRoleText = firstRole
    ? `My experience includes working as ${compact(firstRole.role)} at ${compact(firstRole.organisation)}. ${compact(firstRole.detail)}`
    : "";
  const otherEvidence = profile.evidence.slice(0, 2).map(({ detail }) => compact(detail)).join("\n");
  const qualifications = profile.qualifications ? "My qualifications include the following.\n" + clean(profile.qualifications) : "";
  const examples = [...evidence.values()].slice(0, 3).join("\n");

  return [
    `Dear ${compact(role.company)} hiring team,`,
    `I am applying for the ${compact(role.title)} position.`,
    profile.summary && clean(profile.summary),
    examples || firstRoleText || otherEvidence || qualifications,
    "Thank you for considering my application. I would welcome the opportunity to discuss my experience.",
    `Kind regards,\n${compact(profile.name)}`,
    [profile.email, profile.location].map(compact).filter(Boolean).join(" | ")
  ].filter(Boolean).join("\n\n") + "\n";
}

function readData(window) {
  try {
    const stored = JSON.parse(window.localStorage.getItem(DATA_KEY));
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  } catch {
    return null;
  }
}

export function listingRevenueDraft(view, id) {
  const listings = readData(view)?.listings;
  const listing = Array.isArray(listings) && listings.find(entry => entry?.id === id);
  if (!listing) return undefined;
  return {
    stream: "job-listing",
    reference: listing.id,
    customer: clean(listing.company),
    description: clean(listing.title)
  };
}

function currentData(stored) {
  const profile = { ...blankProfile(), ...stored.profile };
  return {
    profile: {
      ...profile,
      experience: Array.isArray(profile.experience) ? profile.experience : [],
      evidence: Array.isArray(profile.evidence) ? profile.evidence : []
    },
    tracker: Array.isArray(stored.tracker) ? stored.tracker : [],
    listings: Array.isArray(stored.listings) ? stored.listings : [],
    employer: stored.employer ?? {}
  };
}

function visibleRoles(listings) {
  return [...roles, ...listings.filter(item => item?.visibility === "Preview")];
}

export function workspaceSnapshot(view) {
  const stored = readData(view);
  const snapshot = currentData(stored ?? {});
  return { ...snapshot, roles: visibleRoles(snapshot.listings), storageReadable: stored !== null };
}

export function updateWorkspaceEmployerStage(view, candidateId, stage) {
  if (!employerStages.includes(stage) || !employerCandidates.some(person => person.id === candidateId)) return false;
  const stored = readData(view);
  if (!stored) return false;
  try {
    const employer = { ...currentData(stored).employer, [candidateId]: stage };
    view.localStorage.setItem(DATA_KEY, JSON.stringify({ ...stored, employer }));
    return true;
  } catch {
    return false;
  }
}

function option(value, selected, label = value) {
  return `<option value="${escape(value)}"${selected === value ? " selected" : ""}>${escape(label)}</option>`;
}

function field(name, label, value = "", attributes = "") {
  return `<label class="mj-field"><span>${escape(label)}</span><input name="${name}" value="${escape(value)}" ${attributes}></label>`;
}

function area(name, label, value = "", attributes = "", rows = 3) {
  return `<label class="mj-field"><span>${escape(label)}</span><textarea name="${name}" rows="${rows}" ${attributes}>${escape(value)}</textarea></label>`;
}

function select(name, label, values, selected, id = "") {
  return `<label class="mj-field"><span>${escape(label)}</span><select name="${name}" ${id ? `id="${id}"` : ""}>${values.map((value) => option(value, selected)).join("")}</select></label>`;
}

function button(label, action, { value = "", primary = false, extra = "" } = {}) {
  return `<button type="button" class="mj-btn${primary ? " mj-btn--primary" : ""}" data-mj-action="${action}" ${value ? `data-mj-value="${escape(value)}"` : ""} ${extra}>${escape(label)}</button>`;
}

const submit = (label) => `<button type="submit" class="mj-btn mj-btn--primary">${escape(label)}</button>`;

function sectionHeading(heading, lead) {
  return `<header class="mj-head"><h2 id="mj-panel-title" tabindex="-1">${heading}</h2><p>${lead}</p></header>`;
}

function note(message) {
  return `<p class="mj-empty">${escape(message)}</p>`;
}

function textValues(form) {
  return Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, clean(value)]));
}

function hasProfile(profile) {
  return Boolean(profile.name || profile.email || profile.location || profile.summary || profile.qualifications || profile.experience.length || profile.evidence.length);
}

function hasResume(profile) {
  return Boolean(profile.name && (profile.evidence.length || profile.experience.length || profile.qualifications || profile.summary));
}

function uid(view) {
  return view.crypto.randomUUID();
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date)
    : "date unavailable";
}

function slug(value) {
  return keyFor(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/**
 * Mount the four MO JOBS demo views inside a dedicated element.
 * The project shell owns positioning and can call open() from its own navigation.
 */
export function renderCareer(root, { initialTab = "opportunities", onTabChange } = {}) {
  const document = root.ownerDocument;
  const window = document.defaultView;
  const controller = new AbortController();
  const { signal } = controller;
  const state = currentData(readData(window) ?? {});
  const filters = { search: "", sector: "", arrangement: "" };
  let tab = Object.hasOwn(titles, initialTab) ? initialTab : "opportunities";
  let selected = null;
  let resumeVisible = false;
  let letterVisible = false;
  const letterDrafts = new Map();
  let profileEdit = { ...state.profile };
  const changedProfileFields = new Set();
  let editingExperience = "";
  let editingEvidence = "";
  let editingListing = "";
  const unsavedSections = new Set();

  root.classList.add("mj-career");
  root.innerHTML = `<nav class="mj-nav" aria-label="MO Jobs tools">
      ${Object.entries(titles).map(([id, title]) => `<button type="button" class="mj-tab" data-mj-action="tab" data-mj-value="${id}">${title}</button>`).join("")}
    </nav>
    <section class="mj-panel" aria-labelledby="mj-panel-title"></section>
    <p class="mj-status" role="status" aria-live="polite" aria-atomic="true"></p>`;
  const panel = root.querySelector(".mj-panel");
  const status = root.querySelector(".mj-status");

  function updateData(section, applyChange) {
    const stored = readData(window);
    const latest = stored && !unsavedSections.has(section) ? currentData(stored)[section] : state[section];
    state[section] = applyChange(latest);
    try {
      window.localStorage.setItem(DATA_KEY, JSON.stringify({ ...stored, [section]: state[section] }));
      unsavedSections.delete(section);
    } catch {
      unsavedSections.add(section);
    }
  }

  function restoreProfileDraft() {
    const changes = Object.fromEntries([...changedProfileFields].map((key) => [key, profileEdit[key]]));
    profileEdit = { ...state.profile, ...changes };
  }

  function refreshStoredData() {
    const stored = readData(window);
    if (!stored) return;
    for (const [section, data] of Object.entries(currentData(stored))) {
      if (!unsavedSections.has(section)) state[section] = data;
    }
    restoreProfileDraft();
  }

  function announce(message) {
    status.textContent = [message, unsavedSections.size ? "Browser storage could not save all changes. Keep this page open to retain them." : ""].filter(Boolean).join(" ");
  }

  function opportunities() {
    return visibleRoles(state.listings);
  }

  function currentRole() {
    return opportunities().find((item) => item.id === selected);
  }

  function filterRoles() {
    const words = keyFor(filters.search).split(" ").filter(Boolean);
    return opportunities().filter((role) => {
      const searchable = keyFor([role.title, role.company, role.sector, role.location, role.type, role.summary, ...role.requirements.map((item) => item.name)].join(" "));
      return (!filters.sector || role.sector === filters.sector)
        && (!filters.arrangement || role.arrangement === filters.arrangement)
        && words.every((word) => searchable.includes(word));
    });
  }

  function rolePreview(role) {
    return `<li>
      <button class="mj-role" type="button" data-mj-action="role" data-mj-value="${escape(role.id)}" aria-expanded="${selected === role.id}" aria-controls="mj-job-details">
        <strong>${escape(role.title)}</strong>
        <span>${escape(role.company)} · ${escape(role.location)}</span>
        <small>${escape(role.type)} / ${escape(role.arrangement)}</small>
      </button>
    </li>`;
  }

  function matchMarkup(role) {
    const profile = state.profile;
    return `<div class="mj-match">
      <h4>Match evidence</h4>
      <p class="mj-meta">Compare the role’s requirements with statements saved in your profile.</p>
      ${!hasProfile(profile) ? button("Add profile evidence", "tab", { value: "profile" }) : ""}
      <ul class="mj-stack">${matchRequirements(role, profile).map((result) => {
        const matched = Boolean(result.supporting.length || result.qualification);
        return `<li>
          <strong>${escape(result.name)}</strong> <span class="mj-badge">${result.level}</span>
          <p class="mj-meta">${matched ? "Profile evidence found" : "No matching evidence saved"}</p>
          ${result.qualification ? `<p>${escape(result.qualification)}</p>` : ""}
          ${result.supporting.map((entry) => `<p>${escape(entry.skill)} · ${escape(entry.detail)}</p>`).join("")}
          ${matched ? "" : `<p class="mj-meta">Relevant evidence may include ${escape(result.accepted.join(", "))}.</p>`}
        </li>`;
      }).join("")}</ul>
    </div>`;
  }

  function jobMarkup(role) {
    if (!role) return note("Choose a role to read its requirements and prepare your application.");
    const profileReady = hasResume(state.profile);
    const tracked = state.tracker.some((item) => item.id === role.id);
    return `<div class="mj-job-head">
        ${button("Back to listings", "back-to-listings", { extra: 'aria-controls="mj-listings"' })}
        <p class="mj-kicker">${escape(role.sector)} / ${escape(role.arrangement)} / Fictional listing</p>
        <h3 class="mj-job-title" tabindex="-1">${escape(role.title)}</h3>
        <p class="mj-meta">${escape(role.company)} · ${escape(role.location)} · ${escape(role.type)}</p>
        <p>${escape(role.summary)}</p>
        <div class="mj-tools">${tracked ? button("Open application tracker", "tab", { value: "applications" }) : button("Add to tracker", "track", { primary: true })}
          <a class="mj-btn" href="./candidate-lab.html?role=${encodeURIComponent(role.id)}#compare">Compare this role ↗</a>
        </div>
      </div>
      ${role.duties.length ? `<h4>What the role involves</h4><ul>${role.duties.map((duty) => `<li>${escape(duty)}</li>`).join("")}</ul>` : ""}
      ${matchMarkup(role)}
      <div class="mj-resume">
        <h4>Tailor your résumé</h4>
        <p class="mj-meta">${profileReady ? "The plain-text export brings relevant entries forward using only the information you supplied." : "Save your name and relevant experience in My profile to prepare a résumé."}</p>
        <div class="mj-tools">${profileReady
          ? button(resumeVisible ? "Hide résumé preview" : "Preview tailored résumé", "resume", { extra: `aria-expanded="${resumeVisible}" aria-controls="mj-resume-preview"` })
            + button("Download tailored résumé (.txt)", "download", { value: "resume-text" })
            + button("Download résumé (.docx)", "download", { value: "resume-docx", primary: true })
          : button("Open My profile", "tab", { value: "profile" })}</div>
        <pre class="mj-output" id="mj-resume-preview" ${resumeVisible ? "" : "hidden"}>${profileReady && resumeVisible ? escape(makeResume(state.profile, role)) : ""}</pre>
      </div>
      ${profileReady ? `<div class="mj-resume mj-letter">
        <h4>Cover letter</h4>
        <p class="mj-meta">Prepare a draft from your saved facts. Review it and add context in your own words before downloading.</p>
        ${button(letterVisible ? "Close cover letter draft" : "Draft cover letter", "letter", { extra: `aria-expanded="${letterVisible}" aria-controls="mj-letter-draft"` })}
        <div class="mj-stack" id="mj-letter-draft" ${letterVisible ? "" : "hidden"}>
          ${letterVisible ? area("letter-draft", "Edit cover letter draft", letterDrafts.get(role.id) ?? makeCoverLetter(state.profile, role), 'maxlength="12000"', 12) : ""}
          <p class="mj-meta">Edits stay in this open page. Download a copy to keep them.</p>
          <div class="mj-tools">${button("Download cover letter (.txt)", "download", { value: "letter-text" })}${button("Download cover letter (.docx)", "download", { value: "letter-docx", primary: true })}</div>
        </div>
      </div>` : ""}
      ${role.question ? `<details class="mj-card mj-practice"><summary>Try an interview question</summary><p>${escape(role.question)}</p><p class="mj-meta">Think of a real example. Outline the situation, what you did and what changed.</p></details>` : ""}
      ${role.exercise ? `<details class="mj-card mj-practice"><summary>Explore a practice exercise</summary><p>${escape(role.exercise)}</p></details>` : ""}`;
  }

  function updateOpportunityResults() {
    const visible = filterRoles();
    if (!visible.some((role) => role.id === selected)) {
      selected = null;
      resumeVisible = false;
      letterVisible = false;
    }
    panel.querySelector(".mj-role-list").innerHTML = visible.map(rolePreview).join("");
    panel.querySelector(".mj-result-count").textContent = `${visible.length} sample ${visible.length === 1 ? "role" : "roles"}`;
    panel.querySelector(".mj-no-roles").hidden = visible.length > 0;
    panel.querySelector("#mj-job-details").innerHTML = jobMarkup(currentRole());
  }

  function opportunitiesMarkup() {
    return sectionHeading("Opportunities in London", "Explore fictional roles, compare requirements and prepare an application.") + `
      <div class="mj-tools mj-filters" aria-label="Filters">
        ${field("search", "Search roles", filters.search, 'type="search" maxlength="120" placeholder="Job title, skill or location"')}
        <label class="mj-field"><span>Sector</span><select name="sector">${option("", filters.sector, "All sectors")}${sectors.map((sector) => option(sector, filters.sector)).join("")}</select></label>
        <label class="mj-field"><span>Work arrangement</span><select name="arrangement">${option("", filters.arrangement, "All arrangements")}${arrangements.map((arrangement) => option(arrangement, filters.arrangement)).join("")}</select></label>
        ${button("Clear filters", "clear-filters")}
      </div>
      <div class="mj-grid">
        <div class="mj-stack">
          <p class="mj-result-count mj-meta" aria-live="polite"></p>
          <ul id="mj-listings" class="mj-role-list" aria-label="Matching roles"></ul>
          <p class="mj-no-roles mj-empty" hidden>Try a wider location or choose fewer filters.</p>
        </div>
        <article class="mj-card mj-job-details" id="mj-job-details"></article>
      </div>`;
  }

  function experienceForm(entry) {
    const values = entry ?? { role: "", organisation: "", dates: "", detail: "" };
    return `<form class="mj-stack" data-mj-form="experience">
      <div class="mj-fields">
        ${field("role", "Job title", values.role, 'required maxlength="120"')}
        ${field("organisation", "Organisation", values.organisation, 'required maxlength="120"')}
        ${field("dates", "Dates as written on your record", values.dates, 'maxlength="64" placeholder="2022–2025"')}
      </div>
      ${area("detail", "What you did and what changed", values.detail, 'required maxlength="750"')}
      <div class="mj-tools">${submit(entry ? "Save experience change" : "Add experience")}${entry ? button("Cancel edit", "cancel-experience") : ""}</div>
    </form>`;
  }

  function evidenceForm(entry) {
    const values = entry ?? { skill: "", detail: "" };
    return `<form class="mj-stack" data-mj-form="evidence">
      ${field("skill", "Skill or transferable experience", values.skill, 'required maxlength="100" placeholder="Example: Team coaching"')}
      ${area("detail", "Evidence from your own experience", values.detail, 'required maxlength="500"')}
      <div class="mj-tools">${submit(entry ? "Save evidence change" : "Add evidence")}${entry ? button("Cancel edit", "cancel-evidence") : ""}</div>
    </form>`;
  }

  function profileMarkup() {
    const profile = profileEdit;
    const editingWork = profile.experience.find((entry) => entry.id === editingExperience);
    const editingSkill = profile.evidence.find((entry) => entry.id === editingEvidence);
    return sectionHeading("Build your profile", "Use a fictional sample or add your own work and skills. This browser stores saved entries.") + `
      <div class="mj-tools">${button("Load sample profile", "sample-profile")}${button("Clear my profile", "clear-profile")}</div>
      <div class="mj-grid">
        <form class="mj-card mj-stack" data-mj-form="profile">
          <h3>Personal details</h3>
          <div class="mj-fields">
            ${field("name", "Full name", profile.name, 'required maxlength="120" autocomplete="name"')}
            ${field("email", "Email for the résumé", profile.email, 'type="email" maxlength="200" autocomplete="email"')}
            ${field("location", "Preferred location", profile.location, 'maxlength="120" autocomplete="address-level2"')}
          </div>
          ${area("summary", "Professional summary", profile.summary, 'maxlength="600"')}
          ${area("qualifications", "Education and qualifications", profile.qualifications, 'maxlength="750" placeholder="Enter one qualification per line"')}
          <div class="mj-tools">${submit("Save profile")}</div>
        </form>
        <div class="mj-stack">
          <section class="mj-card mj-stack">
            <h3>Employment history</h3>
            ${!profile.experience.length ? note("Add the roles you want to appear in the résumé.") : `<ul class="mj-stack">${profile.experience.map((entry) => `<li>
              <strong>${escape(entry.role)}</strong><p class="mj-meta">${escape(entry.organisation)} ${escape(entry.dates)}</p><p>${escape(entry.detail)}</p>
              <div class="mj-tools">${button("Edit experience", "edit-experience", { value: entry.id })}${button("Remove experience", "remove-experience", { value: entry.id })}</div>
            </li>`).join("")}</ul>`}
            ${experienceForm(editingWork)}
          </section>
          <section class="mj-card mj-stack">
            <h3>Skill evidence</h3>
            <p class="mj-meta">Pair each skill with a practical example. MO Jobs uses these entries when it compares a role with your experience.</p>
            ${!profile.evidence.length ? note("Add an example you can explain in an interview.") : `<ul class="mj-stack">${profile.evidence.map((entry) => `<li>
              <strong>${escape(entry.skill)}</strong><p>${escape(entry.detail)}</p>
              <div class="mj-tools">${button("Edit evidence", "edit-evidence", { value: entry.id })}${button("Remove evidence", "remove-evidence", { value: entry.id })}</div>
            </li>`).join("")}</ul>`}
            ${evidenceForm(editingSkill)}
          </section>
        </div>
      </div>`;
  }

  function applicationMarkup() {
    return sectionHeading("Application tracker", "Keep a personal record of your progress. Stage changes are entered by you.") +
      '<div class="mj-tools employer-admin-links"><a class="mj-btn" href="./candidate-lab.html#schedule">Schedule an interview or follow-up ↗</a></div>' +
      (state.tracker.length ? `<ul class="mj-stack mj-records">${state.tracker.map((item) => `
        <li class="mj-card">
          <h3>${escape(item.title)}</h3><p class="mj-meta">${escape(item.company)} · Saved ${escape(formatDate(item.saved))}</p>
          <div class="mj-tools">
            <label class="mj-field"><span>Application stage</span><select name="application-stage" data-mj-id="${escape(item.id)}" aria-label="Stage for ${escape(item.title)}">${stages.map((stage) => option(stage, item.stage)).join("")}</select></label>
            ${opportunities().some((role) => role.id === item.id) ? button("View role", "jump-role", { value: item.id }) : ""}
            ${button("Remove from tracker", "remove-tracker", { value: item.id })}
          </div>
        </li>
      `).join("")}</ul>` : note("You have no saved opportunities yet.") + button("Browse opportunities", "tab", { value: "opportunities", primary: true }));
  }

  function listingForm(entry) {
    return `<form class="mj-card mj-stack" data-mj-form="listing">
      <h3>${entry ? "Edit draft role" : "Draft a role"}</h3>
      <div class="mj-fields">
        ${field("title", "Job title", entry?.title, 'required maxlength="120"')}
        ${field("company", "Example employer", entry?.company, 'required maxlength="120"')}
        ${field("location", "Location", entry?.location ?? "London", 'required maxlength="120"')}
        ${select("sector", "Sector", sectors, entry?.sector)}
        ${select("arrangement", "Work arrangement", arrangements, entry?.arrangement)}
        ${field("type", "Contract or schedule", entry?.type, 'required maxlength="75" placeholder="Full-time"')}
      </div>
      ${area("summary", "Role summary", entry?.summary, 'required maxlength="500"')}
      ${area("requirements", "Role requirements", entry?.requirements.map((item) => item.name).join("\n"), 'required maxlength="600" placeholder="Enter one essential requirement per line"')}
      <div class="mj-tools">${submit(entry ? "Save role changes" : "Save draft role")}${entry ? button("Cancel edit", "cancel-listing") : ""}</div>
    </form>`;
  }

  function employerMarkup() {
    const draft = state.listings.find((entry) => entry.id === editingListing);
    return sectionHeading("Employer desk", "Draft a listing, preview it in Opportunities and move fictional candidates through a manual hiring pipeline.") + `
      <div class="mj-tools employer-admin-links">
        <a class="mj-btn" href="./hiring-studio.html">Hiring Studio ↗</a>
        <a class="mj-btn" href="./revenue.html">Revenue tracker ↗</a>
        <a class="mj-btn" href="./revenue.html?view=sample#scenario">Revenue scenario ↗</a>
      </div>
      <div class="mj-grid">
        <div class="mj-stack">
          ${listingForm(draft)}
          <section class="mj-card mj-stack">
            <h3>Your role drafts</h3>
            ${state.listings.length ? `<ul class="mj-stack">${state.listings.map((entry) => `<li>
              <p><strong>${escape(entry.title)}</strong> <span class="mj-badge">${entry.visibility === "Preview" ? "Visible in demo" : "Draft"}</span></p>
              <div class="mj-tools">
                ${button("Edit role", "edit-listing", { value: entry.id })}
                ${button(entry.visibility === "Preview" ? "Unpublish local preview" : "Publish to local preview", "preview-listing", { value: entry.id })}
                <a class="mj-btn" href="./revenue.html?listing=${encodeURIComponent(entry.id)}#ledger">Record listing revenue ↗</a>
                <a class="mj-btn" href="./hiring-studio.html?role=${encodeURIComponent(entry.id)}#role-review">Review role brief ↗</a>
                ${button("Remove role", "remove-listing", { value: entry.id })}
              </div>
            </li>`).join("")}</ul>` : note("Save a role to see its local preview controls.")}
          </section>
        </div>
        <section class="mj-card mj-stack">
          <h3>Example candidate pipeline</h3>
          <p class="mj-meta">These three records are fictional. Hiring stages move only when you change them.</p>
          <ul class="mj-stack">${employerCandidates.map((person) => `<li>
            <strong>${escape(person.name)}</strong><p class="mj-meta">${escape(person.role)}</p><p>${escape(person.detail)}</p>
            <label class="mj-field"><span>Review stage</span><select name="review-stage" data-mj-id="${escape(person.id)}" aria-label="Review stage for ${escape(person.name)}">${employerStages.map((stage) => option(stage, state.employer[person.id] ?? "New")).join("")}</select></label>
          </li>`).join("")}</ul>
        </section>
      </div>`;
  }

  const renderers = { opportunities: opportunitiesMarkup, profile: profileMarkup, applications: applicationMarkup, employer: employerMarkup };

  function render(focus) {
    root.querySelectorAll(".mj-tab").forEach((element) => {
      if (element.dataset.mjValue === tab) element.setAttribute("aria-current", "page");
      else element.removeAttribute("aria-current");
    });
    panel.dataset.mjTab = tab;
    panel.innerHTML = renderers[tab]();
    if (tab === "opportunities") updateOpportunityResults();
    if (focus) panel.querySelector(focus)?.focus({ preventScroll: true });
  }

  function open(next, { focus = true } = {}) {
    if (!Object.hasOwn(titles, next)) return;
    refreshStoredData();
    tab = next;
    announce("");
    render(focus ? "#mj-panel-title" : "");
    onTabChange?.(tab);
  }

  function saveProfileEntry(key, values, id) {
    const item = { id: id || uid(window), ...values };
    updateData("profile", (profile) => ({
      ...profile,
      [key]: id ? profile[key].map((entry) => entry.id === id ? item : entry) : [...profile[key], item]
    }));
    restoreProfileDraft();
  }

  function handleSubmit(event) {
    const form = event.target;
    const kind = form.dataset.mjForm;
    if (!kind) return;
    event.preventDefault();
    const values = textValues(form);
    const required = [...form.querySelectorAll("[required]")].find((entry) => !values[entry.name]);
    if (required) {
      announce("Fill in the required field before saving.");
      required.focus();
      return;
    }
    if (kind === "profile") {
      const changes = Object.fromEntries([...changedProfileFields].map((key) => [key, values[key]]));
      updateData("profile", (profile) => ({ ...profile, ...changes }));
      changedProfileFields.clear();
      restoreProfileDraft();
      render('[name="name"]');
      announce("Profile saved.");
      return;
    }
    if (kind === "experience") {
      saveProfileEntry("experience", values, editingExperience);
      editingExperience = "";
      render('[data-mj-form="experience"] input');
      announce("Employment entry saved.");
      return;
    }
    if (kind === "evidence") {
      saveProfileEntry("evidence", values, editingEvidence);
      editingEvidence = "";
      render('[data-mj-form="evidence"] input');
      announce("Skill evidence saved.");
      return;
    }
    const current = state.listings.find((entry) => entry.id === editingListing);
    const requirements = [...new Set(values.requirements.split(/\r?\n/).map(compact).filter(Boolean))]
      .slice(0, 12)
      .map((name) => ({ name, accepted: [name], level: "Essential" }));
    const entry = {
      ...values, id: current?.id ?? uid(window), visibility: current?.visibility ?? "Draft",
      requirements, duties: []
    };
    updateData("listings", (listings) => current
      ? listings.map((row) => row.id === current.id ? { ...entry, visibility: row.visibility } : row)
      : [...listings, entry]);
    editingListing = "";
    render('[data-mj-form="listing"] input');
    announce(current ? "Role changes saved." : "Draft role saved.");
  }

  function handleInput(event) {
    const input = event.target;
    if (panel.dataset.mjTab === "opportunities" && Object.hasOwn(filters, input.name)) {
      filters[input.name] = input.value;
      updateOpportunityResults();
    }
    if (input.form?.dataset.mjForm === "profile") {
      profileEdit[input.name] = input.value;
      changedProfileFields.add(input.name);
    }
    if (input.name === "letter-draft" && selected) letterDrafts.set(selected, input.value);
  }

  function handleChange(event) {
    const control = event.target;
    if (control.name === "application-stage" && stages.includes(control.value)) {
      const item = state.tracker.find((row) => row.id === control.dataset.mjId);
      if (item) {
        updateData("tracker", (items) => items.map((entry) => entry.id === item.id ? { ...entry, stage: control.value } : entry));
        announce(state.tracker.some((entry) => entry.id === item.id)
          ? `${item.title} moved to ${control.value} in your tracker.`
          : "That role has already been removed from your tracker.");
      }
    }
    if (control.name === "review-stage" && employerStages.includes(control.value) && employerCandidates.some((person) => person.id === control.dataset.mjId)) {
      updateData("employer", (pipeline) => ({ ...pipeline, [control.dataset.mjId]: control.value }));
      announce("Example candidate stage updated.");
    }
  }

  function setRole(id) {
    selected = id;
    resumeVisible = false;
    letterVisible = false;
    updateOpportunityResults();
    const title = panel.querySelector(".mj-job-title");
    title?.focus({ preventScroll: true });
    if (title && window.matchMedia("(max-width: 760px)").matches) {
      panel.querySelector("#mj-job-details").scrollIntoView({ block: "start" });
    }
  }

  function returnToListings() {
    const target = panel.querySelector('.mj-role[aria-expanded="true"]') ?? panel.querySelector('input[name="search"]');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }

  function downloadDocument(format) {
    const role = currentRole();
    if (!role || !hasResume(state.profile)) return;
    const isLetter = format.startsWith("letter-");
    const isDocx = format.endsWith("-docx");
    const text = isLetter ? (letterDrafts.get(role.id) ?? makeCoverLetter(state.profile, role)).trimEnd() : makeResume(state.profile, role);
    if (!clean(text)) {
      announce("Add text to the cover letter before downloading.");
      return;
    }
    const file = isDocx ? makeDocx(text, { resume: !isLetter }) : new Blob([text], { type: "text/plain;charset=utf-8" });
    const anchor = document.createElement("a");
    const url = URL.createObjectURL(file);
    anchor.href = url;
    const suffix = isLetter ? "-cover-letter" : "";
    anchor.download = `${slug(state.profile.name) || "candidate"}-${slug(role.title) || "application"}${suffix}.${isDocx ? "docx" : "txt"}`;
    root.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    announce(`${isLetter ? "Cover letter" : "Tailored résumé"} downloaded as ${isDocx ? "a Word document" : "plain text"}.`);
  }

  function trackRole() {
    const role = currentRole();
    if (!role || state.tracker.some((item) => item.id === role.id)) return;
    const { id, title, company } = role;
    updateData("tracker", (items) => items.some((item) => item.id === id) ? items : [...items, { id, title, company, saved: Date.now(), stage: "Saved" }]);
    updateOpportunityResults();
    panel.querySelector(".mj-job-head .mj-btn")?.focus({ preventScroll: true });
    announce(`${title} added to your tracker.`);
  }

  function clearFilters() {
    Object.assign(filters, { search: "", sector: "", arrangement: "" });
    render('input[name="search"]');
  }

  function importProfile(useSample) {
    refreshStoredData();
    if (hasProfile(profileEdit)) {
      const message = useSample ? "Replace this browser’s saved profile with fictional sample data?" : "Remove the profile from this browser?";
      if (!window.confirm(message)) return;
    }
    updateData("profile", () => useSample ? structuredClone(sampleProfile) : blankProfile());
    changedProfileFields.clear();
    restoreProfileDraft();
    letterDrafts.clear();
    editingExperience = "";
    editingEvidence = "";
    render('[name="name"]');
    announce(useSample ? "Fictional sample profile loaded." : "Profile cleared.");
  }

  function editProfileEntry(key, id, remove = false) {
    const kind = key === "experience" ? "experience" : "evidence";
    if (remove) {
      updateData("profile", (profile) => ({ ...profile, [key]: profile[key].filter((entry) => entry.id !== id) }));
      restoreProfileDraft();
    }
    if (kind === "experience") editingExperience = remove ? "" : id;
    else editingEvidence = remove ? "" : id;
    render(`[data-mj-form="${kind}"] input`);
    if (remove) announce(kind === "experience" ? "Experience removed." : "Evidence removed.");
  }

  function editListing(id, action) {
    if (action === "edit-listing" || action === "cancel-listing") {
      editingListing = id;
      render('[data-mj-form="listing"] input');
      return;
    }
    const listing = state.listings.find((row) => row.id === id);
    if (!listing) return;
    const removed = action === "remove-listing";
    const visibility = listing.visibility === "Preview" ? "Draft" : "Preview";
    if (removed) {
      if (editingListing === id) editingListing = "";
    }
    updateData("listings", (listings) => removed
      ? listings.filter((row) => row.id !== id)
      : listings.map((row) => row.id === id ? { ...row, visibility } : row));
    render('[data-mj-form="listing"] input');
    announce(removed ? "Role removed from this browser." : visibility === "Preview" ? "Role is now visible in this browser’s Opportunities." : "Role returned to drafts.");
  }

  const actions = {
    tab: (id) => open(id),
    role: setRole,
    "back-to-listings": returnToListings,
    "jump-role": (id) => {
      Object.assign(filters, { search: "", sector: "", arrangement: "" });
      selected = id;
      resumeVisible = false;
      letterVisible = false;
      open("opportunities");
    },
    "clear-filters": clearFilters,
    track: trackRole,
    resume: () => {
      resumeVisible = !resumeVisible;
      updateOpportunityResults();
      panel.querySelector('[data-mj-action="resume"]')?.focus({ preventScroll: true });
    },
    letter: () => {
      letterVisible = !letterVisible;
      updateOpportunityResults();
      const selector = letterVisible ? 'textarea[name="letter-draft"]' : '[data-mj-action="letter"]';
      panel.querySelector(selector)?.focus({ preventScroll: true });
    },
    download: downloadDocument,
    "sample-profile": () => importProfile(true),
    "clear-profile": () => importProfile(false),
    "edit-experience": (id) => editProfileEntry("experience", id),
    "remove-experience": (id) => editProfileEntry("experience", id, true),
    "cancel-experience": () => editProfileEntry("experience", ""),
    "edit-evidence": (id) => editProfileEntry("evidence", id),
    "remove-evidence": (id) => editProfileEntry("evidence", id, true),
    "cancel-evidence": () => editProfileEntry("evidence", ""),
    "remove-tracker": (id) => {
      updateData("tracker", (items) => items.filter((row) => row.id !== id));
      render("#mj-panel-title");
      announce("Role removed from your tracker.");
    },
    "edit-listing": editListing,
    "preview-listing": editListing,
    "remove-listing": editListing,
    "cancel-listing": editListing
  };

  root.addEventListener("click", (event) => {
    const control = event.target.closest("[data-mj-action]");
    if (!control || !root.contains(control)) return;
    const action = control.dataset.mjAction;
    if (Object.hasOwn(actions, action)) actions[action](control.dataset.mjValue ?? "", action);
  }, { signal });
  root.addEventListener("input", handleInput, { signal });
  root.addEventListener("change", handleChange, { signal });
  root.addEventListener("submit", handleSubmit, { signal });

  render();
  return {
    open,
    destroy: () => {
      controller.abort();
      root.classList.remove("mj-career");
      root.replaceChildren();
    }
  };
}
