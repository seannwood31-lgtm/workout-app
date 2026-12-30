// Strength levels by body part. Pure rules, no React.
import type { State } from './logic.ts';

export type Profile = { sex: 'male' | 'female'; heightIn: number; weightLb: number; sample?: boolean };
/** A best set typed in on the Body tab, by lift id. */
export type Best = { weight: number; reps: number };

export const LEVELS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'] as const;
/** What share of lifters each level beats, as Strength Level defines them. */
export const BEATS = [5, 20, 50, 80, 95];

type Lift = { id: string; name: string; also: string[]; male: number[]; female: number[] };
// One-rep max in lb for the average lifter at each level, from strengthlevel.com, read 2026-12-30.
export const LIFTS: Record<string, Lift> = Object.fromEntries(
  ([
    ['bench', 'Bench press', ['barbell bench press', 'bench', 'flat bench'], [107, 154, 212, 280, 353], [43, 72, 112, 159, 213]],
    ['press', 'Shoulder press', ['overhead press', 'military press', 'ohp'], [65, 97, 137, 185, 236], [29, 47, 72, 102, 135]],
    ['curl', 'Barbell curl', ['bicep curl', 'biceps curl', 'curl'], [42, 67, 99, 138, 180], [18, 33, 54, 80, 110]],
    ['skull', 'Lying triceps extension', ['lying tricep extension', 'skull crusher', 'skull crushers', 'skullcrusher', 'skullcrushers'], [37, 61, 92, 129, 171], [16, 28, 46, 68, 92]],
    ['wrist', 'Wrist curl', ['wrist curls'], [12, 41, 90, 158, 239], [3, 20, 53, 101, 163]],
    ['crunch', 'Cable crunch', ['cable crunches'], [51, 91, 144, 209, 283], [35, 65, 106, 158, 217]],
    ['chop', 'Cable woodchopper', ['woodchopper', 'wood chop', 'cable wood chop'], [16, 41, 80, 132, 195], [13, 27, 47, 72, 101]],
    ['shrug', 'Barbell shrug', ['shrug', 'shrugs'], [103, 178, 279, 401, 539], [40, 84, 149, 231, 326]],
    ['row', 'Barbell row', ['bent over row', 'bent-over row'], [94, 137, 192, 255, 325], [41, 66, 98, 137, 180]],
    ['pulldown', 'Lat pulldown', ['lat pull-down', 'lat pull down', 'pulldown'], [93, 132, 180, 235, 295], [52, 75, 105, 139, 176]],
    ['deadlift', 'Deadlift', ['barbell deadlift', 'conventional deadlift'], [176, 249, 340, 445, 558], [91, 139, 200, 273, 352]],
    ['backext', 'Machine back extension', ['back extension machine'], [90, 151, 232, 330, 440], [61, 102, 156, 222, 295]],
    ['thrust', 'Hip thrust', ['barbell hip thrust'], [100, 188, 309, 460, 631], [78, 140, 225, 329, 448]],
    ['squat', 'Back squat', ['squat', 'barbell squat'], [145, 209, 289, 382, 482], [71, 113, 167, 232, 303]],
    ['rdl', 'Romanian deadlift', ['rdl'], [129, 191, 270, 362, 462], [69, 105, 151, 205, 264]],
    ['adduct', 'Hip adduction', ['hip adduction machine'], [83, 141, 218, 313, 418], [51, 92, 147, 216, 293]],
    ['calf', 'Barbell calf raise', ['calf raise', 'standing calf raise'], [97, 171, 271, 395, 534], [55, 104, 173, 259, 356]],
  ] as [string, string, string[], number[], number[]][]).map(([id, name, also, male, female]) => [id, { id, name, also, male, female }]),
);

// How each level moves with body weight: fitted to Strength Level's bench table by body weight
// (men 130 to 260 lb, women 100 to 200 lb) and used for every lift.
const GROWTH = { male: [1.27, 1.1, 0.97, 0.86, 0.78], female: [1.29, 0.99, 0.8, 0.68, 0.59] };
// The body weight at which that table equals the all-lifter averages above; heights are our own typical values.
const TYPICAL = { male: { weightLb: 175, heightIn: 70 }, female: { weightLb: 147, heightIn: 65 } };

/**
 * The one-rep max each level needs for this body. Heavier people are asked for more. At the same weight,
 * taller people are asked for slightly less, in proportion to height, because strength follows the body's
 * cross-section, roughly weight / height (Ford et al. 2000, pubmed 10956351). An estimate, not a test.
 */
