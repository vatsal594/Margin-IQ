/* ---------------------------------------------------------------------- */
/* Price rounding                                                          */
/* A style is a repeating price point: every `step`, ending in `end`       */
/* (step 1, end 0.99 gives 11.99, 12.99, 13.99...).                        */
/* ---------------------------------------------------------------------- */

import { parsePrice } from "./pricing.js";

const DECIMAL = [
  { id: "99", label: ".99", step: 1, end: 0.99 },
  { id: "95", label: ".95", step: 1, end: 0.95 },
  { id: "50", label: ".50 or .00", step: 0.5, end: 0 },
  { id: "1", label: "Whole number", step: 1, end: 0 },
];
const HUNDREDS = [
  { id: "9", label: "Ends in 9", step: 10, end: 9 },
  { id: "49", label: "Ends in 49 or 99", step: 50, end: 49 },
  { id: "1", label: "Whole number", step: 1, end: 0 },
  { id: "99", label: ".99", step: 1, end: 0.99 },
];
const THOUSANDS = [
  { id: "900", label: "Ends in 900", step: 1000, end: 900 },
  { id: "500", label: "Nearest 500", step: 500, end: 0 },
  { id: "1000", label: "Nearest 1,000", step: 1000, end: 0 },
];

/** The endings people price with in a currency. */
export function roundingStyles(currencyCode) {
  if (currencyCode === "IDR") return THOUSANDS;
  if (currencyCode === "INR" || currencyCode === "TRY") return HUNDREDS;
  return DECIMAL;
}

const cents = (n) => Math.round(n * 100);

/**
 * `price` moved to the style's next price point (direction "up") or its
 * closest one ("nearest"). Worked out in whole cents, so 12.99 stays 12.99.
 * Never returns zero, and never takes a price that covers `cost` below it.
 */
export function roundPrice(price, { step, end }, direction = "up", cost = 0) {
  const p = cents(price);
  const s = cents(step);
  const e = cents(end);
  const above = Math.ceil((p - e) / s) * s + e;
  if (direction === "up") return above / 100;
  const below = Math.floor((p - e) / s) * s + e;
  const coversCost = p >= cents(cost) && below < cents(cost);
  return (below <= 0 || coversCost || above - p <= p - below ? above : below) / 100;
}

/** Rows with every set price rounded, and how many prices changed. */
export function roundRows(rows, style, direction) {
  let changed = 0;
  const next = rows.map((row) => {
    const price = parsePrice(row.price);
    if (!(price > 0) || !row.tld.trim()) return row;
    const rounded = roundPrice(price, style, direction, parseFloat(row.cost) || 0);
    if (rounded === price) return row;
    changed++;
    return { ...row, price: Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2) };
  });
  return { rows: next, changed };
}
