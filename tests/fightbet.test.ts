import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as D from '../src/degen.ts';
import { LIFTS, liftByName, PARTS } from '../src/strength.ts';

test('American odds and what they pay', () => {
  assert.deepEqual([0.5, 0.4, 0.6, 0.65, 0.92, 0.08].map(D.american), [100, 150, -150, -186, -1150, 1150]);
  assert.equal(D.payout(50, 150), 75); assert.equal(D.payout(150, -150), 100); assert.equal(D.payout(50, 100), 50); assert.equal(D.line(-150), '−150'); assert.equal(D.line(150), '+150'); assert.equal(D.flip(100), 100);
});
test('the biggest bet is covered by both people, and one more would not be', () => {
  for (const odds of [100, 150, 1150, -101, -186, -1150]) for (const mine of [0, 1, 7, 40, 140]) for (const theirs of [0, 1, 7, 40, 140]) {
    const most = D.mostBet(odds, mine, theirs), ok = (b: number) => b <= mine && D.payout(b, odds) <= theirs && D.payout(b, odds) >= 1;
    assert.ok(most ? ok(most) && !ok(most + 1) : ![...Array(mine + 1).keys()].some((b) => b && ok(b)), `${odds} ${mine} ${theirs} ${most}`);
  }
});
test('a fight for points ends the way the server said, and looks the same on both phones', () => {
  const [a, b] = D.bots(7);
  for (let seed = 1; seed < 200; seed++) for (const winner of [0, 1] as const) {
    const f = D.fight(a, b, D.seeded(seed), { chance: 0.3, winner });
    assert.equal(f.winner, winner); assert.equal(f.upset, winner === 0); assert.deepEqual(f, D.fight(a, b, D.seeded(seed), { chance: 0.3, winner }));
  }
});
test('who has something waiting', () => {
  const f = { sender: 'a', rival: 'b', state: 'open', seen: false } as D.FightBet;
  assert.equal(D.fightsWaiting([f], 'b', false), 1); assert.equal(D.fightsWaiting([f], 'b', true), 0); assert.equal(D.fightsWaiting([f], 'a', false), 0);
  assert.equal(D.fightsWaiting([{ ...f, state: 'done' }], 'a', false), 1); assert.equal(D.fightsWaiting([{ ...f, state: 'done', seen: true }], 'a', false), 0);
});
test('the server knows the same lift names and body parts', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261231010000_fight_bets.sql', import.meta.url), 'utf8');
  const names = [...sql.matchAll(/\('([a-z0-9 ]+)', '([^']+)'\)/g)];
  for (const [, alias, name] of names) assert.equal(liftByName(alias)?.name, name, alias);
  assert.deepEqual([...new Set(names.map((x) => x[2]))].sort(), Object.values(LIFTS).map((l) => l.name).sort());
  assert.ok(sql.includes(`'{${PARTS.map((p) => p.id).join(',')}}'`));
});
