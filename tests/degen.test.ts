import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as D from '../src/degen.ts';
import { freshState } from '../src/seed.ts';

const c = (rank: number, suit: D.Card['suit'] = 0): D.Card => ({ rank, suit });
/** A repeatable stand-in for Math.random. */
const seeded = (n: number): D.Rng => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; };
const hand = (you: number[], dealer: number[], deck: number[] = []): D.Hand => ({ you: you.map((r) => c(r)), dealer: dealer.map((r) => c(r)), deck: deck.map((r) => c(r)), bet: 100 });

test('aces count as 11 until that busts', () => {
  assert.deepEqual(D.total([c(1), c(13)]), { n: 21, soft: true });
  assert.deepEqual(D.total([c(1), c(1), c(9)]), { n: 21, soft: true });
  assert.deepEqual(D.total([c(1), c(10), c(9)]), { n: 20, soft: false });
});
test('blackjack pays 3 to 2, ties push, and the dealer can have one too', () => {
  assert.equal(D.net(D.opening(hand([1, 13], [9, 9]))), 150);
  assert.equal(D.net(D.opening(hand([1, 13], [1, 10]))), 0);
  assert.equal(D.net(D.opening(hand([10, 9], [1, 10]))), -100);
  assert.equal(D.opening(hand([10, 9], [10, 9])).result, undefined);
});
test('hitting, standing and doubling', () => {
  assert.equal(D.hit(hand([10, 6], [10, 7], [10])).result, 'bust');
  assert.equal(D.net(D.hit(hand([10, 6], [10, 7], [5]))), 100, '21 stands by itself');
  assert.equal(D.stand(hand([10, 8], [1, 6])).result, 'win', 'dealer stands on a soft 17');
  assert.equal(D.stand(hand([10, 8], [10, 2], [4, 10])).result, 'win', 'dealer draws to 17 and can bust');
  const d = D.double(hand([6, 5], [10, 7], [9]));
  assert.equal(D.net(d), 200); assert.equal(d.you.length, 3);
});
test('a deal uses 52 different cards', () => {
  const h = D.deal(10, seeded(3)), all = [...h.you, ...h.dealer, ...h.deck].map((x) => `${x.rank}-${x.suit}`);
  assert.equal(new Set(all).size, 52);
});
test('roulette pays what a single-zero wheel pays', () => {
  assert.deepEqual([...D.WHEEL].sort((a, b) => a - b), Array.from({ length: 37 }, (_, i) => i));
  assert.equal(D.WHEEL.filter((n) => D.colorOf(n) === 'red').length, 18);
  assert.equal(D.settle({ 17: 10 }, 17), 350); assert.equal(D.settle({ 17: 10, red: 10 }, 18), 0);
  for (const k of Object.keys(D.SPOTS)) assert.equal(D.SPOTS[k].wins(0), false, k);
  // Every bet loses 1/37 on average, no more and no less.
  for (const k of [...Object.keys(D.SPOTS), '0', '36']) assert.equal(D.WHEEL.reduce((sum, n) => sum + D.settle({ [k]: 37 }, n), 0), -37, k);
});

const T = '2026-12-30';
const log = (lb: number, days = 1) => {
  const s = freshState('2026-11-01');
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.UTC(2026, 11, 30 - i)).toISOString().slice(0, 10);
    s.days[d] = { title: '', finished: true, rest: false, note: '', progress: Object.fromEntries(s.goals.map((g) => [g.id, g.target])), exercises: [{ id: 'x', name: 'Bench press', kind: 'strength', sets: [{ a: 1, b: lb, done: true }, { a: 1, b: 900, done: false }] }] };
  }
  return s;
};
test('a fighter comes from ticked sets, shared levels and points in the range', () => {
  const f = D.fighter('a', 'Ana', log(200, 10), { figure: 'male', parts: { chest: 2 } }, T, 7);
  assert.deepEqual(f.lifts, [{ name: 'Bench press', max: 200 }]); assert.equal(f.points, 700); assert.equal(f.form, 100);
  assert.equal(D.fighter('a', 'Ana', log(200, 10), null, T, 30).points, 1000);
  assert.equal(D.fighter('a', 'Ana', undefined, null, T, 7).power, 0);
});
test('stronger lifts or more points win more, and upsets stay small but possible', () => {
  const strong = D.fighter('a', 'A', log(400, 7), null, T, 7), weak = D.fighter('b', 'B', log(100, 7), null, T, 7), lazy = D.fighter('c', 'C', log(400, 1), null, T, 7);
  assert.ok(D.chance(strong, weak) > 0.6 && D.chance(strong, weak) <= 0.92);
  assert.ok(D.chance(strong, lazy) > 0.6); assert.equal(D.chance(strong, strong), 0.5);
  assert.ok(Math.abs(D.chance(strong, weak) + D.chance(weak, strong) - 1) < 1e-9);
  const rng = seeded(7); let won = 0; const n = 4000;
  for (let i = 0; i < n; i++) won += D.fight(strong, weak, rng).winner === 0 ? 1 : 0;
  assert.ok(Math.abs(won / n - D.chance(strong, weak)) < 0.03);
});
test('every fight adds up: one knockout, by the winner, last, and the one with more points hits harder', () => {
  const rng = seeded(11), [larry, gains, chad] = D.bots(7), hits: Record<string, number[]> = { more: [], less: [] };
  for (let i = 0; i < 900; i++) {
    const [a, b] = [[larry, gains], [gains, chad], [chad, larry]][i % 3], f = D.fight(a, b, rng), end = f.blows.at(-1)!;
    assert.equal(end.by, f.winner); assert.equal(end.hp[1 - f.winner], 0); assert.ok(end.hp[f.winner] > 0);
    f.blows.slice(0, -1).forEach((x) => assert.ok(x.hp[0] > 0 && x.hp[1] > 0));
    assert.ok(f.blows.every((x) => x.text && !/undefined|NaN/.test(x.text) && Number.isInteger(x.damage)));
    const more = a.points > b.points ? 0 : 1;
    f.blows.forEach((x) => { if (x.damage) hits[x.by === more ? 'more' : 'less'].push(x.damage); });
    assert.equal(f.blows.some((x) => x.big && x.by !== more), false);
  }
  const avg = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  assert.ok(avg(hits.more) > avg(hits.less) * 1.3, `${avg(hits.more)} vs ${avg(hits.less)}`);
});

test('you can bet a fifth of what you earned, plus winnings, minus losses', () => {
  assert.equal(D.room(203, 0), 40); assert.equal(D.room(203, -40), 0); assert.equal(D.room(203, 15), 55); assert.equal(D.room(100, -40), 0);
});
