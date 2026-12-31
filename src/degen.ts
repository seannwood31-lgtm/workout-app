// The Degen tab's rules: blackjack, roulette and the fight. Pure, no React. The real app plays the
// first two on the server, by the same rules; see table.ts.
import { addDays, dayScore, type Log } from './logic.ts';
import { levelName, liftByName, oneRepMax, PARTS, type SharedLevels } from './strength.ts';

/** From 0 up to, not including, 1. Passed in so tests can choose what happens. */
export type Rng = () => number;
const pick = <T>(list: T[], rng: Rng): T => list[Math.floor(rng() * list.length)];
const shuffle = <T>(list: T[], rng: Rng): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** What can still be bet: a fifth of the points earned this week, plus winnings, minus losses. So nobody can lose more than that fifth. */
export const room = (earned: number, net: number) => Math.max(0, Math.floor(earned / 5) + net);

// ---- Blackjack: one fresh deck a hand, dealer stands on every 17, blackjack pays 3 to 2 --------

export type Card = { rank: number; suit: 0 | 1 | 2 | 3 };
export type Result = 'blackjack' | 'win' | 'push' | 'lose' | 'bust';
export type Hand = { deck: Card[]; you: Card[]; dealer: Card[]; bet: number; result?: Result };
export const total = (cards: Card[]): { n: number; soft: boolean } => {
  const n = cards.reduce((t, c) => t + Math.min(c.rank, 10), 0), soft = cards.some((c) => c.rank === 1) && n + 10 <= 21;
  return { n: soft ? n + 10 : n, soft };
};
const natural = (cards: Card[]) => cards.length === 2 && total(cards).n === 21;
export const deal = (bet: number, rng: Rng): Hand => {
  const deck = shuffle(Array.from({ length: 52 }, (_, i) => ({ rank: (i % 13) + 1, suit: Math.floor(i / 13) as Card['suit'] })), rng);
  return opening({ you: [deck[0], deck[2]], dealer: [deck[1], deck[3]], deck: deck.slice(4), bet });
};
/** A blackjack on either side ends the hand at once. */
export const opening = (h: Hand): Hand => (natural(h.you) ? { ...h, result: natural(h.dealer) ? 'push' : 'blackjack' } : natural(h.dealer) ? { ...h, result: 'lose' } : h);
export const hit = (h: Hand): Hand => {
  const you = [...h.you, h.deck[0]], next = { ...h, you, deck: h.deck.slice(1) }, n = total(you).n;
  return n > 21 ? { ...next, result: 'bust' } : n === 21 ? stand(next) : next;
};
export const stand = (h: Hand): Hand => {
  let { dealer, deck } = h;
  while (total(dealer).n < 17) { dealer = [...dealer, deck[0]]; deck = deck.slice(1); }
  const you = total(h.you).n, them = total(dealer).n;
  return { ...h, dealer, deck, result: them > 21 || you > them ? 'win' : you === them ? 'push' : 'lose' };
};
/** Twice the bet for exactly one more card. */
export const double = (h: Hand): Hand => { const next = hit({ ...h, bet: h.bet * 2 }); return next.result ? next : stand(next); };
/** How many points a finished hand adds or takes. */
export const net = (h: Hand) => (h.result === 'blackjack' ? Math.floor(h.bet * 1.5) : h.result === 'win' ? h.bet : h.result === 'push' ? 0 : -h.bet);

// ---- Roulette: a single-zero wheel ---------------------------------------------------------------

/** The pockets in wheel order, clockwise. */
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colorOf = (n: number) => (n === 0 ? 'green' : REDS.has(n) ? 'red' : 'black');
/** Outside bets: what they cover, and how many times the bet comes back. */
export const SPOTS: Record<string, { name: string; back: number; wins: (n: number) => boolean }> = {
  red: { name: 'Red', back: 2, wins: (n) => colorOf(n) === 'red' }, black: { name: 'Black', back: 2, wins: (n) => colorOf(n) === 'black' },
  odd: { name: 'Odd', back: 2, wins: (n) => n % 2 === 1 }, even: { name: 'Even', back: 2, wins: (n) => n > 0 && n % 2 === 0 },
  low: { name: '1–18', back: 2, wins: (n) => n >= 1 && n <= 18 }, high: { name: '19–36', back: 2, wins: (n) => n >= 19 },
  d1: { name: '1–12', back: 3, wins: (n) => n >= 1 && n <= 12 }, d2: { name: '13–24', back: 3, wins: (n) => n >= 13 && n <= 24 }, d3: { name: '25–36', back: 3, wins: (n) => n >= 25 },
};
/** Points on each spot: a name from SPOTS, or a number for that pocket. */
export type Bets = Record<string, number>;
export const staked = (b: Bets) => Object.values(b).reduce((a, x) => a + x, 0);
export const spin = (rng: Rng) => Math.floor(rng() * 37);
export const settle = (bets: Bets, n: number) =>
  Object.entries(bets).reduce((sum, [k, chips]) => sum + (SPOTS[k] ? (SPOTS[k].wins(n) ? chips * SPOTS[k].back : 0) : Number(k) === n ? chips * 36 : 0), 0) - staked(bets);

