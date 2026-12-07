import {
  REVENUE_STREAMS, REVENUE_STATUS, REVENUE_PERIODS, REVENUE_KEY, MAX_RECORDS,
  localDate, daysAfter, penceFromAmount, poundsFromPence, validateRevenueRecord,
  revenuePeriod, revenueSlice, revenueStatusAt, formatRevenue, formatRevenueDate, revenueCSV, demoInvoices
} from "./revenue-data.js";

const format = "mo-jobs-revenue";
const labels = {
  issued: ["Invoiced in period", "Invoices by issue date. Voids excluded."],
  collected: ["Cash collected", "Payments by the recorded payment date."],
  open: ["Outstanding balance", "Unpaid at the end of the selected period."],
  overdue: ["Overdue balance", "Past due and still part of the outstanding balance."]
};

const statusFilters = { all: "All statuses", ...REVENUE_STATUS, overdue: "Overdue" };
const filterStreams = { all: "All revenue streams", ...REVENUE_STREAMS };
const escaped = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = value => String(value ?? "").replace(/[&<>"']/g, char => escaped[char]);
const keyFor = value => value.toLocaleLowerCase("en-GB");
const pageSize = 20;

function button(label, action, { primary = false, id = "", disabled = false, extra = "" } = {}) {
  return '<button type="button" class="rev-btn' + (primary ? ' rev-btn--primary' : '') + '" data-rev-action="' + action + '"' +
    (id ? ' data-rev-id="' + escape(id) + '"' : '') + (disabled ? " disabled" : "") + extra + ">" + escape(label) + "</button>";
}

function options(choices, selected) {
  return Object.entries(choices).map(([value, label]) =>
    '<option value="' + escape(value) + '"' + (value === selected ? " selected" : "") + ">" + escape(label) + "</option>"
  ).join("");
}

function selectField(name, title, choices, selected) {
  return '<label class="rev-field"><span>' + title + '</span><select name="' + name + '">' + options(choices, selected) + "</select></label>";
}

function inputField(name, title, type, value, attributes = "") {
  return '<label class="rev-field"><span>' + title + '</span><input type="' + type + '" name="' + name + '" value="' +
    escape(value) + '" ' + attributes + "></label>";
}

function dateCell(date) {
  return date ? '<time datetime="' + escape(date) + '">' + formatRevenueDate(date) + "</time>" : "—";
}

function chart(data) {
  const max = Math.max(1, ...data.calendar.flatMap(({ issued, collected }) => [issued, collected]));
  const metric = (label, value, tone) => '<span class="rev-bar-track rev-bar-track--' + tone + '"><span class="rev-bar-fill" ' +
    'style="--rev-fill:' + (value / max * 100).toFixed(2) + '%" aria-hidden="true"></span><span class="rev-bar-value">' +
    '<span class="rev-sr-only">' + label + ' </span>' + formatRevenue(value) + '</span></span>';
  return '<section class="rev-chart" aria-label="Monthly revenue"><h3>Monthly revenue</h3>' +
    '<p class="rev-chart-key"><span>Invoiced</span><span>Collected</span></p>' +
    '<ol class="rev-bars">' + data.calendar.map(month =>
      '<li class="rev-bar"><strong>' + escape(month.label) + '</strong><span class="rev-bar-pair">' +
      metric("Invoiced", month.issued, "invoice") + metric("Collected", month.collected, "cash") + "</span></li>").join("") +
    "</ol>" + (data.monthsTruncated ? '<p class="rev-chart-note">Latest six months in this period.</p>' : "") + "</section>";
}

function breakdown(data) {
  const maxCollected = Math.max(1, data.totals.collected);
  return '<section class="rev-breakdown" aria-label="Revenue streams"><h3>Collected by stream</h3>' +
    (data.streams.length ? '<ol class="rev-streams">' + data.streams.map(channel =>
      '<li class="rev-stream"><div><span>' + REVENUE_STREAMS[channel.stream] + '</span><strong>' +
      formatRevenue(channel.collected) + '</strong></div><span class="rev-bar-track rev-bar-track--cash" aria-hidden="true"><span class="rev-bar-fill" ' +
      'style="--rev-fill:' + (channel.collected / maxCollected * 100).toFixed(2) + '%"></span></span>' +
      '</li>').join("") + "</ol>" : '<p class="rev-empty">Collected payments will appear here by stream.</p>') + "</section>";
}

function ledger(data, page, sample, hasRecords) {
  const pageCount = Math.max(1, Math.ceil(data.rows.length / pageSize));
  const current = Math.min(page, pageCount);
  const offset = (current - 1) * pageSize;
  const rows = data.rows.slice(offset, offset + pageSize);
  const visible = rows.length ? '<div class="rev-table-wrap" role="region" aria-label="Invoice records" tabindex="0"><table class="rev-table">' +
    '<thead><tr><th scope="col">Invoice</th><th scope="col">Stream</th><th scope="col">Issued</th><th scope="col">Due / activity</th>' +
    '<th scope="col">Status at period end</th><th scope="col" class="rev-amount">Amount</th><th scope="col">Actions</th></tr></thead><tbody>' +
    rows.map(invoice => {
      const status = revenueStatusAt(invoice, data.asOf);
      const invoiceAction = label => ' aria-label="' + escape(label + " " + invoice.reference) + '"';
      const recent = status === "paid" ? "<small>Paid " + dateCell(invoice.paidOn) + "</small>" :
        status === "void" ? "<small>Voided " + dateCell(invoice.voidedOn) + "</small>" : "";
      return '<tr><th scope="row"><strong>' + escape(invoice.reference) + "</strong><small>" +
        escape(invoice.customer) + "</small>" + (invoice.sourceReference ? '<small class="rev-source-ref">Source ' + escape(invoice.sourceReference) + "</small>" : "") +
        '</th><td>' + REVENUE_STREAMS[invoice.stream] + "</td><td>" + dateCell(invoice.issuedOn) + "</td><td>" + dateCell(invoice.dueOn) + recent +
        '</td><td><span class="rev-chip rev-chip--' + status + '">' + (status === "overdue" ? "Overdue" : REVENUE_STATUS[status]) +
        '</span></td><td class="rev-amount">' +
        formatRevenue(invoice.pence) + '</td><td><div class="rev-row-actions">' + button("Edit", "edit", { id: invoice.id, extra: invoiceAction("Edit") }) +
        (invoice.status === "open" ? button("Mark paid", "payment", { id: invoice.id, extra: invoiceAction("Mark paid") }) : "") + "</div></td></tr>";
    }).join("") + "</tbody></table></div>" :
    '<div class="rev-empty"><strong>No invoices in this view.</strong><p>' + (hasRecords ?
      "Change filters to see other records." : sample ? "Restore the sample invoices or add your own." : "Add an invoice to get started.") + "</p></div>";

  return '<section class="rev-ledger" aria-label="Revenue ledger"><div class="rev-ledger-heading"><div><h3>Invoice ledger</h3>' +
    '<p>' + data.rows.length + (data.rows.length === 1 ? " invoice" : " invoices") + '</p></div><div class="rev-actions">' +
    button("Export CSV", "csv", { disabled: !data.rows.length }) + button("Add invoice", "add", { primary: true }) + "</div></div>" + visible +
    (pageCount > 1 ? '<nav class="rev-pages" aria-label="Invoice pages">' + button("Previous", "previous", { disabled: current <= 1 }) +
      "<span>Page " + current + " of " + pageCount + "</span>" + button("Next", "next", { disabled: current >= pageCount }) + "</nav>" : "") + "</section>";
}

function serialise(mode, records) {
  return JSON.stringify({ format, version: 1, currency: "GBP", mode, records }, null, 2);
}

function readBackup(raw, mode, today) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("Choose a JSON backup created by this tracker.");
  }
  if (data?.format !== format || data.version !== 1 || data.currency !== "GBP" || !Array.isArray(data.records)
    || data.records.length > MAX_RECORDS || data.mode !== mode) {
    throw new Error("Choose a compatible backup for the current workspace. Sample and saved backups import separately.");
  }
  const ids = new Set();
  const references = new Set();
  return data.records.map(record => {
    const { invoice, errors } = validateRevenueRecord(record ?? {}, today);
    const reference = keyFor(invoice.reference);
    if (Object.keys(errors).length || ids.has(invoice.id) || references.has(reference)) {
      throw new Error("The backup contains invalid or duplicate invoices.");
    }
    ids.add(invoice.id);
    references.add(reference);
    return invoice;
  });
}

