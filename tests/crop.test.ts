import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fit, slide, square } from '../src/crop.ts';

test('a profile picture is always a square inside the photo, matching what the frame shows', () => {
  for (const p of [{ width: 900, height: 1200 }, { width: 1200, height: 700 }, { width: 500, height: 500 }]) for (const zoom of [1, 1.25, 4]) for (const [dx, dy] of [[0, 0], [5, 5], [-5, -5], [0.2, -0.3]]) {
    const v = slide(p, { x: 0.5, y: 0.5, zoom }, dx, dy), q = square(p, v), at = fit(p, v, 240);
    assert.equal(q.width, q.height); assert.ok(q.originX >= 0 && q.originY >= 0 && q.originX + q.width <= p.width && q.originY + q.height <= p.height);
    assert.ok(at.left <= 0.001 && at.top <= 0.001 && at.left + at.width >= 239.999 && at.top + at.height >= 239.999);
    assert.ok(Math.abs(-at.left * (p.width / at.width) - q.originX) < 1.5);
  }
});
test('dragging down shows more of the top', () => {
  const p = { width: 900, height: 1200 }, mid = { x: 0.5, y: 0.5, zoom: 1 };
  assert.equal(square(p, mid).originY, 150); assert.equal(square(p, slide(p, mid, 0, 1)).originY, 0);
});
