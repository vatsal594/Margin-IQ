import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { fmtMoney, fmtPct } from "../lib/format.js";

const SHOWN = 6;

/** Asked before prices under the minimum margin leave the app. */
export default function MinimumMarginDialog({
  T,
  rows,
  uncosted,
  minMargin,
  currency,
  actionLabel,
  onRaise,
  onContinue,
  onCancel,
}) {
  const [reason, setReason] = useState("");
  const ready = reason.trim().length > 0;
  const many = rows.length > 1;
  return (
    <form
      className="p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onContinue(reason.trim());
      }}
    >
      <div className="flex items-center gap-2 font-semibold mb-1">
        <AlertTriangle size={17} className="text-amber-500 shrink-0" />
        {rows.length} price{many ? "s are" : " is"} under your {minMargin}% minimum
      </div>
      <p className={`text-sm ${T.muted} mb-3`}>
        Raise {many ? "them" : "it"} to {minMargin}%, or give a reason to go ahead. The reason is saved with the
        proposal and never shown to the client.
      </p>
      <div className={`rounded-lg ${T.surfaceAlt} px-3 py-1 text-sm mb-4`}>
        {rows.slice(0, SHOWN).map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-3 py-1.5">
            <span>
              <b>{r.tld}</b> {r.operation.toLowerCase()}
            </span>
            <span className="font-mono-num whitespace-nowrap">
              {fmtMoney(r.price, currency.symbol)}{" "}
              <span className={`font-semibold ${r.margin < 0 ? "text-red-500" : "text-amber-500"}`}>
                {fmtPct(r.marginPct)}
              </span>
            </span>
          </div>
        ))}
        {rows.length > SHOWN && (
          <div className={`py-1.5 text-xs ${T.muted}`}>and {rows.length - SHOWN} more</div>
        )}
      </div>
      {uncosted > 0 && (
        <p className={`text-xs ${T.muted} mb-4`}>
          {uncosted} price{uncosted > 1 ? "s have" : " has"} no cost, so {uncosted > 1 ? "their margins" : "its margin"}{" "}
          couldn&apos;t be checked.
        </p>
      )}
      <label className="block mb-5">
        <span className={`text-xs font-medium ${T.muted}`}>Reason for going below {minMargin}%</span>
        <input
          autoFocus
          value={reason}
          maxLength={200}
          onChange={(e) => setReason(e.target.value)}
          placeholder="For example: matching a competitor, approved by my manager"
          className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm ${T.input}`}
        />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className={`px-4 py-2 rounded-lg text-sm font-medium ${T.muted} ${T.hover}`}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!ready}
          className={`${T.btn} text-sm px-4 py-2 disabled:opacity-50 disabled:pointer-events-none`}
        >
          {actionLabel} anyway
        </button>
        <button type="button" onClick={onRaise} className={`${T.btnPrimary} text-sm px-4 py-2`}>
          Raise to {minMargin}%
        </button>
      </div>
    </form>
  );
}