function workspaceRecords(storage, mode, today) {
  const raw = storage?.getItem(REVENUE_KEY + "." + mode);
  if (!raw) return { list: mode === "sample" ? demoInvoices(today) : [], valid: true };
  try {
    return { list: readBackup(raw, mode, today), valid: true };
  } catch {
    return { list: [], valid: false, raw };
  }
}

export function readRevenueWorkspace(view, mode = "saved", today = localDate()) {
  try {
    const { list, valid } = workspaceRecords(view.localStorage, mode === "sample" ? "sample" : "saved", today);
    return { list, valid };
  } catch {
    return { list: [], valid: false };
  }
}

function sourceFrom(value) {
  if (!value || !Object.hasOwn(REVENUE_STREAMS, value.stream)) return null;
  const sourceReference = String(value.reference ?? "").trim().slice(0, 120);
  const customer = String(value.customer ?? "").trim().slice(0, 130);
  const description = String(value.description ?? "").trim().slice(0, 320);
  if (!sourceReference && !customer && !description) return null;
  return { sourceReference, customer, description, stream: value.stream };
}

export function renderRevenue(root, options = {}) {
  const view = root.ownerDocument.defaultView;
  const document = root.ownerDocument;
  const today = localDate();
  const url = new URL(view.location.href);
  const controller = new AbortController();
  const { signal } = controller;
  let mode = options.initialMode === "sample" || url.searchParams.get("view") === "sample" ? "sample" : "saved";
  let storage = options.storage;
  let storageNotice = "";
  if (storage === undefined) {
    try {
      storage = view.localStorage;
    } catch {
      storage = null;
    }
  }

  const memory = new Map();
  const draft = sourceFrom(options.sourceDraft);
  const linkedId = (url.searchParams.get("invoice") ?? "").slice(0, 80);
  const initialRange = revenuePeriod("half", { today });
  const filters = { period: linkedId ? "all" : "half", stream: "all", status: "all", ...initialRange };
  let page = 1;
  let currentData;
  let modalState;
  let modalOpener;
  let workspaceRevision = 0;
  let backupSelection;
  root.classList.add("rev-app");
  root.innerHTML = '<div class="rev-content"></div><div class="rev-live" aria-live="polite" role="status"></div>' +
    '<dialog class="rev-dialog" aria-labelledby="rev-dialog-title"></dialog>' +
    '<input type="file" id="rev-backup-input" accept=".json,application/json" hidden>';
  const content = root.querySelector(".rev-content");
  const announce = message => { root.querySelector(".rev-live").textContent = message; };
  const dialog = root.querySelector("dialog");
  const input = root.querySelector('input[type="file"]');
  const key = () => REVENUE_KEY + "." + mode;
  if (!storage) storageNotice = "This browser session stores changes in memory. Download a backup to keep your work.";

  function defaults() {
    return mode === "sample" ? demoInvoices(today) : [];
  }

  function records() {
    if (memory.has(mode)) return { list: memory.get(mode), valid: true };
    try {
      return workspaceRecords(storage, mode, today);
    } catch {
      storage = null;
      storageNotice = "This browser session stores changes in memory. Download a backup to keep your work.";
      return { list: defaults(), valid: true };
    }
  }

  function save(next) {
    if (next.length > MAX_RECORDS) throw new Error("This ledger can hold up to " + MAX_RECORDS + " invoices.");
    try {
      if (!storage) throw new Error("Storage is unavailable.");
      storage.setItem(key(), serialise(mode, next));
      memory.delete(mode);
    } catch {
      memory.set(mode, next);
      storageNotice = "Browser storage could not save this change. It stays in this session. Download a backup to keep it.";
    }
  }

  function update(change) {
    const ledger = records();
    if (!ledger.valid) throw new Error("The saved ledger could not be read. Download the stored file before restoring it.");
    save(change(ledger.list));
  }

  function render(focus = "") {
    const stored = records();
    const period = revenuePeriod(filters.period, { ...filters, today, records: stored.list });
    currentData = period ? revenueSlice(stored.list, period, { ...filters, today }) : null;
    const canned = mode === "sample";
    const linkedInvoice = linkedId && stored.list.find(record => record.id === linkedId);
    const range = period ? formatRevenueDate(period.from) + " – " + formatRevenueDate(period.to) : "";
    const note = canned
      ? "Sample invoices are fictional. Changes here stay separate from your saved records."
      : "Saved on this device. Enter invoices and record payments you’ve received.";
    content.innerHTML =
      '<header class="rev-heading"><h2>Revenue tracker</h2>' +
      '<div class="rev-modes" role="group" aria-label="Ledger workspace">' +
      button("Saved records", "saved", { extra: ' aria-pressed="' + !canned + '"' }) +
      button("Sample records", "sample", { extra: ' aria-pressed="' + canned + '"' }) + "</div></header>" +
      '<p class="rev-notice' + (canned ? ' rev-notice--sample' : '') + '">' + note + "</p>" +
      (storageNotice ? '<p class="rev-notice" role="status">' + storageNotice + "</p>" : "") +
      (!stored.valid ? '<div class="rev-notice" role="alert"><p>The ledger saved here could not be read.</p><div class="rev-actions">' +
        button("Download stored file", "raw") + button("Restore from backup", "restore") + "</div></div>" : "") +
      (linkedInvoice ? '<div class="rev-source"><div><strong>Linked invoice</strong><p>' +
        escape(linkedInvoice.reference + " · " + linkedInvoice.customer) + '</p></div>' +
        button("Review invoice", "edit", { id: linkedInvoice.id }) + "</div>" :
        linkedId && stored.valid ? '<p class="rev-notice">The linked invoice is unavailable in this browser ledger.</p>' : "") +
      (draft && !canned ? '<div class="rev-source"><div><strong>Employer desk draft</strong><p>' +
        escape([draft.customer, draft.description].filter(Boolean).join(" · ") || draft.sourceReference) + "</p></div>" +
        button("Review source draft", "prefill", { disabled: !stored.valid }) + "</div>" : "") +
      (stored.valid ? '<div class="rev-filters" role="group" aria-label="Revenue filters">' +
        selectField("period", "Period", REVENUE_PERIODS, filters.period) +
        (filters.period === "custom" ? inputField("from", "From", "date", filters.from, 'min="1900-01-01" max="' + today + '"') +
          inputField("to", "Through", "date", filters.to, 'min="1900-01-01" max="' + today + '"') : "") +
        selectField("stream", "Revenue stream", filterStreams, filters.stream) +
        selectField("status", "Status at period end", statusFilters, filters.status) + button("Reset filters", "reset-filters") +
        '</div>' + (period ? '<p class="rev-range">' + range + "</p>" : '<p class="rev-error" role="alert">Choose a valid start and end date.</p>') +
        (currentData ? '<section class="rev-kpis" aria-label="Selected period totals">' +
          Object.entries(labels).map(([key, [label, note]]) => '<article class="rev-kpi rev-kpi--' + key +
            '"><span class="rev-label">' + label + "</span><strong>" + formatRevenue(currentData.totals[key]) +
            "</strong><p>" + note + "</p></article>").join("") + '</section><div class="rev-workbench">' +
          chart(currentData) + breakdown(currentData) + "</div>" + ledger(currentData, page, canned, stored.list.length > 0) :
          '<div class="rev-ledger">' + button("Add invoice", "add", { primary: true }) + "</div>") +
        '<div class="rev-utilities"><p>Move records between browsers with a JSON backup.</p><div class="rev-actions">' +
        button("Download full backup", "backup", { disabled: !stored.list.length }) + button("Import backup", "import") +
        (canned ? button("Reset sample records", "reset-sample") +
          button("Clear sample records", "clear-sample", { disabled: !stored.list.length }) : "") + "</div></div>" : "");
    if (focus) content.querySelector(focus)?.focus({ preventScroll: true });
  }

  function openDialog(html, opener, state) {
    modalOpener = opener;
    modalState = state;
    dialog.innerHTML = html;
    dialog.showModal();
    dialog.querySelector("[autofocus]")?.focus();
  }

  function invoiceForm(invoice, opener, { source = false } = {}) {
    const base = invoice ?? {};
    const issued = base.issuedOn || today;
    const freshRef = "MJ-" + today.replaceAll("-", "").slice(2) + "-" + view.crypto.randomUUID().slice(0, 4).toUpperCase();
    openDialog('<form class="rev-form" data-rev-form="invoice" novalidate>' +
      '<header class="rev-dialog-heading"><h3 id="rev-dialog-title">' + (invoice?.id ? "Edit invoice" : "Add invoice") + "</h3>" +
      '<p>' + (source ? "This listing starts a new draft. Enter the agreed amount and dates to save it." :
        mode === "sample" ? "This invoice belongs to the sample ledger." : "Amounts are recorded in GBP.") + "</p></header>" +
      '<div class="rev-fields">' + inputField("reference", "Invoice reference", "text", base.reference || freshRef, 'required maxlength="60"') +
      inputField("customer", "Customer", "text", base.customer, 'autofocus required maxlength="130"') +
      selectField("stream", "Revenue stream", REVENUE_STREAMS, base.stream || "job-listing") +
      inputField("amount", "Amount (£)", "text", base.pence ? poundsFromPence(base.pence) : "", 'required inputmode="decimal" maxlength="12"') +
      inputField("issuedOn", "Issue date", "date", issued, 'required min="1900-01-01" max="' + today + '"') +
      inputField("dueOn", "Due date (optional)", "date", base.dueOn ?? daysAfter(issued, 30), 'min="1900-01-01"') +
      selectField("status", "Status", REVENUE_STATUS, base.status || "open") +
      '<div class="rev-event-date" data-rev-date="paid"' + (base.status === "paid" ? "" : " hidden") + ">" +
      inputField("paidOn", "Paid date", "date", base.paidOn, 'min="' + issued + '" max="' + today + '"') + "</div>" +
      '<div class="rev-event-date" data-rev-date="void"' + (base.status === "void" ? "" : " hidden") + ">" +
      inputField("voidedOn", "Void date", "date", base.voidedOn, 'min="' + issued + '" max="' + today + '"') + "</div>" +
      inputField("sourceReference", "Source reference (optional)", "text", base.sourceReference, 'maxlength="120"') + "</div>" +
      '<label class="rev-field"><span>Description (optional)</span><textarea name="description" rows="2" maxlength="320">' + escape(base.description) +
      '</textarea></label><p class="rev-error" role="alert" hidden></p><div class="rev-actions">' +
      '<button class="rev-btn rev-btn--primary" type="submit">Save invoice</button>' + button("Cancel", "close") +
      (invoice?.id ? button("Delete invoice", "remove", { id: invoice.id }) : "") + "</div></form>", opener,
      { baseline: invoice?.id ? invoice : null });
  }

  function paymentForm(invoice, opener) {
    openDialog('<form class="rev-form" data-rev-form="payment" novalidate><h3 id="rev-dialog-title">Record payment</h3><p>' +
      escape(invoice.reference) + " · " + formatRevenue(invoice.pence) + "</p>" +
      inputField("paidOn", "Paid date", "date", today, 'autofocus required min="' + invoice.issuedOn + '" max="' + today + '"') +
      '<p class="rev-error" role="alert" hidden></p><div class="rev-actions">' +
      '<button class="rev-btn rev-btn--primary" type="submit">Record payment</button>' +
      button("Cancel", "close") + "</div></form>", opener, { baseline: invoice });
  }

  function confirmation(heading, message, submitLabel, action, opener, state = {}) {
    openDialog('<form class="rev-form" data-rev-form="' + action + '"><h3 id="rev-dialog-title">' + heading +
      '</h3><p>' + escape(message) + '</p><p class="rev-error" role="alert" hidden></p><div class="rev-actions">' +
      button("Cancel", "close", { extra: " autofocus" }) + '<button type="submit" class="rev-btn">' +
      escape(submitLabel) + "</button></div></form>", opener, state);
  }

  function download(payload, extension, mime) {
    const name = "mo-jobs-" + mode + "-" + today + "." + extension;
    const href = URL.createObjectURL(new Blob([payload], { type: mime }));
    const link = document.createElement("a");
    link.href = href;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    view.setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  root.addEventListener("click", event => {
    const control = event.target.closest("[data-rev-action]");
    if (!control || !root.contains(control)) return;
    const action = control.dataset.revAction;
    const record = () => records().list.find(item => item.id === control.dataset.revId) || modalState?.baseline;
    if (action === "saved" || action === "sample") {
      if (mode !== action) workspaceRevision += 1;
      mode = action;
      page = 1;
      Object.assign(filters, { period: "half", stream: "all", status: "all", ...initialRange });
      render('[data-rev-action="' + mode + '"]');
    } else if (action === "add" || action === "prefill" || action === "edit") {
      const initial = action === "prefill" ? draft : action === "edit" ? record() : null;
      if (action !== "edit" || initial) invoiceForm(initial, control, { source: action === "prefill" });
    } else if (action === "payment") {
      const existing = record();
      if (existing?.status === "open") paymentForm(existing, control);
    } else if (action === "remove") {
      const existing = record();
      if (!existing) return;
      const original = modalOpener;
      dialog.close();
      confirmation("Delete invoice?", existing.reference + " will be removed from this browser’s ledger.",
        "Delete invoice", "delete", original, { baseline: existing });
    } else if (action === "reset-sample") {
      confirmation("Reset sample records?", "This restores the original sample invoices.", "Reset samples", "reset-sample", control);
    } else if (action === "clear-sample") {
      confirmation("Clear sample records?", "This removes all invoices from the sample workspace.", "Clear samples", "clear-sample", control);
    } else if (action === "close") {
      dialog.close();
    } else if (action === "csv" && currentData) {
      download("\uFEFF" + revenueCSV(currentData.rows, mode, currentData.asOf), "csv", "text/csv;charset=utf-8");
      announce("Filtered invoice CSV downloaded.");
    } else if (action === "backup") {
      download(serialise(mode, records().list), "json", "application/json");
      announce("Full ledger backup downloaded.");
    } else if (action === "raw") {
      download(records().raw ?? "", "json", "application/json");
    } else if (action === "import" || action === "restore") {
      backupSelection = { mode, revision: workspaceRevision, restore: action === "restore" };
      input.click();
    } else if (action === "previous" || action === "next") {
      page = Math.max(1, Math.min(Math.ceil(currentData.rows.length / pageSize), page + (action === "next" ? 1 : -1)));
      render(".rev-pages button:not([disabled])");
    } else if (action === "reset-filters") {
      Object.assign(filters, { period: "half", stream: "all", status: "all", ...initialRange });
      page = 1;
      render('select[name="period"]');
    }
  }, { signal });

  root.addEventListener("change", event => {
    const field = event.target;
    if (field.closest(".rev-filters") && Object.hasOwn(filters, field.name)) {
      filters[field.name] = field.value;
      page = 1;
      render('[name="' + field.name + '"]');
      announce(currentData ? currentData.rows.length + " invoices in this view." : "");
    } else if (field.name === "status" && field.closest('[data-rev-form="invoice"]')) {
      const form = field.form;
      for (const container of form.querySelectorAll("[data-rev-date]")) {
        container.hidden = field.value !== container.dataset.revDate;
        const dateInput = container.querySelector("input");
        if (!container.hidden && !dateInput.value) dateInput.value = today;
      }
    }
  }, { signal });

  function sameRecord(current, baseline) {
    return current && JSON.stringify(current) === JSON.stringify(baseline);
  }

  root.addEventListener("submit", event => {
    const form = event.target;
    const action = form.dataset.revForm;
    if (!action) return;
    event.preventDefault();
    const description = form.querySelector(".rev-error");
    const baseline = modalState?.baseline;
    const fields = Object.fromEntries(new FormData(form));
    try {
      if (action === "invoice" || action === "payment") {
        const value = action === "payment" ? { ...baseline, status: "paid", paidOn: fields.paidOn } :
          { ...fields, id: baseline?.id || view.crypto.randomUUID(), pence: penceFromAmount(fields.amount) };
        const { invoice, errors } = validateRevenueRecord(value, today);
        form.querySelectorAll("[aria-invalid]").forEach(el => el.removeAttribute("aria-invalid"));
        const first = Object.keys(errors)[0];
        if (first) {
          const invalid = form.elements.namedItem(first);
          invalid?.setAttribute("aria-invalid", "true");
          invalid?.focus();
          throw new Error(errors[first]);
        }
        update(list => {
          if (list.some(row => row.id !== invoice.id && keyFor(row.reference) === keyFor(invoice.reference))) {
            form.elements.namedItem("reference")?.focus();
            throw new Error("An invoice already uses that reference.");
          }
          if (baseline && !sameRecord(list.find(row => row.id === baseline.id), baseline)) {
            throw new Error("This invoice changed in another tab. Reopen it to review the current record.");
          }
          return baseline ? list.map(row => row.id === baseline.id ? invoice : row) : [...list, invoice];
        });
        announce(action === "payment" ? "Payment recorded." : "Invoice saved.");
      } else if (action === "delete") {
        update(list => {
          if (!sameRecord(list.find(row => row.id === baseline.id), baseline)) {
            throw new Error("This invoice changed in another tab. Reopen it before deleting.");
          }
          return list.filter(row => row.id !== baseline.id);
        });
        announce("Invoice deleted.");
      } else if (action === "reset-sample" || action === "clear-sample") {
        if (mode !== "sample") return;
        const clear = action === "clear-sample";
        save(clear ? [] : demoInvoices(today));
        announce(clear ? "Sample invoices cleared." : "Original sample invoices restored.");
      }
      dialog.close();
      render(".rev-ledger [data-rev-action='add']");
    } catch (error) {
      description.hidden = false;
      description.textContent = error.message;
    }
  }, { signal });

  input.addEventListener("change", async () => {
    const file = input.files[0];
    const selection = backupSelection;
    backupSelection = undefined;
    input.value = "";
    if (!file || !selection) return;
    try {
      if (file.size > 4 * 1024 * 1024) throw new Error("Choose a backup smaller than 4 MB.");
      const raw = await file.text();
      if (selection.revision !== workspaceRevision || signal.aborted) return;
      const incoming = readBackup(raw, selection.mode, today);
      if (selection.restore) {
        if (records().valid) throw new Error("The ledger is available. Use Import backup to merge invoices.");
        save(incoming);
        render("[data-rev-action='add']");
        announce(incoming.length + " invoices restored from backup.");
        return;
      }
      let added = 0;
      update(list => {
        const ids = new Set(list.map(row => row.id));
        const refs = new Set(list.map(row => keyFor(row.reference)));
        const fresh = incoming.filter(row => !ids.has(row.id) && !refs.has(keyFor(row.reference)));
        added = fresh.length;
        return [...list, ...fresh];
      });
      render("[data-rev-action='import']");
      announce(added + " invoices imported. " + (incoming.length - added) + " existing references skipped.");
    } catch (error) {
      announce(error.message);
    }
  }, { signal });

  dialog.addEventListener("close", () => {
    if (!dialog.open && modalOpener?.isConnected) modalOpener.focus({ preventScroll: true });
  }, { signal });
  view.addEventListener("storage", event => {
    if (event.key === key() || !event.key) render();
  }, { signal });
  render();

  return {
    destroy() {
      controller.abort();
      if (dialog.open) dialog.close();
      root.replaceChildren();
      root.classList.remove("rev-app");
    }
  };
}
