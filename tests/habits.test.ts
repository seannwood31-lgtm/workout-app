import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setFood } from '../src/food.ts';
import * as L from '../src/logic.ts';
import { freshState } from '../src/seed.ts';
import { readGoals } from '../src/sync.ts';
import { greeting, lineFor, VERSES, verseFor } from '../src/verses.ts';

const D = '2026-12-30';
test('the score counts part-done goals, and reaches 100 only on a perfect day', () => {
  let s = freshState(D);
  assert.equal(L.dayScore(s, D), 0);
  assert.equal(L.dayScore(s, '2026-12-29'), null);
  s = L.markHabit(L.markHabit(s, D, 'scripture', true), D, 'prayer', true);
  const water = s.goals.find((g) => g.unit === 'oz')!;
  s.days[D] = { ...s.days[D], progress: { ...s.days[D].progress, [water.id]: 50 } };
  assert.equal(L.dayScore(s, D), 50);
  s = setFood(s, D, [{ id: '1', name: 'Eggs', calories: 200, protein: 18 }]);
  assert.equal(L.dayScore(s, D), 70);
  assert.equal(L.dayScore(setFood(s, D, []), D), 50);
  s.days[D] = { ...s.days[D], finished: true, progress: { ...s.days[D].progress, [water.id]: 500 } };
  assert.equal(L.dayScore(s, D), 100);
  assert.ok(L.goalScore(s, D).all);
  assert.equal(L.averageScore(s, ['2026-12-28', D]), 100);
  assert.equal(L.averageScore(s, ['2026-12-28']), null);
});
test('missing habits are offered once, and survive the server', () => {
  const s = freshState(D);
  assert.deepEqual(L.missingHabits(s.goals, D), []);
  const gone = L.endGoal(s.goals, s.goals.find((g) => g.kind === 'prayer')!.id, D);
  assert.deepEqual(L.missingHabits(gone, D).map((h) => h.kind), ['prayer']);
  assert.deepEqual(readGoals(JSON.parse(JSON.stringify(s.goals))), s.goals);
});
test('there is a complete verse for every day', () => {
  for (const v of VERSES) assert.ok(v.ref && v.text.length > 10 && v.thought.length > 10 && v.text.split('“').length === v.text.split('”').length, v.ref);
  assert.equal(new Set(VERSES.map((v) => v.ref)).size, VERSES.length);
  assert.notEqual(verseFor('2027-01-01').ref, verseFor('2027-01-02').ref);
  assert.ok(lineFor(D));
  assert.deepEqual([2, 8, 13, 20].map(greeting), ['Good night', 'Good morning', 'Good afternoon', 'Good evening']);
});
test('workout length', () => {
  assert.equal(L.workoutMinutes([{ id: 'a', name: 'x', kind: 'strength', sets: Array(6).fill({ a: 5, b: 0, done: false }) }, { id: 'b', name: 'run', kind: 'cardio', sets: [{ a: 28, b: 3, done: false }] }]), 45);
});
