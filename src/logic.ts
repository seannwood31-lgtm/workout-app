// Pure rules for days, goals and group commitments. No React in here, so it can be tested alone.
import type { Food, FoodGoals } from './food.ts';
import type { Split } from './plan.ts';
import type { Measures } from './progress.ts';
import type { About } from './onboarding.ts';
import type { Best, Profile } from './strength.ts';

export type Kind = 'strength' | 'cardio';
/** strength: a = reps, b = weight in lb. cardio: a = minutes, b = miles. */
export type SetRow = { a: number; b: number; done: boolean };
export type Exercise = { id: string; name: string; kind: Kind; sets: SetRow[] };
export type Day = {
  title: string;
  exercises: Exercise[];
  finished: boolean;
  rest: boolean;
  note: string;
  /** Set by a month plan, and dropped once the person changes the workout. */
  plan?: true;
  /** Progress on number goals, by goal id. */
  progress: Record<string, number>;
};
export type Habit = 'scripture' | 'prayer' | 'food' | 'journal';
export type Goal = {
  id: string;
  name: string;
  target: number;
  unit: string;
  step: number;
  /** The built-in goal that is met by finishing the day's workout. */
  workout?: boolean;
  /** Habits the app helps with: the reading, the prayer, the journal, and food logging, which ticks itself. */
  kind?: Habit;
  /** First and last day it counts, so changing goals never rewrites past days. */
  from: string;
  until?: string;
};
/** A day's goals as group mates see them: how many were done, out of how many, and the score. Never what they are. */
export type Marks = Record<string, [met: number, total: number, score: number]>;
/** One person's days. For a group mate, goals is empty and marks stands in for it. */
export type Log = { days: Record<string, Day>; goals: Goal[]; marks?: Marks };
export type Member = {
  id: string;
  name: string;
  /** Their profile picture, as a data URL. */
  face?: string;
  /** On the list, but not in the group yet, so there is nothing of theirs to show. */
  waiting?: boolean;
  /** Who they picked to keep them accountable. */
  partner?: string;
  /** Points won minus lost on the Degen tab this week. */
  gamble?: number;
  /** Points earned this week before they were reset to 0, which no longer count. */
  base?: number;
};
export type Commitment = {
  id: string;
  name: string;
  perWeek: number;
  /** workouts and goals fill in from your log; checkin is ticked by hand. */
  source: 'workouts' | 'goals' | 'checkin';
  /** A challenge: every day from this date, for this many days. */
  starts?: string;
  days?: number;
  /** Who added it, when that is known. Only they can drop it. */
  by?: string;
};
/** A prayer request or a win on the group's wall. taps are the people who prayed or cheered. */
export type Post = { id: string; member: string; kind: 'prayer' | 'win'; text: string; answered: boolean; at: string; taps: string[] };
/** One line in the group chat. nudged is the member it was meant for, when it was a nudge. */
export type Message = { id: string; member: string; text: string; at: string; nudged?: string; photo?: true };
export type CheckIn = { member: string; commitment: string; date: string };
export type State = {
  v: 1;
  /** Your profile picture in the preview. In the real app it is kept online. */
  face?: string;
  days: Record<string, Day>;
  goals: Goal[];
  groupName: string;
  members: Member[];
  commitments: Commitment[];
  checkIns: CheckIn[];
  /** The wall in the shared preview. Real groups keep theirs online. */
  posts?: Post[];
  /** Days whose reading was closed after reading. Kept on this phone only. */
  versesClosed?: string[];
  /** Points won minus lost on the Degen tab this week, in the preview. The real app keeps this online. */
  wager?: { week: string; net: number };
  profile: Profile | null;
  /** Best sets typed in on the Body tab, by lift id. */
  bests: Record<string, Best>;
  /** Workout splits built on the Lifts tab. Private to you. */
  splits: Split[];
  /** What you ate, by date. Private to you. */
  food: Record<string, Food[]>;
  foodGoals: FoodGoals | null;
  /** Setup answers. Missing for accounts made before there was a setup. Private to you. */
  about?: About;
  /** Journal entries, by date. Private to you. */
  journal: Record<string, string>;
  /** Prayers and thoughts, by date. Private to you. */
  prayers: Record<string, string>;
  /** Weigh-ins in lb and measurements in inches, by date. Private to you. */
  weights: Record<string, number>;
  measures: Record<string, Measures>;
};

export const ME = 'me';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const emptyDay = (): Day => ({ title: '', exercises: [], finished: false, rest: false, note: '', progress: {} });

