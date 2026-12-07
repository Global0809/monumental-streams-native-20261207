export const REVENUE_STREAMS = Object.freeze({
  "job-listing": "Job listings",
  "recruiter-plan": "Recruiter plans",
  placement: "Placement fees",
  "career-event": "Career events",
  "employer-branding": "Employer branding",
  other: "Other revenue"
});

export const REVENUE_STATUS = Object.freeze({ open: "Awaiting payment", paid: "Paid", void: "Void" });
export const REVENUE_KEY = "aicanfeel.monumental.phase05.revenue.v1";
export const MAX_RECORDS = 2000;
const MAX_PENCE = 99_999_999_999;

function pad(value) {
  return String(value).padStart(2, "0");
}

export function localDate(date = new Date()) {
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
}

export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1900-01-01" || value > "9999-12-31") return false;
  const date = new Date(value + "T12:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function daysAfter(value, days) {
  const date = new Date(value + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function monthDate(value, offset = 0, day = 1) {
  const [year, month] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, day, 12)).toISOString().slice(0, 10);
}

export function penceFromAmount(input) {
  const amount = String(input ?? "").trim();
  if (!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,2})?$/.test(amount)) return null;
  const [pounds, fractional = ""] = amount.split(".");
  const pence = Number(pounds) * 100 + Number(fractional.padEnd(2, "0"));
  return pence > 0 && pence <= MAX_PENCE ? pence : null;
}

export function poundsFromPence(pence) {
  return (pence / 100).toFixed(2);
}

const amountFormatter = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const dayFormatter = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthFormatter = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

export function formatRevenue(pence) {
  return amountFormatter.format(pence / 100);
}

export function formatRevenueDate(value) {
  return value ? dayFormatter.format(new Date(value + "T12:00:00Z")) : "—";
}

