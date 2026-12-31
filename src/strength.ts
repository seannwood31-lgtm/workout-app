// Strength levels by body part. Pure rules, no React.
import type { State } from './logic.ts';

export type Profile = { sex: 'male' | 'female'; heightIn: number; weightLb: number; sample?: boolean };
/** A best set typed in on the Body tab, by lift id. */
export type Best = { weight: number; reps: number };

export const LEVELS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'] as const;
/** What share of lifters each level beats, as Strength Level defines them. */
export const BEATS = [5, 20, 50, 80, 95];

type Lift = { id: string; name: string; also: string[]; male: number[]; female: number[]; /** Counted in reps at body weight, not lb. */ reps?: true };
// One-rep max in lb for the average lifter at each level, from strengthlevel.com, read 2026-12-30.
// Dumbbell lifts are the weight of one dumbbell.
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
    ['incline', 'Incline bench press', ['incline press', 'incline barbell bench press', 'incline bench'], [96, 138, 190, 251, 317], [34, 60, 95, 138, 187]],
    ['dbbench', 'Dumbbell bench press', ['dumbbell press', 'dumbbell bench', 'flat dumbbell press'], [37, 58, 85, 117, 153], [15, 28, 44, 65, 89]],
    ['dbincline', 'Incline dumbbell press', ['incline dumbbell bench press', 'dumbbell incline press', 'dumbbell incline bench press'], [41, 60, 83, 110, 140], [17, 29, 44, 62, 83]],
    ['chestpress', 'Machine chest press', ['chest press', 'chest press machine'], [75, 124, 189, 267, 354], [25, 49, 83, 125, 173]],
    ['fly', 'Cable fly', ['cable flye', 'cable crossover', 'cable chest fly'], [15, 39, 76, 126, 186], [8, 21, 41, 68, 100]],
    ['pecdeck', 'Pec deck', ['machine chest fly', 'machine fly', 'chest fly machine', 'chest fly', 'pec fly'], [81, 127, 188, 260, 339], [29, 54, 88, 130, 177]],
    ['dbpress', 'Dumbbell shoulder press', ['dumbbell overhead press', 'standing dumbbell press'], [29, 45, 67, 93, 121], [13, 22, 33, 47, 62]],
    ['seatedpress', 'Seated dumbbell press', ['seated dumbbell shoulder press'], [34, 50, 71, 95, 122], [17, 26, 37, 51, 65]],
    ['machinepress', 'Machine shoulder press', ['shoulder press machine'], [54, 100, 162, 239, 326], [18, 39, 69, 109, 155]],
    ['arnold', 'Arnold press', [], [21, 34, 52, 74, 98], [12, 19, 27, 37, 48]],
    ['lateral', 'Lateral raise', ['dumbbell lateral raise', 'side raise', 'side lateral raise', 'lat raise'], [10, 20, 35, 53, 75], [7, 12, 20, 29, 39]],
    ['facepull', 'Face pull', ['cable face pull'], [30, 59, 100, 151, 209], [24, 45, 73, 109, 150]],
    ['reversefly', 'Reverse fly', ['dumbbell reverse fly', 'rear delt fly', 'dumbbell rear delt fly'], [6, 18, 37, 62, 93], [6, 13, 22, 34, 48]],
    ['dbcurl', 'Dumbbell curl', ['dumbbell bicep curl', 'alternating dumbbell curl'], [16, 29, 46, 68, 93], [9, 16, 27, 41, 56]],
    ['inclinecurl', 'Incline dumbbell curl', ['incline curl'], [19, 28, 41, 56, 72], [11, 17, 25, 34, 44]],
    ['hammer', 'Hammer curl', ['dumbbell hammer curl'], [20, 33, 50, 71, 94], [11, 18, 27, 39, 52]],
    ['ezcurl', 'EZ-bar curl', ['ez curl'], [49, 72, 100, 132, 168], [25, 40, 59, 82, 107]],
    ['preacher', 'Preacher curl', [], [40, 64, 96, 133, 174], [19, 35, 55, 81, 109]],
    ['cablecurl', 'Cable curl', ['cable bicep curl'], [38, 67, 108, 157, 214], [17, 33, 56, 85, 118]],
    ['closegrip', 'Close-grip bench press', ['close grip bench'], [108, 152, 206, 268, 336], [47, 75, 111, 154, 202]],
    ['pushdown', 'Triceps pushdown', ['tricep push down', 'cable pushdown', 'pushdown'], [41, 74, 119, 174, 236], [20, 39, 66, 99, 137]],
    ['rope', 'Rope pushdown', ['tricep rope pushdown', 'rope tricep pushdown'], [33, 60, 98, 144, 196], [18, 34, 55, 82, 112]],
    ['overhead', 'Overhead cable extension', ['cable overhead tricep extension', 'overhead cable tricep extension'], [26, 52, 90, 137, 191], [13, 27, 48, 74, 104]],
    ['dbwrist', 'Dumbbell wrist curl', [], [14, 31, 56, 88, 126], [7, 17, 34, 55, 81]],
    ['zottman', 'Zottman curl', [], [9, 21, 39, 62, 89], [10, 16, 23, 32, 41]],
    ['sidebend', 'Dumbbell side bend', ['side bend'], [18, 42, 77, 122, 176], [16, 28, 45, 66, 90]],
    ['dbshrug', 'Dumbbell shrug', [], [31, 58, 93, 138, 188], [15, 31, 55, 85, 120]],
    ['rackpull', 'Rack pull', [], [211, 305, 422, 558, 705], [122, 181, 255, 342, 437]],
    ['trapbar', 'Trap-bar deadlift', ['hex bar deadlift'], [200, 275, 366, 471, 583], [110, 157, 217, 285, 359]],
    ['cablerow', 'Seated cable row', ['cable row', 'seated row'], [91, 133, 186, 246, 313], [47, 73, 105, 143, 185]],
    ['dbrow', 'Dumbbell row', ['one arm dumbbell row', 'single arm dumbbell row'], [36, 60, 91, 129, 171], [20, 32, 48, 67, 88]],
    ['tbar', 'T-bar row', [], [74, 119, 177, 248, 327], [34, 61, 98, 143, 194]],
    ['straightarm', 'Straight-arm pulldown', [], [39, 71, 115, 170, 231], [25, 43, 68, 98, 132]],
    ['goodmorning', 'Good morning', [], [60, 115, 190, 284, 392], [36, 64, 102, 149, 202]],
    ['bulgarian', 'Bulgarian split squat', ['dumbbell bulgarian split squat'], [25, 43, 69, 101, 136], [15, 28, 45, 66, 91]],
    ['lunge', 'Walking lunge', ['dumbbell lunge', 'dumbbell walking lunge'], [18, 37, 63, 96, 134], [12, 24, 41, 62, 86]],
    ['sumo', 'Sumo deadlift', [], [198, 275, 370, 478, 594], [105, 152, 209, 275, 347]],
    ['abduct', 'Hip abduction', ['hip abduction machine'], [76, 130, 203, 292, 392], [59, 101, 157, 224, 300]],
    ['legpress', 'Leg press', ['sled leg press'], [211, 337, 500, 696, 913], [115, 207, 333, 489, 665]],
    ['legext', 'Leg extension', ['machine leg extension'], [94, 149, 219, 303, 395], [50, 86, 135, 195, 262]],
    ['frontsquat', 'Front squat', ['barbell front squat'], [120, 170, 231, 303, 380], [69, 100, 138, 182, 230]],
    ['hack', 'Hack squat', ['hack squat machine'], [129, 217, 335, 478, 637], [57, 117, 203, 313, 440]],
    ['goblet', 'Goblet squat', [], [31, 55, 88, 129, 174], [23, 38, 58, 83, 110]],
    ['seatedcurl', 'Seated leg curl', ['leg curl', 'hamstring curl'], [77, 121, 176, 243, 316], [43, 71, 108, 152, 202]],
    ['lyingcurl', 'Lying leg curl', [], [58, 94, 140, 195, 257], [33, 55, 83, 116, 154]],
    ['stiffleg', 'Stiff-leg deadlift', ['stiff legged deadlift', 'straight leg deadlift'], [134, 200, 284, 382, 490], [65, 104, 154, 214, 281]],
    ['dbrdl', 'Dumbbell Romanian deadlift', ['dumbbell rdl'], [36, 60, 92, 130, 173], [23, 39, 61, 87, 117]],
    ['seatedcalf', 'Seated calf raise', [], [61, 119, 200, 302, 418], [33, 78, 146, 235, 339]],
    ['presscalf', 'Leg press calf raise', ['calf press'], [157, 275, 434, 629, 848], [91, 177, 296, 447, 619]],
    ['machinecalf', 'Machine calf raise', ['calf raise machine', 'standing machine calf raise'], [95, 181, 302, 453, 625], [49, 108, 195, 308, 440]],
    ['dbcalf', 'Dumbbell calf raise', [], [16, 40, 75, 122, 178], [12, 26, 48, 77, 110]],
  ] as [string, string, string[], number[], number[]][]).map(([id, name, also, male, female]) => [id, { id, name, also, male, female }]),
);
// The same, in reps with no added weight. "Under 1" on their site is 0.5 here, or 1 where the next level is also under 1.
const BODYWEIGHT: [string, string, string[], number[], number[]][] = [
  ['pushup', 'Push-up', ['press up'], [5, 19, 39, 62, 87], [0.5, 7, 18, 31, 47]],
  ['dips', 'Dips', ['chest dip', 'tricep dip', 'weighted dip', 'bodyweight dip'], [3, 10, 20, 31, 43], [0.5, 1, 9, 18, 29]],
  ['pullup', 'Pull-up', ['weighted pull up', 'pullup'], [0.5, 7, 13, 21, 30], [0.5, 1, 6, 12, 19]],
  ['chinup', 'Chin-up', ['weighted chin up', 'chinup'], [1, 7, 13, 21, 30], [0.5, 1, 6, 11, 17]],
  ['situp', 'Sit-up', ['situp'], [5, 25, 54, 90, 133], [0.5, 15, 41, 76, 117]],
];
for (const [id, name, also, male, female] of BODYWEIGHT) LIFTS[id] = { id, name, also, male, female, reps: true };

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
  // Body weight is already the load in these.
  if (LIFTS[liftId].reps) return LIFTS[liftId][p.sex];
  const t = TYPICAL[p.sex];
  return LIFTS[liftId][p.sex].map((lb, i) =>
    Math.round(lb * (p.weightLb / t.weightLb) ** GROWTH[p.sex][i] * (t.heightIn / p.heightIn)));
};

