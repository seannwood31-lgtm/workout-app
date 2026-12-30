// Lays a split out over a month. Pure rules, no React.
import { dateOf, emptyDay, weekOf, type Day, type State } from './logic.ts';
import { addToDay, type Split } from './plan.ts';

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
/**
 * Goes through the split in order on the chosen weekdays, from today on, and makes the other days rest days.
 * Exercises stay the same all month, because repeating them is how you see them get heavier.
 */
export const planMonth = (s: State, split: Split, dates: string[], weekdays: number[], today: string): MonthPlan => {
  const turn = split.days.filter((d) => d.moves.length), out: MonthPlan = { days: {}, workouts: [], kept: 0 };
  if (!turn.length || !weekdays.length) return out;
  const open = dates.filter((d) => d >= today);
  for (const date of open) {
    const old = s.days[date], train = weekdays.includes(weekday(date));
    if (taken(old)) { out.kept++; continue; }
    const blank = cleared(old ?? emptyDay());
    if (!train) { out.days[date] = { ...blank, rest: true, plan: true }; continue; }
    const d = turn[out.workouts.length % turn.length];
    const week = Math.round((dateOf(weekOf(date)[0]).getTime() - dateOf(weekOf(open[0])[0]).getTime()) / 604_800_000);
    const day = addToDay(s, blank, d.name || 'Workout', d.moves);
    out.days[date] = {
      ...day, plan: true,
      exercises: day.exercises.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x, b: Math.round((x.b * (1 + WEEKLY * week)) / 5) * 5 })) })),
    };
    out.workouts.push({ date, name: d.name || 'Workout' });
  }
  return out;
};

/** The planned days that can still be taken back. */
export const removable = (s: State, dates: string[], today: string) => dates.filter((d) => d >= today && untouched(s.days[d]));
export const removePlan = (s: State, dates: string[], today: string): State => ({
  ...s, days: { ...s.days, ...Object.fromEntries(removable(s, dates, today).map((d) => [d, cleared(s.days[d])])) },
});
