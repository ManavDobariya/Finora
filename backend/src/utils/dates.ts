// Asia/Kolkata is fixed UTC+05:30 with no DST.
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export type PeriodPreset = 'this_month' | 'last_month' | 'last_3_months' | 'this_week' | 'this_year';

export interface DateRangeUtc {
  from: Date;
  to: Date;
  fromIsoDate: string;
  toIsoDate: string;
  timezone: 'Asia/Kolkata';
}

function istComponents(now: Date): { year: number; month: number; day: number; dayOfWeek: number } {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return {
    year: ist.getUTCFullYear(),
    month: ist.getUTCMonth(), // 0-11
    day: ist.getUTCDate(),
    dayOfWeek: ist.getUTCDay()
  };
}

function istMidnightToUtc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month, day, 0, 0, 0, 0) - IST_OFFSET_MS);
}

function formatYmd(year: number, monthZeroBased: number, day: number): string {
  return `${year}-${String(monthZeroBased + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getIstPeriodRange(preset: PeriodPreset = 'this_month', now = new Date()): DateRangeUtc {
  const { year, month, day, dayOfWeek } = istComponents(now);

  if (preset === 'this_week') {
    const mondayOffset = (dayOfWeek + 6) % 7;
    const startUtc = istMidnightToUtc(year, month, day - mondayOffset);
    const endUtc = new Date(istMidnightToUtc(year, month, day + 1).getTime() - 1);
    const startIst = new Date(startUtc.getTime() + IST_OFFSET_MS);
    return {
      from: startUtc,
      to: endUtc,
      fromIsoDate: formatYmd(startIst.getUTCFullYear(), startIst.getUTCMonth(), startIst.getUTCDate()),
      toIsoDate: formatYmd(year, month, day),
      timezone: 'Asia/Kolkata'
    };
  }

  if (preset === 'last_month') {
    const targetMonth = month === 0 ? 11 : month - 1;
    const targetYear = month === 0 ? year - 1 : year;
    const daysInMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    return {
      from: istMidnightToUtc(targetYear, targetMonth, 1),
      to: new Date(istMidnightToUtc(targetYear, targetMonth + 1, 1).getTime() - 1),
      fromIsoDate: formatYmd(targetYear, targetMonth, 1),
      toIsoDate: formatYmd(targetYear, targetMonth, daysInMonth),
      timezone: 'Asia/Kolkata'
    };
  }

  if (preset === 'last_3_months') {
    const startDate = new Date(Date.UTC(year, month - 2, 1));
    const daysInCurMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return {
      from: istMidnightToUtc(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1),
      to: new Date(istMidnightToUtc(year, month + 1, 1).getTime() - 1),
      fromIsoDate: formatYmd(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1),
      toIsoDate: formatYmd(year, month, daysInCurMonth),
      timezone: 'Asia/Kolkata'
    };
  }

  if (preset === 'this_year') {
    return {
      from: istMidnightToUtc(year, 0, 1),
      to: new Date(istMidnightToUtc(year + 1, 0, 1).getTime() - 1),
      fromIsoDate: formatYmd(year, 0, 1),
      toIsoDate: formatYmd(year, 11, 31),
      timezone: 'Asia/Kolkata'
    };
  }

  // default: this_month
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return {
    from: istMidnightToUtc(year, month, 1),
    to: new Date(istMidnightToUtc(year, month + 1, 1).getTime() - 1),
    fromIsoDate: formatYmd(year, month, 1),
    toIsoDate: formatYmd(year, month, daysInMonth),
    timezone: 'Asia/Kolkata'
  };
}

export function resolveDateRange(
  fromStr?: string,
  toStr?: string,
  preset: PeriodPreset = 'this_month'
): DateRangeUtc {
  if (fromStr && toStr) {
    const from = new Date(fromStr);
    const to = new Date(toStr);
    if (!Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime())) {
      // If YYYY-MM-DD date-only strings were passed, expand `to` to end of IST day
      const fromIst = /^\d{4}-\d{2}-\d{2}$/.test(fromStr)
        ? new Date(from.getTime() - IST_OFFSET_MS)
        : from;
      const toIst = /^\d{4}-\d{2}-\d{2}$/.test(toStr)
        ? new Date(to.getTime() + 24 * 60 * 60 * 1000 - 1 - IST_OFFSET_MS)
        : to;
      return {
        from: fromIst,
        to: toIst,
        fromIsoDate: fromStr.slice(0, 10),
        toIsoDate: toStr.slice(0, 10),
        timezone: 'Asia/Kolkata'
      };
    }
  }
  return getIstPeriodRange(preset);
}

export function formatIstMonthKey(date = new Date()): string {
  const { year, month } = istComponents(date);
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}
