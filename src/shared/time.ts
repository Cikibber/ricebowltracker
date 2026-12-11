// Asia/Jakarta (WIB) is a fixed UTC+7 with no DST, so plain offset math is
// exact and identical in the browser, Flutter, and Cloud Functions (UTC).
export const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Date whose UTC getters read as Jakarta wall-clock time. */
export function toJakartaWallClock(date: Date): Date {
  return new Date(date.getTime() + JAKARTA_OFFSET_MS);
}

export function startOfJakartaDay(date: Date = new Date()): Date {
  const wall = toJakartaWallClock(date).getTime();
  return new Date(wall - (wall % DAY_MS) - JAKARTA_OFFSET_MS);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** Monday 00:00 Jakarta of the week containing `date`. */
export function startOfJakartaWeek(date: Date = new Date()): Date {
  const start = startOfJakartaDay(date);
  const weekday = toJakartaWallClock(start).getUTCDay(); // 0 = Sunday
  const sinceMonday = (weekday + 6) % 7;
  return addDays(start, -sinceMonday);
}

export function startOfJakartaMonth(date: Date = new Date()): Date {
  const wall = toJakartaWallClock(date);
  return new Date(Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), 1) - JAKARTA_OFFSET_MS);
}
