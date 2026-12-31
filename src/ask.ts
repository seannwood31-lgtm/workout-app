// Reads a request like "chest twice a week, cardio daily, abs 3 days a week" and lays out a week. Pure rules, no React.
// There is no AI service behind it: it knows body parts, days, how often, and the ways people say them.
import type { Session } from './month.ts';
import { generate, type Levels, type Style } from './plan.ts';

export type Group = { name: string; parts: string[]; /** How much of a day it takes. */ load: number };
const LEGS = ['quads', 'hamstrings', 'glutes', 'calves'];
export const GROUPS: Record<string, Group> = {
  chest: { name: 'Chest', parts: ['chest'], load: 2 }, back: { name: 'Back', parts: ['back'], load: 2 }, shoulders: { name: 'Shoulders', parts: ['shoulders'], load: 2 },
  legs: { name: 'Legs', parts: LEGS, load: 2.5 }, arms: { name: 'Arms', parts: ['biceps', 'triceps'], load: 1.2 },
  biceps: { name: 'Biceps', parts: ['biceps'], load: 0.8 }, triceps: { name: 'Triceps', parts: ['triceps'], load: 0.8 }, forearms: { name: 'Forearms', parts: ['forearms'], load: 0.4 },
  abs: { name: 'Abs', parts: ['abs'], load: 0.4 }, obliques: { name: 'Obliques', parts: ['obliques'], load: 0.4 }, traps: { name: 'Traps', parts: ['traps'], load: 0.6 },
  lowerback: { name: 'Lower back', parts: ['lowerback'], load: 0.8 }, glutes: { name: 'Glutes', parts: ['glutes'], load: 1.5 }, quads: { name: 'Quads', parts: ['quads'], load: 1.8 },
  hamstrings: { name: 'Hamstrings', parts: ['hamstrings'], load: 1.5 }, inner: { name: 'Inner thighs', parts: ['inner'], load: 0.6 }, calves: { name: 'Calves', parts: ['calves'], load: 0.4 },
  push: { name: 'Push', parts: ['chest', 'shoulders', 'triceps'], load: 3 }, pull: { name: 'Pull', parts: ['back', 'traps', 'biceps'], load: 3 },
  upper: { name: 'Upper body', parts: ['chest', 'back', 'shoulders', 'biceps', 'triceps'], load: 3.5 }, lower: { name: 'Lower body', parts: LEGS, load: 3 },
  full: { name: 'Full body', parts: ['quads', 'chest', 'back', 'hamstrings', 'shoulders', 'abs'], load: 4 },
};
export const isCardio = (key: string) => key.startsWith('cardio:');
export const nameOf = (key: string) => (isCardio(key) ? key.slice(7) : GROUPS[key].name);

/** One thing someone asked for. key is a group above, or "cardio:Run". */
export type Want = { key: string; times?: number; /** Weekdays it has to be on. 0 is Monday. */ on: number[]; /** Weekdays it can't be on. */ off: number[]; /** On the days with lifting. */ after?: true };
export type Ask = {
  wants: Want[];
  /** How many days a week to lift. */
  days?: number;
  /** The only weekdays to train on. */
  only?: number[];
  rest: number[];
  minutes?: number;
  short?: boolean;
  place?: 'gym' | 'home' | 'none';
  /** 0 is January. */
  month?: number;
  /** Months after this one, when they said "next month". */
  ahead?: number;
  version: number;
  /** Where everything was before the last message, so a small change doesn't move the whole week. */
  was?: Record<string, number[]>;
};
export const newAsk = (): Ask => ({ wants: [], rest: [], version: 0 });
export type Week = { keys: string[] }[];

export const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const ALL = [0, 1, 2, 3, 4, 5, 6];

// ---- Reading the words -------------------------------------------------------------------------

const WORDS: Record<string, string> = {};
const say = (key: string, words: string) => { for (const w of words.split(' ')) WORDS[w] = key; };
say('chest', 'chest chests pec pecs pectorals bench benching'); say('back', 'back backs lat lats'); say('shoulders', 'shoulder shoulders delt delts deltoids');
say('legs', 'leg legs'); say('arms', 'arm arms'); say('biceps', 'bicep biceps bi bis'); say('triceps', 'tricep triceps tri tris'); say('forearms', 'forearm forearms grip');
say('abs', 'ab abs core abdominals abdominal stomach sixpack'); say('obliques', 'oblique obliques'); say('traps', 'trap traps'); say('glutes', 'glute glutes butt booty');
say('quads', 'quad quads squat squats'); say('hamstrings', 'hamstring hamstrings hammies hams'); say('calves', 'calf calves'); say('push', 'push'); say('pull', 'pull'); say('upper', 'upper'); say('lower', 'lower');
say('full', 'fullbody everything');
say('cardio:Cardio', 'cardio conditioning aerobic aerobics'); say('cardio:Run', 'run runs running jog jogs jogging treadmill sprint sprints'); say('cardio:Bike', 'bike bikes biking cycle cycling spin');
say('cardio:Walk', 'walk walks walking steps'); say('cardio:Swim', 'swim swims swimming'); say('cardio:Rowing', 'rowing rower'); say('cardio:Stair climber', 'stairmaster stairs'); say('cardio:Elliptical', 'elliptical');
say('cardio:Jump rope', 'jumprope'); say('cardio:HIIT', 'hiit'); say('cardio:Basketball', 'basketball hoop hoops'); say('cardio:Hike', 'hike hikes hiking');
say('cardio:Yoga', 'yoga'); say('cardio:Stretching', 'stretching'); say('cardio:Pilates', 'pilates'); say('cardio:Boxing', 'boxing kickboxing'); say('cardio:Soccer', 'soccer'); say('cardio:Tennis', 'tennis pickleball');
say('rest', 'rest rests resting off recovery recover'); say('train', 'train training workout workouts exercise exercising lift lifts lifting gym weights');
const DAYS: Record<string, number[]> = { weekday: [0, 1, 2, 3, 4], weekdays: [0, 1, 2, 3, 4], weekend: [5, 6], weekends: [5, 6], mwf: [0, 2, 4], tth: [1, 3] };
[['mon', 'monday'], ['tue', 'tues', 'tuesday'], ['wed', 'weds', 'wednesday'], ['thu', 'thur', 'thurs', 'thursday'], ['fri', 'friday'], ['sat', 'saturday'], ['sun', 'sunday']]
  .forEach((l, i) => l.forEach((w) => { DAYS[w] = [i]; if (w.length > 5) DAYS[`${w}s`] = [i]; }));