/** Estimated one-rep max (Epley). Past 12 reps the formula runs high, so extra reps don't add. */
export const oneRepMax = (b: Best) => (b.reps <= 1 ? b.weight : b.weight * (1 + Math.min(b.reps, 12) / 30));

/** Spelling, plurals and gym shorthand shouldn't matter: "DB Bicep Curls" is a dumbbell biceps curl. */
const SHORT: Record<string, string> = { db: 'dumbbell', bb: 'barbell' };
const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
  .map((w) => SHORT[w] ?? (/[^s]s$/.test(w) ? w.slice(0, -1) : w)).join(' ');
const BY_NAME = new Map(Object.values(LIFTS).flatMap((l) => [l.name, ...l.also].map((n) => [clean(n), l] as const)));
const SEEN = new Map<string, Lift | undefined>();
export const liftByName = (name: string) => {
  if (!SEEN.has(name)) SEEN.set(name, BY_NAME.get(clean(name)));
  return SEEN.get(name);
};

/** Every ticked set of a lift, by day, oldest first. */
const liftDays = (s: State, liftId: string) => Object.keys(s.days).sort().flatMap((date) => {
  const sets = s.days[date].exercises.flatMap((e) => (e.kind === 'strength' && liftByName(e.name)?.id === liftId
    ? e.sets.flatMap((x) => (x.done && x.a > 0 && (x.b > 0 || LIFTS[liftId].reps) ? [{ weight: x.b, reps: x.a }] : [])) : []));
  return sets.length ? [{ date, sets }] : [];
});
const strongest = (sets: Best[], by: (b: Best) => number) => sets.reduce<Best | null>((a, b) => (!a || by(b) > by(a) ? b : a), null);