const two = (n: number) => String(n).padStart(2, '0');
/** Local calendar date, never UTC. */
export const keyOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const dateOf = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
export const addDays = (key: string, n: number) => {
  const d = dateOf(key);
  d.setDate(d.getDate() + n);
  return keyOf(d);
};
/** The seven days, Monday first, of the week that holds this day. */
export const weekOf = (key: string) => {
  const back = (dateOf(key).getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => addDays(key, i - back));
};
/** Weeks of a month, Monday first, with null outside the month. */
export const monthGrid = (year: number, month: number): (string | null)[][] => {
  const lead = (new Date(year, month, 1, 12).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0, 12).getDate();
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= count; d++) cells.push(`${year}-${two(month + 1)}-${two(d)}`);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
};

export const goalsOn = (s: Log, date: string): Goal[] =>
  s.goals.filter(
    (g) => g.from <= date && (!g.until || date <= g.until) && !(g.workout && s.days[date]?.rest),
  );
export const progressOf = (day: Day | undefined, g: Goal) =>
  g.workout ? (day?.finished ? 1 : 0) : day?.progress[g.id] ?? 0;
export const goalScore = (s: Log, date: string) => {
  if (s.marks) { const [done, of] = s.marks[date] ?? [0, 0]; return { met: done, total: of, all: of > 0 && done === of }; }
  const goals = goalsOn(s, date);
  const met = goals.filter((g) => progressOf(s.days[date], g) >= g.target).length;
  return { met, total: goals.length, all: goals.length > 0 && met === goals.length };
};

/** The Discipline Score: how much of the day's goals is done, out of 100. null when there was nothing to do. */
export const dayScore = (s: Log, date: string): number | null => {
  if (s.marks) return s.marks[date]?.[2] ?? null;
  const goals = goalsOn(s, date);
  if (!goals.length) return null;
  return Math.floor((goals.reduce((n, g) => n + Math.min(1, progressOf(s.days[date], g) / g.target), 0) / goals.length) * 100 + 1e-9);
};
/** The average score of these days, skipping days with nothing to do. */
export const averageScore = (s: Log, dates: string[]) => {
  const all = dates.map((d) => dayScore(s, d)).filter((n): n is number => n !== null);
  return all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length) : null;
};
/** Sets every goal of this kind on this day to done or not done. */
export const markHabit = (s: State, date: string, kind: Habit, done: boolean): State => {
  const ids = goalsOn(s, date).filter((g) => g.kind === kind).map((g) => g.id), day = s.days[date] ?? emptyDay();
  return ids.length ? { ...s, days: { ...s.days, [date]: { ...day, progress: { ...day.progress, ...Object.fromEntries(ids.map((id) => [id, done ? 1 : 0])) } } } } : s;
};
/** A rough length: 3 minutes for each set with its rest, to the nearest 5. */
export const workoutMinutes = (list: Exercise[]) =>
  Math.round(list.reduce((n, e) => n + (e.kind === 'cardio' ? e.sets.reduce((m, x) => m + x.a, 0) : e.sets.length * 3), 0) / 5) * 5;

/** The daily discipline list everyone starts with. */
export const HABITS: Omit<Goal, 'id' | 'from'>[] = [
  { name: 'Read daily Scripture', target: 1, unit: '', step: 1, kind: 'scripture' },
  { name: 'Complete workout', target: 1, unit: '', step: 1, workout: true },
  { name: 'Drink water', target: 100, unit: 'oz', step: 10 },
  { name: 'Daily prayer', target: 1, unit: '', step: 1, kind: 'prayer' },
  { name: 'Log nutrition', target: 1, unit: '', step: 1, kind: 'food' },
];
export const JOURNAL: Omit<Goal, 'id' | 'from'> = { name: 'Journal', target: 1, unit: '', step: 1, kind: 'journal' };
export const sameHabit = (h: Omit<Goal, 'id' | 'from'>, g: Goal) => (h.kind ? g.kind === h.kind : h.workout ? !!g.workout : /water/i.test(g.name));
/** The ones not on someone's list right now. */
export const missingHabits = (goals: Goal[], today: string) => {
  const on = goals.filter((g) => !g.until || g.until >= today);
  return HABITS.filter((h) => !on.some((g) => sameHabit(h, g)));
};

/** Days in a row with every goal met. Today only adds to it; it can't break it until it is over. */
export const streak = (s: Log, today: string) => {
  let n = goalScore(s, today).all ? 1 : 0;
  for (let d = addDays(today, -1); ; d = addDays(d, -1)) {
    const g = goalScore(s, d);
    if (g.all) n++;
    // A rest day with no other goals has nothing to meet, so it is skipped.
    else if (g.total === 0 && s.days[d]?.rest) continue;
    else return n;
  }
};

