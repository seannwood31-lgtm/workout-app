import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect, Text as Words } from 'react-native-svg';
import { db, explain, run } from './cloud';
import { american, bots, chance, fight, fighter, flip, line, RANGES, seeded, type Blow, type Fight as Bout, type FightBet, type Fighter } from './degen';
import { Bets, BetOn } from './FightBets';
import { ME, type Member } from './logic';
import { useStore } from './store';
import { levelName, PARTS, sharedLevels } from './strength';
import { Button, C, Choice, F, H, P } from './ui';
import { Problem, useAction } from './useAction';

const CORNER = ['#2f6fed', '#e5484d'];
const INTRO = 1300, TURN = 2300, HIT = 0.45, PARTY = 7000;

export function FightGame({ toTop }: { toTop: () => void }) {
  const { s, me, group, today, share } = useStore();
  const [days, setDays] = useState<(typeof RANGES)[number][0]>('7');
  const [rival, setRival] = useState('');
  const [bout, setBout] = useState<{ n: number; bout: Bout; /** Set when points are on it. */ on?: FightBet } | null>(null);
  const [over, setOver] = useState(false);
  const mates: Member[] = (group?.members ?? []).filter((m) => m.id !== me?.id);
  const span = Number(days);
  const mine = useMemo(() => fighter(me?.id ?? ME, me?.name ?? s.members.find((m) => m.id === ME)?.name ?? 'You', s, share.levels ? sharedLevels(s) : null, today, span), [s, me, share.levels, today, span]);
  const others = useMemo(() => [
    ...(group?.members ?? []).filter((m) => m.id !== me?.id).map((m) => fighter(m.id, m.name, group!.logs[m.id], m.levels, today, span)), ...bots(span),
  ], [group, me, today, span]);
  // Kept for the length of a fight, so a sync in the middle can't change who is in the ring.
  const ring = useRef<[Fighter, Fighter] | null>(null);
  const them = others.find((f) => f.id === rival);
  const start = () => {
    ring.current = [mine, them!]; setOver(false); toTop();
    setBout((b) => ({ n: (b?.n ?? 0) + 1, bout: fight(mine, them!, Math.random) }));
  };
  /** Shows a fight the server has decided. The sender always stands on the left, so both people see the same one. */
  const watch = (f: FightBet) => {
    const of = (id: string) => { const m = group!.members.find((x) => x.id === id)!; return id === me!.id ? fighter(id, m.name, s, share.levels ? sharedLevels(s) : null, today, f.days) : fighter(id, m.name, group!.logs[id], m.levels, today, f.days); };
    const a = of(f.sender), b = of(f.rival);
    ring.current = [a, b]; setOver(false); toTop();
    setBout((x) => ({ n: (x?.n ?? 0) + 1, bout: fight(a, b, seeded(f.seed ?? 1), { chance: f.chance / 1000, winner: f.sender_won ? 0 : 1 }), on: f }));
  };

  if (bout && ring.current) return (
    <View style={{ padding: 20, gap: 16 }}>
      <Ring key={bout.n} pair={ring.current} bout={bout.bout} onOver={() => setOver(true)} over={over} />
      {over && <Verdict key={`v${bout.n}`} pair={ring.current} bout={bout.bout} on={bout.on} canSend={!!group && (!!bout.on || mates.some((m) => m.id === rival))} />}
      {over && them && !bout.on && <Button label="Rematch" onPress={start} />}
      {over && <Button kind="quiet" label={bout.on ? 'Back to fights' : 'Fight someone else'} onPress={() => { setBout(null); setRival(''); }} />}
    </View>
  );
  return (
    <View style={{ padding: 20, gap: 16 }}>
      {!!group && <Bets onWatch={watch} />}
      <P>Pick someone and see who wins. Stronger lifts and body levels help, and so do recent points. Upsets happen.</P>
      <View style={{ gap: 8 }}>
        <P size={15} bold>Count points from the last</P>
        <Choice options={RANGES.map(([k, n]) => [k, n])} value={days} onChange={setDays} />
        <P size={14} color={C.soft}>Whoever has more points lands the better punches.</P>
      </View>
      {!mates.length && <P size={15} color={C.soft}>Friends in your group show up here. Until then, warm up on the gym regulars.</P>}
      <View style={{ gap: 8 }}>
        {others.map((f) => (
          <Pressable key={f.id} accessibilityRole="radio" aria-checked={rival === f.id} accessibilityLabel={`Fight ${f.name}`} onPress={() => setRival(f.id)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.fill, borderWidth: 2, borderColor: rival === f.id ? C.ink : C.fill, opacity: pressed ? 0.75 : 1 })}>
            <View style={{ flex: 1 }}>
              <P bold>{f.name}</P>
              <P size={14} color={C.soft}>{f.lifts[0] ? `${f.lifts[0].name}, about a ${f.lifts[0].max} lb max` : f.power ? 'Lifts not logged lately' : 'No lifts logged yet'}</P>
            </View>
            {f.id.startsWith('bot-') && <P size={14} color={C.soft}>Gym regular</P>}
          </Pressable>
        ))}
      </View>
      {them && <Tape a={mine} b={them} />}
      <Button disabled={!them} label={them ? `Fight ${them.name}${mates.some((m) => m.id === rival) ? ' for fun' : ''}` : 'Pick someone to fight'} onPress={start} />
      {them && mates.some((m) => m.id === rival) && <BetOn key={`${rival}-${days}`} rival={rival} name={them.name} days={span} onSent={toTop} />}
    </View>
  );
}