/** The strongest set for a lift, typed in or ticked off in a workout. */
export const bestSet = (s: State, liftId: string): Best | null =>
  strongest([...(s.bests[liftId] ? [s.bests[liftId]] : []), ...liftDays(s, liftId).flatMap((d) => d.sets)], oneRepMax);

/** How good a set is: estimated one-rep max, or for body weight moves the reps it equals with no added weight. */
const worth = (liftId: string, bodyLb: number) => (b: Best) =>
  (LIFTS[liftId].reps ? (b.weight > 0 ? 30 * (((bodyLb + b.weight) / bodyLb) * (1 + b.reps / 30) - 1) : b.reps) : oneRepMax(b));

/** Only this many days before the last time you did a lift count toward its level. */
const RECENT_DAYS = 90;
/** A level uses your best few workouts, so one great day or one light day doesn't decide it. */
const WORKOUTS = 3;
const daysApart = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

export type Rating = {
  best: Best;
  /** Estimated strength: lb for one rep, or reps at body weight. */
  max: number;
  targets: number[];
  /** Level with a fraction for how far along it is. -1 is nothing, 4 is Elite. */
  score: number;
  /** -1 is below Beginner, 4 is Elite. */
  level: number;
  next: number | null;
  /** Workouts it is based on. 0 means a set typed in on Body. */
  workouts: number;
};
const scoreOf = (v: number, t: number[]) => {
  if (v < t[0]) return -1 + v / t[0];
  const i = t.filter((x) => v >= x).length - 1;
  return i >= t.length - 1 ? t.length - 1 : i + (v - t[i]) / (t[i + 1] - t[i]);
};
/**
 * The level of one lift, from the best set of each recent workout. A typed-in best fills in
 * until there are enough workouts to go by.
 */
