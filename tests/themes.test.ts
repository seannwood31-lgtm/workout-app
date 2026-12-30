import assert from 'node:assert/strict';
import { test } from 'node:test';
import { THEMES } from '../src/themes.ts';

const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((n, x, i) => n + x * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
test('text is readable in every theme', () => {
  for (const t of Object.values(THEMES)) {
    for (const [what, a, b] of [['button', t.onMain, t.main], ['link', t.link, '#ffffff'], ['header', t.onHead, t.head], ['quiet header', t.headPale, t.head], ['highlight', t.onAccent, t.accent], ['group header', '#d5d9e2', t.panel]])
      assert.ok(contrast(a, b) >= 4.5, `${t.name} ${what}: ${contrast(a, b).toFixed(2)}`);
    assert.ok(contrast(t.accent, t.head) >= 3, `${t.name} ring`);
  }
});
