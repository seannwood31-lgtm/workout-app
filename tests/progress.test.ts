import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyDay, type SetRow } from '../src/logic.ts';
import * as G from '../src/progress.ts';
import { freshState, ownBests, sampleState } from '../src/seed.ts';

const lifted = (name: string, ...sets: SetRow[]) => ({ ...emptyDay(), title: 'x', finished: true, exercises: [{ id: 'e', name, kind: 'strength' as const, sets }] });
const set = (a: number, b: number, done = true) => ({ a, b, done });

test('records keep the best ticked set, under one name, and know what they beat', () => {
  const s = freshState('2026-11-01');
  s.bests = { squat: { weight: 200, reps: 1 } };
  s.days = {
    '2026-11-01': lifted('Bench', set(5, 135), set(5, 185, false)), '2026-12-20': lifted('Bench press', set(5, 155)),
    '2026-12-21': lifted('bench press', set(5, 145)), '2026-12-22': lifted('Squat', set(1, 190)), '2026-12-23': lifted('My machine', set(10, 50)),
  };
  const r = G.records(s);
  assert.deepEqual(r.map((x) => [x.name, x.best.weight, x.beat, x.date]), [['My machine', 50, false, '2026-12-23'], ['Bench press', 155, true, '2026-12-20'], ['Back squat', 200, false, undefined]]);
  assert.equal(G.newRecords(s, '2026-12-01', '2026-12-31').length, 1);
  assert.equal(G.strengthChange(s, '2026-12-30'), 15);
  assert.equal(G.strengthChange(freshState('2026-11-01'), '2026-12-30'), null);
});
test('the newest weigh-in sets the weight used for levels, but never a sample one', () => {
  let s = { ...freshState('2026-12-01'), profile: { sex: 'male' as const, heightIn: 70, weightLb: 180 } };
  s = G.logWeight(s, '2026-12-30', 178) as typeof s;
  assert.equal(s.profile.weightLb, 178);
  s = G.logWeight(s, '2026-12-01', 190) as typeof s;
  assert.equal(s.profile.weightLb, 178);
  s = G.logWeight(s, '2026-12-30', null) as typeof s;
  assert.equal(s.profile.weightLb, 190);
  assert.deepEqual(G.weighIns(s), [{ date: '2026-12-01', lb: 190 }]);
  assert.equal(G.logWeight({ ...s, profile: { ...s.profile, sample: true } }, '2026-12-31', 100).profile!.weightLb, 190);
});
test('measurements show the newest and the change', () => {
  const m = G.latestMeasures({ measures: { '2026-12-01': { waist: 34, arm: 14 }, '2026-12-30': { waist: 33.2 } } });
  assert.deepEqual(m.map((x) => [x.id, x.value, x.change, x.times]), [['waist', 33.2, -0.8, 2], ['arm', 14, 0, 1]]);
});
test('example bests are never shown as yours', () => {
  const s = sampleState('2026-12-30');
  assert.deepEqual(ownBests(s), {});
  assert.deepEqual(ownBests({ ...s, bests: { ...s.bests, bench: { weight: 200, reps: 3 } } }), { bench: { weight: 200, reps: 3 } });
  assert.deepEqual(ownBests({ ...s, profile: { ...s.profile!, sample: undefined } }), s.bests);
});
