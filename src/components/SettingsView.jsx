import { useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Link2,
  Moon,
  RefreshCw,
  Sun,
  Upload,
} from "lucide-react";
import Field from "./Field.jsx";
import { LogoMark, SocialLinks } from "./Brand.jsx";
import { BUSINESS_UNITS } from "../lib/businessUnits.js";
import { fileLinkSupported } from "../lib/sheetLink.js";
import { readLogo } from "../lib/logo.js";
import { DEFAULT_MIN_MARGIN } from "../lib/pricing.js";
import { fmtDate, fmtDateTime } from "../lib/format.js";
import { DOMAIN_PMS_FOLDER_URL } from "../lib/links.js";

const STALE_SHEET_DAYS = 30;

function Section({ T, title, description, children }) {
  return (
    <section className={`grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 lg:gap-8 py-6 border-t ${T.border} first:border-t-0 first:pt-0`}>
      <div>
        <h2 className="font-display font-bold text-base">{title}</h2>
        <p className={`mt-1 text-sm ${T.muted}`}>{description}</p>
      </div>
      <div className={`${T.card} p-5 flex flex-col gap-4 min-w-0`}>{children}</div>
    </section>
  );
}

function QuoteSettings({ T, input, initialUnit, settings, onChange, pushToast }) {
  const [unit, setUnit] = useState(initialUnit);
  const fileRef = useRef(null);
  const current = settings.units[unit] || {};
  const update = (patch) =>
    onChange({ ...settings, units: { ...settings.units, [unit]: { ...current, ...patch } } });

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      update({ logo: await readLogo(file) });
    } catch (err) {
      pushToast(err.message, "error");
    }
  };

  return (
    <>
      <Field label="Business unit" T={T}>
        <select className={input} value={unit} onChange={(e) => setUnit(e.target.value)}>
          {BUSINESS_UNITS.map((u) => (
            <option key={u.name} value={u.name}>
              {u.name}
            </option>
          ))}
        </select>
      </Field>

      <div>
        <div className={`text-xs font-medium mb-1 ${T.muted}`}>Logo</div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Always on white, because that's how it prints. */}
          <div className={`h-20 w-52 rounded-lg border ${T.border} bg-white flex items-center justify-center p-3`}>
            {current.logo ? (
              <img src={current.logo} alt={`${unit} logo`} className="max-h-full max-w-full" />
            ) : (
              <span className="text-sm font-semibold text-ink-900 text-center">{unit}</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => fileRef.current?.click()} className={`${T.btn} text-sm px-3.5 py-2`}>
              <Upload size={14} /> {current.logo ? "Replace logo" : "Upload logo"}
            </button>
            {current.logo && (
              <button
                onClick={() => update({ logo: undefined })}
                className={`text-sm px-3 py-2 rounded-lg ${T.muted} ${T.hover}`}
              >
                Remove
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              className="hidden"
              aria-label="Logo file"
              onChange={upload}
            />
          </div>
        </div>
        {!current.logo && (
          <p className={`mt-1.5 text-xs ${T.muted}`}>Without a logo, quotes show the unit&apos;s name instead.</p>
        )}
      </div>

      <Field label="Terms" T={T}>
        <textarea
          rows={5}
          className={input}
          value={current.terms || ""}
          onChange={(e) => update({ terms: e.target.value })}
          placeholder="Paste your approved terms here, such as payment, taxes and price changes. Leave empty to leave the section out."
        />
      </Field>

      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input
          type="checkbox"
          checked={settings.signature}
          onChange={(e) => onChange({ ...settings, signature: e.target.checked })}
          className="w-4 h-4 accent-brand-600"
        />
        Add a signature area for both sides (all business units)
      </label>
    </>
  );
}

export default function SettingsView({
  T,
  proposal,
  setProposal,
  onBusinessUnitChange,
  thresholds,
  setThresholds,
  minMargin,
  setMinMargin,
  proposalCount,
  lastBackup,
  onBackup,
  onShareSetup,
  onRestore,
  isDark,
  setIsDark,
  costSheet,
  onLoadCostSheet,
  onClearCostSheet,
  linkedFile,
  onLinkSheet,
  onUnlinkSheet,
  onCheckSheet,
  sheetUrl,
  setSheetUrl,
  onOpenSetupGuide,
  quoteSettings,
  onQuoteSettings,
  pushToast,
}) {
  const sheetInputRef = useRef(null);
  const sheetAgeDays = costSheet
    ? Math.floor((new Date() - new Date(costSheet.loadedAt)) / 86400000)
    : null;
  const currencySummary = costSheet
    ? Object.entries(costSheet.currencies)
        .filter(([, n]) => n > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([code, n]) => `${n} ${code}`)
        .join(" · ")
    : "";
  const validSheetUrl = /^https:\/\//i.test(sheetUrl.trim());
  const input = `w-full rounded-lg border px-3 py-2 text-sm ${T.input}`;

  return (
    <div className="max-w-5xl">
      <div className="mb-6">
        <h1 className="font-display font-bold text-2xl">Settings</h1>
        <p className={`text-sm ${T.muted}`}>Saved in this browser only.</p>
      </div>

      {/* ------------------------------ cost sheet ------------------------------ */}
      <Section
        T={T}
        title="Registry cost sheet"
        description="The product team's TLD pricing workbook. Adding a TLD fills its cost as registry fee + ICANN fee. It never leaves this browser or appears in exports."
      >
        {costSheet ? (
          <div className={`rounded-xl ${T.surfaceAlt} p-4 flex items-start gap-3`}>
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
              <CheckCircle2 size={18} />
            </div>
            <div className="min-w-0 flex-1 text-sm">
              <div className="font-semibold truncate">{costSheet.sourceName || "Cost sheet"}</div>
              <div className={`text-xs ${T.muted}`}>
                {costSheet.count} TLDs from "{costSheet.sheetName}" · loaded {fmtDate(costSheet.loadedAt)}
                {costSheet.fileModified ? ` · file modified ${fmtDateTime(costSheet.fileModified)}` : ""}
              </div>
              <div className={`text-xs ${T.muted}`}>{currencySummary}</div>
              {linkedFile && (
                <div className="mt-1 text-xs text-emerald-500 flex items-center gap-1">
                  <Link2 size={12} /> Linked - checks for updates automatically
                </div>
              )}
              {costSheet.conflicts.length > 0 && (
                <div className="mt-1 text-xs text-amber-500">
                  Listed more than once: {costSheet.conflicts.map((t) => `.${t}`).join(", ")} - check
                  these with the product team.
                </div>
              )}
              {!linkedFile && sheetAgeDays >= STALE_SHEET_DAYS && (
                <div className="mt-1 text-xs text-amber-500 flex items-center gap-1">
                  <AlertTriangle size={12} /> Loaded {sheetAgeDays} days ago - reload the latest version.
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className={`rounded-xl border border-dashed ${T.border} p-4 text-sm ${T.muted}`}>
            No cost sheet yet - costs have to be typed in by hand.
          </div>
        )}

        {!linkedFile && (
          <div className={`rounded-xl border border-brand-500/20 ${T.isDark ? "bg-brand-500/[0.07]" : "bg-brand-50/70"} p-3 flex flex-wrap items-center gap-3 text-sm`}>
            <BookOpen size={16} className="text-brand-500 shrink-0" />
            <span className="flex-1 min-w-[180px]">
              First time? The guide walks you through it click by click (about 5 minutes).
            </span>
            <button onClick={onOpenSetupGuide} className={`${T.btn} text-xs px-3 py-1.5`}>
              Step-by-step setup
            </button>
            <a
              href={DOMAIN_PMS_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`${T.btn} text-xs px-3 py-1.5`}
            >
              <ExternalLink size={13} /> Open Domain PMs folder
            </a>
          </div>
        )}

        {fileLinkSupported && !linkedFile && (
          <ol className={`text-xs ${T.muted} list-decimal ml-4 flex flex-col gap-1`}>
            <li>
              In SharePoint, open the folder with the workbook and choose <b>Add shortcut to My files</b>{" "}
              so OneDrive syncs it to this PC.
            </li>
            <li>
              Click <b>Link sheet file</b> and pick it from your OneDrive folder. Margin IQ then re-reads it
              whenever you open the app.
            </li>
          </ol>
        )}

        <div className="flex flex-wrap gap-2">
          {fileLinkSupported && !linkedFile && (
            <button onClick={onLinkSheet} className={`${T.btnPrimary} text-sm px-3.5 py-2`}>
              <Link2 size={14} /> Link sheet file
            </button>
          )}
          {linkedFile && (
            <>
              <button onClick={onCheckSheet} className={`${T.btnPrimary} text-sm px-3.5 py-2`}>
                <RefreshCw size={14} /> Check now
              </button>
              <button onClick={onUnlinkSheet} className={`${T.btn} text-sm px-3.5 py-2`}>
                Unlink
              </button>
            </>
          )}
          <button
            onClick={() => sheetInputRef.current?.click()}
            className={`${fileLinkSupported ? T.btn : T.btnPrimary} text-sm px-3.5 py-2`}
            title="Load a copy once - it won't update by itself"
          >
            <Upload size={14} />
            {fileLinkSupported ? "Load a copy once" : costSheet ? "Reload sheet" : "Load cost sheet"}
          </button>
          <input
            ref={sheetInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={onLoadCostSheet}
          />
          <a
            href={validSheetUrl ? sheetUrl.trim() : DOMAIN_PMS_FOLDER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`${T.btn} text-sm px-3.5 py-2`}
          >
            <ExternalLink size={14} /> Open in SharePoint
          </a>
          {costSheet && (
            <button onClick={onClearCostSheet} className={`text-sm px-3 py-2 rounded-lg ${T.muted} ${T.hover}`}>
              Remove
            </button>
          )}
        </div>
        {!fileLinkSupported && (
          <p className="text-xs text-amber-500">
            Automatic updates need Microsoft Edge or Google Chrome.
          </p>
        )}

        <Field label="SharePoint link (optional)" T={T}>
          <input
            className={input}
            value={sheetUrl}
            onChange={(e) => setSheetUrl(e.target.value)}
            placeholder="Paste the link to the workbook for quick access"
          />
        </Field>
      </Section>

      {/* ------------------------------- defaults ------------------------------- */}
      <Section
        T={T}
        title="Proposal defaults"
        description="Your name goes on every quote. The business unit sets the quote currency and the name on the PDF."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Prepared by" T={T}>
            <input
              className={input}
              value={proposal.preparedBy}
              placeholder="Your name"
              onChange={(e) => setProposal((p) => ({ ...p, preparedBy: e.target.value }))}
            />
          </Field>
          <Field label="Business unit" T={T}>
            <select
              className={input}
              value={proposal.company}
              onChange={(e) => onBusinessUnitChange(e.target.value)}
            >
              {BUSINESS_UNITS.map((u) => (
                <option key={u.name} value={u.name}>
                  {u.name} ({u.currency})
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Section>

      <Section
        T={T}
        title="PDF quote"
        description="The logo and terms on each business unit's quotes. Saved in this browser. Share them with teammates using Download team setup, under Backup."
      >
        <QuoteSettings
          T={T}
          input={input}
          initialUnit={proposal.company}
          settings={quoteSettings}
          onChange={onQuoteSettings}
          pushToast={pushToast}
        />
      </Section>

      <Section
        T={T}
        title="Backup"
        description="Everything here is saved in this browser only. Clearing the browser or changing computers loses it, unless you have a backup."
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <button onClick={onBackup} className={`${T.btnPrimary} text-sm px-3.5 py-2`}>
            <Download size={14} /> Back up everything
          </button>
          <p className={`text-sm ${T.muted} flex-1 min-w-[220px]`}>
            {proposalCount} saved proposal{proposalCount === 1 ? "" : "s"}, logos, terms and margin rules.
            {" "}Last backup: {lastBackup ? fmtDate(lastBackup) : "never"}.
          </p>
        </div>
        <p className={`text-xs ${T.muted}`}>
          The file contains clients, prices and costs, so keep it inside the company, for example in your
          OneDrive. It doesn&apos;t include the registry cost sheet.
        </p>
        <div className={`border-t ${T.border} pt-4 flex flex-wrap items-center gap-2`}>
          <button onClick={onRestore} className={`${T.btn} text-sm px-3.5 py-2`}>
            <Upload size={14} /> Restore from a file
          </button>
          <button onClick={onShareSetup} className={`${T.btn} text-sm px-3.5 py-2`}>
            <Download size={14} /> Download team setup
          </button>
        </div>
        <p className={`text-xs ${T.muted}`}>
          Team setup has only logos, terms and margin rules. Send it to a teammate, and they open it with
          Restore from a file.
        </p>
      </Section>

      <Section
        T={T}
        title="Minimum margin"
        description="A quote with a price under this can't be exported until you raise the price or give a reason."
      >
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={minMargin !== null}
            onChange={(e) => setMinMargin(e.target.checked ? DEFAULT_MIN_MARGIN : null)}
            className="w-4 h-4 accent-brand-600"
          />
          Check margins before a quote goes out
        </label>
        {minMargin !== null && (
          <div className="w-40">
            <Field label="Minimum margin (%)" T={T}>
              <input
                type="number"
                min="0"
                max="99"
                step="0.5"
                className={`${input} font-mono-num`}
                value={minMargin}
                onChange={(e) =>
                  setMinMargin(Math.min(99, Math.max(0, parseFloat(e.target.value) || 0)))
                }
              />
            </Field>
          </div>
        )}
      </Section>

      {/* ------------------------------ thresholds ------------------------------ */}
      <Section
        T={T}
        title="Margin health"
        description="Where a price turns from Low to Healthy and from Healthy to Excellent. Anything below cost is always a Loss."
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Low below (%)" T={T}>
            <input
              type="number"
              className={`${input} font-mono-num`}
              value={thresholds.low}
              onChange={(e) => setThresholds((t) => ({ ...t, low: parseFloat(e.target.value) || 0 }))}
            />
          </Field>
          <Field label="Excellent from (%)" T={T}>
            <input
              type="number"
              className={`${input} font-mono-num`}
              value={thresholds.excellent}
              onChange={(e) => setThresholds((t) => ({ ...t, excellent: parseFloat(e.target.value) || 0 }))}
            />
          </Field>
        </div>
        <div className="flex h-2 rounded-full overflow-hidden" aria-hidden="true">
          <div className="bg-amber-500" style={{ width: `${Math.min(100, Math.max(0, thresholds.low))}%` }} />
          <div
            className="bg-sky-500"
            style={{ width: `${Math.min(100, Math.max(0, thresholds.excellent - thresholds.low))}%` }}
          />
          <div className="bg-emerald-500 flex-1" />
        </div>
      </Section>

      {/* ------------------------------ appearance ------------------------------ */}
      <Section T={T} title="Appearance" description="Light or dark - remembered in this browser.">
        <div className="grid grid-cols-2 gap-3">
          {[
            [false, "Light", Sun],
            [true, "Dark", Moon],
          ].map(([dark, label, Icon]) => (
            <button
              key={label}
              onClick={() => setIsDark(dark)}
              aria-pressed={isDark === dark}
              className={`rounded-xl border p-3 text-left transition ${
                isDark === dark ? "border-brand-500 ring-4 ring-brand-500/15" : `${T.border} ${T.hover}`
              }`}
            >
              <div
                className={`h-14 rounded-lg mb-2 border ${
                  dark ? "bg-ink-900 border-ink-700" : "bg-ink-50 border-ink-200"
                } p-2 flex flex-col gap-1`}
              >
                <div className={`h-2 w-1/2 rounded ${dark ? "bg-ink-700" : "bg-ink-300"}`} />
                <div className="h-2 w-1/3 rounded bg-brand-500" />
              </div>
              <div className="flex items-center gap-1.5 text-sm font-medium">
                <Icon size={14} /> {label}
              </div>
            </button>
          ))}
        </div>
      </Section>

      {/* -------------------------------- about -------------------------------- */}
      <Section T={T} title="About" description="Margin IQ - TLD pricing proposals with live margins.">
        <div className="flex flex-wrap items-center gap-4">
          <LogoMark size={40} className="rounded-xl" />
          <div className="flex-1 min-w-0">
            <div className="font-display font-bold">Margin IQ</div>
            <div className={`text-sm ${T.muted}`}>Made by Vatsal Savani</div>
          </div>
          <SocialLinks T={T} />
        </div>
      </Section>
    </div>
  );
}
