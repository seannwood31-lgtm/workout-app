// Builds workouts and splits for the Lifts tab. Pure rules, no React.
import { uid, type Day, type Exercise, type State } from './logic.ts';
import { findMove } from './liftList.ts';
import { needsGym, PARTS, partRating, suggestWeight, type Move, type Part, type Role } from './strength.ts';

/** One exercise in a plan. part is missing on exercises the person typed in. */
export type Planned = { name: string; sets: number; reps: number; part?: string };
/** version picks which exercises the generator uses, so the same parts can give different workouts. */
export type SplitDay = { id: string; name: string; parts: string[]; version: number; moves: Planned[] };
export type Split = { id: string; name: string; days: SplitDay[] };
/** Your level for each part, or undefined when it isn't rated. */
export type Levels = Record<string, number | undefined>;

export const partById = (id: string) => PARTS.find((p) => p.id === id);
/** Your levels, with the experience you gave in setup standing in for parts that have none yet. */
export const levelsOf = (s: State): Levels => Object.fromEntries(PARTS.map((p) => [p.id, partRating(s, p)?.level ?? s.about?.level]));
/** How someone trains, from their setup answers. */
export type Style = { place?: 'gym' | 'home' | 'none'; /** Keep workouts brief. */ short?: boolean; improve?: string[] };
export const styleOf = (s: State): Style => ({ place: s.about?.place, short: s.about?.blocker === 'time', improve: s.about?.improve });
/** The exercises someone can do where they train. */
const movesFor = (p: Part, how: Style) => (how.place === 'none' ? p.home : how.place === 'home' && p.moves.some((x) => x.role === 'main' && !needsGym(x.name)) ? p.moves.filter((x) => !needsGym(x.name)) : how.place === 'home' ? [...p.moves.filter((x) => !needsGym(x.name)), ...p.home] : p.moves);
export const tipFor = (m: Planned) =>
  (partById(m.part ?? '') ? [partById(m.part!)!] : PARTS).flatMap((p) => [...p.moves, ...p.home]).find((x) => x.name === m.name)?.tip ?? findMove(m.name)?.move.tip ?? '';
export const dose = (m: Pick<Planned, 'sets' | 'reps'>) => (m.reps === 1 ? `${m.sets} rounds` : `${m.sets} × ${m.reps}`);

/** Big muscles, trained first and given more exercises when a day has several parts. */
const BIG = ['quads', 'back', 'chest', 'hamstrings', 'glutes', 'shoulders'];
const ROLES: Role[] = ['main', 'second', 'iso'];
const bigFirst = (ids: string[]) => {
  const rank = (id: string) => (BIG.includes(id) ? BIG.indexOf(id) : BIG.length);
  return [...ids].sort((a, b) => rank(a) - rank(b));
};
const ADVANCED = 3, INTERMEDIATE = 2;
/** A day with several parts stops here, unless it has more parts than this. */
const DAY_LIMIT = 7, SHORT_LIMIT = 5;

/** How many exercises each part gets. */
const shares = (parts: string[], levels: Levels, how: Style): Record<string, number> => {
  if (parts.length === 1) return { [parts[0]]: !how.short && (levels[parts[0]] ?? 0) >= ADVANCED ? 4 : 3 };
  const n: Record<string, number> = Object.fromEntries(parts.map((p) => [p, 1]));
  let total = parts.length;
  for (const most of [2, 3])
    for (const p of bigFirst(parts))
      if (total < (how.short ? SHORT_LIMIT : DAY_LIMIT) && (most === 2 || BIG.includes(p))) { n[p] = most; total++; }
  return n;
};

const choose = (all: Move[], count: number, version: number, used: Set<string>): Move[] => {
  const out: Move[] = [];
  for (let i = 0; i < count; i++) {
    const role = ROLES[Math.min(i, 2)];
    const free = all.filter((m) => !used.has(m.name));
    const pool = free.some((m) => m.role === role) ? free.filter((m) => m.role === role) : free;
    if (!pool.length) break;
    // Each role turns at its own speed, so versions differ in more than one way.
    const pick = pool[(version + (i && Math.floor(version / 2 ** i))) % pool.length];
    out.push(pick); used.add(pick.name);
  }
  return out;
};

/**
 * A workout for these parts. The heavy compound lifts come first, then lighter ones, then single-muscle work.
 * One part gives 9 to 13 sets, near the 10 a week for each muscle that ACSM's 2026 guidelines suggest for growth.
 */
export const generate = (ids: string[], levels: Levels, version = 0, how: Style = {}): Planned[] => {
  const parts = bigFirst([...new Set(ids)].filter(partById));
  if (!parts.length) return [];
  const count = shares(parts, levels, how), used = new Set<string>(), want = (x: string) => !!how.improve?.includes(x);
  const picked = parts.map((id) => choose(movesFor(partById(id)!, how), count[id], version, used).map((m, i): Planned => ({
    name: m.name, part: id,
    // Heavier and fewer for strength, lighter and more for endurance. Holds stay as they are.
    reps: m.reps === 1 ? 1 : want('strength') && m.role === 'main' && how.place !== 'none' ? Math.min(m.reps, 5) : want('endurance') && m.role !== 'main' ? m.reps + 5 : m.reps,
    sets: (i === 0 && (levels[id] ?? 0) >= INTERMEDIATE) || (want('looks') && m.role === 'iso') ? 4 : 3,
  })));
  return [0, 1, 2, 3].flatMap((i) => picked.flatMap((list) => list[i] ?? []));
};

