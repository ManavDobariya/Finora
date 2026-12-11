export function formatInr(paise: number, options?: { showSign?: boolean; compact?: boolean }): string {
  const safePaise = Number.isFinite(paise) ? Math.round(paise) : 0;
  const negative = safePaise < 0;
  const absPaise = Math.abs(safePaise);

  if (options?.compact && absPaise >= 10_000_000) {
    // >= ₹1,00,000 -> Lakhs
    const lakhs = absPaise / 10_000_000;
    const prefix = negative ? '-' : options?.showSign && safePaise > 0 ? '+' : '';
    return `${prefix}₹${lakhs.toFixed(2)}L`;
  }

  const rupees = Math.floor(absPaise / 100);
  const rem = absPaise % 100;
  const formattedWhole = rupees.toLocaleString('en-IN');
  const prefix = negative ? '-' : options?.showSign && safePaise > 0 ? '+' : '';
  return `${prefix}₹${formattedWhole}.${String(rem).padStart(2, '0')}`;
}

/**
 * Converts user rupee input string (e.g. "259.50") to integer paise at the API boundary.
 * Returns null if invalid or exceeds 2 decimal places.
 */
export function rupeesInputToPaise(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  const paise = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  if (!Number.isSafeInteger(paise)) return null;
  return paise;
}

export function paiseToRupeesInput(paise: number): string {
  return (paise / 100).toFixed(2);
}
