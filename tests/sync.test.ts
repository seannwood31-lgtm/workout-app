import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayScore, emptyDay, goalScore, streak, type Log } from '../src/logic.ts';
import { freshState } from '../src/seed.ts';
import * as Y from '../src/sync.ts';

const day = (title: string, note = '') => ({ ...emptyDay(), title, note });
const base = () => freshState('2026-12-01');
const remote = (over: Partial<Y.Remote> = {}): Y.Remote => ({ goals: null, days: {}, priv: null, ...over });

test('only what changed is sent, and notes go to the private part', () => {
  const a = { ...base(), days: { '2026-12-01': day('A'), '2026-12-02': day('B') } };
  assert.deepEqual(Y.changes(a, a), []);
  const b = { ...a, days: { ...a.days, '2026-12-02': day('C') } };
  assert.deepEqual(Y.changes(a, b), ['day:2026-12-02']);
  const c = { ...b, days: { ...b.days, '2026-12-02': day('C', 'sore') } };
  assert.deepEqual(Y.changes(b, c), ['day:2026-12-02', 'private']);
  assert.equal('note' in Y.sharedDay(c.days['2026-12-02']), false);
  assert.deepEqual(Y.privateData(c).notes, { '2026-12-02': 'sore' });
});
test('the server wins except for unsent changes', () => {
  const s = { ...base(), days: { '2026-12-01': day('mine'), '2026-12-02': day('mine', 'n') } };
  const r = remote({ days: { '2026-12-01': day('theirs'), '2026-12-02': day('theirs'), '2026-12-03': day('new') }, priv: { profile: null, bests: {}, splits: [], food: {}, foodGoals: null, prayers: {}, weights: {}, measures: {}, notes: { '2026-12-03': 'hello' } } });
  const m = Y.merge(s, r, ['day:2026-12-02', 'private']);
  assert.deepEqual(Object.values(m.days).map((d) => d.title).sort(), ['mine', 'new', 'theirs']);
  assert.equal(m.days['2026-12-02'].note, 'n');
  assert.equal(Y.merge(s, r, []).days['2026-12-03'].note, 'hello');
});
test('first sign-in uploads only what the account lacks', () => {
  const s = { ...base(), days: { '2026-12-01': day('a'), '2026-12-02': day('b') } };
  assert.deepEqual(Y.firstUpload(s, remote()), ['goals', 'private', 'day:2026-12-01', 'day:2026-12-02']);
  assert.deepEqual(Y.firstUpload(s, remote({ goals: s.goals, days: { '2026-12-01': day('x') }, priv: { profile: null, bests: {}, splits: [], food: {}, foodGoals: null, prayers: {}, weights: {}, measures: {}, notes: {} } })), ['day:2026-12-02']);
});
test('bad rows from other phones cannot break the app', () => {
  for (const x of [null, 5, 'x', [], { exercises: 'no', progress: [] }, { exercises: [null, { sets: [null, { a: 'x' }] }], progress: { g: 'NaN' } }]) {
    const d = Y.readDay(x);
    assert.ok(Array.isArray(d.exercises) && d.exercises.every((e) => e.name && Array.isArray(e.sets)));
  }
  assert.equal(Y.readGoals([null, { target: -3 }])[1].target, 1);
  const real = { ...day('ok'), exercises: [{ id: 'e', name: 'Row', kind: 'strength' as const, sets: [{ a: 5, b: 90, done: true }] }] };
  assert.deepEqual(Y.readDay(JSON.parse(JSON.stringify(real))), real);
});
test('invites are read from a link or a code', () => {
  for (const t of ['https://x.app/?join=0123456789ab', ' 0123456789AB ', '?join=0123456789ab', 'Join us: https://x.app/?join=0123456789ab']) assert.equal(Y.inviteCode(t), '0123456789ab');
  for (const t of ['', 'hello', '0123', 'https://x.app/']) assert.equal(Y.inviteCode(t), null);
});
test('splits are private, and an unsent split is not lost', () => {
  const a = base(), split = { id: 's', name: 'Mine', days: [] }, b = { ...a, splits: [split] };
  assert.deepEqual(Y.changes(a, b), ['private']);
  assert.deepEqual(Y.privateData(b).splits, [split]);
  const r = remote({ priv: { profile: null, bests: {}, splits: [], food: {}, foodGoals: null, prayers: {}, weights: {}, measures: {}, notes: {} } });
  assert.deepEqual(Y.merge(b, r, ['private']).splits, [split]);
  assert.deepEqual(Y.merge(b, r, []).splits, []);
});

test('shared levels carry levels and nothing they came from', () => {
  const v = Y.readLevels({ figure: 'female', parts: { chest: 2, nope: 3, back: 'x' }, weightLb: 150 });
  assert.deepEqual(v, { figure: 'female', parts: { chest: 2 } });
  assert.deepEqual(Y.readLevels({}), { figure: 'male', parts: {} });
});

test('shared splits read the same on both sides, and bad ones are made safe', () => {
  const mine = [{ id: 'a', name: 'PPL', days: [{ id: 'd', name: 'Push', parts: ['chest'], version: 1, moves: [{ name: 'Bench press', sets: 4, reps: 8, part: 'chest' }] }] }];
  // The database hands keys back in its own order.
  const back = [{ days: [{ moves: [{ part: 'chest', reps: 8, name: 'Bench press', sets: 4 }], name: 'Push', parts: ['chest'], id: 'd', version: 1 }], name: 'PPL', id: 'a' }];
  assert.equal(JSON.stringify(Y.readSplits(mine)), JSON.stringify(Y.readSplits(back)));
  assert.deepEqual(Y.readSplits(mine), mine);
  assert.deepEqual(Y.readSplits('x'), []);
  assert.deepEqual(Y.readSplits([{ days: [{ moves: [{ sets: 'lots' }] }] }])[0].days[0].moves, [{ name: 'Exercise', sets: 0, reps: 0 }]);
});
test("a group mate's goals come as counts only, and score the same as the real ones", () => {
  const goals = [{ id: 'w', name: 'Workout', target: 1, unit: '', step: 1, workout: true, from: '2026-12-01' }, { id: 'x', name: 'Secret', target: 100, unit: 'oz', step: 10, from: '2026-12-01' }];
  const d = { ...day('Legs'), finished: true, progress: { x: 50 } }, own: Log = { goals, days: { '2026-12-02': d } };
  const mate: Log = { goals: [], days: {}, marks: Y.readMarks({ '2026-12-02': [1, 2, 75], bad: [1, 1, 1], '2026-12-03': 'x' }) };
  assert.deepEqual(Object.keys(mate.marks!), ['2026-12-02']);
  for (const f of [goalScore, dayScore]) assert.deepEqual(f(mate, '2026-12-02'), f(own, '2026-12-02'));
  assert.equal(dayScore(mate, '2026-12-03'), null); assert.equal(streak(mate, '2026-12-02'), 0);
});
