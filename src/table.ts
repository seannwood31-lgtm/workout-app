// Where blackjack and roulette are played. The real app plays on the server (supabase/migrations/*_gamble_points.sql), because
// points count against other people. The preview has no server, so it plays the same rules on the phone.
import { rpc } from './cloud';
import { DEMO } from './config';
import { deal, double, hit, net as wonBy, room, settle, spin, stand, type Bets, type Card, type Hand, type Result } from './degen';
import { weekOf, weekPoints, type State } from './logic';

/** The hand as the player may see it: just the dealer's first card until it is over. */
export type Seen = { you: Card[]; dealer: Card[]; bet: number; canDouble?: boolean; result?: Result; won?: number };
export type Seat = {
  /** Points earned this week, and points won minus lost. */
  earned: number; net: number;
  /** How much can still be bet. */
  room: number;
  hand: Seen | null;
};
export type Spun = Seat & { n: number; won: number };
export type Move = 'hit' | 'stand' | 'double';
export type Table = {
  sit: () => Promise<Seat>;
  spin: (bets: Bets) => Promise<Spun>;
  deal: (bet: number) => Promise<Seat>;
  move: (move: Move) => Promise<Seat>;
};

type Raw = { earned: number; net: number; room: number; n?: number; won?: number; hand: (Omit<Seen, 'you' | 'dealer'> & { you: number[]; dealer: number[] }) | null };
const card = (c: number): Card => ({ rank: (c % 13) + 1, suit: Math.floor(c / 13) as Card['suit'] });
const read = (x: unknown) => { const r = x as Raw; return { ...r, hand: r.hand && { ...r.hand, you: r.hand.you.map(card), dealer: r.hand.dealer.map(card) } }; };
const server = (today: string): Table => ({
  sit: async () => read(await rpc('degen_state', { today })),
  spin: async (bets) => read(await rpc('degen_spin', { today, bets })) as Spun,
  deal: async (bet) => read(await rpc('degen_deal', { today, bet })),
  move: async (move) => read(await rpc('degen_move', { today, move })),
});

let local: Hand | null = null;
const onPhone = (today: string, get: () => State, update: (fn: (s: State) => State) => void): Table => {
  const week = weekOf(today)[0], net = () => { const w = get().wager; return w?.week === week ? w.net : 0; };
  const add = (n: number) => { const to = net() + n; update((s) => ({ ...s, wager: { week, net: to } })); return to; };
  const seat = (n: number, hand: Seen | null): Seat => { const earned = weekPoints(get(), today); return { earned, net: n, room: room(earned, n), hand }; };
  const show = (h: Hand, n: number): Seen => (h.result ? { ...h, won: wonBy(h) } : { you: h.you, dealer: h.dealer.slice(0, 1), bet: h.bet, canDouble: h.you.length === 2 && room(weekPoints(get(), today), n) >= h.bet });
  // The stake leaves when the cards are dealt, and comes back with the winnings.
  const after = (h: Hand, staked: number): Seat => {
    const n = add(h.result ? wonBy(h) + h.bet - staked : -staked);
    local = h.result ? null : h;
    return seat(n, show(h, n));
  };
  return {
    sit: async () => seat(net(), local && show(local, net())),
    spin: async (bets) => { const n = spin(Math.random), won = settle(bets, n); return { ...seat(add(won), null), n, won }; },
    deal: async (bet) => after(deal(bet, Math.random), bet),
    move: async (m) => { const h = local!; return after(m === 'hit' ? hit(h) : m === 'stand' ? stand(h) : double(h), m === 'double' ? h.bet : 0); },
  };
};
export const table = (today: string, get: () => State, update: (fn: (s: State) => State) => void): Table => (DEMO ? onPhone(today, get, update) : server(today));
