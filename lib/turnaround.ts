import { OpeningHourEntry } from './types';

export interface LondonTimeParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  isoDate: string; // YYYY-MM-DD
  weekdayName: string; // Monday..Sunday
  dayOfWeek: number; // 0 (Sun) - 6 (Sat)
  hour: number; // 0-23
  minute: number; // 0-59
  minutesSinceMidnight: number;
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/**
 * Extracts wall-clock date & time components in Europe/London (handles GMT & BST DST).
 */
export function getLondonTimeParts(date: Date = new Date()): LondonTimeParts {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = p.value;
    }
  }

  const year = parseInt(map.year || '2026', 10);
  const month = parseInt(map.month || '1', 10);
  const day = parseInt(map.day || '1', 10);
  const hour = parseInt(map.hour || '0', 10) % 24;
  const minute = parseInt(map.minute || '0', 10);
  const weekdayName = map.weekday || 'Monday';
  const dayOfWeek = WEEKDAY_INDEX[weekdayName] ?? 1;

  const isoDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return {
    year,
    month,
    day,
    isoDate,
    weekdayName,
    dayOfWeek,
    hour,
    minute,
    minutesSinceMidnight: hour * 60 + minute,
  };
}

function parseHhMmToMinutes(hhmm: string, fallbackMinutes: number): number {
  const match = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallbackMinutes;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) return fallbackMinutes;
  return h * 60 + m;
}

function formatDateFromYmd(year: number, month: number, day: number): { isoDate: string; displayDate: string; dayOfWeek: number } {
  // Construct UTC noon so calendar stepping never encounters DST hour jumps
  const utc = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const y = utc.getUTCFullYear();
  const m = utc.getUTCMonth() + 1;
  const d = utc.getUTCDate();
  const dow = utc.getUTCDay();
  const isoDate = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  const monthName = utc.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
  const weekdayShort = utc.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
  let suffix = 'th';
  if (d === 1 || d === 21 || d === 31) suffix = 'st';
  else if (d === 2 || d === 22) suffix = 'nd';
  else if (d === 3 || d === 23) suffix = 'rd';

  return {
    isoDate,
    displayDate: `${weekdayShort} ${d}${suffix} ${monthName}`,
    dayOfWeek: dow,
  };
}

