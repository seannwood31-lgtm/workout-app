import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { findMove, MORE, movesOf, PICTURED, pictureOf, searchMoves } from '../src/liftList.ts';
import { PARTS } from '../src/strength.ts';

const names = PARTS.flatMap((p) => movesOf(p).map((x) => x.name));
test('every lift has its picture, apart from a few with none that fits', () => {
  const none = [...new Set(names)].filter((n) => !PICTURED[n]);
  assert.deepEqual(none.sort(), ['Ball squeeze', 'Fingertip plank', 'Floor triceps extension', 'Towel curl', 'Towel wring', 'Wall slide']);
  assert.deepEqual(Object.keys(PICTURED).filter((n) => !names.includes(n)), []);
  const used = new Set(Object.values(PICTURED).map(([f]) => f)), listed = readFileSync(new URL('../src/pictures.ts', import.meta.url), 'utf8');
  for (const f of used) assert.ok(existsSync(new URL(`../assets/lifts/${f}.png`, import.meta.url)) && listed.includes(`'${f}':`), f);
  assert.equal(readdirSync(new URL('../assets/lifts/', import.meta.url)).filter((f) => f.endsWith('.png')).length, used.size);
});
test('the longer list adds new lifts, each with a tip', () => {
  const old = new Set(PARTS.flatMap((p) => [...p.moves, ...p.home]).map((x) => x.name)), more = Object.values(MORE).flat();
  assert.ok(Object.keys(MORE).every((id) => PARTS.some((p) => p.id === id)));
  assert.ok(more.every((x) => !old.has(x.name) && x.tip.endsWith('.') && x.sets > 0 && x.reps > 0));
  assert.equal(new Set(more.map((x) => x.name)).size, more.length);
});
test('search finds lifts by name or body part, however they are typed', () => {
  assert.equal(findMove(' bench PRESS ')?.part.id, 'chest');
  assert.equal(pictureOf('Something I made up'), undefined);
  assert.ok(searchMoves('push up').some((x) => x.moves.some((y) => y.name === 'Push-up')));
  assert.deepEqual(searchMoves('calves').map((x) => x.part.id), ['calves']);
  assert.equal(searchMoves('zzz').length, 0);
  assert.equal(searchMoves('').length, PARTS.length);
});
