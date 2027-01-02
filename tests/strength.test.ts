import assert from 'node:assert/strict';
import { test } from 'node:test';
import { freshState, sampleState } from '../src/seed.ts';
import * as S from '../src/strength.ts';

const with_ = (profile: S.Profile | null, bests: Record<string, S.Best> = {}) => ({ ...freshState('2026-12-01'), profile, bests });
const man = (weightLb: number, heightIn = 70): S.Profile => ({ sex: 'male', weightLb, heightIn });

test('bench targets stay close to the published table by body weight', () => {
  const men: Record<number, number[]> = { 130: [80, 114, 156, 205, 258], 180: [127, 169, 220, 277, 339], 220: [161, 208, 265, 327, 394], 260: [193, 244, 305, 372, 442] };
  for (const [w, row] of Object.entries(men))
    S.targets('bench', man(+w)).forEach((t, i) => assert.ok(Math.abs(t / row[i] - 1) < 0.15, `${w} lb level ${i}: ${t} vs ${row[i]}`));
  const women: Record<number, number[]> = { 100: [27, 50, 81, 119, 163], 140: [44, 72, 108, 152, 201], 200: [66, 99, 141, 191, 245] };
  for (const [w, row] of Object.entries(women))
    S.targets('bench', { sex: 'female', weightLb: +w, heightIn: 65 }).slice(1).forEach((t, i) => assert.ok(Math.abs(t / row[i + 1] - 1) < 0.1, `${w} lb level ${i + 1}: ${t} vs ${row[i + 1]}`));
});
test('weight and height both move the level', () => {
  const at = (p: S.Profile) => S.rate(with_(p, { bench: { weight: 225, reps: 1 } }), 'bench')!.level;
  assert.equal(S.levelName(at(man(130))), 'Advanced');
  assert.equal(S.levelName(at(man(180))), 'Intermediate');
  assert.equal(S.levelName(at(man(220))), 'Novice');
  assert.ok(S.targets('bench', man(180, 76))[2] < S.targets('bench', man(180, 66))[2]);
});
test('targets always rise from level to level', () => {
  for (const id of Object.keys(S.LIFTS)) for (const sex of ['male', 'female'] as const) for (const w of [90, 150, 220, 350]) {
    const t = S.targets(id, { sex, weightLb: w, heightIn: 68 });
    t.slice(1).forEach((x, i) => assert.ok(x > t[i], `${id} ${sex} ${w}: ${t}`));
  }
});
test('no profile or no lift means no rating; below Beginner is named', () => {
  assert.equal(S.rate(with_(null, { bench: { weight: 225, reps: 1 } }), 'bench'), null);
  assert.equal(S.rate(with_(man(180)), 'bench'), null);
  assert.equal(S.levelName(S.rate(with_(man(180), { bench: { weight: 45, reps: 5 } }), 'bench')!.level), 'Just starting');
});
test('logged sets count only once ticked, under any common name', () => {
  const s = with_(man(180));
  const set = (done: boolean) => ({ a: 5, b: 300, done });
  s.days['2026-12-02'] = { title: '', finished: false, rest: false, note: '', progress: {}, exercises: [{ id: 'x', name: ' Squat', kind: 'strength', sets: [set(false)] }] };
  assert.equal(S.bestSet(s, 'squat'), null);
  s.days['2026-12-02'].exercises[0].sets = [set(true)];
  assert.equal(S.rate(s, 'squat')!.max, 350);
});
test('every part has known lifts and exercises', () => {
  for (const p of S.PARTS) { assert.ok(p.lifts.every((l) => S.LIFTS[l])); assert.ok(p.moves.length >= 6); }
  assert.ok(S.PARTS.filter((p) => S.partRating(sampleState('2026-12-30'), p)).length >= 4);
});

