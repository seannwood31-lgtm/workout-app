import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AskBirth, useAdult } from './Adult';
import { explain, rpc } from './cloud';
import { flip, leastBet, line, mostBet, payout, type FightBet } from './degen';
import { useStore } from './store';
import { Button, C, F, H, P } from './ui';
import { Problem, useAction } from './useAction';

const pts = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'point' : 'points'}`;
type Quote = { odds: number; room: number; theirs: number };

/** Puts points on a fight against a group mate. Give it a key per rival and range, so a new pick starts over. */
export function BetOn({ rival, name, days, onSent }: { rival: string; name: string; days: number; onSent: () => void }) {
  const { today, sync, group, me } = useStore();
  const adult = useAdult();
  const [q, setQ] = useState<Quote | null>(null);
  const [bet, setBet] = useState(0);
  const { busy, error, act } = useAction();
  const live = useRef(true);
  const load = async () => {
    // The server works from what it has, so send today's workout first.
    const why = await sync();
    if (why) return why;
    const got = await rpc('fight_odds', { today, rival, days }) as Quote;
    if (live.current) { setQ(got); setBet((b) => Math.min(b || Math.max(10, leastBet(got.odds)), mostBet(got.odds, got.room, got.theirs))); }
  };
  useEffect(() => { live.current = true; if (adult) act(load); return () => { live.current = false; }; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [adult]);
  if (adult === false) return null;
  const asked = group?.fights.some((f) => f.sender === me?.id && f.rival === rival && f.state === 'open');
  const most = q ? mostBet(q.odds, q.room, q.theirs) : 0, least = q ? leastBet(q.odds) : 1, win = q && bet ? payout(bet, q.odds) : 0;
  return (
    <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 14, gap: 12 }}>
      <H size={24}>Bet points on it</H>
      {adult === undefined ? <AskBirth why="When were you born? Betting points is for people 18 and older, even without real money." />
        : asked ? <P>You already have a bet waiting on {name}. It's at the top of this page.</P>
          : !q ? (error ? null : <P color={C.soft}>Working out the odds.</P>)
            : most < least ? <P>{q.room < least ? `You have ${pts(q.room)} left to bet this week${q.room ? `, and at these odds the smallest bet is ${least}` : ''}. Workouts and daily goals earn more.` : `${name} doesn't have enough points left to cover a bet this week.`}</P>
              : (
                <>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Big label="You bet" value={bet} /><Big label="Your odds" value={line(q.odds)} /><Big label="You'd win" value={win} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {[1, 5, 25].map((n) => <Add key={n} label={`+${n}`} disabled={bet + n > most} onPress={() => setBet(bet + n)} />)}
                    <Add label="Max" disabled={bet === most} onPress={() => setBet(most)} /><Add label="Reset" onPress={() => setBet(least)} />
                  </View>
                  <P size={15}>If you win, {name} pays you {pts(win)}. If you lose, {name} gets your {pts(bet)}. {name} has to accept first.</P>
                  <Button disabled={busy} label={`Challenge ${name} for ${pts(bet)}`} onPress={() => act(async () => {
                    let why = '';
                    try { await rpc('fight_offer', { today, rival, days, bet, odds: q.odds }); } catch (e) { why = explain(e); }
                    return why ? (await load().catch(() => {}), why) : (await sync(), onSent());
                  })} />
                  <P size={14} color={C.soft}>Real leaderboard points, no real money. The 20% weekly limit covers fights, blackjack and roulette together. You can bet up to {pts(most)} on this one.</P>
                </>
              )}
      <Problem text={error} />
      {!!error && !q && adult && <Button kind="quiet" label="Try again" onPress={() => act(load)} />}
    </View>
  );
}
const Big = ({ label, value }: { label: string; value: string | number }) => (
  <View style={{ flex: 1, alignItems: 'center', backgroundColor: C.fill, borderRadius: 12, paddingVertical: 8 }}>
    <P size={14} color={C.soft}>{label}</P><Text style={{ fontFamily: F.big, fontSize: 30, color: C.ink }}>{typeof value === 'number' ? value.toLocaleString('en-US') : value}</Text>
  </View>
);
const Add = ({ label, disabled, onPress }: { label: string; disabled?: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={({ pressed }) => ({ flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 })}>
    <Text style={{ fontSize: 15, fontWeight: '600', color: C.ink }}>{label}</Text>
  </Pressable>
);

/** This week's fights for points: ones to answer, ones waiting, and ones to watch. */
export function Bets({ onWatch }: { onWatch: (f: FightBet) => void }) {
  const { me, group, today, sync } = useStore();
  const adult = useAdult();
  const { busy, error, act } = useAction();
  const [ask, setAsk] = useState(false);
  const name = (id: string) => group?.members.find((m) => m.id === id)?.name;
  const mine = (group?.fights ?? []).filter((f) => name(f.sender) && name(f.rival) && !(adult === false && f.sender !== me?.id));
  // Offers to you first, then results you haven't watched, then the rest.
  const rank = (f: FightBet) => (f.state === 'open' ? (f.sender === me?.id ? 2 : 0) : f.state === 'done' ? (f.sender === me?.id && !f.seen ? 1 : 4) : 3);
  const list = mine.filter((f) => f.state !== 'declined' || f.sender === me?.id).sort((a, b) => rank(a) - rank(b));
  if (!list.length) return null;
  const close = (f: FightBet) => act(async () => { await rpc('fight_close', { fight: f.id }); return sync(); });
  return (
    <View style={{ gap: 10 }}>
      <H size={24}>Fights for points</H>
      <Problem text={error} />
      {list.map((f) => {
        const sent = f.sender === me?.id, them = name(sent ? f.rival : f.sender)!, risk = sent ? f.bet : f.win, get = sent ? f.win : f.bet, fresh = rank(f) < 2;
        const won = f.sender_won === sent;
        return (
          <View key={f.id} style={{ borderRadius: 14, padding: 14, gap: 10, backgroundColor: C.fill, borderWidth: 2, borderColor: fresh ? C.ink : C.fill }}>
            <P bold>{f.state === 'open' ? (sent ? `Waiting on ${them}` : `${them} wants to fight you`) : f.state === 'declined' ? `${them} turned it down` : sent && !f.seen ? `${them} accepted` : `${won ? 'You beat' : 'You lost to'} ${them}`}</P>
            <P size={15}>{f.state === 'done' && (!sent || f.seen) ? `${won ? `You won ${pts(get)}` : `You paid ${pts(risk)}`} at ${line(sent ? f.odds : flip(f.odds))}.`
              : f.state === 'declined' ? 'No points changed hands.' : `Win and you get ${pts(get)}. Lose and you pay ${pts(risk)}. Your odds are ${line(sent ? f.odds : flip(f.odds))}.`}</P>
            {f.state === 'open' && !sent && ask && adult === undefined && <AskBirth why="When were you born? Betting points is for people 18 and older, even without real money." />}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {f.state === 'open' && !sent && !(ask && adult === undefined) && <View style={{ flex: 1 }}><Button disabled={busy} label="Accept" onPress={() => (adult ? act(async () => {
                const why = await sync();
                if (why) return why;
                let got: { sender_won: boolean; seed: number };
                try { got = await rpc('fight_accept', { today, fight: f.id }) as typeof got; } catch (e) { const said = explain(e); await sync(); return said; }
                onWatch({ ...f, ...got, state: 'done' }); sync();
              }) : setAsk(true))} /></View>}
              {f.state === 'done' && <View style={{ flex: 1 }}><Button kind={fresh ? undefined : 'quiet'} disabled={busy} label={fresh ? 'Watch the fight' : 'Watch again'} onPress={() => { onWatch(f); if (fresh) close(f); }} /></View>}
              {f.state !== 'done' && <View style={{ flex: 1 }}><Button kind="quiet" disabled={busy} label={f.state === 'declined' ? 'Clear' : sent ? 'Take it back' : 'Turn down'} onPress={() => close(f)} /></View>}
            </View>
          </View>
        );
      })}
    </View>
  );
}
