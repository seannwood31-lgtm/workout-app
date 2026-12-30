// Packs the web build into one HTML file, preview/index.html, for sharing a link to try.
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
execSync('npx expo export -p web --clear', { stdio: 'inherit', env: { ...process.env, EXPO_PUBLIC_DEMO: '1' } });
let html = readFileSync('dist/index.html', 'utf8');
const src = html.match(/<script src="\/([^"]+)" defer><\/script>/);
const js = readFileSync(`dist/${src[1]}`, 'utf8')
  .replace(/"\/assets\/[^"]+?\.ttf"/g, (m) => `"data:font/ttf;base64,${readFileSync(`dist${JSON.parse(m)}`).toString('base64')}"`)
  .replace(/<\/script/g, '<\\/script');
html = html.replace(src[0], () => `<script>${js}</script>`)
  .replace(/<link rel="(icon|apple-touch-icon|manifest)"[^>]*>/g, '')
  .replace(', viewport-fit=cover', '')
  .replace('<title>Workout</title>', '<title>Workout app</title>\n    <meta name="claude:search" content="A phone workout tracker with four tabs: a daily plan with sets to tick off and goals, a tappable body figure that rates strength by muscle and suggests exercises, a month calendar of goals met, and a group page of weekly commitments. Bold colors with a choice of six color themes. Opens with sample data.">');
rmSync('preview', { recursive: true, force: true });
mkdirSync('preview');
writeFileSync('preview/index.html', html);
console.log('preview/index.html', (html.length / 1e6).toFixed(1), 'MB');