const NOT = new Set(['no', 'not', 'dont', 'without', 'skip', 'except', 'avoid', 'never', 'drop', 'remove', 'delete', 'cancel', 'cant', 'minus', 'excluding']);
const NUMBERS: Record<string, string> = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', fifteen: '15', twenty: '20', thirty: '30', forty: '40', fortyfive: '45', sixty: '60' };

/** Letters added, dropped, changed or swapped to get from one word to the other. */
const slips = (a: string, b: string) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i && j ? 0 : i + j)));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
};
const LONG = [...Object.keys(WORDS), ...Object.keys(DAYS)].filter((w) => w.length >= 6);
/** Real words that sit one letter from one of ours. */
const REAL = new Set(['things', 'should', 'putting', 'working', 'turning', 'morning', 'having', 'hitting', 'talking', 'making', 'taking', 'raining', 'boring', 'sitting', 'gaining', 'planning', 'getting', 'starting', 'stretch', 'stress']);
const fix = (w: string) => {
  if (w.length < 5 || /\d/.test(w) || WORDS[w] || DAYS[w] || NOT.has(w) || REAL.has(w)) return w;
  return LONG.find((x) => Math.abs(x.length - w.length) <= 2 && slips(w, x) <= (x.length >= 8 ? 2 : 1)) ?? w;
};

const clean = (text: string) => {
  let t = ` ${text.toLowerCase().replace(/[’‘]/g, "'").replace(/\b(don|can|won|didn|isn|shouldn)'t\b/g, 'dont').replace(/'s\b/g, '').replace(/'/g, '')} `;
  const to = (re: RegExp, x: string | ((m: string, n: string) => string)) => { t = typeof x === 'string' ? t.replace(re, x) : t.replace(re, x); };
  to(/\bforty[ -]five\b/g, '45');
  t = t.replace(/[a-z]+/g, (w) => NUMBERS[w] ?? w);
  to(/\bm ?[\/,-] ?w ?[\/,-] ?f\b/g, 'mwf'); to(/\bt(ue?)? ?[\/&-] ?th(u|ur|urs)?\b/g, 'tth');
  // Sets, reps, weights, times of day and dates aren't about the week.
  to(/\b\d+ ?x ?\d+\b/g, ' '); to(/\b\d+ ?(sets?|reps?|lbs?|pounds?|kgs?|am|pm|weeks?|years?|months?|miles?|calories|exercises|muscles?|people)\b( of \d+)?/g, ' '); to(/\b(at|by|around) \d+(:\d+)?\b/g, ' ');
  to(/\b(1 and a half|1\.5) hours?\b/g, '90 min'); to(/\bhalf an? hour\b/g, '30 min'); to(/\b(\d) ?(hours?|hrs?)\b/g, (_: string, n: string) => `${Number(n) * 60} min`); to(/\b(an|1) hour\b/g, '60 min'); to(/\b(\d+) ?-? ?(minutes?|mins?)\b/g, '$1 min');
  // Things that only look like a body part or a rest day.
  to(/\bthe rest of (the|my|this|january|february|march|april|may|june|july|august|september|october|november|december)\b/g, ' '); to(/\bthe rest\b/g, ' '); to(/\bback (to|into|in|on track|at it|and forth)\b/g, ' '); to(/\b(go|get|getting|going|come|coming|cut|came) back\b/g, ' ');
  to(/\brun (a|an|the|my|ppl|with|it)\b/g, ' $1 '); to(/\b(walk|run) me through\b/g, ' '); to(/\boff the\b|\bstart(ing)? off\b|\bbased off( of)?\b|\bbased on\b|\btake off\b|\bget off\b/g, (m: string) => (m === 'take off' ? ' remove ' : ' '));
  to(/\bsix ?pack\b|\b6 ?pack\b/g, 'abs'); to(/\bjump(ing)? rope\b/g, 'jumprope'); to(/\bstair ?(master|climber|climb|stepper)\b/g, 'stairmaster'); to(/\bhigh intensity\b/g, 'hiit');
  to(/\binner thighs?\b|\badductors?\b/g, ' innerthigh '); to(/\bthighs?\b/g, 'quads hamstrings'); to(/\bupper back\b/g, 'back'); to(/\blower back\b/g, ' lowback ');
  to(/\b(full|whole|total|entire)[ -]?bod(y|ies)\b|\ball (the )?(body parts?|muscle groups?|muscles)\b/g, 'fullbody'); to(/\b(upper|lower)[ -]bod(y|ies)\b/g, '$1');
  to(/\bppl\b/g, 'push pull legs'); to(/\b(work(ing)?|worked)[ -]?out\b/g, 'train'); to(/\b(days?) off\b/g, '$1 rest'); to(/\bbod(y|ies)\b/g, ' ');
  // How often.
  to(/\bmin (a|per|each) day\b(?=,? ?\d+ ?(x|days?|times))/g, 'min ');
  to(/\bonce or twice\b/g, 'twice'); to(/\b(\d) ?(-|to|or) ?(\d) ?(x|times?|days?)\b/g, '$3 $4');
  to(/\b(\d+) ?(x|times?|days?) (a|per|each|every|this|in a|out of the) month\b/g, (_: string, n: string) => ` ${Math.min(7, Math.max(1, Math.round(Number(n) / 4.3)))}x `);
  to(/\bonce (a|per|every|each) day\b|\b(all|7|every|each) (days? (of the week|a week|per week)|day|single day)\b|\beveryday\b|\bdaily\b|\ba day\b/g, ' 7x '); to(/\b(every|alternate) (other|2nd|second) day\b|\balternat(e|ing) days\b/g, ' 3x alternating ');
  to(/\bevery (train|workout|lift|gym|lifting|training)( ?(day|session)s?)?\b|\b(after|before|with|end of) (each|every|my|all|the|all my) (train|workouts?|lifts?|lifting|gym|sessions?)( ?(day|session)s?)?\b|\b(on|after) (lifting|workout|training|gym) days\b/g, ' afterlift ');
  to(/\b(once|1 time)\b/g, '1x'); to(/\b(twice|couple( of)? times|couple( of)? days|both days)\b/g, '2x'); to(/\bfew (times|days)\b/g, '3x'); to(/\bthrice\b/g, '3x');
  to(/\b(\d) ?-? ?days? (a |per )?(week )?(split|plan|program|routine|schedule|layout)\b/g, 'train $1x ,'); to(/\b(\d) ?-? ?(times?|days?|x|sessions?)\b/g, ' $1x '); to(/\bx ?(\d)\b/g, ' $1x ');
  to(/\b(a|per|each|every|1|the|this|in a) weeks?\b|\bweekly\b|\bof the week\b|\bin the week\b/g, ' ');
  return t;
};