export const rate = (s: State, liftId: string): Rating | null => {
  if (!s.profile) return null;
  const by = worth(liftId, s.profile.weightLb), days = liftDays(s, liftId), last = days.at(-1)?.date;
  const tops = days.filter((d) => daysApart(d.date, last!) < RECENT_DAYS).map((d) => strongest(d.sets, by)!).sort((a, b) => by(b) - by(a)).slice(0, WORKOUTS);
  const workouts = tops.length, typed = s.bests[liftId];
  if (typed && workouts < WORKOUTS) tops.push(typed);
  const best = strongest(tops, by);
  if (!best) return null;
  const max = Math.round(tops.reduce((n, b) => n + by(b), 0) / tops.length), t = targets(liftId, s.profile), score = scoreOf(max, t);
  const level = Math.floor(score);
  return { best, max, targets: t, score, level, next: t[level + 1] ?? null, workouts };
};
export const levelName = (level: number) => (level < 0 ? 'Just starting' : LEVELS[level]);

/** main: heavy compound lift. second: lighter compound. iso: one muscle at a time. */
export type Role = 'main' | 'second' | 'iso';
/** reps 1 means a timed hold or a carry, counted in rounds. */
export type Move = { name: string; sets: number; reps: number; tip: string; role: Role };
/** lifts are the ones that count toward the part's level. */
export type Part = { id: string; name: string; slugs: string[]; lifts: string[]; moves: Move[]; /** For training at home with no equipment. */ home: Move[] };
const m = (role: Role, name: string, sets: number, reps: number, tip: string): Move => ({ name, sets, reps, tip, role });
// The first three of each part are the ones the Body tab shows. The Lifts tab builds workouts from all of them.
const BASE: Omit<Part, 'home'>[] = [
  { id: 'chest', name: 'Chest', slugs: ['chest'], lifts: ['bench', 'incline', 'dbbench', 'dbincline', 'chestpress', 'dips', 'pushup', 'fly', 'pecdeck'], moves: [
    m('main', 'Bench press', 4, 6, 'Shoulder blades squeezed together, bar to mid chest.'),
    m('second', 'Incline dumbbell press', 3, 10, 'Bench at about 30 degrees for the upper chest.'),
    m('iso', 'Cable fly', 3, 12, 'Slight bend in the elbows, slow on the way back.'),
    m('main', 'Dumbbell bench press', 4, 8, 'Lower until your hands are level with your chest.'),
    m('second', 'Dips', 3, 8, 'Lean forward to keep it on the chest.'),
    m('iso', 'Pec deck', 3, 12, 'Pause when your hands meet.')] },
  { id: 'shoulders', name: 'Shoulders', slugs: ['deltoids'], lifts: ['press', 'seatedpress', 'dbpress', 'machinepress', 'arnold', 'lateral', 'facepull', 'reversefly'], moves: [
    m('main', 'Shoulder press', 4, 6, 'Squeeze your glutes so your lower back stays still.'),
    m('iso', 'Lateral raise', 3, 15, 'Lead with the elbows and stop at shoulder height.'),
    m('iso', 'Face pull', 3, 15, 'Pull to your forehead for the rear shoulder.'),
    m('main', 'Seated dumbbell press', 4, 8, 'Lower to ear height, wrists over elbows.'),
    m('second', 'Arnold press', 3, 10, 'Start palms facing you and turn as you press.'),
    m('second', 'Upright row', 3, 12, 'Wide grip, elbows no higher than your shoulders.'),
    m('iso', 'Reverse fly', 3, 15, 'Hinge forward, lead with the elbows.')] },
  { id: 'biceps', name: 'Biceps', slugs: ['biceps'], lifts: ['curl', 'ezcurl', 'dbcurl', 'inclinecurl', 'preacher', 'hammer', 'cablecurl'], moves: [
    m('main', 'Barbell curl', 3, 8, 'Elbows stay by your sides, no swinging.'),
    m('second', 'Incline dumbbell curl', 3, 10, 'Let the arms hang behind you for a full stretch.'),
    m('iso', 'Hammer curl', 3, 12, 'Palms face each other.'),
    m('main', 'EZ-bar curl', 3, 8, 'Easier on the wrists than a straight bar.'),
    m('second', 'Preacher curl', 3, 10, 'Keep your upper arms on the pad.'),
    m('iso', 'Cable curl', 3, 12, 'Constant pull, no rest at the bottom.')] },
  { id: 'triceps', name: 'Triceps', slugs: ['triceps'], lifts: ['skull', 'closegrip', 'dips', 'pushdown', 'rope', 'overhead'], moves: [
    m('second', 'Lying triceps extension', 3, 10, 'Lower the bar just past your forehead.'),
    m('main', 'Close-grip bench press', 3, 8, 'Hands about shoulder width, elbows tucked.'),
    m('iso', 'Triceps pushdown', 3, 12, 'Lock out fully at the bottom.'),
    m('main', 'Triceps dips', 3, 8, 'Stay upright, elbows close to your body.'),
    m('second', 'Overhead cable extension', 3, 12, 'Elbows by your ears for a full stretch.'),
    m('iso', 'Cable kickback for triceps', 3, 15, 'Upper arm still, straighten fully.')] },
  { id: 'forearms', name: 'Forearms', slugs: ['forearm'], lifts: ['wrist', 'dbwrist', 'zottman'], moves: [
    m('main', 'Wrist curl', 3, 12, 'Forearms flat on the bench, move only the wrists.'),
    m('second', 'Reverse curl', 3, 12, 'Palms down for the top of the forearm.'),
    m('iso', 'Farmer carry', 3, 1, 'Heavy dumbbells, walk 30 to 40 steps.'),
    m('main', 'Dumbbell wrist curl', 3, 12, 'Let the weight roll to your fingertips.'),
    m('second', 'Zottman curl', 3, 10, 'Palms up on the way up, palms down on the way down.'),
    m('iso', 'Dead hang', 3, 1, 'Hang from a bar for 30 to 45 seconds.')] },
  { id: 'abs', name: 'Abs', slugs: ['abs'], lifts: ['crunch', 'situp'], moves: [
    m('main', 'Cable crunch', 3, 12, 'Curl your ribs toward your hips.'),
    m('second', 'Hanging knee raise', 3, 12, 'Tip your hips up at the top.'),
    m('iso', 'Ab wheel rollout', 3, 8, 'Only go as far as your back stays flat.'),
    m('main', 'Weighted sit-up', 3, 10, 'Hold a plate on your chest.'),
    m('second', 'Lying leg raise', 3, 12, 'Keep your lower back on the floor.'),
    m('iso', 'Plank', 3, 1, 'Hold 30 to 60 seconds, ribs down.')] },
  { id: 'obliques', name: 'Obliques', slugs: ['obliques'], lifts: ['chop', 'sidebend'], moves: [
    m('main', 'Cable woodchopper', 3, 12, 'Turn through your middle, arms nearly straight.'),
    m('second', 'Pallof press', 3, 12, 'Resist the cable pulling you round.'),
    m('iso', 'Side plank', 3, 1, 'Hold 30 to 45 seconds a side.'),
    m('main', 'Dumbbell side bend', 3, 12, 'One dumbbell, straight down your side.'),
    m('second', 'Russian twist', 3, 15, 'Turn your chest, not just your arms.'),
    m('iso', 'Suitcase carry', 3, 1, 'One heavy dumbbell, stay upright for 30 steps.')] },
  { id: 'traps', name: 'Traps', slugs: ['trapezius'], lifts: ['shrug', 'dbshrug', 'rackpull', 'trapbar'], moves: [
    m('main', 'Barbell shrug', 3, 10, 'Straight up, hold a second at the top.'),
    m('main', 'Rack pull', 3, 6, 'Bar from just above the knee.'),
    m('iso', 'Farmer carry', 3, 1, 'Heavy dumbbells, walk 30 to 40 steps.'),
    m('main', 'Dumbbell shrug', 3, 12, 'Let the shoulders drop fully between reps.'),
    m('second', 'Trap-bar deadlift', 3, 6, 'Stand tall at the top, shoulders back.'),
    m('iso', 'Prone Y raise', 3, 12, 'Chest on an incline bench, thumbs up.')] },
  { id: 'back', name: 'Upper back', slugs: ['upper-back'], lifts: ['row', 'pulldown', 'pullup', 'chinup', 'cablerow', 'dbrow', 'tbar', 'straightarm'], moves: [
    m('main', 'Pull-up', 4, 6, 'From a full hang, chest to the bar.'),
    m('main', 'Barbell row', 4, 8, 'Hinge forward, pull to your belly button.'),
    m('second', 'Lat pulldown', 3, 10, 'Drive the elbows down to your ribs.'),
    m('second', 'Seated cable row', 3, 10, 'Chest tall, squeeze the shoulder blades.'),
    m('second', 'Dumbbell row', 3, 10, 'One hand on the bench, pull to your hip.'),
    m('iso', 'Straight-arm pulldown', 3, 12, 'Arms nearly straight, pull to your thighs.'),
    m('iso', 'Rear-delt row', 3, 12, 'Elbows wide, pull to your chest.')] },
  { id: 'lowerback', name: 'Lower back', slugs: ['lower-back'], lifts: ['deadlift', 'backext', 'rackpull', 'goodmorning'], moves: [
    m('main', 'Deadlift', 3, 5, 'Bar over mid foot, back flat, push the floor away.'),
    m('second', 'Back extension', 3, 12, 'Stop when your body is in a straight line.'),
    m('iso', 'Bird dog', 3, 10, 'Lift the opposite arm and leg, slowly, with your hips level.'),
    m('main', 'Rack pull', 3, 6, 'Bar from just below the knee.'),
    m('second', 'Good morning', 3, 10, 'Light bar, soft knees, push the hips back.'),
    m('iso', 'Superman hold', 3, 1, 'Hold 20 to 30 seconds.')] },
  { id: 'glutes', name: 'Glutes', slugs: ['gluteal'], lifts: ['thrust', 'sumo', 'bulgarian', 'lunge', 'abduct'], moves: [
    m('main', 'Hip thrust', 4, 8, 'Chin tucked, squeeze for a second at the top.'),
    m('second', 'Bulgarian split squat', 3, 10, 'Lean forward a little to hit the glutes.'),
    m('iso', 'Cable kickback', 3, 15, 'Keep your hips square.'),
    m('main', 'Sumo deadlift', 4, 6, 'Wide stance, knees out, chest up.'),
    m('second', 'Walking lunge', 3, 10, 'Long steps, push through the front heel.'),
    m('iso', 'Hip abduction', 3, 15, 'Lean forward slightly and pause at the widest point.')] },
  { id: 'quads', name: 'Quads', slugs: ['quadriceps'], lifts: ['squat', 'frontsquat', 'legpress', 'hack', 'goblet', 'legext'], moves: [
    m('main', 'Back squat', 4, 6, 'Hips at least level with the knees.'),
    m('second', 'Leg press', 3, 10, 'Feet low on the plate for more quad.'),
    m('iso', 'Leg extension', 3, 12, 'Pause with the legs straight.'),
    m('main', 'Front squat', 4, 6, 'Elbows high, stay upright.'),
    m('second', 'Hack squat', 3, 10, 'Go as deep as you can with your heels down.'),
    m('iso', 'Sissy squat', 3, 10, 'Hold on to something and lean back.')] },
  { id: 'hamstrings', name: 'Hamstrings', slugs: ['hamstring'], lifts: ['rdl', 'stiffleg', 'dbrdl', 'seatedcurl', 'lyingcurl'], moves: [
    m('main', 'Romanian deadlift', 3, 8, 'Push the hips back until you feel the stretch.'),
    m('iso', 'Seated leg curl', 3, 12, 'Slow on the way up.'),
    m('second', 'Nordic curl', 3, 5, 'Lower as slowly as you can.'),
    m('main', 'Stiff-leg deadlift', 3, 8, 'Legs nearly straight, back flat.'),
    m('second', 'Glute-ham raise', 3, 8, 'Straight line from knees to shoulders.'),
    m('iso', 'Lying leg curl', 3, 12, 'Hips stay on the pad.')] },
  { id: 'inner', name: 'Inner thighs', slugs: ['adductors'], lifts: ['adduct'], moves: [
    m('main', 'Hip adduction', 3, 12, 'Hold the squeeze for a second.'),
    m('second', 'Sumo squat', 3, 10, 'Wide stance, toes turned out.'),
    m('iso', 'Copenhagen plank', 3, 1, 'Hold 15 to 30 seconds a side.'),
    m('main', 'Cable hip adduction', 3, 12, 'Hold on to something and move only the leg.'),
    m('second', 'Side lunge', 3, 10, 'Sit back into one hip, other leg straight.'),
    m('iso', 'Ball squeeze', 3, 1, 'Squeeze between your knees for 30 seconds.')] },
  { id: 'calves', name: 'Calves', slugs: ['calves', 'tibialis'], lifts: ['calf', 'machinecalf', 'presscalf', 'seatedcalf', 'dbcalf'], moves: [
    m('main', 'Barbell calf raise', 4, 10, 'Pause at the top and stretch at the bottom.'),
    m('second', 'Seated calf raise', 3, 15, 'Bent knees reach the lower calf.'),
    m('iso', 'Single-leg calf raise', 3, 12, 'Stand on a step for the full range.'),
    m('main', 'Leg press calf raise', 4, 12, 'Only the balls of your feet on the plate.'),
    m('second', 'Donkey calf raise', 3, 15, 'Hips bent, full stretch at the bottom.'),
    m('iso', 'Tibialis raise', 3, 15, 'Back to a wall, lift your toes for the shin.')] },
];