export const targets = (liftId: string, p: Profile) => {
  const t = TYPICAL[p.sex];
  return LIFTS[liftId][p.sex].map((lb, i) =>
    Math.round(lb * (p.weightLb / t.weightLb) ** GROWTH[p.sex][i] * (t.heightIn / p.heightIn)));
};

/** Estimated one-rep max (Epley). Past 12 reps the formula runs high, so extra reps don't add. */
export const oneRepMax = (b: Best) => (b.reps <= 1 ? b.weight : b.weight * (1 + Math.min(b.reps, 12) / 30));

const clean = (s: string) => s.trim().toLowerCase();
export const liftByName = (name: string) =>
  Object.values(LIFTS).find((l) => clean(l.name) === clean(name) || l.also.includes(clean(name)));

/** The strongest set for a lift, typed in or ticked off in a workout. */
export const bestSet = (s: State, liftId: string): Best | null => {
  const sets: Best[] = s.bests[liftId] ? [s.bests[liftId]] : [];
  for (const day of Object.values(s.days))
    for (const e of day.exercises)
      if (e.kind === 'strength' && liftByName(e.name)?.id === liftId)
        for (const x of e.sets) if (x.done && x.b > 0) sets.push({ weight: x.b, reps: x.a });
  return sets.reduce<Best | null>((a, b) => (!a || oneRepMax(b) > oneRepMax(a) ? b : a), null);
};

export type Rating = {
  best: Best;
  max: number;
  targets: number[];
  /** -1 is below Beginner, 4 is Elite. */
  level: number;
  next: number | null;
};
export const rate = (s: State, liftId: string): Rating | null => {
  const best = bestSet(s, liftId);
  if (!best || !s.profile) return null;
  const max = Math.round(oneRepMax(best)), t = targets(liftId, s.profile);
  const level = t.filter((x) => max >= x).length - 1;
  return { best, max, targets: t, level, next: t[level + 1] ?? null };
};
export const levelName = (level: number) => (level < 0 ? 'Just starting' : LEVELS[level]);

