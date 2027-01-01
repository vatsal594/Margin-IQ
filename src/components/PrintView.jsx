import { OPERATIONS } from "../lib/pricing.js";
import { fmtDate, fmtMoney } from "../lib/format.js";

/*
  The quote for the browser's print window: Ctrl+P, and the fallback for
  names the PDF font can't draw. Keep it in step with lib/quotePdf.js.
  It shows prices only - never cost, margin or the USD reference.
*/
export default function PrintView({ proposal, quoteRef, rows, currency, logo, terms, signature }) {
  const meta = [
    ["Prepared for", proposal.resellerName || "-"],
    ["Currency", `${proposal.currency} (${currency.symbol.trim()})`],
    ["Valid from", fmtDate(proposal.startDate)],
    ["Valid until", fmtDate(proposal.endDate)],
  ];

  return (
    <div className="print-only text-ink-900 text-[12px]">
      <div className="print-accent h-1.5 rounded-full mb-7" />

      <div className="print-avoid-break flex items-start justify-between gap-6 mb-6">
        <div>
          {logo ? (
            <img src={logo} alt={proposal.company} className="max-h-[60px] max-w-[220px]" />
          ) : (
            <div className="font-display font-extrabold text-[26px] leading-none">{proposal.company}</div>
          )}
          <div className="mt-1.5 text-[13px] text-ink-500">
            {logo ? `${proposal.company}, domain pricing proposal` : "Domain pricing proposal"}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-ink-400 font-semibold">Quote</div>
          <div className="font-semibold font-mono-num">{quoteRef}</div>
          <div className="text-ink-500">{fmtDate(new Date().toISOString())}</div>
        </div>
      </div>

      <div className="print-avoid-break print-panel grid grid-cols-4 gap-4 rounded-xl px-5 py-4 mb-7">
        {meta.map(([label, value]) => (
          <div key={label}>
            <div className="text-[10px] text-ink-400 font-semibold">{label}</div>
            <div className="mt-0.5 font-semibold text-[13px]">{value}</div>
          </div>
        ))}
      </div>

      <table className="w-full border-collapse">
        <thead>
          <tr className="print-thead">
            <th className="text-left py-2.5 px-3 rounded-l-lg font-semibold">TLD</th>
            {OPERATIONS.map((op, i) => (
              <th
                key={op}
                className={`text-right py-2.5 px-3 font-semibold ${i === OPERATIONS.length - 1 ? "rounded-r-lg" : ""}`}
              >
                {op}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((p, i) => (
            <tr key={p.tld} className={`print-avoid-break ${i % 2 ? "print-zebra" : ""}`}>
              <td className="py-2.5 px-3 font-semibold">{p.tld}</td>
              {OPERATIONS.map((op) => (
                <td key={op} className="py-2.5 px-3 text-right font-mono-num">
                  {p[op] !== "" ? fmtMoney(p[op], currency.symbol) : <span className="text-ink-300">-</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="print-avoid-break mt-3 flex justify-between text-[11px] text-ink-500">
        <span>
          Prices are per domain, in {proposal.currency}.
          {proposal.preparedBy && !signature && ` Prepared by ${proposal.preparedBy}.`}
        </span>
      </div>

      {[
        ["Notes", proposal.notes],
        ["Terms", terms],
      ].map(([title, body]) =>
        body?.trim() ? (
          <div key={title} className="mt-6">
            <div className="font-semibold text-[13px] mb-1">{title}</div>
            <div className="whitespace-pre-line leading-relaxed text-ink-500">{body}</div>
          </div>
        ) : null,
      )}

      {signature && (
        <div className="print-avoid-break mt-10 grid grid-cols-2 gap-12">
          {[
            [`For ${proposal.company}`, proposal.preparedBy],
            [`Accepted by ${proposal.resellerName}`, ""],
          ].map(([heading, name]) => (
            <div key={heading}>
              <div className="font-semibold text-[13px]">{heading}</div>
              {[
                ["Signature", ""],
                ["Name", name],
                ["Date", ""],
              ].map(([label, value]) => (
                <div key={label} className="mt-6 flex items-end gap-2">
                  <span className="w-16 text-ink-500">{label}</span>
                  <span className="flex-1 border-b border-ink-500 min-h-[18px]">{value}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      <div className="print-page-footer print-avoid-break">
        <span>
          {proposal.company}, prepared for {proposal.resellerName || "-"}
        </span>
        <span>Confidential - not for redistribution</span>
      </div>
    </div>
  );
}