// ---- The fight -------------------------------------------------------------------------------------

/** Everything about a fighter comes from what their group can already see: logged lifts and body levels. */
export type Fighter = {
  id: string; name: string;
  /** Level by body part. Parts nobody rated are missing, and drawn skinny. */
  parts: Record<string, number>;
  /** Strongest lifts by estimated one-rep max, heaviest first. */
  lifts: { name: string; max: number }[];
  /** Strength, 0 to 100 or a bit more for monsters. 0 is nothing logged. */
  power: number;
  /** Discipline Scores over the chosen days, added up like the group's points. */
  points: number;
  /** The same as a daily average, 0 to 100, counting days with nothing done as 0. */
  form: number;
};
/** The time ranges a fight can count points over. */
export const RANGES = [['7', '1 week'], ['14', '2 weeks'], ['30', '1 month']] as const;
/** How far back a group mate's log goes, so both people get the same odds. */
const DAYS = 92;
export const fighter = (id: string, name: string, log: Log | undefined, levels: SharedLevels | null, today: string, days: number): Fighter => {
  const best = new Map<string, number>(), since = addDays(today, -DAYS);
  for (const [date, d] of Object.entries(log?.days ?? {})) {
    if (date < since || date > today) continue;
    for (const e of d.exercises) if (e.kind === 'strength') for (const x of e.sets)
      if (x.done && x.a > 0 && x.b > 0) { const n = liftByName(e.name)?.name ?? e.name; best.set(n, Math.max(best.get(n) ?? 0, Math.round(oneRepMax({ weight: x.b, reps: x.a })))); }
  }
  const points = log ? Array.from({ length: days }, (_, i) => dayScore(log, addDays(today, -i)) ?? 0).reduce((a, b) => a + b, 0) : 0;
  return build(id, name, [...best].map(([n, max]) => ({ name: n, max })), levels?.parts ?? {}, points, days);
};
const build = (id: string, name: string, all: Fighter['lifts'], parts: Record<string, number>, points: number, days: number): Fighter => {
  const lifts = [...all].sort((a, b) => b.max - a.max).slice(0, 3), rated = Object.values(parts);
  // Half is pounds on the top three lifts, where 1,000 in all is a full score. Half is the average body level.
  const lb = Math.min(1.3, lifts.reduce((n, l) => n + l.max, 0) / 1000), lv = rated.length ? rated.reduce((n, l) => n + l + 1, 0) / rated.length / 5 : 0;
  // Someone who hides their levels is judged on pounds alone.
  return { id, name, parts, lifts, power: Math.round((lifts.length && rated.length ? (lb + lv) / 2 : Math.max(lb, lv)) * 100), points, form: Math.round(points / days) };
};
/** Someone to fight before friends join. */
export const bots = (days: number): Fighter[] => [
  build('bot-larry', 'Leg Day Larry', [{ name: 'Bench press', max: 185 }, { name: 'Barbell curl', max: 95 }], { chest: 2, biceps: 3, triceps: 2, shoulders: 1 }, 45 * days, days),
  build('bot-gains', 'Grandma Gains', [{ name: 'Deadlift', max: 315 }, { name: 'Back squat', max: 275 }, { name: 'Bench press', max: 155 }], { quads: 3, hamstrings: 3, glutes: 4, back: 2, chest: 1, abs: 2 }, 90 * days, days),
  build('bot-chad', 'Treadmill Chad', [{ name: 'Lateral raise', max: 20 }], { calves: 2, quads: 0 }, 60 * days, days),
];
/** Lifts and recent points count the same toward who is favored. */
export const edge = (f: Fighter) => (f.power + f.form) / 2;
/** How often a wins. The one with the edge is favored, and there is always a small chance of an upset. */
export const chance = (a: Fighter, b: Fighter) => {
  const gap = Math.abs(edge(a) - edge(b));
  if (!gap) return 0.5;
  const p = Math.min(0.92, 0.65 + gap * 0.012);
  return edge(a) > edge(b) ? p : 1 - p;
};

