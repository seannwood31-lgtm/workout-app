import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as F from '../src/food.ts';
import { freshState } from '../src/seed.ts';
import * as Y from '../src/sync.ts';

const f = (id: string, name: string, calories: number, protein: number): F.Food => ({ id, name, calories, protein });
test('totals add up, and an empty day is zero', () => {
  assert.deepEqual(F.totals([f('1', 'Eggs', 210, 18.1), f('2', '', 99.5, 0.2)]), { items: 2, calories: 310, protein: 18.3 });
  assert.deepEqual(F.totals(undefined), { items: 0, calories: 0, protein: 0 });
});
test('recent foods are newest first, one of each name', () => {
  const food = { '2026-12-01': [f('1', 'Eggs', 1, 1), f('2', 'Oats', 1, 1)], '2026-12-02': [f('3', 'eggs ', 2, 2), f('4', '', 5, 5)] };
  assert.deepEqual(F.recentFoods({ food }).map((x) => x.id), ['3', '2']);
});
test('protein suggestion follows body weight', () => { assert.equal(F.proteinFor(180), 130); });
test('food is sent to the private part only', () => {
  const a = freshState('2026-12-01'), b = { ...a, food: { '2026-12-01': [f('1', 'Eggs', 210, 18)] }, foodGoals: { calories: 2400, protein: 130 } };
  assert.deepEqual(Y.changes(a, b), ['private']);
  assert.deepEqual(Y.privateData(b).food, b.food);
  assert.deepEqual(Y.merge(b, { goals: null, days: {}, priv: Y.privateData(a) }, ['private']).food, b.food);
  assert.deepEqual(Y.merge(a, { goals: null, days: {}, priv: Y.privateData(b) }, []).foodGoals, b.foodGoals);
});
