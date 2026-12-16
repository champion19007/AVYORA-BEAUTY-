'use client';

/**
 * Print the invoice.
 *
 * A client component only because `window.print()` needs one. The invoice is a
 * complete, valid document without this button — it is a convenience, not a
 * dependency, so nothing breaks if scripting is unavailable.
 */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print mt-8 h-11 rounded-full border border-border bg-card px-6 text-sm font-medium transition-colors hover:border-primary hover:text-primary"
    >
      Print or save as PDF
    </button>
  );
}
