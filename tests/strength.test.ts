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
  for (const p of S.PARTS) { assert.ok(p.lifts.every((l) => S.LIFTS[l])); assert.equal(p.moves.length, 3); }
  assert.ok(S.PARTS.filter((p) => S.partRating(sampleState('2026-12-30'), p)).length >= 9);
});
