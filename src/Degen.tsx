import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Path, Text as Words } from 'react-native-svg';
import { AskBirth, useAdult } from './Adult';
import { colorOf, deal, double, hit, MIN_BET, net, settle, spin, SPOTS, staked, stand, START_CHIPS, total, WHEEL, type Bets, type Card, type Hand } from './degen';
import { FightGame } from './Fight';
import { useStore } from './store';
import { Button, C, Choice, F, H, P } from './ui';

const FELT = '#0d4f33', RED = '#c4242c', BLACK = '#1b1d22', GREEN = '#14804a';
const fill = { red: RED, black: BLACK, green: GREEN };
const say = (n: number) => n.toLocaleString('en-US');

export function Degen() {
  const pad = useSafeAreaInsets();
  const page = useRef<ScrollViewInstance>(null), toTop = () => page.current?.scrollTo({ y: 0, animated: false });
  const [game, setGame] = useState<'fight' | 'cards' | 'wheel'>('fight');
  return (
    <ScrollView ref={page} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ backgroundColor: C.panel, paddingTop: pad.top + 16, paddingHorizontal: 20, paddingBottom: 18 }}><H color={C.white} size={42}>Degen</H></View>
      <View style={{ padding: 20, paddingBottom: 0 }}><Choice options={[['fight', 'Fight'], ['cards', 'Blackjack'], ['wheel', 'Roulette']]} value={game} onChange={setGame} /></View>
      {game === 'fight' && <FightGame toTop={toTop} />}
      {game === 'cards' && <Adults><Blackjack /></Adults>}
      {game === 'wheel' && <Adults><Roulette toTop={toTop} /></Adults>}
    </ScrollView>
  );
}

function Adults({ children }: { children: ReactNode }) {
  const adult = useAdult();
  if (adult) return children;
  return (
    <View style={{ padding: 20, gap: 16 }}>
      {adult === undefined ? <AskBirth why="When were you born? Blackjack and roulette are for people 18 and older, even with pretend chips." />
        : <P>Blackjack and roulette are for people 18 and older. You can still fight.</P>}
    </View>
  );
}