function normalizeString(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function validateRevenueRecord(value, today = localDate()) {
  const invoice = {
    id: normalizeString(value.id, 80),
    reference: normalizeString(value.reference, 60),
    customer: normalizeString(value.customer, 130),
    description: normalizeString(value.description, 320),
    sourceReference: normalizeString(value.sourceReference, 120),
    stream: value.stream,
    pence: value.pence,
    issuedOn: normalizeString(value.issuedOn, 30),
    dueOn: normalizeString(value.dueOn, 30),
    status: value.status,
    paidOn: value.status === "paid" ? normalizeString(value.paidOn, 30) : "",
    voidedOn: value.status === "void" ? normalizeString(value.voidedOn, 30) : ""
  };
  const errors = {};
  if (!invoice.id) errors.id = "This invoice needs an identifier.";
  if (!invoice.reference) errors.reference = "Enter an invoice reference.";
  if (!invoice.customer) errors.customer = "Enter a customer.";
  if (!Object.hasOwn(REVENUE_STREAMS, invoice.stream)) errors.stream = "Choose a revenue stream.";
  if (!Number.isInteger(invoice.pence) || invoice.pence < 1 || invoice.pence > MAX_PENCE) {
    errors.amount = "Enter a GBP amount above £0 with up to two decimal places.";
  }
  if (!validDate(invoice.issuedOn) || invoice.issuedOn > today) errors.issuedOn = "Choose an issue date up to today.";
  if (invoice.dueOn && (!validDate(invoice.dueOn) || invoice.dueOn < invoice.issuedOn)) {
    errors.dueOn = "The due date must be on or after the issue date.";
  }
  if (!Object.hasOwn(REVENUE_STATUS, invoice.status)) errors.status = "Choose an invoice status.";
  if (invoice.status === "paid" && (!validDate(invoice.paidOn) || invoice.paidOn < invoice.issuedOn || invoice.paidOn > today)) {
    errors.paidOn = "Choose a payment date from the issue date through today.";
  }
  if (invoice.status === "void" && (!validDate(invoice.voidedOn) || invoice.voidedOn < invoice.issuedOn || invoice.voidedOn > today)) {
    errors.voidedOn = "Choose a void date from the issue date through today.";
  }
  return { invoice, errors };
}

export const REVENUE_PERIODS = Object.freeze({
  month: "This month",
  quarter: "Last 3 months",
  half: "Last 6 months",
  year: "This year",
  all: "All time",
  custom: "Custom dates"
});

export function revenuePeriod(preset, { today = localDate(), from = "", to = "", records = [] } = {}) {
  if (preset === "custom") {
    if (!validDate(from) || !validDate(to) || from > to || to > today) return null;
    return { from, to };
  }
  if (preset === "all") {
    const first = records.reduce((earliest, item) => item.issuedOn < earliest ? item.issuedOn : earliest, today);
    return { from: first, to: today };
  }
  const starts = {
    month: monthDate(today),
    quarter: monthDate(today, -2),
    half: monthDate(today, -5),
    year: today.slice(0, 4) + "-01-01"
  };
  return { from: starts[preset] ?? starts.half, to: today };
}

function inPeriod(date, period) {
  return Boolean(date && date >= period.from && date <= period.to);
}

export function revenueStatusAt(invoice, at) {
  if (invoice.issuedOn > at) return "";
  if (invoice.paidOn && invoice.paidOn <= at) return "paid";
  if (invoice.voidedOn && invoice.voidedOn <= at) return "void";
  return invoice.dueOn && invoice.dueOn < at ? "overdue" : "open";
}

export function revenueSlice(records, period, { stream = "all", status = "all", today = localDate() } = {}) {
  const rows = [];
  const totals = { issued: 0, collected: 0, open: 0, overdue: 0 };
  const streams = new Map();
  const byMonth = new Map();
  const asOf = period.to < today ? period.to : today;
  for (const invoice of records) {
    if (stream !== "all" && invoice.stream !== stream) continue;
    const statusAtEnd = revenueStatusAt(invoice, asOf);
    if (status !== "all" && status !== statusAtEnd && !(status === "open" && statusAtEnd === "overdue")) continue;

    const outstanding = statusAtEnd === "open" || statusAtEnd === "overdue";
    const issued = inPeriod(invoice.issuedOn, period) && (!invoice.voidedOn || invoice.voidedOn > asOf);
    const collected = inPeriod(invoice.paidOn, period);
    const visible = inPeriod(invoice.issuedOn, period) || collected || inPeriod(invoice.voidedOn, period) || outstanding;
    if (!visible) continue;
    rows.push(invoice);

    const amounts = {
      issued: issued ? invoice.pence : 0,
      collected: collected ? invoice.pence : 0,
      open: outstanding ? invoice.pence : 0,
      overdue: statusAtEnd === "overdue" ? invoice.pence : 0
    };
    const channel = streams.get(invoice.stream) ?? { stream: invoice.stream, issued: 0, collected: 0, open: 0, overdue: 0 };
    for (const label of Object.keys(totals)) {
      totals[label] += amounts[label];
      channel[label] += amounts[label];
    }
    streams.set(invoice.stream, channel);
    for (const [label, date] of [["issued", invoice.issuedOn], ["collected", invoice.paidOn]]) {
      if (!amounts[label]) continue;
      const month = date.slice(0, 7);
      const bucket = byMonth.get(month) ?? { issued: 0, collected: 0 };
      bucket[label] += amounts[label];
      byMonth.set(month, bucket);
    }
  }

  rows.sort((left, right) => right.issuedOn.localeCompare(left.issuedOn) || left.reference.localeCompare(right.reference));
  const calendar = [];
  const lastPeriodMonth = period.to.slice(0, 7);
  const firstPeriodMonth = period.from.slice(0, 7);
  for (let offset = -5; offset <= 0; offset++) {
    const month = monthDate(period.to, offset).slice(0, 7);
    if (month < firstPeriodMonth || month > lastPeriodMonth) continue;
    const amount = byMonth.get(month) ?? { issued: 0, collected: 0 };
    calendar.push({ month, label: monthFormatter.format(new Date(month + "-01T12:00:00Z")), ...amount });
  }
  return { rows, totals, asOf, calendar, streams: [...streams.values()].sort((a, b) => b.collected - a.collected || b.issued - a.issued),
    monthsTruncated: calendar[0]?.month > firstPeriodMonth };
}

function csvCell(value) {
  const string = String(value ?? "");
  const safe = /^([\s\uFEFF]*[=+\-@]|[\t\r\n])/.test(string) ? "'" + string : string;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function revenueCSV(records, mode = "saved", asOf = localDate()) {
  const headings = ["Invoice reference", "Customer", "Revenue stream", "Description", "Source reference", "Amount GBP",
    "Issue date", "Due date", "Current status", "Status at " + asOf, "Paid date", "Void date", "Ledger"];
  const lines = records.map(invoice => {
    const periodStatus = revenueStatusAt(invoice, asOf);
    return [invoice.reference, invoice.customer, REVENUE_STREAMS[invoice.stream],
      invoice.description, invoice.sourceReference, poundsFromPence(invoice.pence), invoice.issuedOn, invoice.dueOn,
      REVENUE_STATUS[invoice.status], periodStatus === "overdue" ? "Overdue" : REVENUE_STATUS[periodStatus],
      invoice.paidOn, invoice.voidedOn, mode === "sample" ? "Sample" : "Saved"];
  });
  return [headings, ...lines].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function demoInvoices(today = localDate()) {
  const fixtures = [
    [-5, "recruiter-plan", "Fictional Meridian Careers", 125_000, "paid"],
    [-5, "job-listing", "Fictional Lightwell Studio", 38_000, "paid"],
    [-4, "career-event", "Fictional Junction Works", 440_000, "paid"],
    [-3, "recruiter-plan", "Fictional Cityline Talent", 190_000, "paid"],
    [-3, "placement", "Fictional Amber Rail Services", 620_000, "paid"],
    [-2, "job-listing", "Fictional Platform Design", 52_000, "paid"],
    [-2, "employer-branding", "Fictional Calder Group", 250_000, "paid"],
    [-1, "placement", "Fictional Forge Recruitment", 710_000, "paid"],
    [-1, "recruiter-plan", "Fictional North Curve", 165_000, "paid"],
    [-1, "job-listing", "Fictional East Yard Logistics", 48_000, "open"],
    [0, "recruiter-plan", "Fictional Kensington Works", 245_000, "paid"],
    [0, "career-event", "Fictional Borough Collective", 380_000, "open"],
    [0, "employer-branding", "Fictional Glasshall Media", 128_000, "open"],
    [0, "job-listing", "Fictional Gable Studios", 35_000, "void"]
  ];
  return fixtures.map(([offset, stream, customer, pence, status], index) => {
    const day = offset === 0 ? Math.min(Number(today.slice(-2)), 4 + index % 6) : 4 + index % 6;
    const issuedOn = monthDate(today, offset, day);
    const moved = daysAfter(issuedOn, 7);
    const eventOn = moved > today ? today : moved;
    return {
      id: "sample-" + (index + 1), reference: "SAMPLE-" + String(index + 1).padStart(3, "0"), customer,
      description: REVENUE_STREAMS[stream] + " exercise", sourceReference: "", stream, pence, issuedOn,
      dueOn: daysAfter(issuedOn, 18), status, paidOn: status === "paid" ? eventOn : "",
      voidedOn: status === "void" ? eventOn : ""
    };
  });
}
