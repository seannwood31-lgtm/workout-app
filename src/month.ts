// Lays a split out over a month. Pure rules, no React.
import { dateOf, emptyDay, uid, weekOf, type Day, type Exercise, type State } from './logic.ts';
import { addToDay, type Planned, type Split } from './plan.ts';

/** Days to train, 0 is Monday, spread out for how many days the split has. */
export const usualDays = (n: number): number[] =>
  [[0, 2, 4], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]][Math.min(n, 7)] ?? [0, 1, 2, 3, 4, 5, 6];
/** 0 is Monday. */
export const weekday = (date: string) => (dateOf(date).getDay() + 6) % 7;

/** Put there by a month plan and not touched since, so a new plan may replace it. */
export const untouched = (d: Day | undefined) => !!d?.plan && !d.finished && !d.exercises.some((e) => e.sets.some((x) => x.done));
/** Something the person logged or planned themselves. A plan never changes these. */
const taken = (d: Day | undefined) => !!d && !untouched(d) && (d.exercises.length > 0 || d.rest || d.finished);
const cleared = (d: Day): Day => {
  const { plan: _, ...rest } = d;
  return { ...rest, title: '', exercises: [], rest: false };
};

/** Weights go up by this much each week, which small plates can follow. */
const WEEKLY = 0.025;

export type MonthPlan = { days: Record<string, Day>; workouts: { date: string; name: string }[]; kept: number };
/** One planned workout: lifts from a split or a request, and any cardio after them. */
export type Session = { name: string; moves: Planned[]; cardio?: { name: string; minutes: number }[] };
/** Fills the open days from today on. pick gives the workout for a day, or nothing for a rest day. */
const fill = (s: State, dates: string[], today: string, pick: (date: string, done: number) => Session | null | undefined): MonthPlan => {
  const out: MonthPlan = { days: {}, workouts: [], kept: 0 }, open = dates.filter((d) => d >= today);
  for (const date of open) {
    const old = s.days[date];
    if (taken(old)) { out.kept++; continue; }
    const blank = cleared(old ?? emptyDay()), x = pick(date, out.workouts.length);
    if (!x) { out.days[date] = { ...blank, rest: true, plan: true }; continue; }
    const week = Math.round((dateOf(weekOf(date)[0]).getTime() - dateOf(weekOf(open[0])[0]).getTime()) / 604_800_000);
    const day = addToDay(s, blank, x.name, x.moves);
    out.days[date] = {
      ...day, title: x.name, plan: true, rest: false, finished: false,
      exercises: [
        ...day.exercises.map((e) => ({ ...e, sets: e.sets.map((y) => ({ ...y, b: Math.round((y.b * (1 + WEEKLY * week)) / 5) * 5 })) })),
        ...(x.cardio ?? []).map((c): Exercise => ({ id: uid(), name: c.name, kind: 'cardio', sets: [{ a: c.minutes, b: 0, done: false }] })),
      ],
    };
    out.workouts.push({ date, name: x.name });
  }
  return out;
};
/**
 * Goes through the split in order on the chosen weekdays, from today on, and makes the other days rest days.
 * Exercises stay the same all month, because repeating them is how you see them get heavier.
 */
export const planMonth = (s: State, split: Split, dates: string[], weekdays: number[], today: string): MonthPlan => {
  const turn = split.days.filter((d) => d.moves.length);
  if (!turn.length || !weekdays.length) return { days: {}, workouts: [], kept: 0 };
  return fill(s, dates, today, (date, n) => { const d = turn[n % turn.length]; return weekdays.includes(weekday(date)) ? { name: d.name || 'Workout', moves: d.moves } : null; });
};
/** The same workout every Monday, every Tuesday and so on. week starts on Monday, with null for a rest day. */
export const planWeeks = (s: State, week: (Session | null)[], dates: string[], today: string): MonthPlan =>
  (week.some(Boolean) ? fill(s, dates, today, (date) => week[weekday(date)]) : { days: {}, workouts: [], kept: 0 });

/** The planned days that can still be taken back. */
export const removable = (s: State, dates: string[], today: string) => dates.filter((d) => d >= today && untouched(s.days[d]));
export const removePlan = (s: State, dates: string[], today: string): State => ({
  ...s, days: { ...s.days, ...Object.fromEntries(removable(s, dates, today).map((d) => [d, cleared(s.days[d])])) },
});
