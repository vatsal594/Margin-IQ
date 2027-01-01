/* ---------------------------------------------------------------------- */
/* Design tokens                                                           */
/* One place for the app's look. Views receive these as `T` and combine    */
/* them, so light/dark and the palette stay consistent everywhere.         */
/* Palette: navy "ink" neutrals + one cobalt "brand" accent (index.css).  */
/* Green, blue, amber and red are reserved for margin health.             */
/* ---------------------------------------------------------------------- */

export function makeTheme(isDark) {
  const d = (dark, light) => (isDark ? dark : light);
  const surface = d("bg-ink-900", "bg-white");
  const border = d("border-ink-800", "border-ink-200");
  const hover = d(
    "hover:bg-ink-800/80 transition-colors duration-150",
    "hover:bg-ink-100 transition-colors duration-150",
  );
  return {
    isDark,
    bg: d("bg-ink-950", "bg-ink-100"),
    surface,
    surfaceAlt: d("bg-ink-800/40", "bg-ink-50"),
    border,
    divider: d("divide-ink-800", "divide-ink-200"),
    text: d("text-ink-100", "text-ink-900"),
    muted: d("text-ink-400", "text-ink-500"),
    faint: d("text-ink-400", "text-ink-500"),
    hover,
    // Panels sit flat on the page; only menus and dialogs cast a shadow.
    card: `${surface} border ${border} rounded-2xl`,
    input: d(
      "bg-ink-950 border-ink-700 text-ink-100 placeholder-ink-600 focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15 focus:outline-none transition",
      "bg-white border-ink-300 text-ink-900 placeholder-ink-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 focus:outline-none transition",
    ),
    btn: `inline-flex items-center justify-center gap-1.5 rounded-lg border ${border} ${surface} ${hover} font-medium disabled:opacity-40 disabled:pointer-events-none`,
    btnPrimary:
      "inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 active:scale-[0.98] text-white font-medium transition disabled:opacity-40",
    chip: d(
      "inline-flex items-center gap-1 rounded-md border border-ink-700 bg-ink-800/60 text-ink-300",
      "inline-flex items-center gap-1 rounded-md border border-ink-200 bg-ink-50 text-ink-600",
    ),
    menu: `${surface} border ${border} rounded-xl shadow-xl ${d("shadow-black/40", "shadow-ink-900/10")}`,
    scrollThumb: d("#2f3c52", "#b7c2d1"),
  };
}
