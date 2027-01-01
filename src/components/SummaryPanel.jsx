import { useEffect, useState } from "react";
import { AlertTriangle, Box, Maximize2, X } from "lucide-react";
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

const STARTER_TLDS = [".com", ".net", ".org", ".in", ".io", ".co", ".ai", ".xyz", ".shop", ".online"];

/** The 3D view filling the window, with the margin written on every block. */
function EnlargedView({ T, groups, currency, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="no-print fixed inset-0 z-[80] bg-ink-950/60 p-3 sm:p-8 flex"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="3D margin view"
    >
      <div
        className={`${T.surface} ${T.text} rounded-2xl w-full flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-4">
          <div>
            <h2 className="font-display font-bold text-lg">Margin on every price</h2>
            <p className={`text-sm ${T.muted}`}>
              Drag to turn the blocks. Click one to go back and edit its price.
            </p>
          </div>
          <button autoFocus onClick={onClose} className={`${T.btn} w-9 h-9 shrink-0`} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <Stage3D
          T={T}
          groups={groups}
          currency={currency}
          showValues
          onPick={(cell) => {
            onClose();
            setTimeout(() => focusPrice(cell), 50);
          }}
          className={`flex-1 min-h-0 mt-4 ${T.surfaceAlt}`}
        />
      </div>
    </div>
  );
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
  onAddTld,
  minMargin,
  marginReason,
}) {
  const [enlarged, setEnlarged] = useState(false);
  const showUsd = currency.code !== "USD" && usdRate > 0;
  const tone = marginTone(summary, thresholds);
  // Before the first price there's no margin to show, so the 3D view offers
  // TLDs to add instead.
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
  const toggle = (
    <button
      onClick={() => setShow3d((v) => !v)}
      aria-pressed={show3d}
      className={`${T.btn} text-xs px-2.5 py-1.5 shrink-0`}
    >
      <Box size={13} /> {show3d ? "Hide 3D view" : "Show 3D view"}
    </button>
  );

  if (show3d && !hasPrices) {
    return (
      <div className={`${T.card} overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(280px,1fr)_2.2fr]`}>
        <div className="p-5 flex flex-col items-start justify-center gap-3">
          <h2 className="font-display font-bold text-xl leading-tight">What are you quoting?</h2>
          <p className={`text-sm leading-relaxed ${T.muted}`}>
            Click a tile to add that TLD, or type any TLD in the table below. Set a price and this
            becomes a 3D view of your margins.
          </p>
          {toggle}
        </div>
        <Stage3D
          T={T}
          scene="tiles"
          tlds={STARTER_TLDS}
          groups={groups}
          onAdd={(tld) => onAddTld(tld, { focus: false })}
          className={`h-56 min-w-0 ${T.surfaceAlt}`}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {enlarged && (
        <EnlargedView T={T} groups={groups} currency={currency} onClose={() => setEnlarged(false)} />
      )}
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
              className="h-48 lg:h-56"
            />
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pb-3">
              <p className={`text-xs ${T.muted} flex-1 min-w-[180px]`}>
                Registration, renewal, transfer and restore for each TLD. Grey is cost, the cap is your
                margin. Click a block to edit it.
              </p>
              <div className="flex gap-2">
                <button onClick={() => setEnlarged(true)} className={`${T.btn} text-xs px-2.5 py-1.5`}>
                  <Maximize2 size={13} /> Enlarge
                </button>
                {toggle}
              </div>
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

      {(summary.negativeCount > 0 || summary.belowMinCount > 0 || summary.duplicates.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {summary.negativeCount > 0 && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 text-red-500 text-xs px-3 py-1.5 flex items-center gap-1.5">
              <AlertTriangle size={13} /> {summary.negativeCount} price
              {summary.negativeCount > 1 ? "s" : ""} below cost
            </div>
          )}
          {summary.belowMinCount > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-500 text-xs px-3 py-1.5 flex items-center gap-1.5">
              <AlertTriangle size={13} className="shrink-0" /> {summary.belowMinCount} price
              {summary.belowMinCount > 1 ? "s" : ""} under your {minMargin}% minimum.
              {marginReason && ` Reason given: ${marginReason}`}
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