// Nothing but a floor, a wall, a chair, a towel and a loaded backpack.
const HOME: Record<string, Move[]> = {
  chest: [m('main', 'Push-up', 3, 12, 'Body in one straight line, chest close to the floor.'), m('main', 'Decline push-up', 3, 10, 'Feet on a chair for the upper chest.'),
    m('second', 'Wide push-up', 3, 12, 'Hands wider than your shoulders.'), m('iso', 'Slow push-up', 3, 8, 'Take four seconds on the way down.')],
  shoulders: [m('main', 'Pike push-up', 3, 8, 'Hips high, lower the top of your head toward the floor.'), m('main', 'Backpack press', 3, 10, 'Press a loaded backpack straight overhead.'),
    m('second', 'Shoulder tap', 3, 20, 'In a push-up position, tap each shoulder without rocking.'), m('iso', 'Backpack front raise', 3, 12, 'Lift it to shoulder height with straight arms.')],
  biceps: [m('main', 'Backpack curl', 3, 12, 'Hold a loaded backpack by its sides, elbows still.'), m('second', 'Towel curl', 3, 10, 'Loop a towel under one foot and pull against your own leg.'),
    m('iso', 'Backpack hammer curl', 3, 12, 'Hold the top handle with your palm facing in.')],
  triceps: [m('main', 'Diamond push-up', 3, 8, 'Hands together under your chest.'), m('second', 'Chair dip', 3, 10, 'Hands on a sturdy chair against a wall, elbows back.'),
    m('iso', 'Floor triceps extension', 3, 10, 'From your forearms, straighten your arms to a plank.')],
  forearms: [m('main', 'Backpack wrist curl', 3, 15, 'Forearms on your thighs, move only the wrists.'), m('second', 'Towel wring', 3, 1, 'Twist a rolled towel as hard as you can for 30 seconds.'),
    m('iso', 'Fingertip plank', 3, 1, 'Hold a plank on your fingertips for 15 to 30 seconds.')],
  abs: [m('main', 'Lying leg raise', 3, 12, 'Keep your lower back on the floor.'), m('main', 'Bicycle crunch', 3, 20, 'Slow, elbow toward the opposite knee.'),
    m('second', 'Sit-up', 3, 15, 'Curl up, then lower with control.'), m('iso', 'Plank', 3, 1, 'Hold 30 to 60 seconds, ribs down.')],
  obliques: [m('main', 'Side plank dip', 3, 12, 'From a side plank, lower your hip and lift it back up.'), m('second', 'Russian twist', 3, 15, 'Turn your chest, not just your arms.'),
    m('iso', 'Side plank', 3, 1, 'Hold 30 to 45 seconds a side.')],
  traps: [m('main', 'Backpack shrug', 3, 15, 'Straight up, hold a second at the top.'), m('second', 'Floor Y raise', 3, 12, 'Face down, arms in a Y, thumbs up.'),
    m('iso', 'Wall slide', 3, 12, 'Back and arms on a wall, slide your hands up.')],
  back: [m('main', 'Backpack row', 3, 12, 'Hinge forward and pull it to your belly button.'), m('main', 'One-arm backpack row', 3, 10, 'One hand on a chair, pull to your hip.'),
    m('second', 'Superman pull', 3, 12, 'Face down, chest up, pull your elbows to your ribs.'), m('iso', 'Reverse snow angel', 3, 12, 'Face down, sweep your arms from overhead to your hips.')],
  lowerback: [m('main', 'Backpack good morning', 3, 12, 'Hug the backpack, soft knees, push the hips back.'), m('second', 'Superman hold', 3, 1, 'Hold 20 to 30 seconds.'),
    m('iso', 'Bird dog', 3, 10, 'Lift the opposite arm and leg, slowly, with your hips level.')],
  glutes: [m('main', 'Single-leg glute bridge', 3, 12, 'Push through your heel, hips level.'), m('main', 'Backpack hip thrust', 3, 15, 'Shoulders on a couch, backpack on your hips.'),
    m('second', 'Reverse lunge', 3, 12, 'Step back and push through the front heel.'), m('iso', 'Donkey kick', 3, 15, 'On all fours, push one heel toward the ceiling.')],
  quads: [m('main', 'Backpack squat', 3, 15, 'Wear the backpack on your front, chest up.'), m('main', 'Split squat', 3, 12, 'Back foot on a chair if you want it harder.'),
    m('second', 'Step-up', 3, 12, 'Use a sturdy step and push through the whole foot.'), m('iso', 'Wall sit', 3, 1, 'Hold 30 to 60 seconds with your thighs level.')],
  hamstrings: [m('main', 'Single-leg deadlift', 3, 10, 'Hinge over one leg with a flat back.'), m('second', 'Sliding leg curl', 3, 10, 'Heels on a towel, slide them in and out with your hips up.'),
    m('iso', 'Long-leg bridge', 3, 12, 'Glute bridge with your feet further away.')],
  inner: [m('main', 'Wide squat', 3, 15, 'Wide stance, toes turned out.'), m('second', 'Side lunge', 3, 10, 'Sit back into one hip, other leg straight.'),
    m('iso', 'Copenhagen plank', 3, 1, 'Top foot on a chair. Hold 15 to 30 seconds a side.')],
  calves: [m('main', 'Single-leg calf raise', 3, 15, 'Stand on a step for the full range.'), m('second', 'Two-leg calf raise', 3, 25, 'Pause at the top.'),
    m('iso', 'Tibialis raise', 3, 15, 'Back to a wall, lift your toes for the shin.')],
};
export const PARTS: Part[] = BASE.map((p) => ({ ...p, home: HOME[p.id] }));

