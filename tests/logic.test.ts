import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as L from '../src/logic.ts';
import { crew, iAm, withCrew, dropOldHistory, freshState, oldHistory, sampleState } from '../src/seed.ts';

const base = () => { const s = freshState('2026-12-01'); s.goals = s.goals.filter((g) => g.workout); s.goals.push({ id: 'w', name: 'Water', target: 8, unit: 'cups', step: 1, from: '2026-12-10' }); return s; };
const day = (over: Partial<L.Day>): L.Day => ({ ...L.emptyDay(), ...over });

test('dates cross months, years and clock changes', () => {
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.addDays('2026-03-08', 1), '2026-03-09');
  assert.deepEqual(L.weekOf('2026-12-30').filter((_, i) => i % 6 === 0), ['2026-12-28', '2027-01-03']);
});
test('month grid starts on Monday and holds every day', () => {
  const g = L.monthGrid(2026, 11);
  assert.equal(g[0].indexOf('2026-12-01'), 1);
  assert.equal(g.flat().filter(Boolean).length, 31);
});
test('goals only count on the days they applied', () => {
  const s = base();
  s.days['2026-12-05'] = day({ finished: true });
  assert.deepEqual(L.goalScore(s, '2026-12-05'), { met: 1, total: 1, all: true });
  s.days['2026-12-10'] = day({ finished: true });
  assert.equal(L.goalScore(s, '2026-12-10').all, false);
  s.goals = L.endGoal(s.goals, 'w', '2026-12-11');
  assert.equal(L.goalsOn(s, '2026-12-10').length, 2);
  assert.equal(L.goalsOn(s, '2026-12-11').length, 1);
});
test('rest days drop the workout goal and keep the streak', () => {
  const s = base();
  s.days = { '2026-12-03': day({ finished: true }), '2026-12-04': day({ rest: true }), '2026-12-05': day({ finished: true }) };
  assert.equal(L.streak(s, '2026-12-06'), 2);
  assert.equal(L.streak(s, '2026-12-07'), 0);
});
test('ticking the last set finishes, unticking reopens', () => {
  const e: L.Exercise = { id: 'e', name: 'Row', kind: 'strength', sets: [{ a: 5, b: 0, done: true }, { a: 5, b: 0, done: false }] };
  const d = L.tickSet(day({ exercises: [e] }), 'e', 1);
  assert.equal(d.finished, true);
  assert.equal(L.tickSet(d, 'e', 0).finished, false);
});
test('weekly pace', () => {
  const s = base(), c = s.commitments[0]; // 4 a week
  const at = (d: string) => L.weekStanding({ logs: { [L.ME]: s }, checkIns: s.checkIns }, L.ME, c, d).pace;
  assert.equal(at('2026-12-30'), 'on track'); // Wed, 5 days for 4
  assert.equal(at('2026-12-31'), 'at risk');
  assert.equal(at('2027-01-01'), 'missed');
  for (const d of ['28', '29', '30', '31']) s.days[`2026-12-${d}`] = day({ finished: true });
  assert.equal(at('2026-12-31'), 'done');
  assert.equal(at('2026-12-30'), 'on track'); // future days don't count
});
test('sample data works on every weekday', () => {
  for (let i = 0; i < 7; i++) {
    const t = L.addDays('2026-12-28', i), s = sampleState(t);
    assert.ok(s.checkIns.every((x) => x.date <= t));
    assert.deepEqual(s.days, {});
    assert.equal(L.streak(s, t), 0);
  }
});
test('the old made-up history goes, and anything the person logged stays', () => {
  const made = '2026-12-20', today = '2026-12-30', old = { ...sampleState(L.addDays(made, -35)), days: oldHistory(made) };
  const clean = dropOldHistory(old, today);
  assert.deepEqual(clean.days, {});
  assert.ok(clean.goals.length === 5 && clean.goals.every((g) => g.from === today));
  const mine = { ...old, days: oldHistory(made) };
  mine.days['2026-12-20'] = { ...mine.days['2026-12-20'], note: 'my own note' };
  mine.days['2026-12-25'] = day({ title: 'My legs', finished: true });
  const kept = dropOldHistory(mine, today);
  assert.deepEqual(kept.days, { '2026-12-20': mine.days['2026-12-20'], '2026-12-25': mine.days['2026-12-25'] });
  assert.ok(kept.goals.every((g) => g.from === '2026-12-20'));
  const own = { ...freshState('2026-12-01'), days: { '2026-12-02': day({ rest: true }) } };
  assert.equal(dropOldHistory(own, today), own);
});
test('older saves get the real member list, and anyone on it can say who they are', () => {
  const old = { ...sampleState('2026-12-30'), members: [{ id: 'me', name: 'You' }, { id: 'm1', name: 'Maya' }], checkIns: [{ member: 'm1', commitment: 'c', date: '2026-12-30' }, { member: 'me', commitment: 'c', date: '2026-12-30' }] };
  const s = withCrew(old);
  assert.deepEqual(s.members.map((m) => m.name), ['Sean', 'Joey', 'Eli']);
  assert.deepEqual(s.checkIns.map((c) => c.member), ['me']);
  const eli = iAm(s, 'eli');
  assert.equal(eli.members.find((m) => m.id === 'me')!.name, 'Eli');
  assert.deepEqual(eli.members.map((m) => m.name).sort(), crew().map((m) => m.name).sort());
  assert.equal(withCrew(eli), eli);
});