/** American odds for a chance: +150 wins 150 on a bet of 100, -150 needs 150 to win 100. The server has the same sums. */
export const american = (p: number) => { const n = Math.round(p * 1000); return n > 500 ? -Math.round((100 * n) / (1000 - n)) : Math.round((100 * (1000 - n)) / n); };
export const line = (odds: number) => (odds > 0 ? `+${odds}` : `\u2212${-odds}`);
/** What the other side sees. */
export const flip = (odds: number) => (odds === 100 ? 100 : -odds);
export const payout = (bet: number, odds: number) => { const [n, d] = odds > 0 ? [bet * odds, 100] : [bet * 100, -odds]; return Math.floor((2 * n + d) / (2 * d)); };
/** The most someone can bet: no more than they have, and no more than the other person can pay. 0 when nothing works. */
export const mostBet = (odds: number, mine: number, theirs: number) => {
  let bet = Math.min(mine, Math.ceil(((theirs + 1) * (odds > 0 ? 100 : -odds)) / (odds > 0 ? odds : 100)));
  while (bet > 0 && payout(bet, odds) > theirs) bet--;
  return bet > 0 && payout(bet, odds) >= 1 ? bet : 0;
};
export const leastBet = (odds: number) => { let bet = 1; while (payout(bet, odds) < 1) bet++; return bet; };
/** The same numbers in the same order for the same seed, so both people watch the same fight. */
export const seeded = (seed: number): Rng => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** A fight for points, from the sender's side. bet is what the sender loses and win is what the rival loses. */
export type FightBet = { id: string; week: string; sender: string; rival: string; days: number; chance: number; odds: number; bet: number; win: number; state: 'open' | 'declined' | 'done'; sender_won: boolean | null; seed: number | null; seen: boolean };
/** How many need this person: offers to answer, and results they haven't watched. */
export const fightsWaiting = (fights: FightBet[], me: string, minor: boolean) =>
  fights.filter((f) => (f.rival === me ? f.state === 'open' && !minor : f.state === 'done' && !f.seen)).length;