type Item = { t: 'P'; keys: string[] } | { t: 'S'; n?: number; days?: number[]; after?: true; each?: true } | { t: ',' | '&' | '.' | '!' } | { t: 'M'; min: number };
const read = (text: string): Item[] => {
  const words = clean(text).replace(/([,;:.!?\n&+()])/g, ' $1 ').replace(/ - /g, ' to ').replace(/\//g, ' & ').replace(/([a-z])-([a-z])/g, '$1 to $2').split(/[ \t]+/).filter(Boolean).map(fix), out: Item[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i], range = ['to', 'through', 'thru', 'til', 'until'].includes(words[i + 1]) ? DAYS[words[i + 2]] : undefined, n = w.match(/^(\d+)x?$/);
    if (w === 'innerthigh') out.push({ t: 'P', keys: ['inner'] });
    else if (w === 'lowback') out.push({ t: 'P', keys: ['lowerback'] });
    else if (DAYS[w] && range) { const a = DAYS[w][0], b = range.at(-1)!; out.push({ t: 'S', days: ALL.filter((d) => (a <= b ? d >= a && d <= b : d >= a || d <= b)) }); i += 2; }
    else if (DAYS[w]) out.push({ t: 'S', days: DAYS[w] });
    else if (w === 'afterlift') out.push({ t: 'S', after: true });
    else if (n && words[i + 1] === 'min') { out.push({ t: 'M', min: Number(n[1]) }); i++; }
    else if (n && Number(n[1]) >= 1 && Number(n[1]) <= 7) out.push({ t: 'S', n: Number(n[1]) });
    else if (w === 'each' || w === 'both') { const last = out.at(-1); if (last?.t === 'S') last.each = true; }
    else if (NOT.has(w)) out.push({ t: '!' });
    else if (WORDS[w]) out.push({ t: 'P', keys: [WORDS[w]] });
    else if (',;:()'.includes(w) || w === 'with' || w === 'then' || w === 'plus' || w === 'but') out.push({ t: ',' });
    else if (w === 'and' || w === '&' || w === '+' || w === 'or' || w === 'also') out.push({ t: '&' });
    else if ('.!?\n'.includes(w)) out.push({ t: '.' });
  }
  return out;
};
const gap = (x?: Item) => x?.t === ',' || x?.t === '&';

