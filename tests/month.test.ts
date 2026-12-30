import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyDay, goalsOn, monthGrid } from '../src/logic.ts';
import * as M from '../src/month.ts';
import { fromTemplate, TEMPLATES } from '../src/plan.ts';
import { freshState } from '../src/seed.ts';
import { readDay } from '../src/sync.ts';

const january = monthGrid(2027, 0).flat().filter((d): d is string => !!d);
const today = '2026-12-30', ppl = fromTemplate(TEMPLATES[0], {});
const start = () => ({ ...freshState(today), bests: { bench: { weight: 200, reps: 1 } } });
const put = (s: ReturnType<typeof start>, p: M.MonthPlan) => ({ ...s, days: { ...s.days, ...p.days } });

test('a month fills every day, in the split\'s order', () => {
  const p = M.planMonth(start(), ppl, january, [0, 2, 4], today);
  assert.equal(Object.keys(p.days).length, 31);
  assert.equal(p.workouts.length, 13);
  assert.deepEqual(p.workouts.slice(0, 4), [{ date: '2027-01-01', name: 'Push' }, { date: '2027-01-04', name: 'Pull' }, { date: '2027-01-06', name: 'Legs' }, { date: '2027-01-08', name: 'Push' }]);
  assert.ok(p.days['2027-01-02'].rest && !p.days['2027-01-01'].rest);
  const bench = p.workouts.filter((w) => w.name === 'Push').map((w) => p.days[w.date].exercises.find((e) => e.name === 'Bench press')!.sets[0].b);
  assert.ok(bench[0] === 150 && bench.at(-1)! > 150 && bench.at(-1)! <= 170 && bench.every((b, i) => !i || b >= bench[i - 1]), String(bench));
});
test('past days and anything the person did or planned stay', () => {
  const s = start();
  s.days['2027-01-04'] = { ...emptyDay(), title: 'Mine', exercises: [{ id: 'x', name: 'Row', kind: 'strength', sets: [{ a: 5, b: 0, done: false }] }] };
  s.days['2027-01-05'] = { ...emptyDay(), note: 'dentist', progress: { w: 3 } };
  const p = M.planMonth(s, ppl, january, [0, 1], '2027-01-03');
  assert.ok(!p.days['2027-01-01'] && !p.days['2027-01-04']);
  assert.equal(p.kept, 1);
  assert.equal(p.days['2027-01-05'].title, 'Push');
  assert.equal(p.days['2027-01-05'].note, 'dentist');
  assert.deepEqual(p.days['2027-01-05'].progress, { w: 3 });
});
test('a new plan replaces the old one, except days already started', () => {
  const s = put(start(), M.planMonth(start(), ppl, january, [0, 2, 4], today));
  s.days['2027-01-01'].exercises[0].sets[0].done = true;
  const p = M.planMonth(s, ppl, january, [1], today);
  assert.ok(!p.days['2027-01-01'] && p.days['2027-01-04'].rest && !p.days['2027-01-04'].exercises.length);
  const gone = M.removePlan(put(s, p), january, today);
  assert.equal(gone.days['2027-01-01'].title, 'Push');
  assert.ok(january.slice(1).every((d) => !gone.days[d].rest && !gone.days[d].exercises.length && !gone.days[d].plan));
});
test('the plan mark survives a trip to the server, and planned rest days cost nothing', () => {
  const s = put(start(), M.planMonth(start(), ppl, january, [0], today)), d = s.days['2027-01-02'];
  assert.ok(M.untouched(readDay(JSON.parse(JSON.stringify(d)))));
  assert.ok(!goalsOn(s, '2027-01-02').some((g) => g.workout));
});
test('an empty split or no training days makes no plan, and usual days match the count', () => {
  assert.deepEqual(M.planMonth(start(), { id: 'x', name: '', days: [] }, january, [0], today).days, {});
  assert.deepEqual(M.planMonth(start(), ppl, january, [], today).days, {});
  for (let n = 1; n <= 7; n++) assert.equal(M.usualDays(n).length, n);
});