export type Move = { name: string; sets: number; reps: number; tip: string };
export type Part = { id: string; name: string; slugs: string[]; lifts: string[]; moves: Move[] };
const m = (name: string, sets: number, reps: number, tip: string): Move => ({ name, sets, reps, tip });
export const PARTS: Part[] = [
  { id: 'chest', name: 'Chest', slugs: ['chest'], lifts: ['bench'], moves: [
    m('Bench press', 4, 6, 'Shoulder blades squeezed together, bar to mid chest.'),
    m('Incline dumbbell press', 3, 10, 'Bench at about 30 degrees for the upper chest.'),
    m('Cable fly', 3, 12, 'Slight bend in the elbows, slow on the way back.')] },
  { id: 'shoulders', name: 'Shoulders', slugs: ['deltoids'], lifts: ['press'], moves: [
    m('Shoulder press', 4, 6, 'Squeeze your glutes so your lower back stays still.'),
    m('Lateral raise', 3, 15, 'Lead with the elbows and stop at shoulder height.'),
    m('Face pull', 3, 15, 'Pull to your forehead for the rear shoulder.')] },
  { id: 'biceps', name: 'Biceps', slugs: ['biceps'], lifts: ['curl'], moves: [
    m('Barbell curl', 3, 8, 'Elbows stay by your sides, no swinging.'),
    m('Incline dumbbell curl', 3, 10, 'Let the arms hang behind you for a full stretch.'),
    m('Hammer curl', 3, 12, 'Palms face each other.')] },
  { id: 'triceps', name: 'Triceps', slugs: ['triceps'], lifts: ['skull'], moves: [
    m('Lying triceps extension', 3, 10, 'Lower the bar just past your forehead.'),
    m('Close-grip bench press', 3, 8, 'Hands about shoulder width, elbows tucked.'),
    m('Triceps pushdown', 3, 12, 'Lock out fully at the bottom.')] },
  { id: 'forearms', name: 'Forearms', slugs: ['forearm'], lifts: ['wrist'], moves: [
    m('Wrist curl', 3, 12, 'Forearms flat on the bench, move only the wrists.'),
    m('Reverse curl', 3, 12, 'Palms down for the top of the forearm.'),
    m('Farmer carry', 3, 1, 'Heavy dumbbells, walk 30 to 40 steps.')] },
  { id: 'abs', name: 'Abs', slugs: ['abs'], lifts: ['crunch'], moves: [
    m('Cable crunch', 3, 12, 'Curl your ribs toward your hips.'),
    m('Hanging knee raise', 3, 12, 'Tip your hips up at the top.'),
    m('Ab wheel rollout', 3, 8, 'Only go as far as your back stays flat.')] },
  { id: 'obliques', name: 'Obliques', slugs: ['obliques'], lifts: ['chop'], moves: [
    m('Cable woodchopper', 3, 12, 'Turn through your middle, arms nearly straight.'),
    m('Pallof press', 3, 12, 'Resist the cable pulling you round.'),
    m('Side plank', 3, 1, 'Hold 30 to 45 seconds a side.')] },
  { id: 'traps', name: 'Traps', slugs: ['trapezius'], lifts: ['shrug'], moves: [
    m('Barbell shrug', 3, 10, 'Straight up, hold a second at the top.'),
    m('Rack pull', 3, 6, 'Bar from just above the knee.'),
    m('Farmer carry', 3, 1, 'Heavy dumbbells, walk 30 to 40 steps.')] },
  { id: 'back', name: 'Upper back', slugs: ['upper-back'], lifts: ['row', 'pulldown'], moves: [
    m('Pull-up', 4, 6, 'From a full hang, chest to the bar.'),
    m('Barbell row', 4, 8, 'Hinge forward, pull to your belly button.'),
    m('Lat pulldown', 3, 10, 'Drive the elbows down to your ribs.')] },
  { id: 'lowerback', name: 'Lower back', slugs: ['lower-back'], lifts: ['deadlift', 'backext'], moves: [
    m('Deadlift', 3, 5, 'Bar over mid foot, back flat, push the floor away.'),
    m('Back extension', 3, 12, 'Stop when your body is in a straight line.'),
    m('Bird dog', 3, 10, 'Slow, with your hips level.')] },
  { id: 'glutes', name: 'Glutes', slugs: ['gluteal'], lifts: ['thrust'], moves: [
    m('Hip thrust', 4, 8, 'Chin tucked, squeeze for a second at the top.'),
    m('Bulgarian split squat', 3, 10, 'Lean forward a little to hit the glutes.'),
    m('Cable kickback', 3, 15, 'Keep your hips square.')] },
  { id: 'quads', name: 'Quads', slugs: ['quadriceps'], lifts: ['squat'], moves: [
    m('Back squat', 4, 6, 'Hips at least level with the knees.'),
    m('Leg press', 3, 10, 'Feet low on the plate for more quad.'),
    m('Leg extension', 3, 12, 'Pause with the legs straight.')] },
  { id: 'hamstrings', name: 'Hamstrings', slugs: ['hamstring'], lifts: ['rdl'], moves: [
    m('Romanian deadlift', 3, 8, 'Push the hips back until you feel the stretch.'),
    m('Seated leg curl', 3, 12, 'Slow on the way up.'),
    m('Nordic curl', 3, 5, 'Lower as slowly as you can.')] },
  { id: 'inner', name: 'Inner thighs', slugs: ['adductors'], lifts: ['adduct'], moves: [
    m('Hip adduction', 3, 12, 'Hold the squeeze for a second.'),
    m('Sumo squat', 3, 10, 'Wide stance, toes turned out.'),
    m('Copenhagen plank', 3, 1, 'Hold 15 to 30 seconds a side.')] },
  { id: 'calves', name: 'Calves', slugs: ['calves', 'tibialis'], lifts: ['calf'], moves: [
    m('Barbell calf raise', 4, 10, 'Pause at the top and stretch at the bottom.'),
    m('Seated calf raise', 3, 15, 'Bent knees reach the lower calf.'),
    m('Single-leg calf raise', 3, 12, 'Stand on a step for the full range.')] },
];

/** A part is as strong as its best rated lift. */
export const partRating = (s: State, part: Part) =>
  part.lifts.map((id) => rate(s, id)).reduce<Rating | null>(
    (a, b) => (!b ? a : !a || b.level > a.level ? b : a), null);

/** A working weight for a planned set: 90% of what the best set predicts, to the nearest 5 lb. */
export const suggestWeight = (s: State, move: Move) => {
  const lift = liftByName(move.name), best = lift && bestSet(s, lift.id);
  return best ? Math.max(5, Math.round((oneRepMax(best) / (1 + move.reps / 30)) * 0.9 / 5) * 5) : 0;
};