/** What everyone in a group agreed to and did. Sample members have no log, only check-ins. */
export type Crew = { logs: Record<string, Log | undefined>; checkIns: CheckIn[] };
export const hitOn = (crew: Crew, member: string, c: Commitment, date: string): boolean => {
  const log = crew.logs[member];
  if (log && c.source === 'workouts') return !!log.days[date]?.finished;
  if (log && c.source === 'goals') return goalScore(log, date).all;
  return crew.checkIns.some((x) => x.member === member && x.commitment === c.id && x.date === date);
};

export type Pace = 'done' | 'on track' | 'at risk' | 'missed';
export const weekStanding = (crew: Crew, member: string, c: Commitment, today: string) => {
  const hits = weekOf(today).map((d) => d <= today && hitOn(crew, member, c, d));
  const count = hits.filter(Boolean).length;
  const need = c.perWeek - count;
  const i = weekOf(today).indexOf(today);
  const daysLeft = 6 - i + (hits[i] ? 0 : 1);
  const pace: Pace = need <= 0 ? 'done' : need > daysLeft ? 'missed' : need === daysLeft ? 'at risk' : 'on track';
  return { hits, count, need: Math.max(0, need), daysLeft, pace };
};

/** How someone is doing in a challenge. day is 0 before it starts and stops at its last day. */
export const challengeStanding = (crew: Crew, member: string, c: Commitment, today: string) => {
  const dates = Array.from({ length: c.days! }, (_, i) => addDays(c.starts!, i)), past = dates.filter((d) => d <= today);
  const hits = dates.map((d) => d <= today && hitOn(crew, member, c, d));
  return { hits, count: hits.filter(Boolean).length, day: past.length, over: today > dates.at(-1)! };
};
/** This week's points: the Discipline Score of each day so far, added up. */
export const weekPoints = (log: Log, today: string) => weekOf(today).filter((d) => d <= today).reduce((n, d) => n + (dayScore(log, d) ?? 0), 0);
/** Points earned this week plus what gambling added or took, highest first. People with the same points share a place. */
export const leaderboard = (crew: Crew, members: Member[], today: string) => {
  const rows = members.flatMap((m) => (crew.logs[m.id] ? [{ member: m, earned: Math.max(0, weekPoints(crew.logs[m.id]!, today) - (m.base ?? 0)), gamble: m.gamble ?? 0 }] : []))
    .map((r) => ({ ...r, points: Math.max(0, r.earned + r.gamble) })).sort((a, b) => b.points - a.points);
  return rows.map((r) => ({ ...r, place: rows.findIndex((x) => x.points === r.points) + 1 }));
};

/** Past workouts to repeat, newest first, one for each title. */
export const pastWorkouts = (s: State, before: string) => {
  const seen = new Set<string>();
  return Object.keys(s.days)
    .filter((d) => d < before && s.days[d].finished && s.days[d].title && s.days[d].exercises.length)
    .sort()
    .reverse()
    .filter((d) => !seen.has(s.days[d].title) && !!seen.add(s.days[d].title))
    .map((d) => ({ date: d, day: s.days[d] }));
};
export const copyExercises = (list: Exercise[]): Exercise[] =>
  list.map((e) => ({ ...e, id: uid(), sets: e.sets.map((x) => ({ ...x, done: false })) }));

/** Ticking the last open set finishes the workout; unticking any set reopens it. */
export const tickSet = (day: Day, exId: string, i: number): Day => {
  const exercises = day.exercises.map((e) =>
    e.id === exId ? { ...e, sets: e.sets.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) } : e,
  );
  return { ...day, exercises, finished: exercises.every((e) => e.sets.every((x) => x.done)) };
};
/** What was really done on one set: reps, or minutes for cardio. The other sets keep theirs. */
export const setAmount = (day: Day, exId: string, i: number, a: number): Day => ({
  ...day, plan: undefined,
  exercises: day.exercises.map((e) => (e.id === exId ? { ...e, sets: e.sets.map((x, j) => (j === i ? { ...x, a } : x)) } : e)),
});
export const summary = (e: Exercise) => {
  const x = e.sets[0];
  if (!x) return 'No sets yet';
  if (e.kind === 'cardio') return `${x.a} min${x.b ? `, ${x.b} mi` : ''}`;
  const reps = e.sets.some((y) => y.a !== x.a) ? `${e.sets.map((y) => y.a).join(', ')} reps` : `${e.sets.length} × ${x.a}`;
  return `${reps}${x.b ? ` at ${x.b} lb` : ''}`;
};

/** Stop a goal from today on; days before today keep it. */
export const endGoal = (goals: Goal[], id: string, today: string) =>
  goals.flatMap((g) => (g.id !== id ? [g] : g.from >= today ? [] : [{ ...g, until: addDays(today, -1) }]));