type Said = { keys: string[]; n?: number; days: number[]; off: number[]; after?: true; neg?: true };
/** Pairs each body part with the days or the number of times said next to it, whichever came first. */
const pair = (all: Item[]): { said: Said[]; minutes?: number; length?: number } => {
  const said: Said[] = [];
  let minutes: number | undefined, length: number | undefined;
  const items = all.filter((x, i) => {
    if (x.t !== 'M') return true;
    // Minutes belong to the nearest thing named: cardio, or else the whole workout.
    const near = [...all.slice(0, i).reverse(), ...all.slice(i)].filter((y) => y.t === 'P' || y.t === '.'), before = all.slice(0, i).reverse().find((y) => y.t === 'P' || y.t === '.'), next = all.slice(i + 1).find((y) => y.t === 'P' || y.t === '.');
    if ([before, next].some((y) => y?.t === 'P' && isCardio(y.keys[0])) || (near.length === 0 && all.length === 1)) minutes = x.min; else length = x.min;
    return false;
  });
  const add = (keys: string[], s: Item[], neg = false, not: number[] = []) => {
    const out: Said = { keys, days: [], off: [...not], ...(neg ? { neg: true } : {}) };
    for (const x of s) if (x.t === 'S') { if (x.n) out.n = Math.max(out.n ?? 0, x.n); if (x.days) out.days.push(...x.days); if (x.after) out.after = true; }
    said.push(out);
  };
  /** "Push pull legs 6 days a week" is six days in all, not six of each. */
  const split = (keys: string[], s: Item[], n: number, not: number[] = []) => {
    const set = ['push pull legs', 'upper lower'].find((x) => x.split(' ').every((k) => keys.includes(k)))?.split(' ');
    if (!set || n < set.length) return add(keys, s, false, not);
    add(['train'], s);
    add(keys, n % set.length ? [] : [{ t: 'S', n: n / set.length }], false, not);
  };
  let i = 0;
  const run = (kind: 'P' | 'S') => {
    const from = i;
    let end = i;
    // Rest never shares a run with body parts: "Friday arms, rest on the weekend".
    const rests = (x: Item) => x.t === 'P' && x.keys[0] === 'rest';
    while (i < items.length && (items[i].t === kind || gap(items[i])) && !(i > from && kind === 'P' && end > from && rests(items[i]) !== rests(items[from]) && !gap(items[i]))) { if (items[i].t === kind) end = i + 1; i++; }
    i = end;
    return items.slice(from, end);
  };
  const keysOf = (l: Item[]) => l.flatMap((x) => (x.t === 'P' ? x.keys : []));
  const skip = () => { while (gap(items[i])) i++; };
  /** Leading days or counts that turn out to belong to what comes after them. */
  let held: Item[] = [];
  while (i < items.length || held.length) {
    if (!held.length) { skip(); if (i >= items.length) break; }
    const x = items[i];
    if (!held.length && x.t === '.') { i++; continue; }
    if (!held.length && x.t === '!') {
      i++; skip();
      // "no legs, chest twice": the no stops at the comma, and at a part that comes with its own count.
      const p: Item[] = [];
      while (items[i]?.t === 'P' || (items[i]?.t === '&' && items[i + 1]?.t === 'P')) p.push(items[i++]);
      let s = items[i]?.t === 'S' ? run('S') : [];
      if (p.length && s.some((y) => y.t === 'S' && y.n)) { i -= s.length + p.length - 1; p.length = 1; s = []; }
      // "no cardio on Sunday", "not on Sunday", "no legs"
      if (p.length || s.length) add(keysOf(p).length ? keysOf(p) : ['train'], s, true);
      continue;
    }
    if (held.length || x.t === 'S') {
      const s = held.length ? held : run('S'); held = [];
      const sep = items[i]; skip();
      const count = s.every((y) => y.t !== 'S' || (y.n && !y.each && !y.days));
      // "5 days a week, chest twice": the first count is about the whole week. Said without commas, it is when the next count is smaller.
      if (items[i]?.t !== 'P' || (count && sep?.t === ',' && !keysOf([items[i]]).includes('rest'))) { add(['train'], s); continue; }
      const back = i;
      let p = run('P');
      const next = items[i], most = Math.max(0, ...s.map((y) => (y.t === 'S' ? y.n ?? 0 : 0)));
      const stop = items.findIndex((y, j) => j >= i && y.t === '.'), end = items.slice(back, stop < 0 ? undefined : stop).filter((y) => !gap(y)).at(-1);
      if (count && end?.t === 'S' && !p.some((y) => y.t === ',') && next?.t === 'S' && next.n && next.n <= most && keysOf(p)[0] !== 'rest') { i = back; add(['train'], s); continue; }
      const seps = p.map((y) => y.t), cut = Math.max(seps.lastIndexOf(','), count ? seps.lastIndexOf('&') : -1);
      // "Monday chest, back twice a week": the part after the comma has its own count.
      if (cut > 0 && next?.t === 'S') { i -= p.length - cut; p = p.slice(0, cut); }
      split(keysOf(p), s, Math.max(0, ...s.map((y) => (y.t === 'S' ? y.n ?? 0 : 0))));
      continue;
    }
    if (x.t === 'P') {
      const p = run('P');
      const save = i; skip();
      let s = items[i]?.t === 'S' ? run('S') : (i = save, [] as Item[]);
      const after = items[i];
      if (s.length && after?.t === 'P') {
        const from = i, q = run('P'), then = items[i]; i = from;
        const off = keysOf(q)[0] === 'rest' && !keysOf(p).includes('rest');
        if (off || then?.t !== 'S') {
          // "back twice a week, Sunday off" and "chest Monday, Tuesday back"
          const kinds = s.map((y) => (y.t === 'S' ? (y.n ? 'n' : 'd') : '')), flip = kinds.findIndex((k, j) => k === 'd' && kinds.slice(0, j).includes('n'));
          const comma = s.map((y) => y.t).lastIndexOf(','), and = s.map((y) => y.t).lastIndexOf('&');
          const cut = flip > 0 ? flip : comma > 0 ? comma + 1 : and > 0 ? and + 1 : save < i && gap(items[save]) ? 0 : -1;
          if (cut >= 0) { held = s.slice(cut).filter((y) => y.t === 'S'); s = s.slice(0, cut); }
        }
      }
      const not: number[] = [];
      // "cardio daily but not Sunday"
      if (!held.length) {
        const save2 = i; skip();
        if (items[i]?.t === '!') { let j = i + 1; while (gap(items[j])) j++; if (items[j]?.t === 'S' && items[j + 1]?.t !== 'P') { i = j; for (const y of run('S')) if (y.t === 'S') not.push(...(y.days ?? [])); } else i = save2; } else i = save2;
      }
      const keys = keysOf(p), n = Math.max(0, ...s.map((y) => (y.t === 'S' ? y.n ?? 0 : 0)));
      split(keys, s, n, not);
      continue;
    }
    i++;
  }
  return { said, minutes, length };
};