const useChips = () => {
  const { s, update } = useStore();
  return { chips: s.chips ?? START_CHIPS, add: (n: number) => update((o) => ({ ...o, chips: Math.max(0, (o.chips ?? START_CHIPS) + n) })) };
};
function Bank({ chips, table = 0, busy, onRefill }: { chips: number; /** Chips bet but not settled. */ table?: number; busy: boolean; onRefill: () => void }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text style={{ fontFamily: F.big, fontSize: 36, color: C.ink }}>{say(chips)}</Text><P color={C.soft}>{table ? `chips left, ${say(table)} on the table` : 'chips'}</P>
      </View>
      <P size={14} color={C.soft}>Pretend chips, just for fun. They're free, and they can't be bought or cashed out.</P>
      {chips < MIN_BET && !busy && <Button kind="yellow" label={`Get ${say(START_CHIPS)} free chips`} onPress={onRefill} />}
    </View>
  );
}
const Outcome = ({ title, chips }: { title: string; chips: number }) => (
  <View accessibilityLiveRegion="polite" style={{ alignItems: 'center' }}>
    <H size={30}>{title}</H><P bold color={chips < 0 ? C.red : C.ink}>{chips > 0 ? `You win ${say(chips)}` : chips < 0 ? `You lose ${say(-chips)}` : 'Your bet comes back'}</P>
  </View>
);
const Add = ({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) => (
  <View style={{ flexGrow: 1, flexBasis: 0 }}><Button small kind="quiet" disabled={disabled} label={label} onPress={onPress} /></View>
);

// ---- Blackjack ---------------------------------------------------------------------------------

const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUIT = ['♠', '♥', '♦', '♣'], SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
const Playing = ({ card, down }: { card: Card; down?: boolean }) => (
  <View accessibilityLabel={down ? 'Face-down card' : `${RANK[card.rank]} of ${SUITS[card.suit]}`}
    style={{ width: 58, height: 82, borderRadius: 8, borderWidth: down ? 4 : 1, borderColor: down ? C.white : '#b9bfca', backgroundColor: down ? C.main : C.white, padding: 5, justifyContent: 'space-between' }}>
    {!down && <><Text style={{ fontFamily: F.big, fontSize: 22, lineHeight: 24, color: card.suit % 3 ? RED : BLACK }}>{RANK[card.rank]}</Text>
      {/* The extra character keeps iPhones from turning the suit into an emoji. */}
      <Text style={{ fontSize: 28, lineHeight: 32, textAlign: 'right', color: card.suit % 3 ? RED : BLACK }}>{SUIT[card.suit]}{'\uFE0E'}</Text></>}
  </View>
);
const RESULT = { blackjack: 'Blackjack!', win: 'You win', push: 'Push', lose: 'Dealer wins', bust: 'Bust' };

function Blackjack() {
  const { chips, add } = useChips();
  const [bet, setBet] = useState(25);
  const [hand, setHand] = useState<Hand | null>(null);
  /** How many of the dealer's cards are face up. They turn over one at a time once you're done. */
  const [shown, setShown] = useState(1);
  const done = !!hand?.result && shown >= hand.dealer.length, playing = !!hand && !hand.result;
  const pay = useRef(add);
  pay.current = add;
  useEffect(() => {
    if (!hand?.result || shown >= hand.dealer.length) return;
    const t = setTimeout(() => { setShown(shown + 1); if (shown + 1 >= hand.dealer.length) pay.current(net(hand)); }, 650);
    return () => clearTimeout(t);
  }, [hand, shown]);
  const stake = Math.min(bet, chips), up = hand ? hand.dealer.slice(0, shown) : [];
  const cards = (title: string, list: ReactNode, n: number | null) => (
    <View style={{ gap: 8 }}>
      <Text style={{ color: '#d6eadf', fontSize: 15, fontWeight: '600' }}>{title}{n === null ? '' : `: ${n}`}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, minHeight: 82 }}>{list}</View>
    </View>
  );
  return (
    <View style={{ padding: 20, gap: 16 }}>
      <Bank chips={chips} busy={!!hand && !done} onRefill={() => { add(START_CHIPS - chips); setBet(25); }} />
      <View style={{ backgroundColor: FELT, borderRadius: 16, padding: 16, gap: 16 }}>
        {cards('Dealer', hand?.dealer.slice(0, Math.max(2, shown)).map((c, i) => <Playing key={i} card={c} down={i >= shown} />), hand ? total(up).n : null)}
        {cards('You', hand?.you.map((c, i) => <Playing key={i} card={c} />), hand ? total(hand.you).n : null)}
      </View>
      {done && <Outcome title={RESULT[hand!.result!]} chips={net(hand!)} />}
      {playing && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Button label="Hit" onPress={() => setHand(hit(hand!))} /></View>
          <View style={{ flex: 1 }}><Button kind="yellow" label="Stand" onPress={() => setHand(stand(hand!))} /></View>
          {hand!.you.length === 2 && <View style={{ flex: 1 }}><Button kind="quiet" disabled={chips < hand!.bet * 2} label="Double" onPress={() => setHand(double(hand!))} /></View>}
        </View>
      )}
      {(!hand || done) && chips >= MIN_BET && (
        <>
          <P bold>Your bet: {say(stake)}</P>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[10, 25, 100].map((n) => <Add key={n} label={`+${n}`} disabled={stake + n > chips} onPress={() => setBet(stake + n)} />)}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Add label="All in" onPress={() => setBet(chips)} /><Add label="Reset" onPress={() => setBet(MIN_BET)} />
          </View>
          <Button label={hand ? 'Deal again' : 'Deal'} onPress={() => { setBet(stake); setShown(1); setHand(deal(stake, Math.random)); }} />
        </>
      )}
      <P size={14} color={C.soft}>Dealer stands on 17. Blackjack pays 3 to 2. Every hand uses a fresh deck.</P>
    </View>
  );
}

// ---- Roulette ----------------------------------------------------------------------------------

const R = 100, at = (deg: number, r: number) => { const a = (deg * Math.PI) / 180; return `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`; };
const SLICE = 360 / WHEEL.length, SPIN_MS = 4200;
function Wheel({ turn }: { turn: Animated.Value }) {
  const face = useMemo(() => (
    <Svg width={250} height={250} viewBox="-106 -106 212 212">
      <Circle r={105} fill="#6b4a1f" />
      {WHEEL.map((n, i) => <Path key={n} d={`M0 0L${at((i - 0.5) * SLICE, R)}A${R} ${R} 0 0 1 ${at((i + 0.5) * SLICE, R)}Z`} fill={fill[colorOf(n)]} stroke="#e8d9b5" strokeWidth={0.7} />)}
      {WHEEL.map((n, i) => <G key={n} transform={`rotate(${i * SLICE})`}><Words y={-86} fontSize={9.5} fontWeight="700" fill="#fff" textAnchor="middle">{n}</Words></G>)}
      <Circle r={62} fill="#8a6330" stroke="#e8d9b5" strokeWidth={1.5} /><Circle r={14} fill="#e8d9b5" />
      {[0, 90, 180, 270].map((a) => <Path key={a} d={`M${at(a, 14)}L${at(a, 48)}`} stroke="#e8d9b5" strokeWidth={5} strokeLinecap="round" />)}
    </Svg>
  ), []);
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: 0, height: 0, borderLeftWidth: 11, borderRightWidth: 11, borderTopWidth: 18, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: C.ink, marginBottom: -8, zIndex: 1 }} />
      <Animated.View style={{ width: 250, height: 250, transform: [{ rotate: turn.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }) }] }}>{face}</Animated.View>
    </View>
  );
}

