// The weekly report and the year in review. Pure rules, no React.
import { addDays, averageScore, dateOf, goalScore, goalsOn, progressOf, weekOf, type State } from './logic.ts';
import { newRecords, records, weighIns, type PR } from './progress.ts';

const span = (from: string, to: string) => { const out: string[] = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };
/** Ticked strength sets and the pounds they add up to. */
const lifted = (s: State, dates: string[]) => {
  let sets = 0, pounds = 0;
  const names = new Map<string, number>();
  for (const d of dates) for (const e of s.days[d]?.exercises ?? []) {
    const done = e.sets.filter((x) => x.done);
    if (done.length) names.set(e.name, (names.get(e.name) ?? 0) + 1);
    if (e.kind === 'strength') { sets += done.length; pounds += done.reduce((n, x) => n + x.a * x.b, 0); }
  }
  return { sets, pounds: Math.round(pounds), favorite: [...names].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null };
};
const workouts = (s: State, dates: string[]) => dates.filter((d) => s.days[d]?.finished).length;
const perfect = (s: State, dates: string[]) => dates.filter((d) => goalScore(s, d).all).length;

export type Week = {
  from: string; to: string; score: number | null; before: number | null; workouts: number; perfect: number; sets: number; pounds: number;
  habits: { name: string; met: number; of: number }[]; records: PR[]; food: { days: number; calories: number; protein: number } | null; weight: number | null;
};
/** The week that holds this day, Monday to Sunday, up to today. */
export const weekReport = (s: State, day: string, today: string): Week => {
  const week = weekOf(day), dates = week.filter((d) => d <= today), last = weekOf(addDays(week[0], -1));
  const habits = new Map<string, { name: string; met: number; of: number }>();
  for (const d of dates) for (const g of goalsOn(s, d)) {
    // The same habit removed and added again counts as one.
    const h = habits.get(g.name) ?? { name: g.name, met: 0, of: 0 };
    habits.set(g.name, { ...h, of: h.of + 1, met: h.met + (progressOf(s.days[d], g) >= g.target ? 1 : 0) });
  }
  const ate = dates.filter((d) => s.food[d]?.length), sum = (k: 'calories' | 'protein') => ate.reduce((n, d) => n + s.food[d].reduce((m, f) => m + f[k], 0), 0);
  const w = weighIns(s), before = w.filter((x) => x.date < week[0]).at(-1), during = w.filter((x) => x.date >= week[0] && x.date <= week[6]);
  const start = before ?? during[0], end = during.at(-1);
  const { sets, pounds } = lifted(s, dates);
  return {
    from: week[0], to: week[6], score: averageScore(s, dates), before: averageScore(s, last), workouts: workouts(s, dates), perfect: perfect(s, dates), sets, pounds,
    habits: [...habits.values()], records: newRecords(s, week[0], week[6]),
    food: ate.length ? { days: ate.length, calories: Math.round(sum('calories') / ate.length), protein: Math.round(sum('protein') / ate.length) } : null,
    weight: start && end && start !== end ? Math.round((end.lb - start.lb) * 10) / 10 : null,
  };
};

export type Year = {
  year: number; workouts: number; perfect: number; score: number | null; streak: number; sets: number; pounds: number; favorite: string | null;
  month: string | null; records: number; scripture: number; prayer: number;
};
export const yearReview = (s: State, year: number, today: string): Year => {
  const end = `${year}-12-31`, dates = span(`${year}-01-01`, end < today ? end : today);
  let run = 0, streak = 0;
  for (const d of dates) {
    const g = goalScore(s, d);
    if (g.all) streak = Math.max(streak, ++run);
    // A rest day with nothing else to do neither adds nor breaks.
    else if (!(g.total === 0 && s.days[d]?.rest)) run = 0;
  }
  const months = new Map<string, number>();
  for (const d of dates) if (s.days[d]?.finished) months.set(d.slice(0, 7), (months.get(d.slice(0, 7)) ?? 0) + 1);
  const busiest = [...months].sort((a, b) => b[1] - a[1])[0]?.[0];
  const habit = (kind: 'scripture' | 'prayer') => dates.filter((d) => goalsOn(s, d).some((g) => g.kind === kind && progressOf(s.days[d], g) >= g.target)).length;
  return {
    year, workouts: workouts(s, dates), perfect: perfect(s, dates), score: averageScore(s, dates), streak, ...lifted(s, dates),
    month: busiest ? dateOf(`${busiest}-01`).toLocaleDateString('en-US', { month: 'long' }) : null,
    records: records(s).filter((r) => r.date?.startsWith(String(year))).length, scripture: habit('scripture'), prayer: habit('prayer'),
  };
};
