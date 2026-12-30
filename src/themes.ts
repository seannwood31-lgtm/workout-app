// Color themes. The sportsbook ones borrow colors only, never logos. Where a brand color is too
// light or dark to read text on, a nearby shade stands in; tests/themes.test.ts checks every pair.
export type Theme = {
  name: string;
  /** Buttons and finished things, and text on them. */
  main: string; onMain: string;
  /** The main color as text on white. */
  link: string;
  /** The top of the Today tab: ground, text, quiet text, empty ring. */
  head: string; onHead: string; headPale: string; headTrack: string;
  /** Highlights and progress on the header, and text on them. */
  accent: string; onAccent: string;
  /** The top of the Group tab. */
  panel: string;
};
const ink = '#15171c', white = '#ffffff';
export const THEMES = {
  plates: { name: 'Classic', main: '#1746d1', onMain: white, link: '#1746d1', head: '#1746d1', onHead: white, headPale: '#c9d6ff', headTrack: '#0d2f98', accent: '#ffc91f', onAccent: ink, panel: ink },
  fanduel: { name: 'FanDuel', main: '#0f6fd1', onMain: white, link: '#0f6fd1', head: '#1f375b', onHead: white, headPale: '#c5d5ea', headTrack: '#3a5480', accent: '#23c25e', onAccent: ink, panel: '#1f375b' },
  draftkings: { name: 'DraftKings', main: '#53d337', onMain: ink, link: '#277512', head: '#0d0f0d', onHead: white, headPale: '#c9d0c7', headTrack: '#343a33', accent: '#f46c22', onAccent: ink, panel: '#0d0f0d' },
  hardrock: { name: 'Hard Rock', main: '#5b2ad0', onMain: white, link: '#5b2ad0', head: '#25124f', onHead: white, headPale: '#d5c8f5', headTrack: '#4a338a', accent: '#f4c542', onAccent: ink, panel: '#25124f' },
  betmgm: { name: 'BetMGM', main: '#c6a667', onMain: ink, link: '#7a5f28', head: '#14120f', onHead: white, headPale: '#d9cfbd', headTrack: '#40392e', accent: '#d9bd84', onAccent: ink, panel: '#14120f' },
  fanatics: { name: 'Fanatics', main: '#d0301f', onMain: white, link: '#d0301f', head: '#09203f', onHead: white, headPale: '#c3d0e2', headTrack: '#2b4568', accent: '#f26a5c', onAccent: ink, panel: '#09203f' },
} satisfies Record<string, Theme>;
export type ThemeId = keyof typeof THEMES;
export const isTheme = (x: unknown): x is ThemeId => typeof x === 'string' && Object.hasOwn(THEMES, x);

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, part: number) =>
  '#' + rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * part).toString(16).padStart(2, '0')).join('');
/** Beginner to Elite on the body figure, light to dark. */
export const shades = (main: string) => [mix(main, white, 0.74), mix(main, white, 0.5), mix(main, white, 0.24), mix(main, '#000000', 0.06), mix(main, '#000000', 0.52)];
