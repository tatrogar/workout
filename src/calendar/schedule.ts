export type Slot = "am" | "pm";
/** A workout plan on the calendar. date null = unscheduled (e.g. moved over from the old Up next list). */
export type Scheduled = { id: string; date: string | null; title: string; planText: string; workoutId?: string; slot?: Slot };
export type DayStatus = "done" | "missed" | "planned";

const pad = (n: number) => String(n).padStart(2, "0");
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** "YYYY-MM-DD" → a local Date at noon (noon avoids daylight-saving edge cases). */
const fromIso = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };

export function todayIso(now = new Date()): string {
  return toIso(now);
}

export function addDays(iso: string, n: number): string {
  const d = fromIso(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(iso: string): number {
  return (fromIso(iso).getDay() + 6) % 7;
}

export type WeekStart = "mon" | "sun";

/** First day of the week containing `iso`, for weeks starting Monday or Sunday. */
export function startOfWeek(iso: string, start: WeekStart = "mon"): string {
  const back = start === "sun" ? fromIso(iso).getDay() : weekdayIndex(iso);
  return addDays(iso, -back);
}

export function mondayOf(iso: string): string {
  return startOfWeek(iso, "mon");
}

/** Whole weeks covering a month (month is 0-based, like Date), starting Monday or Sunday. */
export function monthGrid(year: number, month: number, start: WeekStart = "mon"): string[][] {
  const first = toIso(new Date(year, month, 1, 12));
  const last = toIso(new Date(year, month + 1, 0, 12));
  const weeks: string[][] = [];
  for (let d = startOfWeek(first, start); d <= last; d = addDays(d, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  return weeks;
}

const WEEKDAY = /^(mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/i;
const ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** A title that starts with a weekday ("Mon · Upper", "Tuesday: run") → 0 (Mon) … 6 (Sun). */
export function weekdayOf(title: string): number | null {
  const m = title.trim().match(WEEKDAY);
  return m ? ORDER.indexOf(m[1].slice(0, 3).toLowerCase()) : null;
}

const SLOT = /^(am|pm)\b/i;

/** "Mon AM · Upper", "PM - Run" → "am" / "pm". The AM/PM must come first, or right after the weekday. */
export function slotOf(title: string): Slot | null {
  const rest = title.trim().replace(WEEKDAY, "").trimStart();
  const m = rest.match(SLOT);
  return m ? (m[1].toLowerCase() as Slot) : null;
}

/** AM first, then sessions without a slot, then PM. Stable otherwise. */
export function sortBySlot<T extends { slot?: Slot }>(xs: T[]): T[] {
  const rank = (s?: Slot) => (s === "am" ? 0 : s === "pm" ? 2 : 1);
  return [...xs].sort((a, b) => rank(a.slot) - rank(b.slot));
}

/** Entries on `date` that a new workout in `slot` would clash with: same slot, or either one has no slot. */
export function takenBy(scheduled: Scheduled[], date: string, slot: Slot | undefined): Scheduled[] {
  return scheduled.filter((x) => x.date === date && (!slot || !x.slot || x.slot === slot));
}

/** Calendar label: drop a leading weekday and AM/PM ("Mon AM · Upper" → "Upper") and shorten long names. */
export function shortTitle(title: string, max = 14): string {
  const stripped = title.trim().replace(WEEKDAY, "").replace(/^\s*(am|pm)\b/i, "").replace(/^\s*[·\-–—:|,]?\s*/, "").trim();
  const t = stripped || title.trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/**
 * Where pasted workouts go. One workout: the tapped date. Several, all titled with weekdays: each on the
 * first matching weekday on or after the tapped date. Otherwise: consecutive days from the tapped date.
 */
export function placePlans<T extends { title: string }>(plans: T[], tapped: string): (T & { date: string; slot?: Slot })[] {
  const withSlot = (p: T, date: string) => { const s = slotOf(p.title); return s ? { ...p, date, slot: s } : { ...p, date }; };
  if (plans.length === 1) return [withSlot(plans[0], tapped)];
  const days = plans.map((p) => weekdayOf(p.title));
  if (days.every((d) => d !== null)) {
    const start = weekdayIndex(tapped);
    return plans.map((p, i) => withSlot(p, addDays(tapped, (days[i]! - start + 7) % 7)));
  }
  // Consecutive days, except a PM straight after an AM shares that day.
  let day = 0;
  return plans.map((p, i) => {
    if (i > 0 && !(slotOf(plans[i - 1].title) === "am" && slotOf(p.title) === "pm")) day++;
    return withSlot(p, addDays(tapped, day));
  });
}

export function dayStatus(s: Scheduled, workouts: { id: string; finishedAt?: string }[], today: string): DayStatus {
  if (s.workoutId && workouts.some((w) => w.id === s.workoutId && w.finishedAt)) return "done";
  if (s.date && s.date < today) return "missed";
  return "planned";
}

/** Dates (local) that have at least one finished workout. */
export function loggedDates(workouts: { startedAt: string; finishedAt?: string }[]): Set<string> {
  return new Set(workouts.filter((w) => w.finishedAt).map((w) => toIso(new Date(w.startedAt))));
}