/** The two of them side by side, before the bell. */
function Tape({ a, b }: { a: Fighter; b: Fighter }) {
  const c = chance(a, b), p = Math.round(c * 100), odds = american(c);
  const top = (f: Fighter) => { const t = Object.entries(f.parts).sort((x, y) => y[1] - x[1])[0]; return t ? `${PARTS.find((x) => x.id === t[0])?.name}, ${levelName(t[1])}` : 'Not rated'; };
  const rows: [string, string, string][] = [
    ['Odds', line(odds), line(flip(odds))],
    ['Chance', `${p}%`, `${100 - p}%`],
    ['Strength', String(a.power), String(b.power)],
    ['Points', a.points.toLocaleString('en-US'), b.points.toLocaleString('en-US')],
    ['Best lift', a.lifts[0] ? `${a.lifts[0].max} lb` : 'None', b.lifts[0] ? `${b.lifts[0].max} lb` : 'None'],
    ['Best muscle', top(a), top(b)],
  ];
  return (
    <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[a, b].map((f, i) => <View key={f.id} style={{ flex: 1, alignItems: 'center', gap: 4 }}><Svg width={110} height={120} viewBox="-55 -118 110 180"><Body f={f} side={i as 0 | 1} pose={IDLE} /></Svg><Text style={{ fontFamily: F.big, fontSize: 22, color: C.ink, textAlign: 'center' }}>{f.name}</Text></View>)}
      </View>
      {rows.map(([what, x, y]) => (
        <View key={what} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: C.line, paddingTop: 8 }}>
          <View style={{ flex: 1 }}><Text style={{ textAlign: 'center', fontSize: 15, fontWeight: '600', color: C.ink }}>{x}</Text></View>
          <View style={{ width: 90 }}><Text style={{ textAlign: 'center', fontSize: 14, color: C.soft }}>{what}</Text></View>
          <View style={{ flex: 1 }}><Text style={{ textAlign: 'center', fontSize: 15, fontWeight: '600', color: C.ink }}>{y}</Text></View>
        </View>
      ))}
    </View>
  );
}

