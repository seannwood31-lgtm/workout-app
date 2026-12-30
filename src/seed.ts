import { addDays, dateOf, emptyDay, ME, uid, weekOf, type Day, type Exercise, type State } from './logic.ts';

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
  goals: [{ id: 'workout', name: 'Finish the workout', target: 1, unit: '', step: 1, workout: true, from: today }],
  groupName: 'Our group',
  members: [{ id: ME, name: 'You', color: '#1746d1' }],
  commitments: [{ id: 'c-work', name: 'Workouts', perWeek: 4, source: 'workouts' }],
  checkIns: [],
  profile: null,
  bests: {},
});

/** Five weeks of made-up history so every screen has something to show. */
export const sampleState = (today: string): State => {
  const from = addDays(today, -35);
  const s = freshState(from);
  s.goals.push(
    { id: 'g-water', name: 'Drink water', target: 8, unit: 'cups', step: 1, from },
    { id: 'g-steps', name: 'Walk', target: 8000, unit: 'steps', step: 1000, from },
  );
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
    s.days[date] = day;
  }
  s.days[today] = {
    ...emptyDay(), title: 'Push day', progress: { 'g-water': 3, 'g-steps': 5000 },
    exercises: [lift('Bench press', 4, 8, 140, 2), lift('Shoulder press', 3, 10, 85, 0), lift('Dips', 3, 12, 0, 0)],
  };
  s.days[addDays(today, 1)] = { ...emptyDay(), title: 'Easy run', exercises: [cardio('Run', 30, 3, false)] };

  s.profile = { sex: 'male', heightIn: 70, weightLb: 180, sample: true };
  s.bests = { bench: { weight: 225, reps: 1 }, curl: { weight: 115, reps: 4 }, crunch: { weight: 60, reps: 12 }, thrust: { weight: 225, reps: 8 } };

  s.groupName = 'Lift crew';
  s.members.push(
    { id: 'm1', name: 'Maya', color: '#d3222a', sample: true },
    { id: 'm2', name: 'Dre', color: '#f2b705', sample: true },
    { id: 'm3', name: 'Theo', color: '#1d1f24', sample: true },
  );
  s.commitments.push({ id: 'c-mob', name: 'Stretch 10 minutes', perWeek: 3, source: 'checkin' });
  const past = weekOf(today).filter((d) => d <= today);
  const add = (member: string, commitment: string, idx: number[]) =>
    idx.forEach((i) => past[i] && s.checkIns.push({ member, commitment, date: past[i] }));
  add('m1', 'c-work', [0, 1, 2, 4]); add('m2', 'c-work', [0]); add('m3', 'c-work', [1, 2]);
  add('m1', 'c-mob', [0, 2]); add('m2', 'c-mob', [1, 2, 3]); add(ME, 'c-mob', [0]);
  return s;
};