export type Anim = 'punch' | 'kick' | 'throw' | 'flex' | 'slam' | 'toss' | 'whiff';
export type Blow = { by: 0 | 1; anim: Anim; prop?: 'barbell' | 'shaker' | 'chicken'; text: string; pow: string; /** From whoever has more points lately: bigger, and worth more. */ big?: true; damage: number; /** Health left after it, for both. */ hp: [number, number] };
export type Fight = { blows: Blow[]; winner: 0 | 1; upset: boolean; ending: string };
type Trick = Pick<Blow, 'anim' | 'prop'> & { say: (a: string, b: string) => string };
/** Special moves by the body part that powers them. */
const TRICKS: Record<string, Trick[]> = {
  chest: [{ anim: 'throw', prop: 'barbell', say: (a, b) => `${a} bench presses the bar straight into ${b}` }],
  shoulders: [{ anim: 'toss', say: (a, b) => `${a} overhead presses ${b} for one rep, then racks ${b} on the floor` }],
  biceps: [{ anim: 'flex', say: (a, b) => `${a} flexes. The shockwave reaches ${b}` }],
  triceps: [{ anim: 'punch', say: (a, b) => `${a} locks out the triceps right on ${b}'s nose` }],
  back: [{ anim: 'toss', say: (a, b) => `${a} deadlifts ${b} off the ground. Good form, too` }],
  quads: [{ anim: 'kick', say: (a, b) => `${a} leg presses ${b} across the gym` }],
  hamstrings: [{ anim: 'kick', say: (a, b) => `${a} lands a spinning hamstring curl on ${b}` }],
  glutes: [{ anim: 'slam', say: (a, b) => `${a} hip thrusts into orbit and lands on ${b}` }],
  calves: [{ anim: 'slam', say: (a, b) => `${a} does one calf raise, clears the ceiling and drops on ${b}` }],
  abs: [{ anim: 'slam', say: (a, b) => `${a} belly bumps ${b} with a full six-pack` }],
  obliques: [{ anim: 'kick', say: (a, b) => `${a} does a Russian twist and forgets to stop near ${b}` }],
  traps: [{ anim: 'flex', say: (a, b) => `${a} shrugs. ${b} takes it personally and physically` }],
  forearms: [{ anim: 'punch', say: (a, b) => `${a} shakes ${b}'s hand. It is a very firm handshake` }],
  lowerback: [{ anim: 'toss', say: (a, b) => `${a} picks up ${b} with a flat back and a bad attitude` }],
  inner: [{ anim: 'kick', say: (a, b) => `${a} uses the inner thigh machine on ${b}. Nobody makes eye contact` }],
};
const CHEAP: Trick[] = [
  { anim: 'throw', prop: 'shaker', say: (a, b) => `${a} throws a protein shake. ${b} is now vanilla` },
  { anim: 'throw', prop: 'chicken', say: (a, b) => `${a} meal-prepped a rubber chicken. It hits ${b} at full speed` },
  { anim: 'punch', say: (a, b) => `${a} winds up for nine seconds and boops ${b}` },
  { anim: 'punch', say: (a, b) => `${a} slaps ${b} with a sweaty gym towel` },
  { anim: 'kick', say: (a, b) => `${a} kicks ${b} in the gym bag` },
];
const MISSES = [
  (a: string) => `${a} swings, misses and pulls a hamstring`, (a: string) => `${a} trips over a 5 lb plate`,
  (a: string) => `${a} stops to check the mirror. Costly`, (a: string) => `${a} asks for a spot. Nobody comes`,
];
const POWS = ['POW!', 'BONK!', 'WHAM!', 'SPLAT!', 'OOF!', 'BOING!'];
/** Cuts a total into n uneven whole parts, each at least 5. */
const cut = (sum: number, n: number, rng: Rng) => {
  const w = Array.from({ length: n }, () => 0.5 + rng()), all = w.reduce((a, b) => a + b, 0), out = w.map((x) => 5 + Math.floor((x / all) * (sum - 5 * n)));
  out[n - 1] += sum - out.reduce((a, b) => a + b, 0);
  return out;
};
/** set is for a fight the server has already decided. */
export const fight = (a: Fighter, b: Fighter, rng: Rng, set?: { chance: number; winner: 0 | 1 }): Fight => {
  const both = [a, b], p = set?.chance ?? chance(a, b), winner: 0 | 1 = set ? set.winner : rng() < p ? 0 : 1, loser = (1 - winner) as 0 | 1;
  const upset = (winner === 0 ? p : 1 - p) < 0.5;
  // Whoever has more points lately lands the better punches: their special moves first, hitting harder.
  const better = a.points === b.points ? null : a.points > b.points ? 0 : 1;
  const bag = both.map((f, i) => {
    const special = Object.keys(f.parts).filter((k) => TRICKS[k] && f.parts[k] >= 0).sort((x, y) => f.parts[y] - f.parts[x]).slice(0, 4).map((k) => pick(TRICKS[k], rng));
    const cheap = shuffle(CHEAP, rng);
    return better === 1 - i ? [...cheap.slice(0, 2), ...special, ...cheap.slice(2)] : [...special, ...cheap];
  });
  const used = [0, 0], pows = shuffle(POWS, rng), misses = shuffle(MISSES, rng);
  const n = better === winner ? 3 : better === loser ? 5 : 4;
  const wins = cut(100, n, rng), hurts = cut(better === loser ? 66 + Math.floor(rng() * 25) : better === winner ? 24 + Math.floor(rng() * 20) : 35 + Math.floor(rng() * 45), 3, rng);
  // The last hit is always the winner's. A whiff each way keeps it silly.
  const order = shuffle<[0 | 1, boolean]>([...Array.from({ length: n - 1 }, () => [winner, true] as [0 | 1, boolean]), [loser, true], [loser, true], [loser, true], [loser, false], ...(rng() < 0.5 ? [[winner, false] as [0 | 1, boolean]] : [])], rng);
  const hp: [number, number] = [100, 100], hits = [0, 0];
  const blows = [...order, [winner, true] as [0 | 1, boolean]].map(([by, lands], i): Blow => {
    const me = both[by].name, them = both[1 - by].name;
    if (!lands) return { by, anim: 'whiff', text: misses.pop()!(me), pow: 'WHIFF', damage: 0, hp: [...hp] };
    const trick = bag[by][used[by]++ % bag[by].length], damage = (by === winner ? wins : hurts)[hits[by]++];
    hp[1 - by] -= damage;
    return { by, anim: trick.anim, ...(trick.prop ? { prop: trick.prop } : {}), text: trick.say(me, them), pow: pows[i % pows.length], ...(by === better ? { big: true as const } : {}), damage, hp: [...hp] };
  });
  return { blows, winner, upset, ending: endingOf(both[winner], both[loser], upset, rng) };
};
const LEGS = ['quads', 'hamstrings', 'glutes', 'calves'];
const endingOf = (w: Fighter, l: Fighter, upset: boolean, rng: Rng) => {
  if (upset) return `Upset! ${w.name} was not supposed to win that.`;
  const rated = Object.keys(l.parts);
  if (rated.length && !rated.some((k) => LEGS.includes(k))) return `${l.name}'s legs gave out. Should have done leg day.`;
  if (w.points > l.points * 1.5 && w.points > 0) return `${w.name} has been putting in the work. ${l.name} has been putting in excuses.`;
  if (!l.lifts.length) return `${l.name} hasn't logged a lift. It showed.`;
  const top = Object.entries(w.parts).sort((x, y) => y[1] - x[1])[0];
  return pick([
    `${w.lifts[0] ? `That's what a ${w.lifts[0].max} lb ${w.lifts[0].name.toLowerCase()} does.` : `${l.name} will need a rest day.`}`,
    top ? `${levelName(top[1])} ${PARTS.find((x) => x.id === top[0])!.name.toLowerCase()} did the talking.` : `${l.name} will need a rest day.`,
    `${l.name} will need a rest day.`,
  ], rng);
};