const names = (list: Planned[]) => list.map((m) => m.name).join('|');
/** True once the person has swapped, removed or added something. */
const edited = (d: SplitDay, levels: Levels, how: Style) => names(d.moves) !== names(generate(d.parts, levels, d.version, how));

/** Rebuilds the whole day. Exercises the person picked or typed in stay. */
export const rebuild = (d: SplitDay, levels: Levels, version = d.version, how: Style = {}): SplitDay => {
  const own = d.moves.filter((m) => !m.part);
  return { ...d, version, moves: [...generate(d.parts, levels, version, how).filter((m) => !own.some((x) => x.name === m.name)), ...own] };
};

/** Adds or drops a part. A day the person has edited keeps its other exercises as they are. */
export const togglePart = (d: SplitDay, id: string, levels: Levels, how: Style = {}): SplitDay => {
  const on = !d.parts.includes(id);
  const parts = on ? [...d.parts, id] : d.parts.filter((x) => x !== id);
  if (!edited(d, levels, how)) return rebuild({ ...d, parts }, levels, d.version, how);
  const rest = d.moves.filter((m) => m.part !== id), have = new Set(rest.map((m) => m.name));
  return { ...d, parts, moves: on ? [...rest, ...generate(parts, levels, d.version, how).filter((m) => m.part === id && !have.has(m.name))] : rest };
};

/** The next exercise for the same part that isn't in the list yet. */
export const swap = (moves: Planned[], i: number, how: Style = {}): Planned[] => {
  const old = moves[i], part = partById(old.part ?? ''), all = part ? movesFor(part, how) : [];
  const at = all.findIndex((m) => m.name === old.name);
  const next = [...all.slice(at + 1), ...all.slice(0, at)].find((m) => !moves.some((x) => x.name === m.name));
  return next ? moves.map((m, j) => (j === i ? { ...old, name: next.name, reps: next.reps } : m)) : moves;
};

export const newDay = (name: string, parts: string[], levels: Levels, version = 0, how: Style = {}): SplitDay =>
  ({ id: uid(), name, parts, version, moves: generate(parts, levels, version, how) });

const PUSH = ['chest', 'shoulders', 'triceps'], PULL = ['back', 'traps', 'biceps'], LEGS = ['quads', 'hamstrings', 'glutes', 'calves'];
const UPPER = ['chest', 'back', 'shoulders', 'biceps', 'triceps'], LOWER = ['quads', 'hamstrings', 'glutes', 'calves', 'abs'];
const FULL = ['quads', 'chest', 'back', 'hamstrings', 'shoulders', 'abs'];
export type Template = { id: string; name: string; about: string; days: [string, string[]][] };
export const TEMPLATES: Template[] = [
  { id: 'ppl', name: 'Push, pull, legs', about: '3 days, or run it twice for 6', days: [['Push', PUSH], ['Pull', PULL], ['Legs', LEGS]] },
  { id: 'ul', name: 'Upper and lower', about: '4 days, every muscle twice a week', days: [['Upper A', UPPER], ['Lower A', LOWER], ['Upper B', UPPER], ['Lower B', LOWER]] },
  { id: 'full', name: 'Full body', about: '3 days, good when you are starting out', days: [['Full body A', FULL], ['Full body B', FULL], ['Full body C', FULL]] },
  { id: 'one', name: 'One main muscle a day', about: '5 days', days: [['Chest', ['chest']], ['Back', ['back', 'traps']], ['Legs', LEGS], ['Shoulders', ['shoulders', 'abs']], ['Arms', ['biceps', 'triceps', 'forearms']]] },
];
/** Repeated days get a different version, so upper A and upper B aren't the same workout. */
export const fromTemplate = (t: Template, levels: Levels, how: Style = {}): Split => {
  const seen: Record<string, number> = {};
  return { id: uid(), name: t.name, days: t.days.map(([name, parts]) => {
    const key = parts.join(), n = seen[key] ?? 0;
    seen[key] = n + 1;
    return newDay(name, parts, levels, n, how);
  }) };
};

/** Puts a plan on a day, after anything already there. Exercises already on the day are skipped. */
export const addToDay = (s: State, day: Day, title: string, moves: Planned[]): Day => {
  const have = new Set(day.exercises.map((e) => e.name));
  const fresh = moves.filter((m) => !have.has(m.name)).map((m): Exercise => ({
    id: uid(), name: m.name, kind: 'strength',
    sets: Array.from({ length: m.sets }, () => ({ a: m.reps, b: suggestWeight(s, m), done: false })),
  }));
  return fresh.length ? { ...day, plan: undefined, rest: false, finished: false, title: day.title || title, exercises: [...day.exercises, ...fresh] } : day;
};