function Verdict({ pair, bout, on, canSend }: { pair: [Fighter, Fighter]; bout: Bout; on?: FightBet; canSend: boolean }) {
  const { me, group, sync } = useStore();
  const [sent, setSent] = useState(false);
  const { busy, error, act } = useAction();
  const w = pair[bout.winner].name, l = pair[1 - bout.winner].name;
  const pot = on ? (on.sender_won ? on.win : on.bet) : 0, mine = !!on && (on.sender === me?.id) === on.sender_won, count = `${pot.toLocaleString('en-US')} ${pot === 1 ? 'point' : 'points'}`;
  return (
    <>
      <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
        <H size={34}>{w} wins!</H>
        {!!on && <P bold color={mine ? C.ink : C.red}>{mine ? `You win ${count} from ${l}.` : `You lose ${count} to ${w}.`}</P>}
        <P>{bout.ending}</P>
      </View>
      {canSend && (sent ? <P bold>Sent to your group chat.</P> : (
        <Button kind="yellow" disabled={busy} label="Send result to group chat" onPress={async () => {
          if (await act(async () => {
            try { await run(db!.from('messages').insert({ group_id: group!.id, text: `Degen fight: ${w} knocked out ${l}${on ? ` and took ${count}` : ''}. ${bout.ending}`.slice(0, 500) })); } catch (e) { return explain(e); }
            return sync();
          })) setSent(true);
        }} />
      ))}
      <Problem text={error} />
      <View style={{ gap: 8 }}>
        <H size={22}>How it went down</H>
        {bout.blows.map((b, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ width: 8, borderRadius: 4, backgroundColor: CORNER[b.by] }} />
            <View style={{ flex: 1 }}><P size={15}>{b.text}</P></View>
            <P size={15} bold>{b.damage ? `-${b.damage}` : 'Miss'}</P>
          </View>
        ))}
      </View>
    </>
  );
}

// ---- The ring ----------------------------------------------------------------------------------

type Face = 'mean' | 'ouch' | 'dizzy' | 'happy';
/** Offsets from standing guard, in a space where the fighter always faces right and the hips are at 0,0. */
type Pose = { x: number; y: number; rot: number; sx: number; sy: number; hand: [number, number]; hand2: [number, number]; foot: [number, number]; foot2: [number, number]; glove: number; face: Face };
const IDLE: Pose = { x: 0, y: 0, rot: 0, sx: 1, sy: 1, hand: [30, -56], hand2: [20, -48], foot: [13, 52], foot2: [-13, 52], glove: 1, face: 'mean' };
const seg = (p: number, a: number, b: number) => { const x = Math.max(0, Math.min(1, (p - a) / (b - a))); return x * x * (3 - 2 * x); };
const hump = (x: number) => Math.sin(Math.PI * Math.max(0, Math.min(1, x)));
const REACH = 88;