function addDaysYmd(year: number, month: number, day: number, offset: number): { year: number; month: number; day: number } {
  const utc = new Date(Date.UTC(year, month - 1, day + offset, 12, 0, 0));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

export interface DispatchInfo {
  dispatchIsoDate: string;
  dispatchDisplayDate: string;
  cutoffTime: string;
  isSameDayWindowOpen: boolean;
  headline: string;
}

/**
 * Computes the next overnight dispatch date in Europe/London time,
 * skipping weekends and configured bank holidays.
 */
export function getNextDispatchInfo(
  settings: { dispatchCutoff?: string; bankHolidays?: string[] },
  now: Date = new Date()
): DispatchInfo {
  const cutoffTime = (settings.dispatchCutoff || '15:00').trim() || '15:00';
  const cutoffMinutes = parseHhMmToMinutes(cutoffTime, 15 * 60);
  const holidaySet = new Set((settings.bankHolidays || []).map((d) => String(d).trim()));

  const london = getLondonTimeParts(now);

  const isWorkingDay = (dow: number, iso: string) =>
    dow !== 0 && dow !== 6 && !holidaySet.has(iso);

  const todayIsWorking = isWorkingDay(london.dayOfWeek, london.isoDate);
  const beforeCutoff = london.minutesSinceMidnight < cutoffMinutes;
  const isSameDayWindowOpen = todayIsWorking && beforeCutoff;

  let offset = isSameDayWindowOpen ? 0 : 1;
  let candidate = addDaysYmd(london.year, london.month, london.day, offset);
  let formatted = formatDateFromYmd(candidate.year, candidate.month, candidate.day);

  // Guard max 30 days in case bankHolidays is misconfigured
  let steps = 0;
  while (!isWorkingDay(formatted.dayOfWeek, formatted.isoDate) && steps < 30) {
    offset += 1;
    steps += 1;
    candidate = addDaysYmd(london.year, london.month, london.day, offset);
    formatted = formatDateFromYmd(candidate.year, candidate.month, candidate.day);
  }

  const headline = isSameDayWindowOpen
    ? `Dispatching ${formatted.displayDate} on overnight service for orders placed before ${cutoffTime} today`
    : `Next dispatch ${formatted.displayDate} on overnight service for orders placed before ${cutoffTime}`;

  return {
    dispatchIsoDate: formatted.isoDate,
    dispatchDisplayDate: formatted.displayDate,
    cutoffTime,
    isSameDayWindowOpen,
    headline,
  };
}

export interface InfoBarDispatchResult {
  orderByIsoDate: string;
  orderByDisplayDate: string;
  dispatchIsoDate: string;
  dispatchDisplayDate: string;
  cutoffTime: string;
  text: string;
  expressEnabled: boolean;
  expressLabel: string;
}

/**
 * Formats the top 28px Info Bar dispatch string in Europe/London time,
 * advancing past weekends and listed bank holidays for both order cutoff
 * day and the target dispatch day (`dispatchDays` working days after order day).
 */
export function formatInfoBarDispatch(
  infoBar?: {
    enabled?: boolean;
    cutoffTime?: string;
    dispatchDays?: number;
    template?: string;
    holidays?: string[];
    expressBadge?: { enabled?: boolean; label?: string };
  },
  fallbackHolidays: string[] = [],
  now: Date = new Date()
): InfoBarDispatchResult {
  const cutoffTime = (infoBar?.cutoffTime || '15:00').trim() || '15:00';
  const cutoffMinutes = parseHhMmToMinutes(cutoffTime, 15 * 60);
  const dispatchDays = Math.max(0, Math.min(30, Number(infoBar?.dispatchDays ?? 2)));
  const holidaySet = new Set(
    [...(infoBar?.holidays || []), ...fallbackHolidays].map((d) => String(d).trim()).filter(Boolean)
  );

  const london = getLondonTimeParts(now);
  const isWorkingDay = (dow: number, iso: string) =>
    dow !== 0 && dow !== 6 && !holidaySet.has(iso);

  const todayIsWorking = isWorkingDay(london.dayOfWeek, london.isoDate);
  const beforeCutoff = london.minutesSinceMidnight < cutoffMinutes;

  // 1. Determine next eligible order cutoff working day
  let offset = todayIsWorking && beforeCutoff ? 0 : 1;
  let orderCandidate = addDaysYmd(london.year, london.month, london.day, offset);
  let orderFormatted = formatDateFromYmd(orderCandidate.year, orderCandidate.month, orderCandidate.day);

  let guard = 0;
  while (!isWorkingDay(orderFormatted.dayOfWeek, orderFormatted.isoDate) && guard < 30) {
    offset += 1;
    guard += 1;
    orderCandidate = addDaysYmd(london.year, london.month, london.day, offset);
    orderFormatted = formatDateFromYmd(orderCandidate.year, orderCandidate.month, orderCandidate.day);
  }

  // 2. Step `dispatchDays` working days after the order cutoff day
  let dispatchOffset = offset;
  let dispatchCandidate = orderCandidate;
  let dispatchFormatted = orderFormatted;
  let addedWorking = 0;
  let dGuard = 0;
  while (addedWorking < dispatchDays && dGuard < 45) {
    dispatchOffset += 1;
    dGuard += 1;
    dispatchCandidate = addDaysYmd(london.year, london.month, london.day, dispatchOffset);
    dispatchFormatted = formatDateFromYmd(
      dispatchCandidate.year,
      dispatchCandidate.month,
      dispatchCandidate.day
    );
    if (isWorkingDay(dispatchFormatted.dayOfWeek, dispatchFormatted.isoDate)) {
      addedWorking += 1;
    }
  }

  const orderShortDay = orderFormatted.displayDate.replace(/\s+[A-Za-z]{3}$/, '');
  const tpl =
    (infoBar?.template || '').trim() ||
    'Order by {cutoff} {orderDay} for dispatch {dispatchDate}';

  const text = tpl
    .replace(/\{cutoff\}/gi, cutoffTime)
    .replace(/\{orderDay\}/gi, orderShortDay)
    .replace(/\{orderDate\}/gi, orderFormatted.displayDate)
    .replace(/\{(?:dispatchDate|date)\}/gi, dispatchFormatted.displayDate);

  return {
    orderByIsoDate: orderFormatted.isoDate,
    orderByDisplayDate: orderFormatted.displayDate,
    dispatchIsoDate: dispatchFormatted.isoDate,
    dispatchDisplayDate: dispatchFormatted.displayDate,
    cutoffTime,
    text,
    expressEnabled: Boolean(infoBar?.expressBadge?.enabled),
    expressLabel: (infoBar?.expressBadge?.label || 'EXPRESS AVAILABLE').trim(),
  };
}

export interface StoreOpenStatus {
  isOpen: boolean;
  statusText: 'OPEN' | 'CLOSED';
  todayHours: string;
  londonDay: string;
}

/**
 * Evaluates whether the trade desk is currently open in Europe/London time.
 */
export function isStoreOpenLondon(
  openingHours: OpeningHourEntry[] = [],
  now: Date = new Date(),
  bankHolidays: string[] = []
): StoreOpenStatus {
  const london = getLondonTimeParts(now);
  const holidaySet = new Set(bankHolidays.map((d) => String(d).trim()));

  if (holidaySet.has(london.isoDate)) {
    return {
      isOpen: false,
      statusText: 'CLOSED',
      todayHours: 'Closed (Bank Holiday)',
      londonDay: london.weekdayName,
    };
  }

  const todayEntry = openingHours.find(
    (entry) => entry.day.toLowerCase().trim() === london.weekdayName.toLowerCase()
  );

  if (!todayEntry || todayEntry.closed) {
    return {
      isOpen: false,
      statusText: 'CLOSED',
      todayHours: 'Closed',
      londonDay: london.weekdayName,
    };
  }

  const openMinutes = parseHhMmToMinutes(todayEntry.open, 8 * 60 + 30);
  const closeMinutes = parseHhMmToMinutes(todayEntry.close, 17 * 60 + 30);
  const isOpen =
    london.minutesSinceMidnight >= openMinutes &&
    london.minutesSinceMidnight < closeMinutes;

  return {
    isOpen,
    statusText: isOpen ? 'OPEN' : 'CLOSED',
    todayHours: `${todayEntry.open} – ${todayEntry.close}`,
    londonDay: WEEKDAY_NAMES[london.dayOfWeek] || london.weekdayName,
  };
}