const uniq = (l: number[]) => [...new Set(l)].sort((a, b) => a - b);
const put = (ask: Ask, w: Want): Ask => ({ ...ask, wants: ask.wants.some((x) => x.key === w.key) ? ask.wants.map((x) => (x.key === w.key ? w : x)) : [...ask.wants, w] });

/** What a message did, so the reply can say so. */
export type Heard = { ask: Ask; /** false when nothing in it was about the plan. */ ok: boolean; yes?: boolean; fresh?: boolean; /** Things to say back. */ notes: string[] };
/** Applies one message to what was asked so far. */
export const hear = (old: Ask, text: string, today: string): Heard => {
  const low = ` ${text.toLowerCase().replace(/[’']/g, '')} `, notes: string[] = [];
  if (/\b(start (over|again|fresh)|reset|clear (it|everything)|new plan|scratch that)\b/.test(low)) {
    const rest = low.replace(/.*\b(start (over|again|fresh)|reset|clear (it|everything)|new plan|scratch that)\b/, '');
    const again = hear(newAsk(), rest, today);
    return { ...again, ok: true, fresh: !again.ask.wants.length && !again.ask.days };
  }
  let ask: Ask = { ...old, wants: old.wants.map((w) => ({ ...w })) }, ok = false;
  const had = old.wants.length > 0 || !!old.days || !!old.only;
  if (had) { const { week } = layout(old); ask.was = Object.fromEntries(old.wants.map((w) => [w.key, ALL.filter((d) => week[d].keys.includes(w.key))])); }
  // The month, then its name is taken out so "march" or "may" can't confuse the rest.
  let words = low;
  const m = MONTHS.findIndex((x, i) => new RegExp(i === 4 || i === 2 ? `\\b(in|for|of|this|next|entire|whole) (the month of )?${x}\\b` : `\\b(${x}|${x.slice(0, 3)}${i === 8 ? '|sept' : ''})\\b`).test(low));
  if (m >= 0) { ask.month = m; ask.ahead = undefined; ok = had; words = words.replace(new RegExp(`\\b(${MONTHS[m]}|${MONTHS[m].slice(0, 3)}|sept)\\b( \\d+(st|nd|rd|th)?)?`, 'g'), ' '); }
  else if (/\bnext month\b/.test(low)) { ask.ahead = 1; ask.month = undefined; ok = had; } else if (/\bthis month\b/.test(low)) { ask.ahead = 0; ask.month = undefined; ok = had; }
  if (/\b(no equipment|without equipment|body ?weight( only)?|calisthenics)\b/.test(low)) { ask.place = 'none'; ok = had; words = words.replace(/\b(no|without) equipment\b/g, ' '); }
  else if (/\b(at home|home gym|home workouts?|only (have )?dumbbells|dumbbells only|just dumbbells)\b/.test(low)) { ask.place = 'home'; ok = had; words = words.replace(/home gym/g, ' '); }
  else if (/\b(at|in|to) (the|a|my) gym\b/.test(low) && had && /^\s*(\w+\s+){0,6}gym\W*$/.test(low)) { ask.place = 'gym'; ok = true; words = words.replace(/\bgym\b/g, ' '); }
  if (/\b(shorter|quick(er)?|short workouts?|less time)\b/.test(low)) { ask.short = true; ok = had; } else if (/\b(longer|more time)\b/.test(low)) { ask.short = false; ok = had; }
  if (had && /\b(different|new|other|change( up)? the|switch up( the)?|mix up( the)?) (exercises?|workouts?|lifts?|moves?)\b/.test(low)) { ask.version++; return { ask, ok: true, notes: ['Same days, with different exercises.'] }; }

  // "move chest to Friday", "move back from Tuesday to Thursday", "swap Monday and Thursday", "swap chest and back"
  if (had && /\b(move|swap|switch|change|put|shift)\b/.test(low)) {
    const items = read(words.replace(/\b(from|to|with|for|and|on)\b/g, ' , ')), days = items.flatMap((x) => (x.t === 'S' && x.days?.length === 1 ? x.days : [])), keys = items.flatMap((x) => (x.t === 'P' ? x.keys : [])).filter((k) => k !== 'train' && k !== 'rest');
    const week = layout(ask).week, at = (k: string) => ALL.filter((d) => week[d].keys.includes(k)), swap = /\b(swap|switch)\b/.test(low), pin = (key: string, on: number[]) => { ask = put(ask, { key, times: on.length, on: uniq(on), off: [] }); };
    if (swap && days.length === 2 && !keys.length) {
      const [a, b] = days, flip = (d: number) => (d === a ? b : d === b ? a : d);
      for (const k of new Set(week.flatMap((d) => d.keys))) pin(k, at(k).map(flip));
      ask.rest = ask.rest.map(flip); if (ask.only) ask.only = uniq(ask.only.map(flip));
      return { ask, ok: true, notes: [`${DAY[a]} and ${DAY[b]} are swapped.`] };
    }
    if (swap && keys.length === 2 && !days.length && keys.every((k) => at(k).length)) {
      const [a, b] = keys.map(at); pin(keys[0], b); pin(keys[1], a);
      return { ask, ok: true, notes: [`${nameOf(keys[0])} and ${nameOf(keys[1]).toLowerCase()} traded days.`] };
    }
    const own = keys[0], now = own && !isCardio(own) ? at(own) : own ? at(own) : [];
    if (keys.length === 1 && now.length && (days.length === 1 || days.length === 2)) {
      const to = days.at(-1)!, from = days.length === 2 ? days[0] : now.includes(to) ? to : now.reduce((x, d) => (Math.abs(d - to) < Math.abs(x - to) ? d : x), now[0]);
      if (now.includes(to)) return { ask: old, ok: true, notes: [`${nameOf(own)} is already on ${DAY[to]}.`] };
      if (now.includes(from)) {
        pin(own, now.map((d) => (d === from ? to : d)));
        ask.rest = ask.rest.filter((d) => d !== to); if (ask.only && !ask.only.includes(to)) ask.only = uniq([...ask.only, to]);
        return { ask, ok: true, notes: [`${nameOf(own)} is on ${DAY[to]} now.`] };
      }
      return { ask: old, ok: true, notes: [`${nameOf(own)} isn't on ${DAY[from]}. It's on ${list(now.map((d) => DAY[d]))}.`] };
    }
  }

  const { said, minutes, length } = pair(read(words)), more = /\b(another|extra|1 more|one more|more|additional)\b/.test(low), less = /\b(less|fewer)\b/.test(low), plus = more || /\badd\b/.test(low);
  if (minutes !== undefined) { ask.minutes = Math.min(180, minutes); ok = ok || had || said.some((x) => x.keys.some(isCardio)); }
  if (length !== undefined) { ask.short = length <= 45; ok = ok || had; }
  const seen = new Set<string>();
  for (const x of said) {
    const parts = x.keys.filter((k) => k !== 'train' && k !== 'rest'), days = uniq(x.days);
    // "push pull legs" said together is one split, and so is "upper lower".
    if (!parts.length) {
      const resting = x.keys.includes('rest') !== !!x.neg;
      if (days.length) {
        ok = true;
        if (resting) { ask.rest = uniq([...ask.rest, ...days]); if (ask.only) ask.only = ask.only.filter((d) => !days.includes(d)); ask.wants = ask.wants.map((w) => ({ ...w, on: w.on.filter((d) => !days.includes(d)) })); }
        else if (had && days.length < 7 && (plus || /\b(also|too)\b/.test(low))) { ask.rest = ask.rest.filter((d) => !days.includes(d)); if (ask.only) ask.only = uniq([...ask.only, ...days]); }
        else if (days.length < 7) { ask.only = days; ask.rest = ask.rest.filter((d) => !days.includes(d)); ask.days = undefined; }
      }
      if (x.n) { ok = true; ask.days = resting ? 7 - x.n : x.n; if (!days.length) ask.only = undefined; }
      continue;
    }
    ok = true;
    for (const key of new Set(parts)) {
      const w = ask.wants.find((y) => y.key === key) ?? (isCardio(key) ? ask.wants.find((y) => isCardio(y.key) && key === 'cardio:Cardio') : undefined);
      if (x.neg) {
        if (days.length && days.length < 7) { if (w) ask = put(ask, { ...w, on: w.on.filter((d) => !days.includes(d)), off: uniq([...w.off, ...days]), times: w.times && Math.min(w.times, 7 - days.length) }); else ask = put(ask, { key, on: [], off: days }); }
        else {
          const gone = ask.wants.filter((y) => y.key === key || (key === 'cardio:Cardio' && isCardio(y.key)));
          if (!gone.length && had) notes.push(`${nameOf(key)} wasn't in the plan.`);
          ask.wants = ask.wants.filter((y) => !gone.includes(y));
        }
        continue;
      }
      const again = seen.has(key); seen.add(key);
      const bare = !x.n && !days.length && !x.after;
      if (w && bare && !again && (more || less || plus)) { const now = ALL.filter((d) => layout(ask).week[d].keys.includes(w.key)).length; ask = put(ask, { ...w, times: Math.max(1, Math.min(7, now + (less ? -1 : 1))) }); continue; }
      if (w && bare && x.off.length) { ask = put(ask, { ...w, on: w.on.filter((d) => !x.off.includes(d)), off: uniq([...w.off, ...x.off]) }); continue; }
      if (w && bare) continue;
      // The same part twice in one message adds up: "chest Monday, or chest twice a week".
      const join = w && (again || (plus && days.length && !x.n)), on = uniq([...(join ? w.on : []), ...days]);
      const times = x.n ?? (join ? w.times : undefined);
      ask.rest = ask.rest.filter((d) => !days.includes(d));
      if (ask.only && days.some((d) => !ask.only!.includes(d)) && !isCardio(key)) ask.only = uniq([...ask.only, ...days]);
      ask = put(ask, { key: w?.key ?? key, on, off: x.off, ...(x.after ? { after: true as const } : {}), ...(times || on.length ? { times: Math.max(times ?? 0, on.length) + (join && plus && !again && w.times && !on.every((d) => w.on.includes(d)) && w.times >= on.length ? 1 : 0) } : {}) });
    }
  }
  // Going to "4 days" drops days pinned by an earlier swap or move only if they no longer fit.
  const yes = !said.length && /\b(yes|yeah|yep|yup|looks? (good|great)|perfect|sounds good|save( it)?|do it|love it|thats it|good to go|ok(ay)?|lets go)\b/.test(low);
  return { ask, ok: ok || (yes && had), ...(yes && had ? { yes: true } : {}), notes };
};

