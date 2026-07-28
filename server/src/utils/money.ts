/**
 * Money helpers. All amounts are stored as **integer paisa** (1 rupee = 100 paisa)
 * to avoid floating-point drift. Convert at the boundaries only.
 */

/** Convert a major-unit amount (rupees) to integer paisa. */
export function toPaisa(amount: number): number {
  return Math.round(amount * 100);
}

/** Convert integer paisa back to major units (rupees). */
export function fromPaisa(paisa: number): number {
  return paisa / 100;
}

/**
 * Format integer paisa as NPR for display, e.g. `485000` → `"Rs 4,850"`.
 * Rounds to whole rupees and groups with the South-Asian (lakh) convention.
 */
export function formatNPR(paisa: number): string {
  const rupees = Math.round(fromPaisa(paisa));
  return `Rs ${rupees.toLocaleString('en-IN')}`;
}
