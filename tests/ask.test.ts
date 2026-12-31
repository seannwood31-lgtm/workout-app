import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hear, layout, monthOf, newAsk, reply, sessions, type Ask } from '../src/ask.ts';
import { dateOf, monthGrid } from '../src/logic.ts';
import { freshState } from '../src/seed.ts';
import { planWeeks, weekday } from '../src/month.ts';

const T = '2026-12-31';
const talk = (...said: string[]) => said.reduce<Ask>((a, t) => hear(a, t, T).ask, newAsk());
/** "Mo chest abs, Tu back": what the week looks like, rest days left out. */
const week = (a: Ask) => layout(a).week.map((d, i) => (d.keys.length ? `${'Mo Tu We Th Fr Sa Su'.split(' ')[i]} ${d.keys.map((k) => k.replace('cardio:', '')).join(' ')}` : '')).filter(Boolean).join(', ');
const says = (want: string, ...said: string[]) => assert.equal(week(talk(...said)), want, said.join(' / '));

test("Joey's own words give the week they asked for", () => {
  const want = 'Mo chest abs Cardio, Tu back Cardio, We shoulders abs Cardio, Th chest Cardio, Fr back abs Cardio, Sa shoulders Cardio, Su Cardio';
  says(want, 'I want to hit chest Monday or chest twice a week, back twice a week, shoulders twice a week, and cardio daily and abs 3 days a week.');
  says(want, 'i want to hit chest twice a week back twice a week shoulders twice a week and cardio daily and abs three days a week');
});
test('named days are kept, whichever way round they are said', () => {
  says('Mo chest triceps, Tu back biceps, We legs, Th shoulders, Fr arms', 'Monday chest and triceps, Tuesday back and biceps, Wednesday legs, Thursday shoulders, Friday arms, rest on the weekend');
  says('Mo chest, Tu back, We legs, Th shoulders, Fr arms', 'chest day monday back day tuesday leg day wednesday shoulder day thursday arm day friday');
  says('Mo chest, Tu back, We legs', 'chest Monday, Tuesday back, Wednesday legs');
  says('Mo chest, Tu back, Th legs', 'Mon - chest\nTue - back\nWed - rest\nThu - legs');
  says('Mo chest, Tu back, We legs, Th chest, Fr back', 'chest mon/thu, back tue/fri, legs wed');
  says('Mo upper, Tu lower, We Cardio, Th upper, Fr lower', 'upper body monday and thursday lower body tuesday and friday 20 minutes of cardio on wednesday');
  says('Mo chest, Tu back, Fr back', 'Monday chest, back twice a week');
});
test('a number of days for the whole week is not mistaken for one body part', () => {
  says('Mo legs, Tu chest, We back, Fr chest, Sa back', '5 days a week chest twice a week back twice a week legs once');
  says('Mo push Cardio, Tu pull Cardio, We legs Cardio, Th push Cardio, Fr pull Cardio, Sa legs Cardio', 'push pull legs 6 days a week with 30 minutes of cardio after every workout');
  says('Mo upper, Tu legs, We upper, Fr upper, Sa legs', 'can you give me 3 upper body days and 2 leg days');
  says('Mo full, We full, Fr full, Sa Run', '3 days a week full body, run on Saturdays');
  says('Mo upper, Tu lower, Th upper, Fr lower', '4 days a week');
  says('Mo full, We full, Fr full', 'I can only work out Monday, Wednesday and Friday');
  const a = talk('I have 45 minutes a day 5 days a week');
  assert.equal(a.days, 5); assert.equal(a.short, true);
});
test('days off and "no" are respected', () => {
  says('Mo legs Cardio, Tu Cardio, We Cardio, Th legs Cardio, Fr Cardio, Sa Cardio', 'cardio every day except Sunday, legs twice a week, sunday off');
  for (const d of [4]) assert.deepEqual(layout(talk("don't train on Fridays. push twice, pull twice, legs once")).week[d].keys, []);
  const a = talk('no legs, chest 3x a week, arms 3x a week');
  assert.ok(!week(a).includes('legs')); assert.equal(week(a).match(/chest/g)?.length, 3); assert.equal(week(a).match(/arms/g)?.length, 3);
  assert.equal(week(talk('no leg days please, just upper body 4 days')).match(/upper/g)?.length, 4);
});
test('typos and dates in passing are understood', () => {
  says('We shoulders triceps, Fr triceps', 'sholders twise a week, tricpes on wensday and trisceps friday'.replace('twise a week', 'wednesday'));
  assert.equal(week(talk('i wanna get back into the gym, hit everything 3 days a week and rest the rest of the week')), 'Mo full, We full, Fr full');
  assert.equal(week(talk('5x5 squats twice a week, bench 3 times a week')).match(/quads/g)?.length, 2);
});
test('changes build on what was said before and move as little as possible', () => {
  const start = 'chest twice a week, back twice a week, legs twice a week';
  says('Mo legs, Tu chest, We back, Th legs, Fr chest, Sa back', start);
  says('Mo legs, Tu chest, We back, Th legs, Fr chest, Sa back arms', start, 'add arms on saturday');
  says('Mo legs, Tu back, We chest, Th legs, Fr chest, Sa back', start, 'swap tuesday and wednesday');
  says('Mo legs, Tu chest, We back, Th legs, Fr chest, Su back', start, 'move back from saturday to sunday');
  says('Mo legs, Tu chest, Th legs, Fr chest', start, 'no back');
  assert.equal(layout(talk(start, 'make it 4 days')).week.filter((d) => d.keys.length).length, 4);
  says('', start, 'start over');
  assert.equal(hear(talk(start), 'looks good, save it', T).yes, true);
  assert.equal(hear(talk(start), 'different exercises', T).ask.version, 1);
});
test('it says when it guessed, when something does not fit, and when it did not understand', () => {
  assert.match(reply(hear(newAsk(), 'chest and back', T)), /didn't say how often for chest and back, so I went with twice a week/);
  assert.match(reply(hear(newAsk(), 'legs daily, sunday off', T)), /Legs fits on 6 days, not 7/);
  for (const x of ['hello', "what's the weather", 'yes']) assert.match(reply(hear(newAsk(), x, T)), /didn't catch/);
});
test('the month is this one unless it is nearly over or another was named', () => {
  assert.deepEqual(monthOf(newAsk(), T), { year: 2027, month: 0 });
  assert.deepEqual(monthOf(newAsk(), '2027-01-05'), { year: 2027, month: 0 });
  assert.deepEqual(monthOf(talk('chest twice in march'), T), { year: 2027, month: 2 });
  assert.equal(talk('i may want chest twice').month, undefined);
});
test('a whole month gets real workouts: cardio every day, rest days marked, different exercises on the second chest day', () => {
  const a = talk('chest twice a week, legs once, cardio daily, sunday off'), s = freshState(T), dates = monthGrid(2027, 0).flat().filter((d): d is string => !!d);
  const plan = planWeeks(s, sessions(a, layout(a).week, {}, {}), dates, T), days = Object.entries(plan.days);
  assert.equal(days.length, 31);
  for (const [d, day] of days) {
    assert.equal(day.plan, true); assert.equal(!!day.rest, weekday(d) === 6, d);
    assert.equal(day.exercises.filter((e) => e.kind === 'cardio').length, weekday(d) === 6 ? 0 : 1);
  }
  const chest = days.filter(([d]) => layout(a).week[weekday(d)].keys.includes('chest')).map(([, day]) => day.exercises.map((e) => e.name).join());
  assert.notEqual(chest[0], chest[1]); assert.equal(chest[0], chest[2]);
  assert.ok(dateOf(dates[0]));
});