// ---- Laying out the week -----------------------------------------------------------------------

export const list = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
const often = (n: number) => (n === 7 ? 'every day' : n === 1 ? 'once a week' : n === 2 ? 'twice a week' : `${n} days a week`);
const choose = (from: number[], n: number): number[][] => (n === 0 ? [[]] : from.length < n ? [] : [...choose(from.slice(1), n - 1).map((c) => [from[0], ...c]), ...choose(from.slice(1), n)]);
/** Splits for people who only say how many days. */
const USUAL: Record<number, [string, number][]> = { 1: [['full', 1]], 2: [['full', 2]], 3: [['full', 3]], 4: [['upper', 2], ['lower', 2]], 5: [['push', 1], ['pull', 1], ['legs', 1], ['upper', 1], ['lower', 1]], 6: [['push', 2], ['pull', 2], ['legs', 2]], 7: [['push', 2], ['pull', 2], ['legs', 2]] };
const BIG = new Set(['chest', 'back', 'shoulders', 'quads', 'hamstrings', 'glutes']);

/** How bad a week is: crowded days, the same muscle two days in a row, a day out for one small muscle, lifting on Sunday. */
const cost = (at: Map<string, number[]>) => {
  const day = ALL.map(() => ({ load: 0, parts: [] as string[] }));
  for (const [key, days] of at) for (const d of days) { day[d].load += GROUPS[key].load; day[d].parts.push(...GROUPS[key].parts); }
  let n = 0;
  for (const d of ALL) {
    const { load, parts } = day[d], next = day[(d + 1) % 7].parts, after = day[(d + 2) % 7].parts, own = new Set(parts);
    n += load * load + (load > 0 && load < 1 ? 4 : 0) + (parts.length - own.size) * 8 + (load > 0 ? (d === 6 ? 7 : d === 5 ? 0.5 : 0) + d * 0.01 : 0);
    for (const p of own) n += (next.includes(p) ? (BIG.has(p) ? 12 : 1.5) : 0) + (after.includes(p) && BIG.has(p) ? 0.6 : 0);
  }
  return n;
};
export type Layout = { week: Week; /** Short lines about guesses and anything that didn't fit. */ notes: string[] };
export const layout = (ask: Ask): Layout => {
  const notes: string[] = [], open = ALL.filter((d) => !ask.rest.includes(d));
  let lifts = ask.wants.filter((w) => !isCardio(w.key));
  const cardio = ask.wants.filter((w) => isCardio(w.key)), days = ask.only?.length ?? ask.days;
  const heavy = lifts.some((w) => GROUPS[w.key].load >= 1);
  if (!heavy && days) {
    const n = Math.min(days, open.length);
    lifts = [...USUAL[Math.max(1, n)].map(([key, times]): Want => ({ key, times, on: [], off: [] })), ...lifts];
    notes.push(`You didn't pick body parts, so I used ${list([...new Set(USUAL[Math.max(1, n)].map(([k]) => nameOf(k).toLowerCase()))])}.`);
  }
  const can = (w: Want) => open.filter((d) => !w.off.includes(d) && (!ask.only || ask.only.includes(d) || w.on.includes(d)));
  // Anything without a number gets one, and the reply says so.
  const always = lifts.filter((w) => w.after);
  lifts = lifts.filter((w) => !w.after);
  const loose = lifts.filter((w) => !w.times), left = (days ?? 0) - lifts.reduce((n, w) => n + (w.times ?? 0), 0);
  const each = new Map(loose.map((w, i) => [w.key, days ? Math.min(3, Math.max(1, Math.floor(left / loose.length) + (i < left % loose.length ? 1 : 0))) : loose.length <= 3 ? 2 : 1]));
  for (const n of new Set(each.values())) notes.push(`You didn't say how often for ${list(loose.filter((w) => each.get(w.key) === n).map((w) => nameOf(w.key).toLowerCase()))}, so I went with ${often(n)}.`);
  const sized = lifts.map((w) => {
    const want = w.times ?? each.get(w.key)!, room = can(w), on = w.on.filter((d) => room.includes(d)), times = Math.min(want, room.length, ask.days && !on.length ? Math.max(1, ask.days) : 7);
    if (times < want) notes.push(`${nameOf(w.key)} fits on ${times} ${times === 1 ? 'day' : 'days'}, not ${want}, because of your ${ask.days && times === ask.days ? `${ask.days} training days` : 'days off'}.`);
    return { ...w, on, times, room };
  }).sort((a, b) => GROUPS[b.key].load - GROUPS[a.key].load);
  const fixed = uniq(sized.flatMap((w) => w.on)), total = sized.reduce((n, w) => n + w.times, 0);
  const search = (allowed: number[]) => {
    const at = new Map<string, number[]>(), options = sized.map((w) => {
      const free = w.room.filter((d) => !w.on.includes(d) && allowed.includes(d));
      return choose(free, Math.min(free.length, Math.max(0, w.times - w.on.length))).map((c) => [...w.on, ...c]);
    });
    const moved = () => [...at].reduce((n, [k, l]) => n + (ask.was?.[k] ? l.filter((d) => !ask.was![k].includes(d)).length * 2.5 : 0), 0);
    // Lay each part down, then keep re-choosing each one until nothing improves.
    let best = Infinity;
    for (let round = 0; round < 8; round++) {
      const before = best;
      sized.forEach((w, i) => {
        let pick = at.get(w.key) ?? options[i][0], low = at.has(w.key) && round ? best : Infinity;
        for (const o of options[i]) { at.set(w.key, o); const c = cost(at) + moved(); if (c < low - 1e-9) { low = c; pick = o; } }
        at.set(w.key, pick); best = cost(at) + moved();
      });
      if (round && best >= before - 1e-9) break;
    }
    const used = new Set([...at.values()].flat()).size;
    return { at, cost: best + (ask.days ? Math.max(0, Math.min(ask.days, total) - used) * 100 : 0) };
  };
  const n = ask.days && !ask.only ? Math.min(open.length, Math.max(ask.days, fixed.length)) : 0;
  if (ask.days && !ask.only && fixed.length > ask.days) notes.push(`The days you named add up to ${fixed.length}, so that's how many you train.`);
  const sets = n ? choose(open.filter((d) => !fixed.includes(d)), n - fixed.length).map((c) => [...fixed, ...c]) : [open];
  const found = sized.length ? sets.map(search).reduce((a, b) => (b.cost < a.cost ? b : a)) : null;
  const week: Week = ALL.map(() => ({ keys: [] }));
  if (found) for (const w of sized) for (const d of found.at.get(w.key)!) week[d].keys.push(w.key);
  if (always.length) for (const d of found ? ALL.filter((x) => week[x].keys.length) : open) for (const w of always) if (!w.off.includes(d)) week[d].keys.push(w.key);
  const lifting = ALL.filter((d) => week[d].keys.length);
  for (const w of cardio) {
    const room = open.filter((d) => !w.off.includes(d)), on = w.on.filter((d) => room.includes(d));
    const times = w.after ? 0 : Math.min(w.times ?? 3, room.length);
    if (!w.times && !w.after) notes.push(`You didn't say how often for ${nameOf(w.key).toLowerCase()}, so I went with 3 days a week.`);
    const chosen = w.after && lifting.length ? lifting.filter((d) => room.includes(d)) : choose(room.filter((d) => !on.includes(d)), Math.max(0, times - on.length)).map((c) => uniq([...on, ...c]))
      // Spread out, and beside a lighter lifting day rather than filling a rest day.
      .reduce<{ days: number[]; bad: number }>((a, days) => {
        const bad = days.reduce((x, d) => x + (days.includes((d + 1) % 7) ? 3 : 0) + week[d].keys.reduce((y, k) => y + (isCardio(k) ? 6 : GROUPS[k].parts.includes('quads') ? 1.5 : GROUPS[k].load / 4), 0) + (week[d].keys.length ? 0 : 2) + d * 0.01, 0);
        return bad < a.bad ? { days, bad } : a;
      }, { days: on, bad: Infinity }).days;
    for (const d of chosen) week[d].keys.push(w.key);
  }
  return { week, notes };
};

