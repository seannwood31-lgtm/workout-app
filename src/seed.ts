import { addDays, dateOf, emptyDay, HABITS, ME, uid, weekOf, type Day, type Exercise, type Member, type State } from './logic.ts';

const lift = (name: string, sets: number, a: number, b: number, done: number): Exercise => ({
  id: uid(), name, kind: 'strength',
  sets: Array.from({ length: sets }, (_, i) => ({ a, b, done: i < done })),
});
const cardio = (name: string, a: number, b: number, done: boolean): Exercise => ({
  id: uid(), name, kind: 'cardio', sets: [{ a, b, done }],
});

const plans: ((done: boolean) => [string, Exercise[]])[] = [
  (d) => ['Push day', [lift('Bench press', 4, 8, 135, d ? 4 : 0), lift('Shoulder press', 3, 10, 85, d ? 3 : 0), lift('Dips', 3, 12, 0, d ? 3 : 0)]],
  (d) => ['Easy run', [cardio('Run', 28, 3, d)]],
  (d) => ['Leg day', [lift('Back squat', 4, 6, 185, d ? 4 : 0), lift('Romanian deadlift', 3, 8, 135, d ? 3 : 0), lift('Calf raise', 3, 15, 90, d ? 3 : 0)]],
  (d) => ['Pull day', [lift('Deadlift', 3, 5, 225, d ? 3 : 0), lift('Pull-up', 4, 8, 0, d ? 4 : 0), lift('Barbell row', 3, 10, 95, d ? 3 : 0)]],
];

export const freshState = (today: string): State => ({
  v: 1,
  days: {},
  goals: HABITS.map((h) => ({ ...h, id: h.workout ? 'workout' : uid(), from: today })),
  groupName: 'Our group',
  members: [{ id: ME, name: 'You' }],
  commitments: [{ id: 'c-work', name: 'Workouts', perWeek: 4, source: 'workouts' }],
  checkIns: [],
  profile: null,
  bests: {},
  splits: [],
  food: {},
  foodGoals: null,
  prayers: {},
  journal: {},
  weights: {},
  measures: {},
});

/** Who the shared preview lists. Joey and Eli show nothing until they really join, rather than made-up workouts. */
export const crew = (): Member[] => [{ id: ME, name: 'Sean' }, { id: 'joey', name: 'Joey', waiting: true }, { id: 'eli', name: 'Eli', waiting: true }];
/** Swaps the made-up groupmates in an older preview save for the real list. */
export const withCrew = (s: State): State => (s.members.some((m) => m.id === 'joey') ? s : {
  ...s, members: crew(), checkIns: s.checkIns.filter((c) => c.member === ME),
});
/** Says who is holding this phone, by trading names with someone on the list. */
export const iAm = (s: State, id: string): State => {
  const me = s.members.find((m) => m.id === ME), them = s.members.find((m) => m.id === id);
  return me && them ? { ...s, members: s.members.map((m) => (m.id === ME ? { ...m, name: them.name } : m.id === id ? { ...m, name: me.name } : m)) } : s;
};

const SAMPLE_BESTS: State['bests'] = { bench: { weight: 225, reps: 1 }, curl: { weight: 115, reps: 4 }, crunch: { weight: 60, reps: 12 }, thrust: { weight: 225, reps: 8 } };
/** The person's own bests, without the example ones that come with the example height and weight. */
export const ownBests = (s: State): State['bests'] => (!s.profile?.sample ? s.bests
  : Object.fromEntries(Object.entries(s.bests).filter(([id, b]) => SAMPLE_BESTS[id]?.weight !== b.weight || SAMPLE_BESTS[id].reps !== b.reps)));

/** Example bests for the shared preview. The calendar starts empty. */
export const sampleState = (today: string): State => {
  const s = freshState(today);
  s.profile = { sex: 'male', heightIn: 70, weightLb: 180, sample: true };
  s.bests = { ...SAMPLE_BESTS };

  s.groupName = 'Lift crew';
  s.members = crew();
  s.commitments.push({ id: 'c-mob', name: 'Stretch 10 minutes', perWeek: 3, source: 'checkin' });
  return s;
};

/** The made-up five weeks that the preview used to start with, kept only so they can be recognized. */
export const oldHistory = (today: string): Record<string, Day> => {
  const days: Record<string, Day> = {};
  let plan = 0;
  for (let i = 35; i >= 1; i--) {
    const date = addDays(today, -i);
    const dow = dateOf(date).getDay();
    const day: Day = emptyDay();
    const slip = (i * 7) % 11;
    if (dow === 0 || dow === 4) day.rest = true;
    else {
      const done = slip !== 3;
      [day.title, day.exercises] = plans[plan++ % 4](done);
      day.finished = done;
    }
    day.progress = { 'g-water': slip === 5 ? 5 : 8, 'g-steps': slip === 8 ? 4000 : 8000 };
    if (slip === 0) day.note = 'Felt strong. Add weight next time.';
    days[date] = day;
  }
  days[today] = {
    ...emptyDay(), title: 'Push day', progress: { 'g-water': 3, 'g-steps': 5000 },
    exercises: [lift('Bench press', 4, 8, 140, 2), lift('Shoulder press', 3, 10, 85, 0), lift('Dips', 3, 12, 0, 0)],
  };
  days[addDays(today, 1)] = { ...emptyDay(), title: 'Easy run', exercises: [cardio('Run', 30, 3, false)] };
  return days;
};
/** Everything that matters about a day, without the random ids. */
const print = (d: Day) => JSON.stringify([d.title, d.finished, d.rest, d.note, Object.entries(d.progress).sort(), d.exercises.map((e) => [e.name, e.kind, e.sets.map((x) => [x.a, x.b, x.done])])]);
/** Takes the made-up history out of an older preview save. Any day the person changed stays. */
export const dropOldHistory = (s: State, today: string): State => {
  const first = s.goals.map((g) => g.from).sort()[0];
  if (!first) return s;
  const made = addDays(first, 35), old = oldHistory(made);
  const days = Object.fromEntries(Object.entries(s.days).filter(([d, day]) => !old[d] || print(old[d]) !== print(day)));
  if (Object.keys(days).length === Object.keys(s.days).length) return s;
  // Goals start when the person did, or the emptied days would all look missed.
  const from = [today, ...Object.keys(days)].sort()[0];
  return {
    ...s, days,
    goals: s.goals.map((g) => (g.from < from ? { ...g, from } : g)).filter((g) => !g.until || g.until >= g.from),
    checkIns: s.checkIns.filter((c) => !(c.member === ME && c.commitment === 'c-mob' && c.date === weekOf(made)[0])),
  };
};