function Roulette({ toTop }: { toTop: () => void }) {
  const { chips, add } = useChips();
  const [chip, setChip] = useState<'10' | '25' | '100' | '500'>('10');
  const [bets, setBets] = useState<Bets>({});
  const [last, setLast] = useState<{ n: number; chips: number } | null>(null);
  const [rolling, setRolling] = useState(false);
  const [past, setPast] = useState<number[]>([]);
  const turn = useRef(new Animated.Value(0)).current, angle = useRef(0), live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; turn.stopAnimation(); }; }, [turn]);
  const on = staked(bets), left = chips - on;
  const place = (spot: string) => { const n = Math.min(Number(chip), left); if (rolling || n < 1) return; setLast(null); setBets({ ...bets, [spot]: (bets[spot] ?? 0) + n }); };
  const go = async () => {
    const n = spin(Math.random), won = settle(bets, n);
    setRolling(true); setLast(null);
    // The wheel is above the table, and can be off the screen.
    toTop();
    const still = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
    if (!live.current) return;
    // Five turns on, stopping with the winning pocket under the pointer.
    const stop = (360 - WHEEL.indexOf(n) * SLICE) % 360;
    angle.current = (Math.floor(angle.current / 360) + 6) * 360 + stop;
    Animated.timing(turn, { toValue: angle.current, duration: still ? 0 : SPIN_MS, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(({ finished }) => {
      if (!finished || !live.current) return;
      add(won); setLast({ n, chips: won }); setPast((p) => [n, ...p].slice(0, 8)); setRolling(false);
      // The same bets stay down when there are chips to cover them.
      if (on > chips + won) setBets({});
    });
  };
  const spot = (key: string, label: string, bg: string, basis: `${number}%`, name: string) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${name}${bets[key] ? `, ${bets[key]} chips` : ''}`} disabled={rolling} onPress={() => place(key)}
      style={({ pressed }) => ({ flexBasis: basis, flexGrow: 1, height: 46, borderRadius: 7, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1, borderWidth: 2, borderColor: last && (SPOTS[key] ? SPOTS[key].wins(last.n) : Number(key) === last.n) ? '#ffd23f' : bg })}>
      <Text style={{ color: C.white, fontSize: 16, fontWeight: '700' }}>{label}</Text>
      {!!bets[key] && <View style={{ position: 'absolute', top: -5, right: -3, minWidth: 24, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: '#ffd23f', borderWidth: 1, borderColor: BLACK, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 12, fontWeight: '700', color: BLACK }}>{bets[key]}</Text></View>}
    </Pressable>
  );
  const out = (key: string, basis: `${number}%`, bg = '#1c6b48') => spot(key, SPOTS[key].name, bg, basis, SPOTS[key].name);
  return (
    <View style={{ padding: 20, gap: 16 }}>
      <Bank chips={left} table={on} busy={rolling || on > 0} onRefill={() => add(START_CHIPS - chips)} />
      <Wheel turn={turn} />
      <View style={{ minHeight: 66, justifyContent: 'center' }}>
        {last ? <Outcome title={`${last.n} ${colorOf(last.n)}`} chips={last.chips} /> : <Text style={{ textAlign: 'center', fontSize: 16, color: C.soft }}>{rolling ? 'Round and round it goes' : on ? 'Tap Spin when you\'re ready' : 'Pick a chip, then tap the table to bet'}</Text>}
      </View>
      <Button disabled={rolling || !on} label="Spin" onPress={go} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <View style={{ flexGrow: 1, flexBasis: 200 }}><Choice options={[['10', '10'], ['25', '25'], ['100', '100'], ['500', '500']]} value={chip} onChange={setChip} /></View>
        <Button small kind="quiet" disabled={rolling || !on} label="Clear bets" onPress={() => setBets({})} />
      </View>
      <View style={{ backgroundColor: FELT, borderRadius: 16, padding: 10, gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 5 }}>{out('red', '48%', RED)}{out('black', '48%', BLACK)}</View>
        <View style={{ flexDirection: 'row', gap: 5 }}>{['odd', 'even', 'low', 'high'].map((k) => out(k, '22%'))}</View>
        <View style={{ flexDirection: 'row', gap: 5 }}>{['d1', 'd2', 'd3'].map((k) => out(k, '30%'))}</View>
        <View style={{ flexDirection: 'row' }}>{spot('0', '0', GREEN, '100%', 'Number 0')}</View>
        {Array.from({ length: 6 }, (_, r) => <View key={r} style={{ flexDirection: 'row', gap: 5 }}>{Array.from({ length: 6 }, (_, k) => { const n = r * 6 + k + 1; return spot(String(n), String(n), fill[colorOf(n)], '14%', `Number ${n}`); })}</View>)}
      </View>
      {past.length > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <P size={14} color={C.soft}>Last spins</P>
          {past.map((n, i) => <View key={i} style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: fill[colorOf(n)], alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.white, fontSize: 13, fontWeight: '700' }}>{n}</Text></View>)}
        </View>
      )}
      <P size={14} color={C.soft}>A number pays 35 to 1, a dozen 2 to 1, and the rest even money. Zero beats them all.</P>
    </View>
  );
}
