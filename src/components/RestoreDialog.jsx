import { useState } from "react";
import { fmtDate } from "../lib/format.js";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Shows what a backup file would change before anything is changed. */
export default function RestoreDialog({ T, backup, preview, onRestore, onCancel }) {
  const { proposals, setup, unreadable, createdAt } = backup;
  const [withSetup, setWithSetup] = useState(true);
  const units = Object.entries(setup?.quoteSettings?.units || {});
  const logos = units.filter(([, u]) => u.logo).length;
  const terms = units.filter(([, u]) => u.terms).length;
  const contents = [
    logos && plural(logos, "logo"),
    terms && `terms for ${plural(terms, "business unit")}`,
    setup?.minMargin != null && `${setup.minMargin}% minimum margin`,
    setup?.thresholds && "margin colours",
    setup?.quoteSettings && "signature choice",
  ].filter(Boolean);
  const changesProposals = preview.added + preview.updated > 0;

  return (
    <div className="p-6">
      <div className="font-semibold mb-1">
        {proposals.length ? "Restore this backup?" : "Use this team setup?"}
      </div>
      <p className={`text-sm ${T.muted} mb-4`}>
        {createdAt ? `Made on ${fmtDate(createdAt)}. ` : ""}Nothing you have here is deleted.
      </p>
      {proposals.length > 0 && (
        <div className={`rounded-lg ${T.surfaceAlt} px-4 py-3 text-sm mb-4`}>
          <div className="font-semibold mb-1">{plural(proposals.length, "proposal")}</div>
          <ul className={`${T.muted} flex flex-col gap-0.5`}>
            {preview.added > 0 && <li>{preview.added} will be added</li>}
            {preview.updated > 0 && <li>{preview.updated} will be replaced by the newer copy in the file</li>}
            {preview.unchanged > 0 && <li>{preview.unchanged} already here, kept as they are</li>}
            {unreadable > 0 && <li className="text-amber-500">{unreadable} couldn&apos;t be read and will be skipped</li>}
          </ul>
        </div>
      )}
      {setup && !proposals.length && (
        <p className={`rounded-lg ${T.surfaceAlt} px-4 py-3 text-sm mb-5`}>
          Replaces yours where both have one: {contents.join(", ")}.
        </p>
      )}
      {setup && proposals.length > 0 && (
        <label className="flex items-start gap-2.5 text-sm mb-5 cursor-pointer">
          <input
            type="checkbox"
            checked={withSetup}
            onChange={(e) => setWithSetup(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-brand-600"
          />
          <span>
            Use the file&apos;s setup too
            <span className={`block text-xs ${T.muted}`}>
              Replaces yours where both have one: {contents.join(", ")}.
            </span>
          </span>
        </label>
      )}
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className={`px-4 py-2 rounded-lg text-sm font-medium ${T.muted} ${T.hover}`}>
          Cancel
        </button>
        <button
          onClick={() => onRestore({ withSetup: Boolean(setup) && withSetup })}
          disabled={!changesProposals && !(setup && withSetup)}
          className={`${T.btnPrimary} text-sm px-4 py-2 disabled:opacity-50 disabled:pointer-events-none`}
        >
          {proposals.length ? "Restore" : "Use setup"}
        </button>
      </div>
    </div>
  );
}