/** The one swinging, p of the way through the move. */
const attack = (b: Blow, p: number): Pose => {
  const near = seg(p, 0.12, 0.4) * (1 - seg(p, 0.62, 0.92)), snap = hump((p - 0.33) / 0.3), wind = hump(p / 0.4), big = b.big ? 1.6 : 1;
  switch (b.anim) {
    case 'punch': return { ...IDLE, x: REACH * near, rot: -14 * wind + 10 * snap, hand: [30 - 34 * wind + 40 * snap, -56 - 8 * snap], glove: 1 + 0.9 * big * snap };
    case 'kick': return { ...IDLE, x: (REACH - 8) * near, y: -14 * snap, rot: -30 * snap, foot: [13 + 48 * snap, 52 - 58 * snap], hand2: [-20, -40] };
    case 'throw': return { ...IDLE, rot: -16 * wind + 14 * snap, hand: [30 - 40 * wind + 16 * snap, -56 - 34 * wind] };
    case 'flex': return { ...IDLE, sx: 1 + 0.16 * snap * big, sy: 1 + 0.08 * snap, hand: [30, -56 - 38 * seg(p, 0.1, 0.35) * (1 - seg(p, 0.75, 1))], hand2: [20 - 52 * seg(p, 0.1, 0.35) * (1 - seg(p, 0.75, 1)), -48 - 46 * seg(p, 0.1, 0.35) * (1 - seg(p, 0.75, 1))], face: 'happy' };
    case 'slam': {
      const up = Math.min(1, Math.max(0, (p - 0.08) / (HIT - 0.08)));
      return { ...IDLE, x: 118 * seg(p, 0.08, HIT) * (1 - seg(p, 0.6, 0.95)), y: -120 * hump(up) - 34 * hump((p - 0.6) / 0.35), rot: 360 * big * up * (big > 1 ? 1.25 : 1), sx: 1 + 0.25 * snap, sy: 1 - 0.2 * snap, foot: [20, 34], foot2: [-20, 34] };
    }
    case 'toss': { const lift = seg(p, 0.25, 0.4) * (1 - seg(p, 0.55, 0.7)); return { ...IDLE, x: (REACH - 24) * near, hand: [30 - 14 * lift, -56 - 52 * lift], hand2: [20 - 24 * lift, -48 - 58 * lift], sy: 1 - 0.08 * lift }; }
    case 'whiff': { const down = seg(p, 0.32, HIT) * (1 - seg(p, 0.75, 0.95)); return { ...IDLE, x: 34 * near, y: 34 * down, rot: 90 * down, hand: [30 + 20 * wind, -56], face: down > 0.3 ? 'dizzy' : 'mean' }; }
  }
};
/** The one on the receiving end. last leaves them on the floor. */
const defend = (b: Blow, p: number, last: boolean): Pose => {
  const big = b.big ? 1.5 : 1;
  if (b.anim === 'whiff') return { ...IDLE, face: p > HIT ? 'happy' : 'mean' };
  const air = b.anim === 'toss' ? seg(p, 0.26, 0.4) * (1 - seg(p, 0.5, 0.66)) : 0;
  const held: Pose = { ...IDLE, x: 58 * air, y: -118 * air, rot: b.anim === 'toss' ? -90 * seg(p, 0.26, 0.4) : 0, face: air > 0 ? 'ouch' : 'mean' };
  const after = Math.max(0, (p - HIT) / (1 - HIT));
  if (p < HIT) return held;
  if (last) {
    const f = Math.min(1, after / 0.6);
    return { ...IDLE, x: 14 * f + 58 * air, y: -130 * hump(f) + 35 * f, rot: -450 * f, hand: [34, -80], hand2: [-30, -74], face: 'dizzy' };
  }
  if (b.anim === 'toss') { const up = seg(p, 0.75, 1); return { ...held, y: held.y + 35 * (1 - air) * (1 - up), rot: -90 * (1 - up), face: 'ouch' }; }
  const h = hump(after);
  return {
    ...IDLE, x: -26 * big * h, y: b.anim === 'slam' ? 0 : -18 * big * h, rot: b.anim === 'slam' ? 0 : -24 * h - (b.big ? 360 * seg(after, 0, 0.8) : 0),
    sx: b.anim === 'slam' ? 1 + 0.5 * h : 1, sy: b.anim === 'slam' ? 1 - 0.55 * h : 1, hand: [30 + 12 * h, -56 - 30 * h], hand2: [20 - 40 * h, -48 - 30 * h], foot: [13 + 12 * h, 52 - 14 * h], face: after < 0.8 ? 'ouch' : 'mean',
  };
};
const DOWN: Pose = { ...IDLE, x: 14, y: 35, rot: -90, hand: [34, -80], hand2: [-30, -74], face: 'dizzy' };
const dance = (t: number): Pose => ({ ...IDLE, x: 14 * Math.sin(t / 260), y: -20 * Math.abs(Math.sin(t / 200)), rot: 7 * Math.sin(t / 260), hand: [26, -108 + 8 * Math.sin(t / 130)], hand2: [-24, -108 - 8 * Math.sin(t / 130)], face: 'happy' });

