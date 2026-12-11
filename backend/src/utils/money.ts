export function isValidPositivePaise(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

export function isValidNonNegativePaise(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function assertPositivePaise(value: unknown, field = 'amountPaise'): number {
  if (!isValidPositivePaise(value)) {
    throw new Error(`${field} must be a positive safe integer in paise`);
  }
  return value;
}

export function formatInrFromPaise(paise: number): string {
  const sign = paise < 0 ? '-' : '';
  const absPaise = Math.abs(paise);
  const rupees = Math.floor(absPaise / 100);
  const rem = absPaise % 100;
  const formattedRupees = rupees.toLocaleString('en-IN');
  return `${sign}₹${formattedRupees}.${String(rem).padStart(2, '0')}`;
}

export function parseDecimalRupeesToPaise(input: string | number): number | null {
  const raw = typeof input === 'number' ? String(input) : input.replace(/[₹,\s]/g, '').trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(raw)) return null;
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [wholePart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const paise = Number(wholePart) * 100 + Number(paddedFrac);
  if (!Number.isSafeInteger(paise)) return null;
  return negative ? -paise : paise;
}
