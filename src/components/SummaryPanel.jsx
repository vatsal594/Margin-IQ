import { AlertTriangle, Box } from "lucide-react";
import Stage3D from "./Stage3D.jsx";
import { HEALTH } from "../lib/pricing.js";
import { fmtMoney, fmtPct } from "../lib/format.js";

const BANDS = ["loss", "low", "good", "excellent"];

function marginTone(summary, thresholds) {
  if (summary.pricedCount === 0) return "";
  if (summary.blendedPct < 0) return "text-red-500";
  if (summary.blendedPct < thresholds.low) return "text-amber-500";
  if (summary.blendedPct < thresholds.excellent) return "text-sky-500";
  return "text-emerald-500";
}

function HealthBar({ T, summary }) {
  const total = summary.pricedCount;
  return (
    <div className="min-w-0">
      <div
        className={`flex h-2 gap-0.5 rounded-full overflow-hidden ${
          total ? "" : T.isDark ? "bg-ink-800" : "bg-ink-200"
        }`}
      >
        {total > 0 &&
          BANDS.map((b) =>
            summary.counts[b] ? (
              <div
                key={b}
                className={`${HEALTH[b].bar} first:rounded-l-full last:rounded-r-full`}
                style={{ width: `${(summary.counts[b] / total) * 100}%` }}
                title={`${summary.counts[b]} ${HEALTH[b].label}`}
              />
            ) : null,
          )}
      </div>
      <div className={`mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] ${T.muted}`}>
        {BANDS.map((b) => (
          <span key={b} className="flex items-center gap-1">
            <span className={`w-2 h-2 rounded-sm ${HEALTH[b].bar}`} />
            {HEALTH[b].label}
            <span className={`font-mono-num font-semibold ${T.text}`}>{summary.counts[b]}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

// Clicking a block jumps to that price in the grid.
function focusPrice({ tld, op }) {
  const input = [...document.querySelectorAll("input[data-price]")].find(
    (el) => el.getAttribute("aria-label") === `${tld} ${op} selling price`,
  );
  input?.scrollIntoView({ block: "center" });
  input?.focus({ preventScroll: true });
  input?.select();
}

/**
 * The quote at a glance: headline figures, and beside them the live 3D view
 * of every price (cost slab + margin cap). Hiding the 3D view folds this
 * into a single slim row so the grid gets the height back.
 */
export function SummaryPanel({
  T,
  summary,
  currency,
  thresholds,
  usdRate,
  groups,
  show3d,
  setShow3d,
}) {
  const showUsd = currency.code !== "USD" && usdRate > 0;
  const tone = marginTone(summary, thresholds);
  // Nothing to model until there's a price, so a blank quote stays compact.
  const hasPrices = summary.pricedCount > 0;
  const open = show3d && hasPrices;
  const label = `text-xs ${T.muted}`;

  const profit = (
    <div className="min-w-0">
      <div className={label}>Estimated profit</div>
      <div
        className={`font-display font-bold font-mono-num leading-tight truncate ${
          open ? "text-4xl" : "text-2xl"
        } ${summary.totalMargin < 0 ? "text-red-500" : ""}`}
      >
        {fmtMoney(summary.totalMargin, currency.symbol)}
      </div>
      {showUsd && (
        <div
          className={`text-xs font-mono-num ${T.muted}`}
          title="At the proposal's exchange rate, without the forex buffer"
        >
          About {fmtMoney(summary.totalMargin / usdRate, "$")} USD
        </div>
      )}
    </div>
  );
  const stats = (
    <dl className="flex flex-wrap gap-x-7 gap-y-2">
      {[
        ["Overall margin", summary.pricedCount ? fmtPct(summary.blendedPct) : "-", tone],
        ["Lowest", summary.pricedCount ? fmtPct(summary.lowestPct) : "-", ""],
        ["Prices set", `${summary.pricedCount} of ${summary.cellCount}`, ""],
      ].map(([name, value, cls]) => (
        <div key={name}>
          <dt className={label}>{name}</dt>
          <dd className={`text-lg font-semibold font-mono-num ${cls}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
  const toggle = hasPrices && (
    <button
      onClick={() => setShow3d((v) => !v)}
      aria-pressed={open}
      className={`${T.btn} text-xs px-2.5 py-1.5 shrink-0`}
    >
      <Box size={13} /> {open ? "Hide 3D view" : "Show 3D view"}
    </button>
  );

  return (
    <div className="flex flex-col gap-2">
      {open ? (
        <div className={`${T.card} overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(300px,1fr)_2.2fr]`}>
          <div className="p-5 flex flex-col justify-between gap-4">
            {profit}
            {stats}
            <HealthBar T={T} summary={summary} />
          </div>
          <div className={`relative min-w-0 ${T.surfaceAlt}`}>
            <Stage3D
              T={T}
              groups={groups}
              currency={currency}
              onPick={focusPrice}
              className="h-44 lg:h-52"
            />
            <div className="flex items-center justify-between gap-3 px-4 pb-3">
              <p className={`text-xs ${T.muted}`}>
                Each group is a TLD: registration, renewal, transfer, restore. Grey is cost, the cap is margin. Click a block to edit it, drag to turn.
              </p>
              {toggle}
            </div>
          </div>
        </div>
      ) : (
        <div className={`${T.card} px-5 py-3 flex flex-wrap items-center gap-x-9 gap-y-3`}>
          {profit}
          {stats}
          <div className="flex-1 min-w-[240px]">
            <HealthBar T={T} summary={summary} />
          </div>
          {toggle}
        </div>
      )}

      {(summary.negativeCount > 0 || summary.duplicates.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {summary.negativeCount > 0 && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 text-red-500 text-xs px-3 py-1.5 flex items-center gap-1.5">
              <AlertTriangle size={13} /> {summary.negativeCount} price
              {summary.negativeCount > 1 ? "s" : ""} below cost
            </div>
          )}
          {summary.duplicates.length > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-500 text-xs px-3 py-1.5 flex items-center gap-1.5">
              <AlertTriangle size={13} /> {summary.duplicates.join(", ")} listed more than once. Exports
              keep only the last price.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Phones and tablets: profit and margin stay visible while scrolling. */
export function SummaryBar({ T, summary, currency, thresholds }) {
  const tone = marginTone(summary, thresholds);
  return (
    <div
      className={`no-print md:hidden fixed inset-x-0 bottom-0 z-40 border-t ${T.border} ${
        T.isDark ? "bg-ink-900/95" : "bg-white/95"
      } backdrop-blur px-4 py-2.5 flex items-center justify-between gap-3`}
    >
      <div>
        <div className={`text-[10px] ${T.muted}`}>Profit</div>
        <div className={`text-sm font-bold font-mono-num ${summary.totalMargin < 0 ? "text-red-500" : ""}`}>
          {fmtMoney(summary.totalMargin, currency.symbol)}
        </div>
      </div>
      <div className="text-center">
        <div className={`text-[10px] ${T.muted}`}>Margin</div>
        <div className={`text-sm font-bold font-mono-num ${tone}`}>
          {summary.pricedCount ? fmtPct(summary.blendedPct) : "-"}
        </div>
      </div>
      <div className="text-right">
        <div className={`text-[10px] ${T.muted}`}>Prices set</div>
        <div className="text-sm font-bold font-mono-num flex items-center justify-end gap-1">
          {summary.negativeCount > 0 && <AlertTriangle size={12} className="text-red-500" />}
          {summary.pricedCount}/{summary.cellCount}
        </div>
      </div>
    </div>
  );
}