/** Needs a machine or a cable station, so it is out of reach in a home gym. */
export const needsGym = (name: string) => /cable|machine|pec deck|leg press|hack squat|pulldown|pushdown|face pull|pallof|leg curl|leg extension|hip a[bd]duction|^back extension|glute-ham|seated calf/i.test(name);

/** Heavy compound lifts say the most about a muscle, single-muscle work the least. */
const SAYS: Record<Role, number> = { main: 3, second: 2, iso: 1 };
const ISO = ['fly', 'pecdeck', 'lateral', 'facepull', 'reversefly', 'hammer', 'cablecurl', 'pushdown', 'rope', 'straightarm', 'abduct', 'legext', 'seatedcurl', 'lyingcurl'];
export type PartRating = { score: number; level: number; /** Share of lifters beaten, in percent. */ beats: number; lifts: (Rating & { id: string })[] };
/** A part's level is the average of every lift you do for it, with the big lifts counting for more. */
export const partRating = (s: State, part: Part): PartRating | null => {
  const lifts = part.lifts.flatMap((id) => { const r = rate(s, id); return r ? [{ ...r, id }] : []; });
  if (!lifts.length) return null;
  // Sets of body weight moves usually stop short of a maximum, so they say less.
  const says = (id: string) => (LIFTS[id].reps ? SAYS.iso : id === part.lifts[0] ? SAYS.main : SAYS[ISO.includes(id) ? 'iso' : part.moves.find((x) => x.name === LIFTS[id].name)?.role ?? 'second']);
  const score = lifts.reduce((n, r) => n + r.score * says(r.id), 0) / lifts.reduce((n, r) => n + says(r.id), 0);
  // A hair over, so an average that should land exactly on a level does.
  const level = Math.floor(score + 1e-9), at = BEATS[level] ?? 0;
  return { score, level, beats: Math.round(at + ((BEATS[level + 1] ?? at) - at) * (score - level)), lifts };
};