const SKIN = '#ffcf86', LINE = '#22252d';
/** A cartoon of someone's body levels. Muscles nobody has logged stay skinny, which is why leg day matters. */
function Body({ f, side, pose: p }: { f: Fighter; side: 0 | 1; pose: Pose }) {
  const any = Object.keys(f.parts).length > 0;
  const size = (...ids: string[]) => (any ? ids.reduce((n, id) => n + (f.parts[id] === undefined ? 0 : f.parts[id] + 1), 0) / ids.length : Math.min(5, f.power / 20));
  const arm = 9 + 2.7 * size('biceps', 'triceps', 'shoulders'), leg = 9 + 2.7 * size('quads', 'hamstrings', 'calves'), wide = 15 + 2.6 * size('chest', 'back', 'shoulders'), hip = 11 + 1.2 * size('glutes', 'quads');
  const limb = (from: [number, number], to: [number, number], bend: number) => `M${from[0]} ${from[1]}Q${(from[0] + to[0]) / 2 + bend} ${(from[1] + to[1]) / 2 + Math.abs(bend)} ${to[0]} ${to[1]}`;
  const Limb = ({ d, w, color }: { d: string; w: number; color: string }) => <><Path d={d} stroke={LINE} strokeWidth={w + 4} strokeLinecap="round" fill="none" /><Path d={d} stroke={color} strokeWidth={w} strokeLinecap="round" fill="none" /></>;
  const color = CORNER[side];
  const eye = (x: number) => (p.face === 'dizzy' ? <Path key={x} d={`M${x - 4} -92l8 8M${x + 4} -92l-8 8`} stroke={LINE} strokeWidth={2.6} />
    : p.face === 'ouch' ? <Path key={x} d={x < 6 ? `M${x - 4} -92l7 4-7 4` : `M${x + 4} -92l-7 4 7 4`} stroke={LINE} strokeWidth={2.6} fill="none" />
      : p.face === 'happy' ? <Path key={x} d={`M${x - 4} -86q4 -7 8 0`} stroke={LINE} strokeWidth={2.6} fill="none" />
        : <G key={x}><Circle cx={x} cy={-87} r={3} fill={LINE} /><Path d={x < 6 ? `M${x - 5} -96l9 4` : `M${x + 5} -96l-9 4`} stroke={LINE} strokeWidth={2.6} /></G>);
  return (
    <G transform={`scale(${side ? -1 : 1} 1) translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${p.sx} ${p.sy})`}>
      <Limb d={limb([wide * -0.6, -52], p.hand2, -6)} w={arm} color={SKIN} />
      <Circle cx={p.hand2[0]} cy={p.hand2[1]} r={10} fill={color} stroke={LINE} strokeWidth={2} />
      <Limb d={limb([-hip * 0.6, -2], p.foot2, -5)} w={leg} color={SKIN} />
      <Limb d={limb([hip * 0.6, -2], p.foot, 5)} w={leg} color={SKIN} />
      {[p.foot2, p.foot].map(([x, y], i) => <Ellipse key={i} cx={x + 5} cy={y + 2} rx={13} ry={7} fill="#fff" stroke={LINE} strokeWidth={2} />)}
      <Path d={`M${-wide} -62Q0 -70 ${wide} -62L${hip} 2Q0 8 ${-hip} 2Z`} fill={color} stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
      <Path d={`M${-hip} -8h${hip * 2}v14h${-hip * 2}z`} fill={LINE} />
      <Circle cx={4} cy={-86} r={25} fill={SKIN} stroke={LINE} strokeWidth={2} />
      <Path d="M-20 -98Q4 -108 28 -98L27 -104Q4 -120 -19 -104Z" fill={color} stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
      {eye(-1)}{eye(15)}
      <Path d={p.face === 'happy' ? 'M-1 -77q8 11 16 0z' : p.face === 'mean' ? 'M1 -73h12' : 'M2 -71q5 -8 10 0q-5 7 -10 0'} stroke={LINE} strokeWidth={2.6} fill={p.face === 'mean' ? 'none' : '#a3262a'} />
      <Limb d={limb([wide * 0.6, -52], p.hand, 6)} w={arm} color={SKIN} />
      <Circle cx={p.hand[0]} cy={p.hand[1]} r={11 * p.glove} fill={color} stroke={LINE} strokeWidth={2} />
    </G>
  );
}
function Prop({ kind, x, y, spin }: { kind: NonNullable<Blow['prop']>; x: number; y: number; spin: number }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${spin})`}>
      {kind === 'barbell' && <><Rect x={-34} y={-2.5} width={68} height={5} fill="#8b909c" stroke={LINE} />{[-30, -22, 16, 24].map((px, i) => <Rect key={px} x={px} y={i === 0 || i === 3 ? -13 : -18} width={7} height={i === 0 || i === 3 ? 26 : 36} rx={2} fill={LINE} />)}</>}
      {kind === 'shaker' && <><Path d="M-9 -12h18l-3 28h-12z" fill="#fff" stroke={LINE} strokeWidth={2} /><Rect x={-10} y={-18} width={20} height={7} rx={2} fill="#23a55a" stroke={LINE} strokeWidth={2} /><Path d="M-7 2h14l-2 13h-10z" fill="#e6c79c" /></>}
      {kind === 'chicken' && <><Ellipse cx={0} cy={0} rx={18} ry={9} fill="#ffd23f" stroke={LINE} strokeWidth={2} /><Path d="M16 -4L30 -12" stroke="#ffd23f" strokeWidth={8} strokeLinecap="round" /><Circle cx={32} cy={-13} r={7} fill="#ffd23f" stroke={LINE} strokeWidth={2} /><Path d="M38 -14l8 3-8 3z" fill="#f2711c" /><Path d="M28 -20q4 -7 8 0" fill="#d3222a" /><Path d="M-17 2l-12 8M-15 5l-9 11" stroke="#f2711c" strokeWidth={3} /></>}
    </G>
  );
}

const HOME_X = [104, 256], FLOOR = 184;
const star = (r: number, n = 9) => Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n, d = i % 2 ? r * 0.62 : r; return `${i ? 'L' : 'M'}${(Math.sin(a) * d * 1.35).toFixed(1)} ${(-Math.cos(a) * d).toFixed(1)}`; }).join('') + 'Z';

function Ring({ pair, bout, over, onOver }: { pair: [Fighter, Fighter]; bout: Bout; over: boolean; onOver: () => void }) {
  const [t, setT] = useState(0);
  const end = INTRO + bout.blows.length * TURN, done = useRef(onOver), skip = useRef(false);
  done.current = onOver;
  useEffect(() => {
    let frame = 0, live = true, from: number | null = null, told = false;
    const tick = (now: number) => {
      if (!live) return;
      from ??= now;
      if (skip.current) { skip.current = false; from = Math.min(from, now - end); }
      const at = now - from;
      setT(at);
      if (at >= end && !told) { told = true; done.current(); }
      if (at < end + PARTY) frame = requestAnimationFrame(tick);
    };
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => {
      if (!live) return;
      // Someone who turned motion off gets the result and the play-by-play instead.
      if (still) { setT(end + PARTY); done.current(); } else frame = requestAnimationFrame(tick);
    });
    return () => { live = false; cancelAnimationFrame(frame); };
  }, [end]);

  const i = Math.floor((t - INTRO) / TURN), blow = t >= INTRO && i < bout.blows.length ? bout.blows[i] : undefined, p = blow ? ((t - INTRO) % TURN) / TURN : 0;
  const last = i === bout.blows.length - 1, landed = p >= HIT, finished = t >= end;
  const hp = finished ? bout.blows.at(-1)!.hp : blow ? (landed ? blow.hp : bout.blows[i - 1]?.hp ?? [100, 100]) : [100, 100];
  const bob = (n: number): Pose => ({ ...IDLE, y: 2.5 * Math.sin(t / 130 + n * 2) });
  const poses = ([0, 1] as const).map((n) => (finished ? (n === bout.winner ? dance(t >= end + PARTY ? 0 : t) : DOWN) : !blow ? bob(n) : n === blow.by ? attack(blow, p) : defend(blow, p, last)));
  // A quick shake sells the hit.
  const jolt = blow && blow.damage && landed ? Math.max(0, 1 - (p - HIT) / 0.14) * (blow.big || last ? 7 : 3) : 0;
  const dir = blow ? (blow.by ? -1 : 1) : 1, target = blow ? HOME_X[1 - blow.by] : 0, pop = blow && landed ? Math.min(1, (p - HIT) / 0.06) : 0;
  const fly = seg(p, 0.24, HIT);
  const caption = finished ? `${pair[bout.winner].name} wins by knockout` : blow ? blow.text : `${pair[0].name} vs. ${pair[1].name}`;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        {pair.map((f, n) => (
          <View key={f.id} accessibilityLabel={`${f.name}, ${hp[n]} health`} style={{ flex: 1, gap: 4, alignItems: n ? 'flex-end' : 'flex-start' }}>
            <Text numberOfLines={1} style={{ fontFamily: F.big, fontSize: 21, color: C.ink }}>{f.name}</Text>
            <View style={{ width: '100%', height: 16, borderRadius: 8, backgroundColor: '#d3d8e2', overflow: 'hidden', alignItems: n ? 'flex-end' : 'flex-start' }}>
              <View style={{ height: 16, width: `${hp[n]}%`, backgroundColor: hp[n] <= 25 ? '#f2a100' : CORNER[n] }} />
            </View>
          </View>
        ))}
      </View>
      <View style={{ borderRadius: 16, overflow: 'hidden', backgroundColor: '#2a2140' }}>
        <Svg width="100%" viewBox="0 0 360 260" style={{ aspectRatio: 360 / 260 }} accessibilityLabel="The fight">
          <G transform={`translate(${jolt * Math.sin(t / 14)} ${jolt * Math.cos(t / 11)})`}>
            {Array.from({ length: 14 }, (_, k) => <Circle key={k} cx={k * 28 - 2} cy={52 + (k % 3) * 7 + (finished || (blow && landed) ? 4 * Math.sin(t / 90 + k) : 0)} r={14} fill="#3b3057" />)}
            <Path d="M-10 206H370V280H-10Z" fill="#e9dfc8" /><Path d="M-10 206H370V213H-10Z" fill="#cbbd9c" />
            {[92, 122, 152].map((y, k) => <Line key={y} x1={-10} x2={370} y1={y} y2={y} stroke={['#e5484d', '#ffffff', '#2f6fed'][k]} strokeWidth={4} />)}
            {[8, 344].map((x) => <Rect key={x} x={x} y={84} width={9} height={130} fill="#c9ccd6" stroke={LINE} strokeWidth={1.5} />)}
            {/* Whoever is swinging is drawn in front. */}
            {(blow?.by === 0 ? [1, 0] : [0, 1]).map((n) => <G key={n} transform={`translate(${HOME_X[n]} ${FLOOR})`}><Body f={pair[n]} side={n as 0 | 1} pose={poses[n]} /></G>)}
            {blow?.prop && p > 0.24 && !landed && <Prop kind={blow.prop} x={HOME_X[blow.by] + dir * (20 + 125 * fly)} y={FLOOR - 82 - 34 * hump(fly) + 8 * fly} spin={dir * 540 * fly} />}
            {blow?.anim === 'flex' && [0, 0.1, 0.2].map((d) => { const r = seg(p, 0.26 + d, HIT + 0.12 + d); return r > 0 && r < 1 ? <Circle key={d} cx={HOME_X[blow.by]} cy={FLOOR - 50} r={20 + 170 * r} stroke="#ffd23f" strokeWidth={6 * (1 - r) + 1} fill="none" opacity={1 - r} /> : null; })}
            {blow && landed && p < 0.78 && (
              <G transform={`translate(${blow.damage ? target : HOME_X[blow.by] + dir * 40} ${blow.damage ? 62 : 90}) scale(${(blow.big || last ? 1.25 : 0.95) * (0.4 + 0.6 * pop)}) rotate(${dir * -8})`}>
                <Path d={star(38)} fill={blow.damage ? '#ffd23f' : '#ffffff'} stroke={LINE} strokeWidth={3} strokeLinejoin="round" />
                <Words fontFamily={F.big} fontSize={25} fill={blow.damage ? '#d3222a' : LINE} textAnchor="middle" y={9}>{blow.pow}</Words>
              </G>
            )}
            {finished && [0, 1, 2, 3].map((k) => { const a = t / 320 + (k * Math.PI) / 2, x = HOME_X[1 - bout.winner] + (bout.winner ? -72 : 72); return <G key={k} transform={`translate(${x + 30 * Math.cos(a)} ${FLOOR + 2 + 8 * Math.sin(a)}) scale(0.17)`}><Path d={star(38, 5)} fill="#ffd23f" stroke={LINE} strokeWidth={6} /></G>; })}
            {finished && Array.from({ length: 22 }, (_, k) => <Rect key={k} x={(k * 53) % 360} y={((t - end) / (9 + (k % 5)) + k * 37) % 270} width={6} height={9} fill={['#ffd23f', '#2f6fed', '#e5484d', '#23a55a'][k % 4]} transform={`rotate(${k * 24} ${(k * 53) % 360} ${((t - end) / (9 + (k % 5)) + k * 37) % 270})`} />)}
            {(!blow || finished) && <Words x={180} y={60} fontFamily={F.big} fontSize={finished ? 58 : 44} fill="#ffd23f" stroke={LINE} strokeWidth={1.5} textAnchor="middle">{finished ? 'K.O.!' : t < INTRO * 0.6 ? 'READY?' : 'FIGHT!'}</Words>}
          </G>
        </Svg>
      </View>
      {!over && <View style={{ minHeight: 78, justifyContent: 'center' }}><Text style={{ fontFamily: F.big, fontSize: 24, lineHeight: 27, textAlign: 'center', color: C.ink }}>{caption}</Text></View>}
      {!over && <Button kind="quiet" label="Skip to the end" onPress={() => { skip.current = true; }} />}
    </View>
  );
}
