// Decides what to send and what to keep when this phone and the server differ. Pure, no React.
import { emptyDay, type Day, type Exercise, type Goal, type Marks, type State } from './logic.ts';
import type { Food, FoodGoals } from './food.ts';
import type { Split } from './plan.ts';
import type { Measures } from './progress.ts';
import type { About } from './onboarding.ts';
import { PARTS, type Best, type Profile, type SharedLevels } from './strength.ts';

/** Only you can read these; the group never sees them. */
export type PrivateData = {
  profile: Profile | null; bests: Record<string, Best>; notes: Record<string, string>;
  splits: Split[]; prayers: Record<string, string>; journal: Record<string, string>; about?: About;
  weights: Record<string, number>; measures: Record<string, Measures>; food: Record<string, Food[]>; foodGoals: FoodGoals | null;
};
/** Your side of the server. goals is null before the account has saved anything. */
export type Remote = { goals: Goal[] | null; days: Record<string, Day>; priv: PrivateData | null };

/** Things to send: 'goals', 'private', or 'day:2026-12-30'. */
export const changes = (a: State, b: State): string[] => {
  const out: string[] = [];
  if (a.goals !== b.goals) out.push('goals');
  let priv = a.profile !== b.profile || a.bests !== b.bests || a.splits !== b.splits
    || a.prayers !== b.prayers || a.journal !== b.journal || a.about !== b.about || a.weights !== b.weights || a.measures !== b.measures || a.food !== b.food || a.foodGoals !== b.foodGoals;
  if (a.days !== b.days)
    for (const d of new Set([...Object.keys(a.days), ...Object.keys(b.days)]))
      if (a.days[d] !== b.days[d]) {
        out.push(`day:${d}`);
        if ((a.days[d]?.note ?? '') !== (b.days[d]?.note ?? '')) priv = true;
      }
  if (priv) out.push('private');
  return out;
};

/** A day as it is saved online. The note goes with the private part, and the server drops goal progress from what the group sees. */
export const sharedDay = (d: Day): Omit<Day, 'note'> => {
  const { note: _, ...rest } = d;
  return rest;
};
export const privateData = (s: State): PrivateData => ({
  profile: s.profile, bests: s.bests, splits: s.splits, food: s.food, foodGoals: s.foodGoals, prayers: s.prayers, weights: s.weights, measures: s.measures, journal: s.journal, ...(s.about ? { about: s.about } : {}),
  notes: Object.fromEntries(Object.entries(s.days).filter(([, d]) => d.note).map(([k, d]) => [k, d.note])),
});

/** The server's copy wins, except for things changed here and not sent yet. */
export const merge = (s: State, r: Remote, unsent: Iterable<string>): State => {
  const mine = new Set(unsent);
  const notes = mine.has('private') ? null : r.priv?.notes ?? null;
  const days: Record<string, Day> = {};
  for (const d of new Set([...Object.keys(s.days), ...Object.keys(r.days), ...Object.keys(notes ?? {})])) {
    const base = mine.has(`day:${d}`) || !r.days[d] ? s.days[d] ?? emptyDay() : r.days[d];
    days[d] = { ...base, note: notes ? notes[d] ?? '' : s.days[d]?.note ?? '' };
  }
  return {
    ...s, days,
    goals: mine.has('goals') || !r.goals ? s.goals : r.goals,
    profile: mine.has('private') || !r.priv ? s.profile : r.priv.profile,
    bests: mine.has('private') || !r.priv ? s.bests : r.priv.bests,
    splits: mine.has('private') || !r.priv ? s.splits : r.priv.splits,
    food: mine.has('private') || !r.priv ? s.food : r.priv.food,
    foodGoals: mine.has('private') || !r.priv ? s.foodGoals : r.priv.foodGoals,
    prayers: mine.has('private') || !r.priv ? s.prayers : r.priv.prayers,
    journal: mine.has('private') || !r.priv ? s.journal : r.priv.journal,
    about: mine.has('private') || !r.priv ? s.about : r.priv.about,
    weights: mine.has('private') || !r.priv ? s.weights : r.priv.weights,
    measures: mine.has('private') || !r.priv ? s.measures : r.priv.measures,
  };
};