export type LevelUp = { date: string; part: string; name: string; /** null the first time a part is rated. */ from: number | null; to: number };
/**
 * Every time a part reached a level it hadn't reached before, newest first, worked out from the log by rating each day
 * as it stood. Climbing back after a dip isn't listed twice. Typed-in sets have no date, so they only set the starting level.
 */
export const levelUps = (s: State, today: string): LevelUp[] => {
  const p = s.profile;
  if (!p || p.sample) return [];
  const weighed = Object.keys(s.weights).sort();
  const lbOn = (date: string) => { const d = weighed.filter((x) => x <= date).at(-1) ?? weighed[0]; return d ? s.weights[d] : p.weightLb; };
  return PARTS.flatMap((part) => {
    // Just this part's exercises, so a long log stays quick.
    const mine = Object.keys(s.days).filter((d) => d <= today).sort().flatMap((date) => {
      const exercises = s.days[date].exercises.filter((e) => { const l = liftByName(e.name); return l && part.lifts.includes(l.id) && e.sets.some((x) => x.done); });
      return exercises.length ? [[date, { ...s.days[date], exercises }] as const] : [];
    });
    const first = mine[0]?.[0];
    if (!first) return [];
    const level = (days: typeof mine, date: string) => partRating({ ...s, profile: { ...p, weightLb: lbOn(date) }, days: Object.fromEntries(days) }, part)?.level ?? null;
    let top = level([], first);
    const out: LevelUp[] = [];
    // A weigh-in can change a level too.
    for (const date of [...new Set([...mine.map(([d]) => d), ...weighed.filter((d) => d > first && d <= today)])].sort()) {
      const now = level(mine.filter(([d]) => d <= date), date);
      if (now === null || (top !== null && now <= top)) continue;
      out.push({ date, part: part.id, name: part.name, from: top, to: now });
      top = now;
    }
    return out;
  }).sort((a, b) => b.date.localeCompare(a.date));
};

/** What a group mate sees: a level for each rated part, and which figure to draw. Not the lifts or body size behind it. */
export type SharedLevels = { figure: Profile['sex']; parts: Record<string, number> };
export const sharedLevels = (s: State): SharedLevels => (!s.profile || s.profile.sample ? { figure: 'male', parts: {} } : {
  figure: s.profile.sex, parts: Object.fromEntries(PARTS.flatMap((p) => { const r = partRating(s, p); return r ? [[p.id, r.level]] : []; })),
});

/** A working weight for a planned set: 90% of what the best set predicts, to the nearest 5 lb. */
export const suggestWeight = (s: State, move: Pick<Move, 'name' | 'reps'>) => {
  const lift = liftByName(move.name), best = lift && !lift.reps && bestSet(s, lift.id);
  return best ? Math.max(5, Math.round((oneRepMax(best) / (1 + move.reps / 30)) * 0.9 / 5) * 5) : 0;
};