const log = (s: ReturnType<typeof with_>, date: string, name: string, ...sets: [reps: number, lb: number][]) => {
  const day = (s.days[date] ??= { title: '', finished: false, rest: false, note: '', progress: {}, exercises: [] });
  day.exercises.push({ id: `${date}${name}`, name, kind: 'strength', sets: sets.map(([a, b]) => ({ a, b, done: true })) });
};
const part = (id: string) => S.PARTS.find((p) => p.id === id)!;
test('exercise names match however they are typed', () => {
  for (const [typed, id] of [['DB Bicep Curls', 'dbcurl'], ['pull ups', 'pullup'], ['Pull-Up', 'pullup'], ['Close Grip Bench Press', 'closegrip'], ['tricep pushdowns', 'pushdown'], ['Lateral Raises', 'lateral'], ['Bench Press', 'bench']] as const)
    assert.equal(S.liftByName(typed)?.id, id, typed);
  assert.equal(S.liftByName('Row machine'), undefined);
});
test('no two lifts share a name', () => {
  const all = Object.values(S.LIFTS).flatMap((l) => [l.name, ...l.also].map((n) => [n, l.id] as const));
  for (const [n, id] of all) assert.equal(S.liftByName(n)?.id, id, n);
});
test('a part is rated from any of its lifts, with no one-rep max', () => {
  const s = with_(man(175));
  log(s, '2026-12-02', 'Dumbbell bench press', [8, 70]);
  const r = S.partRating(s, part('chest'))!;
  assert.deepEqual(r.lifts.map((x) => x.id), ['dbbench']); assert.equal(S.levelName(r.level), 'Intermediate');
});
test('every lift moves the level, and the big ones move it more', () => {
  const s = with_(man(175)); log(s, '2026-12-02', 'Bench press', [1, 212]);
  const alone = S.partRating(s, part('chest'))!.score;
  const plus = (name: string, lb: number) => { const c = structuredClone(s); log(c, '2026-12-02', name, [1, lb]); return S.partRating(c, part('chest'))!.score; };
  assert.equal(Math.round(alone), 2);
  assert.ok(plus('Pec deck', 81) < alone);
  assert.ok(plus('Machine chest press', 75) < plus('Pec deck', 81));
  assert.ok(plus('Cable fly', 186) > alone);
});
test('a level averages the best three recent workouts', () => {
  const s = with_(man(175));
  log(s, '2026-06-01', 'Bench press', [1, 400]);
  [200, 210, 220, 100].forEach((lb, i) => log(s, `2026-12-0${i + 1}`, 'Bench press', [1, 45], [1, lb]));
  const r = S.rate(s, 'bench')!;
  assert.equal(r.max, 210); assert.equal(r.workouts, 3); assert.equal(r.best.weight, 220);
});
test('a typed best only fills in until there are three workouts', () => {
  const s = with_(man(175), { bench: { weight: 300, reps: 1 } });
  assert.equal(S.rate(s, 'bench')!.max, 300);
  log(s, '2026-12-01', 'Bench press', [1, 200]); assert.equal(S.rate(s, 'bench')!.max, 250);
  log(s, '2026-12-02', 'Bench press', [1, 200]); log(s, '2026-12-03', 'Bench press', [1, 200]);
  assert.equal(S.rate(s, 'bench')!.max, 200);
});
test('body weight moves count reps, and added weight counts for more', () => {
  const s = with_(man(180)); log(s, '2026-12-01', 'Pull-ups', [13, 0]);
  assert.equal(S.rate(s, 'pullup')!.level, 2);
  const heavy = with_(man(180)); log(heavy, '2026-12-01', 'Pull-up', [13, 45]);
  assert.ok(S.rate(heavy, 'pullup')!.score > 2.9);
  assert.equal(S.suggestWeight(heavy, { name: 'Pull-up', reps: 6 }), 0);
});
test('every part can reach every level, and shares of lifters stay in range', () => {
  for (const p of S.PARTS) for (const lb of [1, 40, 120, 300, 5000]) {
    const s = with_(man(180)); for (const id of p.lifts) log(s, '2026-12-01', S.LIFTS[id].name, [1, lb]);
    const r = S.partRating(s, p)!;
    assert.ok(r.level >= -1 && r.level <= 4 && r.beats >= 0 && r.beats <= 95, `${p.id} ${lb}`);
    if (lb === 5000) assert.equal(r.level, 4);
  }
});

test('level-ups are dated, count only new highs, and end at the level Body shows', () => {
  const bench = (b: number) => ({ title: '', finished: true, rest: false, note: '', progress: {}, exercises: [{ id: 'x', name: 'Bench press', kind: 'strength' as const, sets: [{ a: 5, b, done: true }] }] });
  const s = { ...with_(man(180)), days: { '2026-09-01': bench(115), '2026-09-08': bench(155), '2026-09-15': bench(205), '2026-09-22': bench(215), '2026-09-29': bench(225), '2026-12-29': bench(95), '2026-12-30': bench(245), '2027-02-01': bench(400) } };
  const ups = S.levelUps(s, '2026-12-30').filter((u) => u.part === 'chest');
  assert.equal(ups.at(-1)!.date, '2026-09-01'); assert.equal(ups.at(-1)!.from, null);
  assert.ok(ups.length >= 2); ups.slice(0, -1).forEach((u, i) => { assert.equal(u.from, ups[i + 1].to); assert.ok(u.to > u.from!); });
  assert.ok(ups.every((u) => u.date <= '2026-09-29'), JSON.stringify(ups));
  // The newest one matches the figure while nothing has dipped.
  const early = { ...s, days: Object.fromEntries(Object.entries(s.days).filter(([d]) => d <= '2026-09-29')) };
  assert.equal(S.levelUps(early, '2026-12-30').find((u) => u.part === 'chest')!.to, S.partRating(early, S.PARTS.find((p) => p.id === 'chest')!)!.level);
});
test('typed-in sets set the starting level without a date, and an unticked plan is no level-up', () => {
  const s = { ...with_(man(180), { bench: { weight: 225, reps: 1 } }), days: { '2026-12-01': { title: '', finished: false, rest: false, note: '', progress: {}, exercises: [{ id: 'x', name: 'Bench press', kind: 'strength' as const, sets: [{ a: 1, b: 225, done: true }] }, { id: 'y', name: 'Back squat', kind: 'strength' as const, sets: [{ a: 1, b: 400, done: false }] }] } } };
  assert.deepEqual(S.levelUps(s, '2026-12-30').filter((u) => u.part === 'chest' || u.part === 'quads'), []);
  assert.deepEqual(S.levelUps({ ...s, profile: null }, '2026-12-30'), []);
});
test('a year of daily logging stays quick', () => {
  const names = Object.values(S.LIFTS).map((l) => l.name), days: Record<string, never> = {}, weights: Record<string, number> = {};
  for (let i = 0; i < 365; i++) {
    const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10); weights[d] = 180;
    (days as Record<string, unknown>)[d] = { title: '', finished: true, rest: false, note: '', progress: {}, exercises: Array.from({ length: 6 }, (_, j) => ({ id: String(j), name: names[(i * 6 + j) % names.length], kind: 'strength', sets: [{ a: 8, b: 100 + i / 4, done: true }] })) };
  }
  // The quickest of three, in processor time, so other test files running alongside don't count against it.
  const ms = Math.min(...[1, 2, 3].map(() => { const t0 = process.cpuUsage(); S.levelUps({ ...with_(man(180)), days, weights }, '2026-12-31'); const { user, system } = process.cpuUsage(t0); return (user + system) / 1000; }));
  console.log('levelUps ms', Math.round(ms)); assert.ok(ms < 1500, String(ms));
});
