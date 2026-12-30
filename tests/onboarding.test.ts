import assert from 'node:assert/strict';
import { test } from 'node:test';
import { goalsOn, type State } from '../src/logic.ts';
import * as O from '../src/onboarding.ts';
import { generate, styleOf, TEMPLATES } from '../src/plan.ts';
import { freshState } from '../src/seed.ts';
import { needsGym, PARTS } from '../src/strength.ts';
import { changes, merge, privateData, sharedDay } from '../src/sync.ts';

const T = '2026-12-30';
const person = (about: O.About, size = true): State => { const s = { ...freshState(T), about }; return size ? O.setBody(s, T, 'male', 70, 180) : s; };
const on = (s: State) => O.habitsOn(s, T).sort();

test('someone who skips everything still gets a working app', () => {
  const s = O.finishSetup(person({}, false), T, true);
  assert.equal(O.inSetup(s), false); assert.equal(s.splits.length, 1); assert.equal(s.foodGoals, null);
  assert.deepEqual(on(s), ['exercise', 'water']);
  assert.ok(Object.values(s.days).filter((d) => d.exercises.length).length >= 11);
});
test('an account from before setup is never sent there, and nothing of it changes', () => {
  const s = freshState(T);
  assert.equal(O.inSetup(s), false);
  const kept = merge(s, { goals: s.goals, days: {}, priv: privateData(s) }, []);
  assert.equal(kept.about, undefined); assert.equal(O.inSetup(kept), false);
});
test('going through it again keeps own goals, food targets, splits and logged days', () => {
  const s = O.finishSetup(person({ goal: 'fat' }), T, true), own = { id: 'x', name: 'No soda', target: 1, unit: '', step: 1, from: T };
  const day = Object.keys(s.days).find((d) => s.days[d].exercises.length)!;
  const done = { ...s.days[day], plan: undefined, finished: true };
  const before: State = { ...s, goals: [...s.goals, own], foodGoals: { calories: 2000, protein: 200 }, days: { ...s.days, [day]: done }, about: { ...s.about, done: undefined, habits: undefined, again: true, goal: 'muscle', days: 5 } };
  const kept = O.finishSetup(before, T, false);
  assert.deepEqual(kept.goals, before.goals); assert.equal(kept.days, before.days); assert.equal(kept.splits, before.splits); assert.deepEqual(kept.foodGoals, before.foodGoals);
  const planned = O.finishSetup(before, T, true);
  assert.equal(planned.days[day], done); assert.equal(planned.splits.length, 2);
});
test('habits follow the faith answers and can be picked by hand', () => {
  assert.deepEqual(O.suggestedHabits({ faith: 'yes', scripture: 'daily', strengthen: ['gratitude'] }).sort(), ['exercise', 'journal', 'prayer', 'scripture', 'water']);
  assert.ok(!O.suggestedHabits({ faith: 'no', goal: 'all' }).some((x) => x === 'prayer' || x === 'scripture'));
  const s = O.finishSetup(person({ habits: ['journal'], goal: 'discipline' }), T, false);
  assert.deepEqual(on(s), ['journal']); assert.equal(goalsOn(s, T).length, 1);
});
test('days a week picks the plan', () => {
  for (const [days, id, week] of [[3, 'full', 3], [4, 'ul', 4], [5, 'one', 5], [6, 'ppl', 6]] as const) {
    const s = O.finishSetup(person({ days }), T, true);
    assert.equal(s.splits[0].days.length, TEMPLATES.find((t) => t.id === id)!.days.length);
    assert.equal(Object.values(s.days).filter((d) => d.exercises.length).length, week * 4);
  }
});
test('where they train decides the equipment, for every muscle and version', () => {
  for (const p of PARTS) for (let v = 0; v < 8; v++) {
    const home = generate([p.id], {}, v, { place: 'home' }), none = generate([p.id], {}, v, { place: 'none' });
    assert.equal(home.length, 3, p.id); assert.ok(home.every((m) => !needsGym(m.name)), `${p.id} ${home.map((m) => m.name)}`);
    assert.equal(none.length, 3, p.id); assert.ok(none.every((m) => p.home.some((x) => x.name === m.name)), p.id);
  }
});
test('time, strength, endurance and looks change the workout', () => {
  const list = (a: O.About) => generate(['chest', 'back', 'shoulders', 'biceps', 'triceps'], {}, 0, styleOf(person(a)));
  assert.equal(list({}).length, 7); assert.equal(list({ blocker: 'time' }).length, 5);
  assert.equal(list({ improve: ['strength'] })[0].reps, 5);
  const one = (a: O.About) => generate(['chest'], {}, 0, styleOf(person(a)));
  assert.ok(one({ improve: ['endurance'] })[1].reps > one({})[1].reps); assert.ok(one({ improve: ['looks'] })[2].sets > one({})[2].sets);
});
test('calories need an adult with a size, follow the goal, and have a floor', () => {
  const cal = (a: O.About, size = true) => O.caloriesFor(person(a, size), T);
  const birth = '1996-12-30';
  // 10 x 81.65 kg + 6.25 x 177.8 cm - 5 x 30 + 5 = 1782.7, times 1.55
  assert.equal(cal({ birth, days: 4 }), 2750);
  assert.equal(cal({ birth, days: 4, goal: 'fat' }), 2250); assert.equal(cal({ birth, days: 4, goalWeight: 170 }), 2250); assert.equal(cal({ birth, days: 4, goal: 'muscle' }), 3000);
  assert.equal(cal({ birth: '2010-01-01', goal: 'fat' }), null); assert.equal(cal({ goal: 'fat' }), null); assert.equal(cal({ birth }, false), null);
  const small = O.setBody({ ...freshState(T), about: { birth: '1950-01-01', goal: 'fat' } }, T, 'female', 58, 95);
  assert.equal(O.caloriesFor(small, T), 1200);
});
test('birthdays and ages', () => {
  assert.equal(O.birthOf('2', '29', '2004', T), '2004-02-29');
  for (const [m, d, y] of [['2', '30', '2004'], ['13', '1', '2004'], ['1', '1', '2030'], ['', '', ''], ['1', '1', '04']]) assert.equal(O.birthOf(m, d, y, T), null);
  assert.equal(O.ageOn('2013-12-31', T), 12); assert.equal(O.ageOn('2013-12-30', T), 13);
  assert.equal(O.lightest(70), 129);
});
test('questions shown depend on the answers', () => {
  assert.ok(!O.stepsFor({ faith: 'no' }, false).includes('scripture')); assert.ok(O.stepsFor({ faith: 'yes' }, false).includes('scripture'));
  assert.ok(!O.stepsFor({}, true).includes('group')); assert.ok(!O.stepsFor({ again: true }, false).includes('name'));
});
test('answers and journal go only to the private side', () => {
  const s = person({ birth: '1996-12-30', goalWeight: 170, blocker: 'time' }), t = { ...s, journal: { [T]: 'secret' } };
  assert.deepEqual(changes(s, t), ['private']); assert.deepEqual(changes(s, { ...s, about: { ...s.about, days: 4 } }), ['private']);
  assert.equal(privateData(t).journal[T], 'secret'); assert.equal(privateData(t).about!.goalWeight, 170);
  assert.ok(!JSON.stringify([s.goals, Object.values(s.days).map(sharedDay)]).includes('1996'));
});