/** On first sign-in, everything already on the phone that the account doesn't have. */
export const firstUpload = (s: State, r: Remote): string[] => [
  ...(r.goals ? [] : ['goals']),
  ...(r.priv ? [] : ['private']),
  ...Object.keys(s.days).filter((d) => !r.days[d]).map((d) => `day:${d}`),
];

// Group mates' rows come from other people's phones, so their shape is checked before use.
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const str = (x: unknown, max = 80) => (typeof x === 'string' ? x.slice(0, max) : '');
const numb = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : 0);
export const readDay = (x: unknown): Day => {
  const d = obj(x);
  return {
    title: str(d.title), finished: d.finished === true, rest: d.rest === true, note: '', ...(d.plan === true ? { plan: true as const } : {}),
    progress: Object.fromEntries(Object.entries(obj(d.progress)).map(([k, v]) => [k, numb(v)])),
    exercises: list(d.exercises).slice(0, 50).map((y, i): Exercise => {
      const e = obj(y);
      return {
        id: str(e.id) || String(i), name: str(e.name) || 'Exercise', kind: e.kind === 'cardio' ? 'cardio' : 'strength',
        sets: list(e.sets).slice(0, 20).map((z) => { const q = obj(z); return { a: numb(q.a), b: numb(q.b), done: q.done === true }; }),
      };
    }),
  };
};
export const readGoals = (x: unknown): Goal[] =>
  list(x).slice(0, 200).map((y, i) => {
    const g = obj(y);
    return {
      id: str(g.id) || String(i), name: str(g.name) || 'Goal', target: numb(g.target) || 1, unit: str(g.unit, 20), step: numb(g.step) || 1,
      from: str(g.from, 10), ...(g.until ? { until: str(g.until, 10) } : {}), ...(g.workout === true ? { workout: true } : {}),
      ...(g.kind === 'scripture' || g.kind === 'prayer' || g.kind === 'food' || g.kind === 'journal' ? { kind: g.kind } : {}),
    };
  });
/** What the server says about a group mate's goals. */
export const readMarks = (x: unknown): Marks =>
  Object.fromEntries(Object.entries(obj(x)).flatMap(([d, v]) => { const [met, total, score] = list(v).map(numb); return /^\d{4}-\d\d-\d\d$/.test(d) && total > 0 ? [[d, [met ?? 0, total, score ?? 0]]] : []; })) as Marks;
/** Splits as group mates see them. Also used on your own, so the two can be compared. */
export const readSplits = (x: unknown): Split[] =>
  list(x).slice(0, 30).map((y, i) => {
    const s = obj(y);
    return {
      id: str(s.id) || String(i), name: str(s.name),
      days: list(s.days).slice(0, 14).map((z, j) => {
        const d = obj(z);
        return {
          id: str(d.id) || String(j), name: str(d.name), version: numb(d.version), parts: list(d.parts).slice(0, 20).map((p) => str(p)).filter(Boolean),
          moves: list(d.moves).slice(0, 40).map((m) => { const q = obj(m); return { name: str(q.name) || 'Exercise', sets: numb(q.sets), reps: numb(q.reps), ...(str(q.part) ? { part: str(q.part) } : {}) }; }),
        };
      }),
    };
  });
export const readLevels = (x: unknown): SharedLevels => {
  const v = obj(x), parts = obj(v.parts);
  return {
    figure: v.figure === 'female' ? 'female' : 'male',
    parts: Object.fromEntries(PARTS.flatMap((p) => { const n = parts[p.id]; return typeof n === 'number' && Number.isInteger(n) && n >= -1 && n <= 4 ? [[p.id, n]] : []; })),
  };
};
/** Accepts a whole invite link or just its code. */
export const inviteCode = (text: string): string | null => {
  const t = text.trim();
  return (t.match(/[?&]join=([0-9a-f]{12})\b/i) ?? t.match(/^([0-9a-f]{12})$/i))?.[1].toLowerCase() ?? null;
};
