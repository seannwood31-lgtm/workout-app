import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const dir = new URL('../public/readings/', import.meta.url);
type Day = { name: string; gospel: { ref: string; text: string }; others: { kind: string; ref: string; text: string }[] };
const all: Record<string, Day> = Object.assign({}, ...readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))));

test('every day has a Gospel, a first reading and a psalm, with clean text', () => {
  for (let d = new Date('2026-12-01T00:00:00Z'); d.toISOString() < '2028'; d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10), r = all[key];
    assert.ok(r?.name && /^(Matthew|Mark|Luke|John) \d/.test(r.gospel.ref), key);
    assert.deepEqual(r.others.slice(0, 2).map((o) => o.kind), ['First reading', 'Psalm'], key);
    for (const p of [r.gospel, ...r.others]) assert.ok(p.text.length > 60 && !/[\\|]|strong=|\bG\d{3,}|undefined| {2}/.test(p.text), `${key} ${p.ref} ${p.text.slice(0, 80)}`);
  }
});
test('Sundays and feasts have the right Gospel', () => {
  const g = (d: string) => all[d].gospel.ref;
  assert.deepEqual(['2026-12-25', '2027-01-01', '2027-02-10', '2027-03-28', '2027-05-09', '2027-05-16', '2027-08-15', '2027-11-01', '2027-11-25', '2027-12-08'].map(g),
    ['John 1:1-18', 'Luke 2:16-21', 'Matthew 6:1-6, 16-18', 'John 20:1-9', 'Mark 16:15-20', 'John 20:19-23', 'Luke 1:39-56', 'Matthew 5:1-12a', 'Luke 17:11-19', 'Luke 1:26-38']);
});
test('psalms are numbered the Catholic way', () => {
  // Psalm 51:3 in the lectionary is 51:1 in most English Bibles.
  assert.ok(all['2027-02-10'].others.find((o) => o.kind === 'Psalm')!.text.startsWith('Have mercy on me, God'));
});
