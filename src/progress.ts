// Weight, measurements and personal records. Pure rules, no React.
import { addDays, type State } from './logic.ts';
import { LIFTS, liftByName, oneRepMax, type Best } from './strength.ts';

export const MEASURES = [
  ['chest', 'Chest'], ['waist', 'Waist'], ['hips', 'Hips'], ['arm', 'Upper arm'], ['thigh', 'Thigh'], ['calf', 'Calf'], ['neck', 'Neck'],
] as const;
export type MeasureId = (typeof MEASURES)[number][0];
/** In inches. */
export type Measures = Partial<Record<MeasureId, number>>;

/** Saves a weigh-in. The newest one also sets the weight that strength levels use. */
export const logWeight = (s: State, date: string, lb: number | null): State => {
  const weights = { ...s.weights };
  if (lb === null) delete weights[date]; else weights[date] = lb;
  const last = Object.keys(weights).sort().at(-1);
  return { ...s, weights, profile: last && s.profile && !s.profile.sample ? { ...s.profile, weightLb: weights[last] } : s.profile };
};
export const weighIns = (s: Pick<State, 'weights'>) => Object.keys(s.weights).sort().map((date) => ({ date, lb: s.weights[date] }));

/** The newest value of each measurement, and how far it is from the first one. */
export const latestMeasures = (s: Pick<State, 'measures'>) => {
  const dates = Object.keys(s.measures).sort();
  return MEASURES.flatMap(([id, name]) => {
    const all = dates.flatMap((d) => s.measures[d][id] ?? []);
    return all.length ? [{ id, name, value: all.at(-1)!, change: Math.round((all.at(-1)! - all[0]) * 10) / 10, times: all.length }] : [];
  });
};

type Done = { key: string; name: string; date: string; best: Best };
/** The best ticked set of each exercise on each day, oldest first. Names for the same lift are joined. */
const doneSets = (s: State): Done[] => Object.keys(s.days).sort().flatMap((date) => s.days[date].exercises.flatMap((e) => {
  if (e.kind !== 'strength') return [];
  const sets = e.sets.filter((x) => x.done && x.b > 0 && x.a > 0).map((x) => ({ weight: x.b, reps: x.a }));
  if (!sets.length) return [];
  const lift = liftByName(e.name);
  return [{ key: lift?.id ?? e.name.trim().toLowerCase(), name: lift?.name ?? e.name.trim(), date, best: sets.reduce((a, b) => (oneRepMax(b) > oneRepMax(a) ? b : a)) }];
}));

export type PR = { key: string; name: string; best: Best; max: number; /** Missing for a best typed in on Body. */ date?: string; /** It beat an earlier one. */ beat: boolean };
/** Your best set of every exercise, newest record first. Bests typed in on Body count too. */
export const records = (s: State): PR[] => {
  const out = new Map<string, PR>();
  for (const [id, best] of Object.entries(s.bests)) if (LIFTS[id]) out.set(id, { key: id, name: LIFTS[id].name, best, max: Math.round(oneRepMax(best)), beat: false });
  for (const d of doneSets(s)) {
    const old = out.get(d.key);
    if (!old || oneRepMax(d.best) > oneRepMax(old.best)) out.set(d.key, { key: d.key, name: d.name, best: d.best, max: Math.round(oneRepMax(d.best)), date: d.date, beat: !!old });
  }
  return [...out.values()].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.max - a.max);
};
/** Records set between these dates that beat an earlier best. */
export const newRecords = (s: State, from: string, to: string) => records(s).filter((r) => r.beat && r.date! >= from && r.date! <= to);

/** How much estimated one-rep maxes moved in the last 30 days, averaged over lifts done both before and since. */
export const strengthChange = (s: State, today: string): number | null => {
  const since = addDays(today, -29), before = new Map<string, number>(), now = new Map<string, number>();
  for (const d of doneSets(s)) {
    if (d.date > today) continue;
    const m = d.date < since ? before : now;
    m.set(d.key, Math.max(m.get(d.key) ?? 0, oneRepMax(d.best)));
  }
  const both = [...now].flatMap(([k, v]) => (before.has(k) ? [v / before.get(k)! - 1] : []));
  return both.length ? Math.round((both.reduce((a, b) => a + b, 0) / both.length) * 100) : null;
};
