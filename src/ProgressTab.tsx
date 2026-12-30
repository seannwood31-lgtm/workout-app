import { useEffect, useMemo, useState } from 'react';
import { Platform, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { dateOf } from './logic';
import { addPhoto, ownerOf, photos, removePhoto, type Photo } from './photos';
import { latestMeasures, logWeight, MEASURES, records, strengthChange, weighIns, type MeasureId } from './progress';
import { ownBests } from './seed';
import { PhotoGrid, SharePhoto, short, Shot } from './SharePhoto';
import { useStore } from './store';
import { levelName, levelUps } from './strength';
import { Button, C, F, Field, H, num, P, shade, Sheet } from './ui';

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** The Progress part of Body. Everything here is private to the person. */
export function Progress() {
  const { s, today } = useStore();
  const [sheet, setSheet] = useState<'weight' | 'measure' | null>(null);
  const [all, setAll] = useState(false);
  const weights = weighIns(s), prs = records({ ...s, bests: ownBests(s) }), sizes = latestMeasures(s), change = strengthChange(s, today);
  const worked = Object.keys(s.days).filter((d) => s.days[d].finished).length;
  const weight = weights.at(-1)?.lb ?? (s.profile && !s.profile.sample ? s.profile.weightLb : null);
  return (
    <View style={{ gap: 28, padding: 20 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Stat big={weight === null ? '–' : String(weight)} small="lb now" />
        <Stat big={String(worked)} small={worked === 1 ? 'workout done' : 'workouts done'} />
        <Stat big={change === null ? '–' : `${signed(change)}%`} small="strength, last 30 days" />
      </View>

      <LevelUps />

      <View style={{ gap: 12 }}>
        <Top title="Weight" label="Log weight" onPress={() => setSheet('weight')} />
        {!!s.about?.goalWeight && weight !== null && <P>{Math.abs(weight - s.about.goalWeight) < 0.5 ? `You're at your goal of ${s.about.goalWeight} lb.` : `Goal ${s.about.goalWeight} lb, ${Math.round(Math.abs(weight - s.about.goalWeight) * 10) / 10} lb to ${weight > s.about.goalWeight ? 'lose' : 'gain'}.`}</P>}
        {weights.length > 1 ? <WeightChart points={weights} /> : <P color={C.soft}>{weights.length ? 'Log one more day to see your chart.' : 'Log your weight to start a chart.'}</P>}
      </View>

      <View style={{ gap: 10 }}>
        <Top title="Measurements" label="Measure" onPress={() => setSheet('measure')} />
        {!sizes.length && <P color={C.soft}>Track your chest, waist, arms and more, in inches.</P>}
        {sizes.map((m) => (
          <Row key={m.id} name={m.name} right={`${m.value} in`} under={m.times > 1 ? `${signed(m.change)} in since you started` : 'First one logged'} />
        ))}
      </View>

      <View style={{ gap: 10 }}>
        <H>Personal records</H>
        {!prs.length && <P color={C.soft}>Tick off sets with a weight and your best of each exercise shows here.</P>}
        {(all ? prs : prs.slice(0, 6)).map((r) => (
          <Row key={r.key} name={r.name} right={`${r.best.weight} lb × ${r.best.reps}`} under={`${r.date ? short(r.date) : 'Entered by you'}${r.best.reps > 1 ? `, about a ${r.max} lb max` : ''}`} />
        ))}
        {prs.length > 6 && <Button kind="quiet" label={all ? 'Show fewer' : `Show all ${prs.length}`} onPress={() => setAll(!all)} />}
      </View>

      <Photos />
      {sheet === 'weight' && <WeightSheet onClose={() => setSheet(null)} />}
      {sheet === 'measure' && <MeasureSheet onClose={() => setSheet(null)} />}
    </View>
  );
}

/** When each muscle changed color on the body figure. */
function LevelUps() {
  const { s, today } = useStore();
  const [all, setAll] = useState(false);
  const ups = useMemo(() => levelUps(s, today), [s, today]);
  return (
    <View style={{ gap: 10 }}>
      <H>Level-ups</H>
      {!ups.length && <P color={C.soft}>{!s.profile || s.profile.sample ? 'Enter your height and weight on Levels, then log some lifts. Each time a muscle changes color, it shows here.' : 'Each time a muscle moves up a color on your body figure, it shows here.'}</P>}
      {(all ? ups : ups.slice(0, 5)).map((u) => (
        <View key={u.part + u.date} accessibilityLabel={`${u.name}, ${u.from === null ? 'first level' : `${levelName(u.from)} to`} ${levelName(u.to)}, ${short(u.date)}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: C.line, paddingBottom: 10 }}>
          <View style={{ flex: 1 }}>
            <P bold>{u.name}</P>
            <P size={15} color={C.soft}>{u.from === null ? `First level: ${levelName(u.to)}` : `${levelName(u.from)} to ${levelName(u.to)}`}</P>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: shade(u.from) }} />
            <Text style={{ fontSize: 16, color: C.soft }}>→</Text>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: shade(u.to) }} />
          </View>
          <View style={{ minWidth: 50, alignItems: 'flex-end' }}><P size={15} bold>{short(u.date)}</P></View>
        </View>
      ))}
      {ups.length > 5 && <Button kind="quiet" label={all ? 'Show fewer' : `Show all ${ups.length}`} onPress={() => setAll(!all)} />}
    </View>
  );
}

const Stat = ({ big, small }: { big: string; small: string }) => (
  <View style={{ flex: 1 }}><Text style={{ fontFamily: F.big, fontSize: 36, lineHeight: 40, color: C.ink }}>{big}</Text><P size={14} color={C.soft}>{small}</P></View>
);
const Top = ({ title, label, onPress }: { title: string; label: string; onPress: () => void }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><H>{title}</H></View><Button small label={label} onPress={onPress} /></View>
);
const Row = ({ name, right, under }: { name: string; right: string; under: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: C.line, paddingBottom: 10 }}>
    <View style={{ flex: 1 }}><P bold>{name}</P><P size={14} color={C.soft}>{under}</P></View>
    <P bold>{right}</P>
  </View>
);

/** Weight over time. Touch anywhere to read the nearest day. */
function WeightChart({ points }: { points: { date: string; lb: number }[] }) {
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const shown = points.slice(-120), height = 170, left = 40, right = 12, top = 12, bottom = 26;
  const t = shown.map((p) => dateOf(p.date).getTime()), first = t[0], span = t.at(-1)! - first;
  const min = Math.min(...shown.map((p) => p.lb)), max = Math.max(...shown.map((p) => p.lb));
  // Round steps, and never a scale so tight that half a pound looks like a cliff.
  const step = [1, 2, 5, 10, 20, 50, 100].find((x) => (max - min) / x <= 4) ?? 200;
  const low = Math.floor(min / step) * step - (max - min < step ? step : 0), high = Math.ceil(max / step) * step + (max - min < step ? step : 0);
  const x = (i: number) => left + ((t[i] - first) / span) * (width - left - right);
  const y = (lb: number) => top + (1 - (lb - low) / (high - low)) * (height - top - bottom);
  const lines = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step).filter((_, i, a) => a.length <= 5 || i % 2 === 0);
  const pick = at !== null && at < shown.length ? at : shown.length - 1;
  const touch = (e: GestureResponderEvent) => {
    const px = e.nativeEvent.locationX;
    setAt(shown.reduce((best, _, i) => (Math.abs(x(i) - px) < Math.abs(x(best) - px) ? i : best), 0));
  };
  return (
    <View style={{ gap: 6 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <P bold>{shown[pick].lb} lb on {short(shown[pick].date)}</P>
      {width > 0 && (
        <View onStartShouldSetResponder={() => true} onResponderGrant={touch} onResponderMove={touch}
          accessibilityRole="image" accessibilityLabel={`Weight from ${shown[0].lb} lb on ${short(shown[0].date)} to ${shown.at(-1)!.lb} lb on ${short(shown.at(-1)!.date)}`}>
          <View pointerEvents="none">
            <Svg width={width} height={height}>
              {lines.map((lb) => <Line key={lb} x1={left} x2={width - right} y1={y(lb)} y2={y(lb)} stroke={C.line} strokeWidth={1} />)}
              <Line x1={x(pick)} x2={x(pick)} y1={top} y2={height - bottom} stroke="#a4abba" strokeWidth={1} />
              <Path d={shown.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.lb)}`).join('')} stroke={C.main} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              <Circle cx={x(pick)} cy={y(shown[pick].lb)} r={6} fill={C.main} stroke={C.white} strokeWidth={2} />
            </Svg>
            {lines.map((lb) => <Text key={lb} style={{ position: 'absolute', left: 0, width: left - 8, textAlign: 'right', top: y(lb) - 9, fontSize: 13, color: C.soft }}>{lb}</Text>)}
            <Text style={{ position: 'absolute', left, bottom: 0, fontSize: 13, color: C.soft }}>{short(shown[0].date)}</Text>
            <Text style={{ position: 'absolute', right, bottom: 0, fontSize: 13, color: C.soft }}>{short(shown.at(-1)!.date)}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

function WeightSheet({ onClose }: { onClose: () => void }) {
  const { s, today, update } = useStore();
  const [lb, setLb] = useState(s.weights[today] ? String(s.weights[today]) : '');
  const [error, setError] = useState('');
  const save = () => {
    const w = num(lb);
    if (!w || w < 70 || w > 600) return setError('Check your weight. It should be in pounds.');
    update((o) => logWeight(o, today, w)); onClose();
  };
  return (
    <Sheet title="Log weight" onClose={onClose}>
      <Field label="Today's weight (lb)" value={lb} onChangeText={setLb} keyboardType="decimal-pad" placeholder="180" />
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button label="Save weight" onPress={save} />
      <P size={14} color={C.soft}>Only you can see this.</P>
      {weighIns(s).reverse().slice(0, 30).map((w) => (
        <View key={w.date} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}><P bold>{w.lb} lb</P><P size={14} color={C.soft}>{short(w.date)}</P></View>
          <Button small kind="danger" label={`Remove ${short(w.date)}`} onPress={() => update((o) => logWeight(o, w.date, null))} />
        </View>
      ))}
    </Sheet>
  );
}

function MeasureSheet({ onClose }: { onClose: () => void }) {
  const { s, today, update } = useStore();
  const [vals, setVals] = useState<Partial<Record<MeasureId, string>>>(() =>
    Object.fromEntries(Object.entries(s.measures[today] ?? {}).map(([k, v]) => [k, String(v)])));
  const [error, setError] = useState('');
  const save = () => {
    const typed = MEASURES.flatMap(([id]) => (vals[id]?.trim() ? [[id, num(vals[id]!)] as const] : []));
    if (!typed.length && !s.measures[today]) return setError('Fill in at least one.');
    if (typed.some(([, v]) => !v || v > 100)) return setError('Measurements must be in inches, up to 100.');
    update((o) => ({ ...o, measures: { ...o.measures, [today]: Object.fromEntries(typed) } })); onClose();
  };
  return (
    <Sheet title="Measurements" onClose={onClose}>
      <P size={15} color={C.soft}>In inches. Fill in only the ones you want. Only you can see them.</P>
      {MEASURES.map(([id, name]) => <Field key={id} label={name} value={vals[id] ?? ''} onChangeText={(v) => setVals({ ...vals, [id]: v })} keyboardType="decimal-pad" />)}
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button label="Save measurements" onPress={save} />
    </Sheet>
  );
}

function Photos() {
  const { me, today, group } = useStore();
  const owner = ownerOf(me);
  const [list, setList] = useState<Photo[]>([]);
  const [open, setOpen] = useState<Photo | null>(null);
  const [sure, setSure] = useState(false);
  const [share, setShare] = useState<Photo | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { let live = true; photos(owner).then((x) => live && setList(x)); return () => { live = false; }; }, [owner]);
  const add = async () => {
    setBusy(true); setError(await addPhoto(owner, today)); setList(await photos(owner)); setBusy(false);
  };
  return (
    <View style={{ gap: 12 }}>
      <Top title="Progress photos" label={busy ? 'Adding' : 'Add photo'} onPress={() => { if (!busy) add(); }} />
      <P size={15} color={C.soft}>Photos stay on this phone{Platform.OS === 'web' ? ', in this browser' : ''}. They aren't saved online, so keep the originals too. Your group only sees one if you send it to the chat.</P>
      {sent && <P bold>Sent to your group chat.</P>}
      {!!error && <P color={C.red} bold>{error}</P>}
      <PhotoGrid list={list} onPick={(p) => { setOpen(p); setSure(false); }} />
      {open && (
        <Sheet title={short(open.date)} onClose={() => setOpen(null)}>
          <Shot id={open.id} ratio={3 / 4} whole />
          {group && <Button label="Send to group chat" onPress={() => { setSent(false); setShare(open); setOpen(null); }} />}
          <Button kind="danger" label={sure ? 'Yes, delete it for good' : 'Delete photo'} onPress={async () => {
            if (!sure) return setSure(true);
            await removePhoto(owner, open.id); setOpen(null); setList(await photos(owner));
          }} />
        </Sheet>
      )}
      {share && <SharePhoto first={share} onClose={() => setShare(null)} onSent={() => { setShare(null); setSent(true); }} />}
    </View>
  );
}
