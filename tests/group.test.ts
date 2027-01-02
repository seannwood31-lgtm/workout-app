import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as L from '../src/logic.ts';
import { weekReport, yearReview } from '../src/reports.ts';
import { freshState } from '../src/seed.ts';

const start = '2026-12-01', today = '2026-12-30';
const only = (s: L.State) => { s.goals = s.goals.filter((g) => g.workout); return s; };
const done = (weight = 100): L.Day => ({ ...L.emptyDay(), title: 'x', finished: true, exercises: [{ id: 'e', name: 'Bench press', kind: 'strength', sets: [{ a: 5, b: weight, done: true }, { a: 5, b: weight, done: false }] }] });

test('challenges count days from the start, and nothing after today', () => {
  const s = only(freshState(start));
  for (const d of ['2026-12-27', '2026-12-28', '2026-12-30', '2026-12-31']) s.days[d] = done();
  const c: L.Commitment = { id: 'c', name: 'C', perWeek: 7, source: 'workouts', starts: '2026-12-28', days: 30 };
  const crew: L.Crew = { logs: { me: s }, checkIns: [] };
  const w = L.challengeStanding(crew, 'me', c, today);
  assert.deepEqual([w.count, w.day, w.over, w.hits.length], [2, 3, false, 30]);
  assert.equal(L.challengeStanding(crew, 'me', { ...c, starts: '2027-01-04' }, today).day, 0);
  const over = L.challengeStanding(crew, 'me', { ...c, starts: '2026-12-20', days: 7 }, today);
  assert.deepEqual([over.over, over.day], [true, 7]);
});
test('the board ranks by points, shares places on ties, and leaves out people without a log', () => {
  const a = only(freshState(start)), b = only(freshState(start)), c = only(freshState(start));
  a.days['2026-12-28'] = done(); b.days['2026-12-28'] = done(); b.days['2026-12-29'] = done(); c.days['2026-12-29'] = done(); c.days['2026-12-27'] = done();
  const m = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id }));
  assert.deepEqual(L.leaderboard({ logs: { a, b, c }, checkIns: [] }, m, today).map((r) => [r.member.id, r.points, r.place]), [['b', 200, 1], ['a', 100, 2], ['c', 100, 2]]);
});
test('the weekly report adds up only that week', () => {
  const s = only(freshState(start));
  s.days = { '2026-12-22': done(90), '2026-12-28': done(100), '2026-12-29': done(110) };
  s.food['2026-12-28'] = [{ id: '1', name: '', calories: 1000, protein: 80 }]; s.food['2026-12-29'] = [{ id: '2', name: '', calories: 2000, protein: 120 }];
  s.weights = { '2026-12-22': 181, '2026-12-29': 180.2 };
  const r = weekReport(s, today, today);
  assert.deepEqual([r.workouts, r.perfect, r.sets, r.pounds, r.score, r.before, r.weight], [2, 2, 2, 1050, 67, 14, -0.8]);
  assert.deepEqual(r.food, { days: 2, calories: 1500, protein: 100 });
  assert.deepEqual(r.habits, [{ name: 'Complete workout', met: 2, of: 3 }]);
  assert.deepEqual(r.records.map((x) => x.best.weight), [110]);
});
test('the year in review counts the year and its longest streak', () => {
  const s = only(freshState('2025-12-01'));
  for (const d of ['2025-12-31', '2026-02-01', '2026-02-02', '2026-02-04', '2026-05-01']) s.days[d] = done();
  s.days['2026-02-03'] = { ...L.emptyDay(), rest: true };
  const y = yearReview(s, 2026, today);
  assert.deepEqual([y.workouts, y.perfect, y.streak, y.month, y.favorite, y.pounds, y.records], [4, 4, 3, 'February', 'Bench press', 2000, 0]);
  assert.equal(yearReview(s, 2025, today).workouts, 1);
});

test('gambling moves the leaderboard but never the points earned', () => {
  const a = only(freshState(start)), b = only(freshState(start));
  a.days['2026-12-28'] = done(); b.days['2026-12-28'] = done(); b.days['2026-12-29'] = done();
  const rows = L.leaderboard({ logs: { a, b }, checkIns: [] }, [{ id: 'a', name: 'a', gamble: 130 }, { id: 'b', name: 'b', gamble: -40 }], today);
  assert.deepEqual(rows.map((r) => [r.member.id, r.points, r.earned, r.place]), [['a', 230, 100, 1], ['b', 160, 200, 2]]);
});

test('after a reset only new points count', () => {
  const a = only(freshState(start)), at = (base: number) => L.leaderboard({ logs: { a }, checkIns: [] }, [{ id: 'a', name: 'a', base }], today)[0];
  a.days['2026-12-28'] = done();
  assert.deepEqual([at(100).points, at(100).earned], [0, 0]);
  assert.equal(at(150).points, 0);
  a.days['2026-12-29'] = done();
  assert.equal(at(100).points, 100);
});

test('the reps of one set can be changed without touching the others', () => {
  const e = (...sets: [number, boolean][]) => ({ id: 'e', name: 'Bench press', kind: 'strength' as const, sets: sets.map(([a, done]) => ({ a, b: 185, done })) });
  const day = { ...L.emptyDay(), exercises: [e([8, true], [8, true], [8, false])] };
  const next = L.setAmount(day, 'e', 1, 6);
  assert.deepEqual(next.exercises[0], e([8, true], [6, true], [8, false]));
  assert.equal(L.summary(day.exercises[0]), '3 × 8 at 185 lb');
  assert.equal(L.summary(next.exercises[0]), '8, 6, 8 reps at 185 lb');
});