/** "Chest twice a week, cardio every day." */
export const summary = (week: Week, wants: Want[] = []) => {
  const n = new Map<string, number>();
  for (const d of week) for (const k of d.keys) n.set(k, (n.get(k) ?? 0) + 1);
  const place = (k: string) => { const i = wants.findIndex((w) => w.key === k); return i < 0 ? wants.length : i; };
  const said = [...n].sort((a, b) => place(a[0]) - place(b[0])).map(([k, x]) => `${nameOf(k).toLowerCase()} ${often(x)}`).map((x) => x.replace(/^hiit/, 'HIIT')).join(', ');
  return said ? `${said[0].toUpperCase()}${said.slice(1)}.` : '';
};
/** "Chest, abs and cardio" */
export const dayTitle = (keys: string[]) => { const t = list(keys.map((k, i) => (i ? nameOf(k).toLowerCase().replace('hiit', 'HIIT') : nameOf(k)))); return t; };
/** The first day of the month to plan: the one they named, or this month unless it is nearly over. */
export const monthOf = (ask: Ask, today: string): { year: number; month: number } => {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1, left = new Date(y, m + 1, 0).getDate() - Number(today.slice(8));
  if (ask.month !== undefined) return { year: ask.month < m ? y + 1 : y, month: ask.month };
  const ahead = ask.ahead ?? (left < 7 ? 1 : 0), d = new Date(y, m + ahead, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
};

/** The workouts for each weekday, or null for a rest day. A part that comes up twice gets different exercises the second time. */
export const sessions = (ask: Ask, week: Week, levels: Levels, style: Style): (Session | null)[] => {
  const seen = new Map<string, number>(), how: Style = { ...style, ...(ask.place ? { place: ask.place } : {}), ...(ask.short !== undefined ? { short: ask.short } : {}) };
  return week.map(({ keys }) => {
    if (!keys.length) return null;
    const lifts = keys.filter((k) => !isCardio(k)), again = seen.get(lifts[0]) ?? 0;
    for (const k of lifts) seen.set(k, (seen.get(k) ?? 0) + 1);
    return {
      name: dayTitle(keys), moves: generate(lifts.flatMap((k) => GROUPS[k].parts), levels, ask.version * 2 + again, how),
      cardio: keys.filter(isCardio).map((k) => ({ name: nameOf(k), minutes: ask.minutes ?? (lifts.length ? 20 : 30) })),
    };
  });
};

/** What the chat says back to a message. */
export const reply = (h: Heard): string => {
  if (h.fresh) return 'Fresh start. What do you want to train, and how often?';
  if (!h.ok) return `I didn't catch a workout in that. Tell me body parts, days or how often, such as "chest twice a week, legs on Friday, cardio daily".`;
  const { week, notes } = layout(h.ask), said = summary(week, h.ask.wants);
  return [...h.notes, said || 'Nothing is left in the week. Tell me a body part to add.', ...(said ? notes : [])].join('\n');
};
