// Packs the web build into one HTML file, preview/index.html, for sharing a link to try.
import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
execSync('npx expo export -p web --clear', { stdio: 'inherit', env: { ...process.env, EXPO_PUBLIC_DEMO: '1' } });
let html = readFileSync('dist/index.html', 'utf8');
const src = html.match(/<script src="\/([^"]+)" defer><\/script>/);
const file = (path, type) => `"data:${type};base64,${readFileSync(`dist${path}`).toString('base64')}"`;
const js = readFileSync(`dist/${src[1]}`, 'utf8')
  .replace(/"\/assets\/[^"]+?\.ttf"/g, (m) => file(JSON.parse(m), 'font/ttf'))
  .replace(/"\/assets\/[^"]+?\/lifts\/[^"]+?\.png"/g, (m) => file(JSON.parse(m), 'image/png'))
  .replace(/"\/assets\/[^"]+?\/logo[^"]*?\.jpg"/g, (m) => file(JSON.parse(m), 'image/jpeg'))
  .replace(/<\/script/g, '<\\/script');
const months = Object.fromEntries(readdirSync('public/readings').map((f) => [f.slice(0, 7), JSON.parse(readFileSync(`public/readings/${f}`, 'utf8'))]));
html = html.replace(src[0], () => `<script type="application/json" id="readings">${JSON.stringify(months).replace(/</g, '\\u003c')}</script><script>${js}</script>`)
  .replace(/<link rel="(icon|apple-touch-icon|manifest)"[^>]*>/g, '')
  .replace(', viewport-fit=cover', '')
  .replace(/<title>.*?<\/title>/, '<title>S&amp;J Fitness</title>\n    <meta name="claude:search" content="S&amp;J Fitness, a phone app for training and daily discipline. Tabs for today (daily Gospel, prayer, habits, workout, food), body (strength levels, weight, records, exercise library), a calendar with reports, a group with points, challenges and prayer requests, and a lift and month planner.">');
rmSync('preview', { recursive: true, force: true });
mkdirSync('preview');
writeFileSync('preview/index.html', html);
console.log('preview/index.html', (html.length / 1e6).toFixed(1), 'MB');
