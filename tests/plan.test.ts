import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyDay } from '../src/logic.ts';
import * as P from '../src/plan.ts';
import { freshState } from '../src/seed.ts';
import { PARTS } from '../src/strength.ts';

const all = PARTS.map((p) => p.id);
const unique = (list: P.Planned[]) => new Set(list.map((m) => m.name)).size === list.length;
const sets = (list: P.Planned[]) => list.reduce((n, m) => n + m.sets, 0);

test('every part gets a sensible workout at every level, in every version', () => {
  for (const id of all) for (const level of [undefined, -1, 0, 1, 2, 3, 4]) for (let v = 0; v < 12; v++) {
    const w = P.generate([id], { [id]: level }, v);
    assert.equal(w.length, (level ?? 0) >= 3 ? 4 : 3, id);
    assert.ok(unique(w) && sets(w) >= 9 && sets(w) <= 13, `${id} ${level} ${v}`);
    assert.equal(PARTS.find((p) => p.id === id)!.moves.find((m) => m.name === w[0].name)!.role, 'main');
  }
});
test('a new version changes the workout', () => {
  for (const id of all) for (let v = 0; v < 8; v++)
    assert.notDeepEqual(P.generate([id], {}, v).map((m) => m.name), P.generate([id], {}, v + 1).map((m) => m.name), `${id} ${v}`);
});
test('days with several parts cover them all, without repeats or running long', () => {
  for (const t of P.TEMPLATES) for (const d of P.fromTemplate(t, {}).days) {
    assert.ok(d.parts.every((p) => d.moves.some((m) => m.part === p)), d.name);
    assert.ok(unique(d.moves) && d.moves.length <= 7, d.name);
  }
  const every = P.generate(all, {});
  assert.ok(unique(every)); assert.equal(every.length, all.length);
  const [a, , b] = P.fromTemplate(P.TEMPLATES[1], {}).days;
  assert.notDeepEqual(a.moves, b.moves);
});
test('changing parts keeps what the person edited', () => {
  let d = P.newDay('Day', ['chest'], {});
  d = P.togglePart(d, 'triceps', {});
  assert.deepEqual(d.moves, P.generate(['chest', 'triceps'], {}));
  d = { ...d, moves: P.swap(d.moves, 0) };
  const first = d.moves[0].name;
  assert.notEqual(first, 'Bench press');
  d = P.togglePart(d, 'biceps', {});
  assert.equal(d.moves[0].name, first);
  assert.ok(d.moves.some((m) => m.part === 'biceps') && unique(d.moves));
  d = P.togglePart(d, 'chest', {});
  assert.ok(!d.moves.some((m) => m.part === 'chest'));
  const own = { name: 'My move', sets: 2, reps: 9 };
  assert.ok(P.rebuild({ ...d, moves: [...d.moves, own] }, {}, 1).moves.includes(own));
});
test('swap never repeats an exercise', () => {
  let w = P.generate(['forearms', 'traps'], {});
  for (let i = 0; i < 40; i++) { w = P.swap(w, i % w.length); assert.ok(unique(w)); }
  const own = [{ name: 'My move', sets: 1, reps: 5 }];
  assert.equal(P.swap(own, 0), own);
});
test('adding to a day keeps what is there and fills in weights', () => {
  const s = { ...freshState('2026-12-01'), bests: { bench: { weight: 200, reps: 1 } } };
  const moves = P.generate(['chest'], {});
  const day = P.addToDay(s, { ...emptyDay(), rest: true }, 'Chest day', moves);
  assert.equal(day.title, 'Chest day'); assert.equal(day.rest, false);
  assert.equal(day.exercises[0].sets[0].b, 150);
  assert.equal(P.addToDay(s, day, 'x', moves), day);
  assert.equal(P.addToDay(s, day, 'x', P.generate(['back'], {})).title, 'Chest day');
});
