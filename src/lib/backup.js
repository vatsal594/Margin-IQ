/* ---------------------------------------------------------------------- */
/* Backup files                                                            */
/* A backup holds saved proposals plus the setup (logos, terms, margin     */
/* rules). A "setup" file holds the setup alone, to pass to a teammate     */
/* without any client or cost in it. The registry cost sheet is left out   */
/* of both: it belongs to the product team and is linked separately.       */
/* ---------------------------------------------------------------------- */

import { OPERATIONS, uid } from "./pricing.js";
import { unitByName } from "./businessUnits.js";

const APP = "margin-iq";
const VERSION = 1;
const MAX_BYTES = 20 * 1024 * 1024;

export function makeBackup({ proposals, quoteSettings, thresholds, minMargin }) {
  return {
    app: APP,
    version: VERSION,
    createdAt: new Date().toISOString(),
    ...(proposals ? { proposals } : {}),
    setup: { quoteSettings, thresholds, minMargin },
  };
}

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const text = (v) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
const isPct = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 100;

// A backup can be edited or damaged outside the app, so every field the app
// relies on is checked here instead of wherever it's used.
function cleanProposal(entry) {
  if (!isObject(entry) || typeof entry.id !== "string" || !entry.id) return null;
  const { data } = entry;
  if (!isObject(data) || !isObject(data.proposal) || !Array.isArray(data.rows)) return null;
  const proposal = { ...data.proposal };
  for (const key of ["resellerName", "currency", "startDate", "endDate", "offerDuration", "notes", "preparedBy", "company"]) {
    if (key in proposal) proposal[key] = text(proposal[key]);
  }
  if (!isObject(proposal.fx)) delete proposal.fx;
  if (!isObject(proposal.marginReason) || typeof proposal.marginReason.reason !== "string") {
    delete proposal.marginReason;
  }
  const rows = data.rows
    .filter((r) => isObject(r) && OPERATIONS.includes(r.operation))
    .map((r) => ({
      ...r,
      id: text(r.id) || uid("row"),
      tld: text(r.tld),
      cost: text(r.cost),
      price: text(r.price),
    }));
  const updatedDate = validDate(entry.updatedDate) || validDate(entry.createdDate);
  return {
    id: entry.id,
    resellerName: text(entry.resellerName) || proposal.resellerName,
    company: text(entry.company),
    currency: text(entry.currency) || proposal.currency,
    createdDate: validDate(entry.createdDate) || updatedDate,
    updatedDate,
    status: text(entry.status) || "Draft",
    data: { proposal, rows },
  };
}

function validDate(v) {
  return typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : "";
}

function cleanSetup(setup) {
  if (!isObject(setup)) return null;
  const out = {};
  const quote = setup.quoteSettings;
  if (isObject(quote)) {
    const units = {};
    for (const [name, unit] of Object.entries(isObject(quote.units) ? quote.units : {})) {
      if (!unitByName(name) || !isObject(unit)) continue;
      const logo = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(unit.logo) ? unit.logo : undefined;
      const terms = text(unit.terms);
      if (logo || terms) units[name] = { ...(logo ? { logo } : {}), ...(terms ? { terms } : {}) };
    }
    out.quoteSettings = { signature: quote.signature !== false, units };
  }
  if (isPct(setup.thresholds?.low) && isPct(setup.thresholds?.excellent)) {
    out.thresholds = { low: setup.thresholds.low, excellent: setup.thresholds.excellent };
  }
  if (setup.minMargin === null || isPct(setup.minMargin)) out.minMargin = setup.minMargin;
  return Object.keys(out).length ? out : null;
}

/** Reads and checks a backup file. Throws a message worth showing. */
export async function readBackup(file) {
  if (file.size > MAX_BYTES) throw new Error("That file is too big to be a Margin IQ backup.");
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("That isn't a Margin IQ backup. Choose the .json file you downloaded from here.");
  }
  if (!isObject(data) || data.app !== APP) {
    throw new Error("That isn't a Margin IQ backup. Choose the .json file you downloaded from here.");
  }
  if (data.version > VERSION) {
    throw new Error("That backup is from a newer Margin IQ. Refresh this page, then try again.");
  }
  const listed = Array.isArray(data.proposals) ? data.proposals : [];
  const proposals = listed.map(cleanProposal).filter(Boolean);
  const setup = cleanSetup(data.setup);
  if (!proposals.length && !setup) throw new Error("That backup is empty.");
  return {
    createdAt: validDate(data.createdAt),
    proposals,
    unreadable: listed.length - proposals.length,
    setup,
  };
}

/**
 * Adds a backup's proposals to the ones here. Nothing is removed, and where
 * both have a proposal the one saved last wins.
 */
export function mergeProposals(current, incoming) {
  const byId = new Map(current.map((p) => [p.id, p]));
  let added = 0;
  let updated = 0;
  for (const p of incoming) {
    const mine = byId.get(p.id);
    if (!mine) added++;
    else if (Date.parse(p.updatedDate) > Date.parse(mine.updatedDate || mine.createdDate)) updated++;
    else continue;
    byId.set(p.id, p);
  }
  const savedAt = (p) => Date.parse(p.updatedDate || p.createdDate) || 0;
  const merged = [...byId.values()].sort((a, b) => savedAt(b) - savedAt(a));
  return { merged, added, updated, unchanged: incoming.length - added - updated };
}

/** Logos and terms from the file, over the ones here; other units are kept. */
export function mergeQuoteSettings(current, incoming) {
  const units = { ...current.units };
  for (const [name, unit] of Object.entries(incoming.units)) units[name] = { ...units[name], ...unit };
  return { ...current, signature: incoming.signature, units };
}

/** Saves data as a file on this computer. */
export function downloadJson(data, fileName) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
