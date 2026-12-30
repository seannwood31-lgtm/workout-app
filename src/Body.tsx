import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Figure, { type Slug } from 'react-native-body-highlighter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Library } from './Library';
import { uid } from './logic';
import { logWeight } from './progress';
import { Progress } from './ProgressTab';
import { ownBests } from './seed';
import { useStore } from './store';
import { BEATS, levelName, LEVELS, LIFTS, PARTS, partRating, rate, suggestWeight, type Move, type Part } from './strength';
import { mix, shades } from './themes';
import { Button, C, Choice, F, Field, H, num, P, Sheet, WIDTH } from './ui';

const UNRATED = '#d9dce3';
const SHORT = ['Beginner', 'Novice', 'Interm.', 'Advanced', 'Elite'];
/** Drawn, but not something you train here. */
const PLAIN: Slug[] = ['head', 'neck', 'hands', 'feet', 'knees', 'ankles'];
const shade = (level: number | undefined) => (level === undefined ? UNRATED : level < 0 ? mix(C.main, C.white, 0.9) : shades(C.main)[level]);

export function Body() {
  const { s } = useStore();
  const pad = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [open, setOpen] = useState<Part | null>(null);
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState<'levels' | 'progress' | 'library'>('levels');
  const p = s.profile;
  const levels = new Map(PARTS.map((x) => [x.id, partRating(s, x)?.level]));
  const plain = PLAIN.map((slug) => ({ slug, styles: { fill: '#eceef2', stroke: C.white, strokeWidth: 3 } }));
  const rated = PARTS.flatMap((x) => x.slugs.map((slug) => ({
    slug: slug as Slug, styles: { fill: shade(levels.get(x.id)), stroke: C.white, strokeWidth: 3 },
  })));
  const figure = {
    data: [...rated, ...plain], gender: p?.sex ?? 'male', scale: (Math.min(width, WIDTH) - 28) / 400, border: '#9aa1b0',
    defaultFill: '#eceef2',
    onBodyPartPress: (b: { slug?: string }) => {
      const hit = PARTS.find((x) => x.slugs.includes(b.slug ?? ''));
      if (hit) setOpen(hit);
    },
  } as const;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ paddingTop: pad.top + 16, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <H size={38}>Your body</H>
          <P size={15} color={C.soft}>{p ? `${feet(p.heightIn)}, ${p.weightLb} lb${p.sample ? ' (sample)' : ''}` : 'Levels need your height and weight'}</P>
        </View>
        <Button small kind={p && !p.sample ? 'quiet' : 'main'} label={p && !p.sample ? 'Edit' : 'Enter yours'} onPress={() => setEditing(true)} />
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: 14 }}>
        <Choice options={[['levels', 'Levels'], ['progress', 'Progress'], ['library', 'Exercises']]} value={view} onChange={setView} />
      </View>
      {view === 'progress' && <Progress />}
      {view === 'library' && <Library />}
      {view === 'levels' && (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 14 }}>
            <Figure side="front" {...figure} />
            <Figure side="back" {...figure} />
          </View>
          <View style={{ paddingHorizontal: 20, marginTop: 10, gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: 3 }}>
              {LEVELS.map((l, i) => (
                <View key={l} style={{ flex: 1, gap: 4 }}>
                  <View style={{ height: 12, backgroundColor: shades(C.main)[i], borderRadius: 3 }} />
                  <Text numberOfLines={1} style={{ fontSize: 13, color: C.soft, textAlign: 'center' }}>{SHORT[i]}</Text>
                </View>
              ))}
            </View>
            <P size={14} color={C.soft}>Tap a muscle for its best exercises and your level. Gray means no lift logged yet.</P>
          </View>

          <View style={{ backgroundColor: C.fill, marginTop: 18, padding: 20, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {PARTS.map((x) => {
              const l = levels.get(x.id);
              return (
                <Pressable key={x.id} accessibilityRole="button" onPress={() => setOpen(x)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderRadius: 12, paddingHorizontal: 12, minHeight: 56, flexBasis: '47%', flexGrow: 1 }}>
                  <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: shade(l) }} />
                  <View style={{ flex: 1 }}><P bold size={15}>{x.name}</P><P size={14} color={C.soft}>{l === undefined ? 'Not rated' : levelName(l)}</P></View>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      {open && <PartSheet part={open} onClose={() => setOpen(null)} onProfile={() => { setOpen(null); setEditing(true); }} />}
      {editing && <ProfileSheet onClose={() => setEditing(false)} />}
    </ScrollView>
  );
}
const feet = (inches: number) => `${Math.floor(inches / 12)}'${Math.round(inches % 12)}"`;

function PartSheet({ part, onClose, onProfile }: { part: Part; onClose: () => void; onProfile: () => void }) {
  const { s, today, updateDay } = useStore();
  const planned = s.days[today]?.exercises.map((e) => e.name) ?? [];
  const add = (mv: Move) => updateDay(today, (d) => ({
    ...d, plan: undefined, rest: false, finished: false, title: d.title || `${part.name} day`,
    exercises: [...d.exercises, {
      id: uid(), name: mv.name, kind: 'strength',
      sets: Array.from({ length: mv.sets }, () => ({ a: mv.reps, b: suggestWeight(s, mv), done: false })),
    }],
  }));
  return (
    <Sheet title={part.name} onClose={onClose}>
      {!s.profile && <Button label="Enter height and weight to see your level" onPress={onProfile} />}
      {part.lifts.map((id) => <LiftRating key={id} id={id} />)}
      <H size={22}>Best exercises</H>
      {part.moves.slice(0, 3).map((mv) => {
        const w = suggestWeight(s, mv), on = planned.includes(mv.name);
        return (
          <View key={mv.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <P bold>{mv.name}</P>
              <P size={15}>{mv.reps === 1 ? `${mv.sets} rounds` : `${mv.sets} × ${mv.reps}`}{w ? ` at about ${w} lb` : ''}</P>
              <P size={15} color={C.soft}>{mv.tip}</P>
            </View>
            <Button small kind={on ? 'yellow' : 'quiet'} disabled={on} label={on ? 'In today' : 'Add to today'} onPress={() => add(mv)} />
          </View>
        );
      })}
    </Sheet>
  );
}

function LiftRating({ id }: { id: string }) {
  const { s, update } = useStore();
  const lift = LIFTS[id], r = rate(s, id);
  const [typing, setTyping] = useState(false);
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('1');
  const [error, setError] = useState('');
  const save = () => {
    const w = num(weight), n = num(reps);
    if (!w) return setError('Enter the weight you lifted.');
    if (!n || n % 1) return setError('Reps must be a whole number.');
    update((o) => ({ ...o, bests: { ...o.bests, [id]: { weight: w, reps: n } } }));
    setTyping(false); setError('');
  };
  return (
    <View style={{ backgroundColor: C.fill, borderRadius: 16, padding: 16, gap: 12 }}>
      <View>
        <P size={15} color={C.soft}>{lift.name}</P>
        <H size={36}>{r ? levelName(r.level) : 'Not rated yet'}</H>
        {r && (
          <P size={15}>
            {r.level >= 0 ? `Stronger than about ${BEATS[r.level]}% of lifters your size. ` : ''}
            Best set {r.best.weight} lb × {r.best.reps}{r.best.reps > 1 ? `, about a ${r.max} lb max` : ''}.
            {r.next ? ` ${r.next - r.max} lb more for ${LEVELS[r.level + 1]}.` : ''}
          </P>
        )}
      </View>
      {r && (
        <View style={{ flexDirection: 'row', gap: 3 }}>
          {r.targets.map((t, i) => (
            <View key={i} style={{ flex: 1, gap: 4 }}>
              <View style={{ height: 14, borderRadius: 3, backgroundColor: i <= r.level ? C.main : '#d3d8e2' }} />
              <Text style={{ fontFamily: F.big, fontSize: 19, textAlign: 'center', color: C.ink }}>{t}</Text>
              <Text numberOfLines={1} style={{ fontSize: 13, letterSpacing: -0.3, textAlign: 'center', color: C.soft }}>{SHORT[i]}</Text>
            </View>
          ))}
        </View>
      )}
      {typing ? (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Light><Field label="Weight (lb)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="225" /></Light>
            <Light><Field label="Reps" value={reps} onChangeText={setReps} keyboardType="number-pad" /></Light>
          </View>
          {!!error && <P color={C.red} bold>{error}</P>}
          <Button label="Save my best" onPress={save} />
        </>
      ) : <Button small label={s.bests[id] ? 'Change my best' : 'Enter my best'} onPress={() => setTyping(true)} />}
    </View>
  );
}
const Light = ({ children }: { children: ReactNode }) => <View style={{ flex: 1, backgroundColor: C.white, borderRadius: 12, padding: 8 }}>{children}</View>;

function ProfileSheet({ onClose }: { onClose: () => void }) {
  const { s, today, update } = useStore();
  const p = s.profile && !s.profile.sample ? s.profile : null;
  const [sex, setSex] = useState<'male' | 'female'>(p?.sex ?? s.profile?.sex ?? 'male');
  const [ft, setFt] = useState(p ? String(Math.floor(p.heightIn / 12)) : '');
  const [inch, setInch] = useState(p ? String(p.heightIn % 12) : '');
  const [lb, setLb] = useState(p ? String(p.weightLb) : '');
  const [error, setError] = useState('');
  const save = () => {
    const f = num(ft), i = inch.trim() ? num(inch) : 0, w = num(lb);
    if (!f || i === null || i >= 12 || f * 12 + i < 48 || f * 12 + i > 90) return setError('Check your height, for example 5 ft 10 in.');
    if (!w || w < 70 || w > 600) return setError('Check your weight. It should be in pounds.');
    update((o) => logWeight({ ...o, bests: ownBests(o), profile: { sex, heightIn: f * 12 + i, weightLb: w } }, today, w));
    onClose();
  };
  return (
    <Sheet title="Height and weight" onClose={onClose}>
      <P size={15} color={C.soft}>Your levels are set for your size. Heavier lifters need more weight for each level. At the same weight, taller lifters need a little less.</P>
      <View style={{ gap: 6 }}>
        <P size={14} color={C.soft} bold>Compare me with</P>
        <Choice options={[['male', 'Men'], ['female', 'Women']]} value={sex} onChange={setSex} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Feet" value={ft} onChangeText={setFt} keyboardType="number-pad" placeholder="5" />
        <Field label="Inches" value={inch} onChangeText={setInch} keyboardType="decimal-pad" placeholder="10" />
        <Field label="Weight (lb)" value={lb} onChangeText={setLb} keyboardType="decimal-pad" placeholder="180" />
      </View>
      {!!error && <P color={C.red} bold>{error}</P>}
      <Button label="Save" onPress={save} />
      <P size={14} color={C.soft}>Levels are estimates based on Strength Level's published averages, not medical advice.</P>
    </Sheet>
  );
}
